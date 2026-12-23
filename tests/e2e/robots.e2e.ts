import { expect, test } from "@playwright/test";

// /robots.txt and unknown files (card #95). Before, /robots.txt was taken for
// a language ("robots.txt") and answered 500.

test("robots.txt lets search engines in, but not into the member and board areas", async ({ request }) => {
  const response = await request.get("/robots.txt");
  expect(response.status()).toBe(200);
  const text = await response.text();
  expect(text).toContain("Allow: /");
  expect(text).toContain("Disallow: /*/vorstand");
  expect(text).toContain("Disallow: /*/mitglied$");
  expect(text).toContain("Disallow: /*/mitglied/");
  // A plain "/*/mitglied" would also block the membership form /de/mitglied-werden.
  expect(text).not.toMatch(/^Disallow: \/\*\/mitglied\s*$/m);
});

test("an unknown file answers 404, not a server error", async ({ request }) => {
  const response = await request.get("/unknown.json");
  expect(response.status()).toBe(404);
});
