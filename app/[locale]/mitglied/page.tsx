import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Link, redirect } from "@/i18n/navigation";
import { getNextAssembly } from "@/lib/assemblies/next";
import { getMemberEvents } from "@/lib/events/member";
import { getMySituation } from "@/lib/membership/dashboard";
import { getMemberGroupLink } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./actions";
import { MemberEventList } from "./aktivitaeten/MemberEventList";
import { MemberDashboard } from "./MemberDashboard";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MemberArea");
  return { title: t("title"), robots: { index: false } };
}

// Reads the session: only known per request, so it renders inside <Suspense>.
async function MemberContent({ locale }: { locale: string }) {
  // Per visitor: never prerendered (the Supabase client reads the clock and the cookies).
  await connection();
  const t = await getTranslations("MemberArea");
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  // proxy.ts already sends visitors without a session to the sign-in page.
  // Checked again here: a page must never rely on the proxy alone.
  if (!data?.claims) return redirect({ href: "/anmelden", locale });

  const [situation, assembly, board, events, groupLink] = await Promise.all([
    getMySituation(),
    getNextAssembly(),
    supabase.rpc("is_board_member"),
    getMemberEvents(),
    getMemberGroupLink(),
  ]);
  const myEvents = events.filter((event) => event.registered);

  return (
    <>
      <div>
        <h1 className="text-[clamp(26px,3.4vw,34px)]">
          {situation ? t("hello", { name: situation.firstName }) : t("title")}
        </h1>
        <p className="mt-2 text-muted">{t("signedInAs", { email: String(data.claims.email ?? "") })}</p>
      </div>

      <nav aria-label={t("title")}>
        <ul className="flex flex-wrap gap-3">
          {situation && (
            <>
              {/* Nothing to pay before the admission (statute § 5). */}
              {situation.status !== "pending" && situation.status !== "rejected" && (
                <li>
                  <Link href="/mitglied/beitrag" className={buttonClasses()}>
                    {t("feeLink")}
                  </Link>
                </li>
              )}
              <li>
                <Link href="/mitglied/profil" className={buttonClasses()}>
                  {t("profileLink")}
                </Link>
              </li>
              <li>
                <Link href="/mitglied/aktivitaeten" className={buttonClasses()}>
                  {t("eventsLink")}
                </Link>
              </li>
              {/* Card #127: only active and honorary members get a card. */}
              {(situation.status === "active" || situation.status === "honorary") && (
                <li>
                  <Link href="/mitglied/ausweis" className={buttonClasses()}>
                    {t("cardLink")}
                  </Link>
                </li>
              )}
              {/* Card #128: the directory is for members only. */}
              {(situation.status === "active" || situation.status === "dormant" || situation.status === "honorary") && (
                <li>
                  <Link href="/mitglied/verzeichnis" className={buttonClasses()}>
                    {t("directoryLink")}
                  </Link>
                </li>
              )}
              {/* Card #129: volunteering, for admitted members (like the activities). */}
              {situation.status !== "pending" && situation.status !== "rejected" && (
                <li>
                  <Link href="/mitglied/ehrenamt" className={buttonClasses()}>
                    {t("volunteeringLink")}
                  </Link>
                </li>
              )}
              {/* Card #130: expense claims, for admitted members. */}
              {situation.status !== "pending" && situation.status !== "rejected" && (
                <li>
                  <Link href="/mitglied/erstattungen" className={buttonClasses()}>
                    {t("reimbursementsLink")}
                  </Link>
                </li>
              )}
            </>
          )}
          {board.data === true && (
            <li>
              <Link href="/vorstand" className={buttonClasses({ variant: "secondary" })}>
                {t("boardLink")}
              </Link>
            </li>
          )}
        </ul>
      </nav>

      {situation ? (
        <>
          <MemberDashboard situation={situation} assembly={assembly} groupLink={groupLink} />
          <section>
            <h2 className="mb-3 text-xl">{t("events.title")}</h2>
            {myEvents.length > 0 ? <MemberEventList events={myEvents} /> : <p className="text-muted">{t("events.none")}</p>}
          </section>
        </>
      ) : (
        <Alert tone="info">{t("noMember")}</Alert>
      )}
    </>
  );
}

// Member area (card #79, PRD M2): status, right to vote, attendance, next assembly.
export default async function MemberAreaPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("MemberArea");

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Container className="flex flex-col gap-8 py-12">
          <Suspense fallback={<p className="text-muted">{t("loading")}</p>}>
            <MemberContent locale={locale} />
          </Suspense>
          <form action={signOut}>
            <input type="hidden" name="locale" value={locale} />
            <Button type="submit" variant="secondary">
              {t("signOut")}
            </Button>
          </form>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
