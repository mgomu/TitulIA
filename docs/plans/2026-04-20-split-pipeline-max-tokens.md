# Split CTL pipeline — unblock max_tokens

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Partir la llamada única a Haiku (que emite el `Estudio` completo) en tres etapas — parser LLM, clasificador rule-based, analyst LLM — para que ningún `tool_use` exceda el budget de output tokens en CTLs con 40–80 anotaciones.

**Architecture:** `route.ts` no cambia externamente. Internamente `analyzeCtl()` orquesta: **(1) parse** (Haiku → `ParsedCtl`: folio + inmueble + anotaciones crudas con de/a/especificacion_raw/valor), **(2) classify** (TS puro usando catálogo SNR → añade `tipo`, `severidad`, resuelve enlaces `cancela/cancelada_por`), **(3) analyze** (Haiku → `AnalystOutput`: `cadena_titulares`, `hallazgos`, `verdict`). Luego ensambla el `Estudio` final que los componentes ya consumen.

**Tech Stack:** Next.js 16 + TypeScript + Anthropic SDK (tool_use) + Zod v4 + Vitest. Modelo primario `claude-haiku-4-5-20251001`, fallback `claude-sonnet-4-6`.

**Constraints:**
- El tipo público `Estudio` (consumido por 15+ componentes) no cambia.
- Tests existentes en `tests/schema.test.ts` deben seguir pasando sin edits.
- `route.ts` NDJSON stream sigue emitiendo los mismos `stage` (`receiving|extracting|analyzing|validating|done|error`).
- No agregamos OCR ni tocamos `ctl-detect.ts` / `pdf-extract.ts`.

---

## Task 1: Catálogo de códigos SNR

**Files:**
- Create: `app/lib/acto-codigos.ts`
- Test: `tests/acto-codigos.test.ts`

**Context:** El SNR asigna un código de 3 dígitos a cada tipo de acto (109 COMPRAVENTA, 157 EMBARGO EJECUTIVO, 410 HIPOTECA, 71x CANCELACIÓN…). En el OpenClaw esta tabla vive en `acto_codigos.json`. La trasladamos a TS para que el classifier la consuma sin I/O.

**IMPORTANT — real CTL format:** En `_ctls/ctl-escobar-raw.txt` el campo aparece como `ESPECIFICACION: : 106 ADJUDICACION POR LIQUIDACION DE LA COMUNIDAD`. El parser LLM pasará al clasificador un `especificacion_raw` que puede venir con o sin el prefijo `": :"`. El regex debe tolerar ambos formatos.

**Step 1: Write the failing test**

```ts
// tests/acto-codigos.test.ts
import { describe, expect, it } from "vitest";
import { lookupActo, parseActoFromEspecificacion } from "@/app/lib/acto-codigos";

describe("acto-codigos catalog", () => {
  it("resuelve 307 COMPRAVENTA CUOTA a transferencia info", () => {
    const r = lookupActo("307");
    expect(r).toEqual({
      codigo: "307",
      tipo: "compraventa",
      categoria: "TRANSFERENCIA",
      severidad_default: "info",
    });
  });

  it("resuelve 210 HIPOTECA a advertencia gravamen", () => {
    const r = lookupActo("210");
    expect(r?.tipo).toBe("hipoteca");
    expect(r?.severidad_default).toBe("advertencia");
    expect(r?.categoria).toBe("GRAVAMEN");
  });

  it("resuelve 430 EMBARGO EJECUTIVO a critica cautelar", () => {
    const r = lookupActo("430");
    expect(r?.severidad_default).toBe("critica");
    expect(r?.categoria).toBe("MEDIDA_CAUTELAR");
    expect(r?.tipo).toBe("embargo_ejecutivo");
  });

  it("resuelve 441 EMBARGO POR IMPUESTOS a critica", () => {
    const r = lookupActo("441");
    expect(r?.tipo).toBe("embargo_impuestos");
    expect(r?.severidad_default).toBe("critica");
  });

  it("resuelve 150 ADJUDICACION POR SUCESION", () => {
    expect(lookupActo("150")?.tipo).toBe("sucesion");
    expect(lookupActo("150")?.categoria).toBe("TRANSFERENCIA");
  });

  it("resuelve 313 FIDEICOMISO como limitación advertencia", () => {
    const r = lookupActo("313");
    expect(r?.tipo).toBe("fiducia");
    expect(r?.severidad_default).toBe("advertencia");
    expect(r?.categoria).toBe("LIMITACION");
  });

  it("resuelve 841/842 CANCELACION EMBARGO como info cancelacion", () => {
    expect(lookupActo("841")?.tipo).toBe("cancelacion_embargo");
    expect(lookupActo("841")?.severidad_default).toBe("info");
    expect(lookupActo("842")?.categoria).toBe("CANCELACION");
  });

  it("parsea código desde formato real del SNR con ': :' prefix", () => {
    expect(parseActoFromEspecificacion(": : 106 ADJUDICACION")).toBe("106");
    expect(parseActoFromEspecificacion("  307 COMPRAVENTA DERECHOS DE CUOTA")).toBe("307");
    expect(parseActoFromEspecificacion("210 HIPOTECA DERECHO")).toBe("210");
  });

  it("devuelve null si no hay código numérico", () => {
    expect(parseActoFromEspecificacion("sin codigo")).toBeNull();
    expect(parseActoFromEspecificacion("")).toBeNull();
  });

  it("devuelve null en código desconocido", () => {
    expect(lookupActo("999")).toBeNull();
  });
});
```

**Step 2: Run test to verify it fails**

```bash
bun run test -- acto-codigos
```

Expected: FAIL `Cannot find module '@/app/lib/acto-codigos'`.

**Step 3: Implement catalog**

Crear `app/lib/acto-codigos.ts` con el set mínimo de 26 códigos SNR. Estructura:

