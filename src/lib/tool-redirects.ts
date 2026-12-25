/**
 * Tool slugs that should send a visitor to another page.
 * A value that starts with "/" is a full site path. Any other value is a
 * tool slug under /tools. Add an entry when a tool is renamed, so old links
 * keep working, and when a tool has its own pages, so /tools/<slug> does not
 * show the "being built" card.
 */
export const TOOL_REDIRECTS: Record<string, string> = {
  "clickcampaigns": "campaignlane",
  "tube-atlas": "/reel-signal",
  "reel-signal": "/reel-signal",
  "daily-word-guess": "/word-guess",
  "clipwright": "/clipwright",
  "clipwright-storyboard": "/clipwright/storyboard",
  "clipwright-prompter": "/clipwright/prompter",
  "clipwright-recorder": "/clipwright/recorder",
  "clipwright-cuts": "/clipwright/cuts",
  "clipwright-shorts": "/clipwright/shorts",
  "clipwright-editor": "/clipwright/editor",
  "clipwright-brand": "/clipwright/brand",
};

/** The new destination for an old tool slug, or null. */
export function redirectForTool(slug: string): string | null {
  return TOOL_REDIRECTS[slug] ?? null;
}

/** The full path for a redirect value. */
export function redirectPath(target: string): string {
  return target.startsWith("/") ? target : `/tools/${target}`;
}
