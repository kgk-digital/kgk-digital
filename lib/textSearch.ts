// Text search of the statutes page (card #74). Case and accents are ignored:
// "satzungsanderung" and "SATZUNGSÄNDERUNG" both find "Satzungsänderung"
// (visitors on a French or English keyboard often cannot type ä, ö, ü).

// Folds one character: "Ä" -> "a", "é" -> "e". Every character stays exactly
// one character long, so a position in the folded text is the same position
// in the original text (needed to highlight the match in the original).
function foldChar(char: string): string {
  const folded = char.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return folded.length === 1 ? folded : char.toLowerCase().slice(0, 1) || char;
}

export function fold(text: string): string {
  return Array.from(text, foldChar).join("");
}

// The query as it is searched: trimmed, folded, and inner spaces reduced to one.
export function normalizeQuery(query: string): string {
  return fold(query.trim().replace(/\s+/g, " "));
}

export type TextPart = { text: string; match: boolean };

// Splits `text` into parts that match `query` and parts that do not, for
// highlighting with <mark>. An empty query gives the whole text, unmatched.
export function splitMatches(text: string, query: string): TextPart[] {
  const needle = normalizeQuery(query);
  if (!needle) return [{ text, match: false }];

  // Array.from: work on characters, not UTF-16 units (emoji, rare letters).
  const chars = Array.from(text);
  const haystack = chars.map(foldChar).join("");
  const parts: TextPart[] = [];
  let from = 0;
  let index = haystack.indexOf(needle);
  const needleLength = Array.from(needle).length;

  // Positions in `haystack` are in UTF-16 units: convert by counting characters.
  const charIndex = (unitIndex: number) => Array.from(haystack.slice(0, unitIndex)).length;

  while (index !== -1) {
    const start = charIndex(index);
    if (start > from) parts.push({ text: chars.slice(from, start).join(""), match: false });
    parts.push({ text: chars.slice(start, start + needleLength).join(""), match: true });
    from = start + needleLength;
    index = haystack.indexOf(needle, index + needle.length);
  }
  if (from < chars.length) parts.push({ text: chars.slice(from).join(""), match: false });
  return parts;
}

export function contains(text: string, query: string): boolean {
  const needle = normalizeQuery(query);
  return !needle || fold(text).includes(needle);
}
