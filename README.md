# TitulIA · Estudio de Títulos

> Convierte un Certificado de Tradición y Libertad (CTL) colombiano en un estudio
> de títulos jurídico estructurado, con semáforo de riesgo y verdict (apto /
> apto con reservas / no apto), usando **Claude Haiku 4.5** con `tool_use`
> forzado y validación Zod.

**Demo técnico — no sustituye asesoría jurídica profesional.**

> Live demo: `https://titulia.vercel.app` *(pendiente deploy)*

## Qué resuelve

Un estudio de títulos en Colombia toma típicamente **2 a 4 horas** de trabajo de
abogado. Este prototipo lo produce en **~30 segundos**. Extrae:

- Folio: matrícula, ORIP, vigencia, estado
- Inmueble: dirección, cédula catastral, destinación, áreas, linderos
- Cadena de tradición: anotaciones cronológicas con partes, documento y tipo
- Hallazgos clasificados: gravámenes, limitaciones, medidas cautelares, falsa tradición
- Verdict jurídico con cargas vigentes y recomendaciones

## Stack

| Layer              | Tech                                                                 |
|--------------------|----------------------------------------------------------------------|
| Framework          | Next.js 16 (App Router, Turbopack)                                   |
| Language           | TypeScript (`strict`)                                                |
| Styling            | CSS (variables)                                                      |
| Runtime            | Vercel Node.js (60s maxDuration + NDJSON streaming)                  |
| PDF extraction     | `pdfjs-dist/legacy` con cmaps + standard_fonts (Vercel-safe)         |
| LLM                | Anthropic `claude-haiku-4-5-20251001` → fallback NVIDIA NIM `minimaxai/minimax-m2.7` |
| Structured output  | Tool use forzado (`tool_choice: {type:"tool"}`) + Zod 4 validation   |
| Rate limiting      | Upstash Redis sliding window — 5/IP/hora + 100/hora global, fail-open |
| Tests              | Vitest (36 unit tests)                                               |
| Package manager    | Bun                                                                  |

## Arquitectura de flujo

```
[Cliente]                   [/api/analyze (Node, 60s)]               [Haiku 4.5]
   │  POST FormData(pdf)          │
   ├─────────────────────────────►│
   │  ◄── {stage:"receiving"}     │  (antes de todo)
   │                              ├── env + rate limit checks
   │                              │     └── 429 → {error:"rate_limited"}
   │                              ├── size ≤ 4 MB / MIME / magic bytes
   │  ◄── {stage:"extracting"}    │
   │                              ├── pdfjs-dist legacy + page-join
   │                              │     └── <500 chars → {error:"scanned_pdf"}
   │                              ├── CTL keyword pre-check
   │                              │     └── sin SNR → {error:"not_ctl"}
   │  ◄── {stage:"analyzing"}     │
   │                              ├── Haiku tool_use (cache: ephemeral)
   │                              ├── Zod parse
   │                              │     └── retry con error feedback
   │                              │     └── fallback MiniMax M2.7 (NVIDIA NIM)
   │  ◄── {stage:"validating"}    │
   │                              ├── es_ctl_valido final check
   │  ◄── {stage:"done", data}    │
```

## Decisiones técnicas

### `tool_use` forzado > free-form JSON

Haiku corre con `tool_choice: { type: "tool", name: "emit_estudio_titulos" }`.
El modelo solo puede responder invocando esa tool, lo que produce JSON con shape
garantizada por la `input_schema` en vez de texto parseado a mano.

### Zod 4 → `z.toJSONSchema()` > `zod-to-json-schema`

`zod-to-json-schema@3` no soporta el runtime interno de Zod 4 (retorna `{}`
vacío). Usamos `z.toJSONSchema(schema, { target: "draft-7" })` built-in. Menos
una dependencia.

### `pdfjs-dist/legacy` con cmaps + standard_fonts

Descartado `pdf-parse` porque (a) su bundling rompe builds de Next.js por el
PDF de test que trae por default, (b) es posicional, no estructural. `pdfjs-dist`
v5 legacy corre en Node sin worker, extrae tildes y ñ correctamente si se
apuntan `cMapUrl` y `standardFontDataUrl` como `file://` URLs a los assets del
node_modules. `next.config.ts` incluye ambos directorios vía
`outputFileTracingIncludes` para que Vercel los empaque en la función.

### NDJSON streaming, no SSE

Response `application/x-ndjson`. Cliente consume con `fetch` + `ReadableStream`
+ `TextDecoder`, split por `\n`. Primer evento `{stage:"receiving"}` se emite
**antes** del rate-limit check para reducir TTFB percibido — el usuario ve
movimiento inmediato en vez de esperar los 3–8s que tarda Haiku.

### Retry + MiniMax fallback (cross-provider)

Si Haiku falla la validación Zod, segundo intento con error feedback inline
(el texto del error Zod en el prompt del retry). Si también falla, fallback
a `minimaxai/minimax-m2.7` vía NVIDIA NIM (OpenAI-compatible, 230B params,
function calling forzado). El cambio de proveedor es deliberado: si Anthropic
está degradado el analyst aún responde. Si MiniMax también falla, respuesta
`extract_failed` con copy limpio.

