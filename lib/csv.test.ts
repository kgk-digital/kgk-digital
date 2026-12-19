import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";

// Without the byte order mark.
const csv = (rows: Parameters<typeof toCsv>[0]) => toCsv(rows).slice(1);

describe("toCsv", () => {
  it("starts with a byte order mark and uses semicolons and CRLF", () => {
    expect(toCsv([["Name", "Jahr"], ["Léa", 2025]])).toBe("\uFEFFName;Jahr\r\nLéa;2025\r\n");
  });

  it("quotes separators, quotes and line breaks", () => {
    expect(csv([["a;b", 'say "hi"', "x\ny", null]])).toBe('"a;b";"say ""hi""";"x\ny";\r\n');
  });

  it("never lets a text run as a formula", () => {
    expect(csv([["=1+1", "@SUM(A1)", "-2", "+49 631 1", '=A1;"x"']])).toBe(
      `'=1+1;'@SUM(A1);'-2;'+49 631 1;"'=A1;""x"""\r\n`,
    );
  });
});
