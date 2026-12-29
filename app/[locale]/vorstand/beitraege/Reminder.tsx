"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button, buttonClasses } from "@/components/ui/Button";
import { inputClasses } from "@/components/ui/Field";

export type ReminderText = { locale: string; language: string; subject: string; body: string };

// Reminder for one member (card #87, PRD B4): the treasurer picks the language,
// reads the text, then copies it (WhatsApp) or opens it in her mail program.
// Nothing is sent by the app: automatic reminders are phase 2 (T1).
export function Reminder({ memberId, name, email, texts }: { memberId: string; name: string; email: string; texts: ReminderText[] }) {
  const t = useTranslations("BoardFees");
  const [locale, setLocale] = useState(texts[0].locale);
  const [copied, setCopied] = useState(false);
  const text = texts.find((item) => item.locale === locale) ?? texts[0];

  async function copy() {
    try {
      await navigator.clipboard.writeText(text.body);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard (old browser, http): the text can be selected by hand.
    }
  }

  return (
    <details>
      {/* No aria-label: the visible text must stay part of the accessible name
          (WCAG 2.5.3, voice control). Screen readers also hear the name. */}
      <summary className="cursor-pointer text-[14.5px] font-semibold text-brand-600">
        {t("reminder")}
        <span className="sr-only">: {name}</span>
      </summary>
      <div className="mt-3 flex flex-col gap-3">
        <label htmlFor={`language-${memberId}`} className="text-[13.5px] font-medium text-muted">
          {t("reminderLanguage")}
        </label>
        <select
          id={`language-${memberId}`}
          value={locale}
          onChange={(event) => setLocale(event.target.value)}
          className={inputClasses}
        >
          {texts.map((item) => (
            <option key={item.locale} value={item.locale}>
              {item.language}
            </option>
          ))}
        </select>
        <p lang={text.locale} className="rounded-field bg-brand-50 p-3 text-[14.5px] whitespace-pre-line select-all">
          {text.body}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button size="sm" onClick={copy}>
            <span aria-live="polite">{copied ? t("copied") : t("copy")}</span>
          </Button>
          <a
            href={`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(text.subject)}&body=${encodeURIComponent(text.body)}`}
            className={buttonClasses({ variant: "secondary", size: "sm" })}
          >
            {t("openMail")}
          </a>
        </div>
      </div>
    </details>
  );
}
