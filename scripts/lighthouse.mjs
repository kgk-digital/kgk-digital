// Lighthouse check of the public pages (card #95): mobile scores of at least
// 90 for performance, accessibility, best practices and SEO.
//
// Run it against a production build, never against `next dev` (which is slow
// on purpose and would score far too low):
//   npm run build && npm start      (in another terminal)
//   npm run lighthouse              (or: npm run lighthouse -- http://localhost:3000)
//
// Uses the Chromium of Playwright (npx playwright install chromium), or the
// browser named in CHROME_PATH. Writes one HTML report per page to
// lighthouse-reports/ and fails when a score is below the minimum.
import { mkdirSync, writeFileSync } from "node:fs";
import * as chromeLauncher from "chrome-launcher";
import lighthouse from "lighthouse";

const MIN_SCORE = 90;
const CATEGORIES = ["performance", "accessibility", "best-practices", "seo"];
// Public content pages. Not /anmelden or /zwei-faktor: they ask search engines
// not to index them (noindex), which lowers the SEO score on purpose.
const PAGES = [
  "/de",
  "/de/verein",
  "/de/aktivitaeten",
  "/de/neuigkeiten",
  "/de/satzung",
  "/de/kontakt",
  "/de/mitglied-werden",
  "/fr",
  "/en",
];

const baseUrl = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const reportDir = "lighthouse-reports";

async function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const { chromium } = await import("@playwright/test");
  return chromium.executablePath();
}

const chrome = await chromeLauncher.launch({
  chromePath: await chromePath(),
  chromeFlags: ["--headless=new", "--no-sandbox"],
});

mkdirSync(reportDir, { recursive: true });
const failures = [];

try {
  for (const path of PAGES) {
    const result = await lighthouse(
      `${baseUrl}${path}`,
      { port: chrome.port, output: "html", logLevel: "error", onlyCategories: CATEGORIES },
      // Lighthouse's default: a mid-range phone on a slow 4G network.
      undefined,
    );
    if (!result) throw new Error(`No result for ${path}`);

    const scores = CATEGORIES.map((id) => [id, Math.round((result.lhr.categories[id]?.score ?? 0) * 100)]);
    const line = scores.map(([id, score]) => `${id} ${score}`).join(", ");
    console.log(`${path.padEnd(22)} ${line}`);

    const file = `${reportDir}/${path.replaceAll("/", "_").replace(/^_/, "") || "root"}.html`;
    writeFileSync(file, result.report);
    for (const [id, score] of scores) {
      if (score < MIN_SCORE) failures.push(`${path}: ${id} ${score} < ${MIN_SCORE} (report: ${file})`);
    }
  }
} finally {
  await chrome.kill();
}

if (failures.length > 0) {
  console.error(`\nBelow ${MIN_SCORE}:\n${failures.join("\n")}`);
  process.exit(1);
}
console.log(`\nAll pages reach ${MIN_SCORE} or more.`);
