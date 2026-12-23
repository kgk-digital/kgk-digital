import { createHmac, randomBytes } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { db } from "./db";

// Test accounts for the journeys behind the sign-in (card #88). Every person is
// created for the run, with a made-up name on kgk.test, and deleted at the end.
// Nobody types a password: the sign-in link is made with the secret key of the
// LOCAL Supabase, and the 6-digit code is computed from the key that the
// 2FA page shows, like an authenticator app would do.

export type BoardRole = "president" | "secretary" | "treasurer" | "auditor" | "sport";

export type TestPerson = {
  memberId: string;
  authUserId: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: BoardRole[];
  // Key of the authenticator app, known once 2FA is set up.
  totpSecret: string | null;
};

const created: TestPerson[] = [];

// Letters only: names go through the same checks as real names.
function runTag(): string {
  const letters = "abcdefghijklmnopqrstuvwxyz";
  return Array.from(randomBytes(6), (byte) => letters[byte % letters.length]).join("");
}

export async function currentFiscalYear(): Promise<number> {
  const { data, error } = await db().rpc("current_fiscal_year");
  if (error) throw error;
  return data as number;
}

// An admitted member of this fiscal year, with a login account and, if given,
// running board mandates.
export async function createPerson(firstName: string, roles: BoardRole[] = []): Promise<TestPerson> {
  const tag = runTag();
  const lastName = `Test${tag.charAt(0).toUpperCase()}${tag.slice(1)}`;
  const email = `${firstName.toLowerCase()}.${tag}@e2e.kgk.test`;
  const fiscalYear = await currentFiscalYear();

  const [{ data: category }, { data: admitted }] = await Promise.all([
    db().from("fee_categories").select("id").eq("code", "worker").single(),
    db().from("admission_statuses").select("id").eq("code", "admitted").single(),
  ]);
  if (!category || !admitted) throw new Error("Reference data missing: run npm run db:reset.");

  const { data: account, error: accountError } = await db().auth.admin.createUser({ email, email_confirm: true });
  if (accountError || !account.user) throw accountError ?? new Error("login account not created");

  const { data: member, error: memberError } = await db()
    .from("members")
    .insert({
      first_name: firstName,
      last_name: lastName,
      email,
      birth_date: "1990-01-01",
      address: "Teststrasse 1, 67655 Kaiserslautern",
      fee_category_id: category.id,
      joined_fiscal_year: fiscalYear,
      admission_status_id: admitted.id,
      consent_at: new Date().toISOString(),
      auth_user_id: account.user.id,
    })
    .select("id")
    .single();
  if (memberError) throw memberError;

  const person: TestPerson = {
    memberId: member.id as string,
    authUserId: account.user.id,
    email,
    firstName,
    lastName,
    roles,
    totpSecret: null,
  };
  created.push(person);

  if (roles.length > 0) {
    const { data: types, error } = await db().from("board_role_types").select("id, code").in("code", roles);
    if (error) throw error;
    const today = new Date().toISOString().slice(0, 10);
    const { error: mandateError } = await db()
      .from("board_roles")
      .insert(types.map((type) => ({ member_id: person.memberId, role_id: type.id, starts_on: today })));
    if (mandateError) throw mandateError;
  }
  return person;
}

// Removes everyone created by createPerson in this test file.
export async function deletePeople(): Promise<void> {
  const people = created.splice(0);
  if (people.length === 0) return;
  const ids = people.map((person) => person.memberId);
  // Payments keep their member (on delete restrict): remove them first.
  await db().from("payments").delete().in("member_id", ids);
  await db().from("members").delete().in("id", ids);
  for (const person of people) await db().auth.admin.deleteUser(person.authUserId);
}

// Token of a sign-in link, as in the e-mail, without sending the e-mail.
async function linkToken(email: string): Promise<string> {
  const { data, error } = await db().auth.admin.generateLink({ type: "magiclink", email });
  if (error) throw error;
  return data.properties.hashed_token;
}

// --- Authenticator app ------------------------------------------------------

function base32Decode(text: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const char of text.replace(/=+$/, "").toUpperCase()) {
    const value = alphabet.indexOf(char);
    if (value < 0) throw new Error("2FA key is not base32");
    bits += value.toString(2).padStart(5, "0");
  }
  const bytes = bits.match(/.{8}/g) ?? [];
  return Buffer.from(bytes.map((byte) => parseInt(byte, 2)));
}

// 6-digit code of RFC 6238 (30 seconds, SHA-1), what the authenticator app shows.
export function totpCode(secret: string, time = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(time / 1000 / 30)));
  const hmac = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const value = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return value.toString().padStart(6, "0");
}

// A code that stays valid long enough to be typed and checked.
async function freshCode(secret: string): Promise<string> {
  const secondsLeft = 30 - (Math.floor(Date.now() / 1000) % 30);
  if (secondsLeft < 5) await new Promise((resolve) => setTimeout(resolve, secondsLeft * 1000 + 500));
  return totpCode(secret);
}

// --- In the browser -----------------------------------------------------------

// Opens the sign-in link like the member would from the e-mail. Board members
// then give the 6-digit code; the first time, they set up 2FA with the key
// shown on the page. Ends in the member area or the board area.
export async function signIn(page: Page, person: TestPerson): Promise<void> {
  await page.goto(`/de/auth/confirm?token_hash=${await linkToken(person.email)}&type=email`);

  if (person.roles.length === 0) {
    await expect(page).toHaveURL(/\/de\/mitglied$/);
    return;
  }

  await expect(page).toHaveURL(/\/de\/zwei-faktor$/);
  if (!person.totpSecret) {
    // First sign-in: the key under the QR code, for people who cannot scan.
    const secret = (await page.locator("main code").textContent())?.trim();
    if (!secret) throw new Error("2FA key not shown");
    person.totpSecret = secret;
  }
  await page.locator("#code").fill(await freshCode(person.totpSecret));
  await page.getByRole("button", { name: "Bestätigen" }).click();
  await expect(page).toHaveURL(/\/de\/vorstand$/);
}

// --- Without the browser: what the API lets this person do -------------------

// A Supabase client with the session of this person, like the browser has
// after the sign-in (publishable key, Row Level Security applies). Board
// members also give the second factor (aal2), as in the board area.
export async function sessionOf(person: TestPerson): Promise<SupabaseClient> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!key) throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY missing: run npm run db:env.");
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const { error } = await client.auth.verifyOtp({ token_hash: await linkToken(person.email), type: "email" });
  if (error) throw error;
  if (person.roles.length === 0) return client;

  if (!person.totpSecret) {
    const { data, error: enrollError } = await client.auth.mfa.enroll({ factorType: "totp", friendlyName: "e2e" });
    if (enrollError) throw enrollError;
    const { error: verifyError } = await client.auth.mfa.challengeAndVerify({
      factorId: data.id,
      code: await freshCode(data.totp.secret),
    });
    if (verifyError) throw verifyError;
    person.totpSecret = data.totp.secret;
  } else {
    const { data: factors, error: listError } = await client.auth.mfa.listFactors();
    if (listError) throw listError;
    const factor = factors.totp[0];
    if (!factor) throw new Error("2FA factor missing");
    const { error: verifyError } = await client.auth.mfa.challengeAndVerify({
      factorId: factor.id,
      code: await freshCode(person.totpSecret),
    });
    if (verifyError) throw verifyError;
  }
  return client;
}
