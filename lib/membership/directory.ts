import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Entry } from "@/services/directory/entryForm";

// Directory of the members (card #128), with the member's own session: the
// policies give each member only their own entry, and member_directory()
// gives the list to members only. Errors keep only the Postgres code and message.

type DbError = { code: string; message: string };
function fail(what: string, error: DbError): never {
  throw new Error(`${what} failed: ${error.code} ${error.message}`);
}

export async function getMyEntry(): Promise<(Entry & { consentAt: string }) | null> {
  const { data, error } = await (await createClient())
    .from("member_directory_entries")
    .select("city, occupation, can_help_with, show_email, show_phone, consent_at")
    .maybeSingle();
  if (error) fail("directory entry select", error);
  if (!data) return null;
  return {
    city: data.city,
    occupation: data.occupation,
    canHelpWith: data.can_help_with,
    showEmail: data.show_email,
    showPhone: data.show_phone,
    consentAt: data.consent_at,
  };
}

export async function saveMyEntry(entry: Entry): Promise<boolean> {
  const supabase = await createClient();
  const { data: memberId, error: idError } = await supabase.rpc("current_member_id");
  if (idError) fail("current_member_id", idError);
  if (!memberId) return false;

  const { error } = await supabase.from("member_directory_entries").upsert(
    {
      member_id: memberId,
      city: entry.city,
      occupation: entry.occupation,
      can_help_with: entry.canHelpWith,
      show_email: entry.showEmail,
      show_phone: entry.showPhone,
    },
    { onConflict: "member_id" },
  );
  // 42501: Row Level Security refused it.
  if (error?.code === "42501") return false;
  if (error) fail("directory entry save", error);
  return true;
}

// Leaves the directory: the entry is deleted, nothing is kept.
export async function deleteMyEntry(): Promise<void> {
  const supabase = await createClient();
  const { data: memberId, error: idError } = await supabase.rpc("current_member_id");
  if (idError) fail("current_member_id", idError);
  if (!memberId) return;
  const { error } = await supabase.from("member_directory_entries").delete().eq("member_id", memberId);
  if (error) fail("directory entry delete", error);
}

export type DirectoryPerson = {
  id: string;
  firstName: string;
  lastName: string;
  city: string | null;
  occupation: string | null;
  canHelpWith: string | null;
  email: string | null;
  phone: string | null;
};

export async function listDirectory(): Promise<DirectoryPerson[]> {
  const { data, error } = await (await createClient()).rpc("member_directory");
  if (error) fail("member_directory", error);
  return (data ?? []).map(
    (row: {
      member_id: string;
      first_name: string;
      last_name: string;
      city: string | null;
      occupation: string | null;
      can_help_with: string | null;
      email: string | null;
      phone: string | null;
    }) => ({
      id: row.member_id,
      firstName: row.first_name,
      lastName: row.last_name,
      city: row.city,
      occupation: row.occupation,
      canHelpWith: row.can_help_with,
      email: row.email,
      phone: row.phone,
    }),
  );
}
