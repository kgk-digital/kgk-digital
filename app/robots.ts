import type { MetadataRoute } from "next";

// /robots.txt (card #95): search engines may index the public pages, not the
// member and board areas (they need a sign-in anyway) nor the sign-in steps.
// The sign-in page stays crawlable: its "noindex" tag can only be read then.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // "/*/mitglied" alone would also block /de/mitglied-werden (rules are
      // prefixes): the member area is the page itself ($) and what is below it.
      disallow: ["/*/mitglied$", "/*/mitglied/", "/*/vorstand", "/*/zwei-faktor", "/*/auth/"],
    },
  };
}
