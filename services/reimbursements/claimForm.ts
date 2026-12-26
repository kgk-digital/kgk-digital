// Form of a member's expense claim (card #130).

export const claimTextFields = ["amount", "spent_on", "purpose", "event_id"] as const;
export type ClaimTextField = (typeof claimTextFields)[number];
export type ClaimValues = Record<ClaimTextField, string>;

export type ClaimInput = {
  amount: number;
  spent_on: string; // YYYY-MM-DD
  purpose: string;
  event_id: string | null;
};

export type ClaimError = "required" | "amount" | "date" | "future" | "tooOld" | "tooLong" | "tooShort" | "choice";
export type ClaimErrors = Partial<Record<ClaimTextField | "receipt", ClaimError | ReceiptError>>;

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_AMOUNT = 5000;

// `today` in Kaiserslautern, YYYY-MM-DD.
export function parseClaim(values: ClaimValues, today: string): { ok: true; claim: ClaimInput } | { ok: false; errors: ClaimErrors } {
  const errors: ClaimErrors = {};

  // "12,50", "12.50" or "12": euros with at most two decimals.
  const amountText = values.amount.trim().replace(",", ".");
  const amount = Number(amountText);
  if (!amountText) errors.amount = "required";
  else if (!/^\d{1,4}(\.\d{1,2})?$/.test(amountText) || amount <= 0 || amount > MAX_AMOUNT) errors.amount = "amount";

  const spentOn = values.spent_on.trim();
  if (!spentOn) errors.spent_on = "required";
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(spentOn) || Number.isNaN(Date.parse(`${spentOn}T00:00:00Z`))) errors.spent_on = "date";
  else if (spentOn > today) errors.spent_on = "future";
  else if (spentOn < oneYearBefore(today)) errors.spent_on = "tooOld";

  const purpose = values.purpose.trim();
  if (!purpose) errors.purpose = "required";
  else if (purpose.length < 3) errors.purpose = "tooShort";
  else if (purpose.length > 300) errors.purpose = "tooLong";

  const eventId = values.event_id.trim() || null;
  if (eventId && !uuid.test(eventId)) errors.event_id = "choice";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, claim: { amount: Math.round(amount * 100) / 100, spent_on: spentOn, purpose, event_id: eventId } };
}

function oneYearBefore(day: string): string {
  return `${Number(day.slice(0, 4)) - 1}${day.slice(4)}`;
}

// ---------------------------------------------------------------------------
// Receipt: a photo or a PDF, at most 4 MB (also the limit of the bucket).
// The type is read from the first bytes: the name and the browser's type can
// be anything.
// ---------------------------------------------------------------------------
export const MAX_RECEIPT_BYTES = 4 * 1024 * 1024;
export type ReceiptType = { ext: "pdf" | "png" | "jpg"; mime: "application/pdf" | "image/png" | "image/jpeg" };
export type ReceiptError = "receiptMissing" | "receiptTooBig" | "receiptType";

export function checkReceipt(size: number, head: Uint8Array): { ok: true; type: ReceiptType } | { ok: false; error: ReceiptError } {
  if (size === 0) return { ok: false, error: "receiptMissing" };
  if (size > MAX_RECEIPT_BYTES) return { ok: false, error: "receiptTooBig" };
  const starts = (...bytes: number[]) => bytes.every((byte, index) => head[index] === byte);
  if (starts(0x25, 0x50, 0x44, 0x46)) return { ok: true, type: { ext: "pdf", mime: "application/pdf" } };
  if (starts(0x89, 0x50, 0x4e, 0x47)) return { ok: true, type: { ext: "png", mime: "image/png" } };
  if (starts(0xff, 0xd8, 0xff)) return { ok: true, type: { ext: "jpg", mime: "image/jpeg" } };
  return { ok: false, error: "receiptType" };
}

// Name shown to the board: no path, no control characters, at most 200.
export function cleanFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const clean = base.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 200);
  return clean || "receipt";
}
