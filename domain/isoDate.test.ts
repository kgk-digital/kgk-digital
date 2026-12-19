import { describe, expect, it } from "vitest";
import { isIsoDate } from "./isoDate";

describe("isIsoDate", () => {
  it.each(["2026-12-16", "2024-02-29", "1900-01-01"])("accepts %s", (value) => {
    expect(isIsoDate(value)).toBe(true);
  });

  it.each(["", "16.12.2026", "2000-02-31", "2025-02-29", "2026-13-01", "2026-00-10"])("refuses %j", (value) => {
    expect(isIsoDate(value)).toBe(false);
  });
});
