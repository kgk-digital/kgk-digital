import "server-only";
import type { PaymentMethod } from "@/domain/fees/declaration";
import { euroToCents } from "@/domain/fees/money";
import { createClient } from "@/lib/supabase/server";
import type { BoardFeeMember, BoardFeeStore } from "@/services/fees/boardFees";
import type { FeeCategory } from "@/services/fees/feeService";

// Fees for the treasurer (card #87), read and written as the signed-in board
// member: Row Level Security (card #62) decides. Errors keep only the Postgres
// code and message.

function fail(what: string, error: { code?: string; message: string }): never {
  throw new Error(`${what} failed: ${error.code ?? ""} ${error.message}`);
}

// Supabase returns a to-one relation as an object (or an array in older types).
function code(relation: unknown): string {
  const row = Array.isArray(relation) ? relation[0] : relation;
  return (row as { code: string } | null)?.code ?? "";
}

// Treasurer, with the chair as backup (client decision of 17.12.2026), today
// and with the second factor: the same check as in the database.
export async function canManageFees(): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("has_board_role", { role_codes: ["treasurer", "president"] });
  if (error) fail("has_board_role", error);
  return data === true;
}

export const supabaseBoardFeeStore: BoardFeeStore = {
  async getMembers() {
    const { data, error } = await (await createClient())
      .from("members")
      .select(
        "id, first_name, last_name, email, is_honorary, joined_fiscal_year, admission_statuses(code), fee_categories(code), memberships(fiscal_year, paid)",
      );
    if (error) fail("members select", error);
    return data.map((row) => ({
      id: row.id,
      firstName: row.first_name,
      lastName: row.last_name,
      email: row.email,
      isHonorary: row.is_honorary,
      joinedFiscalYear: row.joined_fiscal_year,
      admission: code(row.admission_statuses) as BoardFeeMember["admission"],
      feeCategory: code(row.fee_categories) as FeeCategory,
      paidFiscalYears: row.memberships.filter((year) => year.paid).map((year) => year.fiscal_year),
    }));
  },

  async getOpenDeclarations() {
    const { data, error } = await (await createClient())
      .from("payments")
      .select("id, member_id, fiscal_year, amount, paid_on, reference, payment_methods(code), payment_states!inner(code)")
      .eq("payment_states.code", "declared")
      .order("created_at");
    if (error) fail("payments select", error);
    return data.map((row) => ({
      id: row.id,
      memberId: row.member_id,
      fiscalYear: row.fiscal_year,
      method: code(row.payment_methods) as PaymentMethod,
      amount: euroToCents(row.amount),
      paidOn: row.paid_on,
      reference: row.reference,
    }));
  },
};

export type Decision = "confirmed" | "rejected";

// Payment and paid year change together in the database (decide_payment).
export async function decidePayment(paymentId: string, decision: Decision): Promise<Decision | "not_open"> {
  const { data, error } = await (await createClient()).rpc("decide_payment", {
    p_payment_id: paymentId,
    p_confirm: decision === "confirmed",
  });
  if (error) fail("decide_payment", error);
  return data as Decision | "not_open";
}

export type PaymentRecipient = {
  email: string;
  firstName: string;
  locale: "de" | "fr" | "en" | null; // chosen by the member (card #125)
  fiscalYear: number;
  amount: number;
};

// Who to tell about a decision (card #47): the member of the payment, with the
// year and the amount. Null when the member has no e-mail address.
export async function paymentRecipient(paymentId: string): Promise<PaymentRecipient | null> {
  const { data, error } = await (await createClient())
    .from("payments")
    .select("fiscal_year, amount, members(first_name, email, preferred_locale)")
    .eq("id", paymentId)
    .single();
  if (error) fail("payment recipient", error);
  const member = (Array.isArray(data.members) ? data.members[0] : data.members) as
    | { first_name: string; email: string | null; preferred_locale: PaymentRecipient["locale"] }
    | null;
  if (!member?.email) return null;
  return {
    email: member.email,
    firstName: member.first_name,
    locale: member.preferred_locale,
    fiscalYear: data.fiscal_year,
    amount: Number(data.amount),
  };
}
