import type { Estudio } from "@/app/lib/schema";
import { formatArea, titleize } from "@/app/lib/format";

function destinacionLabel(d: Estudio["inmueble"]["destinacion"]): string {
  switch (d) {
    case "vivienda":
      return "Vivienda";
    case "comercial":
      return "Comercial";
    case "industrial":
      return "Industrial";
    case "agricola":
      return "Agrícola";
    case "mixto":
      return "Mixto";
    case "lote":
      return "Lote";
    case "otro":
      return "Otro";
    case "desconocida":
      return "—";
  }
}

export function Identificacion({ data }: { data: Estudio }) {
  const i = data.inmueble;
  const rows: Array<[string, React.ReactNode]> = [
    ["Matrícula", data.folio.matricula],
    ["Cédula catastral", i.cedula_catastral ?? "—"],
    ["Dirección", titleize(i.direccion)],
    ["Destinación", destinacionLabel(i.destinacion)],
    ["Área construida", formatArea(i.area_construida_m2)],
    ["Área privada", formatArea(i.area_privada_m2)],
    ["Área lote", formatArea(i.area_lote_m2)],
    [
      "Linderos",
      i.linderos ? i.linderos : "Según documento matriz del folio",
    ],
  ];
  return (
    <section className="doc-s" id="s-id">
      <h2>
        <span className="s-n">II</span>Identificación del inmueble
      </h2>
      <div className="id-grid">
        {rows.map(([k, v], idx) => (
          <div key={`${k}-${idx}`} style={{ display: "contents" }}>
            <div className="k">{k}</div>
            <div className="v">{v}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
