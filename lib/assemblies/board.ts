import "server-only";
import { toBerlinLocal } from "@/domain/events/berlinTime";
import { fiscalYearOf, type MemberStatus } from "@/domain/rules";
import { todayInBerlin } from "@/lib/dates";
import { getRules } from "@/lib/rules";
import { createClient } from "@/lib/supabase/server";
import type { AssemblyInput, AssemblyValues } from "@/services/assemblies/assemblyForm";
import type { Attendee, AttendanceStatus, VotingRight } from "@/services/assemblies/summary";

// Assemblies as the chair and the secretary general manage them (cards #90 and
// #91), with their own session. Errors keep only the Postgres code and message.

type DbError = { code: string; message: string };
function fail(what: string, error: DbError): never {
  throw new Error(`${what} failed: ${error.code} ${error.message}`);
}
function code(relation: unknown): string {
  return ((Array.isArray(relation) ? relation[0] : relation) as { code: string } | undefined)?.code ?? "";
}

export type AssemblyStatus = "scheduled" | "in_progress" | "closed" | "cancelled";

export async function canManageAssemblies(): Promise<boolean> {
  const { data, error } = await (await createClient()).rpc("has_board_role", { role_codes: ["president", "secretary"] });
  if (error) fail("has_board_role", error);
  return data === true;
}

export type AssemblyRow = { id: string; title: string; heldAt: string; status: AssemblyStatus; invitationSentAt: string | null };

// Latest first.
export async function listAssemblies(): Promise<AssemblyRow[]> {
  const { data, error } = await (await createClient())
    .from("assemblies")
    .select("id, title_de, held_at, invitation_sent_at, assembly_statuses(code)")
    .order("held_at", { ascending: false });
  if (error) fail("assemblies select", error);
  return data.map((row) => ({
    id: row.id,
    title: row.title_de,
    heldAt: row.held_at,
    status: code(row.assembly_statuses) as AssemblyStatus,
    invitationSentAt: row.invitation_sent_at,
  }));
}

export type AssemblyDetails = {
  id: string;
  values: AssemblyValues;
  heldAt: string;
  status: AssemblyStatus;
  fiscalYear: number;
  invitationSentAt: string | null;
  memberCount: number | null; // kept when the assembly is closed
  repeatsId: string | null; // the first assembly, when this is the second one
  repeatedById: string | null; // the second assembly, when there is one
};

export async function getAssembly(id: string): Promise<AssemblyDetails | null> {
  const supabase = await createClient();
  const [{ data, error }, repeat] = await Promise.all([
    supabase.from("assemblies").select("*, assembly_types(code), assembly_statuses(code)").eq("id", id).maybeSingle(),
    supabase.from("assemblies").select("id").eq("repeats_assembly_id", id).maybeSingle(),
  ]);
  if (error) fail("assembly select", error);
  if (repeat.error) fail("second assembly select", repeat.error);
  if (!data) return null;
  return {
    id: data.id,
    values: {
      type: code(data.assembly_types),
      held_at: toBerlinLocal(new Date(data.held_at)),
      location: data.location ?? "",
      title_de: data.title_de,
      title_fr: data.title_fr ?? "",
      title_en: data.title_en ?? "",
      agenda_de: data.agenda_de,
      agenda_fr: data.agenda_fr ?? "",
      agenda_en: data.agenda_en ?? "",
      is_election_or_statutes: data.is_election_or_statutes,
    },
    heldAt: data.held_at,
    status: code(data.assembly_statuses) as AssemblyStatus,
    fiscalYear: data.fiscal_year,
    invitationSentAt: data.invitation_sent_at,
    memberCount: data.member_count,
    repeatsId: data.repeats_assembly_id,
    repeatedById: repeat.data?.id ?? null,
  };
}

// Creates an assembly, or changes it as long as nobody is invited. Gives the
// id, or null when the database refuses.
export async function saveAssembly(
  id: string | null,
  { type, ...assembly }: AssemblyInput,
  repeatsId: string | null,
): Promise<string | null> {
  const supabase = await createClient();
  const [types, statuses, rules] = await Promise.all([
    supabase.from("assembly_types").select("id").eq("code", type).single(),
    supabase.from("assembly_statuses").select("id").eq("code", "scheduled").single(),
    getRules(),
  ]);
  if (types.error) fail("assembly type lookup", types.error);
  if (statuses.error) fail("assembly status lookup", statuses.error);

  const row = {
    ...assembly,
    type_id: types.data.id,
    fiscal_year: fiscalYearOf(todayInBerlin(new Date(assembly.held_at)), rules),
  };
  const { data, error } = id
    ? await supabase
        .from("assemblies")
        .update(row)
        .eq("id", id)
        .eq("status_id", statuses.data.id)
        // What was sent to the members stays as it was sent.
        .is("invitation_sent_at", null)
        .select("id")
    : await supabase
        .from("assemblies")
        .insert({ ...row, status_id: statuses.data.id, repeats_assembly_id: repeatsId })
        .select("id");
  if (error?.code === "42501") return null;
  if (error) fail("assembly save", error);
  return data[0]?.id ?? null;
}

