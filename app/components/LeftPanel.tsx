"use client";

import { useRef } from "react";

import { errorCopy, type ErrorCode } from "@/app/lib/errors";
import { TOC_SECTIONS, useApp } from "@/app/lib/state";

interface Props {
  onFileSelected: (file: File) => void;
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso + "T00:00:00Z");
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("es-CO", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return iso;
  }
}

export function LeftPanel({ onFileSelected }: Props) {
  const { state, dispatch } = useApp();
  const inputRef = useRef<HTMLInputElement>(null);
  const data = state.data;

  const triggerUpload = () => inputRef.current?.click();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFileSelected(file);
    e.target.value = "";
  };

  const handleTocClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    dispatch({ type: "SET_ACTIVE_SECTION", id });
  };

  return (
    <aside className="left" aria-label="Documento fuente y navegación">
      <div>
        <div className="section-label">Documento fuente</div>
        {!state.file ? (
          <div
            className="dropzone"
            tabIndex={0}
            role="button"
            aria-label="Cargar CTL"
            onClick={triggerUpload}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                triggerUpload();
              }
            }}
          >
            <svg
              className="dz-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <path d="M14 2v6h6" />
              <path d="M12 18v-6" />
              <path d="M9 15l3-3 3 3" />
            </svg>
            <div className="dz-title">Cargar CTL</div>
            <div className="dz-sub">PDF · máx 4 MB</div>
          </div>
        ) : (
          <div className="file-chip">
            <div className="doc-mini" aria-hidden="true">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6" />
              </svg>
            </div>
            <div className="file-chip-body">
              <div className="f-name">{state.file.name}</div>
              <div className="f-meta">
                {formatBytes(state.file.sizeBytes)}
                {data?.folio?.paginas ? ` · ${data.folio.paginas} pág` : ""}
              </div>
            </div>
            <button
              className="close"
              aria-label="Quitar archivo"
              onClick={() => dispatch({ type: "RESET" })}
            >
              ×
            </button>
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          hidden
          onChange={handleChange}
        />

        {state.errorCode && (
          <div className="file-error" role="alert">
            <strong>{errorCopy[state.errorCode as ErrorCode]}</strong>
            {state.errorDetail && <div className="detail">{state.errorDetail}</div>}
          </div>
        )}
      </div>

      {data && (
        <div>
          <div className="section-label">Datos detectados</div>
          <div className="kv">
            <div className="row">
              <span className="k">Matrícula</span>
              <span className="v">{data.folio.matricula}</span>
            </div>
            <div className="row">
              <span className="k">ORIP</span>
              <span className="v">{data.folio.orip}</span>
            </div>
            <div className="row">
              <span className="k">Emisión</span>
              <span className="v">{formatDate(data.folio.emision)}</span>
            </div>
            <div className="row">
              <span className="k">Vigencia</span>
              <span className="v">{data.folio.vigencia_dias} días</span>
            </div>
            <div className="row">
              <span className="k">Anotaciones</span>
              <span className="v">{data.anotaciones.length}</span>
            </div>
            <div className="row">
              <span className="k">Páginas</span>
              <span className="v">{data.folio.paginas}</span>
            </div>
          </div>
        </div>
      )}

      {state.view === "result" && (
        <div>
          <div className="section-label">Índice</div>
          <nav className="toc" aria-label="Secciones del estudio">
            {TOC_SECTIONS.map(({ id, label, roman }) => (
              <a
                key={id}
                href={`#${id}`}
                className={state.activeSection === id ? "curr" : undefined}
                onClick={(e) => handleTocClick(e, id)}
              >
                <span>{label}</span>
                <span className="n">{roman}</span>
              </a>
            ))}
          </nav>
        </div>
      )}
    </aside>
  );
}
