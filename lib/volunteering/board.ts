import "server-only";
import { toBerlinLocal } from "@/domain/events/berlinTime";
import { createClient } from "@/lib/supabase/server";
import type { TaskInput, TaskValues } from "@/services/volunteering/taskForm";

// Volunteer tasks as the board manages them (card #129), with the board
// member's own session: the policies decide (whole board, second factor).
// Errors keep only the Postgres code and message, never the data.

type DbError = { code: string; message: string };
function fail(what: string, error: DbError): never {
  throw new Error(`${what} failed: ${error.code} ${error.message}`);
}
function one<T>(relation: unknown): T | null {
  return ((Array.isArray(relation) ? relation[0] : relation) as T | undefined) ?? null;
}

export type BoardTask = {
  id: string;
  title: string; // German, always there
  startsAt: string;
  needed: number;
  taken: number;
  cancelled: boolean;
};

// Newest first.
export async function listBoardTasks(): Promise<BoardTask[]> {
  const supabase = await createClient();
  const [tasks, counts] = await Promise.all([
    supabase.from("volunteer_tasks").select("id, title_de, starts_at, needed, cancelled").order("starts_at", { ascending: false }),
    supabase.rpc("volunteer_task_counts"),
  ]);
  if (tasks.error) fail("volunteer_tasks select", tasks.error);
  if (counts.error) fail("volunteer_task_counts", counts.error);
  const taken = new Map((counts.data as { task_id: string; taken: number }[]).map((row) => [row.task_id, row.taken]));
  return tasks.data.map((row) => ({
    id: row.id,
    title: row.title_de,
    startsAt: row.starts_at,
    needed: row.needed,
    taken: taken.get(row.id) ?? 0,
    cancelled: row.cancelled,
  }));
}

export type TaskDetails = { values: TaskValues; startsAt: string; endsAt: string };

export async function getTask(id: string): Promise<TaskDetails | null> {
  const { data, error } = await (await createClient()).from("volunteer_tasks").select("*").eq("id", id).maybeSingle();
  if (error) fail("volunteer_task select", error);
  if (!data) return null;
  return {
    startsAt: data.starts_at,
    endsAt: data.ends_at,
    values: {
      title_de: data.title_de,
      title_fr: data.title_fr ?? "",
      title_en: data.title_en ?? "",
      note: data.note ?? "",
      location: data.location ?? "",
      starts_at: toBerlinLocal(new Date(data.starts_at)),
      ends_at: toBerlinLocal(new Date(data.ends_at)),
      needed: String(data.needed),
      event_id: data.event_id ?? "",
      cancelled: data.cancelled,
    },
  };
}

export type EventChoice = { id: string; title: string; startsAt: string };

// Activities a task can belong to: those to come, and the one already chosen.
export async function listEventChoices(chosen?: string): Promise<EventChoice[]> {
  const supabase = await createClient();
  let query = supabase.from("events").select("id, title_de, starts_at").order("starts_at");
  query = chosen
    ? query.or(`starts_at.gt.${new Date().toISOString()},id.eq.${chosen}`)
    : query.gt("starts_at", new Date().toISOString());
  const { data, error } = await query;
  if (error) fail("events select", error);
  return data.map((row) => ({ id: row.id, title: row.title_de, startsAt: row.starts_at }));
}

export type Helper = { memberId: string; name: string; email: string; hours: number | null; signedUpAt: string };

// Those who help, in the order they signed up.
export async function getHelpers(taskId: string): Promise<Helper[]> {
  const { data, error } = await (await createClient())
    .from("volunteer_signups")
    .select("member_id, hours, created_at, members(first_name, last_name, email)")
    .eq("task_id", taskId)
    .order("created_at");
  if (error) fail("volunteer_signups select", error);
  return data.map((row) => {
    const member = one<{ first_name: string; last_name: string; email: string }>(row.members);
    return {
      memberId: row.member_id,
      name: member ? `${member.first_name} ${member.last_name}` : "",
      email: member?.email ?? "",
      hours: row.hours === null ? null : Number(row.hours),
      signedUpAt: row.created_at,
    };
  });
}

// Creates the task, or changes it when there is an id. False when the
// database refuses or the task does not exist (any more).
export async function saveTask(id: string | null, task: TaskInput): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = id
    ? await supabase.from("volunteer_tasks").update(task).eq("id", id).select("id")
    : await supabase.from("volunteer_tasks").insert(task).select("id");
  if (error?.code === "42501") return false;
  if (error) fail("volunteer_task save", error);
  return data.length === 1;
}

// A task with helpers is cancelled, not deleted: they must see it.
export async function deleteTask(id: string): Promise<"deleted" | "has_helpers" | "refused"> {
  if ((await getHelpers(id)).length > 0) return "has_helpers";
  const { data, error } = await (await createClient()).from("volunteer_tasks").delete().eq("id", id).select("id");
  if (error) fail("volunteer_task delete", error);
  return data.length === 1 ? "deleted" : "refused";
}

export async function setHours(taskId: string, memberId: string, hours: number | null): Promise<boolean> {
  const { data, error } = await (await createClient())
    .from("volunteer_signups")
    .update({ hours })
    .eq("task_id", taskId)
    .eq("member_id", memberId)
    .select("task_id");
  if (error?.code === "42501") return false;
  if (error) fail("volunteer hours save", error);
  return data.length === 1;
}
