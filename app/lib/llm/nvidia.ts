// app/lib/llm/nvidia.ts — cliente OpenAI-compatible contra NVIDIA NIM
import OpenAI from "openai";

import { PipelineError } from "../errors";

const BASE_URL = "https://integrate.api.nvidia.com/v1";

export const MINIMAX_M2_7 = "minimaxai/minimax-m2.7";

type JsonSchema = Record<string, unknown>;

let client: OpenAI | null = null;
function getClient(): OpenAI {
  if (!client) {
    const apiKey = process.env.NVIDIA_API_KEY;
    if (!apiKey) throw new PipelineError("server_error", "NVIDIA_API_KEY no configurada");
    client = new OpenAI({ apiKey, baseURL: BASE_URL });
  }
  return client;
}

export interface NvidiaToolCallArgs {
  model: string;
  toolName: string;
  toolDescription: string;
  inputSchema: JsonSchema;
  maxTokens: number;
  messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[];
}

export async function callNvidiaTool({
  model,
  toolName,
  toolDescription,
  inputSchema,
  maxTokens,
  messages,
}: NvidiaToolCallArgs): Promise<unknown> {
  let response: OpenAI.Chat.Completions.ChatCompletion;
  try {
    response = await getClient().chat.completions.create({
      model,
      max_tokens: maxTokens,
      tools: [
        {
          type: "function",
          function: {
            name: toolName,
            description: toolDescription,
            parameters: inputSchema,
          },
        },
      ],
      tool_choice: { type: "function", function: { name: toolName } },
      messages,
    });
  } catch (e: unknown) {
    const status = (e as { status?: number } | null)?.status;
    if (status === 401 || status === 403) {
      throw new PipelineError("server_error", `nvidia ${model} status=${status}`);
    }
    if (status === 429) {
      throw new PipelineError("llm_busy", `nvidia ${model} status=${status}`);
    }
    if (status && status >= 500) {
      throw new PipelineError("llm_error", `nvidia ${model} status=${status}`);
    }
    throw new PipelineError(
      "llm_error",
      `nvidia ${model} ${(e as Error)?.message ?? "unknown"}`,
    );
  }

  const call = response.choices[0]?.message?.tool_calls?.[0];
  if (!call || call.type !== "function" || call.function.name !== toolName) {
    throw new PipelineError(
      "extract_failed",
      `nvidia ${model} no emitió el tool ${toolName}`,
    );
  }

  if (process.env.TITULIA_DEBUG_LLM) {
    console.error(
      `[nvidia-debug ${model}] finish_reason=${response.choices[0]?.finish_reason} usage=${JSON.stringify(response.usage)}`,
    );
  }

  try {
    return JSON.parse(call.function.arguments);
  } catch (e) {
    throw new PipelineError(
      "extract_failed",
      `nvidia ${model} arguments no es JSON válido: ${(e as Error).message}`,
    );
  }
}
