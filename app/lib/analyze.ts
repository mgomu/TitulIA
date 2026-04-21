// app/lib/analyze.ts
import Anthropic from "@anthropic-ai/sdk";
import type OpenAI from "openai";
import { z } from "zod";

import { PipelineError } from "./errors";
import { MINIMAX_M2_7, callNvidiaTool } from "./llm/nvidia";
import {
  SYSTEM_PROMPT_ANALYST,
  buildAnalystUserPrompt,
  buildAnalystRetryPrompt,
} from "./prompt";
import {
  AnalystOutputSchema,
  type AnalystOutput,
  type EstudioAnotacion,
  type ParsedCtl,
} from "./schema";

const HAIKU = "claude-haiku-4-5-20251001";
const TOOL_NAME = "emit_analyst_output";
const TOOL_DESCRIPTION =
  "Emite el análisis jurídico del CTL (cadena de titulares, hallazgos, verdict).";
const MAX_TOKENS = 16000;

type JsonSchema = Record<string, unknown>;

let cachedInputSchema: JsonSchema | null = null;
function getToolInputSchema(): JsonSchema {
  if (!cachedInputSchema) {
    const raw = z.toJSONSchema(AnalystOutputSchema, { target: "draft-7" }) as JsonSchema;
    delete raw["$schema"];
    cachedInputSchema = raw;
  }
  return cachedInputSchema;
}

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!client) {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) throw new PipelineError("server_error", "ANTHROPIC_API_KEY no configurada");
    client = new Anthropic({ apiKey: key });
  }
  return client;
}

function formatZod(e: z.ZodError): string {
  return e.issues
    .slice(0, 12)
    .map((i) => `- ${i.path.join(".") || "(root)"}: ${i.message}`)
    .join("\n");
}

async function callAnalyst(
  model: string,
  messages: Anthropic.Messages.MessageParam[],
): Promise<unknown> {
  let response: Anthropic.Messages.Message;
  try {
    response = await getClient().messages.create({
      model,
      max_tokens: MAX_TOKENS,
      system: [
        {
          type: "text",
          text: SYSTEM_PROMPT_ANALYST,
          cache_control: { type: "ephemeral" },
        },
      ],
      tools: [
        {
          name: TOOL_NAME,
          description: TOOL_DESCRIPTION,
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
      throw new PipelineError("llm_busy", `analyst ${model} status=${status}`);
    }
    if (status && status >= 500) {
      throw new PipelineError("llm_error", `analyst ${model} status=${status}`);
    }
    throw new PipelineError(
      "llm_error",
      `analyst ${model} ${(e as Error)?.message ?? "unknown"}`,
    );
  }

  const block = response.content.find((b) => b.type === "tool_use");
  if (!block || block.type !== "tool_use" || block.name !== TOOL_NAME) {
    throw new PipelineError(
      "extract_failed",
      `analyst ${model} no emitió el tool ${TOOL_NAME}`,
    );
  }

  if (process.env.TITULIA_DEBUG_LLM) {
    console.error(
      `[analyze-debug ${model}] stop_reason=${response.stop_reason} usage=${JSON.stringify(response.usage)}`,
    );
  }

  return block.input;
}

function renderParsedContext(parsed: ParsedCtl, classified: EstudioAnotacion[]): string {
  return JSON.stringify(
    { folio: parsed.folio, inmueble: parsed.inmueble, anotaciones: classified },
    null,
    2,
  );
}

export interface AnalyzeTrace {
  model: "haiku" | "minimax-m2.7";
  attempts: number;
  usedFallback: boolean;
  lastZodError?: string;
}

export interface AnalyzeSuccess {
  output: AnalystOutput;
  trace: AnalyzeTrace;
}

export async function analyzeParsed(
  parsed: ParsedCtl,
  classified: EstudioAnotacion[],
): Promise<AnalyzeSuccess> {
  const trace: AnalyzeTrace = { model: "haiku", attempts: 0, usedFallback: false };
  const ctx = renderParsedContext(parsed, classified);
  const debug = !!process.env.TITULIA_DEBUG_LLM;

  const baseMessages: Anthropic.Messages.MessageParam[] = [
    { role: "user", content: buildAnalystUserPrompt(ctx) },
  ];

  trace.attempts = 1;
  const first = await callAnalyst(HAIKU, baseMessages);
  const p1 = AnalystOutputSchema.safeParse(first);
  if (p1.success) return { output: p1.data, trace };
  trace.lastZodError = formatZod(p1.error);
  if (debug) {
    console.error(
      `[analyst-debug attempt-1] keys=${JSON.stringify(Object.keys((first as object) ?? {}))}`,
    );
    console.error(
      `[analyst-debug attempt-1] preview=${JSON.stringify(first).slice(0, 500)}`,
    );
  }

  trace.attempts = 2;
  const second = await callAnalyst(HAIKU, [
    ...baseMessages,
    { role: "user", content: buildAnalystRetryPrompt(ctx, trace.lastZodError) },
  ]);
  const p2 = AnalystOutputSchema.safeParse(second);
  if (p2.success) return { output: p2.data, trace };
  trace.lastZodError = formatZod(p2.error);
  if (debug) {
    console.error(
      `[analyst-debug attempt-2] keys=${JSON.stringify(Object.keys((second as object) ?? {}))}`,
    );
    console.error(
      `[analyst-debug attempt-2] preview=${JSON.stringify(second).slice(0, 500)}`,
    );
  }

  trace.model = "minimax-m2.7";
  trace.usedFallback = true;
  trace.attempts = 3;
  const nvidiaMessages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: SYSTEM_PROMPT_ANALYST },
    { role: "user", content: buildAnalystUserPrompt(ctx) },
    { role: "user", content: buildAnalystRetryPrompt(ctx, trace.lastZodError) },
  ];
  const third = await callNvidiaTool({
    model: MINIMAX_M2_7,
    toolName: TOOL_NAME,
    toolDescription: TOOL_DESCRIPTION,
    inputSchema: getToolInputSchema(),
    maxTokens: MAX_TOKENS,
    messages: nvidiaMessages,
  });
  const p3 = AnalystOutputSchema.safeParse(third);
  if (p3.success) return { output: p3.data, trace };
  trace.lastZodError = formatZod(p3.error);
  if (debug) {
    console.error(
      `[analyst-debug attempt-3] keys=${JSON.stringify(Object.keys((third as object) ?? {}))}`,
    );
    console.error(
      `[analyst-debug attempt-3] preview=${JSON.stringify(third).slice(0, 500)}`,
    );
  }

  throw new PipelineError("extract_failed", `analyst: ${trace.lastZodError}`);
}