```ts
import type { EstudioSeveridad, EstudioTipoAnotacion } from "./schema";

export type ActoCategoria =
  | "TRANSFERENCIA"
  | "GRAVAMEN"
  | "LIMITACION"
  | "MEDIDA_CAUTELAR"
  | "CANCELACION"
  | "APERTURA"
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
  { codigo: "106", tipo: "adjudicacion",  categoria: "TRANSFERENCIA", severidad_default: "info" },  // ADJUDICACION POR LIQUIDACION DE COMUNIDAD
  { codigo: "150", tipo: "sucesion",      categoria: "TRANSFERENCIA", severidad_default: "info" },  // ADJUDICACION POR SUCESION
  { codigo: "301", tipo: "sucesion",      categoria: "TRANSFERENCIA", severidad_default: "info" },  // ADJUDICACION SUCESION DERECHO DE CUOTA
  { codigo: "307", tipo: "compraventa",   categoria: "TRANSFERENCIA", severidad_default: "info" },  // COMPRAVENTA DERECHOS DE CUOTA
  // TRANSFERENCIAS (info) — catálogo SNR habitual aún no observado en Escobar, pero frecuente
  { codigo: "109", tipo: "compraventa",   categoria: "TRANSFERENCIA", severidad_default: "info" },
  { codigo: "125", tipo: "permuta",       categoria: "TRANSFERENCIA", severidad_default: "info" },
  { codigo: "126", tipo: "donacion",      categoria: "TRANSFERENCIA", severidad_default: "info" },
  { codigo: "127", tipo: "dacion_en_pago",categoria: "TRANSFERENCIA", severidad_default: "info" },
  { codigo: "165", tipo: "englobe_desenglobe", categoria: "TRANSFERENCIA", severidad_default: "info" },
  { codigo: "259", tipo: "propiedad_horizontal", categoria: "LIMITACION", severidad_default: "advertencia" },
  // GRAVÁMENES (advertencia) — observados
  { codigo: "210", tipo: "hipoteca",      categoria: "GRAVAMEN", severidad_default: "advertencia" }, // HIPOTECA DERECHO
  { codigo: "212", tipo: "otro",          categoria: "GRAVAMEN", severidad_default: "advertencia" }, // VALORIZACION (no hay tipo dedicado)
  // GRAVÁMENES habituales
  { codigo: "410", tipo: "hipoteca",      categoria: "GRAVAMEN", severidad_default: "advertencia" },
  // LIMITACIONES (advertencia) — observado
  { codigo: "313", tipo: "fiducia",       categoria: "LIMITACION", severidad_default: "advertencia" }, // FIDEICOMISO CIVIL
  // LIMITACIONES habituales
  { codigo: "228", tipo: "patrimonio_familiar", categoria: "LIMITACION", severidad_default: "advertencia" },
  { codigo: "229", tipo: "afectacion_vivienda_familiar", categoria: "LIMITACION", severidad_default: "advertencia" },
  { codigo: "230", tipo: "servidumbre",   categoria: "LIMITACION", severidad_default: "advertencia" },
  // MEDIDAS CAUTELARES (crítica) — observadas
  { codigo: "430", tipo: "embargo_ejecutivo", categoria: "MEDIDA_CAUTELAR", severidad_default: "critica" }, // EMBARGO EJECUTIVO
  { codigo: "441", tipo: "embargo_impuestos", categoria: "MEDIDA_CAUTELAR", severidad_default: "critica" }, // EMBARGO POR IMPUESTOS MUNICIPALES
  // MEDIDAS CAUTELARES habituales
  { codigo: "157", tipo: "embargo_ejecutivo", categoria: "MEDIDA_CAUTELAR", severidad_default: "critica" },
  { codigo: "158", tipo: "embargo_impuestos", categoria: "MEDIDA_CAUTELAR", severidad_default: "critica" },
  { codigo: "159", tipo: "embargo_coactivo",  categoria: "MEDIDA_CAUTELAR", severidad_default: "critica" },
  { codigo: "160", tipo: "demanda",           categoria: "MEDIDA_CAUTELAR", severidad_default: "critica" },
  { codigo: "161", tipo: "medida_cautelar",   categoria: "MEDIDA_CAUTELAR", severidad_default: "critica" },
  { codigo: "162", tipo: "falsa_tradicion",   categoria: "MEDIDA_CAUTELAR", severidad_default: "critica" },
  // CANCELACIONES (info) — observadas
  { codigo: "780", tipo: "otro",                categoria: "CANCELACION", severidad_default: "info" }, // CANCELACION GRAVAMEN VALORIZACION
  { codigo: "841", tipo: "cancelacion_embargo", categoria: "CANCELACION", severidad_default: "info" }, // CANC. PROV. JUDICIAL EMBARGO
  { codigo: "842", tipo: "cancelacion_embargo", categoria: "CANCELACION", severidad_default: "info" }, // CANC. PROV. ADMIN. EMBARGO
  { codigo: "843", tipo: "otro",                categoria: "CANCELACION", severidad_default: "info" }, // CANC. FIDEICOMISO
  // CANCELACIONES habituales
  { codigo: "711", tipo: "cancelacion_hipoteca", categoria: "CANCELACION", severidad_default: "info" },
  { codigo: "712", tipo: "cancelacion_embargo",  categoria: "CANCELACION", severidad_default: "info" },
  { codigo: "713", tipo: "cancelacion_medida_cautelar", categoria: "CANCELACION", severidad_default: "info" },
  { codigo: "714", tipo: "cancelacion_demanda",  categoria: "CANCELACION", severidad_default: "info" },
  // ACLARACIONES (info)
  { codigo: "901", tipo: "aclaracion",    categoria: "ACLARACION", severidad_default: "info" },
  { codigo: "801", tipo: "aclaracion",    categoria: "ACLARACION", severidad_default: "info" },
  { codigo: "802", tipo: "correccion",    categoria: "ACLARACION", severidad_default: "info" },
] as const;

const BY_CODE = new Map(CATALOG.map((e) => [e.codigo, e]));

export function lookupActo(codigo: string): ActoEntry | null {
  return BY_CODE.get(codigo) ?? null;
}

// Tolera los formatos reales del SNR: ": : 106 ADJUDICACION", "  307 COMPRAVENTA", "210 HIPOTECA".
// Busca el primer grupo de 3 dígitos con word boundary.
export function parseActoFromEspecificacion(especificacion: string): string | null {
  const m = especificacion.match(/\b(\d{3})\b/);
  return m ? m[1] : null;
}

export function listCatalog(): readonly ActoEntry[] {
  return CATALOG;
}
```

