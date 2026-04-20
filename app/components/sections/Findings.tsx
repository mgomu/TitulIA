import type { EstudioHallazgo, EstudioSeveridad } from "@/app/lib/schema";

function flagClass(s: EstudioSeveridad): "red" | "amber" | "green" {
  if (s === "critica") return "red";
  if (s === "advertencia") return "amber";
  return "green";
}

interface Props {
  hallazgos: EstudioHallazgo[];
  emptyLabel: string;
}

export function Findings({ hallazgos, emptyLabel }: Props) {
  if (hallazgos.length === 0) {
    return <p>{emptyLabel}</p>;
  }
  return (
    <>
      {hallazgos.map((h, i) => {
        const cls = flagClass(h.severidad);
        const anot = h.anotaciones_ref[0];
        return (
          <div className="finding" key={`${h.titulo}-${i}`}>
            <div className="f-head">
              <div>
                <div className="f-title">{h.titulo}</div>
                <div className="f-sub">
                  {anot ? `Anotación ${String(anot).padStart(2, "0")}` : "—"}
                  {h.anotaciones_ref.length > 1
                    ? ` +${h.anotaciones_ref.length - 1}`
                    : ""}
                </div>
              </div>
              <span className={`flag ${cls}`}>
                <span className="d" />
                {h.vigente ? "Vigente" : "Cancelada"}
              </span>
            </div>
            <div className="f-body">{h.detalle}</div>
          </div>
        );
      })}
    </>
  );
}
