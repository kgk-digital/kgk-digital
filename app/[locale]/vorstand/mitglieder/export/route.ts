import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { NextResponse, type NextRequest } from "next/server";
import { filterRegister, parseStatusFilter } from "@/domain/membership/register";
import { routing } from "@/i18n/routing";
import { toCsv } from "@/lib/csv";
import { boardAccess, canSeeContactDetails, getContactDetails, getRegister } from "@/lib/membership/register";

// CSV export of the register (card #86, PRD B3), with the status filter of the
// page. Phone and address only for chair, secretary and treasurer.
export async function GET(request: NextRequest, { params }: { params: Promise<{ locale: string }> }) {
  const { locale: requested } = await params;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;

  // proxy.ts already checks this: never rely on the proxy alone.
  const access = await boardAccess();
  if (access !== "ok") return NextResponse.redirect(new URL(`/${locale}${access}`, request.url));

  const status = parseStatusFilter(request.nextUrl.searchParams.get("status"));
  const members = filterRegister(await getRegister(), { status });
  const contacts = (await canSeeContactDetails()) ? await getContactDetails() : null;

  const t = await getTranslations({ locale, namespace: "MemberRegister" });
  const header = [
    t("lastName"), t("firstName"), t("email"), t("status"), t("feeCategory"), t("joined"),
    ...(contacts ? [t("phone"), t("address")] : []),
  ];
  const rows = members.map((member) => {
    const contact = contacts?.get(member.id);
    return [
      member.lastName,
      member.firstName,
      member.email,
      t(`statuses.${member.status ?? "later"}`),
      t(`feeCategories.${member.feeCategory}`),
      t("fiscalYear", { start: String(member.joinedFiscalYear), end: String(member.joinedFiscalYear + 1).slice(-2) }),
      ...(contacts ? [contact?.phone ?? "", contact?.address ?? ""] : []),
    ];
  });

  return new NextResponse(toCsv([header, ...rows]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="kgk-mitglieder${status === "all" ? "" : `-${status}`}.csv"`,
      // Personal data: kept by no cache.
      "Cache-Control": "private, no-store",
    },
  });
}
