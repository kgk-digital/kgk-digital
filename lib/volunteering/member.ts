import "server-only";
import { fiscalYearOf } from "@/domain/rules/fiscalYear";
import { FISCAL_YEAR_START_MONTH, todayInBerlin } from "@/lib/fees/today";
import { createClient } from "@/lib/supabase/server";

// Volunteer tasks as a member sees them (card #129), with their own session:
// tasks for admitted members, and only their own signups.

type DbError = { code: string; message: string };
function fail(what: string, error: DbError): never {
  throw new Error(`${what} failed: ${error.code} ${error.message}`);
}
function one<T>(relation: unknown): T | null {
  return ((Array.isArray(relation) ? relation[0] : relation) as T | undefined) ?? null;
}

export type MemberTask = {
  id: string;
  title: { de: string; fr: string | null; en: string | null };
  event: { de: string; fr: string | null; en: string | null } | null;
  note: string | null;
  location: string | null;
  startsAt: string;
  endsAt: string;
  placesLeft: number;
  cancelled: boolean;
  signedUp: boolean;
};

// Tasks to come, soonest first. A cancelled one only stays for its helpers.
export async function getMemberTasks(): Promise<MemberTask[]> {
  const supabase = await createClient();
  const { data: memberId, error: memberError } = await supabase.rpc("current_member_id");
  if (memberError) fail("current_member_id", memberError);
  if (!memberId) return [];

  const [tasks, counts, mine] = await Promise.all([
    supabase
      .from("volunteer_tasks")
      .select("id, title_de, title_fr, title_en, note, location, starts_at, ends_at, needed, cancelled, events(title_de, title_fr, title_en)")
      .gt("starts_at", new Date().toISOString())
      .order("starts_at"),
    supabase.rpc("volunteer_task_counts"),
    // The board sees every signup: name the own ones.
    supabase.from("volunteer_signups").select("task_id").eq("member_id", memberId),
  ]);
  if (tasks.error) fail("volunteer_tasks select", tasks.error);
  if (counts.error) fail("volunteer_task_counts", counts.error);
  if (mine.error) fail("volunteer_signups select", mine.error);

  const taken = new Map((counts.data as { task_id: string; taken: number }[]).map((row) => [row.task_id, row.taken]));
  const signedUp = new Set(mine.data.map((row) => row.task_id));
  return tasks.data
    .map((row) => {
      const event = one<{ title_de: string; title_fr: string | null; title_en: string | null }>(row.events);
      return {
        id: row.id,
        title: { de: row.title_de, fr: row.title_fr, en: row.title_en },
        event: event ? { de: event.title_de, fr: event.title_fr, en: event.title_en } : null,
        note: row.note,
        location: row.location,
        startsAt: row.starts_at,
        endsAt: row.ends_at,
        placesLeft: Math.max(0, row.needed - (taken.get(row.id) ?? 0)),
        cancelled: row.cancelled,
        signedUp: signedUp.has(row.id),
      };
    })
    .filter((task) => !task.cancelled || task.signedUp);
}

export type HoursByYear = { fiscalYear: number; hours: number; tasks: number };

// Hours the board recorded for the member, per fiscal year, newest first
// (useful for certificates).
export async function getMyHours(): Promise<HoursByYear[]> {
  const supabase = await createClient();
  const { data: memberId, error: memberError } = await supabase.rpc("current_member_id");
  if (memberError) fail("current_member_id", memberError);
  if (!memberId) return [];

  const { data, error } = await supabase
    .from("volunteer_signups")
    .select("hours, volunteer_tasks(starts_at)")
    .eq("member_id", memberId)
    .not("hours", "is", null);
  if (error) fail("volunteer_signups select", error);

  const years = new Map<number, HoursByYear>();
  for (const row of data) {
    const task = one<{ starts_at: string }>(row.volunteer_tasks);
    if (!task) continue;
    const day = todayInBerlin(new Date(task.starts_at));
    const fiscalYear = fiscalYearOf(day, { fiscalYearStartMonth: FISCAL_YEAR_START_MONTH });
    const year = years.get(fiscalYear) ?? { fiscalYear, hours: 0, tasks: 0 };
    year.hours += Number(row.hours);
    year.tasks += 1;
    years.set(fiscalYear, year);
  }
  return [...years.values()].sort((a, b) => b.fiscalYear - a.fiscalYear);
}

export type SignUpResult = "signed_up" | "not_member" | "not_found" | "closed" | "full";

export async function signUpForTask(taskId: string): Promise<SignUpResult> {
  const { data, error } = await (await createClient()).rpc("volunteer_sign_up", { p_task_id: taskId });
  if (error) fail("volunteer_sign_up", error);
  return data as SignUpResult;
}

// False when there was nothing to sign off from, or the task has started.
export async function signOffFromTask(taskId: string): Promise<boolean> {
  const { data, error } = await (await createClient()).rpc("volunteer_sign_off", { p_task_id: taskId });
  if (error) fail("volunteer_sign_off", error);
  return data === true;
}
