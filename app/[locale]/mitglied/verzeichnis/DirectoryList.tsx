"use client";

import { useId, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { inputClasses } from "@/components/ui/Field";
import { contains } from "@/lib/textSearch";
import type { DirectoryPerson } from "@/lib/membership/directory";

// The members who agreed to appear (card #128), with a search by name, city,
// occupation and "can help with".
export function DirectoryList({ people }: { people: DirectoryPerson[] }) {
  const t = useTranslations("MemberDirectory.list");
  const [query, setQuery] = useState("");
  const searchId = useId();

  const visible = useMemo(
    () =>
      people.filter((person) =>
        contains(
          [person.firstName, person.lastName, person.city, person.occupation, person.canHelpWith].filter(Boolean).join("\n"),
          query,
        ),
      ),
    [people, query],
  );

  if (people.length === 0) return <p className="text-muted">{t("empty")}</p>;

  return (
    <div className="flex flex-col gap-5">
      <search className="max-w-xl">
        <label htmlFor={searchId} className="text-[13.5px] font-medium text-muted">
          {t("search")}
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("searchPlaceholder")}
          className={`${inputClasses} mt-1.5`}
        />
      </search>
      <p role="status" className="text-[14px] text-muted">
        {t("count", { count: visible.length })}
      </p>
      <ul className="grid gap-4 sm:grid-cols-2">
        {visible.map((person) => (
          <li key={person.id} className="rounded-card border border-line bg-white p-5 shadow-card">
            <p className="text-lg font-semibold text-ink">
              {person.firstName} {person.lastName}
            </p>
            {(person.city || person.occupation) && (
              <p className="mt-0.5 text-[14.5px] text-muted">{[person.occupation, person.city].filter(Boolean).join(" · ")}</p>
            )}
            {person.canHelpWith && (
              <p className="mt-3 text-[14.5px]">
                <span className="font-semibold">{t("canHelpWith")}</span> {person.canHelpWith}
              </p>
            )}
            {(person.email || person.phone) && (
              <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[14.5px]">
                {person.email && (
                  <a href={`mailto:${person.email}`} className="text-brand-600 underline">
                    {person.email}
                  </a>
                )}
                {person.phone && (
                  <a href={`tel:${person.phone.replace(/[^\d+]/g, "")}`} className="text-brand-600 underline">
                    {person.phone}
                  </a>
                )}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
