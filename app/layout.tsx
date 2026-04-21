import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-inter",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
});

const SITE_DESCRIPTION =
  "Demo técnico — convierte un Certificado de Tradición y Libertad colombiano en un estudio de títulos jurídico estructurado, con verdict y semáforo de riesgo.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://titulia.vercel.app"),
  title: "TitulIA · Estudio de Títulos",
  description: SITE_DESCRIPTION,
  openGraph: {
    title: "TitulIA · Estudio de Títulos",
    description: SITE_DESCRIPTION,
    type: "website",
    locale: "es_CO",
    siteName: "TitulIA",
  },
  twitter: {
    card: "summary_large_image",
    title: "TitulIA · Estudio de Títulos",
    description: SITE_DESCRIPTION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${inter.variable} ${jetbrains.variable}`}>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
