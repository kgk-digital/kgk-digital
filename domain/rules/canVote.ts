import type { Fraction, MemberStatus, Rules } from "./types";

export type CanVoteInput = {
  status: MemberStatus | null;
  // Assemblies of the fiscal year already held, and how many the member attended.
  assembliesHeld: number;
  assembliesAttended: number;
};

// The reason is a code, not a sentence: the page translates it (de, fr, en).
export type CanVoteResult =
  | { allowed: true }
  | { allowed: false; reason: "not_active" | "honorary" | "low_attendance" };

// part / total >= fraction, computed with integers only (no rounding errors).
function meetsRatio(part: number, total: number, fraction: Fraction): boolean {
  return part * fraction.denominator >= total * fraction.numerator;
}

// Voting right for a fiscal year (statute § 9 and § 6.1 f): the fee is paid
// (status "active") and the member attended at least the required share of the
// assemblies already held. With no assembly held yet, attendance is not checked.
export function canVote(
  input: CanVoteInput,
  rules: Pick<Rules, "minAttendanceRatio">,
): CanVoteResult {
  if (input.status === "honorary") return { allowed: false, reason: "honorary" };
  if (input.status !== "active") return { allowed: false, reason: "not_active" };

  if (
    input.assembliesHeld > 0 &&
    !meetsRatio(input.assembliesAttended, input.assembliesHeld, rules.minAttendanceRatio)
  ) {
    return { allowed: false, reason: "low_attendance" };
  }

  return { allowed: true };
}
