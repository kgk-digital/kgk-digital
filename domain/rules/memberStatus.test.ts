import { describe, expect, it } from "vitest";
import { memberStatus, type MemberStatusInput } from "./memberStatus";

const rules = { dormantYearsToExclusion: 2 };

// Builds a test member: admitted in 2022, nothing paid, unless the test says otherwise.
function member(overrides: Partial<MemberStatusInput> = {}): MemberStatusInput {
  return {
    admission: "admitted",
    isHonorary: false,
    joinedFiscalYear: 2022,
    paidFiscalYears: new Set<number>(),
    ...overrides,
  };
}

describe("memberStatus", () => {
  it("returns null before the member joined", () => {
    expect(memberStatus(member(), 2021, rules)).toBeNull();
  });

  it("keeps pending and rejected applications as they are, even if paid", () => {
    const paid = new Set([2022]);
    expect(memberStatus(member({ admission: "pending", paidFiscalYears: paid }), 2022, rules)).toBe("pending");
    expect(memberStatus(member({ admission: "rejected", paidFiscalYears: paid }), 2022, rules)).toBe("rejected");
  });

  it("keeps an honorary member honorary without any fee", () => {
    expect(memberStatus(member({ isHonorary: true }), 2025, rules)).toBe("honorary");
  });

  it("is active when the fee of the fiscal year is paid", () => {
    expect(memberStatus(member({ paidFiscalYears: new Set([2022]) }), 2022, rules)).toBe("active");
  });

  it("is dormant after the first unpaid fiscal year", () => {
    expect(memberStatus(member({ paidFiscalYears: new Set([2022]) }), 2023, rules)).toBe("dormant");
  });

  it("is excluded on the second unpaid fiscal year in a row", () => {
    expect(memberStatus(member({ paidFiscalYears: new Set([2022]) }), 2024, rules)).toBe("excluded");
  });

  it("stays excluded after paying again (a new application is required)", () => {
    expect(memberStatus(member({ paidFiscalYears: new Set([2022, 2025]) }), 2025, rules)).toBe("excluded");
  });

  it("is not excluded when the unpaid years are not consecutive", () => {
    expect(memberStatus(member({ paidFiscalYears: new Set([2022, 2024]) }), 2025, rules)).toBe("dormant");
  });

  it("does not exclude for a year that is not over yet", () => {
    const m = member({ paidFiscalYears: new Set([2022]) });
    expect(memberStatus(m, 2024, rules, 2023)).toBe("dormant");
    expect(memberStatus(m, 2025, rules, 2024)).toBe("excluded");
  });

  it("uses the number of years from the rules, not a constant", () => {
    const m = member({ paidFiscalYears: new Set([2022]) });
    expect(memberStatus(m, 2024, { dormantYearsToExclusion: 3 })).toBe("dormant");
  });
});
