"use client";

import { useId, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { inputClasses } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { contains } from "@/lib/textSearch";
import type { FaqTopic } from "@/services/faq/faqForm";

export type FaqSectionView = { topic: FaqTopic; entries: {
    id: string;
    question: string;
    answer: string;
    // "de" when the German text stands in for a missing translation.
    questionLang?: string;
    answerLang?: string;
  }[];
};

// Questions grouped by topic, each one opens on click (card #126). The server
// renders everything, so the page works without JavaScript; the search only
// hides what does not match.
export function FaqBrowser({ sections }: { sections: FaqSectionView[] }) {
  const t = useTranslations("FaqPage");
  const [query, setQuery] = useState("");
  const searchId = useId();
  const searching = query.trim() !== "";

  const visible = useMemo(
    () =>
      sections
        .map((section) => ({
          ...section,
          entries: section.entries.filter((entry) => contains(`${entry.question}\n${entry.answer}`, query)),
        }))
        .filter((section) => section.entries.length > 0),
    [sections, query],
  );
  const count = visible.reduce((sum, section) => sum + section.entries.length, 0);

  return (
    <div className="flex flex-col gap-6">
      <search className="max-w-xl">
        <label htmlFor={searchId} className="sr-only">
          {t("searchLabel")}
        </label>
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-muted" />
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setQuery("");
            }}
            placeholder={t("searchPlaceholder")}
            className={`${inputClasses} pl-9`}
          />
        </div>
      </search>

      {/* Announced by screen readers after each change of the query. */}
      <p role="status" className={searching ? "flex flex-wrap items-center gap-3 text-muted" : "sr-only"}>
        {searching && (
          <>
            <span>{t("results", { count, query: query.trim() })}</span>
            <Button variant="secondary" size="sm" onClick={() => setQuery("")}>
              {t("clear")}
            </Button>
          </>
        )}
      </p>

      {visible.map((section) => (
        <section key={section.topic} aria-labelledby={`topic-${section.topic}`}>
          <h2 id={`topic-${section.topic}`} className="mb-3 text-[clamp(21px,2.4vw,26px)]">
            {t(`topics.${section.topic}`)}
          </h2>
          <div className="flex flex-col gap-2.5">
            {section.entries.map((entry) => (
              // Open while searching: the match is in sight.
              <details
                key={`${entry.id}-${searching}`}
                open={searching || undefined}
                className="group rounded-card border border-line bg-white shadow-card"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 font-semibold text-ink focus-visible:outline-2 focus-visible:outline-brand-600 [&::-webkit-details-marker]:hidden">
                  <span className="flex flex-col items-start gap-1.5">
                    <span lang={entry.questionLang}>{entry.question}</span>
                    {(entry.questionLang || entry.answerLang) && <Badge>{t("onlyGerman")}</Badge>}
                  </span>
                  <Icon name="chevron-down" className="size-5 flex-none text-muted transition-transform group-open:rotate-180" />
                </summary>
                <div lang={entry.answerLang} className="border-t border-line px-5 py-4 text-[15px] whitespace-pre-line text-ink">
                  {entry.answer}
                </div>
              </details>
            ))}
          </div>
        </section>
      ))}

      {visible.length === 0 && (
        <div className="rounded-panel border border-line bg-white p-6 text-muted">
          {searching ? t("noResults") : t("empty")}
        </div>
      )}
    </div>
  );
}
