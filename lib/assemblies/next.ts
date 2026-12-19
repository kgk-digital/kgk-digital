import "server-only";
import { createClient } from "@/lib/supabase/server";

// Next planned assembly, for the dashboards (cards #79 and #84). Read with the
// visitor's own session: admitted members and the board see assemblies.

export type NextAssembly = {
  id: string;
  title: { de: string; fr: string | null; en: string | null };
  heldAt: string; // timestamp
  location: string | null;
  invitationSentAt: string | null;
};

export async function getNextAssembly(): Promise<NextAssembly | null> {
  const { data, error } = await (await createClient())
    .from("assemblies")
    .select("id, title_de, title_fr, title_en, held_at, location, invitation_sent_at, assembly_statuses!inner(code)")
    .eq("assembly_statuses.code", "scheduled")
    .gte("held_at", new Date().toISOString())
    .order("held_at")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`assembly select failed: ${error.code} ${error.message}`);
  if (!data) return null;
  return {
    id: data.id,
    title: { de: data.title_de, fr: data.title_fr, en: data.title_en },
    heldAt: data.held_at,
    location: data.location,
    invitationSentAt: data.invitation_sent_at,
  };
}
