import { describe, expect, it, vi } from "vitest";
import { resetSecondFactor, type SecondFactors } from "./secondFactor";

const factors = () => ({
  startReset: vi.fn<SecondFactors["startReset"]>().mockResolvedValue("account"),
  factorIds: vi.fn<SecondFactors["factorIds"]>().mockResolvedValue(["app", "unfinished"]),
  deleteFactor: vi.fn<SecondFactors["deleteFactor"]>().mockResolvedValue(),
});

describe("resetSecondFactor", () => {
  it("deletes every factor of the account the database returned", async () => {
    const deps = factors();
    expect(await resetSecondFactor("member", deps)).toBe("reset");
    expect(deps.startReset).toHaveBeenCalledWith("member");
    expect(deps.deleteFactor.mock.calls).toEqual([
      ["account", "app"],
      ["account", "unfinished"],
    ]);
  });

  it("touches nothing when the database refuses", async () => {
    const deps = factors();
    deps.startReset.mockRejectedValue(new Error("42501"));
    await expect(resetSecondFactor("member", deps)).rejects.toThrow("42501");
    expect(deps.factorIds).not.toHaveBeenCalled();
    expect(deps.deleteFactor).not.toHaveBeenCalled();
  });

  it("says when there is nothing to reset", async () => {
    const noAccount = factors();
    noAccount.startReset.mockResolvedValue(null);
    expect(await resetSecondFactor("member", noAccount)).toBe("none");
    const noFactor = factors();
    noFactor.factorIds.mockResolvedValue([]);
    expect(await resetSecondFactor("member", noFactor)).toBe("none");
  });
});
