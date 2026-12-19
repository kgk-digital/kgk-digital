import type { EmailLog, EmailLogEntry, EmailMessage, EmailSender } from "./types";

// Sender that keeps the e-mails in memory instead of sending them: for the
// tests, and for local development and previews without a Resend key.
export function createMemorySender(): EmailSender & { sent: EmailMessage[] } {
  const sent: EmailMessage[] = [];
  return {
    sent,
    async send(message) {
      sent.push(message);
      return { providerId: null };
    },
  };
}

export function createMemoryLog(): EmailLog & { entries: EmailLogEntry[] } {
  const entries: EmailLogEntry[] = [];
  return {
    entries,
    async record(entry) {
      entries.push(entry);
    },
  };
}
