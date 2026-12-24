import { describe, expect, it } from "vitest";
import { parseFaq, type FaqValues } from "./faqForm";

const empty: FaqValues = {
  topic: "fees", position: "", question_de: "", question_fr: "", question_en: "",
  answer_de: "", answer_fr: "", answer_en: "", published: false,
};

describe("parseFaq", () => {
  it("needs the German question and answer, the others are optional", () => {
    const result = parseFaq({ ...empty, question_de: "  Wann zahle ich? ", answer_de: "Nach der Aufnahme.", published: true });
    expect(result).toEqual({
      ok: true,
      entry: {
        topic: "fees",
        position: 100,
        question_de: "Wann zahle ich?",
        question_fr: null,
        question_en: null,
        answer_de: "Nach der Aufnahme.",
        answer_fr: null,
        answer_en: null,
        published: true,
      },
    });
  });

  it("names every wrong field", () => {
    const result = parseFaq({ ...empty, topic: "sport", position: "-1", question_fr: "x".repeat(301) });
    expect(result).toEqual({
      ok: false,
      errors: { question_de: "required", answer_de: "required", question_fr: "tooLong", topic: "choice", position: "position" },
    });
  });

  it("keeps the order the board gives", () => {
    const result = parseFaq({ ...empty, question_de: "Q", answer_de: "A", position: " 7 " });
    expect(result.ok && result.entry.position).toBe(7);
  });
});
