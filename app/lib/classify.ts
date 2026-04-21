import { lookupActo, parseActoFromEspecificacion } from "./acto-codigos";
import type {
  EstudioAnotacion,
  EstudioSeveridad,
  EstudioTipoAnotacion,
  ParsedAnotacion,
} from "./schema";

const CANCEL_REGEX =
  /Se cancela anotaci[oó]n(?:es)?\s+(?:N[o°º]\.?|Nro\.?|N[uú]mero|#)\s*:?\s*(\d{1,4})/i;

// NOTE: first match wins — if the cancel reference appears in both `documento` AND
// `especificacion_raw`, we only keep the first one found. The schema field is scalar;
// multi-reference cancellations (e.g. "Se cancelan anotaciones 4 y 7") are out of scope for v1.
function findCancelRef(a: ParsedAnotacion): number | null {
  for (const source of [a.documento, a.especificacion_raw]) {
    const m = source.match(CANCEL_REGEX);
    if (m) return Number(m[1]);
  }
  return null;
}

export function classifyAnotaciones(parsed: ParsedAnotacion[]): EstudioAnotacion[] {
  const classified: EstudioAnotacion[] = parsed.map((a) => {
    const codigo = parseActoFromEspecificacion(a.especificacion_raw);
    const entry = codigo ? lookupActo(codigo) : null;
    const tipo: EstudioTipoAnotacion = entry?.tipo ?? "otro";
    const severidad: EstudioSeveridad = entry?.severidad_default ?? "info";

    return {
      n: a.n,
      fecha: a.fecha,
      radicacion: a.radicacion,
      documento: a.documento,
      tipo,
      especificacion_raw: a.especificacion_raw,
      valor_acto: a.valor_acto,
      de: a.de,
      a: a.a,
      cancela_anotacion: findCancelRef(a),
      cancelada_por_anotacion: null,
      severidad,
      nota: null,
    };
  });

  // Resolve back-references: for each anotación with cancela_anotacion=N,
  // find anotación N in the set and set its cancelada_por_anotacion.
  // NOTE: last-canceller wins — if two anotaciones both claim to cancel the same target,
  // the later one in the iteration order overwrites the earlier. For CTLs (monotonic
  // anotación order) this means the most recent cancellation stands, which is usually
  // what a title analyst wants (e.g. a rectification that re-cancels a prior cancellation).
  const byN = new Map(classified.map((x) => [x.n, x]));
  for (const a of classified) {
    if (a.cancela_anotacion != null) {
      const target = byN.get(a.cancela_anotacion);
      if (target) target.cancelada_por_anotacion = a.n;
    }
  }

  return classified;
}
