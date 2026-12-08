import { describe, expect, it } from "vitest";
import { fiscalYearOf } from "./fiscalYear";

const rules = { fiscalYearStartMonth: 10 };

describe("fiscalYearOf", () => {
  it("belongs to the fiscal year that started on 1 October", () => {
    expect(fiscalYearOf("2026-11-15", rules)).toBe(2026);
  });

  it("belongs to the previous fiscal year before 1 October", () => {
    expect(fiscalYearOf("2026-09-30", rules)).toBe(2025);
  });

  it("starts a new fiscal year exactly on 1 October", () => {
    expect(fiscalYearOf("2026-10-01", rules)).toBe(2026);
  });

  it("uses the start month from the rules, not a constant", () => {
    expect(fiscalYearOf("2026-02-15", { fiscalYearStartMonth: 1 })).toBe(2026);
  });

  it("rejects a date that is not in ISO format", () => {
    expect(() => fiscalYearOf("15/11/2026", rules)).toThrow("Invalid ISO date");
  });
});
