import { z } from "zod";

// Mandates of the board (card #116). Dates are ISO strings (YYYY-MM-DD).

export type Mandate = {
  id: string;
  memberName: string;
  role: string; // label in the language of the page
  startsOn: string;
  endsOn: string | null; // last day, null while open
};

// Current: running, or starting later. The last day still counts, as in the
// database (is_board_member).
export function splitMandates(mandates: Mandate[], today: string): { current: Mandate[]; past: Mandate[] } {
  const isPast = (mandate: Mandate) => mandate.endsOn !== null && mandate.endsOn < today;
  return {
    current: mandates.filter((mandate) => !isPast(mandate)),
    past: mandates.filter(isPast).sort((a, b) => b.endsOn!.localeCompare(a.endsOn!)),
  };
}

export const newMandate = z.object({ memberId: z.uuid(), roleId: z.uuid(), startsOn: z.iso.date() });
export const mandateEnd = z.object({ mandateId: z.uuid(), endsOn: z.iso.date() });

export type MandateError = "invalid" | "duplicate" | "keepChair" | "forbidden";

// What a refusal of the database means for the chair. Null: a real failure.
export function mandateError({ code, message }: { code: string; message: string }): MandateError | null {
  if (code === "42501") return "forbidden"; // Row Level Security
  if (code === "23505") return "duplicate"; // board_roles_one_open_mandate_idx
  if (code === "23514") return message.includes("must keep a current chair") ? "keepChair" : "invalid"; // ends before it starts
  return null;
}
