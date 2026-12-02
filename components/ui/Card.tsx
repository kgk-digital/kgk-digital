import type { HTMLAttributes } from "react";

export function Card({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-panel border border-line bg-white p-6 shadow-card ${className}`}
      {...props}
    />
  );
}
