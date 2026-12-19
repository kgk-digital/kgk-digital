import { describe, expect, it } from "vitest";
import { countByStatus, filterRegister, memberStatuses, parseStatusFilter, type RegisterEntry } from "./register";

const entry = (firstName: string, lastName: string, status: RegisterEntry["status"]): RegisterEntry => ({
  id: firstName, firstName, lastName, email: `${firstName.toLowerCase()}@example.de`, status,
  feeCategory: "student", joinedFiscalYear: 2025,
});
const entries = [
  entry("Lea", "Mbarga", "active"), entry("Ben", "Müller", "dormant"),
  entry("Zoe", "Ngono", "active"), entry("Max", "Later", null),
];
const names = (list: RegisterEntry[]) => list.map((item) => item.firstName);

describe("register of members", () => {
  it("shows everyone without a filter", () => {
    expect(filterRegister(entries, { status: "all" })).toHaveLength(4);
    expect(filterRegister(entries, { status: "all", search: "  " })).toHaveLength(4);
  });

  it("filters by status and search together", () => {
    expect(names(filterRegister(entries, { status: "active" }))).toEqual(["Lea", "Zoe"]);
    expect(names(filterRegister(entries, { status: "active", search: "ngo" }))).toEqual(["Zoe"]);
    expect(filterRegister(entries, { status: "dormant", search: "Lea" })).toEqual([]);
  });

  it("finds a name in any order, without accents, and an e-mail", () => {
    expect(names(filterRegister(entries, { status: "all", search: "mbarga  LEA" }))).toEqual(["Lea"]);
    expect(names(filterRegister(entries, { status: "all", search: "muller" }))).toEqual(["Ben"]);
    expect(names(filterRegister(entries, { status: "all", search: "zoe@" }))).toEqual(["Zoe"]);
  });

  it("counts each status, and everyone in all", () => {
    expect(countByStatus(entries)).toEqual({
      all: 4, active: 2, dormant: 1, excluded: 0, honorary: 0, pending: 0, rejected: 0,
    });
  });

  it("ignores an unknown status in the URL", () => {
    expect(memberStatuses.map(parseStatusFilter)).toEqual([...memberStatuses]);
    expect(parseStatusFilter("toString")).toBe("all");
    expect(parseStatusFilter(null)).toBe("all");
  });
});
