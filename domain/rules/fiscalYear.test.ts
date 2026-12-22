import { describe, expect, it } from "vitest";
import { fiscalYearOf, lastCountedFiscalYear } from "./fiscalYear";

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

describe("lastCountedFiscalYear", () => {
  const last = (today: string, dueDate: string | null) => lastCountedFiscalYear(today, dueDate, rules);

  it("counts the running year only after the deadline of the board", () => {
    expect(last("2027-02-28", "2027-02-28")).toBe(2025);
    expect(last("2027-03-01", "2027-02-28")).toBe(2026);
  });

  it("without a deadline for this fiscal year, counts a year when it is over", () => {
    expect(last("2027-09-30", null)).toBe(2025);
    expect(last("2027-10-01", null)).toBe(2026);
    expect(last("2027-11-15", "2027-02-28")).toBe(2026); // deadline of last year, not renewed
  });
});
