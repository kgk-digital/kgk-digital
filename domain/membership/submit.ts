import { fiscalYearOf } from "../rules/fiscalYear";
import type { Rules } from "../rules/types";
import {
  applicationSchema,
  fieldErrors,
  isMinorOn,
  stepFields,
  type Application,
  type MembershipRules,
} from "./application";

// Membership service (card #77, PRD A1–A3). Checks an application with the
// rules of the day and saves it with the status "pending". The database and
// the e-mails are passed in (ports), so this file can be tested without them.

// What is saved: the checked application, plus what the server decides.
export type NewApplication = Application & {
  // Fiscal year of the application (statute § 1.4: from October).
  joinedFiscalYear: number;
  // True only when the applicant is a minor and the guardian agrees.
  guardianConsent: boolean;
};

export type ApplicationStore = {
  save(application: NewApplication): Promise<"created" | "emailTaken">;
};

export type ApplicationMailer = {
  // E-mail application-received to the applicant and to the secretary.
  applicationReceived(application: NewApplication): Promise<void>;
  // Someone applied with an e-mail that is already known.
  emailAlreadyKnown(email: string): Promise<void>;
};

export type SubmitResult =
  | { status: "received" }
  // Back to the first step that has an error, with one code per field.
  | { status: "invalid"; step: 1 | 2 | 3; errors: Record<string, string> }
  | { status: "error" };

export type SubmitContext = {
  rules: MembershipRules & Pick<Rules, "fiscalYearStartMonth">;
  today: string; // YYYY-MM-DD in Kaiserslautern
  store: ApplicationStore;
  mailer: ApplicationMailer;
  // Errors that the visitor must not see (no personal data in them).
  logError?: (message: string, error: unknown) => void;
};

export async function submitMembershipApplication(
  input: unknown,
  { rules, today, store, mailer, logError = () => {} }: SubmitContext,
): Promise<SubmitResult> {
  // The browser already checked every step, but its checks can be bypassed.
  const result = applicationSchema(rules, today).safeParse(input);
  if (!result.success) {
    const errors = fieldErrors(result.error);
    const step = ([1, 2, 3] as const).find((n) => stepFields[n].some((field) => field in errors));
    return { status: "invalid", step: step ?? 1, errors };
  }

  const application: NewApplication = {
    ...result.data,
    joinedFiscalYear: fiscalYearOf(today, rules),
    guardianConsent: isMinorOn(result.data.birthDate, today, rules) && result.data.guardianConsent,
  };

  let saved: "created" | "emailTaken";
  try {
    saved = await store.save(application);
  } catch (error) {
    logError("membership application not saved", error);
    return { status: "error" };
  }

  // The application is saved: an e-mail problem must not make the visitor
  // send it again. The board sees it in the register anyway (card #86).
  try {
    if (saved === "created") await mailer.applicationReceived(application);
    else await mailer.emailAlreadyKnown(application.email);
  } catch (error) {
    logError("membership e-mail not sent", error);
  }

  // Same answer when the e-mail is already known: the form must not tell a
  // stranger who is a member (GDPR). The owner of the address learns it by e-mail.
  return { status: "received" };
}
