import { describe, expect, it } from "vitest";
import { checkReceipt, cleanFileName, MAX_RECEIPT_BYTES, parseClaim, type ClaimValues } from "./claimForm";

const values: ClaimValues = { amount: "12,50", spent_on: "2026-12-20", purpose: " Getränke Kulturabend ", event_id: "" };
const today = "2026-12-25";

describe("parseClaim", () => {
  it("reads euros with a comma, the trimmed purpose, no activity", () => {
    expect(parseClaim(values, today)).toEqual({
      ok: true,
      claim: { amount: 12.5, spent_on: "2026-12-20", purpose: "Getränke Kulturabend", event_id: null },
    });
  });

  it("refuses odd amounts", () => {
    for (const amount of ["0", "12,555", "-3", "5000,01", "abc"]) {
      expect(parseClaim({ ...values, amount }, today)).toEqual({ ok: false, errors: { amount: "amount" } });
    }
  });

  it("refuses a date in the future or older than a year", () => {
    expect(parseClaim({ ...values, spent_on: "2026-12-26" }, today)).toEqual({ ok: false, errors: { spent_on: "future" } });
    expect(parseClaim({ ...values, spent_on: "2025-12-24" }, today)).toEqual({ ok: false, errors: { spent_on: "tooOld" } });
  });

  it("needs amount, date and purpose", () => {
    expect(parseClaim({ amount: "", spent_on: "", purpose: "", event_id: "x" }, today)).toEqual({
      ok: false,
      errors: { amount: "required", spent_on: "required", purpose: "required", event_id: "choice" },
    });
  });
});

describe("checkReceipt", () => {
  const bytes = (...values: number[]) => new Uint8Array(values);

  it("recognises PDF, PNG and JPEG by their first bytes", () => {
    expect(checkReceipt(100, bytes(0x25, 0x50, 0x44, 0x46))).toEqual({ ok: true, type: { ext: "pdf", mime: "application/pdf" } });
    expect(checkReceipt(100, bytes(0x89, 0x50, 0x4e, 0x47))).toEqual({ ok: true, type: { ext: "png", mime: "image/png" } });
    expect(checkReceipt(100, bytes(0xff, 0xd8, 0xff, 0xe0))).toEqual({ ok: true, type: { ext: "jpg", mime: "image/jpeg" } });
  });

  it("refuses an empty, a too big or another file", () => {
    expect(checkReceipt(0, bytes())).toEqual({ ok: false, error: "receiptMissing" });
    expect(checkReceipt(MAX_RECEIPT_BYTES + 1, bytes(0x25, 0x50, 0x44, 0x46))).toEqual({ ok: false, error: "receiptTooBig" });
    expect(checkReceipt(100, bytes(0x3c, 0x73, 0x76, 0x67))).toEqual({ ok: false, error: "receiptType" });
  });
});

describe("cleanFileName", () => {
  it("keeps only the name", () => {
    expect(cleanFileName("C:\\Users\\lea\\Beleg 1.pdf")).toBe("Beleg 1.pdf");
    expect(cleanFileName("")).toBe("receipt");
  });
});
