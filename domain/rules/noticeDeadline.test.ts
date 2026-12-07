import { describe, expect, it } from "vitest";
import { noticeDeadline } from "./noticeDeadline";

const rules = { noticeDays: 7 };

describe("noticeDeadline", () => {
  it("is the assembly date minus the notice period", () => {
    expect(noticeDeadline("2027-03-15", rules)).toBe("2027-03-08");
  });

  it("is not shifted by the switch to summer time", () => {
    expect(noticeDeadline("2027-04-01", rules)).toBe("2027-03-25");
  });

  it("goes back across a month and a year", () => {
    expect(noticeDeadline("2027-01-03", rules)).toBe("2026-12-27");
  });

  it("rejects a date that is not in ISO format", () => {
    expect(() => noticeDeadline("15.03.2027", rules)).toThrow("Invalid ISO date");
  });
});
