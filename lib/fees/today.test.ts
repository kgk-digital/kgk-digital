import { describe, expect, it } from "vitest";
import { currentFiscalYear, todayInBerlin } from "./today";

describe("todayInBerlin", () => {
  it("uses the association's time zone, not the server's (UTC on Vercel)", () => {
    // 23:30 UTC on 30 September is already 1 October in Berlin (summer time).
    expect(todayInBerlin(new Date("2026-09-30T23:30:00Z"))).toBe("2026-10-01");
    // 23:30 UTC on 31 December is 1 January in Berlin (winter time).
    expect(todayInBerlin(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
  });
});

describe("currentFiscalYear", () => {
  it("starts the new fiscal year at midnight in Berlin", () => {
    expect(currentFiscalYear(new Date("2026-09-30T21:59:00Z"))).toBe(2025);
    expect(currentFiscalYear(new Date("2026-09-30T22:00:00Z"))).toBe(2026);
  });
});