**Step 4: Run test — should pass**

```bash
bun run test -- acto-codigos
```

Expected: 6 tests pass.

**Step 5: Commit**

```bash
git add app/lib/acto-codigos.ts tests/acto-codigos.test.ts
git commit -m "feat(lib): add SNR acto codes catalog for rule-based classification"
```

**Research note:** Los códigos provienen de dos fuentes: (1) observados directamente en `_ctls/ctl-escobar-raw.txt` (marcados en comentarios), (2) catálogo SNR habitual para tipos frecuentes que no aparecen en Escobar. El catálogo es ampliable — si aparecen códigos nuevos en otros CTLs, agregarlos con un PR.

---

## Task 2: Schema parseado (pre-clasificación)

**Files:**
- Modify: `app/lib/schema.ts` (agregar exports, NO tocar `EstudioSchema`)
- Test: `tests/parsed-schema.test.ts`

**Context:** El parser LLM solo extrae estructura cruda. No pide `tipo`, no pide `severidad`, no pide `cadena_titulares`, no pide `hallazgos`, no pide `verdict`. Eso recorta el output JSON ~60%.

**Step 1: Write the failing test**

```ts
// tests/parsed-schema.test.ts
import { describe, expect, it } from "vitest";
import { ParsedCtlSchema } from "@/app/lib/schema";

describe("ParsedCtlSchema", () => {
  it("acepta folio + inmueble + anotaciones crudas sin tipo/severidad", () => {
    const sample = {
      es_ctl_valido: true,
      razon_rechazo: null,
      folio: {
        matricula: "001-467517", orip: "Medellín Sur", circulo_registral: null,
        emision: "2021-08-03", hora_emision: null, vigencia_dias: 30, paginas: 8,
        pin: null, turno: null, estado_folio: "activo", fecha_apertura: "1987-04-21",
      },
      inmueble: {
        direccion: "x", cedula_catastral: null, nupre: null,
        departamento: null, municipio: null, vereda_barrio: null,
        destinacion: "desconocida", area_lote_m2: null, area_construida_m2: null,
        area_privada_m2: null, coeficiente: null, linderos: null,
      },
      anotaciones: [
        {
          n: 1, fecha: "1987-04-20", radicacion: "87-27141",
          documento: "Escritura 4553", especificacion_raw: "109 COMPRAVENTA",
          valor_acto: null, de: [], a: [],
        },
      ],
    };
    const r = ParsedCtlSchema.safeParse(sample);
    expect(r.success).toBe(true);
  });

  it("rechaza si se incluye 'severidad' (no debería venir del parser)", () => {
    const bad: Record<string, unknown> = {
      es_ctl_valido: true, razon_rechazo: null,
      folio: {/* …elide… */}, inmueble: {/* …elide… */},
      anotaciones: [{ n: 1, severidad: "info" /* campo extra */ }],
    };
    const r = ParsedCtlSchema.safeParse(bad);
    expect(r.success).toBe(false);
  });
});
```

Nota: para `safeParse` rechace campos extra, usar `.strict()` en el schema.

**Step 2: Run test — FAIL (no export)**

**Step 3: Add schemas to `app/lib/schema.ts`**

Insertar al final del archivo, después de los exports existentes:

```ts
const ParsedParte = Parte; // reutiliza; el parser sí emite de/a
const ParsedAnotacion = z
  .object({
    n: z.number().int().min(1),
    fecha: z.string(),
    radicacion: z.string(),
    documento: z.string(),
    especificacion_raw: z.string(),
    valor_acto: z.number().nullable(),
    de: z.array(ParsedParte),
    a: z.array(ParsedParte),
  })
  .strict();

export const ParsedCtlSchema = z
  .object({
    es_ctl_valido: z.boolean(),
    razon_rechazo: z.string().nullable(),
    folio: Folio,
    inmueble: Inmueble,
    anotaciones: z.array(ParsedAnotacion).min(1),
  })
  .strict();

export type ParsedCtl = z.infer<typeof ParsedCtlSchema>;
export type ParsedAnotacion = z.infer<typeof ParsedAnotacion>;
```

Importante: `Parte`, `Folio`, `Inmueble` hoy son const locales. Para reutilizarlas en el nuevo schema sin romper nada, cambiar sus declaraciones de `const X = z.object(...)` a mantener const locales pero agregar los exports de `ParsedCtlSchema` reutilizando directamente las referencias locales (están en el mismo archivo, no requiere export).

**Step 4: Run tests — PASS (ambos)**

```bash
bun run test
```

Expected: `tests/schema.test.ts` y `tests/parsed-schema.test.ts` pasan.

**Step 5: Commit**

```bash
git add app/lib/schema.ts tests/parsed-schema.test.ts
git commit -m "feat(schema): add ParsedCtlSchema for pre-classification parser output"
```

---

## Task 3: Schema del analyst (post-clasificación)

**Files:**
- Modify: `app/lib/schema.ts`
- Test: `tests/analyst-schema.test.ts`

**Context:** El analyst solo emite los campos analíticos: `cadena_titulares`, `hallazgos`, `verdict`. No re-emite anotaciones. Output chico, fácil dentro de 8k tokens.

**Step 1: Write the failing test**

