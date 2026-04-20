export function formatDate(iso: string | null | undefined): string {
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

export function formatCurrencyCOP(value: number | null | undefined): string {
  if (value == null) return "—";
  try {
    return value.toLocaleString("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    });
  } catch {
    return `$${value}`;
  }
}

export function formatArea(m2: number | null | undefined): string {
  if (m2 == null) return "—";
  return `${m2.toLocaleString("es-CO", { maximumFractionDigits: 2 })} m²`;
}

export function titleize(text: string): string {
  return text
    .toLowerCase()
    .split(/\s+/)
    .map((w) =>
      w.length > 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w,
    )
    .join(" ");
}

export function yearOf(iso: string | null | undefined): string {
  if (!iso) return "—";
  const m = iso.match(/^(\d{4})/);
  return m ? m[1] : "—";
}

export function nicePartyList(
  parties: Array<{ nombre: string }>,
  max = 2,
): string {
  if (parties.length === 0) return "—";
  const shown = parties.slice(0, max).map((p) => titleize(p.nombre));
  const extra = parties.length > max ? ` +${parties.length - max}` : "";
  return shown.join(" / ") + extra;
}
