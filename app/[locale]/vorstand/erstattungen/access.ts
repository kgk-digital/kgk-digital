import "server-only";
import { connection } from "next/server";
import { redirect } from "@/i18n/navigation";
import { boardAccess } from "@/lib/membership/register";
import { canReadClaims } from "@/lib/reimbursements/board";

// Treasurer, chair and auditor (card #130). proxy.ts already checks the session
// and the second factor. Checked again here: a page must never rely on the
// proxy alone.
export async function requireClaimReader(locale: string): Promise<void> {
  await connection();
  const access = await boardAccess();
  if (access !== "ok") redirect({ href: access, locale });
  if (!(await canReadClaims())) redirect({ href: "/vorstand", locale });
}
