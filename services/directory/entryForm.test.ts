import { describe, expect, it } from "vitest";
import { parseEntry, type EntryValues } from "./entryForm";

const values: EntryValues = {
  city: " Kaiserslautern ",
  occupation: "",
  canHelpWith: "Wohnungssuche",
  showEmail: true,
  showPhone: false,
  consent: true,
};

describe("parseEntry", () => {
  it("keeps what the member typed, empty fields as nothing", () => {
    expect(parseEntry(values)).toEqual({
      ok: true,
      entry: { city: "Kaiserslautern", occupation: null, canHelpWith: "Wohnungssuche", showEmail: true, showPhone: false },
    });
  });

  it("saves nothing without the consent", () => {
    expect(parseEntry({ ...values, consent: false })).toEqual({ ok: false, errors: { consent: "consent" } });
  });

  it("refuses texts longer than the table allows", () => {
    expect(parseEntry({ ...values, canHelpWith: "x".repeat(301) })).toEqual({
      ok: false,
      errors: { canHelpWith: "tooLong" },
    });
  });
});
