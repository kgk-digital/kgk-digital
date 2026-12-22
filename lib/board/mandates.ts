import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { SecondFactors } from "@/services/auth/secondFactor";
import { mandateError, type Mandate, type MandateError } from "@/services/board/mandates";

// Mandates and second factor (card #116), read and written with the board
// member's own session: Row Level Security decides. Errors keep only the
// Postgres code and message.

type Locale = "de" | "fr" | "en";
export type Option = { id: string; label: string };
type PostgresError = { code: string; message: string };

const fail = (what: string, error: PostgresError) => new Error(`${what} failed: ${error.code} ${error.message}`);

// Supabase returns a to-one relation as an object, but types it as an array.
const one = <T>(relation: T | T[]): T => (Array.isArray(relation) ? relation[0] : relation);

export async function getMandates(locale: Locale): Promise<Mandate[]> {
  const { data, error } = await (await createClient())
    .from("board_roles")
    .select("id, starts_on, ends_on, members(first_name, last_name), board_role_types(label_de, label_fr, label_en)")
    .order("starts_on");
  if (error) throw fail("mandates select", error);
  return data.map((row) => {
    const member = one(row.members);
    return {
      id: row.id,
      memberName: `${member.first_name} ${member.last_name}`,
      role: one(row.board_role_types)[`label_${locale}`],
      startsOn: row.starts_on,
      endsOn: row.ends_on,
    };
  });
}

export async function getRoles(locale: Locale): Promise<Option[]> {
  const { data, error } = await (await createClient()).from("board_role_types").select("id, label_de, label_fr, label_en");
  if (error) throw fail("roles select", error);
  return data
    .map((row) => ({ id: row.id as string, label: row[`label_${locale}`] as string }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
}

// Members with a login account, without the caller.
export async function getAccountHolders(): Promise<Option[]> {
  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  const { data, error } = await supabase
    .from("members")
    .select("id, first_name, last_name, auth_user_id")
    .not("auth_user_id", "is", null)
    .order("last_name")
    .order("first_name");
  if (error) throw fail("accounts select", error);
  return data
    .filter((row) => row.auth_user_id !== session?.claims.sub)
    .map((row) => ({ id: row.id, label: `${row.last_name}, ${row.first_name}` }));
}

// Null when it worked.
function answer(what: string, error: PostgresError | null): MandateError | null {
  if (!error) return null;
  const refusal = mandateError(error);
  if (refusal) return refusal;
  throw fail(what, error);
}

export async function recordMandate(input: { memberId: string; roleId: string; startsOn: string }) {
  const { error } = await (await createClient())
    .from("board_roles")
    .insert({ member_id: input.memberId, role_id: input.roleId, starts_on: input.startsOn });
  return answer("mandate insert", error);
}

export async function endMandate(input: { mandateId: string; endsOn: string }): Promise<MandateError | null> {
  const { data, error } = await (await createClient())
    .from("board_roles")
    .update({ ends_on: input.endsOn })
    .eq("id", input.mandateId)
    .select("id");
  const refusal = answer("mandate update", error);
  if (refusal) return refusal;
  // Row Level Security hides the row from everyone but the chair: no error, no row.
  return data?.length ? null : "forbidden";
}

export class ResetForbidden extends Error {}

export const supabaseSecondFactors: SecondFactors = {
  // With the session of the caller: the database checks the role.
  async startReset(memberId) {
    const { data, error } = await (await createClient()).rpc("start_second_factor_reset", { p_member_id: memberId });
    if (error?.code === "42501") throw new ResetForbidden(error.message);
    if (error) throw fail("second factor reset", error);
    return data as string | null;
  },

  async factorIds(accountId) {
    const { data, error } = await createAdminClient().auth.admin.mfa.listFactors({ userId: accountId });
    if (error) throw new Error(`second factors not read: ${error.message}`);
    return data.factors.map((factor) => factor.id);
  },

  async deleteFactor(accountId, factorId) {
    const { error } = await createAdminClient().auth.admin.mfa.deleteFactor({ userId: accountId, id: factorId });
    if (error) throw new Error(`second factor not deleted: ${error.message}`);
  },
};
