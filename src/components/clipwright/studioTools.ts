/**
 * Clipwright's separate tools. Each tool opens on its own page and shares the
 * same projects, brand kit and local media with the others.
 */

export type StudioToolId = "storyboard" | "prompter" | "recorder" | "cuts" | "shorts" | "editor" | "brand";

export type StudioToolInfo = {
  id: StudioToolId;
  label: string;
  blurb: string;
  href: string;
  /** The tool that usually comes next in a video, when there is one. */
  next?: StudioToolId;
};

export const STUDIO_TOOLS: StudioToolInfo[] = [
  {
    id: "storyboard",
    label: "Storyboard",
    blurb: "Plan the story scene by scene and hand the script to the Prompter.",
    href: "/clipwright/storyboard",
    next: "prompter",
  },
  {
    id: "prompter",
    label: "Prompter",
    blurb: "Read your script on camera and record your voice for the Recorder.",
    href: "/clipwright/prompter",
    next: "recorder",
  },
  {
    id: "recorder",
    label: "Recorder",
    blurb: "Record your camera, your screen or both, with your script and voice ready.",
    href: "/clipwright/recorder",
    next: "cuts",
  },
  {
    id: "cuts",
    label: "Cuts",
    blurb: "Trim a long clip to the best parts and line up the cut list.",
    href: "/clipwright/cuts",
    next: "shorts",
  },
  {
    id: "shorts",
    label: "Shorts",
    blurb: "Build vertical shorts for YouTube Shorts, TikTok and Reels from your clips.",
    href: "/clipwright/shorts",
    next: "editor",
  },
  {
    id: "editor",
    label: "Editor",
    blurb: "Arrange clips, titles, looks and sound on a multitrack timeline.",
    href: "/clipwright/editor",
  },
  {
    id: "brand",
    label: "Brand kit",
    blurb: "Set the name, words and accent colour that every Clipwright tool uses.",
    href: "/clipwright/brand",
  },
];

export function studioTool(id: StudioToolId): StudioToolInfo {
  return STUDIO_TOOLS.find((tool) => tool.id === id) ?? STUDIO_TOOLS[0];
}
