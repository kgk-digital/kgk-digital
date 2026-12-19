// Login account of a member (cards #66 and #113). The e-mail of the member
// record decides: the sign-in link goes to it, so the login account
// (Supabase Auth) must have the same address.

export type LoginAccounts = {
  // Address of a login account, null when the account does not exist.
  emailOf(accountId: string): Promise<string | null>;
  changeEmail(accountId: string, email: string): Promise<void>;
  // Id of the account with this address, created when there is none.
  findOrCreate(email: string): Promise<string>;
  linkToMember(memberId: string, accountId: string): Promise<void>;
};

export type SignInMember = { id: string; authUserId: string | null };

// Makes sure that a link sent to `email` signs in as this member.
// `email` must be the address of the member record.
// Throws when an account cannot be read or changed.
export async function prepareLoginAccount(member: SignInMember, email: string, accounts: LoginAccounts): Promise<void> {
  if (member.authUserId) {
    const current = await accounts.emailOf(member.authUserId);
    if (current !== null) {
      // Changed by the chair or the secretary since the last sign-in: keep the
      // same account, so the second factor and the link to the member stay.
      if (current.toLowerCase() !== email.toLowerCase()) await accounts.changeEmail(member.authUserId, email);
      return;
    }
  }
  // First sign-in.
  await accounts.linkToMember(member.id, await accounts.findOrCreate(email));
}
