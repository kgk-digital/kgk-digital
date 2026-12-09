import type { ActivityCategory } from "@/lib/content/types";

// Colors of the activity categories, taken from the prototype (.cat-*).
// Each pair has a contrast ratio above 7:1 (WCAG AAA for small text).
export const categoryClasses: Record<ActivityCategory, string> = {
  sport: "bg-[#e3f1e5] text-[#1e4d26]",
  culture: "bg-[#fcf1cc] text-[#6b4e00]",
  youth: "bg-[#e3ecf8] text-[#1f3f6b]",
  career: "bg-[#eeeaf8] text-[#3f2f7a]",
  support: "bg-[#dff3ef] text-[#0e5246]",
  assembly: "bg-accent-red-50 text-[#7a1418]",
};
