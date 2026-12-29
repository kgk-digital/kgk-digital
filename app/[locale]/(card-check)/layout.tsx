import { PublicShell } from "@/components/layout/PublicShell";

// Check page of the member card (card #127): same look as the public pages,
// but without the analytics. The address of the page is the card, so it must
// not reach a third party. The URL stays /ausweis/<token>.
export default function CardCheckLayout({ children }: { children: React.ReactNode }) {
  return <PublicShell>{children}</PublicShell>;
}
