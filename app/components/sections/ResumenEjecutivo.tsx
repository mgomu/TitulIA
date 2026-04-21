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

function activeChainEntry(data: Estudio) {
  const active = [...data.cadena_titulares]
    .reverse()
    .find((t) => t.hasta_fecha == null);
  return active ?? data.cadena_titulares.at(-1) ?? null;
}

function formatPct(p: number | null): string {
  if (p == null) return "—";
  const rounded = Math.round(p * 100) / 100;
  return `${rounded.toLocaleString("es-CO", { maximumFractionDigits: 2 })}%`;
}

export function ResumenEjecutivo({ data }: { data: Estudio }) {
  const flag = flagForVerdict(data.verdict.nivel);
  const cargas = data.verdict.cargas_vigentes.length;
  const chain = activeChainEntry(data);
  const titulares = chain?.titulares ?? [];
  const presumido = chain?.porcentaje_presumido ?? false;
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
          <div className="k">Titulares</div>
          <div className="v">{titulares.length || "—"}</div>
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

      {titulares.length > 0 && (
        <div className="titulares-block">
          <div className="titulares-head">
            <h3 className="titulares-title">Titular actual</h3>
            {presumido && (
              <span className="flag neutral">Cuotas presuntas (reparto igual)</span>
            )}
          </div>
          <table className="titulares">
            <thead>
              <tr>
                <th>Titular</th>
                <th className="id-col">Identificación</th>
                <th className="pct-col">Cuota</th>
              </tr>
            </thead>
            <tbody>
              {titulares.map((t, i) => (
                <tr key={`${t.nombre}-${i}`}>
                  <td>{titleize(t.nombre)}</td>
                  <td className="id-col">{t.identificacion ?? "—"}</td>
                  <td className="pct-col">{formatPct(t.porcentaje)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
