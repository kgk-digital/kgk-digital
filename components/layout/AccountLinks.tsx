"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { buttonClasses } from "@/components/ui/Button";
import { accountHrefs, isActive, joinHref, navLinkClasses, type AccountLink } from "./navItems";

// "Anmelden" and "Mitglied werden" for visitors, "Mein Bereich" and "Vorstand"
// once signed in (card #121). Runs in the browser only to mark the active link.
export function AccountLinks({ links }: { links: AccountLink[] }) {
  const t = useTranslations("Nav");
  const pathname = usePathname();

  const accountLinks = links.map((link) => {
    const active = isActive(pathname, accountHrefs[link]);
    return (
      <Link
        key={link}
        href={accountHrefs[link]}
        className={navLinkClasses(active)}
        aria-current={active ? "page" : undefined}
      >
        {t(link)}
      </Link>
    );
  });

  // A member does not need the membership form any more.
  if (links.includes("memberArea")) return accountLinks;
  return (
    <>
      {accountLinks}
      <Link
        href={joinHref}
        className={buttonClasses({
          variant: "danger",
          size: "sm",
          className: "mt-1.5 whitespace-nowrap no-underline xl:mt-0 xl:ml-1.5",
        })}
        aria-current={isActive(pathname, joinHref) ? "page" : undefined}
      >
        {t("join")}
      </Link>
    </>
  );
}
