// Who owes a fee for a fiscal year, and when a member may say "I have paid"
// (card #81, specs § 8). The app never moves money: it records a declaration
// that the treasurer confirms or rejects.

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

// Checks a declaration. paidOn and today are ISO dates (YYYY-MM-DD) in the
// association's time zone.
export function checkDeclaration(
  member: FeeMember,
  fiscalYear: number,
  payments: { state: PaymentState }[],
  paidOn: string,
  today: string,
): DeclarationError | null {
  const status = feeStatus(member, fiscalYear, payments);
  if (status === "declared") return "already_declared";
  if (status === "confirmed") return "already_confirmed";
  if (status !== "due") return status;
  if (!isCalendarDate(paidOn)) return "date_invalid";
  if (paidOn > today) return "date_in_future";
  return null;
}
