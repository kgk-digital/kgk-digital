import { describe, expect, it } from "vitest";
import { getBoardFees, type BoardFeeMember, type OpenDeclaration } from "./boardFees";
import type { FeeSettings } from "./feeService";

const settings: FeeSettings = {
  fees: { student: 2500, worker: 3000 },
  paypalMeUrl: null,
  bank: null,
  referenceTemplate: "Mitgliedsbeitrag {year} {name}",
};

function member(id: string, overrides: Partial<BoardFeeMember> = {}): BoardFeeMember {
  return {
    id,
    firstName: id,
    lastName: "Test",
    email: `${id}@example.de`,
    admission: "admitted",
    isHonorary: false,
    joinedFiscalYear: 2025,
    feeCategory: "worker",
    paidFiscalYears: [],
    ...overrides,
  };
}

function declaration(memberId: string, overrides: Partial<OpenDeclaration> = {}): OpenDeclaration {
  return { id: `p-${memberId}`, memberId, fiscalYear: 2026, method: "paypal", amount: 3000, paidOn: "2026-12-01", reference: null, ...overrides };
}

function fees(members: BoardFeeMember[], declarations: OpenDeclaration[] = []) {
  return getBoardFees(2026, {
    settings,
    rules: { dormantYearsToExclusion: 2, lastCountedYear: 2025 },
    store: { getMembers: async () => members, getOpenDeclarations: async () => declarations },
  });
}

describe("unpaid members", () => {
  it("lists who owes the fee, with amount and reference", async () => {
    const { unpaid } = await fees([member("Lea", { feeCategory: "student", paidFiscalYears: [2025] })]);
    expect(unpaid).toEqual([
      {
        memberId: "Lea",
        firstName: "Lea",
        name: "Lea Test",
        email: "Lea@example.de",
        amount: 2500,
        reference: "Mitgliedsbeitrag 2026/27 Lea Test",
        unpaidYears: 1,
      },
    ]);
  });

  it("leaves out everyone who owes nothing", async () => {
    const { unpaid } = await fees([
      member("Paid", { paidFiscalYears: [2026] }),
      member("Honorary", { isHonorary: true }),
      member("Applicant", { admission: "pending" }),
      member("Rejected", { admission: "rejected" }),
      member("Later", { joinedFiscalYear: 2027 }),
    ]);
    expect(unpaid).toEqual([]);
  });

  it("does not remind someone whose declaration is waiting", async () => {
    const { unpaid, open } = await fees([member("Anna")], [declaration("Anna")]);
    expect(unpaid).toEqual([]);
    expect(open).toHaveLength(1);
  });

  it("still reminds someone who only declared an earlier year", async () => {
    const { unpaid } = await fees([member("Anna")], [declaration("Anna", { fiscalYear: 2025 })]);
    expect(unpaid).toHaveLength(1);
  });

  it("counts the unpaid years in a row and puts the longest first", async () => {
    const { unpaid } = await fees([
      member("Anna", { joinedFiscalYear: 2023, paidFiscalYears: [2023, 2025] }),
      member("Ben", { joinedFiscalYear: 2024, paidFiscalYears: [2024] }),
    ]);
    expect(unpaid.map((m) => [m.firstName, m.unpaidYears])).toEqual([["Ben", 2], ["Anna", 1]]);
  });

  it("does not remind an excluded member (statute § 4 (1))", async () => {
    const { unpaid } = await fees([member("Tom", { joinedFiscalYear: 2023, paidFiscalYears: [2023] })]);
    expect(unpaid).toEqual([]);
  });
});

describe("open declarations", () => {
  it("gives the name, and the expected fee only when the amount differs", async () => {
    const { open } = await fees(
      [member("Anna"), member("Ben")],
      [declaration("Anna"), declaration("Ben", { amount: 500 })],
    );
    expect(open[0]).toMatchObject({ memberName: "Anna Test", expectedAmount: null });
    expect(open[1]).toMatchObject({ memberName: "Ben Test", amount: 500, expectedAmount: 3000 });
  });
});
