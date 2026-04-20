import type { Estudio } from "@/app/lib/schema";

import { Findings } from "./Findings";

export function FalsaTradicion({ data }: { data: Estudio }) {
  const list = data.hallazgos.falsa_tradicion;
  const vigentes = list.filter((h) => h.vigente).length;
  const headerFlag =
    vigentes === 0
      ? { cls: "green", label: "No se identifica" }
      : { cls: "red", label: `${vigentes} caso${vigentes === 1 ? "" : "s"}` };
  return (
    <section className="doc-s" id="s-fals">
      <h2>
        <span className="s-n">VII</span>Falsa tradición
        <span className="s-flags">
          <span className={`flag ${headerFlag.cls}`}>
            <span className="d" />
            {headerFlag.label}
          </span>
        </span>
      </h2>
      {list.length === 0 ? (
        <p>
          Revisada la integridad del folio, <b>no se identifican anotaciones de falsa
          tradición</b> ni actos registrales sin antecedente dominical.
        </p>
      ) : (
        <Findings hallazgos={list} emptyLabel="" />
      )}
    </section>
  );
}
