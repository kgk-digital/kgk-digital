import type { HTMLAttributes } from "react";

// Centers the content with the same max width as the prototype (.wrap).
export function Container({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`mx-auto w-full max-w-[1200px] px-6 ${className}`} {...props} />;
}
