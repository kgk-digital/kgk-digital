import type { HTMLAttributes } from "react";

// Small uppercase label above a heading, with a colored dash (prototype .eyebrow).
// onDark: gold version for the dark green hero.
export function Eyebrow({
  onDark = false,
  className = "",
  ...props
}: HTMLAttributes<HTMLSpanElement> & { onDark?: boolean }) {
  const colors = onDark ? "text-accent-gold before:bg-accent-gold" : "text-brand-600 before:bg-accent-red";

  return (
    <span
      className={`inline-flex items-center gap-2 text-[12.5px] font-bold tracking-[0.08em] uppercase before:h-[3px] before:w-[22px] before:rounded-sm before:content-[''] ${colors} ${className}`}
      {...props}
    />
  );
}
