// Month calendar of the public activities page (card #71).
// Dates are ISO strings (YYYY-MM-DD) in the time zone of Kaiserslautern.

const BERLIN = "Europe/Berlin";

// Day (YYYY-MM-DD) of an instant in Kaiserslautern. The server runs in UTC:
// an activity at 0:30 German time must not land on the day before.
export function berlinDate(instant: Date): string {
  // The en-CA format happens to be YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: BERLIN,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

// A month as it appears in the URL: ?monat=2026-12.
export type YearMonth = { year: number; month: number }; // month: 1-12

const MONTH_PARAM = /^(\d{4})-(0[1-9]|1[0-2])$/;

// Reads ?monat=YYYY-MM. Anything else (missing, typo, year 0) gives `fallback`.
export function parseMonth(
  value: string | string[] | undefined,
  fallback: YearMonth,
): YearMonth {
  const match = typeof value === "string" ? MONTH_PARAM.exec(value) : null;
  if (!match) return fallback;
  const year = Number(match[1]);
  if (year < 2000 || year > 2100) return fallback;
  return { year, month: Number(match[2]) };
}

export function formatMonth({ year, month }: YearMonth): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function addMonths(
  { year, month }: YearMonth,
  delta: number,
): YearMonth {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function monthOf(isoDate: string): YearMonth {
  return {
    year: Number(isoDate.slice(0, 4)),
    month: Number(isoDate.slice(5, 7)),
  };
}

export type CalendarDay = {
  date: string; // YYYY-MM-DD
  inMonth: boolean; // false for the days of the previous/next month that fill the weeks
};

// The weeks shown for a month, Monday first (German custom), as full weeks:
// days of the previous and next month fill the first and last week.
// Computed in UTC on purpose: only calendar days are needed, no time of day.
export function monthGrid({ year, month }: YearMonth): CalendarDay[][] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const leading = (first.getUTCDay() + 6) % 7; // Monday = 0
  const total = Math.ceil((leading + daysInMonth) / 7) * 7;

  const weeks: CalendarDay[][] = [];
  for (let i = 0; i < total; i++) {
    const day = new Date(Date.UTC(year, month - 1, 1 - leading + i));
    if (i % 7 === 0) weeks.push([]);
    weeks[weeks.length - 1].push({
      date: day.toISOString().slice(0, 10),
      inMonth: day.getUTCMonth() === month - 1,
    });
  }
  return weeks;
}

// Places left for an activity, or null when there is no limit.
export function placesLeft(activity: {
  capacity: number | null;
  registrations: number;
}): number | null {
  if (activity.capacity === null) return null;
  return Math.max(0, activity.capacity - activity.registrations);
}
