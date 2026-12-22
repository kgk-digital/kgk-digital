import type { AdmissionStatus, MemberStatus, Rules } from "./types";

export type MemberStatusInput = {
  admission: AdmissionStatus;
  isHonorary: boolean;
  // First fiscal year of the current membership.
  joinedFiscalYear: number;
  // Fiscal years for which the fee payment is confirmed.
  paidFiscalYears: ReadonlySet<number>;
};

// Status of a member for a given fiscal year (statute § 4 (1) and § 9).
// Returns null when the person was not a member yet in that fiscal year.
export function memberStatus(
  member: MemberStatusInput,
  fiscalYear: number,
  rules: Pick<Rules, "dormantYearsToExclusion">,
  // Later years are not over yet: an unpaid one makes dormant, never excluded.
  lastCountedYear = fiscalYear,
): MemberStatus | null {
  if (fiscalYear < member.joinedFiscalYear) return null;
  if (member.admission === "pending") return "pending";
  if (member.admission === "rejected") return "rejected";
  if (member.isHonorary) return "honorary";

  // Exclusion is final: once a member has been dormant for the given number of
  // consecutive fiscal years, a later payment does not bring them back. Coming
  // back requires a new written application, which starts a new membership.
  let unpaidInARow = 0;
  for (let year = member.joinedFiscalYear; year <= Math.min(fiscalYear, lastCountedYear); year++) {
    if (member.paidFiscalYears.has(year)) {
      unpaidInARow = 0;
    } else {
      unpaidInARow++;
      if (unpaidInARow >= rules.dormantYearsToExclusion) return "excluded";
    }
  }

  return member.paidFiscalYears.has(fiscalYear) ? "active" : "dormant";
}
