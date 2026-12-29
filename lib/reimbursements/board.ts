import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ClaimState } from "./states";

// Expense claims as treasurer, chair and auditor see them (card #130), with
// the board member's own session: the policies decide.

type DbError = { code?: string; message: string };
function fail(what: string, error: DbError): never {
  throw new Error(`${what} failed: ${error.code ?? ""} ${error.message}`);
}
function one<T>(relation: unknown): T | null {
  return ((Array.isArray(relation) ? relation[0] : relation) as T | undefined) ?? null;
}

export async function canReadClaims(): Promise<boolean> {
  const { data, error } = await (await createClient()).rpc("can_read_reimbursements");
  if (error) fail("can_read_reimbursements", error);
  return data === true;
}

export async function currentMemberId(): Promise<string | null> {
  const { data, error } = await (await createClient()).rpc("current_member_id");
  if (error) fail("current_member_id", error);
  return (data as string | null) ?? null;
}

export async function canDecideClaims(): Promise<boolean> {
  const { data, error } = await (await createClient()).rpc("can_decide_reimbursements");
  if (error) fail("can_decide_reimbursements", error);
  return data === true;
}

export type BoardClaim = {
  id: string;
  member: string;
  email: string;
  amount: number;
  spentOn: string;
  purpose: string;
  event: string | null;
  state: ClaimState;
  note: string | null;
  receiptPath: string;
  receiptName: string;
  createdAt: string;
  memberId: string;
  decidedAt: string | null;
  paidAt: string | null;
};

const columns =
  "id, member_id, amount, spent_on, purpose, state, decision_note, receipt_path, receipt_name, created_at, decided_at, paid_at, " +
  "members(first_name, last_name, email), events(title_de)";

function toClaim(row: Record<string, unknown>): BoardClaim {
  const member = one<{ first_name: string; last_name: string; email: string }>(row.members);
  return {
    id: row.id as string,
    member: member ? `${member.first_name} ${member.last_name}` : "",
    email: member?.email ?? "",
    amount: Number(row.amount),
    spentOn: row.spent_on as string,
    purpose: row.purpose as string,
    event: one<{ title_de: string }>(row.events)?.title_de ?? null,
    state: row.state as ClaimState,
    note: row.decision_note as string | null,
    receiptPath: row.receipt_path as string,
    receiptName: row.receipt_name as string,
    createdAt: row.created_at as string,
    memberId: row.member_id as string,
    decidedAt: row.decided_at as string | null,
    paidAt: row.paid_at as string | null,
  };
}

// Open ones first (to decide, then to pay), then the newest.
export async function listClaims(): Promise<BoardClaim[]> {
  const { data, error } = await (await createClient())
    .from("reimbursements")
    .select(columns)
    .order("created_at", { ascending: false });
  if (error) fail("reimbursements select", error);
  const order: Record<ClaimState, number> = { submitted: 0, approved: 1, rejected: 2, paid: 2 };
  return (data as unknown as Record<string, unknown>[])
    .map(toClaim)
    .sort((a, b) => order[a.state] - order[b.state]);
}

export async function getClaim(id: string): Promise<BoardClaim | null> {
  const { data, error } = await (await createClient()).from("reimbursements").select(columns).eq("id", id).maybeSingle();
  if (error) fail("reimbursement select", error);
  return data ? toClaim(data as unknown as Record<string, unknown>) : null;
}

export type Decision = "approved" | "rejected" | "paid";
export type DecideResult = "done" | "forbidden" | "own_claim" | "not_found" | "wrong_state";

export async function decideClaim(id: string, decision: Decision, note: string | null): Promise<DecideResult> {
  const { data, error } = await (await createClient()).rpc("decide_reimbursement", {
    p_id: id,
    p_decision: decision,
    p_note: note,
  });
  if (error) fail("decide_reimbursement", error);
  return data as DecideResult;
}
