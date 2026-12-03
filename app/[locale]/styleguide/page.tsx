import { notFound } from "next/navigation";
import { Button } from "@/components/ui/Button";

// Developer-only page to preview the UI components.
// In production it does not exist (404).
const variants = ["primary", "secondary", "danger", "gold", "white", "outline-white"] as const;

export default function StyleguidePage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <main className="space-y-8 p-8">
      <h1 className="text-3xl">Styleguide</h1>

      <section className="space-y-3">
        <h2 className="text-xl">Button (md / sm / disabled)</h2>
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
    </main>
  );
}
