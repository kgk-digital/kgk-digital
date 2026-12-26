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

// One line per e-mail in the table email_log. The table is closed to everyone,
// so the server writes it with the secret key.
export const emailLog: EmailLog = {
  async record({ template, recipient, locale, status, providerId, sentAt }) {
    const supabase = createAdminClient();
    const { data, error: statusError } = await supabase.from("email_statuses").select("id").eq("code", status).single();
    if (statusError) throw new Error(`email status lookup failed: ${statusError.code} ${statusError.message}`);
    const { error } = await supabase.from("email_log").insert({
      template,
      recipient_email: recipient,
      locale,
      status_id: data.id,
      provider_id: providerId,
      sent_at: status === "sent" ? sentAt.toISOString() : null,
    });
    if (error) throw new Error(`email_log insert failed: ${error.code} ${error.message}`);
  },
};

// Mailbox of the board (card #119): site.contact_email for contact messages,
// site.admission_email for applications. Null while it is not set.
export async function getBoardEmail(kind: "contact" | "admission" = "contact"): Promise<string | null> {
  // Applications go to site.admission_email (client decision of 24.12.2026),
  // and to the contact address when that one is empty.
  const keys = kind === "admission" ? ["site.admission_email", "site.contact_email"] : ["site.contact_email"];
  const { data, error } = await createAdminClient().from("settings").select("key, value").in("key", keys);
  if (error) throw new Error(`${keys.join(", ")}: ${error.message}`);
  for (const key of keys) {
    const value = data.find((row) => row.key === key)?.value;
    if (typeof value === "string" && value.includes("@")) return value;
  }
  return null;
}
