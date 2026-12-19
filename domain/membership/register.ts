import { contains } from "../../lib/textSearch";
import type { MemberStatus } from "../rules";

// Register of members for the board (card #86, PRD B3). The status is computed
// by the database (view member_status, card #65) and never typed in by hand.

// In the order of the filter.
export const memberStatuses = ["active", "dormant", "excluded", "honorary", "pending", "rejected"] as const satisfies
  readonly MemberStatus[];

export type RegisterEntry = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  // Null: the membership only starts in a later fiscal year.
  status: MemberStatus | null;
  feeCategory: string;
  joinedFiscalYear: number;
};

export type StatusFilter = MemberStatus | "all";

// Anything unknown (URL typed by hand) shows every member.
export function parseStatusFilter(value: string | null | undefined): StatusFilter {
  return memberStatuses.find((status) => status === value) ?? "all";
}

// Filter by status and by name or e-mail. Accents and case do not matter, and
// both "Lea Mbarga" and "Mbarga Lea" are found.
export function filterRegister<T extends RegisterEntry>(entries: T[], filter: { status: StatusFilter; search?: string }): T[] {
  const words = (filter.search ?? "").trim().split(/\s+/);
  return entries.filter((entry) => {
    if (filter.status !== "all" && entry.status !== filter.status) return false;
    const text = `${entry.firstName} ${entry.lastName} ${entry.email}`;
    return words.every((word) => contains(text, word));
  });
}

export function countByStatus(entries: RegisterEntry[]): Record<StatusFilter, number> {
  const counts: Record<StatusFilter, number> = {
    all: entries.length, active: 0, dormant: 0, excluded: 0, honorary: 0, pending: 0, rejected: 0,
  };
  for (const { status } of entries) if (status) counts[status]++;
  return counts;
}
