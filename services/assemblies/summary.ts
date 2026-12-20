import { quorum, type Rules } from "../../domain/rules";

// Quorum and voters of one assembly (cards #90 and #91, statute § 6.1 and § 9).

export type AttendanceStatus = "present" | "excused" | "absent";
export type VotingRight = "allowed" | "not_active" | "honorary" | "low_attendance";

export type Attendee = {
  id: string;
  name: string;
  // Right to vote on the day of the assembly.
  votingRight: VotingRight;
  status: AttendanceStatus | null; // null: nothing recorded yet
  proxyId: string | null; // member who votes for this one
};

export type Voter = { id: string; name: string; representedBy: string | null };

export type AssemblySummary = {
  present: number;
  represented: number;
  counted: number; // for the quorum: present and represented
  required: number; // members who must be there, 0 for a second assembly
  quorate: boolean;
  voters: Voter[];
  // In the room without a vote, with the reason.
  withoutVote: { id: string; name: string; reason: Exclude<VotingRight, "allowed"> }[];
};

export function summarizeAssembly(
  attendees: Attendee[],
  assembly: { memberCount: number; isElectionOrStatutes: boolean; isRepeat: boolean },
  rules: Pick<Rules, "quorumOrdinary" | "quorumElection">,
): AssemblySummary {
  const present = new Map(attendees.filter((member) => member.status === "present").map((member) => [member.id, member]));
  // A proxy only counts when its holder is in the room.
  const holderOf = (member: Attendee) =>
    member.status !== "present" && member.proxyId ? (present.get(member.proxyId) ?? null) : null;

  // Represented members count as present (§ 6.1 g, answer of the client on
  // 20.12.2026). A second assembly decides whatever the number of members.
  const required = assembly.isRepeat
    ? 0
    : quorum(assembly.memberCount, assembly.isElectionOrStatutes ? "election" : "ordinary", rules);

  const voters: Voter[] = [];
  const withoutVote: AssemblySummary["withoutVote"] = [];
  let represented = 0;
  for (const member of attendees) {
    const holder = holderOf(member);
    if (holder) represented++;
    if (member.status !== "present" && !holder) continue;
    if (member.votingRight === "allowed") {
      voters.push({ id: member.id, name: member.name, representedBy: holder?.name ?? null });
    } else if (member.status === "present") {
      withoutVote.push({ id: member.id, name: member.name, reason: member.votingRight });
    }
  }

  const counted = present.size + represented;
  return { present: present.size, represented, counted, required, quorate: counted >= required && present.size > 0, voters, withoutVote };
}
