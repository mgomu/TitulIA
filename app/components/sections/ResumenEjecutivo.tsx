import type { Estudio } from "@/app/lib/schema";
import { titleize } from "@/app/lib/format";

function flagForVerdict(nivel: Estudio["verdict"]["nivel"]) {
  switch (nivel) {
    case "apto":
      return { cls: "green", label: "Apto" };
    case "apto_reservas":
      return { cls: "amber", label: "Apto con reservas" };
    case "no_apto":
      return { cls: "red", label: "No apto" };
  }
}

function currentTitular(data: Estudio): string {
  const active = [...data.cadena_titulares]
    .reverse()
    .find((t) => t.hasta_fecha == null);
  if (active) return titleize(active.titular);
  const last = data.cadena_titulares.at(-1);
  return last ? titleize(last.titular) : "—";
}

export function ResumenEjecutivo({ data }: { data: Estudio }) {
  const flag = flagForVerdict(data.verdict.nivel);
  const cargas = data.verdict.cargas_vigentes.length;
  return (
    <section className="doc-s" id="s-res">
      <h2>
        <span className="s-n">I</span>Resumen ejecutivo
        <span className="s-flags">
          <span className={`flag ${flag.cls}`}>
            <span className="d" />
            {flag.label}
          </span>
        </span>
      </h2>
      <p>{data.verdict.resumen}</p>
      <div className="summary">
        <div className="cell">
          <div className="k">Titular actual</div>
          <div className="v sm">{currentTitular(data)}</div>
        </div>
        <div className="cell">
          <div className="k">Anotaciones</div>
          <div className="v">{data.anotaciones.length}</div>
        </div>
        <div className="cell">
          <div className="k">Cargas vigentes</div>
          <div className={`v ${cargas > 0 ? "red" : ""}`}>{cargas}</div>
        </div>
        <div className="cell">
          <div className="k">Verdicto</div>
          <div className={`v sm ${flag.cls === "red" ? "red" : ""}`}>{flag.label}</div>
        </div>
      </div>
    </section>
  );
}
