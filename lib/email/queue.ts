import "server-only";
import { emailLog, getEmailSender } from "@/adapters/email";
import type { EmailLocale } from "@/adapters/email/types";
import type { EmailData } from "@/emails/render";
import { siteUrl } from "@/lib/siteUrl";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/services/email/sendEmail";

// Sends the group e-mails that wait in email_queue (card #90, specs § 7):
// assembly invitations and fee reminders (card #47, queued every night by
// queue_fee_reminders()). Runs right after the board sends an invitation, and
// once a day (vercel.json) for what is left. With the secret key: the queue is
// closed to everyone.

// Resend allows 100 e-mails a day on the free plan. The rest is for sign-in
// links, which must never wait for an invitation.
const DAILY_LIMIT = 80;
// Resend accepts a few requests per second.
const PAUSE_MS = 500;

type QueueRow = {
  id: string;
  template: string;
  locale: EmailLocale;
  recipient_email: string;
  first_name: string;
  assembly_id: string | null;
  payload: {
    memberId?: string;
    fiscalYear?: number;
    amount?: number;
    dueDate?: string;
    // The member chose this language (card #125): the e-mail is only in it.
    languageKnown?: boolean;
  };
};

// What one line becomes: an e-mail to send, or nothing any more (the line goes).
type Prepared = { template: "assembly-invitation"; data: EmailData["assembly-invitation"] }
  | { template: "fee-reminder"; data: EmailData["fee-reminder"] }
  | null;

const log = (what: string, error: unknown) => console.error(what, error instanceof Error ? error.message : error);

export async function processEmailQueue(): Promise<{ sent: number; failed: number }> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("claim_email_queue", { p_daily_limit: DAILY_LIMIT });
  if (error) throw new Error(`claim_email_queue failed: ${error.code} ${error.message}`);
  const rows = data as QueueRow[];
  const result = { sent: 0, failed: 0 };
  if (rows.length === 0) return result;

  const prepare = await preparers(supabase, rows);
  const sender = getEmailSender();
  for (const row of rows) {
    const email = prepare(row);
    let done = email === null;
    if (email) {
      const answer = await sendEmail(
        { template: email.template, to: row.recipient_email, locale: row.locale, data: email.data },
        { sender, log: emailLog, logError: log },
      );
      done = answer === "sent";
      result[answer]++;
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    }
    // Sent or no longer needed: the line goes. Failed: free again for the next run.
    const { error: rowError } = done
      ? await supabase.from("email_queue").delete().eq("id", row.id)
      : await supabase.from("email_queue").update({ claimed_at: null }).eq("id", row.id);
    if (rowError) log("email_queue not updated", new Error(`${rowError.code} ${rowError.message}`));
  }
  return result;
}

// Reads what the lines need in one query per kind, then builds each e-mail.
async function preparers(
  supabase: ReturnType<typeof createAdminClient>,
  rows: QueueRow[],
): Promise<(row: QueueRow) => Prepared> {
  const assemblyIds = [...new Set(rows.flatMap((row) => (row.assembly_id ? [row.assembly_id] : [])))];
  const { data: assemblies, error: assembliesError } = assemblyIds.length
    ? await supabase
        .from("assemblies")
        .select("id, title_de, title_fr, title_en, agenda_de, agenda_fr, agenda_en, location, held_at, assembly_statuses(code)")
        .in("id", assemblyIds)
    : { data: [], error: null };
  if (assembliesError) throw new Error(`assemblies select failed: ${assembliesError.code} ${assembliesError.message}`);
  const assemblyById = new Map(assemblies.map((assembly) => [assembly.id, assembly]));

  // A member who paid or reported a payment since the reminder was queued
  // gets no reminder any more.
  const reminders = rows.filter((row) => row.template === "fee-reminder" && row.payload.memberId);
  const settled = new Set<string>();
  if (reminders.length) {
    const memberIds = reminders.map((row) => row.payload.memberId!);
    const [paid, declared] = await Promise.all([
      supabase.from("memberships").select("member_id, fiscal_year").in("member_id", memberIds).eq("paid", true),
      supabase.from("payments").select("member_id, fiscal_year, payment_states!inner(code)").in("member_id", memberIds).eq("payment_states.code", "declared"),
    ]);
    if (paid.error || declared.error) throw new Error("fee reminder check failed");
    for (const line of [...paid.data, ...declared.data]) settled.add(`${line.member_id}:${line.fiscal_year}`);
  }
  const base = reminders.length ? await siteUrl() : "";

  return (row) => {
    if (row.template === "assembly-invitation") {
      const assembly = row.assembly_id ? assemblyById.get(row.assembly_id) : undefined;
      const status = (Array.isArray(assembly?.assembly_statuses) ? assembly.assembly_statuses[0] : assembly?.assembly_statuses) as
        | { code: string }
        | undefined;
      // Cancelled in the meantime: nobody else gets the invitation.
      if (!assembly || status?.code !== "scheduled") return null;
      return {
        template: "assembly-invitation",
        data: {
          firstName: row.first_name,
          languageKnown: row.payload.languageKnown === true,
          title: { de: assembly.title_de, fr: assembly.title_fr, en: assembly.title_en },
          agenda: { de: assembly.agenda_de, fr: assembly.agenda_fr, en: assembly.agenda_en },
          location: assembly.location ?? "",
          heldAt: assembly.held_at,
        },
      };
    }
    if (row.template === "fee-reminder") {
      const { memberId, fiscalYear, amount, dueDate } = row.payload;
      if (!memberId || !fiscalYear || !amount || !dueDate || settled.has(`${memberId}:${fiscalYear}`)) return null;
      return {
        template: "fee-reminder",
        data: {
          firstName: row.first_name,
          languageKnown: row.payload.languageKnown === true,
          fiscalYear,
          amount,
          dueDate,
          siteUrl: base,
        },
      };
    }
    // Unknown kind: dropped, so it does not block the queue.
    log("email_queue: unknown template", new Error(row.template));
    return null;
  };
}
