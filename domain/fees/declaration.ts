// Who owes a fee for a fiscal year, and when a member may say "I have paid"
// (card #81, specs § 8). The app never moves money: it records a declaration
// that the treasurer confirms or rejects.

import { memberStatus } from "../rules/memberStatus";
import type { Rules } from "../rules/types";

export type PaymentMethod = "paypal" | "bank_transfer"; // payment_methods.code
export type PaymentState = "declared" | "confirmed" | "rejected"; // payment_states.code

export type FeeMember = {
  admission: "pending" | "admitted" | "rejected";
  isHonorary: boolean;
  joinedFiscalYear: number;
};

// What the page "Mein Beitrag" shows for a fiscal year.
export type FeeStatus =
  | "not_admitted" // application not decided yet, or rejected: no fee (statute § 5 (5))
  | "not_member" // fiscal year before the membership started
  | "exempt" // honorary member
  | "excluded" // too many fiscal years without a fee (statute § 4 (1))
  | "due" // nothing declared yet, or the last declaration was rejected
  | "declared" // waiting for the treasurer
  | "confirmed";

export function feeStatus(member: FeeMember, fiscalYear: number, payments: { state: PaymentState }[]): FeeStatus {
  if (member.admission !== "admitted") return "not_admitted";
  if (fiscalYear < member.joinedFiscalYear) return "not_member";
  if (member.isHonorary) return "exempt";
  if (payments.some((p) => p.state === "confirmed")) return "confirmed";
  if (payments.some((p) => p.state === "declared")) return "declared";
  return "due";
}

export type YearPayment = { fiscalYear: number; state: PaymentState };
export type FeeRules = Pick<Rules, "dormantYearsToExclusion"> & {
  lastCountedYear: number; // lastCountedFiscalYear() in domain/rules
};

// Excluded, as in the register (compute_member_status in SQL): the running year
// only counts after the deadline of the board. Until then a member who is one
// year late can still report the payment that keeps them in the association.
function isExcluded(member: FeeMember, currentFiscalYear: number, payments: YearPayment[], rules: FeeRules): boolean {
  const paidFiscalYears = new Set(payments.filter((p) => p.state === "confirmed").map((p) => p.fiscalYear));
  return memberStatus({ ...member, paidFiscalYears }, currentFiscalYear, rules, rules.lastCountedYear) === "excluded";
}

// The fiscal years the member sees, oldest first: earlier years whose fee is
// not confirmed yet, then always the current year.
export function feeYears(
  member: FeeMember,
  currentFiscalYear: number,
  payments: YearPayment[],
  rules: FeeRules,
): { fiscalYear: number; status: FeeStatus }[] {
  if (isExcluded(member, currentFiscalYear, payments, rules)) {
    return [{ fiscalYear: currentFiscalYear, status: "excluded" }];
  }
  const years = [];
  for (let year = Math.min(member.joinedFiscalYear, currentFiscalYear); year <= currentFiscalYear; year++) {
    const status = feeStatus(member, year, payments.filter((p) => p.fiscalYear === year));
    if (year === currentFiscalYear || status === "due" || status === "declared") years.push({ fiscalYear: year, status });
  }
  return years;
}

// Allowed state changes: only the treasurer moves a declaration on, and a
// decision is final (a rejected payment is declared again as a new row).
const TRANSITIONS: Record<PaymentState, PaymentState[]> = {
  declared: ["confirmed", "rejected"],
  confirmed: [],
  rejected: [],
};

export function canChangePaymentState(from: PaymentState, to: PaymentState): boolean {
  return TRANSITIONS[from].includes(to);
}

export type DeclarationError =
  | "not_admitted"
  | "not_member"
  | "exempt"
  | "excluded"
  | "year_not_open"
  | "already_declared"
  | "already_confirmed"
  | "date_in_future"
  | "date_invalid";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// A real calendar day: 2026-02-30 is refused, not moved to March.
function isCalendarDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Checks a declaration. The fiscal year comes from the form, so it is checked
// like the rest: never a future year, nor one before the membership. paidOn and today are ISO dates (YYYY-MM-DD) in the
// association's time zone.
export function checkDeclaration(
  member: FeeMember,
  fiscalYear: number,
  currentFiscalYear: number,
  payments: YearPayment[],
  rules: FeeRules,
  paidOn: string,
  today: string,
): DeclarationError | null {
  if (!Number.isInteger(fiscalYear) || fiscalYear > currentFiscalYear) return "year_not_open";
  if (isExcluded(member, currentFiscalYear, payments, rules)) return "excluded";
  const status = feeStatus(member, fiscalYear, payments.filter((p) => p.fiscalYear === fiscalYear));
  if (status === "declared") return "already_declared";
  if (status === "confirmed") return "already_confirmed";
  if (status !== "due") return status;
  if (!isCalendarDate(paidOn)) return "date_invalid";
  if (paidOn > today) return "date_in_future";
  return null;
}
