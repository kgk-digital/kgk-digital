import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { joinHref, legalItems } from "./navItems";
import logo from "@/public/logo.png";

// Footer of the public pages (card #68), like the prototype: dark green,
// 4 columns (association, links, links, contact), then the legal line with
// the register entry and the Impressum / Datenschutz links.
// Server component: no state, nothing runs in the browser.
export function SiteFooter() {
  const t = useTranslations("Footer");
  const nav = useTranslations("Nav");
  const header = useTranslations("Header");

  const columns = [
    {
      title: t("association"),
      links: [
        { href: "/verein", label: nav("about") },
        { href: "/satzung", label: t("readStatutes") },
        { href: "/neuigkeiten", label: nav("news") },
      ],
    },
    {
      title: t("getInvolved"),
      links: [
        { href: "/aktivitaeten", label: t("calendar") },
        { href: joinHref, label: nav("join") },
        { href: "/ankommen", label: t("newcomers") },
        { href: "/faq", label: t("faq") },
        { href: "/spenden", label: t("donate") },
      ],
    },
  ];

  const linkClass = "text-white no-underline hover:underline";

  return (
    <footer className="bg-brand-900 text-sm text-white/80 print:hidden">
      <div className="mx-auto w-full max-w-[1200px] px-4 pt-14 pb-7 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="mb-3 flex items-center gap-2.5">
              {/* alt="": the name next to it already says what it is. */}
              <Image src={logo} alt="" width={44} height={44} className="rounded-full bg-white object-contain p-0.5" />
              <span className="font-serif text-lg font-bold text-white">{header("name")}</span>
            </div>
            <p className="max-w-xs">{t("description")}</p>
          </div>

          {columns.map((column) => (
            <div key={column.title}>
              <h2 className="mb-2 text-base font-semibold text-white">{column.title}</h2>
              <ul className="space-y-1.5">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={linkClass}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <h2 className="mb-2 text-base font-semibold text-white">{nav("contact")}</h2>
            <ul className="space-y-1.5">
              <li>
                <Link href="/kontakt" className={linkClass}>
                  {t("writeToUs")}
                </Link>
              </li>
              {/* Same text in every language: each name is written in its own language. */}
              <li>Deutsch · Français · English</li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-between gap-x-6 gap-y-2 border-t border-white/15 pt-4.5 text-[12.5px] text-white/65">
          {/* Official name and register entry: German in every language (legal data). */}
          <p>Kamerunische Gemeinschaft in Kaiserslautern e.V. · Vereinsregister VR 30581 · Amtsgericht Kaiserslautern</p>
          <nav aria-label={t("legalLabel")}>
            <ul className="flex gap-4">
              {legalItems.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={linkClass}>
                    {t(item.key)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
