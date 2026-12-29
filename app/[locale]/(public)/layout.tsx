import { CloudflareAnalytics } from "@/components/layout/CloudflareAnalytics";
import { PublicShell } from "@/components/layout/PublicShell";

// Layout of the public pages (card #68, specs § 4: route group "(public)").
// The parentheses keep "(public)" out of the URL: /de stays /de.
// The member area (mitglied/) and the board area (vorstand/) will get their own layouts.
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PublicShell>{children}</PublicShell>
      <CloudflareAnalytics />
    </>
  );
}
