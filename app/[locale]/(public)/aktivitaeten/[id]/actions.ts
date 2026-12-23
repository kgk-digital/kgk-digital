"use server";

import { hasLocale } from "next-intl";
import { updateTag } from "next/cache";
import { guestRegistrationSchema, sendsConfirmation, visitorOutcome, type GuestAnswer } from "@/domain/events/guestRegistration";
import { fieldErrors } from "@/domain/membership/application";
import { routing } from "@/i18n/routing";
import { registerGuest, sendGuestConfirmation } from "@/lib/events/guestRegistration";
import { EVENTS_TAG } from "@/lib/events/public";
import { checkPublicForm } from "@/lib/forms/guard";

export type GuestSignUpResult =
  | { status: "registered" | "full" | "closed" }
  | { status: "invalid"; errors: Record<string, string> }
  // Turnstile failed, or too many sign-ups from the same address (card #119).
  | { status: "botCheck" }
  | { status: "limited" }
  | { status: "error" };

// Guest sign-up for a public event (card #72, PRD V3). The browser already
// checked the fields, but its checks can be bypassed: everything is checked
// again here, then by the database (places, public event, one row per e-mail).
export async function signUpGuest(
  input: unknown,
  honeypot: string,
  turnstileToken: string,
  formLocale: string,
): Promise<GuestSignUpResult> {
  // Hidden field that people never see: only bots fill it. They get the same
  // answer as a real visitor, so they do not learn they were caught.
  if (honeypot !== "") return { status: "registered" };

  const result = guestRegistrationSchema.safeParse(input);
  if (!result.success) return { status: "invalid", errors: fieldErrors(result.error) };
  // Sent by the form: next-intl cannot read the URL in a Server Action.
  const locale = hasLocale(routing.locales, formLocale) ? formLocale : routing.defaultLocale;

  let answer: GuestAnswer;
  try {
    const guard = await checkPublicForm("event", turnstileToken);
    if (guard !== "ok") return { status: guard };
    answer = await registerGuest(result.data);
  } catch (error) {
    // Only the error, never the name or the e-mail (no personal data in logs).
    console.error("guest sign-up not saved", error instanceof Error ? error.message : error);
    return { status: "error" };
  }

  if (answer === "registered") {
    // The places left on the calendar and on the event page.
    updateTag(EVENTS_TAG);
  }
  if (sendsConfirmation(answer)) await sendGuestConfirmation(result.data, locale);
  return { status: visitorOutcome(answer) };
}
