import { describe, expect, it } from "vitest";

import { detectCtl, normalize, MIN_EXTRACTED_CHARS } from "@/app/lib/ctl-detect";

describe("normalize", () => {
  it("elimina tildes y ñ", () => {
    expect(normalize("Matrícula")).toBe("matricula");
    expect(normalize("Medellín")).toBe("medellin");
    expect(normalize("año")).toBe("ano");
  });

  it("colapsa espacios", () => {
    expect(normalize("hola   mundo\n\ttabulado")).toBe("hola mundo tabulado");
  });
});

describe("detectCtl", () => {
  const longSample = ` ${"x".repeat(600)} `;

  it("rechaza texto corto como too_short", () => {
    const r = detectCtl("corto");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("too_short");
  });

  it("rechaza texto sin keywords SNR como no_snr_header", () => {
    const r = detectCtl(longSample);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("no_snr_header");
  });

  it("acepta CTL real con ≥2 keywords", () => {
    const txt = `
      Certificado de Tradicion
      Matrícula Inmobiliaria: 001-12345
      ${"relleno ".repeat(100)}
      Superintendencia de Notariado
    `;
    const r = detectCtl(txt);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.matchedKeywords.length).toBeGreaterThanOrEqual(2);
  });

  it("acepta con tildes normalizadas", () => {
    const txt = `
      CERTIFICADO DE TRADICIÓN Y LIBERTAD
      MATRÍCULA INMOBILIARIA Nº 050N-12345
      ${"línea ".repeat(120)}
      SUPERINTENDENCIA DE NOTARIADO Y REGISTRO
    `;
    const r = detectCtl(txt);
    expect(r.ok).toBe(true);
  });

  it("reporta extractedChars en el rechazo", () => {
    const r = detectCtl("x".repeat(100));
    expect(r.ok).toBe(false);
    if (!r.ok && r.reason === "too_short") {
      expect(r.extractedChars).toBe(100);
    }
  });

  it("MIN_EXTRACTED_CHARS está en 500", () => {
    expect(MIN_EXTRACTED_CHARS).toBe(500);
  });
});
