import { describe, expect, it } from "vitest";
import { mandateEnd, mandateError, newMandate, splitMandates, type Mandate } from "./mandates";

const mandate = (id: string, startsOn: string, endsOn: string | null = null): Mandate => ({
  id,
  memberName: id,
  role: "Sport",
  startsOn,
  endsOn,
});
const ids = (mandates: Mandate[]) => mandates.map((m) => m.id);

describe("splitMandates", () => {
  it("keeps a mandate current until the end of its last day", () => {
    const all = [mandate("open", "2026-10-24"), mandate("today", "2025-01-01", "2026-12-20"), mandate("next", "2027-01-01")];
    expect(ids(splitMandates(all, "2026-12-20").current)).toEqual(["open", "today", "next"]);
    expect(ids(splitMandates(all, "2026-12-21").past)).toEqual(["today"]);
  });

  it("shows the latest past mandate first", () => {
    const all = [mandate("old", "2020-01-01", "2022-10-01"), mandate("recent", "2022-10-02", "2026-10-23")];
    expect(ids(splitMandates(all, "2026-12-20").past)).toEqual(["recent", "old"]);
  });
});

describe("form values", () => {
  const id = "7f3c1f0e-5b1a-4c1e-9d55-2f6a1b0c9d11";

  it("accepts ids with a real date only", () => {
    expect(newMandate.safeParse({ memberId: id, roleId: id, startsOn: "2026-10-24" }).success).toBe(true);
    expect(newMandate.safeParse({ memberId: "", roleId: id, startsOn: "2026-10-24" }).success).toBe(false);
    expect(mandateEnd.safeParse({ mandateId: id, endsOn: "2026-02-30" }).success).toBe(false);
    expect(mandateEnd.safeParse({ mandateId: id, endsOn: "" }).success).toBe(false);
  });
});

describe("mandateError", () => {
  it("explains the refusals of the database", () => {
    expect(mandateError({ code: "42501", message: "" })).toBe("forbidden");
    expect(mandateError({ code: "23505", message: "" })).toBe("duplicate");
    expect(mandateError({ code: "23514", message: "The association must keep a current chair" })).toBe("keepChair");
    expect(mandateError({ code: "23514", message: 'violates check constraint "board_roles_dates_check"' })).toBe("invalid");
    expect(mandateError({ code: "57014", message: "timeout" })).toBeNull();
  });
});
