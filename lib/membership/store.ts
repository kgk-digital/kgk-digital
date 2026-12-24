import "server-only";
import type { EmailLocale } from "@/adapters/email/types";
import type { ApplicationStore } from "@/domain/membership/submit";
import { createAdminClient } from "@/lib/supabase/admin";

// Saves membership applications in Supabase (card #77) through the function
// submit_membership_application (migration 20261219131000). Visitors have no
// right on the members table, so the server calls it with the secret key.
// `locale`: language of the form, kept for the member's e-mails (card #125).
export const supabaseApplicationStore = (locale: EmailLocale): ApplicationStore => ({
  async save(application) {
    const { data, error } = await createAdminClient().rpc("submit_membership_application", {
      p_first_name: application.firstName,
      p_last_name: application.lastName,
      p_email: application.email,
      p_phone: application.phone,
      p_birth_date: application.birthDate,
      p_address: application.address,
      p_fee_category: application.feeCategory,
      p_joined_fiscal_year: application.joinedFiscalYear,
      p_guardian_consent: application.guardianConsent,
      p_wants_mentor: application.wantsMentor,
      p_newsletter_opt_in: application.newsletterOptIn,
      p_locale: locale,
    });

    // Only the code and message of Postgres: never the application itself.
    if (error) throw new Error(`submit_membership_application failed: ${error.code} ${error.message}`);
    if (data === "created") return "created";
    if (data === "email_taken") return "emailTaken";
    throw new Error(`submit_membership_application: unexpected answer ${String(data)}`);
  },
});
