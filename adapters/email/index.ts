import "server-only";
import { serverEnv } from "@/lib/env.server";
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

// TODO(#60): write to the table email_log once card #60 (PR #21) is merged:
//   createAdminClient().from("email_log").insert({ template, recipient_email,
//   locale, status, provider_id, sent_at })
// Until then the entries are not kept.
export const emailLog: EmailLog = {
  async record() {},
};

// Mailbox of the board, or null while it is not configured.
export function getBoardEmail(): string | null {
  return serverEnv.BOARD_EMAIL ?? null;
}
