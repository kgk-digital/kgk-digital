import "server-only";
import type { MemberStatus } from "@/domain/rules";
import { currentFiscalYear } from "@/lib/fees/today";
import { createClient } from "@/lib/supabase/server";

// The member's own situation this fiscal year (card #79, PRD M2), computed by
// the database (cards #65) and read with their own session.

export type VotingRight = "allowed" | "not_active" | "honorary" | "low_attendance";

export type MemberSituation = {
  firstName: string;
  fiscalYear: number;
  status: MemberStatus | null; // null: the membership starts in a later year
  votingRight: VotingRight;
  assembliesHeld: number;
  assembliesAttended: number;
};

// Null when the login account has no member record.
export async function getMySituation(): Promise<MemberSituation | null> {
  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session?.claims) return null;

  const { data: member, error } = await supabase
    .from("members")
    .select("id, first_name")
    .eq("auth_user_id", session.claims.sub)
    .maybeSingle();
  if (error) throw new Error(`members lookup failed: ${error.code} ${error.message}`);
  if (!member) return null;

  const fiscalYear = currentFiscalYear();
  const { data, error: rightsError } = await supabase
    .rpc("voting_rights", { for_fiscal_year: fiscalYear })
    // The board gets every member: name the own record.
    .eq("member_id", member.id)
    .single<{ status: MemberStatus | null; voting_right: VotingRight; assemblies_held: number; assemblies_attended: number }>();
  if (rightsError) throw new Error(`voting_rights failed: ${rightsError.code} ${rightsError.message}`);

  return {
    firstName: member.first_name,
    fiscalYear,
    status: data.status,
    votingRight: data.voting_right,
    assembliesHeld: data.assemblies_held,
    assembliesAttended: data.assemblies_attended,
  };
}
