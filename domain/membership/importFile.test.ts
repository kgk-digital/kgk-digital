import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decodeCsv, parseCsv, readMembers, statusAfterImport } from "./importFile";

const rules = { fiscalYearStartMonth: 10, dormantYearsToExclusion: 2 };
const today = "2026-12-22"; // fiscal year 2026/27

const header =
  "Vorname;Nachname;E-Mail;Telefon;Geburtsdatum;Anschrift;Beitragsgruppe;Mitglied seit;Ehrenmitglied;Bezahlte Jahre;Einwilligung am;Newsletter";
const good = ["Léa", "Test", "Lea@Test.local", "'+49 631 1", "1.2.1999", "Weg 1, 67655 Kaiserslautern", "Studierende", "2024/25", "", "2024/25, 2025/26", "05.10.2024", "ja"];
// The good row with some cells changed (index of the column -> value).
const row = (changes: Record<number, string> = {}) => good.map((cell, i) => changes[i] ?? cell).join(";");
const read = (...rows: string[]) => readMembers([header, ...rows].join("\r\n"), today, rules);
const problemsOf = (changes: Record<number, string>) => read(row(changes)).problems.map((p) => p.column);

describe("parseCsv", () => {
  it("reads quotes, line breaks in a cell and both separators", () => {
    expect(parseCsv('\uFEFFa;b\r\n"x;1";"say ""hi""\nyou"\r\n')).toEqual([["a", "b"], ["x;1", 'say "hi"\nyou']]);
    expect(parseCsv("a,b\n1,2")).toEqual([["a", "b"], ["1", "2"]]);
    expect(() => parseCsv('a;b\n"x;1')).toThrow("quoted");
  });

  it("reads the old Windows encoding of Excel", () => {
    expect(decodeCsv(new Uint8Array([0x4c, 0xe9, 0x61]))).toBe("Léa");
    expect(decodeCsv(new TextEncoder().encode("Léa"))).toBe("Léa");
  });
});

describe("readMembers", () => {
  it("reads a complete row", () => {
    expect(read(row())).toEqual({
      rows: 1,
      problems: [],
      members: [{
        firstName: "Léa", lastName: "Test", email: "lea@test.local", phone: "+49 631 1", birthDate: "1999-02-01",
        address: "Weg 1, 67655 Kaiserslautern", feeCategory: "student", joinedFiscalYear: 2024, isHonorary: false,
        newsletterOptIn: true, consentOn: "2024-10-05", paidFiscalYears: [2024, 2025],
      }],
    });
  });

  it("turns a joining date into its fiscal year", () => {
    expect(read(row({ 7: "30.09.2024", 9: "" })).members[0].joinedFiscalYear).toBe(2023);
    expect(read(row({ 7: "01.10.2024", 9: "" })).members[0].joinedFiscalYear).toBe(2024);
  });

  it("refuses a row without consent or with a wrong value", () => {
    expect(problemsOf({ 10: "" })).toEqual(["Einwilligung am"]);
    expect(problemsOf({ 10: "01.01.2027" })).toEqual(["Einwilligung am"]);
    expect(problemsOf({ 0: "", 2: "lea" })).toEqual(["Vorname", "E-Mail"]);
    expect(problemsOf({ 4: "31.02.1999" })).toEqual(["Geburtsdatum"]);
    expect(problemsOf({ 4: "01.01.2010" })).toEqual(["Geburtsdatum"]);
    expect(problemsOf({ 6: "Rentner" })).toEqual(["Beitragsgruppe"]);
    expect(problemsOf({ 8: "x" })).toEqual(["Ehrenmitglied"]);
  });

  it("refuses unclear, future or too early fiscal years", () => {
    expect(problemsOf({ 7: "2024", 9: "" })).toEqual(["Mitglied seit"]);
    expect(problemsOf({ 7: "2024/26", 9: "" })).toEqual(["Mitglied seit"]);
    expect(problemsOf({ 7: "2027/28", 9: "" })).toEqual(["Mitglied seit"]);
    expect(problemsOf({ 9: "2023/24" })).toEqual(["Bezahlte Jahre"]);
    expect(problemsOf({ 9: "2027/28" })).toEqual(["Bezahlte Jahre"]);
  });

  it("gives the Excel line, skips empty lines and finds an address used twice", () => {
    const result = read(row(), ";;;;;;;;;;;", row({ 2: "LEA@test.local" }));
    expect(result.rows).toBe(2);
    expect(result.members).toHaveLength(1);
    expect(result.problems).toEqual([{ line: 4, column: "E-Mail", message: "same address as line 2, one address per member" }]);
  });

  it("stops when a column is missing", () => {
    expect(() => readMembers("Vorname;Nachname\nLea;Test", today, rules)).toThrow("E-Mail");
  });

  it("reads the template of the documentation", () => {
    const template = readFileSync(new URL("../../docs/import-members-template.csv", import.meta.url));
    expect(readMembers(decodeCsv(template), today, rules)).toMatchObject({ rows: 2, problems: [] });
  });
});

describe("statusAfterImport", () => {
  it("shows who would be excluded because no paid year is given", () => {
    const { members } = read(
      row({ 9: "2024/25, 2025/26, 2026/27" }),
      row({ 2: "b@test.local" }),
      row({ 2: "c@test.local", 9: "" }),
      row({ 2: "d@test.local", 8: "ja", 9: "" }),
    );
    expect(statusAfterImport(members, today, null, rules)).toEqual({ active: 1, dormant: 1, excluded: 1, honorary: 1 });
  });
});
