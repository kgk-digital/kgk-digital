import { describe, expect, it, vi } from "vitest";
import { checkAccess, hasVerifiedFactor } from "./secondStep";

const verified = { factors: [{ status: "verified" }] };
const unverified = { factors: [{ status: "unverified" }] };

describe("hasVerifiedFactor", () => {
  it("ignores a setup that was never confirmed", () => {
    expect(hasVerifiedFactor(verified)).toBe(true);
    expect(hasVerifiedFactor(unverified)).toBe(false);
    expect(hasVerifiedFactor({})).toBe(false);
  });
});

describe("checkAccess", () => {
  it("lets in whoever gave the code, without asking Supabase", async () => {
    const loadUser = vi.fn();
    expect(await checkAccess("vorstand", "aal2", loadUser)).toBe("allow");
    expect(await checkAccess("mitglied", "aal2", loadUser)).toBe("allow");
    expect(loadUser).not.toHaveBeenCalled();
  });

  it("always asks for the code in the board area", async () => {
    const loadUser = vi.fn();
    expect(await checkAccess("vorstand", "aal1", loadUser)).toBe("secondStep");
    expect(await checkAccess("vorstand", undefined, loadUser)).toBe("secondStep");
    expect(loadUser).not.toHaveBeenCalled();
  });

  it("asks for the code in the member area only when 2FA is set up", async () => {
    expect(await checkAccess("mitglied", "aal1", async () => verified)).toBe("secondStep");
    expect(await checkAccess("mitglied", "aal1", async () => unverified)).toBe("allow");
    expect(await checkAccess("mitglied", "aal1", async () => ({}))).toBe("allow");
  });

  it("sends back to the sign-in when Supabase does not confirm the user", async () => {
    expect(await checkAccess("mitglied", "aal1", async () => null)).toBe("signIn");
  });
});
