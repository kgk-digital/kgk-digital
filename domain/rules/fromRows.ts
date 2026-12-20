import type { AssemblyRules, Fraction, Rules } from "./types";

// One row of the table rules (card #61): a fraction or a value.
export type RuleRow = {
  key: string;
  numerator: number | null;
  denominator: number | null;
  value: unknown;
  effective_from: string; // YYYY-MM-DD
};

// The rules in force on a day. A rule that is missing or has the wrong form is
// an error: guessing a statute rule would give wrong votes.
export function rulesFromRows(rows: RuleRow[], day: string): Rules & AssemblyRules {
  const current = new Map<string, RuleRow>();
  for (const row of rows) {
    if (row.effective_from > day) continue;
    const known = current.get(row.key);
    if (!known || known.effective_from < row.effective_from) current.set(row.key, row);
  }

  const number = (key: string): number => {
    const value = current.get(key)?.value;
    if (typeof value !== "number") throw new Error(`rule ${key} is missing`);
    return value;
  };
  const fraction = (key: string): Fraction => {
    const row = current.get(key);
    if (!row?.numerator || !row.denominator) throw new Error(`rule ${key} is missing`);
    return { numerator: row.numerator, denominator: row.denominator };
  };

  return {
    fiscalYearStartMonth: number("fiscal_year_start_month"),
    dormantYearsToExclusion: number("membership.dormant_years_to_exclusion"),
    minAttendanceRatio: fraction("vote.min_attendance_ratio"),
    quorumOrdinary: fraction("assembly.quorum_ordinary"),
    quorumElection: fraction("assembly.quorum_election"),
    noticeDays: number("assembly.notice_days"),
    maxProxies: number("assembly.max_proxies"),
    retryWithinDays: number("assembly.retry_within_days"),
  };
}
