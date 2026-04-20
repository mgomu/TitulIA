import type { Estudio } from "@/app/lib/schema";

import { Findings } from "./Findings";

export function MedidasCautelares({ data }: { data: Estudio }) {
  const list = data.hallazgos.cautelares;
  const vigentes = list.filter((h) => h.vigente).length;
  const headerFlag =
    vigentes === 0
      ? { cls: "green", label: "Sin cautelares vigentes" }
      : { cls: "red", label: `${vigentes} vigente${vigentes === 1 ? "" : "s"}` };
  return (
    <section className="doc-s" id="s-caut">
      <h2>
        <span className="s-n">VI</span>Medidas cautelares
        <span className="s-flags">
          <span className={`flag ${headerFlag.cls}`}>
            <span className="d" />
            {headerFlag.label}
          </span>
        </span>
      </h2>
      <Findings
        hallazgos={list}
        emptyLabel="No se identifican embargos, demandas ni medidas cautelares vigentes."
      />
    </section>
  );
}
