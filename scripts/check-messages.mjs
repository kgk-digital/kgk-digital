// Checks that every locale file in messages/ has exactly the same keys as de.json.
// German is the reference language (Satzung § 1.3). Run with: npm run check:i18n
import { readdirSync, readFileSync } from "node:fs";

const REFERENCE = "de";
const dir = "messages";

// Turns { HomePage: { title: "..." } } into ["HomePage.title"]
function flatten(obj, prefix = "") {
  return Object.entries(obj).flatMap(([key, value]) =>
    value && typeof value === "object"
      ? flatten(value, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

const keysOf = (locale) =>
  new Set(flatten(JSON.parse(readFileSync(`${dir}/${locale}.json`, "utf8"))));

const locales = readdirSync(dir)
  .filter((file) => file.endsWith(".json"))
  .map((file) => file.replace(".json", ""));

const reference = keysOf(REFERENCE);
let ok = true;

for (const locale of locales.filter((l) => l !== REFERENCE)) {
  const keys = keysOf(locale);
  for (const key of reference) {
    if (!keys.has(key)) {
      console.error(`ERROR: missing in ${locale}.json: ${key}`);
      ok = false;
    }
  }
  for (const key of keys) {
    if (!reference.has(key)) {
      console.error(`ERROR: extra key in ${locale}.json (not in ${REFERENCE}.json): ${key}`);
      ok = false;
    }
  }
}

if (!ok) process.exit(1);
console.log(`OK: translation keys are consistent across ${locales.join(", ")}.`);
