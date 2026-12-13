"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { inputClasses } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import type { StatuteBlock } from "@/lib/content/types";
import { contains, splitMatches } from "@/lib/textSearch";

export type StatuteView = {
  id: string;
  title: string;
  summary: string; // in the visitor's language
  blocks: StatuteBlock[];
};

// Statute with table of contents and search (card #74, prototype "Satzung").
// The server renders every article, so anchors (/satzung#p3) and the text
// work without JavaScript; the search only hides and highlights.
export function StatutesBrowser({ articles }: { articles: StatuteView[] }) {
  const t = useTranslations("StatutesPage");
  const [query, setQuery] = useState("");
  const searchId = useId();
  const searching = query.trim() !== "";

  const visible = useMemo(
    () =>
      articles.filter((article) =>
        contains([article.title, article.summary, ...article.blocks.map((b) => b.text)].join("\n"), query),
      ),
    [articles, query],
  );
  const visibleIds = new Set(visible.map((article) => article.id));

  return (
    <div className="grid gap-7 lg:grid-cols-[270px_1fr]">
      <aside className="self-start rounded-panel border border-line bg-white p-3 shadow-card lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-auto">
        <search>
          <label htmlFor={searchId} className="sr-only">
            {t("searchLabel")}
          </label>
          <div className="relative mb-2.5">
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

        <nav aria-label={t("toc")}>
          {/* The titles are the official German ones. */}
          <ul lang="de">
            {articles.map((article) =>
              visibleIds.has(article.id) ? (
                <li key={article.id}>
                  <a
                    href={`#${article.id}`}
                    className="block rounded-[9px] px-2.5 py-[7px] text-sm text-ink hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-600"
                  >
                    {article.title}
                  </a>
                </li>
              ) : null,
            )}
          </ul>
        </nav>
      </aside>

      <div>
        {/* Announced by screen readers after each change of the query. */}
        <p role="status" className={searching ? "mb-4 flex flex-wrap items-center gap-3 text-muted" : "sr-only"}>
          {searching && (
            <>
              <span>{t("results", { count: visible.length, query: query.trim() })}</span>
              <Button variant="secondary" size="sm" onClick={() => setQuery("")}>
                {t("clear")}
              </Button>
            </>
          )}
        </p>

        {visible.map((article) => (
          <article
            key={article.id}
            id={article.id}
            aria-labelledby={`${article.id}-title`}
            className="mb-[18px] scroll-mt-24 rounded-panel border border-line bg-white px-7 py-6 shadow-card"
          >
            <h2 id={`${article.id}-title`} lang="de" className="text-[clamp(21px,2.4vw,26px)]">
              <Highlight text={article.title} query={query} />
            </h2>
            <div className="mt-1.5 mb-3.5 rounded-card border border-line border-l-4 border-l-brand-600 bg-brand-50 px-4 py-3 text-[14.5px]">
              <b className="text-brand-900">{t("inShort")}:</b> <Highlight text={article.summary} query={query} />
            </div>
            <div lang="de">
              <Blocks blocks={article.blocks} query={query} />
            </div>
          </article>
        ))}

        {visible.length === 0 && (
          <div className="rounded-panel border border-line bg-white p-6 text-muted">{t("noResults")}</div>
        )}
      </div>
    </div>
  );
}

// Consecutive "li" blocks form one list, as in the prototype.
function Blocks({ blocks, query }: { blocks: StatuteBlock[]; query: string }) {
  const out: ReactNode[] = [];
  let items: ReactNode[] = [];
  const flush = () => {
    if (items.length) {
      out.push(
        <ul key={`ul-${out.length}`} className="my-1.5 list-disc space-y-1 pl-6">
          {items}
        </ul>,
      );
      items = [];
    }
  };

  blocks.forEach((block, index) => {
    const content = <Highlight text={block.text} query={query} />;
    if (block.type === "li") {
      items.push(<li key={index}>{content}</li>);
      return;
    }
    flush();
    if (block.type === "h3")
      out.push(
        <h3 key={index} className="mt-[18px] mb-1.5 text-base text-brand-600">
          {content}
        </h3>,
      );
    else if (block.type === "h4")
      out.push(
        <h4 key={index} className="mt-3.5 mb-1 font-sans text-[15px] font-bold text-brand-900">
          {content}
        </h4>,
      );
    else
      out.push(
        <p key={index} className="my-1.5">
          {content}
        </p>,
      );
  });
  flush();
  return <>{out}</>;
}

function Highlight({ text, query }: { text: string; query: string }) {
  return (
    <>
      {splitMatches(text, query).map((part, index) =>
        part.match ? (
          <mark key={index} className="rounded-[3px] bg-[#ffe8a3] px-px text-inherit">
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )}
    </>
  );
}
