import { Suspense } from "react";
import { getAccountLinks } from "@/lib/accountLinks";
import { AccountLinks } from "./AccountLinks";

async function SignedInLinks() {
  return <AccountLinks links={await getAccountLinks()} />;
}

// Only this part of the header depends on the visitor: the rest of the page
// stays static. Until the session is read, everybody sees "Anmelden".
export function AccountMenu() {
  return (
    <Suspense fallback={<AccountLinks links={["signIn"]} />}>
      <SignedInLinks />
    </Suspense>
  );
}
