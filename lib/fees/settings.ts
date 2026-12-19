import "server-only";
import type { FeeRules } from "@/domain/fees/declaration";
import { euroToCents } from "@/domain/fees/money";
import { getMembershipFees } from "@/lib/content";
import type { FeeSettings } from "@/services/fees/feeService";

// Statute § 4 (1): excluded after 2 unpaid fiscal years in a row.
// TODO(#61): membership rules from the rules table.
export const feeRules: FeeRules = { dormantYearsToExclusion: 2 };

// Fee settings of the treasurer (specs § 2.2). TODO(#61): read fee.student,
// fee.worker, payment.paypal_me_url, payment.bank and
// payment.reference_template from the settings table.
// Until then: the fees confirmed by the client, and no PayPal account and no
// bank details, so the page shows neither (nothing is paid to a wrong account).
export async function getFeeSettings(): Promise<FeeSettings> {
  const fees = await getMembershipFees();
  return {
    fees: { student: euroToCents(fees.student), worker: euroToCents(fees.worker) },
    paypalMeUrl: null,
    bank: null,
    referenceTemplate: "Mitgliedsbeitrag {year} {name}",
  };
}
