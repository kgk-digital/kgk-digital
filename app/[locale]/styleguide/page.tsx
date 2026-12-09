import { notFound } from "next/navigation";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { Alert } from "@/components/ui/Alert";
import { Badge, type Tone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Field } from "@/components/ui/Field";
import { Table } from "@/components/ui/Table";

// Developer-only page to preview the UI components.
// In production it does not exist (404). Demo text is not translated on purpose.
const variants = ["primary", "secondary", "danger", "gold", "white", "outline-white"] as const;
const tones: Tone[] = ["green", "yellow", "red", "blue", "gold", "grey", "purple", "teal"];

export default function StyleguidePage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <Container className="space-y-10 py-8">
      <h1 className="text-3xl">Styleguide</h1>

      <section className="space-y-3">
        <h2 className="text-xl">LanguageSwitcher</h2>
        <LanguageSwitcher className="w-fit" />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Button</h2>
        {variants.map((variant) => (
          <div
            key={variant}
            className={`flex flex-wrap items-center gap-3 rounded-card p-3 ${
              variant.includes("white") ? "bg-brand-900" : ""
            }`}
          >
            <Button variant={variant}>{variant}</Button>
            <Button variant={variant} size="sm">{variant}</Button>
            <Button variant={variant} disabled>{variant}</Button>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Field</h2>
        <div className="grid max-w-md gap-4">
          <Field id="demo-name" label="Name" placeholder="Jane Doe" />
          <Field id="demo-email" label="E-mail" type="email" hint="We never share your e-mail." />
          <Field id="demo-phone" label="Phone" error="This field is required." />
          <Field id="demo-disabled" label="Disabled" disabled defaultValue="Read only" />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Badge</h2>
        <div className="flex flex-wrap gap-2">
          {tones.map((tone) => (
            <Badge key={tone} tone={tone}>{tone}</Badge>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Alert</h2>
        <Alert tone="success">Success: your application was sent.</Alert>
        <Alert tone="info">Info: the next assembly is on 5 March.</Alert>
        <Alert tone="warning">Warning: your membership fee is due.</Alert>
        <Alert tone="error">Error: the e-mail address is invalid.</Alert>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Card</h2>
        <Card className="max-w-sm">
          <h3 className="text-lg">Card title</h3>
          <p className="text-muted">Some content inside a card.</p>
        </Card>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Table</h2>
        <Table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Status</th>
              <th>Since</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Member A</td>
              <td><Badge tone="green">active</Badge></td>
              <td>2021</td>
            </tr>
            <tr>
              <td>Member B</td>
              <td><Badge tone="blue">application</Badge></td>
              <td>2026</td>
            </tr>
          </tbody>
        </Table>
      </section>
    </Container>
  );
}
