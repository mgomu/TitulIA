import { describe, expect, it } from "vitest";

import {
  errorCopy,
  errorHttpStatus,
  errorPayload,
  PipelineError,
} from "@/app/lib/errors";

const ALL_CODES = [
  "not_pdf",
  "too_large",
  "scanned_pdf",
  "not_ctl",
  "llm_busy",
  "llm_error",
  "extract_failed",
  "timeout",
  "rate_limited",
  "bad_request",
  "server_error",
] as const;

describe("errorCopy", () => {
  it("todos los códigos tienen copy en español", () => {
    for (const code of ALL_CODES) {
      const copy = errorCopy[code];
      expect(copy, `missing copy for ${code}`).toBeTruthy();
      expect(copy.length).toBeGreaterThan(10);
    }
  });

  it("cada copy tiene punto final", () => {
    for (const code of ALL_CODES) {
      expect(errorCopy[code].endsWith(".")).toBe(true);
    }
  });
});

describe("errorHttpStatus", () => {
  it("todos los códigos tienen http status", () => {
    for (const code of ALL_CODES) {
      expect(errorHttpStatus[code]).toBeGreaterThanOrEqual(400);
      expect(errorHttpStatus[code]).toBeLessThan(600);
    }
  });

  it("rate_limited es 429", () => {
    expect(errorHttpStatus.rate_limited).toBe(429);
  });

  it("too_large es 413", () => {
    expect(errorHttpStatus.too_large).toBe(413);
  });
});

describe("errorPayload", () => {
  it("emite stage=error con code y message", () => {
    const p = errorPayload("not_pdf");
    expect(p.stage).toBe("error");
    expect(p.code).toBe("not_pdf");
    expect(p.message).toBe(errorCopy.not_pdf);
    expect(p.detail).toBeNull();
  });

  it("propaga detail cuando se pasa", () => {
    const p = errorPayload("llm_error", "status=500");
    expect(p.detail).toBe("status=500");
  });
});

describe("PipelineError", () => {
  it("se puede lanzar y capturar con code", () => {
    try {
      throw new PipelineError("too_large", "4.8 MB");
    } catch (e) {
      expect(e).toBeInstanceOf(PipelineError);
      if (e instanceof PipelineError) {
        expect(e.code).toBe("too_large");
        expect(e.detail).toBe("4.8 MB");
        expect(e.message).toBe(errorCopy.too_large);
      }
    }
  });
});
