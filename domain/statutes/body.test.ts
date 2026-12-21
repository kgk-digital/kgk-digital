import { describe, expect, it } from "vitest";
import { formatStatuteBody, parseStatuteBody } from "./body";

describe("parseStatuteBody", () => {
  it("reads sub-headings, list items and paragraphs", () => {
    const body = "### 1.1 Name\n\nDer Verein führt den Namen „KGK“.\n\n#### a) Ordentliche\n\n- erstens\n\n- zweitens";
    expect(parseStatuteBody(body)).toEqual([
      { type: "h3", text: "1.1 Name" },
      { type: "p", text: "Der Verein führt den Namen „KGK“." },
      { type: "h4", text: "a) Ordentliche" },
      { type: "li", text: "erstens" },
      { type: "li", text: "zweitens" },
    ]);
  });

  it("accepts Windows line ends and extra empty lines", () => {
    expect(parseStatuteBody("\r\n\r\nEins\r\n\r\n\r\n- Zwei\r\n")).toEqual([
      { type: "p", text: "Eins" },
      { type: "li", text: "Zwei" },
    ]);
  });

  it("gives back what formatStatuteBody wrote", () => {
    const blocks = [
      { type: "h3", text: "3.1 Aufnahme" },
      { type: "p", text: "Mitglied kann werden, wer \"mindestens\" 17 Jahre alt ist." },
      { type: "li", text: "a. erstens" },
    ] as const;
    expect(parseStatuteBody(formatStatuteBody([...blocks]))).toEqual(blocks);
  });
});
