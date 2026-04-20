"use client";

import { useApp, type Density } from "@/app/lib/state";

const DENSITIES: { key: Density; label: string }[] = [
  { key: "compact", label: "Compacto" },
  { key: "normal", label: "Normal" },
  { key: "comfortable", label: "Cómodo" },
];

export function Header() {
  const { state, dispatch } = useApp();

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
          <b>titula</b>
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
        <div className="density" role="group" aria-label="Densidad">
          {DENSITIES.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              className={state.density === key ? "on" : undefined}
              onClick={() => dispatch({ type: "SET_DENSITY", density: key })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
