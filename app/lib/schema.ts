import { z } from "zod";

const Severidad = z.enum(["info", "advertencia", "critica"]);

const NivelVerdict = z.enum(["apto", "apto_reservas", "no_apto"]);

const TipoAnotacion = z.enum([
  "compraventa",
  "hipoteca",
  "cancelacion_hipoteca",
  "embargo_ejecutivo",
  "embargo_impuestos",
  "embargo_coactivo",
  "cancelacion_embargo",
  "demanda",
  "cancelacion_demanda",
  "medida_cautelar",
  "cancelacion_medida_cautelar",
  "servidumbre",
  "patrimonio_familiar",
  "afectacion_vivienda_familiar",
  "falsa_tradicion",
  "aclaracion",
  "permuta",
  "donacion",
  "dacion_en_pago",
  "adjudicacion",
  "sucesion",
  "fiducia",
  "propiedad_horizontal",
  "englobe_desenglobe",
  "correccion",
  "otro",
]);

const Parte = z.object({
  nombre: z.string().describe("Nombre completo o razón social"),
  identificacion: z.string().nullable().describe("CC, NIT, o null si no aparece"),
  es_titular_actual: z
    .boolean()
    .describe("true si está marcado como X (titular de derecho real de dominio)"),
});

const Anotacion = z.object({
  n: z
    .number()
    .int()
    .min(1)
    .describe("Número de anotación (001, 002, ...)"),
  fecha: z
    .string()
    .describe("Fecha del registro en formato YYYY-MM-DD"),
  radicacion: z.string().describe("Código de radicación, ej. 2021-307322"),
  documento: z
    .string()
    .describe(
      "Documento que soporta el acto: escritura, oficio, resolución. Ej: 'Escritura 4553 del 20-12-1944 Notaría 2 Medellín'",
    ),
  tipo: TipoAnotacion.describe(
    "Tipo principal del acto. Usa 'otro' solo si realmente ninguna categoría aplica.",
  ),
  especificacion_raw: z
    .string()
    .describe(
      "Texto completo del campo ESPECIFICACION tal como aparece en el CTL, incluyendo código numérico si existe",
    ),
  valor_acto: z
    .number()
    .nullable()
    .describe("Valor en pesos colombianos (sin puntos ni símbolo). null si no aplica."),
  de: z.array(Parte).describe("Partes que transfieren / otorgan"),
  a: z.array(Parte).describe("Partes que reciben / adquieren"),
  cancela_anotacion: z
    .number()
    .int()
    .nullable()
    .describe("Número de anotación que esta cancela, si es una cancelación"),
  cancelada_por_anotacion: z
    .number()
    .int()
    .nullable()
    .describe("Número de anotación posterior que cancela esta, si aplica"),
  severidad: Severidad.describe(
    "info: acto normal sin riesgo (compraventa limpia, cancelaciones). advertencia: requiere atención (hipoteca vigente, afectación). critica: bloquea transacción (embargo vigente, falsa tradición, medida cautelar vigente).",
  ),
  nota: z
    .string()
    .nullable()
    .describe("Observación jurídica breve si aporta valor (máx 160 chars), null si no"),
});

const Hallazgo = z.object({
  titulo: z.string().describe("Resumen corto del hallazgo"),
  detalle: z.string().describe("Explicación jurídica (1–3 frases)"),
  anotaciones_ref: z
    .array(z.number().int())
    .describe("Números de anotación relacionados"),
  severidad: Severidad,
  vigente: z
    .boolean()
    .describe(
      "true si el hallazgo sigue activo a la fecha de emisión del certificado (ej. embargo no cancelado)",
    ),
});

const Folio = z.object({
  matricula: z
    .string()
    .describe("Número de matrícula inmobiliaria (ej. 001-467517)"),
  orip: z
    .string()
    .describe("Oficina de Registro de Instrumentos Públicos (ej. Medellín Sur)"),
  circulo_registral: z.string().nullable(),
  emision: z
    .string()
    .describe("Fecha de expedición del certificado en ISO (YYYY-MM-DD)"),
  hora_emision: z.string().nullable().describe("Hora si aparece (HH:MM)"),
  vigencia_dias: z
    .number()
    .int()
    .describe("Días de vigencia del CTL (típicamente 30 en Colombia)"),
  paginas: z.number().int().min(1),
  pin: z
    .string()
    .nullable()
    .describe("PIN de validación SNR si aparece"),
  turno: z.string().nullable(),
  estado_folio: z
    .enum(["activo", "cerrado", "suspendido", "desconocido"])
    .describe("Normaliza a minúsculas desde 'ESTADO DEL FOLIO'"),
  fecha_apertura: z.string().nullable().describe("Fecha apertura folio YYYY-MM-DD"),
});

const Inmueble = z.object({
  direccion: z
    .string()
    .describe("Dirección del inmueble normalizada"),
  cedula_catastral: z.string().nullable(),
  nupre: z.string().nullable(),
  departamento: z.string().nullable(),
  municipio: z.string().nullable(),
  vereda_barrio: z.string().nullable(),
  destinacion: z
    .enum([
      "vivienda",
      "comercial",
      "industrial",
      "agricola",
      "mixto",
      "lote",
      "otro",
      "desconocida",
    ])
    .describe("Inferida del texto. Usa 'desconocida' si no es clara."),
  area_lote_m2: z
    .number()
    .nullable()
    .describe("Área total del lote en metros cuadrados"),
  area_construida_m2: z.number().nullable(),
  area_privada_m2: z.number().nullable(),
  coeficiente: z
    .number()
    .nullable()
    .describe("Coeficiente de copropiedad (0–100) si aplica"),
  linderos: z
    .string()
    .nullable()
    .describe("Descripción textual de cabida y linderos si está en el CTL"),
});

