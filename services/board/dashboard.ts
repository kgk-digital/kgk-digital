import type { Cents } from "../../domain/fees/money";
import { noticeDeadline, quorum, type MemberStatus, type Rules } from "../../domain/rules";
import type { FeeCategory } from "../fees/feeService";

// Dashboard of the board (card #84, PRD B1): key figures and what needs
// attention. Only counts and sums, no names.

export type DashboardMember = {
  id: string;
  status: MemberStatus | null; // null: the membership starts in a later year
  canVote: boolean;
  feeCategory: FeeCategory;
  paidAmount: Cents | null; // fee of this fiscal year, null = not paid
};

export type UpcomingAssembly = {
  id: string;
  date: string; // YYYY-MM-DD, Kaiserslautern
  invitationSent: boolean;
};

export type DashboardInput = {
  members: DashboardMember[];
  fees: Record<FeeCategory, Cents>;
  openPayments: number | null; // null: this role does not see the payments
  nextAssembly: UpcomingAssembly | null;
  today: string;
  rules: Pick<Rules, "quorumOrdinary" | "quorumElection" | "noticeDays">;
};

export type DashboardAlert =
  | { kind: "payments"; count: number }
  | { kind: "applications"; count: number }
  // The invitation is not sent: last day to send it, and whether it is over.
  | { kind: "invitation"; deadline: string; late: boolean };

export type Dashboard = {
  members: number;
  active: number;
  dormant: number;
  voters: number;
  quorumOrdinary: number;
  quorumElection: number;
  // As in the statutes, e.g. "1/3", to explain the two numbers.
  fractions: { ordinary: string; election: string };
  feesCollected: Cents;
  feesExpected: Cents;
  alerts: DashboardAlert[];
};

// Start to warn about a missing invitation this many days before its last day.
const WARN_DAYS = 14;

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function buildDashboard({ members, fees, openPayments, nextAssembly, today, rules }: DashboardInput): Dashboard {
  const count = (status: MemberStatus) => members.filter((member) => member.status === status).length;
  const active = count("active");
  const dormant = count("dormant");
  // Excluded persons are no members any more: they do not count for the quorum
  // (client decision). Honorary members do.
  const current = active + dormant + count("honorary");

  // Honorary members pay nothing, excluded members owe nothing new.
  const payers = members.filter((member) => member.status === "active" || member.status === "dormant");
  const feesCollected = members.reduce((sum, member) => sum + (member.paidAmount ?? 0), 0);
  const feesExpected =
    feesCollected +
    payers.filter((member) => member.paidAmount === null).reduce((sum, member) => sum + fees[member.feeCategory], 0);

  const alerts: DashboardAlert[] = [];
  if (openPayments) alerts.push({ kind: "payments", count: openPayments });
  const applications = count("pending");
  if (applications > 0) alerts.push({ kind: "applications", count: applications });
  if (nextAssembly && !nextAssembly.invitationSent) {
    const deadline = noticeDeadline(nextAssembly.date, rules);
    const daysLeft = daysBetween(today, deadline);
    if (daysLeft <= WARN_DAYS) alerts.push({ kind: "invitation", deadline, late: daysLeft < 0 });
  }

  return {
    members: current,
    active,
    dormant,
    voters: members.filter((member) => member.canVote).length,
    quorumOrdinary: quorum(current, "ordinary", rules),
    quorumElection: quorum(current, "election", rules),
    fractions: {
      ordinary: `${rules.quorumOrdinary.numerator}/${rules.quorumOrdinary.denominator}`,
      election: `${rules.quorumElection.numerator}/${rules.quorumElection.denominator}`,
    },
    feesCollected,
    feesExpected,
    alerts,
  };
}
