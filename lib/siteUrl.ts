import "server-only";
import { headers } from "next/headers";

// Address of the website as the visitor opened it, for links in e-mails:
// https://kgk-ev.com, a preview deployment or http://localhost:3000.
export async function siteUrl(): Promise<string> {
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host") ?? "localhost:3000";
  const protocol = list.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}`;
}
