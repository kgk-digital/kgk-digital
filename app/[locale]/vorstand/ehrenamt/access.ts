import "server-only";
import { connection } from "next/server";
import { redirect } from "@/i18n/navigation";
import { canManageEvents } from "@/lib/events/board";
import { boardAccess } from "@/lib/membership/register";

// The whole board manages the volunteer tasks, like the activities (#89).
// proxy.ts already checks the session and the second factor. Checked again
// here: a page must never rely on the proxy alone.
export async function requireTaskManager(locale: string): Promise<void> {
  await connection();
  const access = await boardAccess();
  if (access !== "ok") redirect({ href: access, locale });
  if (!(await canManageEvents())) redirect({ href: "/vorstand", locale });
}
