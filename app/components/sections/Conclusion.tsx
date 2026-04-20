import type { Estudio } from "@/app/lib/schema";

export function Conclusion({ data }: { data: Estudio }) {
  const { verdict } = data;
  const verdictLabel =
    verdict.nivel === "apto"
      ? "apto para adquisición"
      : verdict.nivel === "apto_reservas"
        ? "apto con reservas"
        : "no apto";
  return (
    <section className="doc-s" id="s-conc">
      <h2>
        <span className="s-n">VIII</span>Conclusión y recomendación
      </h2>
      <div className="conclusion">
        <p className="c-verdict">
          El predio cuenta con una cadena de tradición registrada y, en las condiciones
          actuales del folio, <em>resulta {verdictLabel}</em>.
        </p>
        <p>{verdict.resumen}</p>
        {verdict.recomendaciones.length > 0 && (
          <>
            <p className="c-intro">Antes de cualquier acto traslaticio deberá gestionarse:</p>
            <ol>
              {verdict.recomendaciones.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ol>
          </>
        )}
      </div>
    </section>
  );
}
