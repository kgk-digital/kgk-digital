import { z } from "zod";

// Messages sent by visitors without an account (card #75, PRD V2 and V5):
// the contact form and the mentoring request of the "New in Kaiserslautern"
// page. The same schemas run in the browser and in the Server Action.
// Error messages are codes, translated by the page (PublicMessages.errors).

export const contactTopics = ["general", "membership", "partnership", "press", "events"] as const;
export type ContactTopic = (typeof contactTopics)[number];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const sender = {
  name: z.string().trim().min(1, "nameRequired").max(120, "tooLong"),
  email: z.string().trim().toLowerCase().max(254, "tooLong").pipe(z.email("emailInvalid")),
  // Long enough for a real question, short enough to stop pasted spam.
  message: z.string().trim().min(1, "messageRequired").max(4000, "tooLong"),
  // GDPR: we may only store and answer with the visitor's consent.
  consent: z.literal(true, "consentRequired"),
};

export const contactSchema = z.object({
  kind: z.literal("contact"),
  ...sender,
  topic: z.enum(contactTopics, "topicRequired"),
});

export const mentoringSchema = z.object({
  kind: z.literal("mentoring"),
  ...sender,
  // Optional: newcomers often do not know the exact day yet.
  arrivalDate: z
    .string()
    .refine((value) => value === "" || (ISO_DATE.test(value) && value >= "2000-01-01" && value <= "2100-12-31"), "dateInvalid"),
});

export const publicMessageSchema = z.discriminatedUnion("kind", [contactSchema, mentoringSchema]);

export type PublicMessage = z.infer<typeof publicMessageSchema>;
export type PublicMessageKind = PublicMessage["kind"];
