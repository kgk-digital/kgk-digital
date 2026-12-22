import { describe, expect, it } from "vitest";
import {
  canChangePaymentState,
  checkDeclaration,
  feeStatus,
  feeYears,
  type FeeMember,
  type YearPayment,
} from "./declaration";
import { centsToDecimal, euroToCents } from "./money";
import { fiscalYearLabel, paymentReference } from "./reference";

const member: FeeMember = { admission: "admitted", isHonorary: false, joinedFiscalYear: 2025 };
const rules = { dormantYearsToExclusion: 2, lastCountedYear: 2025 };

describe("money", () => {
  it("counts in cents without rounding errors", () => {
    expect(euroToCents(25)).toBe(2500);
    expect(euroToCents("30.00")).toBe(3000);
    expect(euroToCents(0.1) + euroToCents(0.2)).toBe(30);
    expect(centsToDecimal(2550)).toBe("25.50");
  });

  it("refuses an amount that is not a positive number", () => {
    expect(() => euroToCents("abc")).toThrow();
    expect(() => euroToCents(-1)).toThrow();
  });
});

describe("paymentReference", () => {
  const template = "Mitgliedsbeitrag {year} {name}";

  it("fills in the fiscal year and the name", () => {
    expect(paymentReference(template, { fiscalYear: 2026, firstName: "Lea", lastName: "Mbarga" })).toBe(
      "Mitgliedsbeitrag 2026/27 Lea Mbarga",
    );
  });

  it("only keeps characters every bank accepts", () => {
    expect(paymentReference(template, { fiscalYear: 2026, firstName: "Jürgen", lastName: "Ngô Éboué & Söhne" })).toBe(
      "Mitgliedsbeitrag 2026/27 Juergen Ngo Eboue Soehne",
    );
  });

  it("stays within the 140 characters of a SEPA transfer", () => {
    const reference = paymentReference(template, { fiscalYear: 2026, firstName: "A".repeat(100), lastName: "B".repeat(100) });
    expect(reference.length).toBeLessThanOrEqual(140);
  });

  it("names the fiscal year like the association does", () => {
    expect(fiscalYearLabel(2026)).toBe("2026/27");
    expect(fiscalYearLabel(2099)).toBe("2099/00");
  });
});

describe("feeStatus", () => {
  it("asks no fee before the admission (statute § 5 (5))", () => {
    expect(feeStatus({ ...member, admission: "pending" }, 2026, [])).toBe("not_admitted");
    expect(feeStatus({ ...member, admission: "rejected" }, 2026, [])).toBe("not_admitted");
  });

  it("asks no fee before the membership started, nor from honorary members", () => {
    expect(feeStatus(member, 2024, [])).toBe("not_member");
    expect(feeStatus({ ...member, isHonorary: true }, 2026, [])).toBe("exempt");
  });

  it("follows the declarations of the fiscal year", () => {
    expect(feeStatus(member, 2026, [])).toBe("due");
    expect(feeStatus(member, 2026, [{ state: "rejected" }])).toBe("due");
    expect(feeStatus(member, 2026, [{ state: "rejected" }, { state: "declared" }])).toBe("declared");
    expect(feeStatus(member, 2026, [{ state: "declared" }, { state: "confirmed" }])).toBe("confirmed");
  });
});

