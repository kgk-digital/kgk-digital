import { expect, test } from "@playwright/test";
import { createPerson, currentFiscalYear, deletePeople, sessionOf, signIn, type TestPerson } from "./support/auth";
import { db } from "./support/db";

// Who may see and change what (card #88), in the browser and through the API
// the browser uses (publishable key, Row Level Security). The rules themselves
// are tested in detail with pgTAP (supabase/tests/rls.test.sql); these tests
// check the same rules end to end, with real sign-ins and the second factor.

let anna: TestPerson; // member
let ben: TestPerson; // member
let sam: TestPerson; // board, sport
let tina: TestPerson; // treasurer
let kai: TestPerson; // auditor (Kassenprüfung)
let benPaymentId: string;

test.beforeAll(async () => {
  anna = await createPerson("Anna");
  ben = await createPerson("Ben");
  sam = await createPerson("Sam", ["sport"]);
  tina = await createPerson("Tina", ["treasurer"]);
  kai = await createPerson("Kai", ["auditor"]);

  // Ben has reported a payment: something to read and to decide on.
  const fiscalYear = await currentFiscalYear();
  const [{ data: method }, { data: declared }] = await Promise.all([
    db().from("payment_methods").select("id").eq("code", "bank_transfer").single(),
    db().from("payment_states").select("id").eq("code", "declared").single(),
  ]);
  const { data: payment, error } = await db()
    .from("payments")
    .insert({
      member_id: ben.memberId,
      fiscal_year: fiscalYear,
      method_id: method!.id,
      amount: 30,
      paid_on: new Date().toISOString().slice(0, 10),
      state_id: declared!.id,
    })
    .select("id")
    .single();
  if (error) throw error;
  benPaymentId = payment.id as string;
});

test.afterAll(async () => {
  await deletePeople();
});

async function paymentState(): Promise<string> {
  const { data } = await db().from("payments").select("payment_states(code)").eq("id", benPaymentId).single();
  return (data?.payment_states as unknown as { code: string }).code;
}

test("a member without a board role never gets into the board area", async ({ page }) => {
  await signIn(page, anna);
  await page.goto("/de/vorstand");
  await expect(page).toHaveURL(/\/de\/mitglied$/);
  await page.goto("/de/vorstand/beitraege");
  await expect(page).toHaveURL(/\/de\/mitglied$/);
});

test("a member reads only their own record and payments", async () => {
  const api = await sessionOf(anna);

  const { data: members } = await api.from("members").select("id");
  expect(members?.map((row) => row.id)).toEqual([anna.memberId]);

  const { data: payments } = await api.from("payments").select("id").eq("member_id", ben.memberId);
  expect(payments).toEqual([]);

  // Changing Ben's record: Row Level Security finds no row to change.
  const { data: changed } = await api.from("members").update({ phone: "+49 171 3920099" }).eq("id", ben.memberId).select("id");
  expect(changed ?? []).toEqual([]);

  const { error } = await api.rpc("decide_payment", { p_payment_id: benPaymentId, p_confirm: true });
  expect(error?.code).toBe("42501");
  expect(await paymentState()).toBe("declared");
});

test("a board member who is not treasurer cannot decide on payments", async ({ page }) => {
  await signIn(page, sam);
  await page.goto("/de/vorstand/beitraege");
  await expect(page).toHaveURL(/\/de\/vorstand$/);

  const api = await sessionOf(sam);
  const { data: payments } = await api.from("payments").select("id").eq("id", benPaymentId);
  expect(payments).toEqual([]);
  const { error } = await api.rpc("decide_payment", { p_payment_id: benPaymentId, p_confirm: true });
  expect(error?.code).toBe("42501");
  expect(await paymentState()).toBe("declared");
});

test("the auditor reads members and payments but changes nothing", async ({ page }) => {
  // Board area yes, decisions on fees no.
  await signIn(page, kai);
  await page.goto("/de/vorstand/beitraege");
  await expect(page).toHaveURL(/\/de\/vorstand$/);

  const api = await sessionOf(kai);
  const { data: payments } = await api.from("payments").select("id").eq("id", benPaymentId);
  expect(payments).toHaveLength(1);
  const { data: members } = await api.from("members").select("id").eq("id", ben.memberId);
  expect(members).toHaveLength(1);

  const { error: decideError } = await api.rpc("decide_payment", { p_payment_id: benPaymentId, p_confirm: true });
  expect(decideError?.code).toBe("42501");
  const { data: changedPayments } = await api
    .from("payments")
    .update({ amount: 0 })
    .eq("id", benPaymentId)
    .select("id");
  expect(changedPayments ?? []).toEqual([]);
  const { data: changedMembers } = await api
    .from("members")
    .update({ phone: "+49 171 3920099" })
    .eq("id", ben.memberId)
    .select("id");
  expect(changedMembers ?? []).toEqual([]);
  expect(await paymentState()).toBe("declared");
});

test("only the treasurer (or the chair) confirms a payment", async () => {
  const api = await sessionOf(tina);
  const { data, error } = await api.rpc("decide_payment", { p_payment_id: benPaymentId, p_confirm: true });
  expect(error).toBeNull();
  expect(data).toBe("confirmed");
  expect(await paymentState()).toBe("confirmed");
});
