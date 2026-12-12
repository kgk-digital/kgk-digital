import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { Eyebrow } from "@/components/ui/Eyebrow";

// Top of every public page except the home page (prototype .pagehead):
// small label, page title, optional introduction.
export function PageHeader({ eyebrow, title, lead }: { eyebrow: string; title: string; lead?: ReactNode }) {
  return (
    <div className="border-b border-line bg-linear-to-b from-white to-page pt-12 pb-9">
      <Container>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="mt-2 mb-2.5 text-[clamp(30px,4.6vw,50px)] tracking-[-0.5px]">{title}</h1>
        {lead && <p className="max-w-[720px] text-lg text-muted">{lead}</p>}
      </Container>
    </div>
  );
}
