"use server";

import { refresh } from "next/cache";
import { getMyCard } from "@/lib/membership/card";

export type RenewState = { status: "idle" | "renewed" | "unconfirmed" | "error" };

const log = (what: string, error: unknown) => console.error(what, error instanceof Error ? error.message : error);

// New token (card #127): the old card, printed or on a phone, is invalid.
export async function renewCardAction(_previous: RenewState, formData: FormData): Promise<RenewState> {
  if (formData.get("confirm") !== "on") return { status: "unconfirmed" };
  try {
    if (!(await getMyCard(true))) return { status: "error" };
  } catch (error) {
    log("card not renewed", error);
    return { status: "error" };
  }
  refresh();
  return { status: "renewed" };
}
