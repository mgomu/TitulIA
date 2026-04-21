import { describe, expect, it } from "vitest";
import { classifyAnotaciones } from "@/app/lib/classify";
import type { ParsedAnotacion } from "@/app/lib/schema";

const mk = (p: Partial<ParsedAnotacion> = {}): ParsedAnotacion => ({
  n: 1,
  fecha: "2020-01-01",
  radicacion: "r",
  documento: "d",
  especificacion_raw: "",
  valor_acto: null,
  de: [],
  a: [],
  ...p,
});

describe("classifyAnotaciones", () => {
  it("asigna tipo/severidad desde código 3-dígitos (109 COMPRAVENTA)", () => {
    const [r] = classifyAnotaciones([mk({ especificacion_raw: "109 COMPRAVENTA" })]);
    expect(r.tipo).toBe("compraventa");
    expect(r.severidad).toBe("info");
  });

  it("asigna tipo/severidad desde código 4-dígitos (0430 EMBARGO EJECUTIVO)", () => {
    const [r] = classifyAnotaciones([mk({ especificacion_raw: "0430 EMBARGO EJECUTIVO DERECHOS DE CUOTA" })]);
    expect(r.tipo).toBe("embargo_ejecutivo");
    expect(r.severidad).toBe("critica");
  });

  it("distingue 430 (valorización) de 0430 (embargo)", () => {
    const [val] = classifyAnotaciones([mk({ especificacion_raw: "430 VALORIZACION PLAN DE OBRAS" })]);
    const [emb] = classifyAnotaciones([mk({ especificacion_raw: "0430 EMBARGO EJECUTIVO" })]);
    expect(val.tipo).toBe("otro");
    expect(val.severidad).toBe("advertencia");
    expect(emb.tipo).toBe("embargo_ejecutivo");
    expect(emb.severidad).toBe("critica");
  });

  it("detecta cancelación en documento y enlaza bidireccionalmente", () => {
    const parsed = [
      mk({ n: 3, especificacion_raw: "410 HIPOTECA" }),
      mk({ n: 5, especificacion_raw: "711 CANCELACION HIPOTECA", documento: "Se cancela anotación No: 3" }),
    ];
    const out = classifyAnotaciones(parsed);
    expect(out[1].cancela_anotacion).toBe(3);
    expect(out[0].cancelada_por_anotacion).toBe(5);
    expect(out[0].cancela_anotacion).toBeNull();
    expect(out[1].cancelada_por_anotacion).toBeNull();
  });

  it("detecta cancelación en especificacion_raw como alternativa", () => {
    const parsed = [
      mk({ n: 2, especificacion_raw: "210 HIPOTECA" }),
      mk({ n: 4, especificacion_raw: "780 CANCELACION GRAVAMEN. Se cancela anotación No: 2" }),
    ];
    const out = classifyAnotaciones(parsed);
    expect(out[1].cancela_anotacion).toBe(2);
    expect(out[0].cancelada_por_anotacion).toBe(4);
  });

  it("soporta variantes de escritura: 'anotacion' sin tilde y 'Nro:'", () => {
    const parsed = [
      mk({ n: 9, especificacion_raw: "410 HIPOTECA" }),
      mk({ n: 11, especificacion_raw: "711 CANCEL", documento: "Se cancela anotacion Nro: 9" }),
    ];
    const out = classifyAnotaciones(parsed);
    expect(out[1].cancela_anotacion).toBe(9);
    expect(out[0].cancelada_por_anotacion).toBe(11);
  });

  it("detecta cancelación con marcador 'N°' (común en CTLs)", () => {
    const parsed = [
      mk({ n: 7, especificacion_raw: "410 HIPOTECA" }),
      mk({ n: 10, especificacion_raw: "711 CANCEL", documento: "Se cancela anotación N° 7" }),
    ];
    const out = classifyAnotaciones(parsed);
    expect(out[1].cancela_anotacion).toBe(7);
    expect(out[0].cancelada_por_anotacion).toBe(10);
  });

  it("detecta cancelación con marcador 'Nº' (ordinal masculino)", () => {
    const parsed = [
      mk({ n: 4, especificacion_raw: "410 HIPOTECA" }),
      mk({ n: 6, especificacion_raw: "711 CANCEL", documento: "Se cancela anotación Nº 4" }),
    ];
    const out = classifyAnotaciones(parsed);
    expect(out[1].cancela_anotacion).toBe(4);
  });

  it("detecta cancelación con marcador '#' (registro informal)", () => {
    const parsed = [
      mk({ n: 2, especificacion_raw: "410 HIPOTECA" }),
      mk({ n: 3, especificacion_raw: "711", documento: "Se cancela anotación #2" }),
    ];
    const out = classifyAnotaciones(parsed);
    expect(out[1].cancela_anotacion).toBe(2);
  });

  it("soporta números de anotación de 4 dígitos", () => {
    const parsed = [
      mk({ n: 1200, especificacion_raw: "410 HIPOTECA" }),
      mk({ n: 1300, especificacion_raw: "711 CANCEL", documento: "Se cancela anotación No: 1200" }),
    ];
    const out = classifyAnotaciones(parsed);
    expect(out[1].cancela_anotacion).toBe(1200);
    expect(out[0].cancelada_por_anotacion).toBe(1300);
  });

  it("fallback a tipo='otro' y severidad='info' cuando el código no está en el catálogo", () => {
    const [r] = classifyAnotaciones([mk({ especificacion_raw: "999 DESCONOCIDO" })]);
    expect(r.tipo).toBe("otro");
    expect(r.severidad).toBe("info");
  });

  it("fallback cuando especificacion_raw no tiene código", () => {
    const [r] = classifyAnotaciones([mk({ especificacion_raw: "sin codigo aqui" })]);
    expect(r.tipo).toBe("otro");
    expect(r.severidad).toBe("info");
  });

  it("preserva todos los campos de ParsedAnotacion verbatim", () => {
    const input = mk({
      n: 7,
      fecha: "2019-06-01",
      radicacion: "2019-123456",
      documento: "Escritura 555",
      especificacion_raw: "109 COMPRAVENTA",
      valor_acto: 250000000,
      a: [{ nombre: "JUAN X", identificacion: "CC 1234", es_titular_actual: true }],
    });
    const [r] = classifyAnotaciones([input]);
    expect(r.n).toBe(7);
    expect(r.fecha).toBe("2019-06-01");
    expect(r.radicacion).toBe("2019-123456");
    expect(r.documento).toBe("Escritura 555");
    expect(r.especificacion_raw).toBe("109 COMPRAVENTA");
    expect(r.valor_acto).toBe(250000000);
    expect(r.a[0].nombre).toBe("JUAN X");
    expect(r.nota).toBeNull();
  });

  it("inicializa cancela/cancelada_por como null si no hay match", () => {
    const [r] = classifyAnotaciones([mk({ especificacion_raw: "109 COMPRAVENTA" })]);
    expect(r.cancela_anotacion).toBeNull();
    expect(r.cancelada_por_anotacion).toBeNull();
  });

  it("no enlaza cancelada_por_anotacion si la referencia apunta a una anotación inexistente", () => {
    // Protege contra errores de referencia en el CTL.
    const parsed = [mk({ n: 3, especificacion_raw: "711 CANCEL", documento: "Se cancela anotación No: 99" })];
    const out = classifyAnotaciones(parsed);
    // cancela_anotacion se setea (la referencia textual existe), pero no hay anotación 99 en el set para enlazar.
    expect(out[0].cancela_anotacion).toBe(99);
  });

  it("retorna array vacío cuando la entrada está vacía", () => {
    expect(classifyAnotaciones([])).toEqual([]);
  });
});
