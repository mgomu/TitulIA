import Link from "next/link";

import { DisclaimerBanner } from "../components/DisclaimerBanner";

export const metadata = {
  title: "Aviso legal · TitulIA",
  description:
    "Aviso legal del demo técnico TitulIA — alcance, tratamiento de datos y limitaciones de responsabilidad.",
};

export default function LegalPage() {
  return (
    <>
      <DisclaimerBanner />
      <main className="legal">
        <div className="legal-wrap">
          <Link href="/" className="back-link">
            ← Volver al demo
          </Link>
          <h1>Aviso legal</h1>
          <p className="lede">
            <b>TitulIA</b> es un demo técnico de portafolio. No es un servicio jurídico y
            no constituye asesoría profesional bajo ninguna legislación.
          </p>

          <h2>Alcance</h2>
          <p>
            La herramienta procesa Certificados de Tradición y Libertad (CTL) colombianos
            en formato PDF y genera, a partir del texto extraído, un documento informativo
            que replica la estructura de un estudio de títulos. El análisis lo realiza un
            modelo de lenguaje (Anthropic Claude) y <b>puede contener errores, omisiones o
            interpretaciones incorrectas</b> del folio original.
          </p>

          <h2>No sustituye asesoría profesional</h2>
          <p>
            La revisión registral de un inmueble —cadena de tradición, gravámenes,
            limitaciones, medidas cautelares y falsa tradición— es un acto jurídico
            reservado a abogados titulados. Ninguna decisión contractual, financiera ni
            registral debe tomarse con base en el output de este demo sin validación por un
            profesional competente.
          </p>

          <h2>Tratamiento de datos</h2>
          <ul>
            <li>Los PDFs que cargues se procesan en memoria en el servidor y se descartan una vez emitida la respuesta.</li>
            <li>No almacenamos el archivo original ni su texto extraído en base de datos.</li>
            <li>Los datos extraídos se envían al proveedor del modelo de lenguaje (Anthropic) únicamente para generar la respuesta.</li>
            <li>El análisis del CTL ejemplo mostrado por defecto está pre-computado y es público.</li>
            <li>Si el CTL que cargues contiene información personal (nombres, cédulas, direcciones), considera anonimizarlo antes de subirlo.</li>
          </ul>

          <h2>Limitación de responsabilidad</h2>
          <p>
            El proyecto se entrega «tal cual», sin garantías de ningún tipo. El autor no
            responde por daños directos, indirectos, incidentales ni consecuenciales
            derivados del uso o imposibilidad de uso del demo, incluidos pero no limitados
            a pérdidas económicas, contratos no celebrados o decisiones registrales
            tomadas con información incorrecta.
          </p>

          <h2>Datos de ejemplo</h2>
          <p>
            El CTL de ejemplo que se muestra por defecto es un folio real anonimizado: se
            modificaron matrícula, cédulas, nombres y direcciones para proteger la
            privacidad de los titulares históricos. Las anotaciones conservan su
            estructura temporal pero los datos identificatorios son ficticios.
          </p>

          <h2>Código fuente</h2>
          <p>
            El código fuente del proyecto está disponible públicamente.
          </p>

          <h2>Contacto</h2>
          <p>
            Reportes de bugs o sugerencias: vía issues del repositorio público.
          </p>
        </div>
      </main>
    </>
  );
}
