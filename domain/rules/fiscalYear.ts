import type { Rules } from "./types";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// A fiscal year is identified by the calendar year in which it starts.
// With a start in October: 2026-11-15 belongs to fiscal year 2026 (2026/27),
// and 2026-09-30 belongs to fiscal year 2025 (2025/26).
// The date is an ISO string (YYYY-MM-DD) to avoid time zone surprises.
export function fiscalYearOf(
  isoDate: string,
  rules: Pick<Rules, "fiscalYearStartMonth">,
): number {
  if (!ISO_DATE.test(isoDate)) {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7));
  return month >= rules.fiscalYearStartMonth ? year : year - 1;
}

// Last fiscal year that counts as unpaid when its fee is missing (card #118):
// the running one once the deadline of the board has passed, else the year
// before. Without a deadline, or with one of another fiscal year, the running
// year counts when it is over. Same as last_counted_fiscal_year() in SQL.
export function lastCountedFiscalYear(
  today: string,
  dueDate: string | null,
  rules: Pick<Rules, "fiscalYearStartMonth">,
): number {
  const current = fiscalYearOf(today, rules);
  const passed = dueDate !== null && dueDate < today && fiscalYearOf(dueDate, rules) === current;
  return passed ? current : current - 1;
}
