// Reference written on the bank transfer (specs § 8, setting
// payment.reference_template, e.g. "Mitgliedsbeitrag {year} {name}").
// The treasurer matches the bank statement with it, so it must survive the
// bank: SEPA only allows a few characters and 140 of them.

const SEPA_MAX_LENGTH = 140;

// Letters a bank turns into something else, or refuses.
const TRANSLITERATION: Record<string, string> = {
  ä: "ae", ö: "oe", ü: "ue", Ä: "Ae", Ö: "Oe", Ü: "Ue", ß: "ss",
};

// Characters of the SEPA basic set: a-z A-Z 0-9 / - ? : ( ) . , ' + and space.
function toSepa(text: string): string {
  return text
    .replace(/[äöüÄÖÜß]/g, (c) => TRANSLITERATION[c])
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // é → e, ç → c
    .replace(/[^a-zA-Z0-9/\-?:().,'+ ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// 2026 → "2026/27": the fiscal year runs from October to September.
export function fiscalYearLabel(fiscalYear: number): string {
  return `${fiscalYear}/${String((fiscalYear + 1) % 100).padStart(2, "0")}`;
}

export function paymentReference(
  template: string,
  { fiscalYear, firstName, lastName }: { fiscalYear: number; firstName: string; lastName: string },
): string {
  const text = template
    .replaceAll("{year}", fiscalYearLabel(fiscalYear))
    .replaceAll("{name}", `${firstName} ${lastName}`);
  return toSepa(text).slice(0, SEPA_MAX_LENGTH).trim();
}
