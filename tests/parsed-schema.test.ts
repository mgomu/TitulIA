import { describe, expect, it } from "vitest";
import { ParsedCtlSchema } from "@/app/lib/schema";

const validFolio = {
  matricula: "001-467517",
  orip: "Medellín Sur",
  circulo_registral: null,
  emision: "2021-08-03",
  hora_emision: null,
  vigencia_dias: 30,
  paginas: 8,
  pin: null,
  turno: null,
  estado_folio: "activo" as const,
  fecha_apertura: "1987-04-21",
};

const validInmueble = {
  direccion: "x",
  cedula_catastral: null,
  nupre: null,
  departamento: null,
  municipio: null,
  vereda_barrio: null,
  destinacion: "desconocida" as const,
  area_lote_m2: null,
  area_construida_m2: null,
  area_privada_m2: null,
  coeficiente: null,
  linderos: null,
};

const validAnotacion = {
  n: 1,
  fecha: "1987-04-20",
  radicacion: "87-27141",
  documento: "Escritura 4553",
  especificacion_raw: "109 COMPRAVENTA",
  valor_acto: null,
  de: [],
  a: [],
};

describe("ParsedCtlSchema", () => {
  it("acepta folio + inmueble + anotaciones crudas sin tipo/severidad", () => {
    const sample = {
      es_ctl_valido: true,
      razon_rechazo: null,
      folio: validFolio,
      inmueble: validInmueble,
      anotaciones: [validAnotacion],
    };
    const r = ParsedCtlSchema.safeParse(sample);
    expect(r.success).toBe(true);
  });

  it("rechaza si la anotación incluye 'severidad' (campo extra prohibido)", () => {
    const sample = {
      es_ctl_valido: true,
      razon_rechazo: null,
      folio: validFolio,
      inmueble: validInmueble,
      anotaciones: [{ ...validAnotacion, severidad: "info" }],
    };
    const r = ParsedCtlSchema.safeParse(sample);
    expect(r.success).toBe(false);
  });

  it("rechaza si la anotación incluye 'tipo' (campo extra prohibido)", () => {
    const sample = {
      es_ctl_valido: true,
      razon_rechazo: null,
      folio: validFolio,
      inmueble: validInmueble,
      anotaciones: [{ ...validAnotacion, tipo: "compraventa" }],
    };
    const r = ParsedCtlSchema.safeParse(sample);
    expect(r.success).toBe(false);
  });

  it("rechaza si incluye campos analíticos (cadena_titulares, hallazgos, verdict)", () => {
    const sample = {
      es_ctl_valido: true,
      razon_rechazo: null,
      folio: validFolio,
      inmueble: validInmueble,
      anotaciones: [validAnotacion],
      cadena_titulares: [],
    };
    const r = ParsedCtlSchema.safeParse(sample);
    expect(r.success).toBe(false);
  });

  it("requiere al menos 1 anotación", () => {
    const sample = {
      es_ctl_valido: true,
      razon_rechazo: null,
      folio: validFolio,
      inmueble: validInmueble,
      anotaciones: [],
    };
    const r = ParsedCtlSchema.safeParse(sample);
    expect(r.success).toBe(false);
  });

  it("tolera es_ctl_valido=false sin anotaciones (default [])", () => {
    const sample = {
      es_ctl_valido: false,
      razon_rechazo: "No es un CTL",
      folio: validFolio,
      inmueble: validInmueble,
    };
    const r = ParsedCtlSchema.safeParse(sample);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.anotaciones).toEqual([]);
  });

  it("acepta es_ctl_valido=false con razon_rechazo", () => {
    const sample = {
      es_ctl_valido: false,
      razon_rechazo: "No tiene encabezado SNR",
      folio: validFolio,
      inmueble: validInmueble,
      anotaciones: [validAnotacion],
    };
    const r = ParsedCtlSchema.safeParse(sample);
    expect(r.success).toBe(true);
  });

  it("acepta partes en de/a con estructura Parte", () => {
    const sample = {
      es_ctl_valido: true,
      razon_rechazo: null,
      folio: validFolio,
      inmueble: validInmueble,
      anotaciones: [
        {
          ...validAnotacion,
          de: [{ nombre: "X", identificacion: null, es_titular_actual: false }],
          a: [{ nombre: "Y", identificacion: "CC 123", es_titular_actual: true }],
        },
      ],
    };
    const r = ParsedCtlSchema.safeParse(sample);
    expect(r.success).toBe(true);
  });
});
