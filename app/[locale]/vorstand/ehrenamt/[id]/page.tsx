import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { z } from "zod";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { Table } from "@/components/ui/Table";
import { getHelpers, getTask, listEventChoices } from "@/lib/volunteering/board";
import { taskHours } from "@/services/volunteering/taskForm";
import { BoardPage } from "../../BoardPage";
import { requireTaskManager } from "../access";
import { HoursForm } from "../HoursForm";
import { DeleteTask, TaskForm } from "../TaskForm";

type Params = Promise<{ locale: string; id: string }>;

// The address is only known per request, and the menu of the site reads it: no
// placeholder to prepare at build time.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardVolunteering");
  return { title: t("edit"), robots: { index: false } };
}

async function EditTask({ params }: { params: Params }) {
  const { locale, id } = await params;
  await requireTaskManager(locale);
  const t = await getTranslations("BoardVolunteering");
  const format = await getFormatter();

  const task = z.uuid().safeParse(id).success ? await getTask(id) : null;
  if (!task) return <Alert tone="error">{t("notFound")}</Alert>;
  const [helpers, events] = await Promise.all([getHelpers(id), listEventChoices(task.values.event_id || undefined)]);
  const suggested = taskHours(task.startsAt, task.endsAt);
  const started = new Date(task.startsAt) <= new Date();

  return (
    <>
      <Card className="max-w-3xl">
        <TaskForm id={id} task={task.values} events={events} />
      </Card>

      <section>
        <h2 className="mb-3 text-xl">{t("helpers.title", { count: helpers.length })}</h2>
        {helpers.length === 0 ? (
          <p className="text-muted">{t("helpers.none")}</p>
        ) : (
          <>
            <p className="mb-3 text-muted">{t(started ? "helpers.hoursHint" : "helpers.hoursLater")}</p>
            <Table>
              <thead>
                <tr>
                  <th scope="col">{t("helpers.name")}</th>
                  <th scope="col">{t("helpers.email")}</th>
                  <th scope="col">{t("helpers.since")}</th>
                  {started && <th scope="col">{t("helpers.hours")}</th>}
                </tr>
              </thead>
              <tbody>
                {helpers.map((helper) => (
                  <tr key={helper.memberId}>
                    <td>{helper.name}</td>
                    <td>
                      <a href={`mailto:${helper.email}`} className="text-brand-600 underline">{helper.email}</a>
                    </td>
                    <td>{format.dateTime(new Date(helper.signedUpAt), { dateStyle: "medium", timeZone: "Europe/Berlin" })}</td>
                    {started && (
                      <td>
                        <HoursForm
                          taskId={id}
                          memberId={helper.memberId}
                          name={helper.name}
                          hours={helper.hours}
                          suggested={suggested}
                        />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </Table>
          </>
        )}
      </section>

      {helpers.length === 0 && (
        <section className="max-w-3xl">
          <h2 className="mb-3 text-xl">{t("delete.title")}</h2>
          <DeleteTask id={id} />
        </section>
      )}
    </>
  );
}

export default async function EditTaskPage({ params }: { params: Params }) {
  const t = await getTranslations("BoardVolunteering");
  return (
    <BoardPage back="/vorstand/ehrenamt" backLabel={t("title")} title={t("edit")}>
      <EditTask params={params} />
    </BoardPage>
  );
}
