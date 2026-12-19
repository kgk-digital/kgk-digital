import "server-only";
import type { PaymentMethod, PaymentState } from "@/domain/fees/declaration";
import { centsToDecimal, euroToCents } from "@/domain/fees/money";
import type { FeeCategory, FeeStore } from "@/services/fees/feeService";
import { createClient } from "@/lib/supabase/server";

// Fee data in Supabase (card #81), read and written as the signed-in member:
// Row Level Security (card #62) only shows their own record and payments, and
// payments_insert_own only accepts their own payment in the state "declared".
// The audit log then also knows who declared it. Errors keep only the
// Postgres code and message.

function fail(what: string, error: { code?: string; message: string }): never {
  throw new Error(`${what} failed: ${error.code ?? ""} ${error.message}`);
}

// Supabase returns a to-one relation as an object (or an array in older types).
function code(relation: unknown): string {
  const row = Array.isArray(relation) ? relation[0] : relation;
  return (row as { code: string } | null)?.code ?? "";
}

async function idOf(table: "payment_methods" | "payment_states", value: string): Promise<string> {
  const { data, error } = await (await createClient()).from(table).select("id").eq("code", value).single();
  if (error) fail(`${table} lookup`, error);
  return data.id as string;
}

export const supabaseFeeStore: FeeStore = {
  async getMember(memberId) {
    const { data, error } = await (await createClient())
      .from("members")
      .select("first_name, last_name, is_honorary, joined_fiscal_year, admission_statuses(code), fee_categories(code)")
      .eq("id", memberId)
      .maybeSingle();
    if (error) fail("members select", error);
    if (!data) return null;
    return {
      firstName: data.first_name,
      lastName: data.last_name,
      isHonorary: data.is_honorary,
      joinedFiscalYear: data.joined_fiscal_year,
      admission: code(data.admission_statuses) as "pending" | "admitted" | "rejected",
      feeCategory: code(data.fee_categories) as FeeCategory,
    };
  },

  async getPayments(memberId) {
    const { data, error } = await (await createClient())
      .from("payments")
      .select("fiscal_year, amount, paid_on, reference, payment_methods(code), payment_states(code)")
      .eq("member_id", memberId)
      .order("fiscal_year", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) fail("payments select", error);
    return data.map((row) => ({
      fiscalYear: row.fiscal_year,
      method: code(row.payment_methods) as PaymentMethod,
      state: code(row.payment_states) as PaymentState,
      amount: euroToCents(row.amount),
      paidOn: row.paid_on,
      reference: row.reference,
    }));
  },

  async saveDeclaration(declaration) {
    const [methodId, stateId] = await Promise.all([
      idOf("payment_methods", declaration.method),
      idOf("payment_states", "declared"),
    ]);
    const { error } = await (await createClient()).from("payments").insert({
      member_id: declaration.memberId,
      fiscal_year: declaration.fiscalYear,
      method_id: methodId,
      amount: centsToDecimal(declaration.amount),
      paid_on: declaration.paidOn,
      state_id: stateId,
      reference: declaration.reference,
    });
    if (error) fail("payments insert", error);
  },
};
