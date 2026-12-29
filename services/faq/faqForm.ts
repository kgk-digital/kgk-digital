// Form of the board to write a question of the FAQ (card #126).

export const faqTopics = ["membership", "fees", "activities", "newcomers", "other"] as const;
export type FaqTopic = (typeof faqTopics)[number];

export const faqTextFields = [
  "topic", "position",
  "question_de", "question_fr", "question_en",
  "answer_de", "answer_fr", "answer_en",
] as const;
export type FaqTextField = (typeof faqTextFields)[number];
export type FaqValues = Record<FaqTextField, string> & { published: boolean };

// Ready for the table faq_entries; the topic is still a code.
export type FaqInput = {
  topic: FaqTopic;
  position: number;
  question_de: string;
  question_fr: string | null;
  question_en: string | null;
  answer_de: string;
  answer_fr: string | null;
  answer_en: string | null;
  published: boolean;
};

export type FaqError = "required" | "tooLong" | "position" | "choice";
export type FaqErrors = Partial<Record<FaqTextField, FaqError>>;

// Same limits as the table.
const maxLength: Partial<Record<FaqTextField, number>> = {
  question_de: 300, question_fr: 300, question_en: 300,
  answer_de: 4000, answer_fr: 4000, answer_en: 4000,
};

export const defaultPosition = "100";

export function parseFaq(values: FaqValues): { ok: true; entry: FaqInput } | { ok: false; errors: FaqErrors } {
  const errors: FaqErrors = {};
  const text = (name: FaqTextField) => values[name].trim() || null;

  for (const [name, max] of Object.entries(maxLength) as [FaqTextField, number][]) {
    if (values[name].trim().length > max) errors[name] = "tooLong";
  }
  if (!text("question_de")) errors.question_de = "required";
  if (!text("answer_de")) errors.answer_de = "required";

  const topic = faqTopics.find((code) => code === values.topic);
  if (!topic) errors.topic = "choice";

  const position = values.position.trim() || defaultPosition;
  if (!/^\d{1,4}$/.test(position)) errors.position = "position";

  if (Object.keys(errors).length > 0 || !topic) return { ok: false, errors };
  return {
    ok: true,
    entry: {
      topic,
      position: Number(position),
      question_de: values.question_de.trim(),
      question_fr: text("question_fr"),
      question_en: text("question_en"),
      answer_de: values.answer_de.trim(),
      answer_fr: text("answer_fr"),
      answer_en: text("answer_en"),
      published: values.published,
    },
  };
}
