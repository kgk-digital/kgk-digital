import type { HTMLAttributes } from "react";

export type Tone = "green" | "yellow" | "red" | "blue" | "gold" | "grey" | "purple" | "teal";

// Colors taken from the prototype status and category pills (all pass WCAG AA).
// Named by color, not by meaning: the pages decide which tone fits which status.
export const toneClasses: Record<Tone, string> = {
  green: "bg-[#e3f1e5] text-brand-900",
  yellow: "bg-[#fff3c4] text-[#6b5200]",
  red: "bg-accent-red-50 text-[#7a1418]",
  blue: "bg-[#e3ecf8] text-[#1f3f6b]",
  gold: "bg-[#fcf1cc] text-[#6b4e00]",
  grey: "bg-[#eeeeee] text-[#555555]",
  purple: "bg-[#eeeaf8] text-[#3f2f7a]",
  teal: "bg-[#dff3ef] text-[#0e5246]",
};

type BadgeProps = HTMLAttributes<HTMLSpanElement> & { tone?: Tone };

export function Badge({ tone = "grey", className = "", ...props }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold ${toneClasses[tone]} ${className}`}
      {...props}
    />
  );
}
