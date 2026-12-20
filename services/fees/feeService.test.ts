import { describe, expect, it, vi } from "vitest";
import {
  declarePayment,
  getFeeOverview,
  type FeeDeps,
  type FeeSettings,
  type FeeStore,
  type MemberForFee,
  type NewDeclaration,
  type PaymentRecord,
} from "./feeService";

const lea: MemberForFee = {
  firstName: "Lea",
  lastName: "Mbarga",
  admission: "admitted",
  isHonorary: false,
  joinedFiscalYear: 2026,
  feeCategory: "student",
};

const settings: FeeSettings = {
  fees: { student: 2500, worker: 3000 },
  paypalMeUrl: "https://paypal.me/kgkev",
  bank: { holder: "KGK e.V.", bank: "Sparkasse", iban: "DE89370400440532013000", bic: null },
  referenceTemplate: "Mitgliedsbeitrag {year} {name}",
};

const rules = { dormantYearsToExclusion: 2, lastCountedYear: 2025 };

// In-memory store: one member, payments as given.
function memoryStore(member: MemberForFee | null, payments: PaymentRecord[] = []) {
  const saved: NewDeclaration[] = [];
  const store: FeeStore = {
    getMember: async () => member,
    getPayments: async () => payments,
    saveDeclaration: async (declaration) => {
      saved.push(declaration);
    },
  };
  return { store, saved };
}

function deps(store: FeeStore, notifyTreasurer = vi.fn<FeeDeps["notifyTreasurer"]>()): FeeDeps {
  return { store, settings, rules, notifyTreasurer };
}

describe("getFeeOverview", () => {
  it("gives the amount of the category, the reference and both ways to pay", async () => {
    const { store } = memoryStore(lea);
    expect(await getFeeOverview("m1", 2026, { store, settings, rules })).toMatchObject({
      years: [
        {
          fiscalYear: 2026,
          status: "due",
          amount: 2500,
          reference: "Mitgliedsbeitrag 2026/27 Lea Mbarga",
          paypalUrl: "https://paypal.me/kgkev/25.00EUR",
          bankTransfer: { amount: "25.00", reference: "Mitgliedsbeitrag 2026/27 Lea Mbarga" },
        },
      ],
      history: [],
    });
  });

  it("shows an earlier year still due, with its own reference", async () => {
    const { store } = memoryStore({ ...lea, joinedFiscalYear: 2025 });
    expect(await getFeeOverview("m1", 2026, { store, settings, rules })).toMatchObject({
      years: [
        { fiscalYear: 2025, status: "due", reference: "Mitgliedsbeitrag 2025/26 Lea Mbarga" },
        { fiscalYear: 2026, status: "due", reference: "Mitgliedsbeitrag 2026/27 Lea Mbarga" },
      ],
    });
  });

  it("offers no way to pay once a payment is declared, and shows the history", async () => {
    const declared: PaymentRecord = { fiscalYear: 2026, method: "paypal", state: "declared", amount: 2500, paidOn: "2026-12-01", reference: "x" };
    const { store } = memoryStore(lea, [declared]);
    const overview = await getFeeOverview("m1", 2026, { store, settings, rules });
    expect(overview).toMatchObject({
      years: [{ status: "declared", paypalUrl: null, bankTransfer: null }],
      history: [declared],
    });
  });

  it("offers no way to pay before the admission", async () => {
    const { store } = memoryStore({ ...lea, admission: "pending" });
    expect(await getFeeOverview("m1", 2026, { store, settings, rules })).toMatchObject({
      years: [{ status: "not_admitted", paypalUrl: null, bankTransfer: null }],
    });
  });

  it("returns null for an unknown member", async () => {
    const { store } = memoryStore(null);
    expect(await getFeeOverview("m1", 2026, { store, settings, rules })).toBeNull();
  });
});

describe("declarePayment", () => {
  const input = {
    memberId: "m1",
    fiscalYear: 2026,
    currentFiscalYear: 2026,
    method: "bank_transfer" as const,
    paidOn: "2026-12-17",
    today: "2026-12-18",
  };

  it("saves a declaration with the amount and reference of the settings, and tells the treasurer", async () => {
    const { store, saved } = memoryStore({ ...lea, feeCategory: "worker" });
    const notifyTreasurer = vi.fn<FeeDeps["notifyTreasurer"]>().mockResolvedValue();

    expect(await declarePayment(input, deps(store, notifyTreasurer))).toEqual({ ok: true });
    expect(saved).toEqual([
      {
        memberId: "m1",
        fiscalYear: 2026,
        method: "bank_transfer",
        amount: 3000,
        paidOn: "2026-12-17",
        reference: "Mitgliedsbeitrag 2026/27 Lea Mbarga",
      },
    ]);
    expect(notifyTreasurer).toHaveBeenCalledWith(expect.objectContaining({ memberName: "Lea Mbarga", amount: 3000 }));
  });

  it("refuses a second declaration and saves nothing", async () => {
    const { store, saved } = memoryStore(lea, [
      { fiscalYear: 2026, method: "paypal", state: "declared", amount: 2500, paidOn: "2026-12-01", reference: null },
    ]);
    expect(await declarePayment(input, deps(store))).toEqual({ ok: false, error: "already_declared" });
    expect(saved).toEqual([]);
  });

  it("saves a late payment for the earlier year, not for the current one", async () => {
    const { store, saved } = memoryStore({ ...lea, joinedFiscalYear: 2025 });
    expect(await declarePayment({ ...input, fiscalYear: 2025 }, deps(store))).toEqual({ ok: true });
    expect(saved).toMatchObject([{ fiscalYear: 2025, reference: "Mitgliedsbeitrag 2025/26 Lea Mbarga" }]);
  });

  it("saves nothing for a year made up in the browser", async () => {
    const { store, saved } = memoryStore(lea);
    expect(await declarePayment({ ...input, fiscalYear: 2099 }, deps(store))).toEqual({ ok: false, error: "year_not_open" });
    expect(await declarePayment({ ...input, fiscalYear: 1999 }, deps(store))).toEqual({ ok: false, error: "not_member" });
    expect(saved).toEqual([]);
  });

  it("refuses an unknown member", async () => {
    const { store } = memoryStore(null);
    expect(await declarePayment(input, deps(store))).toEqual({ ok: false, error: "unknown_member" });
  });

  it("keeps the declaration when the notice to the treasurer fails", async () => {
    const { store, saved } = memoryStore(lea);
    const notifyTreasurer = vi.fn<FeeDeps["notifyTreasurer"]>().mockRejectedValue(new Error("mail down"));
    expect(await declarePayment(input, deps(store, notifyTreasurer))).toEqual({ ok: true });
    expect(saved).toHaveLength(1);
  });
});
