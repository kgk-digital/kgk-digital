import { z } from "zod";

// Sign-up of a visitor without an account for a public event (card #72, PRD V3).
// The same schema runs in the browser and in the Server Action. Error messages
// are codes, translated by the page (GuestSignUp.errors).

export const guestRegistrationSchema = z.object({
  eventId: z.uuid("eventUnknown"),
  // No link in the name: it goes into an e-mail to an address nobody has
  // checked (same rule in register_guest_for_event()).
  name: z
    .string()
    .trim()
    .min(1, "nameRequired")
    .max(120, "tooLong")
    .refine((name) => !/(:\/\/|www\.)/i.test(name), "nameLink"),
  email: z.string().trim().toLowerCase().max(254, "tooLong").pipe(z.email("emailInvalid")),
  // GDPR: the board may only keep the name and the e-mail with this consent.
  consent: z.literal(true, "consentRequired"),
});

export type GuestRegistration = z.infer<typeof guestRegistrationSchema>;

// Answers of the database function register_guest_for_event().
export const guestAnswers = ["registered", "already", "not_found", "closed", "full"] as const;
export type GuestAnswer = (typeof guestAnswers)[number];

// What the visitor is told. "already" gets the same answer as a new sign-up:
// the form must not tell strangers whether an address is on the list (GDPR).
export function visitorOutcome(answer: GuestAnswer): "registered" | "closed" | "full" {
  if (answer === "registered" || answer === "already") return "registered";
  if (answer === "full") return "full";
  return "closed";
}

// Only a new sign-up gets the confirmation e-mail: sending it again for
// "already" would let anyone fill a stranger's inbox.
export function sendsConfirmation(answer: GuestAnswer): boolean {
  return answer === "registered";
}
