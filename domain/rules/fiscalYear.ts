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
