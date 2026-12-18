import "server-only";
import { createClient } from "@/lib/supabase/server";

// Open applications and the decision of the assembly (card #85), with the
// board member's own session. Errors keep only the Postgres code and message.

type DbError = { code: string; message: string };
function fail(what: string, error: DbError): never {
  throw new Error(`${what} failed: ${error.code} ${error.message}`);
}
function code(relation: unknown): string {
  return ((Array.isArray(relation) ? relation[0] : relation) as { code: string } | undefined)?.code ?? "";
}

export async function canDecideApplications(): Promise<boolean> {
  const { data, error } = await (await createClient()).rpc("has_board_role", { role_codes: ["president", "secretary"] });
  if (error) fail("has_board_role", error);
  return data === true;
}

export type Application = {
  id: string;
  name: string;
  email: string;
  birthDate: string;
  feeCategory: "student" | "worker";
  guardianConsent: boolean;
  receivedAt: string;
};

// Oldest first.
export async function getOpenApplications(): Promise<Application[]> {
  const { data, error } = await (await createClient())
    .from("members")
    .select(
      "id, first_name, last_name, email, birth_date, guardian_consent_at, created_at, fee_categories(code), admission_statuses!inner(code)",
    )
    .eq("admission_statuses.code", "pending")
    .order("created_at");
  if (error) fail("applications select", error);
  return data.map((row) => ({
    id: row.id,
    name: `${row.first_name} ${row.last_name}`,
    email: row.email,
    birthDate: row.birth_date,
    feeCategory: code(row.fee_categories) as Application["feeCategory"],
    guardianConsent: row.guardian_consent_at !== null,
    receivedAt: row.created_at,
  }));
}

export type PastAssembly = { id: string; title: string; heldAt: string };

// Assemblies that can have decided: started and not cancelled, latest first.
export async function getPastAssemblies(): Promise<PastAssembly[]> {
  const { data, error } = await (await createClient())
    .from("assemblies")
    .select("id, title_de, held_at, assembly_statuses!inner(code)")
    .neq("assembly_statuses.code", "cancelled")
    .lte("held_at", new Date().toISOString())
    .order("held_at", { ascending: false })
    .limit(12);
  if (error) fail("assemblies select", error);
  return data.map((row) => ({ id: row.id, title: row.title_de, heldAt: row.held_at }));
}

export type DecisionResult = "admitted" | "rejected" | "not_found" | "already_decided" | "assembly_invalid" | "forbidden";

export async function decideApplication(memberId: string, assemblyId: string, admitted: boolean): Promise<DecisionResult> {
  const { data, error } = await (await createClient()).rpc("decide_application", {
    p_member_id: memberId,
    p_assembly_id: assemblyId,
    p_admitted: admitted,
  });
  if (error?.code === "42501") return "forbidden";
  if (error) fail("decide_application", error);
  return data as DecisionResult;
}

// To write to the person after the decision.
export async function getRecipient(memberId: string): Promise<{ firstName: string; email: string } | null> {
  const { data, error } = await (await createClient())
    .from("members")
    .select("first_name, email")
    .eq("id", memberId)
    .maybeSingle();
  if (error) fail("recipient select", error);
  return data && { firstName: data.first_name, email: data.email };
}
