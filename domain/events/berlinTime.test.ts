import { describe, expect, it } from "vitest";
import { fromBerlinLocal, toBerlinLocal } from "./berlinTime";

describe("time in Kaiserslautern", () => {
  it.each([
    ["2027-02-13T15:00", "2027-02-13T14:00:00.000Z"], // winter
    ["2027-07-01T15:00", "2027-07-01T13:00:00.000Z"], // summer
    ["2027-01-01T00:30", "2026-12-31T23:30:00.000Z"], // other day in UTC
    ["2027-03-28T01:59", "2027-03-28T00:59:00.000Z"], // just before summer time
    ["2027-03-28T03:00", "2027-03-28T01:00:00.000Z"], // just after
    ["2027-10-31T02:30", "2027-10-31T00:30:00.000Z"], // comes twice: the first
  ])("%s is %s", (local, instant) => {
    expect(fromBerlinLocal(local)?.toISOString()).toBe(instant);
    expect(toBerlinLocal(new Date(instant))).toBe(local);
  });

  it.each(["", "2027-02-13", "2027-02-30T10:00", "2027-03-28T02:30", "2027-02-13T25:00", "soon"])("refuses %j", (value) => {
    expect(fromBerlinLocal(value)).toBeNull();
  });
});
