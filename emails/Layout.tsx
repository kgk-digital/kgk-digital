import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from "@react-email/components";
import type { ReactNode } from "react";

// Frame of every e-mail (card #67): same colours as the site and the sign-in
// e-mail (supabase/templates/magic_link.html). E-mail clients ignore CSS
// files: React Email turns these styles into inline styles.
const colors = { ink: "#1f2a24", brand: "#1e4d26", muted: "#5b6760", line: "#dfe6e1", page: "#f4f7f5" };

export function EmailLayout({
  lang,
  preview,
  footer,
  children,
}: {
  lang: string;
  preview: string; // first line shown in the inbox list
  footer: string;
  children: ReactNode;
}) {
  return (
    <Html lang={lang}>
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: colors.page, fontFamily: "Arial, sans-serif", color: colors.ink, margin: 0 }}>
        <Container style={{ maxWidth: 560, margin: "0 auto", padding: "24px 16px" }}>
          <Section style={{ backgroundColor: "#ffffff", border: `1px solid ${colors.line}`, borderRadius: 12, padding: 24 }}>
            <Heading as="h2" style={{ color: colors.brand, fontSize: 20, margin: "0 0 16px" }}>
              KGK e.V. Kaiserslautern
            </Heading>
            {children}
          </Section>
          <Hr style={{ borderColor: colors.line, margin: "20px 0 12px" }} />
          <Text style={{ color: colors.muted, fontSize: 12, lineHeight: "18px", margin: 0 }}>{footer}</Text>
        </Container>
      </Body>
    </Html>
  );
}

export function Paragraph({ children }: { children: ReactNode }) {
  // pre-line: keeps the line breaks of the texts (e.g. the signature).
  return <Text style={{ fontSize: 15, lineHeight: "22px", margin: "0 0 12px", whiteSpace: "pre-line" }}>{children}</Text>;
}

// Label and value, one per line (the board e-mails list what was sent).
export function Fields({ rows }: { rows: [label: string, value: string][] }) {
  return (
    <Section style={{ backgroundColor: colors.page, borderRadius: 8, padding: "12px 16px", margin: "4px 0 16px" }}>
      {rows.map(([label, value]) => (
        <Text key={label} style={{ fontSize: 14, lineHeight: "20px", margin: "0 0 6px", whiteSpace: "pre-line" }}>
          <strong>{label}:</strong> {value}
        </Text>
      ))}
    </Section>
  );
}

export const buttonStyle = {
  backgroundColor: "#357c3b",
  color: "#ffffff",
  padding: "12px 22px",
  borderRadius: 10,
  textDecoration: "none",
  fontWeight: "bold",
  display: "inline-block",
} as const;
