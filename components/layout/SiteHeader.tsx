import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { AccountMenu } from "./AccountMenu";
import { MainNav } from "./MainNav";
import logo from "@/public/logo.png";

// Header of the public pages (card #68), like the prototype: logo + name on the left,
// navigation on the right, sticky at the top while scrolling.
// Server component: only MainNav (menu state, active link) runs in the browser.
export function SiteHeader() {
  const t = useTranslations("Header");

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur-md print:hidden">
      <div className="relative mx-auto flex min-h-[72px] w-full max-w-[1280px] items-center gap-3.5 px-4 sm:px-6">
        {/* min-w-0: on a phone the name may shrink (tagline on 2 lines) so the menu button stays visible. */}
        <Link href="/" className="flex min-w-0 items-center gap-3 no-underline xl:flex-none">
          {/* alt="": the name next to it already says what the link is. */}
          <Image src={logo} alt="" width={46} height={45} priority className="flex-none" />
          <span className="min-w-0">
            <span className="block font-serif text-lg leading-tight font-bold text-brand-900">
              {t("name")}
            </span>
            {/* Hidden when the navigation is on one line: brand + 8 links + switcher
                do not fit in 1200px with it (French needs ~1270px). */}
            <span className="block text-[11.5px] leading-snug text-muted xl:hidden">
              {t("tagline")}
            </span>
          </span>
        </Link>

        <MainNav account={<AccountMenu />} />
      </div>
    </header>
  );
}
