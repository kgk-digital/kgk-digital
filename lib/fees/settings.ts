import "server-only";
import { euroToCents } from "@/domain/fees/money";
import { getSettings } from "@/lib/settings";
import type { FeeSettings } from "@/services/fees/feeService";

// Fee settings of the treasurer (specs § 2.2), changed on the settings page
// of the board (card #92).
export async function getFeeSettings(): Promise<FeeSettings & { dueDate: string | null }> {
  const settings = await getSettings();
  return {
    fees: { student: euroToCents(settings["fee.student"].amount), worker: euroToCents(settings["fee.worker"].amount) },
    paypalMeUrl: settings["payment.paypal_me_url"] || null,
    bank: settings["payment.bank"],
    referenceTemplate: settings["payment.reference_template"],
    dueDate: settings["fee.due_date"],
  };
}
