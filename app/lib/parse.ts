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
const MAX_TOKENS = 32000;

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

interface ParserCallResult {
  input: unknown;
  stopReason: Anthropic.Messages.Message["stop_reason"];
}

async function callParser(messages: Anthropic.Messages.MessageParam[]): Promise<ParserCallResult> {
  let response: Anthropic.Messages.Message;
  try {
    // Streaming is required when max_tokens > ~21k (SDK long-request guard).
    response = await getClient()
      .messages.stream({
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
      })
      .finalMessage();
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
      `parser no emitió el tool ${TOOL_NAME} (stop_reason=${response.stop_reason})`,
    );
  }

  if (response.stop_reason !== "tool_use" && response.stop_reason !== "end_turn") {
    console.warn(
      `[parse] stop_reason=${response.stop_reason} usage=${JSON.stringify(response.usage)} keys=${JSON.stringify(Object.keys((block.input as object) ?? {}))}`,
    );
  } else if (process.env.TITULIA_DEBUG_LLM) {
    console.error(
      `[parse-debug] stop_reason=${response.stop_reason} usage=${JSON.stringify(response.usage)}`,
    );
  }

  return { input: block.input, stopReason: response.stop_reason };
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
  const p1 = ParsedCtlSchema.safeParse(first.input);
  if (p1.success) return { parsed: p1.data, trace };
  trace.lastZodError = formatZod(p1.error);
  const truncated1 = first.stopReason === "max_tokens";

  trace.attempts = 2;
  const second = await callParser([
    ...firstMessages,
    { role: "user", content: buildParserRetryPrompt(ctlText, trace.lastZodError) },
  ]);
  const p2 = ParsedCtlSchema.safeParse(second.input);
  if (p2.success) return { parsed: p2.data, trace };
  trace.lastZodError = formatZod(p2.error);
  const truncated2 = second.stopReason === "max_tokens";

  const suffix = truncated1 || truncated2 ? " (stop_reason=max_tokens — CTL demasiado largo para el budget actual)" : "";
  throw new PipelineError("extract_failed", `parser: ${trace.lastZodError}${suffix}`);
}
