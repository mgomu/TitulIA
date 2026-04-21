// app/lib/parse.ts
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

import { PipelineError } from "./errors";
import {
  SYSTEM_PROMPT_PARSER,
  buildParserUserPrompt,
  buildParserRetryPrompt,
} from "./prompt";
import { ParsedCtlSchema, type ParsedCtl } from "./schema";

const HAIKU = "claude-haiku-4-5-20251001";
const TOOL_NAME = "emit_parsed_ctl";
const MAX_TOKENS = 12000;

type JsonSchema = Record<string, unknown>;

let cachedInputSchema: JsonSchema | null = null;
function getToolInputSchema(): JsonSchema {
  if (!cachedInputSchema) {
    const raw = z.toJSONSchema(ParsedCtlSchema, { target: "draft-7" }) as JsonSchema;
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

async function callParser(messages: Anthropic.Messages.MessageParam[]): Promise<unknown> {
  let response: Anthropic.Messages.Message;
  try {
    response = await getClient().messages.create({
      model: HAIKU,
      max_tokens: MAX_TOKENS,
      system: [
        {
          type: "text",
          text: SYSTEM_PROMPT_PARSER,
          cache_control: { type: "ephemeral" },
        },
      ],
      tools: [
        {
          name: TOOL_NAME,
          description: "Emite la extracción estructural cruda del CTL.",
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
      throw new PipelineError("llm_busy", `parser status=${status}`);
    }
    if (status && status >= 500) {
      throw new PipelineError("llm_error", `parser status=${status}`);
    }
    throw new PipelineError("llm_error", `parser ${(e as Error)?.message ?? "unknown"}`);
  }

  const block = response.content.find((b) => b.type === "tool_use");
  if (!block || block.type !== "tool_use" || block.name !== TOOL_NAME) {
    throw new PipelineError(
      "extract_failed",
      `parser no emitió el tool ${TOOL_NAME}`,
    );
  }

  if (process.env.TITULIA_DEBUG_LLM) {
    console.error(
      `[parse-debug] stop_reason=${response.stop_reason} usage=${JSON.stringify(response.usage)}`,
    );
  }

  return block.input;
}

export interface ParseTrace {
  attempts: number;
  lastZodError?: string;
}

export interface ParseSuccess {
  parsed: ParsedCtl;
  trace: ParseTrace;
}

export async function parseCtl(ctlText: string): Promise<ParseSuccess> {
  const trace: ParseTrace = { attempts: 0 };

  const firstMessages: Anthropic.Messages.MessageParam[] = [
    { role: "user", content: buildParserUserPrompt(ctlText) },
  ];

  trace.attempts = 1;
  const first = await callParser(firstMessages);
  const p1 = ParsedCtlSchema.safeParse(first);
  if (p1.success) return { parsed: p1.data, trace };
  trace.lastZodError = formatZod(p1.error);

  trace.attempts = 2;
  const second = await callParser([
    ...firstMessages,
    { role: "user", content: buildParserRetryPrompt(ctlText, trace.lastZodError) },
  ]);
  const p2 = ParsedCtlSchema.safeParse(second);
  if (p2.success) return { parsed: p2.data, trace };
  trace.lastZodError = formatZod(p2.error);

  throw new PipelineError("extract_failed", `parser: ${trace.lastZodError}`);
}
