import { describe, expect, it } from "vitest";
import { prepareLoginAccount, type LoginAccounts } from "./loginAccount";

// Login accounts in memory: id -> e-mail. `calls` lists every change.
function memory(emails: Record<string, string>) {
  const calls: string[] = [];
  const accounts: LoginAccounts = {
    emailOf: async (id) => emails[id] ?? null,
    changeEmail: async (id, email) => {
      if (Object.values(emails).includes(email)) throw new Error("email_exists");
      emails[id] = email;
      calls.push(`change ${id} ${email}`);
    },
    findOrCreate: async (email) => {
      const found = Object.keys(emails).find((id) => emails[id] === email);
      if (found) return found;
      emails.created = email;
      return "created";
    },
    linkToMember: async (memberId, accountId) => void calls.push(`link ${memberId} ${accountId}`),
  };
  return { accounts, calls, emails };
}

describe("prepareLoginAccount", () => {
  it("creates and links the account at the first sign-in", async () => {
    const { accounts, calls, emails } = memory({});
    await prepareLoginAccount({ id: "lea", authUserId: null }, "lea@example.de", accounts);
    expect(calls).toEqual(["link lea created"]);
    expect(emails.created).toBe("lea@example.de");
  });

  it("links an account left over from an interrupted first sign-in", async () => {
    const { accounts, calls } = memory({ a1: "lea@example.de" });
    await prepareLoginAccount({ id: "lea", authUserId: null }, "lea@example.de", accounts);
    expect(calls).toEqual(["link lea a1"]);
  });

  it("changes nothing when the address is the same, whatever the case", async () => {
    const { accounts, calls } = memory({ a1: "lea@example.de" });
    await prepareLoginAccount({ id: "lea", authUserId: "a1" }, "Lea@Example.de", accounts);
    expect(calls).toEqual([]);
  });

  it("gives the same account the new address after a change", async () => {
    const { accounts, calls } = memory({ a1: "old@example.de" });
    await prepareLoginAccount({ id: "lea", authUserId: "a1" }, "new@example.de", accounts);
    expect(calls).toEqual(["change a1 new@example.de"]);
  });

  it("fails, and takes over no other account, when the new address has one", async () => {
    const { accounts, calls } = memory({ a1: "old@example.de", a2: "new@example.de" });
    await expect(prepareLoginAccount({ id: "lea", authUserId: "a1" }, "new@example.de", accounts)).rejects.toThrow("email_exists");
    expect(calls).toEqual([]);
  });
});
