const SNR_KEYWORDS = [
  "certificado de tradicion",
  "superintendencia de notariado",
  "folio de matricula",
  "matricula inmobiliaria",
  "oficina de registro de instrumentos publicos",
];

export const MIN_EXTRACTED_CHARS = 500;

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export type CtlDetectionResult =
  | { ok: true; matchedKeywords: string[] }
  | { ok: false; reason: "too_short" | "no_snr_header"; extractedChars: number };

export function detectCtl(text: string): CtlDetectionResult {
  const raw = text ?? "";
  if (raw.trim().length < MIN_EXTRACTED_CHARS) {
    return { ok: false, reason: "too_short", extractedChars: raw.trim().length };
  }
  const normalized = normalize(raw);
  const matched = SNR_KEYWORDS.filter((k) => normalized.includes(k));
  if (matched.length < 2) {
    return { ok: false, reason: "no_snr_header", extractedChars: raw.trim().length };
  }
  return { ok: true, matchedKeywords: matched };
}
