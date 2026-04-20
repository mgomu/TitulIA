import type {
  Estudio,
  EstudioAnotacion,
  EstudioTipoAnotacion,
} from "@/app/lib/schema";
import { nicePartyList, titleize, yearOf } from "@/app/lib/format";

const TIPO_LABEL: Record<EstudioTipoAnotacion, string> = {
  compraventa: "Compraventa",
  hipoteca: "Hipoteca",
  cancelacion_hipoteca: "Cancelación hipoteca",
  embargo_ejecutivo: "Embargo ejecutivo",
  embargo_impuestos: "Embargo por impuestos",
  embargo_coactivo: "Embargo coactivo",
  cancelacion_embargo: "Cancelación embargo",
  demanda: "Demanda",
  cancelacion_demanda: "Cancelación demanda",
  medida_cautelar: "Medida cautelar",
  cancelacion_medida_cautelar: "Cancelación cautelar",
  servidumbre: "Servidumbre",
  patrimonio_familiar: "Patrimonio de familia",
  afectacion_vivienda_familiar: "Afectación vivienda familiar",
  falsa_tradicion: "Falsa tradición",
  aclaracion: "Aclaración",
  permuta: "Permuta",
  donacion: "Donación",
  dacion_en_pago: "Dación en pago",
  adjudicacion: "Adjudicación",
  sucesion: "Sucesión",
  fiducia: "Fiducia",
  propiedad_horizontal: "Propiedad horizontal",
  englobe_desenglobe: "Englobe / desenglobe",
  correccion: "Corrección",
  otro: "Otro",
};

function rowClass(a: EstudioAnotacion): string | undefined {
  if (a.severidad === "critica") return "alert";
  if (a.severidad === "advertencia") return "warn";
  return undefined;
}

function shortDoc(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= 32) return trimmed;
  return trimmed.slice(0, 30) + "…";
}

export function Tradicion({ data }: { data: Estudio }) {
  return (
    <section className="doc-s" id="s-trad">
      <h2>
        <span className="s-n">III</span>Cadena de tradición
        <span className="s-flags">
          <span className="flag neutral">{data.anotaciones.length} anotaciones</span>
        </span>
      </h2>
      <p>
        Anotaciones inscritas en el folio, en orden cronológico conforme al art. 41 del
        Decreto 1250 de 1970 y Ley 1579 de 2012.
      </p>
      <table className="trad">
        <thead>
          <tr>
            <th className="anot">#</th>
            <th className="yr">Año</th>
            <th>Acto</th>
            <th>De → A</th>
            <th className="doc-col">Documento</th>
          </tr>
        </thead>
        <tbody>
          {data.anotaciones.map((a) => {
            const partiesFrom = nicePartyList(a.de);
            const partiesTo = nicePartyList(a.a);
            const de = partiesFrom === "—" ? "—" : partiesFrom;
            const to = partiesTo === "—" ? "—" : partiesTo;
            return (
              <tr key={a.n} className={rowClass(a)}>
                <td className="anot">{String(a.n).padStart(2, "0")}</td>
                <td className="yr">{yearOf(a.fecha)}</td>
                <td className="act">{TIPO_LABEL[a.tipo]}</td>
                <td>
                  {titleize(de)} → {titleize(to)}
                </td>
                <td className="doc-col">{shortDoc(a.documento)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="trad-foot">
        {data.anotaciones.length > 0
          ? `Cadena con ${data.anotaciones.length} anotaciones desde ${yearOf(
              data.anotaciones[0].fecha,
            )}.`
          : "No se identifican anotaciones en el folio."}
      </p>
    </section>
  );
}
