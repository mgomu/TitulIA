/**
 * Full eval suite — runs 3 CTLs (1 real + 2 synthetic) through analyzeCtl
 * and emits a markdown table suitable for the README.
 *
 *   bun scripts/evals.ts                   # prints markdown + JSON to stdout
 *   bun scripts/evals.ts --json-out evals.json
 */
import fs from "node:fs/promises";
import path from "node:path";

import { analyzeCtl } from "../app/lib/llm";
import { detectCtl } from "../app/lib/ctl-detect";
import { extractPdfText } from "../app/lib/pdf-extract";
import type { Estudio } from "../app/lib/schema";

interface EvalCase {
  id: string;
  file: string;
  source: "real" | "synthetic";
  expect: {
    nivel: Estudio["verdict"]["nivel"];
    minCargasVigentes?: number;
    maxCargasVigentes?: number;
  };
}

const CASES: EvalCase[] = [
  {
    id: "escobar",
    file: "_ctls/ctl-escobar-raw.pdf",
    source: "real",
    expect: { nivel: "no_apto", minCargasVigentes: 1 },
  },
  {
    id: "clean",
    file: "_ctls/synthetic/ctl-clean.txt",
    source: "synthetic",
    expect: { nivel: "apto", maxCargasVigentes: 0 },
  },
  {
    id: "embargo-hipoteca",
    file: "_ctls/synthetic/ctl-embargo-hipoteca.txt",
    source: "synthetic",
    expect: { nivel: "no_apto", minCargasVigentes: 1 },
  },
];

interface CaseResult {
  case: EvalCase;
  zodValid: boolean;
  model: "haiku" | "minimax-m2.7" | null;
  attempts: number;
  usedFallback: boolean;
  elapsedMs: number;
  matricula: string | null;
  anotaciones: number;
  cargasVigentes: number;
  nivel: Estudio["verdict"]["nivel"] | null;
  verdictMatch: boolean;
  error: string | null;
}

async function loadText(filePath: string): Promise<string> {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".pdf") {
    const buf = await fs.readFile(filePath);
    const r = await extractPdfText(new Uint8Array(buf));
    return r.text;
  }
  return fs.readFile(filePath, "utf8");
}

async function runCase(c: EvalCase): Promise<CaseResult> {
  const out: CaseResult = {
    case: c,
    zodValid: false,
    model: null,
    attempts: 0,
    usedFallback: false,
    elapsedMs: 0,
    matricula: null,
    anotaciones: 0,
    cargasVigentes: 0,
    nivel: null,
    verdictMatch: false,
    error: null,
  };
  const start = Date.now();
  try {
    const text = await loadText(c.file);
    const d = detectCtl(text);
    if (!d.ok && d.reason === "too_short") {
      throw new Error(`CTL too short (${d.extractedChars} chars)`);
    }
    const { estudio, trace } = await analyzeCtl(text);
    out.zodValid = true;
    out.model = trace.analyst.model;
    out.attempts = trace.analyst.attempts;
    out.usedFallback = trace.analyst.usedFallback;
    out.matricula = estudio.folio.matricula;
    out.anotaciones = estudio.anotaciones.length;
    out.cargasVigentes = estudio.verdict.cargas_vigentes.length;
    out.nivel = estudio.verdict.nivel;

    let verdictMatch = estudio.verdict.nivel === c.expect.nivel;
    if (c.expect.minCargasVigentes != null) {
      verdictMatch = verdictMatch && out.cargasVigentes >= c.expect.minCargasVigentes;
    }
    if (c.expect.maxCargasVigentes != null) {
      verdictMatch = verdictMatch && out.cargasVigentes <= c.expect.maxCargasVigentes;
    }
    out.verdictMatch = verdictMatch;
  } catch (e) {
    out.error = e instanceof Error ? e.message : String(e);
  } finally {
    out.elapsedMs = Date.now() - start;
  }
  return out;
}

function mdTable(results: CaseResult[]): string {
  const pct = (n: number, d: number) => (d === 0 ? "—" : `${Math.round((100 * n) / d)}%`);
  const zodOk = results.filter((r) => r.zodValid).length;
  const verdictOk = results.filter((r) => r.verdictMatch).length;

  const lines: string[] = [];
  lines.push("| Caso | Tipo | Zod | Modelo | Attempts | Matrícula | Anotaciones | Cargas | Verdict | Esperado | OK |");
  lines.push("|------|------|-----|--------|----------|-----------|-------------|--------|---------|----------|----|");
  for (const r of results) {
    const zod = r.zodValid ? "✓" : "✗";
    const verdictOk = r.verdictMatch ? "✓" : "✗";
    const model = r.model
      ? `${r.model}${r.usedFallback ? " (fb)" : ""}`
      : "—";
    const esperado = r.case.expect.nivel;
    const nivel = r.nivel ?? "—";
    const err = r.error ? ` · ${r.error.slice(0, 40)}` : "";
    lines.push(
      `| ${r.case.id} | ${r.case.source} | ${zod} | ${model} | ${r.attempts} | ${
        r.matricula ?? "—"
      } | ${r.anotaciones} | ${r.cargasVigentes} | ${nivel}${err} | ${esperado} | ${verdictOk} |`,
    );
  }
  lines.push("");
  lines.push(
    `**Resumen:** ${zodOk}/${results.length} Zod-valid (${pct(zodOk, results.length)}), ${verdictOk}/${results.length} verdict esperado (${pct(verdictOk, results.length)}).`,
  );
  return lines.join("\n");
}

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("ANTHROPIC_API_KEY no está seteada. Configura .env.local primero.");
    process.exit(2);
  }

  const jsonOutIdx = process.argv.indexOf("--json-out");
  const jsonOut = jsonOutIdx > -1 ? process.argv[jsonOutIdx + 1] : null;

  const results: CaseResult[] = [];
  for (const c of CASES) {
    process.stderr.write(`▶ ${c.id} ... `);
    const r = await runCase(c);
    results.push(r);
    process.stderr.write(
      r.zodValid
        ? `zod:✓ verdict:${r.verdictMatch ? "✓" : "✗"} ${r.elapsedMs}ms\n`
        : `zod:✗ ${r.error}\n`,
    );
  }

  const md = mdTable(results);
  process.stdout.write(md + "\n");

  if (jsonOut) {
    await fs.writeFile(jsonOut, JSON.stringify(results, null, 2), "utf8");
    console.error(`[json-out] wrote ${jsonOut}`);
  }

  const allZodOk = results.every((r) => r.zodValid);
  process.exit(allZodOk ? 0 : 1);
}

main().catch((e) => {
  console.error("FATAL:", e);
  process.exit(1);
});
