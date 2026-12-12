"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";

// The application being filled in, kept in sessionStorage (card #76: "save the
// current step"). A reload, or a look at the statutes and back, does not lose
// anything. sessionStorage and not localStorage: the data is gone when the tab
// is closed, so nothing stays on a shared or library computer.

const STORAGE_KEY = "kgk.membership-application";

const draftSchema = z.object({
  step: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  values: z.object({
    firstName: z.string(),
    lastName: z.string(),
    email: z.string(),
    phone: z.string(),
    birthDate: z.string(),
    address: z.string(),
    feeCategory: z.enum(["", "student", "worker"]),
    livesOrWorksInKl: z.boolean(),
    guardianConsent: z.boolean(),
    statutesAccepted: z.boolean(),
    privacyConsent: z.boolean(),
    wantsMentor: z.boolean(),
    // Not ticked by default: a newsletter needs an active opt-in (GDPR).
    newsletterOptIn: z.boolean(),
  }),
});

export type Draft = z.infer<typeof draftSchema>;
export type DraftValues = Draft["values"];
export type Step = Draft["step"];

export const emptyDraft: Draft = {
  step: 1,
  values: {
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    birthDate: "",
    address: "",
    feeCategory: "",
    livesOrWorksInKl: false,
    guardianConsent: false,
    statutesAccepted: false,
    privacyConsent: false,
    wantsMentor: false,
    newsletterOptIn: false,
  },
};

// A small store read with useSyncExternalStore: the server renders the empty
// form, the browser then shows the saved draft without a hydration error.
let current: Draft | undefined;
const listeners = new Set<() => void>();

function read(): Draft {
  if (current) return current;
  try {
    const saved = draftSchema.safeParse(
      JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null"),
    );
    current = saved.success ? saved.data : emptyDraft;
  } catch {
    // Storage blocked (private mode of some browsers) or broken JSON.
    current = emptyDraft;
  }
  return current;
}

function write(next: Draft) {
  current = next;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: the form still works, only without saving.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDraft() {
  const draft = useSyncExternalStore(subscribe, read, () => emptyDraft);

  return {
    draft,
    setValues: (patch: Partial<DraftValues>) =>
      write({ ...read(), values: { ...read().values, ...patch } }),
    setStep: (step: Step) => write({ ...read(), step }),
    // After sending: nothing personal stays in the browser.
    clear: () => {
      try {
        sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        // Nothing to remove.
      }
      current = emptyDraft;
      for (const listener of listeners) listener();
    },
  };
}
