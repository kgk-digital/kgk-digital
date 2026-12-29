import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ClaimInput, ReceiptType } from "@/services/reimbursements/claimForm";
import type { ClaimState } from "./states";

// Expense claims of the signed-in member (card #130), with their own session:
// the policies give them only their own claims and their own receipts.
// Errors keep only the Postgres code and message, never the data.

type DbError = { code?: string; message: string };
function fail(what: string, error: DbError): never {
  throw new Error(`${what} failed: ${error.code ?? ""} ${error.message}`);
}
function one<T>(relation: unknown): T | null {
  return ((Array.isArray(relation) ? relation[0] : relation) as T | undefined) ?? null;
}

export const RECEIPTS_BUCKET = "receipts";


export type MyClaim = {
  id: string;
  amount: number;
  spentOn: string;
  purpose: string;
  event: string | null;
  state: ClaimState;
  note: string | null;
  receiptName: string;
  createdAt: string;
};

export async function listMyClaims(): Promise<MyClaim[]> {
  const supabase = await createClient();
  const { data: memberId, error: idError } = await supabase.rpc("current_member_id");
  if (idError) fail("current_member_id", idError);
  if (!memberId) return [];
  const { data, error } = await supabase
    .from("reimbursements")
    .select("id, amount, spent_on, purpose, state, decision_note, receipt_name, created_at, events(title_de)")
    // Treasurer and chair see every claim: name the own ones.
    .eq("member_id", memberId)
    .order("created_at", { ascending: false });
  if (error) fail("reimbursements select", error);
  return data.map((row) => ({
    id: row.id,
    amount: Number(row.amount),
    spentOn: row.spent_on,
    purpose: row.purpose,
    event: one<{ title_de: string }>(row.events)?.title_de ?? null,
    state: row.state as ClaimState,
    note: row.decision_note,
    receiptName: row.receipt_name,
    createdAt: row.created_at,
  }));
}

export type EventChoice = { id: string; title: string; startsAt: string };

// Activities a claim can belong to: the last 120 days and the next 60.
export async function listClaimEvents(): Promise<EventChoice[]> {
  const day = 24 * 3600 * 1000;
  const { data, error } = await (await createClient())
    .from("events")
    .select("id, title_de, starts_at")
    .gte("starts_at", new Date(Date.now() - 120 * day).toISOString())
    .lte("starts_at", new Date(Date.now() + 60 * day).toISOString())
    .order("starts_at", { ascending: false });
  if (error) fail("events select", error);
  return data.map((row) => ({ id: row.id, title: row.title_de, startsAt: row.starts_at }));
}

export type FileResult = "filed" | "not_member" | "upload_failed";

// Uploads the receipt into the member's folder, then files the claim. When
// the claim is refused, the file is removed again.
export async function fileClaim(claim: ClaimInput, receipt: { bytes: Uint8Array; type: ReceiptType; name: string }): Promise<FileResult> {
  const supabase = await createClient();
  const { data: memberId, error: idError } = await supabase.rpc("current_member_id");
  if (idError) fail("current_member_id", idError);
  if (!memberId) return "not_member";

  const path = `${memberId}/${crypto.randomUUID()}.${receipt.type.ext}`;
  const upload = await supabase.storage
    .from(RECEIPTS_BUCKET)
    .upload(path, receipt.bytes, { contentType: receipt.type.mime, upsert: false });
  if (upload.error) {
    console.error("receipt upload failed", upload.error.message);
    return "upload_failed";
  }

  const { error } = await supabase.from("reimbursements").insert({
    member_id: memberId,
    ...claim,
    receipt_path: path,
    receipt_name: receipt.name,
  });
  if (error) {
    await supabase.storage.from(RECEIPTS_BUCKET).remove([path]);
    if (error.code === "42501") return "not_member";
    fail("reimbursement insert", error);
  }
  return "filed";
}

// Only a claim not decided yet. The receipt goes with it.
export async function withdrawClaim(id: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("reimbursements").delete().eq("id", id).select("receipt_path");
  if (error) fail("reimbursement delete", error);
  if (data.length !== 1) return false;
  const removed = await supabase.storage.from(RECEIPTS_BUCKET).remove([data[0].receipt_path]);
  if (removed.error) console.error("receipt not removed", removed.error.message);
  return true;
}
