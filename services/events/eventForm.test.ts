import { describe, expect, it } from "vitest";
import { parseEvent, type EventValues } from "./eventForm";

const values: EventValues = {
  title_de: " Fußballturnier ", title_fr: "", title_en: "", description_de: "", description_fr: "", description_en: "",
  location: "Sporthalle", starts_at: "2027-02-13T15:00", ends_at: "", capacity: "", category: "sport",
  status: "published", is_public: true,
};
const errorsOf = (changes: Partial<EventValues>) => {
  const result = parseEvent({ ...values, ...changes });
  return result.ok ? {} : result.errors;
};

describe("parseEvent", () => {
  it("needs only the German title, a start, a category and a status", () => {
    expect(parseEvent(values)).toEqual({
      ok: true,
      event: {
        category: "sport", status: "published", title_de: "Fußballturnier", title_fr: null, title_en: null,
        description_de: null, description_fr: null, description_en: null, location: "Sporthalle",
        starts_at: "2027-02-13T14:00:00.000Z", ends_at: null, is_public: true, capacity: null,
      },
    });
  });

  it("reads the end and the number of places", () => {
    const result = parseEvent({ ...values, ends_at: "2027-02-13T18:00", capacity: "20" });
    expect(result).toMatchObject({ ok: true, event: { ends_at: "2027-02-13T17:00:00.000Z", capacity: 20 } });
  });

  it.each<[Partial<EventValues>, object]>([
    [{ title_de: "  ", title_fr: "Tournoi" }, { title_de: "required" }],
    [{ title_en: "x".repeat(121) }, { title_en: "tooLong" }],
    [{ starts_at: "" }, { starts_at: "required" }],
    [{ starts_at: "2027-02-30T15:00" }, { starts_at: "date" }],
    [{ ends_at: "2027-02-13T14:59" }, { ends_at: "endBeforeStart" }],
    [{ ends_at: "later" }, { ends_at: "date" }],
    [{ capacity: "0" }, { capacity: "capacity" }],
    [{ capacity: "2.5" }, { capacity: "capacity" }],
    [{ category: "assembly" }, { category: "choice" }],
    [{ status: "" }, { status: "choice" }],
  ])("refuses %j", (changes, errors) => {
    expect(errorsOf(changes)).toEqual(errors);
  });
});
