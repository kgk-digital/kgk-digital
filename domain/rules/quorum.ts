import type { Fraction, Rules } from "./types";

export type AssemblyKind = "ordinary" | "election";

// Smallest whole number >= count * fraction, with integers only:
// ceil(a / b) = floor((a + b - 1) / b).
function ceilFraction(count: number, fraction: Fraction): number {
  const a = count * fraction.numerator;
  const b = fraction.denominator;
  return Math.floor((a + b - 1) / b);
}

// Minimum number of members who must be present for the assembly to decide
// (statute § 6.1 g): 1/3 for an ordinary decision, 2/3 for an election or a
// statute change. The caller decides which members are counted.
export function quorum(
  memberCount: number,
  kind: AssemblyKind,
  rules: Pick<Rules, "quorumOrdinary" | "quorumElection">,
): number {
  const fraction = kind === "election" ? rules.quorumElection : rules.quorumOrdinary;
  return ceilFraction(memberCount, fraction);
}
