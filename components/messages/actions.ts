"use server";

import { hasLocale } from "next-intl";
import { fieldErrors } from "@/domain/membership/application";
import { publicMessageSchema } from "@/domain/messages/publicMessage";
import { routing } from "@/i18n/routing";
import { checkPublicForm } from "@/lib/forms/guard";
import { notifyBoard, savePublicMessage } from "@/lib/messages/publicMessages";

export type SendResult =
  | { status: "sent" }
  | { status: "invalid"; errors: Record<string, string> }
  // Turnstile failed, or too many messages from the same address.
  | { status: "botCheck" }
  | { status: "limited" }
  | { status: "error" };

// Contact form and mentoring request (cards #75 and #119). The browser already
// checked the fields, but its checks can be bypassed: everything is checked
// again here. Then the message is saved for the board and the board is told.
export async function sendPublicMessage(
  input: unknown,
  honeypot: string,
  turnstileToken: string,
  formLocale: string,
): Promise<SendResult> {
  // Hidden field that people never see: only bots fill it. They get the same
  // answer as a real visitor, so they do not learn they were caught.
  if (honeypot !== "") return { status: "sent" };

  const result = publicMessageSchema.safeParse(input);
  if (!result.success) return { status: "invalid", errors: fieldErrors(result.error) };
  // Sent by the form: next-intl cannot read the URL in a Server Action.
  const locale = hasLocale(routing.locales, formLocale) ? formLocale : routing.defaultLocale;

  try {
    const guard = await checkPublicForm("message", turnstileToken);
    if (guard !== "ok") return { status: guard };
    await savePublicMessage(result.data, locale);
  } catch (error) {
    // Only the error, never the message (personal data stays out of the logs).
    console.error("public message not saved", error instanceof Error ? error.message : error);
    return { status: "error" };
  }

  await notifyBoard(result.data);
  return { status: "sent" };
}
