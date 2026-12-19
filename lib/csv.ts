// CSV that a German or French Excel opens correctly with a double click:
// semicolons, CRLF, and a byte order mark so that ä, é and ç are right.
const BYTE_ORDER_MARK = "\uFEFF";

function cell(value: string | number | null): string {
  let text = String(value ?? "");
  // A cell that starts with one of these is run as a formula by Excel. Names
  // come from a public form, so such a text gets an apostrophe in front and
  // stays text. Phone numbers (+49 ...) get one too.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[";\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(rows: (string | number | null)[][]): string {
  return BYTE_ORDER_MARK + rows.map((row) => `${row.map(cell).join(";")}\r\n`).join("");
}
