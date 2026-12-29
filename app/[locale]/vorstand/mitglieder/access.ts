import "server-only";
import { connection } from "next/server";
import { redirect } from "@/i18n/navigation";
import { canEraseMembers } from "@/lib/membership/erasure";
import { boardAccess } from "@/lib/membership/register";

// proxy.ts already checks the session and the second factor. Checked again
// here with the role: a page must never rely on the proxy alone.
export async function requireEraser(locale: string): Promise<void> {
  await connection();
  const access = await boardAccess();
  if (access !== "ok") redirect({ href: access, locale });
  if (!(await canEraseMembers())) redirect({ href: "/vorstand/mitglieder", locale });
}
