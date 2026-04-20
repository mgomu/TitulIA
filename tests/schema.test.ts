import { describe, expect, it } from "vitest";

import { EstudioSchema } from "@/app/lib/schema";

const validSample = {
  es_ctl_valido: true,
  razon_rechazo: null,
  folio: {
    matricula: "001-467517",
    orip: "Medellín Sur",
    circulo_registral: "001 - MEDELLIN SUR",
    emision: "2021-08-03",
    hora_emision: "11:55",
    vigencia_dias: 30,
    paginas: 8,
    pin: "210803403245993600",
    turno: "2021-307322",
    estado_folio: "activo",
    fecha_apertura: "1987-04-21",
  },
  inmueble: {
    direccion: "Loma de los Velasques",
    cedula_catastral: null,
    nupre: null,
    departamento: "Antioquia",
    municipio: "Medellín",
    vereda_barrio: null,
    destinacion: "desconocida",
    area_lote_m2: null,
    area_construida_m2: null,
    area_privada_m2: null,
    coeficiente: null,
    linderos: null,
  },
  cadena_titulares: [],
  anotaciones: [
    {
      n: 1,
      fecha: "1987-04-20",
      radicacion: "87-27141",
      documento: "Escritura 4553 del 20-12-1944 Notaría 2 Medellín",
      tipo: "compraventa",
      especificacion_raw: "109 COMPRAVENTA",
      valor_acto: null,
      de: [],
      a: [],
      cancela_anotacion: null,
      cancelada_por_anotacion: null,
      severidad: "info",
      nota: null,
    },
  ],
  hallazgos: {
    gravamenes: [],
    limitaciones: [],
    cautelares: [],
    falsa_tradicion: [],
  },
  verdict: {
    nivel: "apto",
    resumen: "El folio no presenta cargas vigentes.",
    cargas_vigentes: [],
    recomendaciones: [],
  },
};

describe("EstudioSchema", () => {
  it("acepta una muestra válida mínima", () => {
    const r = EstudioSchema.safeParse(validSample);
    expect(r.success).toBe(true);
  });

  it("rechaza tipo de anotación desconocido", () => {
    const bad = structuredClone(validSample) as typeof validSample;
    (bad.anotaciones[0] as Record<string, unknown>).tipo = "no_existe_este_tipo";
    const r = EstudioSchema.safeParse(bad);
    expect(r.success).toBe(false);
  });

  it("rechaza severidad fuera del enum", () => {
    const bad = structuredClone(validSample) as typeof validSample;
    (bad.anotaciones[0] as Record<string, unknown>).severidad = "alta";
    const r = EstudioSchema.safeParse(bad);
    expect(r.success).toBe(false);
  });

  it("rechaza verdict.nivel fuera del enum", () => {
    const bad = structuredClone(validSample) as typeof validSample;
    (bad.verdict as Record<string, unknown>).nivel = "quizas";
    const r = EstudioSchema.safeParse(bad);
    expect(r.success).toBe(false);
  });

  it("requiere al menos 1 anotación", () => {
    const bad = structuredClone(validSample);
    bad.anotaciones = [];
    const r = EstudioSchema.safeParse(bad);
    expect(r.success).toBe(false);
  });

  it("acepta es_ctl_valido=false con razon_rechazo", () => {
    const rejected = structuredClone(validSample) as Record<string, unknown>;
    rejected.es_ctl_valido = false;
    rejected.razon_rechazo = "Falta header SNR";
    const r = EstudioSchema.safeParse(rejected);
    expect(r.success).toBe(true);
  });

  it("normaliza nulls opcionales correctamente", () => {
    const r = EstudioSchema.safeParse(validSample);
    if (!r.success) throw new Error("should parse");
    expect(r.data.folio.hora_emision).toBe("11:55");
    expect(r.data.inmueble.cedula_catastral).toBeNull();
  });

  it("acepta cadena_titulares con cuotas explícitas", () => {
    const sample = structuredClone(validSample) as Record<string, unknown>;
    sample.cadena_titulares = [
      {
        desde_anotacion: 1,
        titulares: [
          { nombre: "JUAN PEREZ", identificacion: "CC 1.234", porcentaje: 60 },
          { nombre: "ANA GOMEZ", identificacion: null, porcentaje: 40 },
        ],
        porcentaje_presumido: false,
        desde_fecha: "2010-01-01",
        hasta_fecha: null,
      },
    ];
    const r = EstudioSchema.safeParse(sample);
    expect(r.success).toBe(true);
  });

  it("rechaza entrada de cadena_titulares sin titulares", () => {
    const sample = structuredClone(validSample) as Record<string, unknown>;
    sample.cadena_titulares = [
      {
        desde_anotacion: 1,
        titulares: [],
        porcentaje_presumido: false,
        desde_fecha: "2010-01-01",
        hasta_fecha: null,
      },
    ];
    const r = EstudioSchema.safeParse(sample);
    expect(r.success).toBe(false);
  });
});
