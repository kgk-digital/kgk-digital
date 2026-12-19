"use server";

import { fieldErrors } from "@/domain/membership/application";
import { publicMessageSchema } from "@/domain/messages/publicMessage";

export type SendResult =
  | { status: "sent" }
  | { status: "invalid"; errors: Record<string, string> }
  | { status: "error" };

// Contact form and mentoring request (card #75). The browser already checked
// the fields, but its checks can be bypassed: everything is checked again here.
export async function sendPublicMessage(input: unknown, honeypot: string): Promise<SendResult> {
  // Hidden field that people never see: only bots fill it. They get the same
  // answer as a real visitor, so they do not learn they were caught.
  if (honeypot !== "") return { status: "sent" };

  const result = publicMessageSchema.safeParse(input);
  if (!result.success) return { status: "invalid", errors: fieldErrors(result.error) };

  // TODO(#60 / #75): save the message in the `messages` table for the board
  // inbox and e-mail the board (Resend), with Turnstile and a limit per IP.
  // The table comes with card #60 (PR #21, not merged yet). Until then the
  // message is checked but NOT saved or sent.
  return { status: "sent" };
}
