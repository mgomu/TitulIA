import { ImageResponse } from "next/og";

export const alt =
  "TitulIA · Estudio de Títulos — CTL colombiano a análisis jurídico estructurado";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "80px",
          background: "#fafaf9",
          color: "#1c1d1c",
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
          letterSpacing: "-0.02em",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              display: "flex",
              width: 32,
              height: 32,
              borderRadius: 16,
              background: "#2f5c43",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                display: "flex",
                width: 16,
                height: 16,
                borderRadius: 8,
                background: "#fafaf9",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  background: "#2f5c43",
                }}
              />
            </div>
          </div>
          <div style={{ fontSize: 28, fontWeight: 600 }}>TitulIA</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div
            style={{
              fontSize: 92,
              fontWeight: 500,
              lineHeight: 1.05,
              letterSpacing: "-0.035em",
              color: "#1c1d1c",
              maxWidth: 960,
            }}
          >
            Estudio de Títulos en 30 segundos.
          </div>
          <div
            style={{
              fontSize: 30,
              color: "#3d3f3d",
              lineHeight: 1.4,
              maxWidth: 900,
              fontWeight: 400,
            }}
          >
            CTL colombiano → cadena de tradición, gravámenes, medidas cautelares
            y verdict jurídico. LLM con tool use + Zod.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            fontSize: 18,
            color: "#6a6c6a",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                background: "#8a6a2b",
              }}
            />
            <div>Demo técnico · No sustituye asesoría jurídica profesional</div>
          </div>
          <div style={{ fontFamily: "ui-monospace, monospace", color: "#9a9c9a" }}>
            titulia.vercel.app
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