### Prompt caching ephemeral

System prompt + tool schema cacheados con `cache_control: { type: "ephemeral" }`.
Primera llamada crea el cache (1 minuto de TTL refrescable), retries y
llamadas subsecuentes dentro del TTL solo pagan por los delta tokens.

### Rate limit doble (per-IP + global) con fail-open

- **Per-IP:** 5 análisis/hora — protege contra abuso simple.
- **Global:** 100 análisis/hora — protege contra IP rotation.
- **Fail-open:** si Upstash no responde, el request pasa y se loggea un
  warning. Para un portafolio público preferimos disponibilidad sobre hard limit.

## Error taxonomy

11 códigos enumerados en `app/lib/errors.ts` con copy en español:

| Código | Trigger | HTTP |
|--------|---------|------|
| `not_pdf` | Archivo no es PDF (MIME + magic bytes) | 400 |
| `too_large` | >4 MB (límite de Vercel Hobby) | 413 |
| `scanned_pdf` | Menos de 500 chars extraídos | 422 |
| `not_ctl` | Sin 2+ keywords SNR en el texto | 422 |
| `llm_busy` | Anthropic 429/529 o NVIDIA 429 | 503 |
| `llm_error` | Anthropic/NVIDIA 5xx u otro error | 502 |
| `extract_failed` | Zod falla tras retry + MiniMax fallback | 422 |
| `timeout` | >55s wall clock | 504 |
| `rate_limited` | Upstash deny | 429 |
| `bad_request` | FormData inválido o falta `file` | 400 |
| `server_error` | Env var faltante u otro | 500 |

## Evals

| CTL                        | Tipo            | Zod | Modelo | Verdict esperado | Verdict real | OK |
|----------------------------|-----------------|-----|--------|------------------|--------------|----|
| `ctl-escobar-raw.pdf`      | Real anonimizado | ✓   | Haiku (1 attempt) | apto_reservas (29 anotaciones, 2 hipotecas vigentes) | apto_reservas | ✓ |
| `synthetic/ctl-clean.txt`  | Sintético       | ⏳  | —      | apto             | —            | —  |
| `synthetic/ctl-embargo-hipoteca.txt` | Sintético | ⏳ | —      | no_apto          | —            | —  |

Notas del CTL real: Haiku identificó correctamente que los embargos ejecutivos
(anotaciones 7 y 9) fueron cancelados por anotaciones posteriores (23 y 14
respectivamente), dejando solo dos hipotecas como cargas vigentes → verdict
`apto_reservas`. 77s latency, 13 463 output tokens.

Para correr los 3 CTLs y emitir la tabla en formato markdown:

```
bun scripts/evals.ts
```

## Run local

```bash
# 1. Instalar dependencias
bun install

# 2. Copiar variables de entorno
cp .env.example .env.local
# Llenar ANTHROPIC_API_KEY. Upstash es opcional en local (fail-open).

# 3. Dev server
bun run dev
# → http://localhost:3000

# 4. Build production
bun run build

# 5. Tests unitarios
bun run test

# 6. Analizar un CTL localmente
bun scripts/analyze-one.ts path/to/ctl.pdf
bun scripts/analyze-one.ts path/to/ctl.pdf --save   # guarda en public/demo-analysis.json
```

## Estructura

```
app/
  api/analyze/route.ts       NDJSON pipeline
  components/                React client components (Header, LeftPanel, DocBody...)
  components/sections/       Las 9 secciones del estudio
  legal/page.tsx             Aviso legal
  lib/
    schema.ts                Zod schema + tipos
    llm.ts                   Pipeline orchestrator (parse → classify → analyze)
    llm/nvidia.ts            NVIDIA NIM OpenAI-compatible client (MiniMax fallback)
    parse.ts                 Haiku tool_use — raw CTL → ParsedCtl
    classify.ts              TS-puro — añade tipo/severidad/enlaces
    analyze.ts               Haiku tool_use + MiniMax M2.7 fallback
    prompt.ts                System + user prompts
    pdf-extract.ts           pdfjs legacy + cmaps + page-join
    ctl-detect.ts            Pre-check de keywords SNR
    errors.ts                ErrorCode taxonomy + copy ES
    ratelimit.ts             Upstash sliding window
    state.tsx                React Context + useReducer
    upload.ts                NDJSON client consumer
    format.ts                es-CO date/currency/area formatters
scripts/
  analyze-one.ts             Eval harness para 1 CTL
tests/                       Vitest unit tests (36)
_ctls/                       CTLs reales + sintéticos (gitignored)
legacy/                      Prototipo HTML/CSS/JS original (referencia)
```

## Fuera de alcance (v0)

- OCR de CTLs escaneados
- Historial multi-sesión / persistencia de PDFs
- Anotaciones marginales del abogado
- Firma digital
- Mobile-app nativa

## Aviso legal

Consulta [/legal](/legal) para alcance, tratamiento de datos, y limitaciones de
responsabilidad.
