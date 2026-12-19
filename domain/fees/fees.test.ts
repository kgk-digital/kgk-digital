import { describe, expect, it } from "vitest";
import { canChangePaymentState, checkDeclaration, feeStatus, type FeeMember } from "./declaration";
import { centsToDecimal, euroToCents } from "./money";
import { fiscalYearLabel, paymentReference } from "./reference";

const member: FeeMember = { admission: "admitted", isHonorary: false, joinedFiscalYear: 2025 };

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

describe("checkDeclaration", () => {
  const today = "2026-12-18";

  it("accepts a declaration for a fee that is due", () => {
    expect(checkDeclaration(member, 2026, [], "2026-12-18", today)).toBeNull();
    expect(checkDeclaration(member, 2026, [{ state: "rejected" }], "2026-12-01", today)).toBeNull();
  });

  it("refuses a second declaration while one is open or confirmed", () => {
    expect(checkDeclaration(member, 2026, [{ state: "declared" }], today, today)).toBe("already_declared");
    expect(checkDeclaration(member, 2026, [{ state: "confirmed" }], today, today)).toBe("already_confirmed");
  });

  it("refuses when no fee is owed", () => {
    expect(checkDeclaration({ ...member, admission: "pending" }, 2026, [], today, today)).toBe("not_admitted");
    expect(checkDeclaration({ ...member, isHonorary: true }, 2026, [], today, today)).toBe("exempt");
    expect(checkDeclaration(member, 2024, [], today, today)).toBe("not_member");
  });

  it("refuses a payment date in the future or not a date", () => {
    expect(checkDeclaration(member, 2026, [], "2026-12-19", today)).toBe("date_in_future");
    expect(checkDeclaration(member, 2026, [], "18.12.2026", today)).toBe("date_invalid");
    expect(checkDeclaration(member, 2026, [], "2026-13-45", today)).toBe("date_invalid");
    expect(checkDeclaration(member, 2026, [], "2026-02-30", today)).toBe("date_invalid");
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
