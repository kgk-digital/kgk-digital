import "server-only";
import type { FeeRules } from "@/domain/fees/declaration";
import { euroToCents } from "@/domain/fees/money";
import { lastCountedFiscalYear } from "@/domain/rules";
import { getRules } from "@/lib/rules";
import { getSettings } from "@/lib/settings";
import { todayInBerlin } from "./today";
import type { FeeSettings } from "@/services/fees/feeService";

// Exclusion (statute § 4 (1)): rules table and deadline of the board.
export async function getFeeRules(dueDate: string | null): Promise<FeeRules> {
  const rules = await getRules();
  return {
    dormantYearsToExclusion: rules.dormantYearsToExclusion,
    lastCountedYear: lastCountedFiscalYear(todayInBerlin(), dueDate, rules),
  };
}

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
