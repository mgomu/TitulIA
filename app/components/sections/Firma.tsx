import type { Estudio } from "@/app/lib/schema";
import { formatDate } from "@/app/lib/format";

export function Firma({ data }: { data: Estudio }) {
  return (
    <section className="doc-s" id="s-firma">
      <div className="sig-block">
        <div className="sig">
          <div className="sig-name">TitulIA · Demo técnico</div>
          <div className="sig-meta">
            Análisis generado automáticamente · {formatDate(data.folio.emision)}
            <br />
            <b>Este documento no sustituye un estudio de títulos elaborado por un abogado
            titulado.</b>
          </div>
        </div>
        <div className="sig-tag">
          Matrícula {data.folio.matricula} · {data.folio.orip}
        </div>
      </div>
    </section>
  );
}
