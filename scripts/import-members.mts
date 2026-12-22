// Imports the register of members from a CSV file (card #96).
//
//   npm run members:import -- <file.csv>                      checks only
//   npm run members:import -- <file.csv> --apply              saves (local database)
//   npm run members:import -- <file.csv> --env <env file> --apply --target <host>
//
// Steps and columns: docs/import-members.md. Prints counts, line numbers and
// column names, never the data of a member.
import { readFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { decodeCsv, readMembers, statusAfterImport } from "../domain/membership/importFile";
import { rulesFromRows } from "../domain/rules/fromRows";
import { berlinDate } from "../lib/calendar";

function stop(message: string): never {
  console.error(`ERROR: ${message}`);
  process.exit(1);
}

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    env: { type: "string", default: ".env.development.local" },
    apply: { type: "boolean", default: false },
    target: { type: "string" },
  },
});
const [file] = positionals;
if (!file || positionals.length > 1) stop("usage: npm run members:import -- <file.csv> [--env <file>] [--apply] [--target <host>]");

// The values of the file must win: a variable left in the terminal would
// otherwise send the members to another database.
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SECRET_KEY;
try {
  loadEnvFile(options.env);
} catch {
  stop(`${options.env} not found (local Supabase: npm run db:env)`);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) stop(`NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY is missing in ${options.env}`);

const { host, hostname } = new URL(url);
const isLocal = ["127.0.0.1", "localhost"].includes(hostname);
console.log(`Database: ${host}${isLocal ? " (local)" : ""}`);
if (options.apply && !isLocal && options.target !== host) {
  stop(`this is not the local database. To save there, add: --target ${host}`);
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const today = berlinDate(new Date());

// Every e-mail already in the register, page by page (the API gives at most
// 1000 rows at once).
async function knownEmails(): Promise<Set<string>> {
  const emails = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("members").select("email").order("id").range(from, from + 999);
    if (error) stop(`members not read: ${error.message}`);
    for (const member of data) emails.add(member.email.toLowerCase());
    if (data.length < 1000) return emails;
  }
}

const [ruleRows, dueDateRow, known] = await Promise.all([
  supabase.from("rules").select("key, numerator, denominator, value, effective_from"),
  supabase.from("settings").select("value").eq("key", "fee.due_date").maybeSingle(),
  knownEmails(),
]);
if (ruleRows.error) stop(`rules not read: ${ruleRows.error.message}`);
if (dueDateRow.error) stop(`settings not read: ${dueDateRow.error.message}`);
const rules = rulesFromRows(ruleRows.data, today);
const dueDate = typeof dueDateRow.data?.value === "string" ? dueDateRow.data.value : null;

let result: ReturnType<typeof readMembers>;
try {
  result = readMembers(decodeCsv(readFileSync(file)), today, rules);
} catch (error) {
  stop(`file not read: ${(error as Error).message}`);
}

const { members, problems, rows } = result;
const added = members.filter((member) => !known.has(member.email));
const badLines = new Set(problems.map((problem) => problem.line)).size;

console.log(`Rows in the file:     ${rows}`);
console.log(`Already registered:   ${members.length - added.length} (left as they are)`);
console.log(`Ready to import:      ${added.length}`);
console.log(`Rows with a problem:  ${badLines}`);
for (const { line, column, message } of problems) console.log(`  line ${line}, ${column}: ${message}`);
console.log("Status after the import:");
for (const [status, count] of Object.entries(statusAfterImport(added, today, dueDate, rules))) {
  console.log(`  ${status}: ${count}`);
}

if (problems.length > 0) stop("nothing saved. Correct the lines above, or move them to another file.");
if (!options.apply) {
  console.log("Check only, nothing saved. To save: add --apply");
} else if (added.length === 0) {
  console.log("Nothing to import.");
} else {
  // One transaction in the database: every member is saved, or none.
  const { data: saved, error } = await supabase.rpc("import_members", { p_members: added });
  if (error) stop(`nothing saved: ${error.message}`);
  console.log(`OK: ${saved} members saved. ${members.length} of ${rows} rows are now in the register.`);
}