describe("feeYears", () => {
  const years = (joined: number, payments: YearPayment[] = [], extra: Partial<FeeMember> = {}) =>
    feeYears({ ...member, joinedFiscalYear: joined, ...extra }, 2026, payments, rules).map((y) => `${y.fiscalYear} ${y.status}`);

  it("shows the current year, and an earlier year until its fee is confirmed", () => {
    expect(years(2026)).toEqual(["2026 due"]);
    expect(years(2025)).toEqual(["2025 due", "2026 due"]);
    expect(years(2025, [{ fiscalYear: 2025, state: "declared" }])).toEqual(["2025 declared", "2026 due"]);
    expect(years(2025, [{ fiscalYear: 2025, state: "rejected" }])).toEqual(["2025 due", "2026 due"]);
    expect(years(2025, [{ fiscalYear: 2025, state: "confirmed" }])).toEqual(["2026 due"]);
    expect(years(2025, [{ fiscalYear: 2026, state: "confirmed" }])).toEqual(["2025 due", "2026 confirmed"]);
  });

  it("asks an excluded member for nothing (2 finished unpaid years, statute § 4 (1))", () => {
    expect(years(2024)).toEqual(["2026 excluded"]);
    expect(years(2024, [{ fiscalYear: 2024, state: "declared" }])).toEqual(["2026 excluded"]);
    expect(years(2024, [{ fiscalYear: 2024, state: "confirmed" }])).toEqual(["2025 due", "2026 due"]);
  });

  it("excludes after the deadline of the board, not before", () => {
    const after = { ...rules, lastCountedYear: 2026 };
    const late = { ...member, joinedFiscalYear: 2025 };
    expect(feeYears(late, 2026, [], rules).map((y) => y.status)).toEqual(["due", "due"]);
    expect(feeYears(late, 2026, [], after)).toEqual([{ fiscalYear: 2026, status: "excluded" }]);
    expect(feeYears(late, 2026, [{ fiscalYear: 2025, state: "confirmed" }], after)).toEqual([{ fiscalYear: 2026, status: "due" }]);
  });

  it("keeps one line when no fee is owed", () => {
    expect(years(2020, [], { isHonorary: true })).toEqual(["2026 exempt"]);
    expect(years(2024, [], { admission: "pending" })).toEqual(["2026 not_admitted"]);
    expect(years(2027)).toEqual(["2026 not_member"]);
  });
});

describe("checkDeclaration", () => {
  const today = "2026-12-18";
  const check = (year: number, payments: YearPayment[] = [], paidOn = today, who: FeeMember = member) =>
    checkDeclaration(who, year, 2026, payments, rules, paidOn, today);

  it("accepts a declaration for a fee that is due, this year or an earlier one", () => {
    expect(check(2026)).toBeNull();
    expect(check(2026, [{ fiscalYear: 2026, state: "rejected" }], "2026-12-01")).toBeNull();
    expect(check(2025)).toBeNull();
    expect(check(2025, [{ fiscalYear: 2026, state: "confirmed" }])).toBeNull();
  });

  it("refuses a second declaration while one is open or confirmed", () => {
    expect(check(2026, [{ fiscalYear: 2026, state: "declared" }])).toBe("already_declared");
    expect(check(2026, [{ fiscalYear: 2026, state: "confirmed" }])).toBe("already_confirmed");
    expect(check(2025, [{ fiscalYear: 2025, state: "declared" }])).toBe("already_declared");
  });

  it("refuses a year the member cannot pay for", () => {
    expect(check(2027)).toBe("year_not_open");
    expect(check(Number.NaN)).toBe("year_not_open");
    expect(check(2025.5)).toBe("year_not_open");
    expect(check(2024)).toBe("not_member");
  });

  it("refuses when no fee is owed", () => {
    expect(check(2026, [], today, { ...member, admission: "pending" })).toBe("not_admitted");
    expect(check(2026, [], today, { ...member, isHonorary: true })).toBe("exempt");
    expect(check(2026, [], today, { ...member, joinedFiscalYear: 2024 })).toBe("excluded");
  });

  it("refuses a payment date in the future or not a date", () => {
    expect(check(2026, [], "2026-12-19")).toBe("date_in_future");
    expect(check(2026, [], "18.12.2026")).toBe("date_invalid");
    expect(check(2026, [], "2026-13-45")).toBe("date_invalid");
    expect(check(2026, [], "2026-02-30")).toBe("date_invalid");
  });
});

describe("canChangePaymentState", () => {
  it("only lets the treasurer confirm or reject a declaration, once", () => {
    expect(canChangePaymentState("declared", "confirmed")).toBe(true);
    expect(canChangePaymentState("declared", "rejected")).toBe(true);
    expect(canChangePaymentState("confirmed", "rejected")).toBe(false);
    expect(canChangePaymentState("rejected", "confirmed")).toBe(false);
    expect(canChangePaymentState("confirmed", "declared")).toBe(false);
  });
});