```ts
// tests/analyst-schema.test.ts
import { describe, expect, it } from "vitest";
import { AnalystOutputSchema } from "@/app/lib/schema";

describe("AnalystOutputSchema", () => {
  it("acepta output mínimo con arrays vacíos", () => {
    const r = AnalystOutputSchema.safeParse({
      cadena_titulares: [],
      hallazgos: { gravamenes: [], limitaciones: [], cautelares: [], falsa_tradicion: [] },
      verdict: { nivel: "apto", resumen: "Sin cargas.", cargas_vigentes: [], recomendaciones: [] },
    });
    expect(r.success).toBe(true);
  });

  it("rechaza verdict.nivel inválido", () => {
    const r = AnalystOutputSchema.safeParse({
      cadena_titulares: [],
      hallazgos: { gravamenes: [], limitaciones: [], cautelares: [], falsa_tradicion: [] },
      verdict: { nivel: "quizas", resumen: "x", cargas_vigentes: [], recomendaciones: [] },
    });
    expect(r.success).toBe(false);
  });
});
```

**Step 2: FAIL**

**Step 3: Add to `app/lib/schema.ts`**

Después de `ParsedCtlSchema`:

```ts
export const AnalystOutputSchema = z
  .object({
    cadena_titulares: EstudioSchema.shape.cadena_titulares,
    hallazgos: EstudioSchema.shape.hallazgos,
    verdict: EstudioSchema.shape.verdict,
  })
  .strict();

export type AnalystOutput = z.infer<typeof AnalystOutputSchema>;
```

**Step 4: PASS**

**Step 5: Commit**

```bash
git add app/lib/schema.ts tests/analyst-schema.test.ts
git commit -m "feat(schema): add AnalystOutputSchema for analyst-only LLM output"
```

---

## Task 4: Clasificador rule-based

**Files:**
- Create: `app/lib/classify.ts`
- Test: `tests/classify.test.ts`

**Context:** Toma `ParsedCtl` y devuelve `Anotacion[]` (tipo del `EstudioSchema`), añadiendo `tipo`, `severidad`, `cancela_anotacion`, `cancelada_por_anotacion`, `nota`. Sin LLM.

**Step 1: Write the failing tests**

```ts
// tests/classify.test.ts
import { describe, expect, it } from "vitest";
import { classifyAnotaciones } from "@/app/lib/classify";
import type { ParsedAnotacion } from "@/app/lib/schema";

const mk = (p: Partial<ParsedAnotacion>): ParsedAnotacion => ({
  n: 1, fecha: "2020-01-01", radicacion: "r", documento: "d",
  especificacion_raw: "", valor_acto: null, de: [], a: [], ...p,
});

describe("classifyAnotaciones", () => {
  it("asigna tipo y severidad desde código 109", () => {
    const [r] = classifyAnotaciones([mk({ especificacion_raw: "109 COMPRAVENTA" })]);
    expect(r.tipo).toBe("compraventa");
    expect(r.severidad).toBe("info");
  });

  it("asigna critica a 157 EMBARGO", () => {
    const [r] = classifyAnotaciones([mk({ especificacion_raw: "157 EMBARGO EJECUTIVO" })]);
    expect(r.severidad).toBe("critica");
    expect(r.tipo).toBe("embargo_ejecutivo");
  });

  it("detecta 'Se cancela anotación No: 3' y enlaza cancela/cancelada_por", () => {
    const parsed = [
      mk({ n: 3, especificacion_raw: "410 HIPOTECA" }),
      mk({ n: 5, especificacion_raw: "711 CANCELACION HIPOTECA", documento: "Se cancela anotación No: 3" }),
    ];
    const out = classifyAnotaciones(parsed);
    expect(out[1].cancela_anotacion).toBe(3);
    expect(out[0].cancelada_por_anotacion).toBe(5);
  });

  it("fallback a tipo 'otro' y severidad 'info' si código no está en el catálogo", () => {
    const [r] = classifyAnotaciones([mk({ especificacion_raw: "999 DESCONOCIDO" })]);
    expect(r.tipo).toBe("otro");
    expect(r.severidad).toBe("info");
  });

  it("preserva n, fecha, partes y especificacion_raw", () => {
    const input = mk({ n: 7, fecha: "2019-06-01", especificacion_raw: "109 x", a: [{ nombre: "X", identificacion: null, es_titular_actual: true }] });
    const [r] = classifyAnotaciones([input]);
    expect(r.n).toBe(7);
    expect(r.fecha).toBe("2019-06-01");
    expect(r.a[0].nombre).toBe("X");
  });
});
```

**Step 2: FAIL**

**Step 3: Implement `app/lib/classify.ts`**

```ts
import { lookupActo, parseActoFromEspecificacion } from "./acto-codigos";
import type { ParsedAnotacion } from "./schema";
import type { EstudioAnotacion, EstudioSeveridad, EstudioTipoAnotacion } from "./schema";

const CANCEL_REGEX = /Se cancela anotaci[oó]n\s+(?:No\.?:?\s*|n[uú]mero\s+)?(\d{1,3})/i;

export function classifyAnotaciones(parsed: ParsedAnotacion[]): EstudioAnotacion[] {
  const classified: EstudioAnotacion[] = parsed.map((a) => {
    const codigo = parseActoFromEspecificacion(a.especificacion_raw);
    const entry = codigo ? lookupActo(codigo) : null;
    const tipo: EstudioTipoAnotacion = entry?.tipo ?? "otro";
    const severidad: EstudioSeveridad = entry?.severidad_default ?? "info";
    const cancelMatch = [a.documento, a.especificacion_raw]
      .map((s) => s.match(CANCEL_REGEX))
      .find((m): m is RegExpMatchArray => !!m);
    const cancela_anotacion = cancelMatch ? Number(cancelMatch[1]) : null;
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
      cancela_anotacion,
      cancelada_por_anotacion: null,
      severidad,
      nota: null,
    };
  });

  // Resuelve backreference cancelada_por_anotacion
  const byN = new Map(classified.map((x) => [x.n, x]));
  for (const a of classified) {
    if (a.cancela_anotacion != null) {
      const target = byN.get(a.cancela_anotacion);
      if (target) target.cancelada_por_anotacion = a.n;
    }
  }
  return classified;
}
```

**Step 4: PASS — 5 tests**

**Step 5: Commit**

