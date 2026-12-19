import { describe, expect, it } from "vitest";
import { rulesFromRows, type RuleRow } from "./fromRows";

const value = (key: string, v: number, effective_from = "2019-09-11"): RuleRow => ({
  key, value: v, numerator: null, denominator: null, effective_from,
});
const fraction = (key: string, numerator: number, denominator: number): RuleRow => ({
  key, value: null, numerator, denominator, effective_from: "2019-09-11",
});

const rows = [
  value("fiscal_year_start_month", 10),
  value("membership.dormant_years_to_exclusion", 2),
  fraction("vote.min_attendance_ratio", 1, 2),
  fraction("assembly.quorum_ordinary", 1, 3),
  fraction("assembly.quorum_election", 2, 3),
  value("assembly.notice_days", 7),
  value("assembly.notice_days", 14, "2027-01-01"),
  value("assembly.max_proxies", 2),
  value("assembly.retry_within_days", 14),
];

describe("rulesFromRows", () => {
  it("takes the value in force on the day, whatever the order of the rows", () => {
    expect(rulesFromRows(rows, "2026-12-31").noticeDays).toBe(7);
    expect(rulesFromRows(rows, "2027-01-01").noticeDays).toBe(14);
    expect(rulesFromRows([...rows].reverse(), "2027-06-01").noticeDays).toBe(14);
    expect(rulesFromRows(rows, "2026-12-31").quorumElection).toEqual({ numerator: 2, denominator: 3 });
  });

  it("refuses to guess a missing rule", () => {
    expect(() => rulesFromRows(rows.slice(1), "2026-12-31")).toThrow("fiscal_year_start_month");
  });
});
