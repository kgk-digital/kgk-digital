import { bankTransferInstructions, type BankDetails, type BankTransferInstructions } from "../../adapters/payment/bankTransfer";
import { paypalMeLink } from "../../adapters/payment/paypalMe";
import {
  checkDeclaration,
  feeStatus,
  type DeclarationError,
  type FeeMember,
  type FeeStatus,
  type PaymentMethod,
  type PaymentState,
} from "../../domain/fees/declaration";
import type { Cents } from "../../domain/fees/money";
import { paymentReference } from "../../domain/fees/reference";

// Fee service (card #81, specs § 8): what a member owes for a fiscal year, how
// to pay it, and the declaration "Ich habe bezahlt". Used by the page
// "Mein Beitrag" (#82); the treasurer confirms or rejects in #87.

export type FeeCategory = "student" | "worker";

export type MemberForFee = FeeMember & {
  firstName: string;
  lastName: string;
  feeCategory: FeeCategory;
};

export type PaymentRecord = {
  method: PaymentMethod;
  state: PaymentState;
  amount: Cents;
  paidOn: string; // YYYY-MM-DD
  reference: string | null;
};

export type NewDeclaration = {
  memberId: string;
  fiscalYear: number;
  method: PaymentMethod;
  amount: Cents;
  paidOn: string;
  reference: string;
};

// Database side (lib/fees/store.ts).
export type FeeStore = {
  getMember(memberId: string): Promise<MemberForFee | null>;
  getPayments(memberId: string, fiscalYear: number): Promise<PaymentRecord[]>;
  saveDeclaration(declaration: NewDeclaration): Promise<void>;
};

// Settings of the treasurer (table settings, card #61).
export type FeeSettings = {
  fees: Record<FeeCategory, Cents>; // fee.student, fee.worker
  paypalMeUrl: string | null; // payment.paypal_me_url
  bank: BankDetails | null; // payment.bank
  referenceTemplate: string; // payment.reference_template
};

export type FeeDeps = {
  store: FeeStore;
  settings: FeeSettings;
  // Tells the treasurer that a payment waits for her (specs § 8, step 4).
  notifyTreasurer: (declaration: NewDeclaration & { memberName: string }) => Promise<void>;
};

export type FeeOverview = {
  fiscalYear: number;
  status: FeeStatus;
  amount: Cents;
  reference: string;
  // Null when the setting is missing: the page disables that way of paying.
  paypalUrl: string | null;
  bankTransfer: BankTransferInstructions | null;
  history: PaymentRecord[];
};

export async function getFeeOverview(
  memberId: string,
  fiscalYear: number,
  { store, settings }: Pick<FeeDeps, "store" | "settings">,
): Promise<FeeOverview | null> {
  const member = await store.getMember(memberId);
  if (!member) return null;

  const history = await store.getPayments(memberId, fiscalYear);
  const status = feeStatus(member, fiscalYear, history);
  const amount = settings.fees[member.feeCategory];
  const reference = paymentReference(settings.referenceTemplate, { fiscalYear, ...member });
  const payable = status === "due";

  return {
    fiscalYear,
    status,
    amount,
    reference,
    paypalUrl: payable ? paypalMeLink(settings.paypalMeUrl, amount) : null,
    bankTransfer: payable ? bankTransferInstructions(settings.bank, amount, reference) : null,
    history,
  };
}

export type DeclareResult = { ok: true } | { ok: false; error: DeclarationError | "unknown_member" };

// "Ich habe bezahlt": records a payment in the state "declared". The amount
// and the reference come from the settings, never from the browser.
export async function declarePayment(
  input: { memberId: string; fiscalYear: number; method: PaymentMethod; paidOn: string; today: string },
  { store, settings, notifyTreasurer }: FeeDeps,
): Promise<DeclareResult> {
  const member = await store.getMember(input.memberId);
  if (!member) return { ok: false, error: "unknown_member" };

  const payments = await store.getPayments(input.memberId, input.fiscalYear);
  const error = checkDeclaration(member, input.fiscalYear, payments, input.paidOn, input.today);
  if (error) return { ok: false, error };

  const declaration: NewDeclaration = {
    memberId: input.memberId,
    fiscalYear: input.fiscalYear,
    method: input.method,
    amount: settings.fees[member.feeCategory],
    paidOn: input.paidOn,
    reference: paymentReference(settings.referenceTemplate, { fiscalYear: input.fiscalYear, ...member }),
  };
  await store.saveDeclaration(declaration);

  // The declaration is saved: a failed notice must not undo it.
  try {
    await notifyTreasurer({ ...declaration, memberName: `${member.firstName} ${member.lastName}` });
  } catch {
    // The treasurer also sees open declarations on her page (#87).
  }

  return { ok: true };
}
