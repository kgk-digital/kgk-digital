import "server-only";
import type { LoginAccounts } from "@/services/auth/loginAccount";
import type { createAdminClient } from "./admin";

// Login accounts in Supabase Auth, with the secret key (cards #66 and #113).
// Errors keep only the Supabase message.
export function supabaseLoginAccounts(admin: ReturnType<typeof createAdminClient>): LoginAccounts {
  return {
    async emailOf(accountId) {
      const { data, error } = await admin.auth.admin.getUserById(accountId);
      if (error?.code === "user_not_found") return null;
      if (error) throw new Error(`login account not read: ${error.message}`);
      return data.user.email ?? "";
    },

    async changeEmail(accountId, email) {
      const { error } = await admin.auth.admin.updateUserById(accountId, {
        email,
        // The member proves they own the address by clicking the link.
        email_confirm: true,
      });
      if (error) throw new Error(`e-mail of the login account not changed: ${error.message}`);
    },

    // An earlier attempt may have created the account but failed to link it to
    // the member (e.g. network error between the two steps). Supabase then
    // refuses to create it again (email_exists): look it up instead, so the
    // member is never locked out.
    async findOrCreate(email) {
      const { data: created, error: createError } = await admin.auth.admin.createUser({ email, email_confirm: true });
      if (created?.user) return created.user.id;

      const { data: existingId, error: lookupError } = await admin.rpc("auth_user_id_by_email", { p_email: email });
      if (typeof existingId === "string") return existingId;

      throw new Error(`login account not created or found: ${createError?.message} ${lookupError?.message ?? ""}`);
    },

    async linkToMember(memberId, accountId) {
      const { error } = await admin.from("members").update({ auth_user_id: accountId }).eq("id", memberId);
      if (error) throw new Error(`login account not linked: ${error.message}`);
    },
  };
}
