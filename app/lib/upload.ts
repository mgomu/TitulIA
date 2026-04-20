import type { Dispatch } from "react";

import type { AppAction } from "./state";
import { EstudioSchema } from "./schema";
import type { ErrorCode } from "./errors";

type ServerEvent =
  | { stage: "receiving" | "extracting" | "analyzing" | "validating" }
  | { stage: "done"; data: unknown; trace?: unknown }
  | {
      stage: "error";
      code: ErrorCode;
      message: string;
      detail: string | null;
    };

function isServerEvent(x: unknown): x is ServerEvent {
  return !!x && typeof x === "object" && "stage" in (x as Record<string, unknown>);
}

export async function uploadAndStream(
  file: File,
  dispatch: Dispatch<AppAction>,
): Promise<void> {
  const body = new FormData();
  body.append("file", file);

  let response: Response;
  try {
    response = await fetch("/api/analyze", { method: "POST", body });
  } catch (e) {
    dispatch({
      type: "SET_ERROR",
      code: "server_error",
      detail: e instanceof Error ? e.message : null,
    });
    return;
  }

  if (!response.ok || !response.body) {
    dispatch({
      type: "SET_ERROR",
      code: "server_error",
      detail: `HTTP ${response.status}`,
    });
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      let event: unknown;
      try {
        event = JSON.parse(line);
      } catch {
        continue;
      }
      if (!isServerEvent(event)) continue;
      handleEvent(event, dispatch);
    }
  }
}

function handleEvent(event: ServerEvent, dispatch: Dispatch<AppAction>) {
  if (event.stage === "done") {
    const parsed = EstudioSchema.safeParse(event.data);
    if (parsed.success) {
      dispatch({ type: "SET_DATA", data: parsed.data });
    } else {
      dispatch({
        type: "SET_ERROR",
        code: "extract_failed",
        detail: "Respuesta no validó cliente",
      });
    }
    return;
  }
  if (event.stage === "error") {
    dispatch({
      type: "SET_ERROR",
      code: event.code,
      detail: event.detail,
    });
    return;
  }
  dispatch({ type: "SET_STAGE", stage: event.stage });
}
