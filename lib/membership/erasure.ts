import "server-only";
import { getEmailSender } from "@/adapters/email";
import type { EmailLocale } from "@/adapters/email/types";
import type { MemberStatus } from "@/domain/rules";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/services/email/sendEmail";

// Erasure on request (card #124, GDPR Art. 17). The database does the work in
// anonymise_member() and checks the role; this file deletes the login account
// and sends the last e-mail. Errors keep only the Postgres code and message.

type DbError = { code?: string; message: string };
function fail(what: string, error: DbError): never {
  throw new Error(`${what} failed: ${error.code ?? ""} ${error.message}`);
}

// Chair or secretary general (client decision of 24.12.2026), with the second factor.
export async function canEraseMembers(): Promise<boolean> {
  const { data, error } = await (await createClient()).rpc("has_board_role", { role_codes: ["president", "secretary"] });
  if (error) fail("has_board_role", error);
  return data === true;
}

export type ErasureCandidate = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  status: MemberStatus | null;
  anonymised: boolean;
  // A current mandate: the database refuses the erasure until it ends.
  boardMember: boolean;
};

export async function getErasureCandidate(id: string): Promise<ErasureCandidate | null> {
  const supabase = await createClient();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
  const [member, status, mandates] = await Promise.all([
    supabase.from("members").select("id, first_name, last_name, email, anonymised_at").eq("id", id).maybeSingle(),
    supabase.from("member_status").select("status").eq("member_id", id).maybeSingle(),
    supabase
      .from("board_roles")
      .select("id")
      .eq("member_id", id)
      .lte("starts_on", today)
      .or(`ends_on.is.null,ends_on.gte.${today}`),
  ]);
  if (member.error) fail("member select", member.error);
  if (status.error) fail("status select", status.error);
  if (mandates.error) fail("board_roles select", mandates.error);
  if (!member.data) return null;
  return {
    id: member.data.id,
    firstName: member.data.first_name,
    lastName: member.data.last_name,
    email: member.data.email,
    status: (status.data?.status as MemberStatus | null) ?? null,
    anonymised: member.data.anonymised_at !== null,
    boardMember: mandates.data.length > 0,
  };
}

export type ErasureOutcome = "erased" | "not_found" | "already" | "board_member" | "bad_date";
export type ErasureResult = {
  outcome: ErasureOutcome;
  // Only when the last e-mail could not be sent: the address, shown once so
  // the board can write by hand. It is stored nowhere any more.
  unsentTo?: string;
  accountLeft?: boolean; // the login account could not be deleted
};

const log = (what: string, error: unknown) => console.error(what, error instanceof Error ? error.message : error);

export async function eraseMember(
  candidate: ErasureCandidate,
  requestReceivedOn: string,
  locale: EmailLocale,
): Promise<ErasureResult> {
  const { data, error } = await (await createClient()).rpc("anonymise_member", {
    p_member_id: candidate.id,
    p_request_received_on: requestReceivedOn,
  });
  if (error) fail("anonymise_member", error);
  const answer = data as { outcome: ErasureOutcome; authUserId?: string | null };
  if (answer.outcome !== "erased") return { outcome: answer.outcome };

  // The login account: the member can never sign in again.
  let accountLeft = false;
  if (answer.authUserId) {
    const { error: deleteError } = await createAdminClient().auth.admin.deleteUser(answer.authUserId);
    if (deleteError) {
      log("auth account not deleted", deleteError);
      accountLeft = true;
    }
  }

  // The answer to the member (Art. 12 (3)). Not written to email_log: the
  // address must not come back into the database.
  const sent = await sendEmail(
    {
      template: "member-erased",
      to: candidate.email,
      locale,
      data: { firstName: candidate.firstName, requestReceivedOn },
    },
    { sender: getEmailSender(), log: { record: async () => {} }, logError: log },
  );

  return { outcome: "erased", accountLeft, unsentTo: sent === "sent" ? undefined : candidate.email };
}

export type Erasure = { id: string; requestReceivedOn: string; erasedAt: string; erasedBy: string | null };

// Log of the erasures, newest first (no data of the erased persons).
export async function listErasures(): Promise<Erasure[]> {
  const { data, error } = await (await createClient())
    .from("member_erasures")
    .select("id, request_received_on, erased_at, members!member_erasures_erased_by_member_id_fkey(first_name, last_name)")
    .order("erased_at", { ascending: false })
    .limit(100);
  if (error) fail("member_erasures select", error);
  return data.map((row) => {
    const by = (Array.isArray(row.members) ? row.members[0] : row.members) as { first_name: string; last_name: string } | null;
    return {
      id: row.id,
      requestReceivedOn: row.request_received_on,
      erasedAt: row.erased_at,
      erasedBy: by ? `${by.first_name} ${by.last_name}` : null,
    };
  });
}
