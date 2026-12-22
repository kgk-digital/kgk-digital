// Who must give the code of the authenticator app (specs § 6, card #122).

type WithFactors = { factors?: { status: string }[] };

// Only pass a user that Supabase Auth returned (getUser, verifyOtp). The user
// stored in the session cookie is not verified: the visitor can edit it and
// remove the factors.
export function hasVerifiedFactor(user: WithFactors): boolean {
  return user.factors?.some((factor) => factor.status === "verified") ?? false;
}

export type Access = "allow" | "signIn" | "secondStep";

// Access to a protected page. `aal` comes from the verified access token.
// `loadUser` asks Supabase Auth, so it only runs when the answer depends on it:
// member area, code not given in this session.
export async function checkAccess(
  area: "mitglied" | "vorstand",
  aal: string | undefined,
  loadUser: () => Promise<WithFactors | null>,
): Promise<Access> {
  if (aal === "aal2") return "allow";
  if (area === "vorstand") return "secondStep";

  const user = await loadUser();
  // Session ended at Supabase, or no answer: never let the visitor in unchecked.
  if (!user) return "signIn";
  return hasVerifiedFactor(user) ? "secondStep" : "allow";
}
