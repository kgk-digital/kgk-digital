import "server-only";
import { serverEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createResendSender } from "./resend";
import type { EmailLog, EmailSender } from "./types";

// The sender and the log used by the app (card #67).

// Without RESEND_API_KEY (local development, previews): nothing is sent, and
// the log says so without the address or the content.
const skippingSender: EmailSender = {
  async send() {
    console.info("[email] RESEND_API_KEY is not set: e-mail not sent");
    return { providerId: null };
  },
};

export function getEmailSender(): EmailSender {
  const { RESEND_API_KEY, EMAIL_FROM } = serverEnv;
  return RESEND_API_KEY && EMAIL_FROM ? createResendSender(RESEND_API_KEY, EMAIL_FROM) : skippingSender;
}

// One line per e-mail in email_log (card #119): never the text of the e-mail.
export const emailLog: EmailLog = {
  async record(entry) {
    const admin = createAdminClient();
    const { data: status, error: statusError } = await admin
      .from("email_statuses")
      .select("id")
      .eq("code", entry.status)
      .single();
    if (statusError) throw new Error(`email status ${entry.status}: ${statusError.message}`);
    const { error } = await admin.from("email_log").insert({
      template: entry.template,
      locale: entry.locale,
      recipient_email: entry.recipient,
      provider_id: entry.providerId,
      status_id: status.id,
      sent_at: entry.status === "sent" ? entry.sentAt.toISOString() : null,
    });
    if (error) throw new Error(`email_log insert failed: ${error.code} ${error.message}`);
  },
};

// Mailbox of the board: the setting site.contact_email (card #119), or null
// while it is not set.
export async function getBoardEmail(): Promise<string | null> {
  const { data, error } = await createAdminClient()
    .from("settings")
    .select("value")
    .eq("key", "site.contact_email")
    .maybeSingle();
  if (error) throw new Error(`site.contact_email: ${error.message}`);
  return typeof data?.value === "string" && data.value.includes("@") ? data.value : null;
}
