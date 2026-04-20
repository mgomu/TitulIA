import type { NextRequest } from "next/server";

import { detectCtl } from "@/app/lib/ctl-detect";
import {
  PipelineError,
  errorCopy,
  errorPayload,
  type ErrorCode,
} from "@/app/lib/errors";
import { analyzeCtl } from "@/app/lib/llm";
import { extractPdfText } from "@/app/lib/pdf-extract";
import { checkLimits, clientIp } from "@/app/lib/ratelimit";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const MAX_BYTES = 4 * 1024 * 1024;
const ACCEPTED_MIME = ["application/pdf"];
const PDF_MAGIC = new Uint8Array([0x25, 0x50, 0x44, 0x46]);

type NdjsonEvent =
  | { stage: "receiving" }
  | { stage: "extracting" }
  | { stage: "analyzing" }
  | { stage: "validating" }
  | { stage: "done"; data: unknown; trace?: unknown }
  | { stage: "error"; code: ErrorCode; message: string; detail: string | null };

function envOk(): { ok: true } | { ok: false; missing: string[] } {
  const required = ["ANTHROPIC_API_KEY"];
  const missing = required.filter((k) => !process.env[k]);
  return missing.length === 0 ? { ok: true } : { ok: false, missing };
}

function hasPdfMagic(bytes: Uint8Array): boolean {
  if (bytes.length < PDF_MAGIC.length) return false;
  for (let i = 0; i < PDF_MAGIC.length; i++) {
    if (bytes[i] !== PDF_MAGIC[i]) return false;
  }
  return true;
}

export async function POST(req: NextRequest) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: NdjsonEvent) => {
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };

      try {
        send({ stage: "receiving" });

        const env = envOk();
        if (!env.ok) {
          send(
            errorPayload(
              "server_error",
              `Env vars faltantes: ${env.missing.join(", ")}`,
            ),
          );
          controller.close();
          return;
        }

        const ip = clientIp(req);
        const verdict = await checkLimits(ip);
        if (verdict.kind === "deny") {
          send(
            errorPayload(
              "rate_limited",
              verdict.scope === "global"
                ? "Límite global alcanzado — reintenta en una hora"
                : `Reintenta después de ${new Date(verdict.reset).toISOString()}`,
            ),
          );
          controller.close();
          return;
        }

        let formData: FormData;
        try {
          formData = await req.formData();
        } catch {
          send(errorPayload("bad_request", "No se pudo leer el form-data"));
          controller.close();
          return;
        }

        const file = formData.get("file");
        if (!(file instanceof File)) {
          send(errorPayload("bad_request", "Falta el campo file"));
          controller.close();
          return;
        }

        if (file.size === 0) {
          send(errorPayload("bad_request", "Archivo vacío"));
          controller.close();
          return;
        }
        if (file.size > MAX_BYTES) {
          send(errorPayload("too_large"));
          controller.close();
          return;
        }
        if (file.type && !ACCEPTED_MIME.includes(file.type)) {
          send(errorPayload("not_pdf", `MIME recibido: ${file.type}`));
          controller.close();
          return;
        }

        const bytes = new Uint8Array(await file.arrayBuffer());
        if (!hasPdfMagic(bytes)) {
          send(errorPayload("not_pdf", "Magic bytes %PDF no encontrados"));
          controller.close();
          return;
        }

        send({ stage: "extracting" });

        let extracted: Awaited<ReturnType<typeof extractPdfText>>;
        try {
          extracted = await extractPdfText(bytes);
        } catch (e) {
          send(
            errorPayload(
              "extract_failed",
              `pdfjs error: ${(e as Error)?.message ?? "unknown"}`,
            ),
          );
          controller.close();
          return;
        }

        const detection = detectCtl(extracted.text);
        if (!detection.ok) {
          const code: ErrorCode =
            detection.reason === "too_short" ? "scanned_pdf" : "not_ctl";
          send(errorPayload(code));
          controller.close();
          return;
        }

        send({ stage: "analyzing" });

        let result: Awaited<ReturnType<typeof analyzeCtl>>;
        try {
          result = await analyzeCtl(extracted.text);
        } catch (e) {
          if (e instanceof PipelineError) {
            send(errorPayload(e.code, e.detail));
          } else {
            send(
              errorPayload(
                "server_error",
                `Unexpected: ${(e as Error)?.message ?? "unknown"}`,
              ),
            );
          }
          controller.close();
          return;
        }

        send({ stage: "validating" });

        if (!result.estudio.es_ctl_valido) {
          send(
            errorPayload(
              "not_ctl",
              result.estudio.razon_rechazo ?? errorCopy.not_ctl,
            ),
          );
          controller.close();
          return;
        }

        send({ stage: "done", data: result.estudio, trace: result.trace });
        controller.close();
      } catch (e) {
        send(
          errorPayload(
            "server_error",
            `Stream error: ${(e as Error)?.message ?? "unknown"}`,
          ),
        );
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
