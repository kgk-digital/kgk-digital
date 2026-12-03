import type { TableHTMLAttributes } from "react";

// th and td are styled from the parent table, so pages can write
// plain <thead>, <tr>, <th> and <td> without any class.
const tableClasses =
  "w-full border-collapse " +
  "[&_th]:whitespace-nowrap [&_th]:border-b [&_th]:border-line [&_th]:bg-brand-50 " +
  "[&_th]:px-3 [&_th]:py-2.5 [&_th]:text-left [&_th]:text-[13px] [&_th]:font-bold " +
  "[&_th]:uppercase [&_th]:tracking-wide [&_th]:text-brand-900 " +
  "[&_td]:border-b [&_td]:border-line [&_td]:px-3 [&_td]:py-2.5 [&_td]:align-top " +
  "[&_td]:text-[14.5px] [&_tr:last-child_td]:border-b-0";

export function Table({ className = "", ...props }: TableHTMLAttributes<HTMLTableElement>) {
  return (
    // overflow-x-auto: on a phone, a wide table scrolls instead of breaking the page.
    <div className="overflow-x-auto rounded-card border border-line bg-white">
      <table className={`${tableClasses} ${className}`} {...props} />
    </div>
  );
}
