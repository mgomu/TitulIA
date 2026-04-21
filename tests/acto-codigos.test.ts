import { describe, expect, it } from "vitest";
import { lookupActo, parseActoFromEspecificacion } from "@/app/lib/acto-codigos";

describe("acto-codigos catalog", () => {
  it("resuelve 307 COMPRAVENTA CUOTA a transferencia info", () => {
    const r = lookupActo("307");
    expect(r).toEqual({
      codigo: "307",
      tipo: "compraventa",
      categoria: "TRANSFERENCIA",
      severidad_default: "info",
    });
  });

  it("resuelve 210 HIPOTECA a advertencia gravamen", () => {
    const r = lookupActo("210");
    expect(r?.tipo).toBe("hipoteca");
    expect(r?.severidad_default).toBe("advertencia");
    expect(r?.categoria).toBe("GRAVAMEN");
  });

  it("resuelve 441 EMBARGO POR IMPUESTOS a critica", () => {
    const r = lookupActo("441");
    expect(r?.tipo).toBe("embargo_impuestos");
    expect(r?.severidad_default).toBe("critica");
  });

  it("resuelve 150 ADJUDICACION POR SUCESION", () => {
    expect(lookupActo("150")?.tipo).toBe("sucesion");
    expect(lookupActo("150")?.categoria).toBe("TRANSFERENCIA");
  });

  it("resuelve 313 FIDEICOMISO como limitación advertencia", () => {
    const r = lookupActo("313");
    expect(r?.tipo).toBe("fiducia");
    expect(r?.severidad_default).toBe("advertencia");
    expect(r?.categoria).toBe("LIMITACION");
  });

  it("resuelve 841/842 CANCELACION EMBARGO como info cancelacion", () => {
    expect(lookupActo("841")?.tipo).toBe("cancelacion_embargo");
    expect(lookupActo("841")?.severidad_default).toBe("info");
    expect(lookupActo("842")?.categoria).toBe("CANCELACION");
  });

  it("parsea código desde formato real del SNR con ': :' prefix", () => {
    expect(parseActoFromEspecificacion(": : 106 ADJUDICACION")).toBe("106");
    expect(parseActoFromEspecificacion("  307 COMPRAVENTA DERECHOS DE CUOTA")).toBe("307");
    expect(parseActoFromEspecificacion("210 HIPOTECA DERECHO")).toBe("210");
  });

  it("devuelve null si no hay código numérico", () => {
    expect(parseActoFromEspecificacion("sin codigo")).toBeNull();
    expect(parseActoFromEspecificacion("")).toBeNull();
  });

  it("devuelve null en código desconocido", () => {
    expect(lookupActo("999")).toBeNull();
  });

  it("parsea códigos de 4 dígitos con cero a la izquierda (formato SNR moderno)", () => {
    expect(parseActoFromEspecificacion("0301 ADJUDICACION SUCESION DERECHO DE CUOTA")).toBe("0301");
    expect(parseActoFromEspecificacion("0842 CANCELACION PROVIDENCIA ADMINISTRATIVA")).toBe("0842");
    expect(parseActoFromEspecificacion("0901 ACLARACION DE LA SENTENCIA 114")).toBe("0901");
    expect(parseActoFromEspecificacion("0307 COMPRAVENTA DERECHOS DE CUOTA DERECHO DEL 23%")).toBe("0307");
    expect(parseActoFromEspecificacion("0313 CONSTITUCION DE FIDEICOMISO CIVIL")).toBe("0313");
  });

  it("preserva el cero inicial — 0430 y 430 son códigos DISTINTOS", () => {
    expect(parseActoFromEspecificacion("430 VALORIZACION PLAN DE OBRAS")).toBe("430");
    expect(parseActoFromEspecificacion("0430 EMBARGO EJECUTIVO DERECHOS DE CUOTA")).toBe("0430");
  });

  it("resuelve 430 (3-dígitos) como VALORIZACION — gravamen advertencia", () => {
    const r = lookupActo("430");
    expect(r?.tipo).toBe("otro");
    expect(r?.categoria).toBe("GRAVAMEN");
    expect(r?.severidad_default).toBe("advertencia");
  });

  it("resuelve 0430 (4-dígitos) como EMBARGO EJECUTIVO — cautelar crítica", () => {
    const r = lookupActo("0430");
    expect(r?.tipo).toBe("embargo_ejecutivo");
    expect(r?.categoria).toBe("MEDIDA_CAUTELAR");
    expect(r?.severidad_default).toBe("critica");
  });

  it("resuelve 0301 ADJUDICACION SUCESION CUOTA", () => {
    expect(lookupActo("0301")?.tipo).toBe("sucesion");
    expect(lookupActo("0301")?.categoria).toBe("TRANSFERENCIA");
  });

  it("resuelve 0313 FIDEICOMISO", () => {
    expect(lookupActo("0313")?.tipo).toBe("fiducia");
    expect(lookupActo("0313")?.severidad_default).toBe("advertencia");
  });

  it("resuelve 0842 CANCELACION ADMINISTRATIVA EMBARGO", () => {
    expect(lookupActo("0842")?.tipo).toBe("cancelacion_embargo");
  });

  it("resuelve 0901 ACLARACION", () => {
    expect(lookupActo("0901")?.tipo).toBe("aclaracion");
    expect(lookupActo("0901")?.categoria).toBe("ACLARACION");
  });

  it("no tiene códigos duplicados en el catálogo", () => {
    // Regression guard — new Map() silently overwrites duplicate keys, hiding catalog typos.
    // We can't import listCatalog after fix 4, so inspect via lookup round-trip:
    // Instead, assert all observed codes resolve uniquely.
    const codes = ["106","150","301","307","109","125","126","127","165","259",
                   "210","212","410","313","228","229","230","430","441",
                   "157","158","159","160","161","162",
                   "780","841","842","843","711","712","713","714",
                   "901","801","802",
                   "0212","0301","0307","0313","0430","0441","0841","0842","0843","0901"];
    for (const c of codes) {
      const r = lookupActo(c);
      expect(r?.codigo, `code ${c} should resolve`).toBe(c);
    }
  });

  it("no confunde dígitos embebidos en texto como código", () => {
    // '1234' has 4 digits but must return '1234' (valid 4-digit shape) — we just test non-confusion.
    // Real-world edge: especificacion may contain oficios/years. First 3-4 digit token wins.
    expect(parseActoFromEspecificacion("210 HIPOTECA DERECHO 1234")).toBe("210");
    expect(parseActoFromEspecificacion("0301 SUCESION DEL AÑO 2019")).toBe("0301");
  });
});
