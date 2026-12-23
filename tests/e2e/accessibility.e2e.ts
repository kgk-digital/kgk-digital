import { expect, test, type Page } from "@playwright/test";
import { expectNoA11yViolations } from "./support/a11y";
import { createPerson, deletePeople, signIn } from "./support/auth";

// Accessibility report of every page (card #95): axe, WCAG 2.1 A and AA, on
// the public pages in the three languages, the member area and the board area.
// The journeys (membership, payment...) check the pages again in each step.

const publicPages = [
  "",
  "/verein",
  "/aktivitaeten",
  "/neuigkeiten",
  "/ankommen",
  "/satzung",
  "/kontakt",
  "/mitglied-werden",
  "/anmelden",
  "/impressum",
  "/datenschutz",
];

const memberPages = ["/mitglied", "/mitglied/beitrag", "/mitglied/aktivitaeten", "/mitglied/profil"];

const boardPages = [
  "/vorstand",
  "/vorstand/mitglieder",
  "/vorstand/antraege",
  "/vorstand/versammlungen",
  "/vorstand/versammlungen/neu",
  "/vorstand/beitraege",
  "/vorstand/einstellungen",
  "/vorstand/aktivitaeten",
  "/vorstand/aktivitaeten/neu",
  "/vorstand/aemter",
];

async function checkPages(page: Page, paths: string[]) {
  for (const path of paths) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBeLessThan(400);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoA11yViolations(page, path);
  }
}

test.afterAll(async () => {
  await deletePeople();
});

for (const locale of ["de", "fr", "en"]) {
  test(`public pages (${locale})`, async ({ page }) => {
    await checkPages(page, publicPages.map((path) => `/${locale}${path}`));
  });
}

test("member area", async ({ page }) => {
  await signIn(page, await createPerson("Mona"));
  await checkPages(page, memberPages.map((path) => `/de${path}`));
});

test("board area (chair, who sees every page)", async ({ page }) => {
  await signIn(page, await createPerson("Chris", ["president"]));
  await checkPages(page, boardPages.map((path) => `/de${path}`));
});
