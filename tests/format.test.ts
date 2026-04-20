import { describe, expect, it } from "vitest";

import {
  formatArea,
  formatCurrencyCOP,
  formatDate,
  nicePartyList,
  titleize,
  yearOf,
} from "@/app/lib/format";

describe("formatDate", () => {
  it("formatea ISO a es-CO", () => {
    const r = formatDate("2021-08-03");
    expect(r).toMatch(/2021/);
    expect(r).toMatch(/ago/i);
  });

  it("retorna em dash para null", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDate(undefined)).toBe("—");
  });

  it("retorna el string original si no parsea", () => {
    expect(formatDate("no-es-fecha")).toBe("no-es-fecha");
  });
});

describe("formatCurrencyCOP", () => {
  it("formatea pesos colombianos", () => {
    const r = formatCurrencyCOP(150000000);
    expect(r).toMatch(/150/);
    expect(r).toMatch(/\$/);
  });

  it("em dash para null", () => {
    expect(formatCurrencyCOP(null)).toBe("—");
  });
});

describe("formatArea", () => {
  it("formatea m2", () => {
    expect(formatArea(180)).toBe("180 m²");
    expect(formatArea(180.5)).toBe("180,5 m²");
  });

  it("em dash para null", () => {
    expect(formatArea(null)).toBe("—");
  });
});

describe("titleize", () => {
  it("capitaliza palabras", () => {
    expect(titleize("ROBERTO ESCOBAR")).toBe("Roberto Escobar");
    expect(titleize("banco de bogotá")).toBe("Banco De Bogotá");
  });

  it("maneja strings vacíos", () => {
    expect(titleize("")).toBe("");
  });
});

describe("yearOf", () => {
  it("extrae año de ISO", () => {
    expect(yearOf("2021-08-03")).toBe("2021");
  });

  it("em dash para null", () => {
    expect(yearOf(null)).toBe("—");
  });
});

describe("nicePartyList", () => {
  it("muestra hasta 2 nombres por defecto", () => {
    const parties = [
      { nombre: "JUAN PEREZ" },
      { nombre: "MARIA GOMEZ" },
      { nombre: "CARLOS LOPEZ" },
    ];
    const r = nicePartyList(parties);
    expect(r).toMatch(/Juan Perez/);
    expect(r).toMatch(/Maria Gomez/);
    expect(r).toMatch(/\+1/);
  });

  it("em dash para lista vacía", () => {
    expect(nicePartyList([])).toBe("—");
  });
});
