import { describe, expect, it } from "vitest";
import { contains, fold, splitMatches } from "./textSearch";

describe("fold", () => {
  it("removes case and accents but keeps the length", () => {
    expect(fold("Satzungsänderung")).toBe("satzungsanderung");
    expect(fold("Élève")).toBe("eleve");
    expect(fold("Größe")).toHaveLength("Größe".length);
  });
});

describe("contains", () => {
  it("finds a word without its umlaut and in any case", () => {
    expect(contains("§ 12 Satzungsänderungen", "satzungsanderung")).toBe(true);
    expect(contains("§ 12 Satzungsänderungen", "SATZUNGSÄNDERUNG")).toBe(true);
    expect(contains("§ 12 Satzungsänderungen", "Beitrag")).toBe(false);
  });

  it("matches everything for an empty or blank query", () => {
    expect(contains("Mitglied", "")).toBe(true);
    expect(contains("Mitglied", "   ")).toBe(true);
  });

  it("treats several spaces in the query as one", () => {
    expect(contains("die Mitgliederversammlung entscheidet", "mitgliederversammlung   entscheidet")).toBe(true);
  });
});

describe("splitMatches", () => {
  it("returns the original text around each match", () => {
    expect(splitMatches("Der Vorstand und der Vorsitzende", "vors")).toEqual([
      { text: "Der ", match: false },
      { text: "Vors", match: true },
      { text: "tand und der ", match: false },
      { text: "Vors", match: true },
      { text: "itzende", match: false },
    ]);
  });

  it("highlights the original letters when the query has no umlaut", () => {
    expect(splitMatches("Satzungsänderung", "anderung")).toEqual([
      { text: "Satzungs", match: false },
      { text: "änderung", match: true },
    ]);
  });

  it("keeps positions right after characters outside the basic plane", () => {
    expect(splitMatches("𝒜 Mitglied", "mit")).toEqual([
      { text: "𝒜 ", match: false },
      { text: "Mit", match: true },
      { text: "glied", match: false },
    ]);
  });

  it("returns the whole text when nothing matches or the query is empty", () => {
    expect(splitMatches("Mitglied", "xyz")).toEqual([{ text: "Mitglied", match: false }]);
    expect(splitMatches("Mitglied", "")).toEqual([{ text: "Mitglied", match: false }]);
  });
});
