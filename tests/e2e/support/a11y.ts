import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

// Accessibility check with axe (card #78): WCAG 2.1 levels A and AA, the target
// of the project (specs, card #95). Run it on every page a journey visits.
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

export async function expectNoA11yViolations(page: Page, step: string): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();

  // One readable line per problem in the report, instead of the raw JSON.
  const summary = violations.map(
    (v) => `${v.id} (${v.impact ?? "unknown"}): ${v.help} - ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
  );
  expect(summary, `Accessibility problems on "${step}"`).toEqual([]);
}