```bash
git add app/lib/classify.ts tests/classify.test.ts
git commit -m "feat(lib): rule-based classifier for anotaciones (tipo, severidad, cancel links)"
```

---

## Task 5: Prompt del parser

**Files:**
- Modify: `app/lib/prompt.ts`

**Context:** Separar el prompt actual en dos. `SYSTEM_PROMPT_PARSER` solo instruye extracción cruda (sin cadena, sin hallazgos, sin verdict, sin severidad, sin tipo). `SYSTEM_PROMPT_ANALYST` solo instruye análisis.

**Step 1: Add parser prompt**

En `app/lib/prompt.ts`, agregar al final (sin borrar el existente todavía):

```ts
export const SYSTEM_PROMPT_PARSER = `Eres un extractor estructural de Certificados de Tradición y Libertad (CTL) colombianos emitidos por la Superintendencia de Notariado y Registro (SNR).

Tu única tarea: emitir datos crudos mediante la herramienta emit_parsed_ctl. NO clasifiques, NO analices, NO reconstruyas cadena de titulares, NO emitas hallazgos ni verdict. Solo extrae lo que ves literalmente en el texto.

Reglas:
1. Si el texto no es un CTL colombiano válido, emite es_ctl_valido=false, llena razon_rechazo y deja arrays con un placeholder mínimo o el mejor-esfuerzo de los campos obligatorios (el cliente los descartará).
2. Fechas en ISO YYYY-MM-DD. Convierte DD-MM-YYYY a ISO.
3. Valores monetarios: número en pesos sin separadores ni símbolos. null si no aparece.
4. Para cada anotación: preserva \`especificacion_raw\` **literalmente** como aparece en el CTL (incluye el código numérico de 3 dígitos si está presente: "109 COMPRAVENTA", "410 HIPOTECA"). Esto es crítico — el clasificador downstream depende de este texto.
5. Para partes (de/a): nombre exactamente como aparece, \`identificacion\` null si no hay CC/NIT, \`es_titular_actual\`=true solo si el CTL lo marca con X o indicador equivalente.
6. No inventes. Campos ausentes → null cuando el schema lo permita.
7. Sé exhaustivo en anotaciones: inclúyelas TODAS, en orden cronológico ascendente.

Responde EXCLUSIVAMENTE llamando a emit_parsed_ctl. Nada de texto libre.`;

export function buildParserUserPrompt(ctlText: string): string {
  return `Texto extraído del PDF de un CTL:

<ctl>
${ctlText}
</ctl>

Emite ahora emit_parsed_ctl con la extracción literal completa.`;
}

export function buildParserRetryPrompt(ctlText: string, zodError: string): string {
  return `Tu respuesta anterior no validó contra el schema:

<error_zod>
${zodError}
</error_zod>

Corrige los campos señalados y vuelve a emitir emit_parsed_ctl. CTL sin cambios:

<ctl>
${ctlText}
</ctl>`;
}
```

**Step 2: Commit** (sin tests — es solo copy)

```bash
git add app/lib/prompt.ts
git commit -m "feat(prompt): add parser system prompt for raw extraction only"
```

---

## Task 6: Prompt del analyst

**Files:**
- Modify: `app/lib/prompt.ts`

**Step 1: Add analyst prompt**

```ts
export const SYSTEM_PROMPT_ANALYST = `Eres un abogado colombiano experto en derecho registral. Recibes un CTL ya parseado y clasificado, y tu tarea es emitir el análisis jurídico mediante la herramienta emit_analyst_output.

Marco legal: Ley 1579 de 2012, Decreto-Ley 1250 de 1970, Ley 70 de 1931, Ley 258 de 1996, Código Civil (Libro II).

Entrada que recibes:
- folio (metadata del certificado)
- inmueble (datos físicos)
- anotaciones: lista ya clasificada con \`tipo\`, \`severidad\`, \`cancela_anotacion\`, \`cancelada_por_anotacion\`. NO re-clasifiques. Confía en la clasificación.

Tu output (solo analítico):

1. **cadena_titulares**: reconstruye siguiendo anotaciones de tipo \`compraventa\`, \`permuta\`, \`donacion\`, \`sucesion\`, \`adjudicacion\`, \`dacion_en_pago\` en orden cronológico. Ignora hipotecas, embargos y cancelaciones para la cadena. Cada etapa agrupa a TODOS los co-titulares vigentes de ese tramo.
   - Cuotas: si el CTL las indica explícitamente, úsalas (\`porcentaje_presumido=false\`). Si es sucesión/adjudicación entre N sin distinción, reparte 100/N (\`porcentaje_presumido=true\`). Si ambiguo, \`porcentaje=null\` (\`porcentaje_presumido=false\`).

2. **hallazgos** en 4 categorías:
   - gravamenes: hipotecas y gravámenes reales (vigentes y no vigentes).
   - limitaciones: patrimonio familia, afectación vivienda, servidumbres, propiedad horizontal.
   - cautelares: embargos, demandas, medidas cautelares, prohibiciones.
   - falsa_tradicion: anotaciones de falsa tradición.
   Una anotación es \`vigente=true\` si \`cancelada_por_anotacion == null\` Y su severidad no es "info".

3. **verdict**:
   - apto: sin cargas vigentes (o solo info).
   - apto_reservas: hay advertencia vigente (hipoteca) identificable y manejable.
   - no_apto: al menos una carga crítica vigente (embargo, cautelar, falsa tradición).

Concisión obligatoria:
- detalle ≤ 220 chars
- resumen (verdict) ≤ 320 chars
- recomendaciones máx 5, ≤ 140 chars c/u

Responde EXCLUSIVAMENTE llamando a emit_analyst_output.`;

export function buildAnalystUserPrompt(parsedWithClass: string): string {
  return `Aquí el CTL ya parseado y clasificado. Emite tu análisis ahora.

<ctl_estructurado>
${parsedWithClass}
</ctl_estructurado>

Emite emit_analyst_output.`;
}

