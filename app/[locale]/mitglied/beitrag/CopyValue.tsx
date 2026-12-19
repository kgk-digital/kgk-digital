"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

// One line of the bank details with a copy button (specs § 8: each field
// copyable). The value stays selectable for browsers without the clipboard API.
export function CopyValue({ label, value, copyText }: { label: string; value: string; copyText?: string }) {
  const t = useTranslations("MemberFee");
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(copyText ?? value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard (old browser, http): the member selects the text by hand.
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line py-2.5 last:border-b-0">
      <dt className="text-[13.5px] text-muted">{label}</dt>
      <dd className="flex items-center gap-3">
        <span className="font-mono text-[14.5px] select-all">{value}</span>
        <button
          type="button"
          onClick={copy}
          className="rounded-field border border-line-strong px-2 py-1 text-[12.5px] font-semibold text-brand-900 hover:bg-brand-50"
          aria-label={t("copyLabel", { field: label })}
        >
          <span aria-live="polite">{copied ? t("copied") : t("copy")}</span>
        </button>
      </dd>
    </div>
  );
}
