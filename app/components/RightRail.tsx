"use client";

import { useApp } from "@/app/lib/state";
import type { Estudio, EstudioHallazgo } from "@/app/lib/schema";

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function handlePrint() {
  window.print();
}

interface AlertItem {
  goto: string;
  code: string;
  variant: "red" | "amber";
  title: string;
  sub: string;
  meta: string;
}

function buildAlerts(data: Estudio): AlertItem[] {
  const out: AlertItem[] = [];

  const pushAll = (
    hallazgos: EstudioHallazgo[],
    goto: string,
    short: string,
  ) => {
    for (const h of hallazgos) {
      if (!h.vigente) continue;
      const variant: "red" | "amber" =
        h.severidad === "critica" ? "red" : "amber";
      const anot = h.anotaciones_ref[0];
      out.push({
        goto,
        code: short,
        variant,
        title: h.titulo,
        sub: h.detalle.slice(0, 60),
        meta: anot ? `Vigente · anot. ${String(anot).padStart(2, "0")}` : "Vigente",
      });
    }
  };

  pushAll(data.hallazgos.gravamenes, "s-grav", "HIP");
  pushAll(data.hallazgos.cautelares, "s-caut", "EMB");
  pushAll(data.hallazgos.limitaciones, "s-lim", "LIM");
  pushAll(data.hallazgos.falsa_tradicion, "s-fals", "FLS");

  return out.slice(0, 8);
}

export function RightRail() {
  const { state } = useApp();
  const data = state.data;
  const alerts = data ? buildAlerts(data) : [];

  return (
    <aside className="right" aria-label="Acciones y alertas">
      <div>
        <div className="section-label">Acciones</div>
        <div className="actions">
          <button
            className="btn primary"
            onClick={handlePrint}
            disabled={!data}
          >
            <span>Descargar estudio</span>
            <span className="kbd">PDF</span>
          </button>
        </div>
      </div>

      {data && (
        <>
          <div>
            <div className="section-label">Alertas</div>
            {alerts.length === 0 ? (
              <div className="verify-list">
                <div className="vi">
                  <span className="check ok" aria-hidden="true">
                    ✓
                  </span>
                  Sin cargas vigentes
                </div>
              </div>
            ) : (
              <div className="alert-list">
                {alerts.map((a, i) => (
                  <button
                    key={`${a.goto}-${i}`}
                    type="button"
                    className="ai"
                    onClick={() => scrollTo(a.goto)}
                  >
                    <span className={`flag ${a.variant} pill`}>
                      <span className="d" />
                      {a.code}
                    </span>
                    <span className="t">
                      <b>{a.title}</b>
                      <span className="sub">{a.sub}</span>
                      <span className="meta">{a.meta}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="section-label">Verificación</div>
            <div className="verify-list">
              <div className="vi">
                <span className="check ok" aria-hidden="true">
                  ✓
                </span>
                Folio válido
                <span className="sub">{data.folio.orip}</span>
              </div>
              <div className="vi">
                <span className="check ok" aria-hidden="true">
                  ✓
                </span>
                Anotaciones
                <span className="sub">
                  {data.anotaciones.length}/{data.anotaciones.length}
                </span>
              </div>
              <div className="vi">
                <span
                  className={
                    data.hallazgos.falsa_tradicion.some((h) => h.vigente)
                      ? "check warn"
                      : "check ok"
                  }
                  aria-hidden="true"
                >
                  {data.hallazgos.falsa_tradicion.some((h) => h.vigente) ? "!" : "✓"}
                </span>
                Falsa tradición
                <span className="sub">
                  {data.hallazgos.falsa_tradicion.filter((h) => h.vigente).length}
                </span>
              </div>
              <div className="vi">
                <span className="check warn" aria-hidden="true">
                  !
                </span>
                Vigencia CTL
                <span className="sub">{data.folio.vigencia_dias}d</span>
              </div>
            </div>
          </div>
        </>
      )}
    </aside>
  );
}
