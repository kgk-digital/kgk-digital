import { describe, expect, it } from "vitest";
import { quorum } from "./quorum";

const rules = {
  quorumOrdinary: { numerator: 1, denominator: 3 },
  quorumElection: { numerator: 2, denominator: 3 },
};

describe("quorum", () => {
  it("rounds up when the share is not a whole number", () => {
    expect(quorum(31, "ordinary", rules)).toBe(11);
    expect(quorum(31, "election", rules)).toBe(21);
  });

  it("does not round up when the share is a whole number", () => {
    expect(quorum(30, "ordinary", rules)).toBe(10);
    expect(quorum(30, "election", rules)).toBe(20);
  });

  it("needs nobody when there are no members", () => {
    expect(quorum(0, "ordinary", rules)).toBe(0);
  });
});
