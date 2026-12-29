import "server-only";
import type { MemberStatus } from "@/domain/rules";
import type { RegisterEntry } from "@/domain/membership/register";
import { createClient } from "@/lib/supabase/server";

// Register of members (card #86), read with the board member's own session:
// Row Level Security only shows every member to the board with the second
// factor (card #62). Errors keep only the Postgres code and message.

export type ContactDetails = { phone: string; address: string };

// "ok", or the page a visitor without access belongs to.
export async function boardAccess(): Promise<"ok" | "/anmelden" | "/zwei-faktor" | "/mitglied"> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return "/anmelden";
  if (data.claims.aal !== "aal2") return "/zwei-faktor";
  const { data: isBoardMember } = await supabase.rpc("is_board_member");
  return isBoardMember === true ? "ok" : "/mitglied";
}

// Phone and address: chair, secretary and treasurer only (client decision).
// The database enforces it too (member_contact_details, card #112).
export async function canSeeContactDetails(): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("has_board_role", { role_codes: ["president", "secretary", "treasurer"] });
  if (error) throw new Error(`role check failed: ${error.code} ${error.message}`);
  return data === true;
}

// Supabase returns a to-one relation as an object (or an array in older types).
function code(relation: unknown): string {
  const row = Array.isArray(relation) ? relation[0] : relation;
  return (row as { code: string } | null)?.code ?? "";
}

// Every member, sorted by last name, with the status of the current fiscal year.
export async function getRegister(): Promise<RegisterEntry[]> {
  const supabase = await createClient();
  const [members, statuses] = await Promise.all([
    supabase
      .from("members")
      .select("id, first_name, last_name, email, joined_fiscal_year, fee_categories(code)")
      // Erased on request (card #124): no member any more.
      .is("anonymised_at", null)
      .order("last_name")
      .order("first_name"),
    supabase.from("member_status").select("member_id, status"),
  ]);
  if (members.error) throw new Error(`register select failed: ${members.error.code} ${members.error.message}`);
  if (statuses.error) throw new Error(`status select failed: ${statuses.error.code} ${statuses.error.message}`);

  const statusOf = new Map(statuses.data.map((row) => [row.member_id as string, row.status as MemberStatus | null]));
  return members.data.map((row) => ({
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    status: statusOf.get(row.id) ?? null,
    feeCategory: code(row.fee_categories),
    joinedFiscalYear: row.joined_fiscal_year,
  }));
}

// By member id. Without one of the three roles, only the caller's own contact.
export async function getContactDetails(): Promise<Map<string, ContactDetails>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("member_contact_details");
  if (error) throw new Error(`contact select failed: ${error.code} ${error.message}`);
  const rows = data as { member_id: string; phone: string | null; address: string }[];
  return new Map(rows.map((row) => [row.member_id, { phone: row.phone ?? "", address: row.address }]));
}

// Log entry of a CSV export (card #114), with the session of the board member.
// Throws when it cannot be written: then the file is not sent.
export async function logExport(statusFilter: string, withContacts: boolean): Promise<void> {
  const { error } = await (await createClient()).rpc("log_member_export", {
    p_status_filter: statusFilter,
    p_with_contacts: withContacts,
  });
  if (error) throw new Error(`export log failed: ${error.code} ${error.message}`);
}
