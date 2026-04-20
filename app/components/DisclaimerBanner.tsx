import Link from "next/link";

export function DisclaimerBanner() {
  return (
    <div className="disclaimer-banner" role="note">
      <span className="d-dot" aria-hidden="true" />
      <span>
        Demo técnico · <b>No sustituye asesoría jurídica profesional</b>
      </span>
      <Link href="/legal" className="d-link">
        Aviso legal →
      </Link>
    </div>
  );
}
