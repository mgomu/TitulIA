"use client";

import { useApp } from "@/app/lib/state";
import { errorCopy } from "@/app/lib/errors";

import { DocBody } from "./DocBody";

const STAGE_COPY: Record<string, string> = {
  receiving: "Recibiendo documento…",
  extracting: "Extrayendo texto del PDF…",
  analyzing: "Analizando cadena de tradición con IA…",
  validating: "Validando estructura jurídica…",
};

export function CenterDoc() {
  const { state } = useApp();

  if (state.view === "empty") {
    return (
      <main className="center">
        <section className="view active">
          <div className="empty">
            <div className="e-card">
              <h2>Sube un Certificado de Tradición y Libertad para comenzar.</h2>
              <p>
                Extraemos la cadena de tradición, detectamos gravámenes, embargos y
                limitaciones. El estudio se genera automáticamente y es exportable como PDF.
              </p>
              <div className="e-hint">Demo técnico · No sustituye asesoría jurídica profesional.</div>
            </div>
          </div>
        </section>
      </main>
    );
  }

  if (state.view === "loading") {
    const stage = state.loadingStage ?? "receiving";
    return (
      <main className="center">
        <section className="view active" aria-live="polite">
          <div className="loading">
            <div className="l-card">
              <div className="spin" aria-hidden="true" />
              <h3>Analizando documento</h3>
              <p>{STAGE_COPY[stage] ?? "Procesando…"}</p>
            </div>
          </div>
        </section>
      </main>
    );
  }

  if (state.view === "error") {
    const code = state.errorCode ?? "server_error";
    return (
      <main className="center">
        <section className="view active">
          <div className="empty">
            <div className="e-card">
              <h2>No pudimos procesar el archivo</h2>
              <p>{errorCopy[code]}</p>
              {state.errorDetail && (
                <p style={{ fontSize: 12, color: "var(--ink-4)" }}>{state.errorDetail}</p>
              )}
            </div>
          </div>
        </section>
      </main>
    );
  }

  if (!state.data) {
    return null;
  }

  return (
    <main className="center">
      <section className="view active">
        <div className="canvas">
          <DocBody data={state.data} />
        </div>
      </section>
    </main>
  );
}