export function buildAnalystRetryPrompt(parsedWithClass: string, zodError: string): string {
  return `Tu respuesta anterior no validó contra el schema:

<error_zod>
${zodError}
</error_zod>

Corrige únicamente los campos señalados y re-emite emit_analyst_output.

<ctl_estructurado>
${parsedWithClass}
</ctl_estructurado>`;
}
```

**Step 2: Commit**

```bash
git add app/lib/prompt.ts
git commit -m "feat(prompt): add analyst system prompt for post-classification analysis"
```

---

## Task 7: Módulo parser LLM

**Files:**
- Create: `app/lib/parse.ts`
- Test: integración en Task 9 (no unit test — requiere mock de Anthropic)

**Context:** Extrae `ParsedCtl` con Haiku. Budget 12k output tokens (suficiente para 80 anotaciones sin campos analíticos).

**Step 1: Implement**

```ts
// app/lib/parse.ts
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

import { PipelineError } from "./errors";
import {
  SYSTEM_PROMPT_PARSER,
  buildParserUserPrompt,
  buildParserRetryPrompt,
} from "./prompt";
import { ParsedCtlSchema, type ParsedCtl } from "./schema";

const HAIKU = "claude-haiku-4-5-20251001";
const TOOL_NAME = "emit_parsed_ctl";
const MAX_TOKENS = 12000;

let inputSchema: Record<string, unknown> | null = null;
function getToolInputSchema() {
  if (!inputSchema) {
    const raw = z.toJSONSchema(ParsedCtlSchema, { target: "draft-7" }) as Record<string, unknown>;
    delete raw["$schema"];
    inputSchema = raw;
  }
  return inputSchema;
}

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!client) {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) throw new PipelineError("server_error", "ANTHROPIC_API_KEY no configurada");
    client = new Anthropic({ apiKey: key });
  }
  return client;
}

function formatZod(e: z.ZodError) {
  return e.issues.slice(0, 12).map((i) => `- ${i.path.join(".") || "(root)"}: ${i.message}`).join("\n");
}

async function callParser(messages: Anthropic.Messages.MessageParam[]): Promise<unknown> {
  const r = await getClient().messages.create({
    model: HAIKU,
    max_tokens: MAX_TOKENS,
    system: [{ type: "text", text: SYSTEM_PROMPT_PARSER, cache_control: { type: "ephemeral" } }],
    tools: [{
      name: TOOL_NAME,
      description: "Emite la extracción estructural cruda del CTL.",
      input_schema: getToolInputSchema() as Anthropic.Messages.Tool.InputSchema,
      cache_control: { type: "ephemeral" },
    }],
    tool_choice: { type: "tool", name: TOOL_NAME },
    messages,
  }).catch((e: unknown) => {
    const status = (e as { status?: number } | null)?.status;
    if (status === 429 || status === 529) throw new PipelineError("llm_busy", `parser ${status}`);
    if (status && status >= 500) throw new PipelineError("llm_error", `parser ${status}`);
    throw new PipelineError("llm_error", `parser ${(e as Error)?.message ?? "unknown"}`);
  });
  const block = r.content.find((b) => b.type === "tool_use");
  if (!block || block.type !== "tool_use" || block.name !== TOOL_NAME) {
    throw new PipelineError("extract_failed", `parser no emitió ${TOOL_NAME}`);
  }
  return block.input;
}

export interface ParseTrace { attempts: number; lastZodError?: string; }

export async function parseCtl(ctlText: string): Promise<{ parsed: ParsedCtl; trace: ParseTrace }> {
  const trace: ParseTrace = { attempts: 0 };
  const msgs: Anthropic.Messages.MessageParam[] = [{ role: "user", content: buildParserUserPrompt(ctlText) }];
  trace.attempts = 1;
  const first = await callParser(msgs);
  const p1 = ParsedCtlSchema.safeParse(first);
  if (p1.success) return { parsed: p1.data, trace };
  trace.lastZodError = formatZod(p1.error);
  trace.attempts = 2;
  const second = await callParser([...msgs, { role: "user", content: buildParserRetryPrompt(ctlText, trace.lastZodError) }]);
  const p2 = ParsedCtlSchema.safeParse(second);
  if (p2.success) return { parsed: p2.data, trace };
  trace.lastZodError = formatZod(p2.error);
  throw new PipelineError("extract_failed", `parser: ${trace.lastZodError}`);
}
```

**Step 2: Typecheck**

```bash
bunx tsc --noEmit
```

Expected: sin errores.

**Step 3: Commit**

```bash
git add app/lib/parse.ts
git commit -m "feat(lib): parseCtl — Haiku call for raw CTL extraction (12k tokens)"
```

---

## Task 8: Módulo analyst LLM

**Files:**
- Create: `app/lib/analyze.ts`

**Step 1: Implement**

Mismo patrón que `parse.ts`, pero:
- `SYSTEM_PROMPT_ANALYST`, `buildAnalystUserPrompt`, `buildAnalystRetryPrompt`.
- `AnalystOutputSchema`, tool name `emit_analyst_output`.
- Budget `MAX_TOKENS = 8000` (output analítico es chico).
- Fallback a `SONNET` **solo** si segundo Haiku falla (mismo comportamiento actual).

```ts
// app/lib/analyze.ts
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

import { PipelineError } from "./errors";
import {
  SYSTEM_PROMPT_ANALYST,
  buildAnalystUserPrompt,
  buildAnalystRetryPrompt,
} from "./prompt";
import { AnalystOutputSchema, type AnalystOutput, type ParsedCtl, type EstudioAnotacion } from "./schema";

const HAIKU = "claude-haiku-4-5-20251001";
const SONNET = "claude-sonnet-4-6";
const TOOL_NAME = "emit_analyst_output";
const MAX_TOKENS = 8000;

