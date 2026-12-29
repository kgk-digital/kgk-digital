import "server-only";
import { euroToCents } from "@/domain/fees/money";
import type { MemberStatus } from "@/domain/rules";
import { getNextAssembly } from "@/lib/assemblies/next";
import { todayInBerlin } from "@/lib/dates";
import { currentFiscalYear } from "@/lib/fees/today";
import { getRules } from "@/lib/rules";
import { getSettings } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";
import { buildDashboard, type Dashboard } from "@/services/board/dashboard";
import type { FeeCategory } from "@/services/fees/feeService";

// Data of the board dashboard (card #84), read with the board member's own
// session (Row Level Security). Errors keep only the Postgres code and message.

function check<T>(what: string, { data, error }: { data: T | null; error: { code: string; message: string } | null }): T {
  if (error) throw new Error(`${what} failed: ${error.code} ${error.message}`);
  return data as T;
}

export async function hasBoardRole(...roles: string[]): Promise<boolean> {
  const result = await (await createClient()).rpc("has_board_role", { role_codes: roles });
  return check("has_board_role", result) === true;
}

// Open declarations: only called for those who decide about them.
async function countOpenPayments(): Promise<number> {
  const { count, error } = await (await createClient())
    .from("payments")
    .select("id, payment_states!inner(code)", { count: "exact", head: true })
    .eq("payment_states.code", "declared");
  if (error) throw new Error(`payments count failed: ${error.code} ${error.message}`);
  return count ?? 0;
}

export async function getBoardDashboard({ canDecidePayments }: { canDecidePayments: boolean }): Promise<Dashboard> {
  const supabase = await createClient();
  const fiscalYear = currentFiscalYear();
  const [rights, members, paid, openPayments, assembly, rules, settings] = await Promise.all([
    supabase.rpc("voting_rights", { for_fiscal_year: fiscalYear }),
    supabase.from("members").select("id, fee_categories(code)").is("anonymised_at", null),
    supabase.from("memberships").select("member_id, amount_due").eq("fiscal_year", fiscalYear).eq("paid", true),
    canDecidePayments ? countOpenPayments() : null,
    getNextAssembly(),
    getRules(),
    getSettings(),
  ]);

  type Right = { member_id: string; status: MemberStatus | null; voting_right: string };
  const rightOf = new Map((check("voting_rights", rights) as Right[]).map((row) => [row.member_id, row]));
  const paidBy = new Map(check("memberships select", paid).map((row) => [row.member_id, euroToCents(row.amount_due)]));

  return buildDashboard({
    members: check("members select", members).map((row) => {
      const category = Array.isArray(row.fee_categories) ? row.fee_categories[0] : row.fee_categories;
      return {
        id: row.id,
        status: rightOf.get(row.id)?.status ?? null,
        canVote: rightOf.get(row.id)?.voting_right === "allowed",
        feeCategory: (category as { code: string }).code as FeeCategory,
        paidAmount: paidBy.get(row.id) ?? null,
      };
    }),
    fees: {
      student: euroToCents(settings["fee.student"].amount),
      worker: euroToCents(settings["fee.worker"].amount),
    },
    openPayments,
    nextAssembly: assembly && {
      id: assembly.id,
      date: todayInBerlin(new Date(assembly.heldAt)),
      invitationSent: assembly.invitationSentAt !== null,
    },
    today: todayInBerlin(),
    rules,
  });
}
