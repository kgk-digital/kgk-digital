"use server";

import {
  applicationSchema,
  fieldErrors,
  stepFields,
} from "@/domain/membership/application";
import { getMembershipRules } from "@/lib/content";
import { todayInBerlin } from "@/lib/dates";

export type SubmitResult =
  | { status: "received" }
  // Back to the first step that has an error, with one code per field.
  | { status: "invalid"; step: 1 | 2 | 3; errors: Record<string, string> }
  | { status: "error" };

// Last step of the membership form (card #76). The browser already checked
// every step, but its checks can be bypassed: everything is checked again here.
export async function submitApplication(input: unknown): Promise<SubmitResult> {
  const rules = await getMembershipRules();
  const result = applicationSchema(rules, todayInBerlin()).safeParse(input);

  if (!result.success) {
    const errors = fieldErrors(result.error);
    const step = ([1, 2, 3] as const).find((n) =>
      stepFields[n].some((field) => field in errors),
    );
    return { status: "invalid", step: step ?? 1, errors };
  }

  // Card #77 saves the application here: member with the status "pending",
  // e-mail already used, Turnstile, limit per IP, e-mails to the applicant and
  // to the secretary. Until then the application is checked but NOT saved.
  return { status: "received" };
}
