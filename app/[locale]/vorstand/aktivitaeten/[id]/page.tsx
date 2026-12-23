import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { z } from "zod";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { Table } from "@/components/ui/Table";
import { getEventValues, getParticipants } from "@/lib/events/board";
import { BoardPage } from "../../BoardPage";
import { requireEventManager } from "../access";
import { DeleteEvent, EventForm } from "../EventForm";
import { RemoveGuest } from "./RemoveGuest";

type Params = Promise<{ locale: string; id: string }>;

// The address is only known per request, and the menu of the site reads it: no
// placeholder to prepare at build time.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardEvents");
  return { title: t("edit"), robots: { index: false } };
}

// The id is only known per request, so it is read inside <Suspense>.
async function EditEvent({ params }: { params: Params }) {
  const { locale, id } = await params;
  await requireEventManager(locale);
  const t = await getTranslations("BoardEvents");
  const format = await getFormatter();

  const event = z.uuid().safeParse(id).success ? await getEventValues(id) : null;
  if (!event) return <Alert tone="error">{t("notFound")}</Alert>;
  const participants = await getParticipants(id);

  return (
    <>
      <Card className="max-w-3xl">
        <EventForm id={id} event={event} />
      </Card>

      <section>
        <h2 className="mb-3 text-xl">{t("participants.title", { count: participants.length })}</h2>
        {participants.length === 0 ? (
          <p className="text-muted">{t("participants.none")}</p>
        ) : (
          <Table>
            <thead>
              <tr>
                <th scope="col">{t("participants.name")}</th>
                <th scope="col">{t("participants.email")}</th>
                <th scope="col">{t("participants.since")}</th>
                <th scope="col"><span className="sr-only">{t("participants.actions")}</span></th>
              </tr>
            </thead>
            <tbody>
              {participants.map((person) => (
                <tr key={person.id}>
                  <td>{person.isGuest ? t("participants.guest", { name: person.name }) : person.name}</td>
                  <td>{person.email}</td>
                  <td>{format.dateTime(new Date(person.registeredAt), { dateStyle: "medium", timeZone: "Europe/Berlin" })}</td>
                  {/* Members sign off themselves in their area. */}
                  <td>{person.isGuest && <RemoveGuest registrationId={person.id} name={person.name} />}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </section>

      <section className="max-w-3xl">
        <h2 className="mb-3 text-xl">{t("delete.title")}</h2>
        <DeleteEvent id={id} />
      </section>
    </>
  );
}

export default async function EditEventPage({ params }: { params: Params }) {
  const t = await getTranslations("BoardEvents");
  return (
    <BoardPage back="/vorstand/aktivitaeten" backLabel={t("title")} title={t("edit")}>
      <EditEvent params={params} />
    </BoardPage>
  );
}
