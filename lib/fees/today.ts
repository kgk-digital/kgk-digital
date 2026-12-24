import { fiscalYearOf } from "../../domain/rules/fiscalYear";

// Today in the association's time zone, as YYYY-MM-DD (en-CA writes ISO dates).
export function todayInBerlin(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(now);
}

// TODO(#61): fiscal_year_start from the rules table (statute § 1.4: October).
export const FISCAL_YEAR_START_MONTH = 10;

export function currentFiscalYear(now = new Date()): number {
  return fiscalYearOf(todayInBerlin(now), { fiscalYearStartMonth: FISCAL_YEAR_START_MONTH });
}
