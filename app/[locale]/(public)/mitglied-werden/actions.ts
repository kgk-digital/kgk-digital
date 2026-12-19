"use server";

import { submitMembershipApplication, type SubmitResult } from "@/domain/membership/submit";
import { getFiscalYearStartMonth, getMembershipRules } from "@/lib/content";
import { todayInBerlin } from "@/lib/dates";
import { pendingApplicationMailer } from "@/lib/membership/mailer";
import { supabaseApplicationStore } from "@/lib/membership/store";

export type { SubmitResult };

// Last step of the membership form (card #76): checks the application again
// and saves it with the status "pending" (card #77).
// TODO(#77 follow-up): Turnstile and a limit per IP, as for every public form.
export async function submitApplication(input: unknown): Promise<SubmitResult> {
  const [rules, fiscalYearStartMonth] = await Promise.all([
    getMembershipRules(),
    getFiscalYearStartMonth(),
  ]);

  return submitMembershipApplication(input, {
    rules: { ...rules, fiscalYearStartMonth },
    today: todayInBerlin(),
    store: supabaseApplicationStore,
    mailer: pendingApplicationMailer,
    // Only the error, never the application (personal data stays out of the logs).
    logError: (message, error) => console.error(message, error instanceof Error ? error.message : error),
  });
}
