import type { HTMLAttributes } from "react";
import { toneClasses } from "./Badge";

type AlertTone = "success" | "info" | "warning" | "error";

const alertTones: Record<AlertTone, string> = {
  success: toneClasses.green,
  info: toneClasses.blue,
  warning: toneClasses.yellow,
  error: toneClasses.red,
};

type AlertProps = HTMLAttributes<HTMLDivElement> & { tone?: AlertTone };

export function Alert({ tone = "info", className = "", ...props }: AlertProps) {
  return (
    <div
      // "alert": screen readers announce it immediately. "status": announced politely.
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-card border border-current/20 px-4 py-3 text-[14.5px] ${alertTones[tone]} ${className}`}
      {...props}
    />
  );
}
