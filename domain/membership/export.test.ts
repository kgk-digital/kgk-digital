import { describe, expect, it } from "vitest";
import { exportFileName } from "./export";

describe("exportFileName", () => {
  it("carries the day of the export, and the status when filtered", () => {
    expect(exportFileName("2026-12-21", "all")).toBe("kgk-mitglieder-2026-12-21.csv");
    expect(exportFileName("2026-12-21", "dormant")).toBe("kgk-mitglieder-2026-12-21-dormant.csv");
  });
});
