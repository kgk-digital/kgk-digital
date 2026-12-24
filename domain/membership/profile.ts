import { z } from "zod";
import { feeSchema, identitySchema, conditionsSchema } from "./application";

// "Mein Profil" (card #80, PRD M5): what a member may change themselves, with
// the same checks and error codes as the membership form (JoinPage.errors).
// E-mail (sign-in address) and date of birth (age rules) stay with the board;
// the database enforces it too (members_guard_self_update).
// The age rules are not used: the date of birth is not part of the profile.
export const profileSchema = identitySchema({ minAge: 0, guardianUntilAge: 0 }, "")
  .pick({ firstName: true, lastName: true, phone: true, address: true })
  .extend(feeSchema.shape)
  .extend(conditionsSchema(false).pick({ wantsMentor: true, newsletterOptIn: true }).shape)
  // Language of the e-mails (card #125). Empty: German, French and English.
  .extend({ emailLanguage: z.enum(["", "de", "fr", "en"], "emailLanguageInvalid") });

export type Profile = z.infer<typeof profileSchema>;

// What the form sent, as typed: shown again when there is an error.
export type ProfileInput = Omit<Profile, "feeCategory" | "emailLanguage"> & { feeCategory: string; emailLanguage: string };

// A checkbox that is not ticked is not sent at all.
export function profileInput(form: FormData): ProfileInput {
  const text = (name: string) => String(form.get(name) ?? "");
  return {
    firstName: text("firstName"),
    lastName: text("lastName"),
    phone: text("phone"),
    address: text("address"),
    feeCategory: text("feeCategory"),
    wantsMentor: form.get("wantsMentor") === "on",
    newsletterOptIn: form.get("newsletterOptIn") === "on",
    emailLanguage: text("emailLanguage"),
  };
}
