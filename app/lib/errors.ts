export type ErrorCode =
  | "not_pdf"
  | "too_large"
  | "scanned_pdf"
  | "not_ctl"
  | "llm_busy"
  | "llm_error"
  | "extract_failed"
  | "timeout"
  | "rate_limited"
  | "bad_request"
  | "server_error";

export const errorCopy: Record<ErrorCode, string> = {
  not_pdf: "Solo se aceptan archivos PDF.",
  too_large: "Archivo muy grande. Máx 4 MB (límite de Vercel Hobby).",
  scanned_pdf:
    "Este PDF no tiene texto seleccionable. v0 no soporta OCR — usa un CTL descargado directamente de la VUR.",
  not_ctl: "No detectamos que sea un Certificado de Tradición y Libertad colombiano.",
  llm_busy: "Servicio ocupado, intenta en 1 minuto.",
  llm_error: "Error del servicio de análisis. Intenta de nuevo.",
  extract_failed:
    "No pudimos extraer estructura confiable del CTL. Revisa el archivo o prueba el ejemplo precargado.",
  timeout: "El análisis tardó demasiado. Intenta de nuevo o usa el ejemplo precargado.",
  rate_limited: "Máximo 5 análisis por hora. Vuelve más tarde.",
  bad_request: "La solicitud no es válida.",
  server_error: "Algo salió mal de nuestro lado. Intenta de nuevo en un momento.",
};

export const errorHttpStatus: Record<ErrorCode, number> = {
  not_pdf: 400,
  too_large: 413,
  scanned_pdf: 422,
  not_ctl: 422,
  llm_busy: 503,
  llm_error: 502,
  extract_failed: 422,
  timeout: 504,
  rate_limited: 429,
  bad_request: 400,
  server_error: 500,
};

export class PipelineError extends Error {
  readonly code: ErrorCode;
  readonly detail?: string;

  constructor(code: ErrorCode, detail?: string) {
    super(errorCopy[code]);
    this.code = code;
    this.detail = detail;
  }
}

export function errorPayload(code: ErrorCode, detail?: string) {
  return {
    stage: "error" as const,
    code,
    message: errorCopy[code],
    detail: detail ?? null,
  };
}
