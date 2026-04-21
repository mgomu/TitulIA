import { describe, expect, it } from "vitest";
import { AnalystOutputSchema } from "@/app/lib/schema";

const validOutput = {
  cadena_titulares: [],
  hallazgos: { gravamenes: [], limitaciones: [], cautelares: [], falsa_tradicion: [] },
  verdict: { nivel: "apto" as const, resumen: "Sin cargas.", cargas_vigentes: [], recomendaciones: [] },
};

describe("AnalystOutputSchema", () => {
  it("acepta output mínimo con arrays vacíos", () => {
    const r = AnalystOutputSchema.safeParse(validOutput);
    expect(r.success).toBe(true);
  });

  it("rechaza verdict.nivel inválido", () => {
    const bad = structuredClone(validOutput) as Record<string, unknown>;
    (bad.verdict as Record<string, unknown>).nivel = "quizas";
    const r = AnalystOutputSchema.safeParse(bad);
    expect(r.success).toBe(false);
  });

  it("acepta cadena_titulares con co-titulares y porcentajes", () => {
    const sample = structuredClone(validOutput) as Record<string, unknown>;
    sample.cadena_titulares = [
      {
        desde_anotacion: 1,
        titulares: [
          { nombre: "A", identificacion: null, porcentaje: 50 },
          { nombre: "B", identificacion: null, porcentaje: 50 },
        ],
        porcentaje_presumido: false,
        desde_fecha: "2020-01-01",
        hasta_fecha: null,
      },
    ];
    const r = AnalystOutputSchema.safeParse(sample);
    expect(r.success).toBe(true);
  });

  it("rechaza campos extra top-level (strict)", () => {
    const bad = { ...validOutput, folio: {} };
    const r = AnalystOutputSchema.safeParse(bad);
    expect(r.success).toBe(false);
  });

  it("rechaza anotaciones top-level (strict)", () => {
    const bad = { ...validOutput, anotaciones: [] };
    const r = AnalystOutputSchema.safeParse(bad);
    expect(r.success).toBe(false);
  });

  it("requiere las 4 categorías en hallazgos", () => {
    const bad = structuredClone(validOutput) as Record<string, unknown>;
    delete (bad.hallazgos as Record<string, unknown>).falsa_tradicion;
    const r = AnalystOutputSchema.safeParse(bad);
    expect(r.success).toBe(false);
  });
});
