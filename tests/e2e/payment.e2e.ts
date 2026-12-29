import { expect, test } from "@playwright/test";
import { expectNoA11yViolations } from "./support/a11y";
import { createPerson, currentFiscalYear, deletePeople, signIn, type TestPerson } from "./support/auth";
import { db } from "./support/db";

// Journey "pay the fee" (cards #82, #87, #88): the member reports a payment,
// the treasurer confirms it once the money is there, the fee shows as paid.

let member: TestPerson;
let treasurer: TestPerson;

test.beforeAll(async () => {
  member = await createPerson("Mara");
  treasurer = await createPerson("Tina", ["treasurer"]);
});

test.afterAll(async () => {
  await deletePeople();
});

test("a reported payment counts only once the treasurer has confirmed it", async ({ browser }) => {
  const memberPage = await (await browser.newContext()).newPage();
  const treasurerPage = await (await browser.newContext()).newPage();
  const fiscalYear = await currentFiscalYear();

  // The member reports a bank transfer of today.
  await signIn(memberPage, member);
  await memberPage.goto("/de/mitglied/beitrag");
  await expect(memberPage.getByText("Offen", { exact: true }).first()).toBeVisible();
  await expectNoA11yViolations(memberPage, "my fee, due");
  await memberPage.locator(`#method-${fiscalYear}`).selectOption("bank_transfer");
  await memberPage.getByRole("button", { name: "Zahlung melden" }).click();
  await expect(memberPage.getByText("Danke! Ihre Zahlung ist gemeldet.", { exact: false }).first()).toBeVisible();

  await memberPage.reload();
  await expect(memberPage.getByText("Gemeldet", { exact: true }).first()).toBeVisible();

  // The treasurer sees it among the reported payments and confirms it.
  await signIn(treasurerPage, treasurer);
  await treasurerPage.goto("/de/vorstand/beitraege");
  const card = treasurerPage
    .locator("div")
    .filter({ has: treasurerPage.getByRole("heading", { name: `${member.firstName} ${member.lastName}` }) })
    .filter({ has: treasurerPage.getByRole("button", { name: "Eingang bestätigen" }) })
    .last();
  await expect(card).toBeVisible();
  await expectNoA11yViolations(treasurerPage, "board fees");

  // A decision is final: the page asks once more.
  treasurerPage.once("dialog", (dialog) => {
    expect(dialog.message()).toContain(`${member.firstName} ${member.lastName}`);
    void dialog.accept();
  });
  await card.getByRole("button", { name: "Eingang bestätigen" }).click();
  await expect(treasurerPage.getByText("Die Zahlung ist bestätigt, der Beitrag gilt als bezahlt.")).toBeVisible();

  // The member now sees the fee as paid.
  await memberPage.reload();
  await expect(memberPage.getByText("Bezahlt", { exact: true }).first()).toBeVisible();
  await expectNoA11yViolations(memberPage, "my fee, paid");

  // In the database: payment confirmed by the treasurer, year paid.
  const { data: payment } = await db()
    .from("payments")
    .select("confirmed_by, payment_states(code)")
    .eq("member_id", member.memberId)
    .single();
  expect(payment).toMatchObject({ confirmed_by: treasurer.authUserId, payment_states: { code: "confirmed" } });
  const { data: membership } = await db()
    .from("memberships")
    .select("paid")
    .eq("member_id", member.memberId)
    .eq("fiscal_year", fiscalYear)
    .single();
  expect(membership?.paid).toBe(true);
});
