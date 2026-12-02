import { notFound } from "next/navigation";

// This route only exists to trigger notFound(), so there is nothing to validate
// for instant navigation (Cache Components).
export const instant = false;

// Catch-all route: any unknown path under /[locale] shows the translated 404 page.
export default function CatchAllPage() {
  notFound();
}
