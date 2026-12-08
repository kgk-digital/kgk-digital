import type { Rules } from "./types";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Latest date on which the invitation must be sent: the assembly date minus
// the notice period (statute § 6.1 e). Dates are ISO strings (YYYY-MM-DD).
// The computation runs in UTC on purpose: the local time zone and daylight
// saving time can never shift the result by one day.
export function noticeDeadline(
  assemblyDate: string,
  rules: Pick<Rules, "noticeDays">,
): string {
  if (!ISO_DATE.test(assemblyDate)) {
    throw new Error(`Invalid ISO date: ${assemblyDate}`);
  }
  const assemblyTime = Date.parse(`${assemblyDate}T00:00:00Z`);
  const deadline = new Date(assemblyTime - rules.noticeDays * MS_PER_DAY);
  return deadline.toISOString().slice(0, 10);
}
