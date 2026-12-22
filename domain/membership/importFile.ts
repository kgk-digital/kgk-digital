import { isIsoDate } from "../isoDate";
import { fiscalYearOf, lastCountedFiscalYear, memberStatus, type MemberStatus, type Rules } from "../rules";
import { feeCategories, fieldErrors, identitySchema, isMinorOn, type FeeCategory } from "./application";

// Import of the register the secretary kept so far (card #96): reads the CSV
// file and checks every row. Nothing is saved here (scripts/import-members.mts).

// Columns of the file, in German like the export. docs/import-members.md
// explains them, docs/import-members-template.csv is the empty file.
const columns = {
  firstName: "Vorname",
  lastName: "Nachname",
  email: "E-Mail",
  phone: "Telefon",
  birthDate: "Geburtsdatum",
  address: "Anschrift",
  feeCategory: "Beitragsgruppe",
  joined: "Mitglied seit",
  honorary: "Ehrenmitglied",
  paidYears: "Bezahlte Jahre",
  consentOn: "Einwilligung am",
  newsletter: "Newsletter",
} as const;
type Column = keyof typeof columns;

export type ImportedMember = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  birthDate: string;
  address: string;
  feeCategory: FeeCategory;
  joinedFiscalYear: number;
  isHonorary: boolean;
  newsletterOptIn: boolean;
  consentOn: string;
  paidFiscalYears: number[];
};

// `line` is the row number shown by Excel. The value itself is never part of a
// problem: these messages end up in terminals and chats.
export type ImportProblem = { line: number; column: string; message: string };
export type ImportResult = { members: ImportedMember[]; problems: ImportProblem[]; rows: number };

// Excel saves "CSV UTF-8" or, by default on Windows, the older Windows-1252.
export function decodeCsv(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

// Rows of a CSV file: quoted cells, line breaks inside quotes, and the
// separator of the header line (Excel writes ";" in German, "," in English).
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const header = text.split(/\r?\n/, 1)[0];
  const separator = [";", ",", "\t"].reduce((best, c) => (header.split(c).length > header.split(best).length ? c : best));

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') cell += text[i++];
      else quoted = false;
    } else if (char === '"' && cell === "") {
      quoted = true;
    } else if (char === separator) {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      rows.push([...row, cell]);
      row = [];
      cell = "";
    } else if (char !== "\r") {
      cell += char;
    }
  }
  if (quoted) throw new Error("the file ends inside a quoted cell");
  if (cell !== "" || row.length > 0) rows.push([...row, cell]);
  return rows;
}

// 03.09.2024 or 2024-09-03 -> 2024-09-03, null when it is not a date.
function parseDate(text: string): string | null {
  const german = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(text);
  const iso = german ? `${german[3]}-${german[2].padStart(2, "0")}-${german[1].padStart(2, "0")}` : text;
  return isIsoDate(iso) ? iso : null;
}

// 2024/25 or 2024/2025 -> 2024. A year alone is refused: 2025 could be 2024/25
// or 2025/26.
function parseFiscalYear(text: string): number | null {
  const match = /^(\d{4})\/(\d{2}|\d{4})$/.exec(text);
  if (!match) return null;
  const start = Number(match[1]);
  return String(start + 1).endsWith(match[2]) ? start : null;
}

const categories: Record<string, FeeCategory> = { studierende: "student", berufstätige: "worker" };
const yesNo: Record<string, boolean> = { ja: true, nein: false, "": false };

const messages: Record<string, string> = {
  firstNameRequired: "missing",
  lastNameRequired: "missing",
  addressRequired: "missing",
  emailInvalid: "not an e-mail address",
  phoneInvalid: "only digits, spaces and + ( ) - / .",
  birthDateRequired: "missing, or not a date like 31.12.1990",
  birthDateInvalid: "in the future or before 1900",
  tooLong: "too long",
};

