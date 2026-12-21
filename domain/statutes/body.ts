// Text of a statute article as stored in statute_articles.body_de (card #73):
// blocks separated by an empty line, sub-headings and list items marked like
// in Markdown. Plain text, so the board can read and correct it in Supabase.
//
//   ### 1.1 Name        -> sub-heading (h3)
//   #### a) ...         -> smaller sub-heading (h4)
//   - ...               -> list item (consecutive items form one list)
//   anything else       -> paragraph

export type StatuteBlock = {
  type: "p" | "h3" | "h4" | "li";
  text: string;
};

const markers = [
  ["#### ", "h4"],
  ["### ", "h3"],
  ["- ", "li"],
] as const;

export function parseStatuteBody(body: string): StatuteBlock[] {
  return body
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter((block) => block !== "")
    .map((block) => {
      for (const [marker, type] of markers) {
        if (block.startsWith(marker)) return { type, text: block.slice(marker.length).trim() };
      }
      return { type: "p", text: block };
    });
}

export function formatStatuteBody(blocks: StatuteBlock[]): string {
  const marker = { p: "", h3: "### ", h4: "#### ", li: "- " };
  return blocks.map((block) => marker[block.type] + block.text).join("\n\n");
}
