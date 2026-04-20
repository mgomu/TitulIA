import type { Estudio } from "@/app/lib/schema";

import { Findings } from "./Findings";

export function Gravamenes({ data }: { data: Estudio }) {
  const list = data.hallazgos.gravamenes;
  const vigentes = list.filter((h) => h.vigente).length;
  const headerFlag =
    vigentes === 0
      ? { cls: "green", label: "Sin gravámenes vigentes" }
      : { cls: "red", label: `${vigentes} vigente${vigentes === 1 ? "" : "s"}` };
  return (
    <section className="doc-s" id="s-grav">
      <h2>
        <span className="s-n">IV</span>Gravámenes
        <span className="s-flags">
          <span className={`flag ${headerFlag.cls}`}>
            <span className="d" />
            {headerFlag.label}
          </span>
        </span>
      </h2>
      <Findings
        hallazgos={list}
        emptyLabel="No se identifican hipotecas u otros gravámenes reales sobre el folio."
      />
    </section>
  );
}
