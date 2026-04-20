import type { Estudio } from "@/app/lib/schema";
import { formatDate } from "@/app/lib/format";

export function Masthead({ data }: { data: Estudio }) {
  return (
    <header className="doc-masthead" data-matricula={data.folio.matricula}>
      <div className="m-eyebrow">
        <span className="dotg" aria-hidden="true" />
        Demo técnico · Confidencial
      </div>
      <h1>Estudio de Títulos</h1>
      <div className="m-sub">
        <span>
          Folio <b>{data.folio.matricula}</b>
        </span>
        <span>
          ORIP <b>{data.folio.orip}</b>
        </span>
        <span>
          Emisión <b>{formatDate(data.folio.emision)}</b>
        </span>
      </div>
    </header>
  );
}
