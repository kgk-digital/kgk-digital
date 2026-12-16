"use server";

import { cookies } from "next/headers";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";

// Sign out (card #66): ends the session on this device and goes back to the home page.
export async function signOut(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });

  if (error) {
    // When Supabase cannot be reached, supabase-js keeps the session cookies.
    // Signing out must always work on this device: remove them ourselves.
    console.error("sign-out: Supabase error, removing the session cookies anyway", error.message);
    const cookieStore = await cookies();
    for (const { name } of cookieStore.getAll()) {
      if (name.startsWith("sb-")) cookieStore.delete(name);
    }
  }

  // Sent by the form (hidden field): next-intl cannot read the URL in a Server Action.
  const formLocale = String(formData.get("locale") ?? "");
  redirect({ href: "/", locale: hasLocale(routing.locales, formLocale) ? formLocale : routing.defaultLocale });
}
