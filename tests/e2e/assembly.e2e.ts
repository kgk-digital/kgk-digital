import { expect, test } from "@playwright/test";
import { expectNoA11yViolations } from "./support/a11y";
import { createPerson, currentFiscalYear, deletePeople, signIn, type TestPerson } from "./support/auth";
import { db } from "./support/db";

// Journey "assembly" (cards #90, #91, #95): the chair plans an assembly,
// sends the invitation, records who is there and who is represented, and gets
// the list of voters (statute § 6.1 and § 9).

let chair: TestPerson;
let vera: TestPerson; // fee paid, present
let rita: TestPerson; // fee paid, represented by Vera
let otto: TestPerson; // fee not paid, present: no vote
const title = `E2E Versammlung ${Date.now()}`;

// Local time in Kaiserslautern, as the datetime-local field expects it.
function berlinDateTime(date: Date): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Berlin",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

test.beforeAll(async () => {
  chair = await createPerson("Chris", ["president"]);
  vera = await createPerson("Vera");
  rita = await createPerson("Rita");
  otto = await createPerson("Otto");

  // Vera and Rita have paid this year's fee.
  const fiscalYear = await currentFiscalYear();
  const { error } = await db()
    .from("memberships")
    .insert(
      [vera, rita].map((person) => ({
        member_id: person.memberId,
        fiscal_year: fiscalYear,
        amount_due: 30,
        paid: true,
        paid_at: new Date().toISOString(),
      })),
    );
  if (error) throw error;
});

test.afterAll(async () => {
  // Attendance and queued invitations go with the assembly (on delete cascade).
  await db().from("assemblies").delete().eq("title_de", title);
  await deletePeople();
});

test("the chair invites, records attendance with a proxy and gets the voters", async ({ page }) => {
  // Attendance can be recorded from the day of the assembly: plan it for later
  // today. Too close to midnight, "later today" does not exist.
  const heldAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
  test.skip(
    berlinDateTime(heldAt).slice(0, 10) !== berlinDateTime(new Date()).slice(0, 10),
    "Runs between midnight and 22:00 (Berlin): the assembly must be later today.",
  );

  const name = (person: TestPerson) => `${person.firstName} ${person.lastName}`;

  // 1. Plan the assembly.
  await signIn(page, chair);
  await page.goto("/de/vorstand/versammlungen/neu");
  await page.locator("#type").selectOption("ordinary");
  await page.locator("#held_at").fill(berlinDateTime(heldAt));
  await page.locator("#location").fill("Gemeindesaal Kaiserslautern");
  await page.locator("#title_de").fill(title);
  await page.locator("#agenda_de").fill("1. Begrüßung\n2. Bericht des Vorstands");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page).toHaveURL(/\/de\/vorstand\/versammlungen\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expectNoA11yViolations(page, "assembly planned");

  // 2. Invitation: the 7 days of notice are over, the chair confirms anyway.
  await expect(page.getByText("Die Frist von 7 Tagen ist nicht eingehalten", { exact: false })).toBeVisible();
  await page.locator("#late").check();
  await page.getByRole("button", { name: "Einladung verschicken" }).click();
  await expect(page.getByText(/^Eingeladen am /)).toBeVisible();

  // 3. Attendance: Vera and Otto are there, Vera represents Rita.
  for (const person of [vera, otto]) {
    await page.getByRole("radiogroup", { name: `Anwesenheit von ${name(person)}` }).getByLabel("Anwesend", { exact: true }).check();
  }
  await page.getByLabel(`${name(rita)} wird vertreten durch`).selectOption({ label: name(vera) });
  await page.getByRole("button", { name: "Anwesenheit speichern" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Gespeichert." })).toBeVisible();

  // 4. Voters: one line per vote. Otto is there without a vote (fee not paid).
  await page.reload();
  await expect(page.getByRole("heading", { name: "3. Stimmberechtigte: 2" })).toBeVisible();
  const voters = page.locator("ol").filter({ hasText: name(vera) });
  await expect(voters.getByRole("listitem")).toHaveCount(2);
  await expect(voters.getByText(`vertreten durch ${name(vera)}`)).toBeVisible();
  await expect(page.getByText(`${name(otto)}: kein Stimmrecht: Beitrag offen`)).toBeVisible();
  await expectNoA11yViolations(page, "attendance and voters");

  // In the database: the invitation is queued for every member with an e-mail.
  const { data: assembly } = await db().from("assemblies").select("id, invitation_sent_at").eq("title_de", title).single();
  expect(assembly?.invitation_sent_at).not.toBeNull();
  const { count } = await db()
    .from("email_queue")
    .select("id", { count: "exact", head: true })
    .eq("assembly_id", assembly!.id);
  expect(count).toBeGreaterThan(0);
});
