import { expect, test, type Page } from "@playwright/test";
import { expectNoA11yViolations } from "./support/a11y";
import {
  birthDateYearsAgo,
  db,
  deleteMembersByEmail,
  resetFormLimits,
  testEmail,
} from "./support/db";

// Journeys "Mitglied werden" of the prototype (cards #76, #119, #78).
// Minimum age: 18 (rules table, membership.min_age); the statute said 17.

const created: string[] = [];

test.beforeEach(async () => {
  await resetFormLimits();
});

test.afterAll(async () => {
  await deleteMembersByEmail(created);
});

async function fillIdentity(page: Page, email: string, birthDate: string) {
  await page.locator("#join-firstName").fill("Erika");
  await page.locator("#join-lastName").fill("Muster");
  await page.locator("#join-email").fill(email);
  await page.locator("#join-phone").fill("+49 631 000000");
  await page.locator("#join-birthDate").fill(birthDate);
  await page.locator("#join-address").fill("Teststrasse 1, 67655 Kaiserslautern");
}

const next = (page: Page) => page.getByRole("button", { name: /Weiter/ }).click();

test("an adult applies in 4 steps and the application waits for the board", async ({ page }) => {
  const email = testEmail("adult");
  created.push(email);

  await page.goto("/de/mitglied-werden");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Werden Sie Mitglied der KGK");
  await expectNoA11yViolations(page, "step 1");

  // Step 1: required fields are checked before going on.
  await next(page);
  await expect(page.getByText("Bitte geben Sie Ihren Vornamen an.")).toBeVisible();
  await expect(page.locator("#join-firstName")).toBeFocused();

  await fillIdentity(page, email, birthDateYearsAgo(30));
  await next(page);

  // Step 2: fee group.
  await expect(page.getByText("Schritt 2 von 4")).toBeVisible();
  await expectNoA11yViolations(page, "step 2");
  await page.locator("#join-feeCategory-worker").check();
  await next(page);

  // Step 3: conditions. No guardian consent for an adult.
  await expect(page.getByText("Schritt 3 von 4")).toBeVisible();
  await expect(page.locator("#join-guardianConsent")).toHaveCount(0);
  await expectNoA11yViolations(page, "step 3");
  await page.locator("#join-livesOrWorksInKl").check();
  await page.locator("#join-statutesAccepted").check();
  await page.locator("#join-privacyConsent").check();
  await next(page);

  // Step 4: review, then send.
  await expect(page.getByText("Schritt 4 von 4")).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  await expectNoA11yViolations(page, "step 4");
  await page.getByRole("button", { name: "Antrag absenden" }).click();

  await expect(page.getByRole("heading", { name: "Danke, Erika!" })).toBeVisible();
  await expectNoA11yViolations(page, "thank you");

  // Saved as a pending application, with the consent date.
  const { data, error } = await db()
    .from("members")
    .select("first_name, consent_at, guardian_consent_at, admission_statuses(code), fee_categories(code)")
    .eq("email", email)
    .single();
  expect(error).toBeNull();
  expect(data).toMatchObject({
    first_name: "Erika",
    guardian_consent_at: null,
    admission_statuses: { code: "pending" },
    fee_categories: { code: "worker" },
  });
  expect(data?.consent_at).not.toBeNull();
});

test("a minor cannot apply: the form stops at step 1 with the age rule", async ({ page }) => {
  const email = testEmail("minor");
  created.push(email);

  await page.goto("/de/mitglied-werden");
  // 18 tomorrow: still 17 today.
  await fillIdentity(page, email, birthDateYearsAgo(18, 1));
  await next(page);

  await expect(page.getByText("Mitglied werden ist ab 18 Jahren möglich.")).toBeVisible();
  await expect(page.locator("#join-birthDate")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Schritt 1 von 4")).toBeVisible();
  await expectNoA11yViolations(page, "age error");

  // Nothing reached the database.
  const { count } = await db()
    .from("members")
    .select("id", { count: "exact", head: true })
    .eq("email", email);
  expect(count).toBe(0);
});
