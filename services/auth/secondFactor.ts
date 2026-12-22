// Reset of a lost second factor (card #116).

export type SecondFactors = {
  // Checks the right of the caller and writes the audit trail. Returns the
  // login account of the member, null when there is none.
  startReset(memberId: string): Promise<string | null>;
  factorIds(accountId: string): Promise<string[]>;
  // Also signs the member out everywhere (Supabase Auth).
  deleteFactor(accountId: string, factorId: string): Promise<void>;
};

// Deletes every authenticator app of the member, so that the next visit of the
// board area asks for a new one. "none": there was nothing to delete.
export async function resetSecondFactor(memberId: string, factors: SecondFactors): Promise<"reset" | "none"> {
  // First, and never skipped: this is the check of the right.
  const accountId = await factors.startReset(memberId);
  if (accountId === null) return "none";

  const ids = await factors.factorIds(accountId);
  for (const id of ids) await factors.deleteFactor(accountId, id);
  return ids.length > 0 ? "reset" : "none";
}
