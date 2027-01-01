import { slugify } from "./markdown";

/* Shared helpers for search-engine metadata and structured data. Safe on the server only. */

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://trytools.cloud").replace(
  /\/$/,
  ""
);

/** JSON for a <script type="application/ld+json"> tag. Escapes "<" so content cannot close the tag. */
export function jsonLdString(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function breadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/** The first category of a glossary term, trimmed. Used for the category hub pages. */
export function primaryGlossaryCategory(category: string | undefined): string {
  return String(category || "General").split(",")[0].trim() || "General";
}

export function glossaryCategorySlug(category: string | undefined): string {
  return slugify(primaryGlossaryCategory(category)) || "general";
}
