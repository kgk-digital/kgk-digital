"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { signOffFromTask, signUpForTask, type SignUpResult } from "@/lib/volunteering/member";

export type HelpState = { status: "idle" | SignUpResult | "signed_off" | "not_signed_off" | "error" };

const schema = z.object({ taskId: z.uuid(), intent: z.enum(["sign_up", "sign_off"]) });

// Sign up for a volunteer task or sign off (card #129). The database knows who
// asks and checks the number of helpers.
export async function changeHelp(_previous: HelpState, formData: FormData): Promise<HelpState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error" };
  const { taskId, intent } = parsed.data;

  let status: HelpState["status"];
  try {
    status = intent === "sign_up" ? await signUpForTask(taskId)
      : (await signOffFromTask(taskId)) ? "signed_off" : "not_signed_off";
  } catch (error) {
    console.error("volunteer sign-up failed", error instanceof Error ? error.message : error);
    return { status: "error" };
  }
  refresh();
  return { status };
}
