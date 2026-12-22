import type { StatusFilter } from "./register";

// CSV export of the register (cards #86 and #114).

// Dated, so old files are easy to spot and delete: kgk-mitglieder-2026-12-21-active.csv
export function exportFileName(today: string, status: StatusFilter): string {
  return `kgk-mitglieder-${today}${status === "all" ? "" : `-${status}`}.csv`;
}
