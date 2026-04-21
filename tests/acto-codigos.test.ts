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

  it("resuelve 430 EMBARGO EJECUTIVO a critica cautelar", () => {
    const r = lookupActo("430");
    expect(r?.severidad_default).toBe("critica");
    expect(r?.categoria).toBe("MEDIDA_CAUTELAR");
    expect(r?.tipo).toBe("embargo_ejecutivo");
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
});
