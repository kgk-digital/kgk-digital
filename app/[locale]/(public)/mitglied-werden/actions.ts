"use server";

import { hasLocale } from "next-intl";
import { submitMembershipApplication, type SubmitResult as ServiceResult } from "@/domain/membership/submit";
import { routing } from "@/i18n/routing";
import { getFiscalYearStartMonth, getMembershipRules } from "@/lib/content";
import { todayInBerlin } from "@/lib/dates";
import { checkPublicForm, requestOrigin } from "@/lib/forms/guard";
import { createApplicationMailer } from "@/lib/membership/mailer";
import { supabaseApplicationStore } from "@/lib/membership/store";

// Turnstile failed, or too many applications from the same address (card #119).
export type SubmitResult = ServiceResult | { status: "botCheck" } | { status: "limited" };

const logError = (message: string, error: unknown) =>
  console.error(message, error instanceof Error ? error.message : error);

// Last step of the membership form (card #76): checks the application again,
// saves it with the status "pending" (card #77) and sends the e-mails (#119).
export async function submitApplication(input: unknown, turnstileToken: string, formLocale: string): Promise<SubmitResult> {
  // Sent by the form: next-intl cannot read the URL in a Server Action.
  const locale = hasLocale(routing.locales, formLocale) ? formLocale : routing.defaultLocale;

  try {
    const guard = await checkPublicForm("membership", turnstileToken);
    if (guard !== "ok") return { status: guard };
  } catch (error) {
    logError("membership form check failed", error);
    return { status: "error" };
  }

  const [rules, fiscalYearStartMonth, origin] = await Promise.all([
    getMembershipRules(),
    getFiscalYearStartMonth(),
    // Vercel only serves the domains of the project: the Host header cannot
    // point the sign-in link of the e-mail to another site.
    requestOrigin(),
  ]);

  return submitMembershipApplication(input, {
    rules: { ...rules, fiscalYearStartMonth },
    today: todayInBerlin(),
    store: supabaseApplicationStore(locale),
    mailer: createApplicationMailer(locale, origin),
    // Only the error, never the application (personal data stays out of the logs).
    logError,
  });
}
