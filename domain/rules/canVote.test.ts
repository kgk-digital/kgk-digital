import { describe, expect, it } from "vitest";
import { canVote } from "./canVote";

const half = { minAttendanceRatio: { numerator: 1, denominator: 2 } };

describe("canVote", () => {
  it("allows an active member who attended exactly half of the assemblies", () => {
    expect(canVote({ status: "active", assembliesHeld: 2, assembliesAttended: 1 }, half)).toEqual({ allowed: true });
  });

  it("refuses an active member below the required attendance", () => {
    expect(canVote({ status: "active", assembliesHeld: 3, assembliesAttended: 1 }, half)).toEqual({
      allowed: false,
      reason: "low_attendance",
    });
  });

  it("does not check attendance when no assembly was held yet", () => {
    expect(canVote({ status: "active", assembliesHeld: 0, assembliesAttended: 0 }, half)).toEqual({ allowed: true });
  });

  it("refuses a dormant member, even with full attendance", () => {
    expect(canVote({ status: "dormant", assembliesHeld: 2, assembliesAttended: 2 }, half)).toEqual({
      allowed: false,
      reason: "not_active",
    });
  });

  it("refuses an honorary member with a specific reason", () => {
    expect(canVote({ status: "honorary", assembliesHeld: 2, assembliesAttended: 2 }, half)).toEqual({
      allowed: false,
      reason: "honorary",
    });
  });

  it("refuses a person who is not a member yet", () => {
    expect(canVote({ status: null, assembliesHeld: 0, assembliesAttended: 0 }, half)).toEqual({
      allowed: false,
      reason: "not_active",
    });
  });

  it("compares fractions exactly: 2 of 3 meets a 2/3 rule", () => {
    const twoThirds = { minAttendanceRatio: { numerator: 2, denominator: 3 } };
    expect(canVote({ status: "active", assembliesHeld: 3, assembliesAttended: 2 }, twoThirds)).toEqual({ allowed: true });
  });
});
