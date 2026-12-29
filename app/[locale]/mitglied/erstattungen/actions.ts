"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { todayInBerlin } from "@/lib/fees/today";
import { fileClaim, withdrawClaim } from "@/lib/reimbursements/member";
import {
  checkReceipt,
  claimTextFields,
  cleanFileName,
  parseClaim,
  type ClaimErrors,
  type ClaimValues,
} from "@/services/reimbursements/claimForm";

export type ClaimState = {
  status: "idle" | "filed" | "invalid" | "not_member" | "upload_failed" | "error";
  errors?: ClaimErrors;
  values?: ClaimValues;
  version: number; // changes with every answer: the form starts again from `values`
};

const log = (what: string, error: unknown) => console.error(what, error instanceof Error ? error.message : error);

// Files an expense claim with its receipt (card #130). Checked here, then by
// the database and the storage policies (own folder, admitted members only).
export async function fileClaimAction(previous: ClaimState, formData: FormData): Promise<ClaimState> {
  const version = previous.version + 1;
  const values = Object.fromEntries(
    claimTextFields.map((name) => [name, String(formData.get(name) ?? "").slice(0, 1000)]),
  ) as ClaimValues;
  const parsed = parseClaim(values, todayInBerlin());

  const file = formData.get("receipt");
  const bytes = file instanceof File ? new Uint8Array(await file.arrayBuffer()) : new Uint8Array();
  const receipt = checkReceipt(bytes.length, bytes.subarray(0, 8));

  if (!parsed.ok || !receipt.ok) {
    const errors: ClaimErrors = { ...(parsed.ok ? {} : parsed.errors) };
    if (!receipt.ok) errors.receipt = receipt.error;
    return { status: "invalid", errors, values, version };
  }

  try {
    const result = await fileClaim(parsed.claim, {
      bytes,
      type: receipt.type,
      name: cleanFileName(file instanceof File ? file.name : ""),
    });
    if (result !== "filed") return { status: result, values, version };
  } catch (error) {
    log("expense claim not filed", error);
    return { status: "error", values, version };
  }
  refresh();
  return { status: "filed", version };
}

export type WithdrawState = { status: "idle" | "withdrawn" | "not_withdrawn" | "error" };

export async function withdrawClaimAction(_previous: WithdrawState, formData: FormData): Promise<WithdrawState> {
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { status: "error" };
  try {
    if (!(await withdrawClaim(id.data))) return { status: "not_withdrawn" };
  } catch (error) {
    log("expense claim not withdrawn", error);
    return { status: "error" };
  }
  refresh();
  return { status: "withdrawn" };
}
