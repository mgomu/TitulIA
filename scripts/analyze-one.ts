/**
 * Local eval harness: analyze a single CTL (PDF or TXT) end-to-end.
 *
 *   bun scripts/analyze-one.ts _ctls/ctl-escobar-raw.pdf
 *   bun scripts/analyze-one.ts _ctls/synthetic/ctl-clean.txt
 *   bun scripts/analyze-one.ts _ctls/ctl-escobar-raw.pdf --save
 *
 * --save writes the output JSON to public/demo-analysis.json.
 */
import fs from "node:fs/promises";
import path from "node:path";

import { analyzeCtl } from "../app/lib/llm";
import { detectCtl } from "../app/lib/ctl-detect";
import { extractPdfText } from "../app/lib/pdf-extract";

function usage(): never {
  console.error("Usage: bun scripts/analyze-one.ts <path-to-ctl> [--save]");
  process.exit(2);
}

async function loadText(filePath: string): Promise<string> {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".pdf") {
    const buf = await fs.readFile(filePath);
    const result = await extractPdfText(new Uint8Array(buf));
    console.error(
      `[extract] ${path.basename(filePath)} — ${result.pageCount} pages, ${result.charCount} chars`,
    );
    return result.text;
  }
  if (ext === ".txt") {
    const text = await fs.readFile(filePath, "utf8");
    console.error(`[read] ${path.basename(filePath)} — ${text.length} chars`);
    return text;
  }
  throw new Error(`Unsupported extension ${ext}. Use .pdf or .txt`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) usage();
  const filePath = args[0];
  const save = args.includes("--save");

  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("ANTHROPIC_API_KEY no está seteada. Configura .env.local primero.");
    process.exit(2);
  }

  const text = await loadText(filePath);

  const detection = detectCtl(text);
  if (!detection.ok) {
    console.error(`[detect] ${JSON.stringify(detection)}`);
    if (detection.reason === "too_short") {
      console.error("El archivo no tiene suficiente texto (¿escaneado?).");
      process.exit(1);
    }
    console.error("No parece un CTL colombiano. Siguiendo de todos modos para ver qué hace Haiku.");
  } else {
    console.error(`[detect] ok — matched ${detection.matchedKeywords.length} keywords`);
  }

  const start = Date.now();
  const { estudio, trace } = await analyzeCtl(text);
  const elapsed = Date.now() - start;

  console.error(
    `[llm] parser.attempts=${trace.parser.attempts} analyst.model=${trace.analyst.model} analyst.attempts=${trace.analyst.attempts} fallback=${trace.analyst.usedFallback} elapsed=${elapsed}ms`,
  );
  console.error(
    `[verdict] nivel=${estudio.verdict.nivel} cargas_vigentes=${estudio.verdict.cargas_vigentes.length}`,
  );
  console.error(
    `[anotaciones] total=${estudio.anotaciones.length} grav=${estudio.hallazgos.gravamenes.length} cautelares=${estudio.hallazgos.cautelares.length} limit=${estudio.hallazgos.limitaciones.length}`,
  );

  if (save) {
    const outPath = "public/demo-analysis.json";
    await fs.writeFile(outPath, JSON.stringify(estudio, null, 2) + "\n", "utf8");
    console.error(`[save] wrote ${outPath}`);
  } else {
    process.stdout.write(JSON.stringify(estudio, null, 2) + "\n");
  }
}

main().catch((e) => {
  console.error("ERROR:", e);
  process.exit(1);
});
