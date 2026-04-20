import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { ZodError } from "zod";

import { EstudioSchema, type Estudio } from "./schema";
import { PipelineError } from "./errors";
import {
  SYSTEM_PROMPT,
  buildUserPrompt,
  buildRetryUserPrompt,
} from "./prompt";

const HAIKU_MODEL = "claude-haiku-4-5-20251001";
const SONNET_MODEL = "claude-sonnet-4-6";
const TOOL_NAME = "emit_estudio_titulos";
const MAX_TOKENS = 16000;

type JsonSchema = Record<string, unknown>;

let cachedSchema: JsonSchema | null = null;
function getToolInputSchema(): JsonSchema {
  if (!cachedSchema) {
    const raw = z.toJSONSchema(EstudioSchema, { target: "draft-7" }) as JsonSchema;
    delete raw["$schema"];
    cachedSchema = raw;
  }
  return cachedSchema;
}

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!client) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new PipelineError("server_error", "ANTHROPIC_API_KEY no configurada");
    }
    client = new Anthropic({ apiKey });
  }
  return client;
}

function formatZodError(err: ZodError): string {
  return err.issues
    .slice(0, 12)
    .map((i) => `- ${i.path.join(".") || "(root)"}: ${i.message}`)
    .join("\n");
}

export interface AnalyzeTrace {
  model: "haiku" | "sonnet";
  attempts: number;
  usedFallback: boolean;
  lastZodError?: string;
}

export interface AnalyzeSuccess {
  estudio: Estudio;
  trace: AnalyzeTrace;
}

async function callModel(
  model: string,
  messages: Anthropic.Messages.MessageParam[],
): Promise<unknown> {
  const anthropic = getClient();
  let response: Anthropic.Messages.Message;
  try {
    response = await anthropic.messages.create({
      model,
      max_tokens: MAX_TOKENS,
      system: [
        {
          type: "text",
          text: SYSTEM_PROMPT,
          cache_control: { type: "ephemeral" },
        },
      ],
      tools: [
        {
          name: TOOL_NAME,
          description:
            "Emite el estudio de títulos estructurado a partir del texto del CTL.",
          input_schema: getToolInputSchema() as Anthropic.Messages.Tool.InputSchema,
          cache_control: { type: "ephemeral" },
        },
      ],
      tool_choice: { type: "tool", name: TOOL_NAME },
      messages,
    });
  } catch (e: unknown) {
    const status = (e as { status?: number } | null)?.status;
    if (status === 429 || status === 529) {
      throw new PipelineError("llm_busy", `${model} status=${status}`);
    }
    if (status && status >= 500) {
      throw new PipelineError("llm_error", `${model} status=${status}`);
    }
    throw new PipelineError("llm_error", `${model} ${(e as Error)?.message ?? "unknown"}`);
  }

  const block = response.content.find((b) => b.type === "tool_use");
  if (!block || block.type !== "tool_use" || block.name !== TOOL_NAME) {
    throw new PipelineError(
      "extract_failed",
      `${model} no emitió el tool ${TOOL_NAME}`,
    );
  }
  if (process.env.TITULIA_DEBUG_LLM) {
    console.error(
      `[llm-debug ${model}] stop_reason=${response.stop_reason} usage=${JSON.stringify(response.usage)} keys=${JSON.stringify(Object.keys((block.input as object) ?? {}))}`,
    );
    console.error(
      `[llm-debug ${model}] input-preview=${JSON.stringify(block.input).slice(0, 300)}...`,
    );
  }
  return block.input;
}

export async function analyzeCtl(ctlText: string): Promise<AnalyzeSuccess> {
  const trace: AnalyzeTrace = {
    model: "haiku",
    attempts: 0,
    usedFallback: false,
  };

  const firstMessages: Anthropic.Messages.MessageParam[] = [
    { role: "user", content: buildUserPrompt(ctlText) },
  ];

  trace.attempts = 1;
  const first = await callModel(HAIKU_MODEL, firstMessages);
  const firstParse = EstudioSchema.safeParse(first);
  if (firstParse.success) {
    return { estudio: firstParse.data, trace };
  }

  trace.lastZodError = formatZodError(firstParse.error);

  const retryMessages: Anthropic.Messages.MessageParam[] = [
    ...firstMessages,
    { role: "user", content: buildRetryUserPrompt(ctlText, trace.lastZodError) },
  ];

  trace.attempts = 2;
  const second = await callModel(HAIKU_MODEL, retryMessages);
  const secondParse = EstudioSchema.safeParse(second);
  if (secondParse.success) {
    return { estudio: secondParse.data, trace };
  }
  trace.lastZodError = formatZodError(secondParse.error);

  trace.model = "sonnet";
  trace.usedFallback = true;
  trace.attempts = 3;
  const fallback = await callModel(SONNET_MODEL, [
    { role: "user", content: buildUserPrompt(ctlText) },
    { role: "user", content: buildRetryUserPrompt(ctlText, trace.lastZodError) },
  ]);
  const fallbackParse = EstudioSchema.safeParse(fallback);
  if (fallbackParse.success) {
    return { estudio: fallbackParse.data, trace };
  }
  trace.lastZodError = formatZodError(fallbackParse.error);
  throw new PipelineError("extract_failed", trace.lastZodError);
}
