"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { accountHrefs, isActive, navLinkClasses, type AccountLink } from "./navItems";

// "Anmelden" for visitors, "Mein Bereich" and "Vorstand" once signed in (card
// #121). Runs in the browser only to mark the active link.
export function AccountLinks({ links }: { links: AccountLink[] }) {
  const t = useTranslations("Nav");
  const pathname = usePathname();

  return links.map((link) => {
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
}
