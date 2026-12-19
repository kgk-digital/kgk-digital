// A ratio stored as two integers to avoid rounding errors (specs § 3).
export type Fraction = {
  numerator: number;
  denominator: number;
};

// The statute rules used by the domain functions. The values come from the
// `rules` table, never from constants in the code (specs § 3).
export type Rules = {
  // Month (1-12) on which the fiscal year starts: 10 = October (statute § 1.4).
  fiscalYearStartMonth: number;
  // Consecutive unpaid fiscal years after which a member is excluded (statute § 4 (1)).
  dormantYearsToExclusion: number;
  // Minimum share of the fiscal year's assemblies a member must attend to vote (statute § 9).
  minAttendanceRatio: Fraction;
  // Share of the members required for an ordinary decision (statute § 6.1 g).
  quorumOrdinary: Fraction;
  // Share of the members required for an election or a statute change (statute § 6.1 g).
  quorumElection: Fraction;
  // Minimum days between the invitation and the assembly (statute § 6.1 e).
  noticeDays: number;
};

// Rules of the assemblies (cards #90 and #91).
export type AssemblyRules = {
  // Proxies one member may hold at an assembly (statute § 6.1 d).
  maxProxies: number;
  // Without a quorum, days until the second assembly (statute § 6.1 g).
  retryWithinDays: number;
};

export type AdmissionStatus = "pending" | "admitted" | "rejected";

export type MemberStatus =
  | "pending"
  | "rejected"
  | "honorary"
  | "active"
  | "dormant"
  | "excluded";
