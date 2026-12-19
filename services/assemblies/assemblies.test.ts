import { describe, expect, it } from "vitest";
import { parseAssembly, type AssemblyValues } from "./assemblyForm";
import { summarizeAssembly, type Attendee } from "./summary";

const now = new Date("2026-12-18T10:00:00Z");
const values: AssemblyValues = {
  type: "ordinary", held_at: "2027-01-16T15:00", location: " Rathaus ", title_de: "Ordentliche Versammlung", title_fr: "", title_en: "",
  agenda_de: "1. Begrüßung\n2. Bericht", agenda_fr: "", agenda_en: "", is_election_or_statutes: false,
};

describe("parseAssembly", () => {
  it("reads a complete form", () => {
    expect(parseAssembly(values, now)).toEqual({
      ok: true,
      assembly: {
        type: "ordinary", held_at: "2027-01-16T14:00:00.000Z", location: "Rathaus", title_de: "Ordentliche Versammlung",
        title_fr: null, title_en: null, agenda_de: "1. Begrüßung\n2. Bericht", agenda_fr: null, agenda_en: null,
        is_election_or_statutes: false,
      },
    });
  });

  it.each<[Partial<AssemblyValues>, object]>([
    [{ title_de: " " }, { title_de: "required" }],
    [{ location: "", agenda_de: "" }, { location: "required", agenda_de: "required" }],
    [{ held_at: "" }, { held_at: "required" }],
    [{ held_at: "tomorrow" }, { held_at: "date" }],
    [{ held_at: "2026-12-18T11:00" }, { held_at: "past" }],
    [{ type: "party" }, { type: "choice" }],
    [{ agenda_fr: "x".repeat(5001) }, { agenda_fr: "tooLong" }],
  ])("refuses %j", (changes, errors) => {
    expect(parseAssembly({ ...values, ...changes }, now)).toEqual({ ok: false, errors });
  });
});

const rules = { quorumOrdinary: { numerator: 1, denominator: 3 }, quorumElection: { numerator: 2, denominator: 3 } };
const person = (name: string, data: Partial<Attendee>): Attendee => ({
  id: name, name, votingRight: "allowed", status: "absent", proxyId: null, ...data,
});
const ordinary = { memberCount: 7, isElectionOrStatutes: false, isRepeat: false };

describe("summarizeAssembly", () => {
  const attendees = [
    person("Ana", { status: "present" }),
    person("Ben", { proxyId: "Ana" }),
    person("Cleo", { status: "excused" }),
    person("Dan", { proxyId: "Cleo" }), // the holder is not there
    person("Eva", { status: "present", votingRight: "not_active" }),
    person("Fred", { proxyId: "Ana", votingRight: "low_attendance" }),
    person("Gus", { status: null }),
  ];

  it("lists the voters: in the room, or represented by someone in the room", () => {
    const summary = summarizeAssembly(attendees, ordinary, rules);
    expect(summary.voters).toEqual([
      { id: "Ana", name: "Ana", representedBy: null },
      { id: "Ben", name: "Ben", representedBy: "Ana" },
    ]);
    expect(summary.withoutVote).toEqual([{ id: "Eva", name: "Eva", reason: "not_active" }]);
  });

  it("counts only persons in the room for the quorum", () => {
    // 1/3 of 7 = 3. Two present and two represented are not enough.
    expect(summarizeAssembly(attendees, ordinary, rules)).toMatchObject({ present: 2, represented: 2, required: 3, quorate: false });
    expect(summarizeAssembly(attendees, { ...ordinary, memberCount: 6 }, rules)).toMatchObject({ required: 2, quorate: true });
  });

  it("needs two thirds for an election or the statutes", () => {
    expect(summarizeAssembly(attendees, { ...ordinary, memberCount: 3, isElectionOrStatutes: true }, rules)).toMatchObject({ required: 2, quorate: true });
    expect(summarizeAssembly(attendees, { ...ordinary, memberCount: 4, isElectionOrStatutes: true }, rules)).toMatchObject({ required: 3, quorate: false });
  });

  it("has no quorum for a second assembly, but somebody must be there", () => {
    expect(summarizeAssembly(attendees, { ...ordinary, isRepeat: true }, rules)).toMatchObject({ required: 0, quorate: true });
    expect(summarizeAssembly([], { ...ordinary, isRepeat: true }, rules).quorate).toBe(false);
  });
});
