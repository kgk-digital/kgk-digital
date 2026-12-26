import { isValidIban, type BankDetails } from "../../adapters/payment/bankTransfer";
import { paypalMeLink } from "../../adapters/payment/paypalMe";

// Checks the settings form of the board (card #92, PRD B7) and turns it into
// values of the table settings. A wrong IBAN or PayPal address would send the
// money of the members somewhere else, so nothing doubtful is accepted.

export type SettingsGroup = "fees" | "paypal" | "bank" | "donations";

// The fields of each form, all as typed by the user.
export const groupFields = {
  fees: ["student", "worker", "dueDate", "referenceTemplate"],
  paypal: ["paypalMeUrl"],
  bank: ["holder", "bank", "iban", "bic"],
  // Card #132: what the public donation page shows. Checkboxes: "on" or empty.
  donations: ["showPaypal", "showBank"],
} as const satisfies Record<SettingsGroup, readonly string[]>;

export type SettingsError =
  | "amount"
  | "date"
  | "template"
  | "tooLong"
  | "paypal"
  | "iban"
  | "bic"
  | "bankIncomplete";

export type DonationsSwitch = { paypal: boolean; bank: boolean };
export type SettingsValue = { amount: number; currency: "EUR" } | string | null | BankDetails | DonationsSwitch;

export type ParsedSettings =
  | { ok: true; values: Record<string, SettingsValue> }
  | { ok: false; errors: Record<string, SettingsError> };

const MAX_LENGTH = 100;

// "25", "25,5" and "25.50" → euros. Null when it is not a fee.
function parseEuros(text: string): number | null {
  if (!/^\d{1,3}([.,]\d{1,2})?$/.test(text)) return null;
  const euros = Number(text.replace(",", "."));
  return euros > 0 ? euros : null;
}

function isRealDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

export function parseSettings(group: SettingsGroup, input: Record<string, string>): ParsedSettings {
  const field = (name: string) => (input[name] ?? "").trim();
  const errors: Record<string, SettingsError> = {};
  const values: Record<string, SettingsValue> = {};

  if (group === "fees") {
    for (const name of ["student", "worker"]) {
      const euros = parseEuros(field(name));
      if (euros === null) errors[name] = "amount";
      else values[`fee.${name}`] = { amount: euros, currency: "EUR" };
    }
    const dueDate = field("dueDate");
    if (dueDate && !isRealDate(dueDate)) errors.dueDate = "date";
    values["fee.due_date"] = dueDate || null;

    const template = field("referenceTemplate");
    // Without the name, the treasurer cannot match a transfer with a member.
    if (!template.includes("{name}") || !template.includes("{year}")) errors.referenceTemplate = "template";
    else if (template.length > MAX_LENGTH) errors.referenceTemplate = "tooLong";
    values["payment.reference_template"] = template;
  }

  if (group === "paypal") {
    const url = field("paypalMeUrl");
    const link = url ? paypalMeLink(url, 100) : null;
    if (url && !link) errors.paypalMeUrl = "paypal";
    // Only the address of the account: without amount or other parts.
    values["payment.paypal_me_url"] = link ? link.split("/").slice(0, 4).join("/") : "";
  }

  if (group === "bank") {
    const bank = { holder: field("holder"), bank: field("bank"), iban: field("iban"), bic: field("bic") };
    if (Object.values(bank).every((value) => !value)) {
      values["payment.bank"] = null; // emptied on purpose: no transfer is shown
    } else {
      for (const name of ["holder", "bank", "iban"] as const) if (!bank[name]) errors[name] = "bankIncomplete";
      for (const name of ["holder", "bank"] as const) if (bank[name].length > MAX_LENGTH) errors[name] = "tooLong";
      if (bank.iban && !isValidIban(bank.iban)) errors.iban = "iban";
      const bic = bank.bic.replace(/\s+/g, "").toUpperCase();
      if (bic && !/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(bic)) errors.bic = "bic";
      values["payment.bank"] = { ...bank, iban: bank.iban.replace(/\s+/g, "").toUpperCase(), bic: bic || null };
    }
  }

  if (group === "donations") {
    values["payment.donations"] = { paypal: field("showPaypal") === "on", bank: field("showBank") === "on" };
  }

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, values };
}
