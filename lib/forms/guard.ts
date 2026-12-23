import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { clientIp, guardPublicForm, verifyTurnstile, type GuardResult, type PublicForm } from "@/services/forms/guard";
import { serverEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";

// Turnstile and the limit per IP for a public form (card #119).
// Throws when the database does not answer: the form then shows its error.
export async function checkPublicForm(form: PublicForm, token: string): Promise<GuardResult> {
  const requestHeaders = await headers();
  const ip = clientIp(requestHeaders.get("x-forwarded-for"), requestHeaders.get("x-real-ip"));

  return guardPublicForm(form, token, ip, {
    turnstileSecret: serverEnv.TURNSTILE_SECRET_KEY ?? null,
    verify: (secret, value, address) => verifyTurnstile(secret, value, address),
    async allow(name, ipHash, max) {
      const { data, error } = await createAdminClient().rpc("allow_form_attempt", {
        p_form: name,
        p_ip_hash: ipHash,
        p_max: max,
        p_window: "1 hour",
      });
      if (error) throw new Error(`allow_form_attempt failed: ${error.code} ${error.message}`);
      return data === true;
    },
    // Keyed hash: the stored value cannot be turned back into the address.
    hashIp: (address) => createHmac("sha256", serverEnv.SUPABASE_SECRET_KEY).update(address).digest("hex"),
  });
}

// Address of this site as the visitor called it, for links in e-mails.
export async function requestOrigin(): Promise<string> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  return `${protocol}://${host}`;
}
