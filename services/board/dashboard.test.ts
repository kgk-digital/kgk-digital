import { describe, expect, it } from "vitest";
import { buildDashboard, type DashboardInput, type DashboardMember } from "./dashboard";

const member = (id: string, data: Partial<DashboardMember>): DashboardMember => ({
  id, status: "active", canVote: false, feeCategory: "worker", paidAmount: null, ...data,
});

const input: DashboardInput = {
  members: [
    member("1", { canVote: true, paidAmount: 3000 }),
    member("2", { canVote: false, paidAmount: 2500, feeCategory: "student" }),
    member("3", { status: "dormant" }),
    member("4", { status: "dormant", feeCategory: "student" }),
    member("5", { status: "honorary" }),
    member("6", { status: "excluded" }),
    member("7", { status: "pending" }),
    member("8", { status: "rejected" }),
    member("9", { status: null }),
  ],
  fees: { student: 2500, worker: 3000 },
  openPayments: null,
  nextAssembly: null,
  today: "2026-12-18",
  rules: {
    quorumOrdinary: { numerator: 1, denominator: 3 },
    quorumElection: { numerator: 2, denominator: 3 },
    noticeDays: 7,
  },
};

describe("buildDashboard", () => {
  it("counts members without excluded, rejected and open applications", () => {
    expect(buildDashboard(input)).toMatchObject({
      members: 5, active: 2, dormant: 2, voters: 1, quorumOrdinary: 2, quorumElection: 4,
    });
  });

  it("expects the paid amounts plus the fee of those who have not paid", () => {
    expect(buildDashboard(input)).toMatchObject({ feesCollected: 5500, feesExpected: 11000 });
  });

  it("warns about payments and applications, only when there are some", () => {
    expect(buildDashboard(input).alerts).toEqual([{ kind: "applications", count: 1 }]);
    expect(buildDashboard({ ...input, members: [], openPayments: 2 }).alerts).toEqual([{ kind: "payments", count: 2 }]);
    expect(buildDashboard({ ...input, members: [], openPayments: 0 }).alerts).toEqual([]);
  });

  it.each([
    ["2027-01-09", false, []], // last day 2 January: 15 days left
    ["2027-01-08", false, [{ kind: "invitation", deadline: "2027-01-01", late: false }]],
    ["2026-12-25", false, [{ kind: "invitation", deadline: "2026-12-18", late: false }]],
    ["2026-12-24", false, [{ kind: "invitation", deadline: "2026-12-17", late: true }]],
    ["2026-12-24", true, []],
  ])("assembly on %s, invitation sent: %s", (date, invitationSent, alerts) => {
    const nextAssembly = { id: "a", date, invitationSent };
    expect(buildDashboard({ ...input, members: [], nextAssembly }).alerts).toEqual(alerts);
  });
});
