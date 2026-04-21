// app/lib/llm.ts — reemplazo completo
import { classifyAnotaciones } from "./classify";
import { analyzeParsed, type AnalyzeTrace as AnalystTrace } from "./analyze";
import { parseCtl, type ParseTrace } from "./parse";
import { PipelineError } from "./errors";
import type { Estudio } from "./schema";

export interface AnalyzeTrace {
  parser: ParseTrace;
  analyst: AnalystTrace;
}

export interface AnalyzeSuccess {
  estudio: Estudio;
  trace: AnalyzeTrace;
}

function rejectedEstudio(parsed: Awaited<ReturnType<typeof parseCtl>>["parsed"]): Estudio {
  return {
    es_ctl_valido: false,
    razon_rechazo: parsed.razon_rechazo ?? "No reconocido como CTL",
    folio: parsed.folio,
    inmueble: parsed.inmueble,
    cadena_titulares: [],
    anotaciones: [
      {
        n: 1,
        fecha: "N/A",
        radicacion: "N/A",
        documento: "N/A",
        tipo: "otro",
        especificacion_raw: "N/A",
        valor_acto: null,
        de: [],
        a: [],
        cancela_anotacion: null,
        cancelada_por_anotacion: null,
        severidad: "info",
        nota: null,
      },
    ],
    hallazgos: { gravamenes: [], limitaciones: [], cautelares: [], falsa_tradicion: [] },
    verdict: { nivel: "apto", resumen: "N/A", cargas_vigentes: [], recomendaciones: [] },
  };
}

export async function analyzeCtl(ctlText: string): Promise<AnalyzeSuccess> {
  const { parsed, trace: parserTrace } = await parseCtl(ctlText);

  if (!parsed.es_ctl_valido) {
    return {
      estudio: rejectedEstudio(parsed),
      trace: {
        parser: parserTrace,
        analyst: { model: "haiku", attempts: 0, usedFallback: false },
      },
    };
  }

  const classified = classifyAnotaciones(parsed.anotaciones);
  const { output, trace: analystTrace } = await analyzeParsed(parsed, classified);

  const estudio: Estudio = {
    es_ctl_valido: true,
    razon_rechazo: null,
    folio: parsed.folio,
    inmueble: parsed.inmueble,
    cadena_titulares: output.cadena_titulares,
    anotaciones: classified,
    hallazgos: output.hallazgos,
    verdict: output.verdict,
  };

  return {
    estudio,
    trace: { parser: parserTrace, analyst: analystTrace },
  };
}

export { PipelineError };
