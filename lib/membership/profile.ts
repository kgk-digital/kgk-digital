import "server-only";
import type { Profile, ProfileInput } from "@/domain/membership/profile";
import { createClient } from "@/lib/supabase/server";

// The signed-in member's own record (card #80), read and written with their
// own session: Row Level Security only gives access to that one record, and
// the trigger members_guard_self_update limits the fields (card #62).
// Errors keep only the Postgres code and message, never the data.

export type MyProfile = ProfileInput & { email: string; birthDate: string };

// Supabase returns a to-one relation as an object (or an array in older types).
function code(relation: unknown): string {
  const row = Array.isArray(relation) ? relation[0] : relation;
  return (row as { code: string } | null)?.code ?? "";
}

// Null when nobody is signed in, or when the account has no member record.
export async function getMyProfile(): Promise<MyProfile | null> {
  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session?.claims) return null;

  const { data, error } = await supabase
    .from("members")
    .select("id, first_name, last_name, email, birth_date, wants_mentor, newsletter_opt_in, preferred_locale, fee_categories(code)")
    .eq("auth_user_id", session.claims.sub)
    .maybeSingle();
  if (error) throw new Error(`profile select failed: ${error.code} ${error.message}`);
  if (!data) return null;

  // Phone and address are closed columns: only this function gives them (card
  // #112). A treasurer gets every member from it, so name the own record.
  const { data: contact, error: contactError } = await supabase
    .rpc("member_contact_details")
    .eq("member_id", data.id)
    .single<{ phone: string | null; address: string }>();
  if (contactError) throw new Error(`contact select failed: ${contactError.code} ${contactError.message}`);

  return {
    firstName: data.first_name,
    lastName: data.last_name,
    email: data.email,
    phone: contact.phone ?? "",
    birthDate: data.birth_date,
    address: contact.address,
    feeCategory: code(data.fee_categories),
    wantsMentor: data.wants_mentor,
    newsletterOptIn: data.newsletter_opt_in,
    emailLanguage: data.preferred_locale ?? "",
  };
}

// False when there is no record to change.
export async function saveMyProfile(profile: Profile): Promise<boolean> {
  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session?.claims) return false;

  const { data: category, error: categoryError } = await supabase
    .from("fee_categories")
    .select("id")
    .eq("code", profile.feeCategory)
    .single();
  if (categoryError) throw new Error(`fee category lookup failed: ${categoryError.code} ${categoryError.message}`);

  const { data, error } = await supabase
    .from("members")
    .update({
      first_name: profile.firstName,
      last_name: profile.lastName,
      phone: profile.phone || null,
      address: profile.address,
      fee_category_id: category.id,
      wants_mentor: profile.wantsMentor,
      newsletter_opt_in: profile.newsletterOptIn,
      preferred_locale: profile.emailLanguage || null,
    })
    // A board member can write other records: always name the own one.
    .eq("auth_user_id", session.claims.sub)
    .select("id");
  if (error) throw new Error(`profile update failed: ${error.code} ${error.message}`);
  return data.length === 1;
}
