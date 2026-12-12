import { describe, expect, it } from "vitest";
import {
  addMonths,
  berlinDate,
  formatMonth,
  monthGrid,
  parseMonth,
  placesLeft,
} from "./calendar";

const december = { year: 2026, month: 12 };

describe("berlinDate", () => {
  it("uses the day in Kaiserslautern, not in UTC", () => {
    // 23:30 UTC on 11 December = 0:30 on 12 December in winter (UTC+1).
    expect(berlinDate(new Date("2026-12-11T23:30:00Z"))).toBe("2026-12-12");
    // Summer time (UTC+2).
    expect(berlinDate(new Date("2027-05-21T22:30:00Z"))).toBe("2027-05-22");
  });
});

describe("parseMonth", () => {
  it("reads ?monat=YYYY-MM", () => {
    expect(parseMonth("2027-01", december)).toEqual({ year: 2027, month: 1 });
  });
  it("falls back on a missing or wrong value", () => {
    expect(parseMonth(undefined, december)).toEqual(december);
    expect(parseMonth("2027-13", december)).toEqual(december);
    expect(parseMonth("2027-1", december)).toEqual(december);
    expect(parseMonth(["2027-01", "2027-02"], december)).toEqual(december);
    expect(parseMonth("1850-01", december)).toEqual(december);
  });
});

describe("addMonths / formatMonth", () => {
  it("crosses the year in both directions", () => {
    expect(addMonths(december, 1)).toEqual({ year: 2027, month: 1 });
    expect(addMonths({ year: 2027, month: 1 }, -1)).toEqual(december);
    expect(formatMonth(addMonths(december, -11))).toBe("2026-01");
  });
});

describe("monthGrid", () => {
  it("starts on Monday and fills whole weeks", () => {
    const weeks = monthGrid(december);
    // 1 December 2026 is a Tuesday: the grid starts on Monday 30 November.
    expect(weeks[0][0]).toEqual({ date: "2026-11-30", inMonth: false });
    expect(weeks[0][1]).toEqual({ date: "2026-12-01", inMonth: true });
    expect(weeks).toHaveLength(5);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks.at(-1)!.at(-1)).toEqual({
      date: "2027-01-03",
      inMonth: false,
    });
  });

  it("has 4 weeks for a February that starts on Monday", () => {
    // February 2027 starts on a Monday and has 28 days.
    const weeks = monthGrid({ year: 2027, month: 2 });
    expect(weeks).toHaveLength(4);
    expect(weeks.flat().every((day) => day.inMonth)).toBe(true);
  });

  it("has 6 weeks when needed", () => {
    // May 2027 starts on a Saturday: 5 leading days + 31 days = 36 days.
    expect(monthGrid({ year: 2027, month: 5 })).toHaveLength(6);
  });
});

describe("placesLeft", () => {
  it("counts the places left, never below 0", () => {
    expect(placesLeft({ capacity: 30, registrations: 1 })).toBe(29);
    expect(placesLeft({ capacity: 10, registrations: 12 })).toBe(0);
    expect(placesLeft({ capacity: null, registrations: 4 })).toBeNull();
  });
});
