import { expect, test, type Page } from "@playwright/test";
import { expectNoA11yViolations } from "./support/a11y";

// Journey "change the language" (card #68): DE / FR / EN switcher, the choice
// is kept in the NEXT_LOCALE cookie for one year.

const ONE_YEAR_S = 365 * 24 * 60 * 60;
const ONE_DAY_S = 24 * 60 * 60;

// The header holds one switcher for wide screens and one for the mobile menu.
// Accessible name of a link: "FR, Français" (visible code, then the name).
const switchTo = (page: Page, language: string) =>
  page
    .getByRole("link", { name: language })
    .filter({ visible: true })
    .first()
    .click();

test("the visitor switches language, stays on the same page and the choice is kept", async ({ page, context }) => {
  await page.goto("/de");
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gemeinsam Kamerun in Kaiserslautern leben");

  await switchTo(page, "Français");
  await expect(page).toHaveURL(/\/fr$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vivre le Cameroun ensemble à Kaiserslautern");
  await expectNoA11yViolations(page, "home fr");

  // A link without language now opens the French page.
  await page.goto("/mitglied-werden");
  await expect(page).toHaveURL(/\/fr\/mitglied-werden$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Devenez membre de la KGK");

  // Switching keeps the page.
  await switchTo(page, "English");
  await expect(page).toHaveURL(/\/en\/mitglied-werden$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Become a KGK member");
  await expectNoA11yViolations(page, "join en");

  // The choice is remembered for about a year, not only for the session.
  const cookie = (await context.cookies()).find((c) => c.name === "NEXT_LOCALE");
  expect(cookie?.value).toBe("en");
  const lifetime = (cookie?.expires ?? 0) - Date.now() / 1000;
  expect(lifetime).toBeGreaterThan(ONE_YEAR_S - ONE_DAY_S);
});
