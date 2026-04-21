import type { EstudioSeveridad, EstudioTipoAnotacion } from "./schema";

export type ActoCategoria =
  | "TRANSFERENCIA"
  | "GRAVAMEN"
  | "LIMITACION"
  | "MEDIDA_CAUTELAR"
  | "CANCELACION"
  | "ACLARACION"
  | "OTRO";

export interface ActoEntry {
  codigo: string;
  tipo: EstudioTipoAnotacion;
  categoria: ActoCategoria;
  severidad_default: EstudioSeveridad;
}

const CATALOG: readonly ActoEntry[] = [
  // TRANSFERENCIAS (info) — observados en CTL Escobar
  { codigo: "106", tipo: "adjudicacion",  categoria: "TRANSFERENCIA", severidad_default: "info" },
  { codigo: "150", tipo: "sucesion",      categoria: "TRANSFERENCIA", severidad_default: "info" },
  { codigo: "301", tipo: "sucesion",      categoria: "TRANSFERENCIA", severidad_default: "info" },
  { codigo: "307", tipo: "compraventa",   categoria: "TRANSFERENCIA", severidad_default: "info" },
  // TRANSFERENCIAS habituales
  { codigo: "109", tipo: "compraventa",   categoria: "TRANSFERENCIA", severidad_default: "info" },
  { codigo: "125", tipo: "permuta",       categoria: "TRANSFERENCIA", severidad_default: "info" },
  { codigo: "126", tipo: "donacion",      categoria: "TRANSFERENCIA", severidad_default: "info" },
  { codigo: "127", tipo: "dacion_en_pago",categoria: "TRANSFERENCIA", severidad_default: "info" },
  { codigo: "165", tipo: "englobe_desenglobe", categoria: "TRANSFERENCIA", severidad_default: "info" },
  { codigo: "259", tipo: "propiedad_horizontal", categoria: "LIMITACION", severidad_default: "advertencia" },
  // GRAVÁMENES
  { codigo: "210", tipo: "hipoteca",      categoria: "GRAVAMEN", severidad_default: "advertencia" },
  { codigo: "212", tipo: "otro",          categoria: "GRAVAMEN", severidad_default: "advertencia" },
  { codigo: "410", tipo: "hipoteca",      categoria: "GRAVAMEN", severidad_default: "advertencia" },
  // LIMITACIONES
  { codigo: "313", tipo: "fiducia",       categoria: "LIMITACION", severidad_default: "advertencia" },
  { codigo: "228", tipo: "patrimonio_familiar", categoria: "LIMITACION", severidad_default: "advertencia" },
  { codigo: "229", tipo: "afectacion_vivienda_familiar", categoria: "LIMITACION", severidad_default: "advertencia" },
  { codigo: "230", tipo: "servidumbre",   categoria: "LIMITACION", severidad_default: "advertencia" },
  // MEDIDAS CAUTELARES
  { codigo: "430", tipo: "otro",              categoria: "GRAVAMEN",        severidad_default: "advertencia" }, // OLD SNR: VALORIZACION PLAN DE OBRAS
  { codigo: "441", tipo: "embargo_impuestos", categoria: "MEDIDA_CAUTELAR", severidad_default: "critica" },
  { codigo: "157", tipo: "embargo_ejecutivo", categoria: "MEDIDA_CAUTELAR", severidad_default: "critica" },
  { codigo: "158", tipo: "embargo_impuestos", categoria: "MEDIDA_CAUTELAR", severidad_default: "critica" },
  { codigo: "159", tipo: "embargo_coactivo",  categoria: "MEDIDA_CAUTELAR", severidad_default: "critica" },
  { codigo: "160", tipo: "demanda",           categoria: "MEDIDA_CAUTELAR", severidad_default: "critica" },
  { codigo: "161", tipo: "medida_cautelar",   categoria: "MEDIDA_CAUTELAR", severidad_default: "critica" },
  { codigo: "162", tipo: "falsa_tradicion",   categoria: "MEDIDA_CAUTELAR", severidad_default: "critica" },
  // CANCELACIONES (info)
  { codigo: "780", tipo: "otro",                categoria: "CANCELACION", severidad_default: "info" },
  { codigo: "841", tipo: "cancelacion_embargo", categoria: "CANCELACION", severidad_default: "info" },
  { codigo: "842", tipo: "cancelacion_embargo", categoria: "CANCELACION", severidad_default: "info" },
  { codigo: "843", tipo: "otro",                categoria: "CANCELACION", severidad_default: "info" },
  { codigo: "711", tipo: "cancelacion_hipoteca", categoria: "CANCELACION", severidad_default: "info" },
  { codigo: "712", tipo: "cancelacion_embargo",  categoria: "CANCELACION", severidad_default: "info" },
  { codigo: "713", tipo: "cancelacion_medida_cautelar", categoria: "CANCELACION", severidad_default: "info" },
  { codigo: "714", tipo: "cancelacion_demanda",  categoria: "CANCELACION", severidad_default: "info" },
  // ACLARACIONES
  { codigo: "901", tipo: "aclaracion",    categoria: "ACLARACION", severidad_default: "info" },
  { codigo: "801", tipo: "aclaracion",    categoria: "ACLARACION", severidad_default: "info" },
  { codigo: "802", tipo: "correccion",    categoria: "ACLARACION", severidad_default: "info" },
  // --- New 4-digit SNR codes (new format, co-exist with old 3-digit entries) ---
  { codigo: "0212", tipo: "otro",                categoria: "GRAVAMEN",        severidad_default: "advertencia" }, // 0212 VALORIZACION ESTE Y OTROS
  { codigo: "0301", tipo: "sucesion",            categoria: "TRANSFERENCIA",   severidad_default: "info" },        // 0301 ADJUDICACION SUCESION DERECHO DE CUOTA
  { codigo: "0307", tipo: "compraventa",         categoria: "TRANSFERENCIA",   severidad_default: "info" },        // 0307 COMPRAVENTA DERECHOS DE CUOTA
  { codigo: "0313", tipo: "fiducia",             categoria: "LIMITACION",      severidad_default: "advertencia" }, // 0313 CONSTITUCION DE FIDEICOMISO CIVIL
  { codigo: "0430", tipo: "embargo_ejecutivo",   categoria: "MEDIDA_CAUTELAR", severidad_default: "critica" },     // 0430 EMBARGO EJECUTIVO DERECHOS DE CUOTA
  { codigo: "0441", tipo: "embargo_impuestos",   categoria: "MEDIDA_CAUTELAR", severidad_default: "critica" },     // 0441 EMBARGO POR IMPUESTOS MUNICIPALES
  { codigo: "0841", tipo: "cancelacion_embargo", categoria: "CANCELACION",     severidad_default: "info" },        // 0841 CANCELACION PROVIDENCIA JUDICIAL DE EMBARGO
  { codigo: "0842", tipo: "cancelacion_embargo", categoria: "CANCELACION",     severidad_default: "info" },        // 0842 CANCELACION PROVIDENCIA ADMINISTRATIVA
  { codigo: "0843", tipo: "otro",                categoria: "CANCELACION",     severidad_default: "info" },        // 0843 CANCELACION POR VOLUNTAD DE LAS PARTES (FIDEICOMISO)
  { codigo: "0901", tipo: "aclaracion",          categoria: "ACLARACION",      severidad_default: "info" },        // 0901 ACLARACION
] as const;

const BY_CODE = new Map(CATALOG.map((e) => [e.codigo, e]));

export function lookupActo(codigo: string): ActoEntry | null {
  return BY_CODE.get(codigo) ?? null;
}

export function parseActoFromEspecificacion(especificacion: string): string | null {
  const m = especificacion.match(/(?:^|[^\d])(\d{3,4})(?=\s|$)/);
  return m ? m[1] : null;
}
