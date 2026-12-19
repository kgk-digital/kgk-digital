import { createHash, timingSafeEqual } from "node:crypto";
import { processEmailQueue } from "@/lib/email/queue";
import { serverEnv } from "@/lib/env.server";

// Up to 80 e-mails, one after the other.
export const maxDuration = 300;

const hash = (value: string) => createHash("sha256").update(value).digest();

// Called once a day by Vercel (vercel.json) with the secret CRON_SECRET.
export async function GET(request: Request) {
  const secret = serverEnv.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  // Compared as hashes: the time of the answer tells nothing about the secret.
  if (!secret || !timingSafeEqual(hash(given), hash(`Bearer ${secret}`))) {
    return new Response("Unauthorized", { status: 401 });
  }
  try {
    return Response.json(await processEmailQueue());
  } catch (error) {
    console.error("email queue failed", error instanceof Error ? error.message : error);
    return new Response("Failed", { status: 500 });
  }
}
