import "server-only";
import { emailLog, getEmailSender } from "@/adapters/email";
import type { EmailLocale } from "@/adapters/email/types";
import type { EmailData } from "@/emails/render";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/services/email/sendEmail";

// Sends the group e-mails that wait in email_queue (card #90, specs § 7). Runs
// right after the board sends an invitation, and once a day (vercel.json) for
// what is left. With the secret key: the queue is closed to everyone.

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
  assembly_id: string;
};

const log = (what: string, error: unknown) => console.error(what, error instanceof Error ? error.message : error);

export async function processEmailQueue(): Promise<{ sent: number; failed: number }> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("claim_email_queue", { p_daily_limit: DAILY_LIMIT });
  if (error) throw new Error(`claim_email_queue failed: ${error.code} ${error.message}`);
  const rows = data as QueueRow[];
  const result = { sent: 0, failed: 0 };
  if (rows.length === 0) return result;

  const { data: assemblies, error: assembliesError } = await supabase
    .from("assemblies")
    .select("id, title_de, title_fr, title_en, agenda_de, agenda_fr, agenda_en, location, held_at, assembly_statuses(code)")
    .in("id", [...new Set(rows.map((row) => row.assembly_id))]);
  if (assembliesError) throw new Error(`assemblies select failed: ${assembliesError.code} ${assembliesError.message}`);
  const byId = new Map(assemblies.map((assembly) => [assembly.id, assembly]));

  const sender = getEmailSender();
  for (const row of rows) {
    const assembly = byId.get(row.assembly_id);
    const status = (Array.isArray(assembly?.assembly_statuses) ? assembly.assembly_statuses[0] : assembly?.assembly_statuses) as
      | { code: string }
      | undefined;
    // Cancelled in the meantime: nobody else gets the invitation.
    let done = !assembly || status?.code !== "scheduled";
    if (!done && assembly) {
      const invitation: EmailData["assembly-invitation"] = {
        firstName: row.first_name,
        title: { de: assembly.title_de, fr: assembly.title_fr, en: assembly.title_en },
        agenda: { de: assembly.agenda_de, fr: assembly.agenda_fr, en: assembly.agenda_en },
        location: assembly.location ?? "",
        heldAt: assembly.held_at,
      };
      const answer = await sendEmail(
        { template: "assembly-invitation", to: row.recipient_email, locale: row.locale, data: invitation },
        { sender, log: emailLog, logError: log },
      );
      done = answer === "sent";
      result[answer]++;
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    }
    // Sent: the line goes. Failed: free again for the next run.
    const { error: rowError } = done
      ? await supabase.from("email_queue").delete().eq("id", row.id)
      : await supabase.from("email_queue").update({ claimed_at: null }).eq("id", row.id);
    if (rowError) log("email_queue not updated", new Error(`${rowError.code} ${rowError.message}`));
  }
  return result;
}
