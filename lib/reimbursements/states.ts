import type { Tone } from "@/components/ui/Badge";

// Where an expense claim stands (card #130), and its colour.
export type ClaimState = "submitted" | "approved" | "rejected" | "paid";
export const stateTones: Record<ClaimState, Tone> = { submitted: "yellow", approved: "blue", rejected: "red", paid: "green" };
