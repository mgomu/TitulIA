import type { Estudio } from "@/app/lib/schema";

import { Findings } from "./Findings";

export function Limitaciones({ data }: { data: Estudio }) {
  const list = data.hallazgos.limitaciones;
  const vigentes = list.filter((h) => h.vigente).length;
  const headerFlag =
    vigentes === 0
      ? { cls: "green", label: "Sin limitaciones vigentes" }
      : { cls: "amber", label: `${vigentes} vigente${vigentes === 1 ? "" : "s"}` };
  return (
    <section className="doc-s" id="s-lim">
      <h2>
        <span className="s-n">V</span>Limitaciones al dominio
        <span className="s-flags">
          <span className={`flag ${headerFlag.cls}`}>
            <span className="d" />
            {headerFlag.label}
          </span>
        </span>
      </h2>
      <Findings
        hallazgos={list}
        emptyLabel="No se identifican limitaciones (patrimonio de familia, afectación vivienda familiar, servidumbres) vigentes."
      />
    </section>
  );
}
