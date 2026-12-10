/**
 * Old tool slugs that should send a visitor to the current page.
 * Add an entry when a tool is renamed, so old links keep working.
 */
export const TOOL_REDIRECTS: Record<string, string> = {
  // "old-slug": "new-slug",
};

/** The new slug for an old tool slug, or null. */
export function redirectForTool(slug: string): string | null {
  return TOOL_REDIRECTS[slug] ?? null;
}
