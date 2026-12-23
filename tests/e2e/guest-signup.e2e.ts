import { expect, test, type Page } from "@playwright/test";
import { expectNoA11yViolations } from "./support/a11y";
import {
  createPublicEvent,
  deleteEvent,
  guestRegistrations,
  refreshCachedPage,
  resetFormLimits,
  testEmail,
} from "./support/db";

// Journey "sign up as a guest" (card #72): a visitor without an account signs
// up for a public event. The test creates its own event with 2 places, a month
// from now, so it does not depend on the dates of the demo seed.

let eventId: string;
const title = `E2E Gastabend ${Date.now()}`;

test.beforeAll(async ({ request }) => {
  eventId = await createPublicEvent(title, 2);
  await refreshCachedPage(request, `/de/aktivitaeten/${eventId}`);
});

test.afterAll(async () => {
  if (eventId) await deleteEvent(eventId);
});

test.beforeEach(async () => {
  await resetFormLimits();
});

async function signUp(page: Page, name: string, email: string) {
  await page.locator("#guest-name").fill(name);
  await page.locator("#guest-email").fill(email);
  await page.locator("#guest-consent").check();
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Sie sind angemeldet");
}

test("a guest signs up, once per address, until the event is full", async ({ page }) => {
  await page.goto(`/de/aktivitaeten/${eventId}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(page.getByText("Noch 2 Plätze frei (von 2)")).toBeVisible();
  await expectNoA11yViolations(page, "activity page");

  // Invalid address and no consent: errors, nothing is saved.
  await page.locator("#guest-name").fill("Eva Gast");
  await page.locator("#guest-email").fill("not-an-address");
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page.getByText("Bitte geben Sie eine gültige E-Mail-Adresse an.")).toBeVisible();
  await expect(page.getByText("Ohne Ihre Einwilligung können wir die Anmeldung nicht speichern.")).toBeVisible();
  await expectNoA11yViolations(page, "form errors");

  const eva = testEmail("eva");
  await signUp(page, "Eva Gast", eva);
  await expectNoA11yViolations(page, "signed up");
  expect(await guestRegistrations(eventId)).toHaveLength(1);

  // The same address again: same answer (nothing revealed), still one row.
  await page.getByRole("button", { name: "Weitere Person anmelden" }).click();
  await signUp(page, "Eva Gast", eva.toUpperCase());
  expect(await guestRegistrations(eventId)).toHaveLength(1);

  // Second person: the event is full.
  await page.getByRole("button", { name: "Weitere Person anmelden" }).click();
  await signUp(page, "Paul Gast", testEmail("paul"));
  expect(await guestRegistrations(eventId)).toHaveLength(2);

  await page.reload();
  await expect(page.getByText("Ausgebucht", { exact: true })).toBeVisible();
  await expect(page.locator("#guest-name")).toHaveCount(0);
});
