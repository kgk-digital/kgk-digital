import type { FeeMember, FeeRules, PaymentMethod } from "../../domain/fees/declaration";
import type { Cents } from "../../domain/fees/money";
import { memberStatus } from "../../domain/rules/memberStatus";
import { paymentReference } from "../../domain/fees/reference";
import type { FeeCategory, FeeSettings } from "./feeService";

// Fees seen by the treasurer (card #87, PRD B4): the declarations waiting for
// a decision, and the members who have not paid the fiscal year.

export type BoardFeeMember = FeeMember & {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  feeCategory: FeeCategory;
  paidFiscalYears: number[]; // memberships.paid
};

export type OpenDeclaration = {
  id: string;
  memberId: string;
  fiscalYear: number;
  method: PaymentMethod;
  amount: Cents;
  paidOn: string; // YYYY-MM-DD
  reference: string | null;
};

// Database side (lib/fees/boardStore.ts).
export type BoardFeeStore = {
  getMembers(): Promise<BoardFeeMember[]>;
  getOpenDeclarations(): Promise<OpenDeclaration[]>; // every fiscal year
};

export type OpenPayment = OpenDeclaration & {
  memberName: string;
  // The fee of the member's category, when the declared amount is different:
  // the treasurer must look twice before confirming.
  expectedAmount: Cents | null;
};

export type UnpaidMember = {
  memberId: string;
  firstName: string;
  name: string;
  email: string;
  amount: Cents;
  reference: string;
  // Unpaid fiscal years in a row, this one included (statute § 4 (1): the
  // board sets a deadline before an exclusion, client decision 2).
  unpaidYears: number;
};

export type BoardFees = { open: OpenPayment[]; unpaid: UnpaidMember[] };

function unpaidYearsInARow(member: BoardFeeMember, fiscalYear: number): number {
  let count = 0;
  for (let year = fiscalYear; year >= member.joinedFiscalYear; year--) {
    if (member.paidFiscalYears.includes(year)) break;
    count++;
  }
  return count;
}

export async function getBoardFees(
  fiscalYear: number,
  { store, settings, rules }: { store: BoardFeeStore; settings: FeeSettings; rules: FeeRules },
): Promise<BoardFees> {
  const [members, declarations] = await Promise.all([store.getMembers(), store.getOpenDeclarations()]);
  const byId = new Map(members.map((member) => [member.id, member]));

  const open = declarations.map((declaration) => {
    const member = byId.get(declaration.memberId);
    const fee = member ? settings.fees[member.feeCategory] : null;
    return {
      ...declaration,
      memberName: member ? `${member.firstName} ${member.lastName}` : "–",
      expectedAmount: fee !== null && fee !== declaration.amount ? fee : null,
    };
  });

  // Someone who declared this year's fee waits for the treasurer: no reminder.
  const declared = new Set(declarations.filter((d) => d.fiscalYear === fiscalYear).map((d) => d.memberId));

  // Excluded: no fee and no reminder, coming back needs a new application (§ 4 (1)).
  const isExcluded = (member: BoardFeeMember) =>
    memberStatus({ ...member, paidFiscalYears: new Set(member.paidFiscalYears) }, fiscalYear, rules, rules.lastCountedYear) === "excluded";

  const unpaid = members
    .filter(
      (member) =>
        member.admission === "admitted" &&
        !member.isHonorary &&
        member.joinedFiscalYear <= fiscalYear &&
        !member.paidFiscalYears.includes(fiscalYear) &&
        !declared.has(member.id) &&
        !isExcluded(member),
    )
    .map((member) => ({
      memberId: member.id,
      firstName: member.firstName,
      name: `${member.firstName} ${member.lastName}`,
      email: member.email,
      amount: settings.fees[member.feeCategory],
      reference: paymentReference(settings.referenceTemplate, { fiscalYear, ...member }),
      unpaidYears: unpaidYearsInARow(member, fiscalYear),
    }))
    // Longest unpaid first, then by name.
    .sort((a, b) => b.unpaidYears - a.unpaidYears || a.name.localeCompare(b.name, "de"));

  return { open, unpaid };
}
