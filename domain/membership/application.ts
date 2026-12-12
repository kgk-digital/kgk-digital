import { z } from "zod";

// Membership application (card #76, PRD A1): the checks of each step of the
// form. The same schemas run in the browser (instant feedback) and in the
// Server Action (the only check that counts, the browser can be bypassed).
//
// Error messages are codes, translated by the page: keys of JoinPage.errors
// in messages/*.json.

// Statute rules the form needs. The values come from the `rules` table
// (membership.min_age, membership.guardian_until_age, card #61).
export type MembershipRules = {
  // Youngest age to apply (statute § 3.1).
  minAge: number;
  // Below this age the legal guardian must agree (statute § 3.1).
  guardianUntilAge: number;
};

export const feeCategories = ["student", "worker"] as const;
export type FeeCategory = (typeof feeCategories)[number];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// Age in full years on `today`. Both dates are ISO strings (YYYY-MM-DD) to
// avoid time zone surprises. Someone born on 29 February has their birthday
// on 1 March in other years.
export function ageOn(birthDate: string, today: string): number {
  const [by, bm, bd] = birthDate.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  const birthdayPassed = tm > bm || (tm === bm && td >= bd);
  return ty - by - (birthdayPassed ? 0 : 1);
}

export function isMinorOn(birthDate: string, today: string, rules: MembershipRules) {
  return ISO_DATE.test(birthDate) && ageOn(birthDate, today) < rules.guardianUntilAge;
}

const requiredText = (code: string, max: number) =>
  z.string().trim().min(1, code).max(max, "tooLong");

// Step 1: who is applying.
export function identitySchema(rules: MembershipRules, today: string) {
  return z.object({
    firstName: requiredText("firstNameRequired", 100),
    lastName: requiredText("lastNameRequired", 100),
    email: z.string().trim().toLowerCase().max(254, "tooLong").pipe(z.email("emailInvalid")),
    // Optional. Digits and the usual separators only: +49 631 123456, (0631) 12-34.
    phone: z.string().trim().max(40, "tooLong").regex(/^[0-9+()/.\s-]*$/, "phoneInvalid"),
    birthDate: z.string().superRefine((value, ctx) => {
      if (!ISO_DATE.test(value)) {
        ctx.addIssue({ code: "custom", message: "birthDateRequired" });
      } else if (value > today || value < "1900-01-01") {
        ctx.addIssue({ code: "custom", message: "birthDateInvalid" });
      } else if (ageOn(value, today) < rules.minAge) {
        ctx.addIssue({ code: "custom", message: "tooYoung" });
      }
    }),
    address: requiredText("addressRequired", 300),
  });
}

// Step 2: fee category (the amount comes from the settings).
export const feeSchema = z.object({
  feeCategory: z.enum(feeCategories, "feeCategoryRequired"),
});

// Step 3: conditions of the statute and consents.
// `isMinor`: the guardian's consent is then required.
export function conditionsSchema(isMinor: boolean) {
  return z.object({
    livesOrWorksInKl: z.literal(true, "livesOrWorksRequired"),
    guardianConsent: isMinor ? z.literal(true, "guardianConsentRequired") : z.boolean(),
    statutesAccepted: z.literal(true, "statutesRequired"),
    privacyConsent: z.literal(true, "privacyRequired"),
    wantsMentor: z.boolean(),
    newsletterOptIn: z.boolean(),
  });
}

// The whole application, checked again by the Server Action before saving.
export function applicationSchema(rules: MembershipRules, today: string) {
  return identitySchema(rules, today)
    .extend(feeSchema.shape)
    .extend(conditionsSchema(false).shape)
    .superRefine((value, ctx) => {
      if (isMinorOn(value.birthDate, today, rules) && value.guardianConsent !== true) {
        ctx.addIssue({ code: "custom", path: ["guardianConsent"], message: "guardianConsentRequired" });
      }
    });
}

export type Application = z.infer<ReturnType<typeof applicationSchema>>;

// Fields of each step, to send the visitor back to the right step when the
// server finds an error.
export const stepFields = {
  1: ["firstName", "lastName", "email", "phone", "birthDate", "address"],
  2: ["feeCategory"],
  3: ["livesOrWorksInKl", "guardianConsent", "statutesAccepted", "privacyConsent", "wantsMentor", "newsletterOptIn"],
} as const satisfies Record<number, readonly (keyof Application)[]>;

// First error code of each field: { email: "emailInvalid", ... }.
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "");
    if (field && !(field in errors)) errors[field] = issue.message;
  }
  return errors;
}
