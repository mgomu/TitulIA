"use client";

import { useApp } from "@/app/lib/state";

export function Header() {
  const { state } = useApp();

  const crumb =
    state.view === "result"
      ? state.data?.folio?.matricula ?? "estudio"
      : state.view === "loading"
        ? "analizando"
        : state.view === "error"
          ? "error"
          : "nuevo";

  return (
    <header className="top">
      <div className="brand">
        <div className="mark" aria-hidden="true" />
        <div className="name">
          <b>TitulIA</b>
        </div>
      </div>
      <nav className="crumbs" aria-label="Ruta">
        <span>Expedientes</span>
        <span className="sep">/</span>
        <span className="curr">{crumb}</span>
      </nav>
      <div className="top-right">
        <div className="who">
          Demo técnico · <b>No sustituye asesoría jurídica</b>
        </div>
      </div>
    </header>
  );
}