export function readMembers(csv: string, today: string, rules: Pick<Rules, "fiscalYearStartMonth">): ImportResult {
  const [header = [], ...lines] = parseCsv(csv);
  const names = header.map((name) => name.trim().toLowerCase());
  const missing = Object.values(columns).filter((name) => !names.includes(name.toLowerCase()));
  if (missing.length > 0) throw new Error(`missing columns: ${missing.join(", ")}`);

  const position = Object.fromEntries(
    Object.entries(columns).map(([key, name]) => [key, names.indexOf(name.toLowerCase())]),
  ) as Record<Column, number>;
  const currentYear = fiscalYearOf(today, rules);
  // The age limit is for new applications; a minor is reported below.
  const adultRules = { minAge: 0, guardianUntilAge: 18 };
  const identity = identitySchema(adultRules, today);

  const members: ImportedMember[] = [];
  const problems: ImportProblem[] = [];
  const emails = new Map<string, number>();
  let rows = 0;

  // A cell with a line break takes one row in Excel too, so the index is right.
  lines.forEach((cells, index) => {
    if (cells.every((cell) => cell.trim() === "")) return;
    rows++;
    const line = index + 2;
    const before = problems.length;
    const problem = (column: Column, message: string) => problems.push({ line, column: columns[column], message });
    // The export of the platform puts an apostrophe before +49 (lib/csv.ts).
    const text = (column: Column) => (cells[position[column]] ?? "").trim().replace(/^'(?=[=+\-@])/, "");

    const person = identity.safeParse({
      firstName: text("firstName"),
      lastName: text("lastName"),
      email: text("email"),
      phone: text("phone"),
      birthDate: parseDate(text("birthDate")) ?? "",
      address: text("address").replace(/\s*\n\s*/g, ", "),
    });
    if (!person.success) {
      for (const [field, code] of Object.entries(fieldErrors(person.error))) {
        problem(field as Column, messages[code] ?? code);
      }
    } else {
      const first = emails.get(person.data.email);
      if (first !== undefined) problem("email", `same address as line ${first}, one address per member`);
      else emails.set(person.data.email, line);
      if (isMinorOn(person.data.birthDate, today, adultRules)) {
        problem("birthDate", "under 18: the consent of the guardian is needed, please use the membership form");
      }
    }

    const feeCategory = categories[text("feeCategory").toLowerCase()];
    if (!feeCategory) problem("feeCategory", "must be Studierende or Berufstätige");

    const joinedOn = parseDate(text("joined"));
    const joinedYear = joinedOn ? fiscalYearOf(joinedOn, rules) : parseFiscalYear(text("joined"));
    if (joinedYear === null) problem("joined", "must be a date like 01.10.2024 or a fiscal year like 2024/25");
    else if (joinedYear > currentYear) problem("joined", "in the future");

    const paidFiscalYears = new Set<number>();
    for (const part of text("paidYears").split(/[,;\s]+/).filter(Boolean)) {
      const year = parseFiscalYear(part);
      if (year === null) problem("paidYears", "must be fiscal years like 2024/25, 2025/26");
      else if (year > currentYear) problem("paidYears", "a fiscal year in the future");
      else if (joinedYear !== null && year < joinedYear) problem("paidYears", "a fiscal year before the member joined");
      else paidFiscalYears.add(year);
    }

    // GDPR: nobody is imported without a consent the association can date.
    const consentOn = parseDate(text("consentOn"));
    if (!consentOn) problem("consentOn", "missing, or not a date: no import without the consent");
    else if (consentOn > today) problem("consentOn", "in the future");

    const isHonorary = yesNo[text("honorary").toLowerCase()];
    if (isHonorary === undefined) problem("honorary", "must be ja or nein");
    const newsletterOptIn = yesNo[text("newsletter").toLowerCase()];
    if (newsletterOptIn === undefined) problem("newsletter", "must be ja or nein");

    if (problems.length > before || !person.success || joinedYear === null || !consentOn) return;
    members.push({
      ...person.data,
      feeCategory: feeCategories.find((category) => category === feeCategory)!,
      joinedFiscalYear: joinedYear,
      isHonorary,
      newsletterOptIn,
      consentOn,
      paidFiscalYears: [...paidFiscalYears].sort(),
    });
  });

  return { members, problems, rows };
}

// Status each member will have after the import, to compare with the list of
// the secretary: a forgotten "Bezahlte Jahre" shows up here as "excluded".
export function statusAfterImport(
  members: ImportedMember[],
  today: string,
  dueDate: string | null,
  rules: Pick<Rules, "fiscalYearStartMonth" | "dormantYearsToExclusion">,
): Partial<Record<MemberStatus, number>> {
  const counts: Partial<Record<MemberStatus, number>> = {};
  for (const member of members) {
    const status = memberStatus(
      { ...member, admission: "admitted", paidFiscalYears: new Set(member.paidFiscalYears) },
      fiscalYearOf(today, rules),
      rules,
      lastCountedFiscalYear(today, dueDate, rules),
    );
    if (status) counts[status] = (counts[status] ?? 0) + 1;
  }
  return counts;
}