const Verdict = z.object({
  nivel: NivelVerdict.describe(
    "apto: sin cargas vigentes o solo informativas. apto_reservas: cargas vigentes manejables (hipoteca activa con acreedor identificado). no_apto: cargas críticas vigentes (embargo, cautelar, falsa tradición no sanitizada).",
  ),
  resumen: z
    .string()
    .describe(
      "1–2 frases resumiendo por qué el verdict. Explícito sobre cargas vigentes.",
    ),
  cargas_vigentes: z
    .array(z.string())
    .describe(
      "Lista corta de cargas activas (ej: 'Hipoteca abierta a favor de Bancolombia', 'Embargo ejecutivo sin cancelar')",
    ),
  recomendaciones: z
    .array(z.string())
    .describe("Acciones sugeridas antes de una eventual compra (máx 5)"),
});

const Hallazgos = z.object({
  gravamenes: z.array(Hallazgo).describe("Hipotecas y otros gravámenes reales"),
  limitaciones: z
    .array(Hallazgo)
    .describe(
      "Patrimonio de familia, afectación vivienda familiar, servidumbres, propiedad horizontal",
    ),
  cautelares: z
    .array(Hallazgo)
    .describe("Embargos, demandas, medidas cautelares, prohibiciones de enajenar"),
  falsa_tradicion: z
    .array(Hallazgo)
    .describe("Anotaciones de falsa tradición o tradición sin registro completo"),
});

export const EstudioSchema = z.object({
  es_ctl_valido: z
    .boolean()
    .describe(
      "false si el texto suministrado no es un Certificado de Tradición y Libertad colombiano válido. Cuando es false, llena razon_rechazo y deja los demás campos vacíos (arrays vacíos, strings 'N/A').",
    ),
  razon_rechazo: z
    .string()
    .nullable()
    .describe(
      "Si es_ctl_valido=false, explicación corta (ej: 'No contiene encabezado de la Superintendencia de Notariado y Registro')",
    ),
  folio: Folio,
  inmueble: Inmueble,
  cadena_titulares: z
    .array(
      z.object({
        desde_anotacion: z.number().int(),
        titulares: z
          .array(
            z.object({
              nombre: z.string().describe("Nombre completo o razón social"),
              identificacion: z.string().nullable().describe("CC, NIT o null"),
              porcentaje: z
                .number()
                .nullable()
                .describe(
                  "Cuota de dominio 0-100. Si el CTL lo indica explícitamente (fracción o porcentaje), úsalo. Si la adjudicación/sucesión reparte entre N titulares sin distinguir, usa 100/N. null si no es determinable.",
                ),
            }),
          )
          .min(1)
          .describe(
            "Co-titulares del derecho de dominio durante esta etapa de la cadena. Las cuotas deben sumar 100 cuando todos los porcentajes son conocidos.",
          ),
        porcentaje_presumido: z
          .boolean()
          .describe(
            "true si los porcentajes se infirieron por reparto igual entre N titulares sin que el CTL los indique explícitamente. false si son explícitos o si algún porcentaje es null.",
          ),
        desde_fecha: z.string().describe("YYYY-MM-DD"),
        hasta_fecha: z
          .string()
          .nullable()
          .describe("YYYY-MM-DD, null si son los titulares actuales"),
      }),
    )
    .describe(
      "Cadena de tradición reconstruida a partir de las compraventas, sucesiones, adjudicaciones en orden cronológico. Cada etapa agrupa a todos los co-titulares vigentes en ese tramo.",
    ),
  anotaciones: z
    .array(Anotacion)
    .min(1)
    .describe("Todas las anotaciones en orden cronológico ascendente"),
  hallazgos: Hallazgos,
  verdict: Verdict,
});

export type Estudio = z.infer<typeof EstudioSchema>;
export type EstudioAnotacion = z.infer<typeof Anotacion>;
export type EstudioHallazgo = z.infer<typeof Hallazgo>;
export type EstudioVerdict = z.infer<typeof Verdict>;
export type EstudioSeveridad = z.infer<typeof Severidad>;
export type EstudioNivel = z.infer<typeof NivelVerdict>;
export type EstudioTipoAnotacion = z.infer<typeof TipoAnotacion>;

const ParsedAnotacionSchema = z
  .object({
    n: z.number().int().min(1),
    fecha: z.string(),
    radicacion: z.string(),
    documento: z.string(),
    especificacion_raw: z.string(),
    valor_acto: z.number().nullable(),
    de: z.array(Parte),
    a: z.array(Parte),
  })
  .strict();

export const ParsedCtlSchema = z
  .object({
    es_ctl_valido: z.boolean(),
    razon_rechazo: z.string().nullable(),
    folio: Folio,
    inmueble: Inmueble,
    anotaciones: z.array(ParsedAnotacionSchema).default([]),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.es_ctl_valido && data.anotaciones.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["anotaciones"],
        message:
          "Se requiere al menos una anotación cuando es_ctl_valido=true (posible truncación por max_tokens)",
      });
    }
  });

export type ParsedCtl = z.infer<typeof ParsedCtlSchema>;
export type ParsedAnotacion = z.infer<typeof ParsedAnotacionSchema>;

export const AnalystOutputSchema = z
  .object({
    cadena_titulares: EstudioSchema.shape.cadena_titulares,
    hallazgos: EstudioSchema.shape.hallazgos,
    verdict: EstudioSchema.shape.verdict,
  })
  .strict();

export type AnalystOutput = z.infer<typeof AnalystOutputSchema>;
