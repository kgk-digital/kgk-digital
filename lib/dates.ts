// Today's date in Kaiserslautern as an ISO string (YYYY-MM-DD).
// The server runs in UTC: between midnight and 1 or 2 a.m. German time it
// would otherwise still be "yesterday" (wrong age on a birthday).
export function todayInBerlin(now: Date = new Date()): string {
  // The en-CA format happens to be YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