let inputSchema: Record<string, unknown> | null = null;
function getToolInputSchema() {
  if (!inputSchema) {
    const raw = z.toJSONSchema(AnalystOutputSchema, { target: "draft-7" }) as Record<string, unknown>;
    delete raw["$schema"];
    inputSchema = raw;
  }
  return inputSchema;
}

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!client) {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) throw new PipelineError("server_error", "ANTHROPIC_API_KEY no configurada");
    client = new Anthropic({ apiKey: key });
  }
  return client;
}

function formatZod(e: z.ZodError) {
  return e.issues.slice(0, 12).map((i) => `- ${i.path.join(".") || "(root)"}: ${i.message}`).join("\n");
}

async function callAnalyst(model: string, messages: Anthropic.Messages.MessageParam[]): Promise<unknown> {
  const r = await getClient().messages.create({
    model, max_tokens: MAX_TOKENS,
    system: [{ type: "text", text: SYSTEM_PROMPT_ANALYST, cache_control: { type: "ephemeral" } }],
    tools: [{
      name: TOOL_NAME,
      description: "Emite el análisis jurídico del CTL (cadena, hallazgos, verdict).",
      input_schema: getToolInputSchema() as Anthropic.Messages.Tool.InputSchema,
      cache_control: { type: "ephemeral" },
    }],
    tool_choice: { type: "tool", name: TOOL_NAME },
    messages,
  }).catch((e: unknown) => {
    const status = (e as { status?: number } | null)?.status;
    if (status === 429 || status === 529) throw new PipelineError("llm_busy", `analyst ${model} ${status}`);
    if (status && status >= 500) throw new PipelineError("llm_error", `analyst ${model} ${status}`);
    throw new PipelineError("llm_error", `analyst ${model} ${(e as Error)?.message ?? "unknown"}`);
  });
  const block = r.content.find((b) => b.type === "tool_use");
  if (!block || block.type !== "tool_use" || block.name !== TOOL_NAME) {
    throw new PipelineError("extract_failed", `analyst ${model} no emitió ${TOOL_NAME}`);
  }
  return block.input;
}

function renderParsedContext(parsed: ParsedCtl, classified: EstudioAnotacion[]): string {
  return JSON.stringify({ folio: parsed.folio, inmueble: parsed.inmueble, anotaciones: classified }, null, 2);
}

export interface AnalyzeTrace { model: "haiku" | "sonnet"; attempts: number; usedFallback: boolean; lastZodError?: string; }

export async function analyzeParsed(parsed: ParsedCtl, classified: EstudioAnotacion[]): Promise<{ output: AnalystOutput; trace: AnalyzeTrace }> {
  const trace: AnalyzeTrace = { model: "haiku", attempts: 0, usedFallback: false };
  const ctx = renderParsedContext(parsed, classified);

  const base: Anthropic.Messages.MessageParam[] = [{ role: "user", content: buildAnalystUserPrompt(ctx) }];
  trace.attempts = 1;
  const first = await callAnalyst(HAIKU, base);
  const p1 = AnalystOutputSchema.safeParse(first);
  if (p1.success) return { output: p1.data, trace };
  trace.lastZodError = formatZod(p1.error);

  trace.attempts = 2;
  const second = await callAnalyst(HAIKU, [...base, { role: "user", content: buildAnalystRetryPrompt(ctx, trace.lastZodError) }]);
  const p2 = AnalystOutputSchema.safeParse(second);
  if (p2.success) return { output: p2.data, trace };
  trace.lastZodError = formatZod(p2.error);

  trace.model = "sonnet"; trace.usedFallback = true; trace.attempts = 3;
  const third = await callAnalyst(SONNET, [
    { role: "user", content: buildAnalystUserPrompt(ctx) },
    { role: "user", content: buildAnalystRetryPrompt(ctx, trace.lastZodError) },
  ]);
  const p3 = AnalystOutputSchema.safeParse(third);
  if (p3.success) return { output: p3.data, trace };
  trace.lastZodError = formatZod(p3.error);
  throw new PipelineError("extract_failed", `analyst: ${trace.lastZodError}`);
}
```

**Step 2: Typecheck**

```bash
bunx tsc --noEmit
```

**Step 3: Commit**

```bash
git add app/lib/analyze.ts
git commit -m "feat(lib): analyzeParsed — Haiku call for post-classification analysis (8k tokens)"
```

---

## Task 9: Reescribir `llm.ts` como orquestador

**Files:**
- Modify: `app/lib/llm.ts`

**Context:** `llm.ts` ya no hace llamadas directas; delega a `parse.ts` + `classify.ts` + `analyze.ts` y ensambla el `Estudio` final. Mantiene exactamente la firma pública `analyzeCtl(ctlText): AnalyzeSuccess` que usa `route.ts`.

**Step 1: Replace content**

```ts
// app/lib/llm.ts — reemplazo completo
import { classifyAnotaciones } from "./classify";
import { analyzeParsed, type AnalyzeTrace as InnerAnalyzeTrace } from "./analyze";
import { parseCtl, type ParseTrace } from "./parse";
import { PipelineError } from "./errors";
import type { Estudio } from "./schema";

export interface AnalyzeTrace {
  parser: ParseTrace;
  analyst: InnerAnalyzeTrace;
}

export interface AnalyzeSuccess {
  estudio: Estudio;
  trace: AnalyzeTrace;
}

