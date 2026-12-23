import { defineConfig, devices } from "@playwright/test";
import { loadEnvConfig } from "@next/env";

// End-to-end tests (card #78): the journeys of the prototype, run in a real
// browser against `next dev` and the local Supabase (npm run db:start, then
// npm run db:env). The tests read the same .env files as Next.js, so they use
// the local database and never the production one.
loadEnvConfig(process.cwd(), true);

const PORT = 3000;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  // *.e2e.ts and not *.spec.ts: Vitest runs every *.spec.ts / *.test.ts file.
  testMatch: "**/*.e2e.ts",
  // The journeys write to the same database: one after the other.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // The first visit of a page compiles it in `next dev`.
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    locale: "de-DE",
    timezoneId: "Europe/Berlin",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev",
    url: baseURL,
    // A dev server already running on port 3000 is used as it is.
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
