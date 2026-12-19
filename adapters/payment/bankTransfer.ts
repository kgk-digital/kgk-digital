import { centsToDecimal, type Cents } from "../../domain/fees/money";

// Bank details of the association (setting payment.bank, specs § 8).
export type BankDetails = {
  holder: string;
  bank: string;
  iban: string;
  bic: string | null;
};

// What the page shows, each field copyable.
export type BankTransferInstructions = {
  holder: string;
  bank: string;
  iban: string; // grouped by 4 for reading: "DE89 3704 0044 0532 0130 00"
  ibanCompact: string; // without spaces, for copying
  bic: string | null;
  amount: string; // "30.00"
  reference: string;
};

// ISO 13616 check: move the first 4 characters to the end, letters to
// numbers (A = 10), and the result modulo 97 must be 1.
export function isValidIban(value: string): boolean {
  const iban = value.replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  const digits = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rest = 0;
  for (const digit of digits) rest = (rest * 10 + Number(digit)) % 97;
  return rest === 1;
}

// Returns null while the bank details are missing or the IBAN is wrong: the
// page then shows no transfer instead of a wrong account.
export function bankTransferInstructions(
  bank: BankDetails | null,
  amount: Cents,
  reference: string,
): BankTransferInstructions | null {
  if (!bank || !bank.holder.trim() || !isValidIban(bank.iban)) return null;
  const ibanCompact = bank.iban.replace(/\s+/g, "").toUpperCase();
  return {
    holder: bank.holder.trim(),
    bank: bank.bank.trim(),
    iban: ibanCompact.replace(/(.{4})/g, "$1 ").trim(),
    ibanCompact,
    bic: bank.bic?.trim().toUpperCase() || null,
    amount: centsToDecimal(amount),
    reference,
  };
}