export async function analyzeCtl(ctlText: string): Promise<AnalyzeSuccess> {
  const { parsed, trace: parserTrace } = await parseCtl(ctlText);

  if (!parsed.es_ctl_valido) {
    // Devuelve un estudio inválido con razon_rechazo; route.ts ya mapea a error not_ctl.
    const estudio: Estudio = {
      es_ctl_valido: false,
      razon_rechazo: parsed.razon_rechazo ?? "No reconocido como CTL",
      folio: parsed.folio,
      inmueble: parsed.inmueble,
      cadena_titulares: [],
      anotaciones: [
        { n: 1, fecha: "N/A", radicacion: "N/A", documento: "N/A", tipo: "otro",
          especificacion_raw: "N/A", valor_acto: null, de: [], a: [],
          cancela_anotacion: null, cancelada_por_anotacion: null, severidad: "info", nota: null },
      ],
      hallazgos: { gravamenes: [], limitaciones: [], cautelares: [], falsa_tradicion: [] },
      verdict: { nivel: "apto", resumen: "N/A", cargas_vigentes: [], recomendaciones: [] },
    };
    return { estudio, trace: { parser: parserTrace, analyst: { model: "haiku", attempts: 0, usedFallback: false } } };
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
  return { estudio, trace: { parser: parserTrace, analyst: analystTrace } };
}

export { PipelineError };
```

**Step 2: Typecheck + existing tests**

```bash
bunx tsc --noEmit
bun run test
```

Expected: `tests/schema.test.ts` sigue pasando. El typecheck no debe romper `route.ts` (la firma `analyzeCtl` devuelve `{ estudio, trace }` igual que antes).

**Step 3: Commit**

```bash
git add app/lib/llm.ts
git commit -m "refactor(llm): orchestrate parse + classify + analyze pipeline"
```

---

## Task 10: Smoke test end-to-end con CTL real

**Files:**
- Create: `_ctls/pipeline-smoke-test.ts`

**Context:** Reutilizar el CTL de Escobar (`_ctls/ctl-escobar-raw.txt`, 125 KB) para verificar que el pipeline corre sin quedarse sin tokens. Requiere `ANTHROPIC_API_KEY` local.

**Step 1: Create script**

```ts
// _ctls/pipeline-smoke-test.ts
import { readFile } from "node:fs/promises";
import { analyzeCtl } from "../app/lib/llm";

async function main() {
  const text = await readFile(new URL("./ctl-escobar-raw.txt", import.meta.url), "utf8");
  console.log(`[smoke] CTL size: ${text.length} chars`);
  const t0 = Date.now();
  const { estudio, trace } = await analyzeCtl(text);
  const dt = Date.now() - t0;
  console.log(`[smoke] done in ${dt}ms`);
  console.log(`[smoke] parser attempts=${trace.parser.attempts}`);
  console.log(`[smoke] analyst attempts=${trace.analyst.attempts} fallback=${trace.analyst.usedFallback}`);
  console.log(`[smoke] anotaciones=${estudio.anotaciones.length} verdict=${estudio.verdict.nivel}`);
  console.log(`[smoke] cadena_titulares=${estudio.cadena_titulares.length} etapas`);
}
main().catch((e) => { console.error(e); process.exit(1); });
```

**Step 2: Run**

```bash
bunx tsx _ctls/pipeline-smoke-test.ts
```

Expected:
- Completa sin `PipelineError("extract_failed", …)`.
- `parser.attempts <= 2`, `analyst.attempts <= 2`, `usedFallback=false` para el CTL de Escobar.
- `anotaciones.length >= 40`, `verdict.nivel` consistente (el CTL de Escobar tiene cargas).

Si falla `extract_failed`, inspeccionar `trace.*.lastZodError` y ajustar prompt/schema.

**Step 3: Commit**

```bash
git add _ctls/pipeline-smoke-test.ts
git commit -m "test(smoke): end-to-end pipeline test against real Escobar CTL"
```

---

## Task 11: Limpiar prompt legacy

**Files:**
- Modify: `app/lib/prompt.ts`

**Context:** Una vez verificado el smoke test, eliminar el `SYSTEM_PROMPT`, `buildUserPrompt`, `buildRetryUserPrompt` legacy del archivo — ya nadie los importa.

**Step 1:** Grep para confirmar no-uso:

```bash
```

**Grep invocación:**

```
pattern: "SYSTEM_PROMPT\\b|buildUserPrompt|buildRetryUserPrompt"
path: app/
```

Expected: solo `app/lib/prompt.ts` los exporta, ningún consumidor.

**Step 2:** Borrar los tres símbolos legacy. Mantener solo `SYSTEM_PROMPT_PARSER`/`SYSTEM_PROMPT_ANALYST` y sus builders.

**Step 3: Typecheck + tests**

```bash
bunx tsc --noEmit && bun run test
```

**Step 4: Commit**

```bash
git add app/lib/prompt.ts
git commit -m "chore(prompt): remove legacy single-call prompt"
```

---

## Task 12: Actualizar `route.ts` trace shape (opcional)

**Files:**
- Modify: `app/api/analyze/route.ts:180`

**Context:** El `trace` del NDJSON `done` cambió de `{ model, attempts, usedFallback, lastZodError }` a `{ parser, analyst }`. Confirmar que el frontend no lo asume con la forma vieja.

**Step 1:** Grep consumidor:

```
pattern: "trace\\.(model|attempts|usedFallback|lastZodError)"
path: app/
```

Si aparecen usos, ajustarlos a `trace.analyst.model`, etc. Si no aparece nada (probable, es solo debug), no hay cambio.

**Step 2: Commit si hubo cambios**

---

## Out of scope (no ahora)

- Critique pass extra en el analyst (OpenClaw tiene 3 calls; arrancamos con 1+retry+fallback).
- Ajuste del catálogo de `acto-codigos.ts` basado en datos reales — Task 1 asume el set estándar; después del smoke test refinar si hay códigos faltantes.
- Streaming intermedio ("parseando…" / "analizando…") en el NDJSON — se puede agregar emitiendo `stage` nuevos si UX lo pide.
- OCR para PDFs escaneados (sigue bloqueado).

## Riesgos

- **Zod v4 + `.strict()`**: verificar que `z.toJSONSchema` no emite `additionalProperties: false` en el JSON Schema que mandamos a Anthropic — si lo hace, Anthropic puede rechazar. Si falla, quitar `.strict()` del schema JSON (solo conservarlo en Zod para validar el parse del response).
- **Códigos SNR fuera del catálogo**: caída silenciosa a `tipo=otro, severidad=info`. Smoke test debe imprimir `.filter(a => a.tipo === "otro").length` para detectar.
- **Regex de cancelación**: solo matchea variantes estándar. Si el CTL usa "cancela la anotación 3", no matchea. Iterar con `tests/classify.test.ts`.