// Members of that fiscal year, sorted by name, with their attendance and their
// right to vote on the day (kept as it was once the assembly is closed).
export async function getAttendees(assembly: AssemblyDetails): Promise<Attendee[]> {
  const supabase = await createClient();
  const [members, rights, attendance] = await Promise.all([
    supabase.from("members").select("id, first_name, last_name").order("last_name").order("first_name"),
    supabase.rpc("voting_rights", { for_fiscal_year: assembly.fiscalYear, before_time: assembly.heldAt }),
    supabase
      .from("attendance")
      .select("member_id, proxy_member_id, had_vote, attendance_statuses(code)")
      .eq("assembly_id", assembly.id),
  ]);
  if (members.error) fail("members select", members.error);
  if (rights.error) fail("voting_rights", rights.error);
  if (attendance.error) fail("attendance select", attendance.error);

  type Right = { member_id: string; status: MemberStatus | null; voting_right: VotingRight };
  const rightOf = new Map((rights.data as Right[]).map((row) => [row.member_id, row]));
  const recorded = new Map(attendance.data.map((row) => [row.member_id, row]));

  return members.data.flatMap((member) => {
    const right = rightOf.get(member.id);
    const line = recorded.get(member.id);
    const isMember = right && ["active", "dormant", "honorary"].includes(right.status ?? "");
    // Once closed, those on the list stay on it whatever happens later.
    if (!line && (!isMember || assembly.status === "closed")) return [];

    const now = right?.voting_right ?? "not_active";
    const votingRight: VotingRight =
      line?.had_vote === true ? "allowed"
      // Paid since then: the fee was missing on the day.
      : line?.had_vote === false && now === "allowed" ? "not_active"
      : now;
    return {
      id: member.id,
      name: `${member.first_name} ${member.last_name}`,
      votingRight,
      status: line ? (code(line.attendance_statuses) as AttendanceStatus) : null,
      proxyId: line?.proxy_member_id ?? null,
    };
  });
}

export type InvitationResult = "sent" | "too_late" | "not_possible" | "forbidden";
export async function sendInvitation(id: string, late: boolean): Promise<InvitationResult> {
  const { data, error } = await (await createClient()).rpc("send_assembly_invitation", { p_assembly_id: id, p_late: late });
  if (error?.code === "42501") return "forbidden";
  if (error) fail("send_assembly_invitation", error);
  return data as InvitationResult;
}

export async function getInvitationQueue(id: string): Promise<{ waiting: number; failed: number }> {
  const { data, error } = await (await createClient())
    .rpc("assembly_invitation_queue", { p_assembly_id: id })
    .single<{ waiting: number; failed: number }>();
  if (error) fail("assembly_invitation_queue", error);
  return data;
}

export type AttendanceEntry = { member: string; status: AttendanceStatus; proxy: string | null };
export type AttendanceResult =
  | "saved" | "not_open" | "invalid" | "proxy_of_present" | "proxy_absent" | "too_many_proxies" | "forbidden";
export async function recordAttendance(id: string, entries: AttendanceEntry[]): Promise<AttendanceResult> {
  const { data, error } = await (await createClient()).rpc("record_attendance", { p_assembly_id: id, p_entries: entries });
  if (error?.code === "42501") return "forbidden";
  if (error) fail("record_attendance", error);
  return data as AttendanceResult;
}

export type AssemblyAction = "close" | "reopen" | "cancel";
export type ChangeResult = "done" | "not_possible" | "no_attendance" | "forbidden";
export async function changeAssembly(id: string, action: AssemblyAction): Promise<ChangeResult> {
  const { data, error } = await (await createClient()).rpc("change_assembly", { p_assembly_id: id, p_action: action });
  if (error?.code === "42501") return "forbidden";
  if (error) fail("change_assembly", error);
  return data as ChangeResult;
}
