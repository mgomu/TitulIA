import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { analyzeCtl } from "../app/lib/llm";

const __dirname = dirname(fileURLToPath(import.meta.url));

async function main() {
  const path = join(__dirname, "ctl-escobar-raw.txt");
  const text = await readFile(path, "utf8");
  console.log(`[smoke] CTL path: ${path}`);
  console.log(`[smoke] CTL size: ${text.length} chars (~${Math.round(text.length / 4)} tokens)`);

  const t0 = Date.now();
  let result: Awaited<ReturnType<typeof analyzeCtl>>;
  try {
    result = await analyzeCtl(text);
  } catch (e) {
    const dt = Date.now() - t0;
    console.error(`[smoke] FAIL in ${dt}ms:`, e);
    process.exit(1);
  }
  const dt = Date.now() - t0;

  const { estudio, trace } = result;

  console.log(`[smoke] done in ${dt}ms`);
  console.log(`[smoke] parser.attempts=${trace.parser.attempts} (zodError?${trace.parser.lastZodError ? "yes" : "no"})`);
  console.log(`[smoke] analyst.model=${trace.analyst.model} attempts=${trace.analyst.attempts} fallback=${trace.analyst.usedFallback}`);
  console.log(`[smoke] es_ctl_valido=${estudio.es_ctl_valido}`);
  console.log(`[smoke] anotaciones=${estudio.anotaciones.length}`);
  console.log(`[smoke] cadena_titulares=${estudio.cadena_titulares.length} etapas`);
  console.log(`[smoke] verdict.nivel=${estudio.verdict.nivel}`);
  console.log(`[smoke] verdict.resumen="${estudio.verdict.resumen}"`);
  console.log(`[smoke] hallazgos: gravamenes=${estudio.hallazgos.gravamenes.length} limitaciones=${estudio.hallazgos.limitaciones.length} cautelares=${estudio.hallazgos.cautelares.length} falsa_tradicion=${estudio.hallazgos.falsa_tradicion.length}`);

  // Surface any "otro" anotaciones — they indicate codes not in the catalog
  const otros = estudio.anotaciones.filter((a) => a.tipo === "otro");
  if (otros.length > 0) {
    console.log(`[smoke] WARNING: ${otros.length} anotaciones classified as 'otro' — códigos no catalogados:`);
    for (const a of otros.slice(0, 10)) {
      console.log(`[smoke]   #${a.n}: "${a.especificacion_raw.slice(0, 80)}"`);
    }
  }

  // Basic sanity assertions
  const expected = {
    es_ctl_valido: true,
    min_anotaciones: 15,  // Escobar CTL has ~25 anotaciones
  };

  let failed = false;
  if (estudio.es_ctl_valido !== expected.es_ctl_valido) {
    console.error(`[smoke] FAIL: expected es_ctl_valido=${expected.es_ctl_valido}, got ${estudio.es_ctl_valido}`);
    failed = true;
  }
  if (estudio.anotaciones.length < expected.min_anotaciones) {
    console.error(`[smoke] FAIL: expected >= ${expected.min_anotaciones} anotaciones, got ${estudio.anotaciones.length}`);
    failed = true;
  }

  if (failed) {
    process.exit(1);
  }
  console.log(`[smoke] PASS`);
}

main().catch((e) => {
  console.error("[smoke] unhandled:", e);
  process.exit(1);
});
