/**
 * Pure helpers for Clipwright Studio: video templates, storyboard scenes,
 * script splitting, SRT, short-clip finding, local clip plans and backup.
 * Nothing here touches the DOM, so the same code runs in the browser and in
 * Node tests. All text and templates are original to this project.
 */
import {
  bindTimelineToMedia,
  createTimeline,
  isTransitionKind,
  sanitizeTimeline,
  timelineFromClips,
  type Timeline,
} from "./clipwright-timeline.ts";

export const PROJECTS_KEY = "clipwright-projects-v1";
export const BRAND_KEY = "clipwright-brand-v1";
export const ACTIVE_KEY = "clipwright-active-v1";
export const PREV_PROJECTS_KEY = "clipwright-projects-prev-v1";
export const PREV_BRAND_KEY = "clipwright-brand-prev-v1";
export const TEMPLATES_KEY = "clipwright-templates-v1";

export const MAX_PROJECTS = 80;
export const MAX_CUSTOM_TEMPLATES = 20;
export const MAX_SCENES = 40;
export const MAX_CLIPS = 30;
/** The timeline source id for the voice recording saved by the Prompter. */
export const VOICE_MEDIA_ID = "voice";
/** Voice clips on the timeline are trimmed to this limit at most. */
export const VOICE_MEDIA_MAX_SECONDS = 3600;
export const MAX_NARRATION = 2000;
export const MIN_SCENE_SECONDS = 1;
export const MAX_SCENE_SECONDS = 300;
export const DEFAULT_WPM = 150;
export const CLIP_WPM = 155;
export const CLIP_TARGETS = [15, 30, 45, 60] as const;
export const BLANK_TEMPLATE_ID = "blank";

export type AspectId = "9:16" | "16:9" | "1:1" | "4:5" | "4:3" | "21:9";

export const ASPECTS: { id: AspectId; short: string; hint: string }[] = [
  { id: "9:16", short: "Vertical", hint: "Reels, Shorts, TikTok" },
  { id: "16:9", short: "Wide", hint: "YouTube, web" },
  { id: "1:1", short: "Square", hint: "Feed posts" },
  { id: "4:5", short: "Portrait", hint: "Feed posts" },
  { id: "4:3", short: "Standard", hint: "Classic video and slides" },
  { id: "21:9", short: "Cinema", hint: "Widescreen film" },
];

export function isAspect(value: unknown): value is AspectId {
  return ASPECTS.some((entry) => entry.id === value);
}

export function aspectRatioCss(aspect: AspectId): string {
  if (aspect === "16:9") return "16 / 9";
  if (aspect === "1:1") return "1 / 1";
  if (aspect === "4:5") return "4 / 5";
  if (aspect === "4:3") return "4 / 3";
  if (aspect === "21:9") return "21 / 9";
  return "9 / 16";
}

export type SceneKind = "hook" | "context" | "point" | "proof" | "demo" | "cta";

export const SCENE_KINDS: { id: SceneKind; label: string; tip: string; tint: string }[] = [
  { id: "hook", label: "Hook", tip: "Stop the scroll in the first seconds.", tint: "#ff8a5b" },
  { id: "context", label: "Context", tip: "Say who this is for and why it matters.", tint: "#6cc7ff" },
  { id: "point", label: "Point", tip: "One clear idea, one sentence.", tint: "#c8f560" },
  { id: "proof", label: "Proof", tip: "A number, result, or example.", tint: "#c9a7ff" },
  { id: "demo", label: "Demo", tip: "Show the thing working.", tint: "#7ff0c8" },
  { id: "cta", label: "Call to action", tip: "Tell the viewer what to do next.", tint: "#f5c84c" },
];

export function isSceneKind(value: unknown): value is SceneKind {
  return SCENE_KINDS.some((kind) => kind.id === value);
}

export function sceneKindLabel(kind: SceneKind): string {
  return SCENE_KINDS.find((item) => item.id === kind)?.label ?? "Point";
}

export function sceneKindTint(kind: SceneKind): string {
  return SCENE_KINDS.find((item) => item.id === kind)?.tint ?? "#c8f560";
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

export function makeId(prefix: string = "id"): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function cleanLine(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function cleanText(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function pad2(value: number): string {
  return String(Math.floor(value)).padStart(2, "0");
}

/* ------------------------------------------------------------------ */
/* Brand kit                                                           */
/* ------------------------------------------------------------------ */

export type BrandKit = {
  name: string;
  offer: string;
  audience: string;
  tone: string;
  accent: string;
};

export const DEFAULT_BRAND: BrandKit = {
  name: "",
  offer: "",
  audience: "",
  tone: "",
  accent: "#5aa9ff",
};

export function sanitizeBrand(raw: unknown): BrandKit {
  const row = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const accentRaw = typeof row.accent === "string" ? row.accent.trim() : "";
  const accent = /^#[0-9a-fA-F]{6}$/.test(accentRaw) ? accentRaw.toLowerCase() : DEFAULT_BRAND.accent;
  return {
    name: cleanLine(row.name, 60),
    offer: cleanLine(row.offer, 140),
    audience: cleanLine(row.audience, 120),
    tone: cleanLine(row.tone, 200),
    accent,
  };
}

export function parseBrand(raw: string | null): BrandKit {
  if (!raw) return { ...DEFAULT_BRAND };
  try {
    return sanitizeBrand(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_BRAND };
  }
}

/* ------------------------------------------------------------------ */
/* Video templates                                                     */
/* ------------------------------------------------------------------ */

export type TemplateBeat = {
  kind: SceneKind;
  title: string;
  seconds: number;
  narration: string;
  onScreen: string;
  visual: string;
};

export type VideoTemplate = {
  id: string;
  name: string;
  tagline: string;
  bestFor: string;
  aspect: AspectId;
  beats: TemplateBeat[];
};

const TOKEN_FALLBACKS: Record<string, string> = {
  topic: "your next project",
  brand: "our team",
  audience: "your audience",
  offer: "a simpler way to get it done",
};

export type DraftFields = {
  topic?: string;
  brand?: string;
  audience?: string;
  offer?: string;
};

/** Replaces {topic}, {brand}, {audience} and {offer} with your words. */
export function fillTokens(text: string, fields: DraftFields = {}): string {
  return String(text ?? "").replace(/\{(topic|brand|audience|offer)\}/g, (match, key: string) => {
    const value = cleanLine(fields[key as keyof DraftFields], 160);
    return value || TOKEN_FALLBACKS[key] || match;
  });
}

export const VIDEO_TEMPLATES: VideoTemplate[] = [
  {
    id: "problem-solution",
    name: "Problem → solution",
    tagline: "Name a real pain, show the fix, ask for the click.",
    bestFor: "Ads, product intros, and any video that sells a better way.",
    aspect: "9:16",
    beats: [
      {
        kind: "hook",
        title: "Call out the pain",
        seconds: 4,
        narration: "Still stuck with {topic}? There is a faster way.",
        onScreen: "A faster way",
        visual: "Talking head, tight crop. Cut in on the question.",
      },
      {
        kind: "context",
        title: "Show the old way",
        seconds: 7,
        narration: "Most {audience} lose hours every week to work that should take minutes.",
        onScreen: "Hours lost every week",
        visual: "Show the old way: messy tabs, notes, or a cluttered desk.",
      },
      {
        kind: "point",
        title: "One simple step",
        seconds: 8,
        narration: "{brand} gives you {offer}, without the extra steps.",
        onScreen: "One step",
        visual: "Screen recording of the main action.",
      },
      {
        kind: "proof",
        title: "Show the result",
        seconds: 7,
        narration: "The result: less busywork and more time for the work that matters.",
        onScreen: "Less busywork",
        visual: "A before-and-after number, or a calm finished result.",
      },
      {
        kind: "cta",
        title: "Ask for the click",
        seconds: 5,
        narration: "Try {brand} today. The link is right below.",
        onScreen: "Try it today",
        visual: "Smile to camera and point to the link. Hold two seconds.",
      },
    ],
  },
  {
    id: "how-to",
    name: "Step-by-step how-to",
    tagline: "Teach one small job in three clear steps.",
    bestFor: "Tutorials, walkthroughs and helpful search-driven videos.",
    aspect: "9:16",
    beats: [
      {
        kind: "hook",
        title: "Promise the result",
        seconds: 4,
        narration: "{topic} in under a minute. Here is the whole process.",
        onScreen: "In under a minute",
        visual: "Quick montage of the finished result.",
      },
      {
        kind: "context",
        title: "Lower the barrier",
        seconds: 5,
        narration: "You only need one thing to start: a clear first step.",
        onScreen: "Start with one step",
        visual: "Talking head, relaxed pace.",
      },
      {
        kind: "point",
        title: "Step one",
        seconds: 8,
        narration: "Step one: set up the basics and keep it small.",
        onScreen: "1 · Keep it small",
        visual: "Over-the-shoulder shot of the setup.",
      },
      {
        kind: "point",
        title: "Step two",
        seconds: 8,
        narration: "Step two: do the main work in one focused block.",
        onScreen: "2 · One focused block",
        visual: "Screen view with a timer or progress cue.",
      },
      {
        kind: "point",
        title: "Step three",
        seconds: 8,
        narration: "Step three: check the result and fix one thing.",
        onScreen: "3 · Check and fix",
        visual: "Close-up of the fix in action.",
      },
      {
        kind: "cta",
        title: "Invite a first try",
        seconds: 6,
        narration: "Save this for later, then try it with {brand}.",
        onScreen: "Save this",
        visual: "Talking head, then an end card with the brand.",
      },
    ],
  },
  {
    id: "listicle",
    name: "Three quick tips",
    tagline: "Fast, scannable advice with a number on every cut.",
    bestFor: "Short social videos that people save for later.",
    aspect: "9:16",
    beats: [
      {
        kind: "hook",
        title: "Open with the number",
        seconds: 4,
        narration: "Three quick tips for {topic} that almost nobody tells you.",
        onScreen: "3 quick tips",
        visual: "Talking head. A big number pops on each cut.",
      },
      {
        kind: "point",
        title: "Tip one",
        seconds: 6,
        narration: "One: start with the result you want. It makes every choice easier.",
        onScreen: "1 · Start with the result",
        visual: "Show the goal on a note or screen.",
      },
      {
        kind: "point",
        title: "Tip two",
        seconds: 6,
        narration: "Two: cut the step that only feels busy.",
        onScreen: "2 · Cut busywork",
        visual: "Fast-forward of the old process.",
      },
      {
        kind: "point",
        title: "Tip three",
        seconds: 6,
        narration: "Three: repeat what worked, and write it down.",
        onScreen: "3 · Repeat what works",
        visual: "A checklist or calendar.",
      },
      {
        kind: "cta",
        title: "Close with the offer",
        seconds: 5,
        narration: "Want the short version? {brand} does it for you.",
        onScreen: "Try it today",
        visual: "Smile to camera. End card.",
      },
    ],
  },
  {
    id: "before-after",
    name: "Before & after",
    tagline: "Contrast two states so the change is obvious.",
    bestFor: "Transformations, makeovers, fixes and case studies.",
    aspect: "9:16",
    beats: [
      {
        kind: "hook",
        title: "Set the contrast",
        seconds: 4,
        narration: "Look at {topic} before. Now look at it after.",
        onScreen: "Before. After.",
        visual: "Hard cut between the two shots.",
      },
      {
        kind: "context",
        title: "Show before",
        seconds: 7,
        narration: "Before, it took too long and the result felt messy.",
        onScreen: "Before",
        visual: "Show the slow, messy version. Keep it short.",
      },
      {
        kind: "point",
        title: "Show after",
        seconds: 9,
        narration: "After {brand}: {offer}, in a fraction of the time.",
        onScreen: "After",
        visual: "Show the clean result. Let the viewer watch.",
      },
      {
        kind: "cta",
        title: "Point to the next step",
        seconds: 5,
        narration: "Ready for your after? Start at the link.",
        onScreen: "Start today",
        visual: "Talking head, point down to the link.",
      },
    ],
  },
  {
    id: "myth-fact",
    name: "Myth vs. fact",
    tagline: "Correct a common belief and give the better way.",
    bestFor: "Thought-leadership clips and problem-aware audiences.",
    aspect: "9:16",
    beats: [
      {
        kind: "hook",
        title: "Name the myth",
        seconds: 4,
        narration: "The biggest myth about {topic}? That it takes special talent.",
        onScreen: "Myth or fact?",
        visual: "Talking head, one eyebrow up.",
      },
      {
        kind: "point",
        title: "State the myth",
        seconds: 7,
        narration: "Myth: you need years of practice before you see a result.",
        onScreen: "MYTH",
        visual: "Text card with a red cross.",
      },
      {
        kind: "point",
        title: "Give the fact",
        seconds: 7,
        narration: "Fact: a clear process beats raw talent almost every time.",
        onScreen: "FACT",
        visual: "Talking head, then a simple diagram.",
      },
      {
        kind: "proof",
        title: "Make it practical",
        seconds: 8,
        narration: "Use one repeatable process and check the result each week.",
        onScreen: "Process beats talent",
        visual: "Calendar or progress shot.",
      },
      {
        kind: "cta",
        title: "Offer the shortcut",
        seconds: 5,
        narration: "{brand} gives you that process from day one.",
        onScreen: "Start day one",
        visual: "End card with the call to action.",
      },
    ],
  },
  {
    id: "demo",
    name: "Product demo",
    tagline: "Show the product doing the job, one click at a time.",
    bestFor: "App tours, feature launches and landing-page videos.",
    aspect: "16:9",
    beats: [
      {
        kind: "hook",
        title: "Open on the screen",
        seconds: 4,
        narration: "This is {topic} in thirty seconds.",
        onScreen: "Watch this",
        visual: "Clean screen capture, cursor ready.",
      },
      {
        kind: "context",
        title: "Show the slow way",
        seconds: 6,
        narration: "Most {audience} do this the slow way, across too many tabs.",
        onScreen: "The slow way",
        visual: "Cluttered screen with too many steps.",
      },
      {
        kind: "demo",
        title: "Do the main action",
        seconds: 9,
        narration: "With {brand}, you start here, take one step, and you are done.",
        onScreen: "One step",
        visual: "Show the real click path. Zoom in on the result.",
      },
      {
        kind: "proof",
        title: "Hold on the result",
        seconds: 7,
        narration: "That is {offer}. No setup, no guesswork.",
        onScreen: "Done",
        visual: "Hold on the finished result.",
      },
      {
        kind: "cta",
        title: "Ask for a try",
        seconds: 5,
        narration: "Try it free at the link. Bring one real task.",
        onScreen: "Try it free",
        visual: "Talking head or end card.",
      },
    ],
  },
  {
    id: "story",
    name: "Mini story",
    tagline: "A small turning point that ends with a lesson.",
    bestFor: "Founder stories, lessons learned and personal posts.",
    aspect: "9:16",
    beats: [
      {
        kind: "hook",
        title: "Start in the low point",
        seconds: 4,
        narration: "I almost gave up on {topic}.",
        onScreen: "I almost quit",
        visual: "Close-up, direct to camera. Quiet room.",
      },
      {
        kind: "context",
        title: "Show the struggle",
        seconds: 8,
        narration: "At first every attempt took too long, and the results were uneven.",
        onScreen: "It was not working",
        visual: "B-roll of the early attempts.",
      },
      {
        kind: "point",
        title: "The turn",
        seconds: 8,
        narration: "Then one small change made the difference: keep the process simple.",
        onScreen: "One small change",
        visual: "Show the change in one clear action.",
      },
      {
        kind: "proof",
        title: "Show the change",
        seconds: 8,
        narration: "The next try was finished faster, and it was the best one yet.",
        onScreen: "The turning point",
        visual: "Show the finished piece.",
      },
      {
        kind: "cta",
        title: "Invite them in",
        seconds: 6,
        narration: "If that sounds like you, {brand} is a good place to start.",
        onScreen: "Start here",
        visual: "Warm ending shot, then an end card.",
      },
    ],
  },
  {
    id: "launch",
    name: "Launch announcement",
    tagline: "Reveal something new and tell people where to look.",
    bestFor: "New releases, openings, events and limited offers.",
    aspect: "9:16",
    beats: [
      {
        kind: "hook",
        title: "Tease the reveal",
        seconds: 4,
        narration: "Something new just landed from {brand}.",
        onScreen: "New from {brand}",
        visual: "Quick reveal: a logo card slides away.",
      },
      {
        kind: "point",
        title: "Say what it is",
        seconds: 8,
        narration: "It is {topic}, built for {audience}.",
        onScreen: "Built for you",
        visual: "Show the product or result in use.",
      },
      {
        kind: "proof",
        title: "Give the promise",
        seconds: 8,
        narration: "The promise is simple: {offer}, starting today.",
        onScreen: "Out today",
        visual: "Three fast cuts of the best moments.",
      },
      {
        kind: "cta",
        title: "Send them to the link",
        seconds: 5,
        narration: "Go take a look. The link is in the post.",
        onScreen: "Out now",
        visual: "End card with the link.",
      },
    ],
  },
];

let customTemplatesRegistry: VideoTemplate[] = [];

/** Sets the user's own templates for this session. Built-in templates are never changed. */
export function setCustomTemplates(templates: readonly VideoTemplate[]): void {
  customTemplatesRegistry = templates.slice(0, MAX_CUSTOM_TEMPLATES).map((template) => ({
    ...template,
    beats: template.beats.map((beat) => ({ ...beat })),
  }));
}

export function getCustomTemplates(): VideoTemplate[] {
  return customTemplatesRegistry;
}

/** Built-in templates first, then the user's saved templates. */
export function allTemplates(): VideoTemplate[] {
  return [...VIDEO_TEMPLATES, ...customTemplatesRegistry];
}

export function templateById(id: string): VideoTemplate | null {
  return VIDEO_TEMPLATES.find((template) => template.id === id) ?? customTemplatesRegistry.find((template) => template.id === id) ?? null;
}

export function templateSeconds(templateId: string): number {
  const template = templateById(templateId);
  if (!template) return 0;
  return template.beats.reduce((sum, beat) => sum + beat.seconds, 0);
}

export type ScenePlacement = "top" | "middle" | "bottom";
export type SceneHeading = "" | "chapter" | "section";

/** The extra storyboard fields: content, direction, media, audio, timing, design, and organisation. */
export type SceneExtras = {
  dialogue: string;
  supportingText: string;
  cta: string;
  notes: string;
  shotType: string;
  cameraAngle: string;
  cameraMovement: string;
  subject: string;
  location: string;
  lighting: string;
  mood: string;
  composition: string;
  background: string;
  mediaId: string;
  mediaName: string;
  voiceId: string;
  dialogueId: string;
  musicId: string;
  sfx: string;
  voiceTone: string;
  musicMood: string;
  audioNote: string;
  narrationDuration: number;
  transitionIn: string;
  transitionOut: string;
  pauseBefore: number;
  pauseAfter: number;
  designFont: string;
  textColor: string;
  accentColor: string;
  textPlacement: ScenePlacement;
  animation: string;
  graphicStyle: string;
  useBranding: boolean;
  color: string;
  groupId: string;
  locked: boolean;
  hidden: boolean;
  completed: boolean;
  heading: SceneHeading;
};

export type Scene = {
  id: string;
  kind: SceneKind;
  title: string;
  narration: string;
  onScreen: string;
  visual: string;
  seconds: number;
} & SceneExtras;

export const SCENE_DESIGN_FONTS: { id: string; label: string }[] = [
  { id: "sans", label: "Sans" },
  { id: "serif", label: "Serif" },
  { id: "mono", label: "Mono" },
  { id: "display", label: "Display" },
];

export const SCENE_COLORS: { value: string; label: string }[] = [
  { value: "", label: "None" },
  { value: "#308CF0", label: "Blue" },
  { value: "#22B88A", label: "Green" },
  { value: "#F0A64A", label: "Amber" },
  { value: "#ff8a5b", label: "Coral" },
  { value: "#c9a7ff", label: "Violet" },
  { value: "#ff7a90", label: "Rose" },
];

function cleanHex(value: unknown, fallback: string): string {
  const text = String(value ?? "").trim();
  return /^#[0-9a-fA-F]{6}$/.test(text) ? text : fallback;
}

/** Fresh default values for all extra scene fields. */
export function emptySceneExtras(): SceneExtras {
  return {
    dialogue: "",
    supportingText: "",
    cta: "",
    notes: "",
    shotType: "",
    cameraAngle: "",
    cameraMovement: "",
    subject: "",
    location: "",
    lighting: "",
    mood: "",
    composition: "",
    background: "",
    mediaId: "",
    mediaName: "",
    voiceId: "",
    dialogueId: "",
    musicId: "",
    sfx: "",
    voiceTone: "",
    musicMood: "",
    audioNote: "",
    narrationDuration: 0,
    transitionIn: "",
    transitionOut: "",
    pauseBefore: 0,
    pauseAfter: 0,
    designFont: "sans",
    textColor: "#ffffff",
    accentColor: "",
    textPlacement: "middle",
    animation: "",
    graphicStyle: "",
    useBranding: true,
    color: "",
    groupId: "",
    locked: false,
    hidden: false,
    completed: false,
    heading: "",
  };
}

/** Reads and cleans the extra scene fields from saved or loose data. */
export function normalizeSceneExtras(raw: Record<string, unknown> | Partial<SceneExtras> = {}): SceneExtras {
  const row = raw as Record<string, unknown>;
  const line = (key: string, max: number) => cleanLine(row[key], max);
  const text = (key: string, max: number) => cleanText(row[key], max);
  const transition = (key: string) => {
    const id = cleanLine(row[key], 40);
    return id === "" || isTransitionKind(id) ? id : "";
  };
  const placement: ScenePlacement = row.textPlacement === "top" || row.textPlacement === "bottom" ? row.textPlacement : "middle";
  const heading: SceneHeading = row.heading === "chapter" || row.heading === "section" ? row.heading : "";
  return {
    dialogue: text("dialogue", 600),
    supportingText: line("supportingText", 200),
    cta: line("cta", 160),
    notes: text("notes", 600),
    shotType: line("shotType", 60),
    cameraAngle: line("cameraAngle", 60),
    cameraMovement: line("cameraMovement", 60),
    subject: line("subject", 80),
    location: line("location", 80),
    lighting: line("lighting", 80),
    mood: line("mood", 80),
    composition: line("composition", 80),
    background: line("background", 80),
    mediaId: line("mediaId", 60),
    mediaName: line("mediaName", 140),
    voiceId: line("voiceId", 180),
    dialogueId: line("dialogueId", 180),
    musicId: line("musicId", 180),
    sfx: line("sfx", 160),
    voiceTone: line("voiceTone", 60),
    musicMood: line("musicMood", 80),
    audioNote: text("audioNote", 400),
    narrationDuration: Math.round(clampNumber(row.narrationDuration, 0, 3600, 0) * 10) / 10,
    transitionIn: transition("transitionIn"),
    transitionOut: transition("transitionOut"),
    pauseBefore: Math.round(clampNumber(row.pauseBefore, 0, 30, 0) * 10) / 10,
    pauseAfter: Math.round(clampNumber(row.pauseAfter, 0, 30, 0) * 10) / 10,
    designFont: SCENE_DESIGN_FONTS.some((font) => font.id === row.designFont) ? String(row.designFont) : "sans",
    textColor: cleanHex(row.textColor, "#ffffff"),
    accentColor: cleanHex(row.accentColor, ""),
    textPlacement: placement,
    animation: line("animation", 20),
    graphicStyle: line("graphicStyle", 40),
    useBranding: row.useBranding !== false,
    color: cleanHex(row.color, ""),
    groupId: line("groupId", 40),
    locked: row.locked === true,
    hidden: row.hidden === true,
    completed: row.completed === true,
    heading,
  };
}

function clampSeconds(value: unknown, fallback: number): number {
  return Math.round(clampNumber(value, MIN_SCENE_SECONDS, MAX_SCENE_SECONDS, fallback));
}

/** Builds a fresh set of scenes from a template, with your words filled in. */
export function buildDraft(templateId: string, fields: DraftFields = {}, idPrefix: string = makeId("draft")): Scene[] {
  const template = templateById(templateId);
  if (!template) return [];
  const prefix = cleanLine(idPrefix, 50) || makeId("draft");
  return template.beats.map((beat, index) => ({
    id: `${prefix}-s${index + 1}`,
    kind: beat.kind,
    title: fillTokens(beat.title, fields),
    narration: fillTokens(beat.narration, fields),
    onScreen: fillTokens(beat.onScreen, fields),
    visual: fillTokens(beat.visual, fields),
    seconds: clampSeconds(beat.seconds, 5),
    ...emptySceneExtras(),
  }));
}

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

export type ClipItem = {
  id: string;
  name: string;
  caption: string;
  duration: number;
  inSec: number;
  outSec: number;
  size: number;
  type: string;
};

export const MAX_SCRIPT_VERSIONS = 30;
export const MAX_HANDOFF_SCENES = 200;

export type ScriptBrief = {
  topic: string;
  audience: string;
  objective: string;
  durationSec: number;
  tone: string;
  platform: string;
  keyInfo: string;
  cta: string;
};

export type ScriptVersion = {
  id: string;
  label: string;
  origin: string;
  createdAt: number;
  text: string;
  scenes: Scene[];
  approved: boolean;
};

export type PrompterHandoff = {
  text: string;
  sceneIds: string[];
  format: "narration" | "headings" | "stage";
  includePauses: boolean;
  sourceVersionId: string;
  createdAt: number;
  sceneCount: number;
};

export type StoryboardTransferScene = {
  sceneId: string;
  title: string;
  narration: string;
  onScreen: string;
  visual: string;
  audioNote: string;
  dialogue: string;
  cta: string;
  seconds: number;
  startSec: number;
  endSec: number;
  transitionIn: string;
  transitionOut: string;
  mediaId: string;
  mediaName: string;
  shotType: string;
  cameraAngle: string;
  cameraMovement: string;
};

export type StoryboardTransfer = {
  sentAt: number;
  sceneIds: string[];
  clipIds: string[];
  scenes: StoryboardTransferScene[];
  count: number;
};

export function defaultScriptBrief(seed: { brief?: string; audience?: string; tone?: string } = {}): ScriptBrief {
  return {
    topic: cleanText(seed.brief, 600),
    audience: cleanLine(seed.audience, 120),
    objective: "",
    durationSec: 60,
    tone: cleanLine(seed.tone, 200) || "Clear and friendly",
    platform: "YouTube",
    keyInfo: "",
    cta: "",
  };
}

export type Project = {
  id: string;
  name: string;
  templateId: string;
  aspect: AspectId;
  brief: string;
  audience: string;
  tone: string;
  /** Storyboard dashboard details. */
  videoTitle: string;
  description: string;
  objective: string;
  platform: string;
  scriptBrief: ScriptBrief;
  scriptVersions: ScriptVersion[];
  approvedVersionId: string;
  prompterHandoff: PrompterHandoff | null;
  storyboardTransfer: StoryboardTransfer | null;
  /** The script shown and edited in the Prompter. Null means it follows the Storyboard. */
  prompterScript: PrompterDoc | null;
  prompterVersions: PrompterVersion[];
  prompterRecordings: PrompterRecording[];
  scenes: Scene[];
  /** Local video clips. The Cuts workspace edits this list. */
  clips: ClipItem[];
  /** Local audio and image items for the editor timeline. */
  media: ClipItem[];
  /** The editor timeline. Old projects without one get it from their clip list. */
  timeline: Timeline;
  createdAt: number;
  updatedAt: number;
};

export type ProjectDraft = {
  name: string;
  templateId?: string;
  aspect?: AspectId;
  brief?: string;
  audience?: string;
  tone?: string;
};

export type CreateProjectOptions = {
  id?: string;
  now?: number;
  brand?: BrandKit | null;
};

export function draftFieldsFor(
  project: Pick<Project, "name" | "brief" | "audience">,
  brand?: BrandKit | null
): DraftFields {
  return {
    topic: project.brief,
    audience: project.audience || brand?.audience,
    brand: brand?.name || project.name,
    offer: brand?.offer,
  };
}

export function createProject(draft: ProjectDraft, options: CreateProjectOptions = {}): Project {
  const now = options.now ?? Date.now();
  const id = cleanLine(options.id, 60) || makeId("proj");
  const name = cleanLine(draft?.name, 80) || "Untitled project";
  const templateId = templateById(String(draft?.templateId ?? ""))?.id ?? BLANK_TEMPLATE_ID;
  const template = templateById(templateId);
  const aspect = isAspect(draft?.aspect) ? draft.aspect : template?.aspect ?? "9:16";
  const brief = cleanText(draft?.brief, 600);
  const audience = cleanLine(draft?.audience, 120);
  const tone = cleanLine(draft?.tone, 200);
  const brand = options.brand ?? DEFAULT_BRAND;
  const fields: DraftFields = {
    topic: brief,
    audience: audience || brand.audience,
    brand: brand.name || name,
    offer: brand.offer,
  };
  const scenes = template ? buildDraft(template.id, fields, `${id}-d`) : [];
  const scriptBrief = defaultScriptBrief({ brief, audience, tone });
  return {
    id,
    name,
    templateId,
    aspect,
    brief,
    audience,
    tone,
    videoTitle: name,
    description: brief,
    objective: "",
    platform: scriptBrief.platform,
    scriptBrief,
    scriptVersions: [],
    approvedVersionId: "",
    prompterHandoff: null,
    storyboardTransfer: null,
    prompterScript: null,
    prompterVersions: [],
    prompterRecordings: [],
    scenes,
    clips: [],
    media: [],
    timeline: createTimeline(),
    createdAt: now,
    updatedAt: now,
  };
}

/** A friendly starter project shown on a first visit. */
export function sampleProject(now: number = Date.now()): Project {
  return createProject(
    {
      name: "Northstar report demo",
      templateId: "demo",
      aspect: "16:9",
      brief: "your weekly report",
      audience: "busy teams",
      tone: "Clear, friendly and direct",
    },
    { id: "proj-sample", now, brand: { ...DEFAULT_BRAND, name: "Northstar" } }
  );
}

function sanitizeKind(value: unknown): SceneKind {
  return isSceneKind(value) ? value : "point";
}

function sanitizeScene(raw: unknown, index: number, projectId: string): Scene | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const title = cleanLine(row.title, 80);
  const narration = cleanText(row.narration, MAX_NARRATION);
  const onScreen = cleanLine(row.onScreen, 120);
  const visual = cleanText(row.visual, 300);
  const id = cleanLine(row.id, 60) || `${projectId}-s${index + 1}`;
  return {
    id,
    kind: sanitizeKind(row.kind),
    title,
    narration,
    onScreen,
    visual,
    seconds: clampSeconds(row.seconds, 5),
    ...normalizeSceneExtras(row),
  };
}

export function sanitizeClip(raw: unknown, index: number): ClipItem | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const name = cleanLine(row.name, 140);
  const rawDuration = Number(row.duration);
  if (!name || !Number.isFinite(rawDuration) || rawDuration <= 0) return null;
  const duration = round2(clampNumber(rawDuration, 0.1, 86400, 0.1));
  let inSec = round2(clampNumber(row.inSec, 0, Math.max(0, duration - 0.1), 0));
  let outSec = round2(clampNumber(row.outSec, 0.1, duration, duration));
  if (outSec - inSec < 0.1) {
    inSec = Math.max(0, round2(outSec - 0.1));
    if (outSec - inSec < 0.1) outSec = Math.min(duration, round2(inSec + 0.1));
  }
  return {
    id: cleanLine(row.id, 60) || `clip-${index + 1}`,
    name,
    caption: cleanLine(row.caption, 80),
    duration,
    inSec,
    outSec,
    size: Math.round(clampNumber(row.size, 0, Number.MAX_SAFE_INTEGER, 0)),
    type: cleanLine(row.type, 60),
  };
}

function sanitizeScriptBrief(raw: unknown, seed: { brief: string; audience: string; tone: string }): ScriptBrief {
  const base = defaultScriptBrief(seed);
  if (!raw || typeof raw !== "object") return base;
  const row = raw as Record<string, unknown>;
  return {
    topic: cleanText(row.topic, 600),
    audience: cleanLine(row.audience, 120),
    objective: cleanLine(row.objective, 200),
    durationSec: Math.round(clampNumber(row.durationSec, 10, 600, 60)),
    tone: cleanLine(row.tone, 200) || base.tone,
    platform: cleanLine(row.platform, 60),
    keyInfo: cleanText(row.keyInfo, 1200),
    cta: cleanLine(row.cta, 160),
  };
}

function sanitizeScriptVersion(raw: unknown, index: number, projectId: string): ScriptVersion | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const id = cleanLine(row.id, 60) || `${projectId}-v${index + 1}`;
  const scenes: Scene[] = [];
  if (Array.isArray(row.scenes)) {
    for (let i = 0; i < row.scenes.length && scenes.length < MAX_SCENES; i += 1) {
      const scene = sanitizeScene(row.scenes[i], scenes.length, `${id}-v`);
      if (scene) scenes.push(scene);
    }
  }
  const text = cleanText(row.text, 40000) || narrationText(scenes);
  if (!text && scenes.length === 0) return null;
  const createdAt = Number(row.createdAt);
  return {
    id,
    label: cleanLine(row.label, 80) || `Version ${index + 1}`,
    origin: cleanLine(row.origin, 40) || "manual",
    createdAt: Number.isFinite(createdAt) && createdAt > 0 ? createdAt : 0,
    text,
    scenes,
    approved: row.approved === true,
  };
}

function sanitizePrompterHandoff(raw: unknown): PrompterHandoff | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const text = cleanText(row.text, 40000);
  if (!text) return null;
  const format = row.format === "headings" || row.format === "stage" ? row.format : "narration";
  const sceneIds = Array.isArray(row.sceneIds)
    ? row.sceneIds.map((id) => cleanLine(id, 60)).filter(Boolean).slice(0, MAX_HANDOFF_SCENES)
    : [];
  const createdAt = Number(row.createdAt);
  return {
    text,
    sceneIds,
    format,
    includePauses: row.includePauses === true,
    sourceVersionId: cleanLine(row.sourceVersionId, 60),
    createdAt: Number.isFinite(createdAt) && createdAt > 0 ? createdAt : 0,
    sceneCount: Math.round(clampNumber(row.sceneCount, 0, MAX_HANDOFF_SCENES, sceneIds.length)),
  };
}

function sanitizeStoryboardTransfer(raw: unknown): StoryboardTransfer | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const scenes: StoryboardTransferScene[] = [];
  if (Array.isArray(row.scenes)) {
    for (const item of row.scenes.slice(0, MAX_HANDOFF_SCENES)) {
      if (!item || typeof item !== "object") continue;
      const entry = item as Record<string, unknown>;
      scenes.push({
        sceneId: cleanLine(entry.sceneId, 60),
        title: cleanLine(entry.title, 80),
        narration: cleanText(entry.narration, MAX_NARRATION),
        onScreen: cleanLine(entry.onScreen, 120),
        visual: cleanText(entry.visual, 300),
        audioNote: cleanText(entry.audioNote, 400),
        dialogue: cleanText(entry.dialogue, 600),
        cta: cleanLine(entry.cta, 160),
        seconds: Math.round(clampNumber(entry.seconds, 0, 3600, 0) * 100) / 100,
        startSec: Math.round(clampNumber(entry.startSec, 0, 86400, 0) * 100) / 100,
        endSec: Math.round(clampNumber(entry.endSec, 0, 86400, 0) * 100) / 100,
        transitionIn: cleanLine(entry.transitionIn, 40),
        transitionOut: cleanLine(entry.transitionOut, 40),
        mediaId: cleanLine(entry.mediaId, 60),
        mediaName: cleanLine(entry.mediaName, 140),
        shotType: cleanLine(entry.shotType, 60),
        cameraAngle: cleanLine(entry.cameraAngle, 60),
        cameraMovement: cleanLine(entry.cameraMovement, 60),
      });
    }
  }
  const sentAt = Number(row.sentAt);
  const sceneIds = Array.isArray(row.sceneIds) ? row.sceneIds.map((id) => cleanLine(id, 60)).filter(Boolean).slice(0, MAX_HANDOFF_SCENES) : [];
  const clipIds = Array.isArray(row.clipIds) ? row.clipIds.map((id) => cleanLine(id, 80)).filter(Boolean).slice(0, 400) : [];
  return {
    sentAt: Number.isFinite(sentAt) && sentAt > 0 ? sentAt : 0,
    sceneIds,
    clipIds,
    scenes,
    count: Math.round(clampNumber(row.count, 0, MAX_HANDOFF_SCENES, scenes.length)),
  };
}

export type PrompterDocOrigin = "storyboard" | "handoff" | "custom";

export type PrompterDoc = {
  text: string;
  origin: PrompterDocOrigin;
  sourceProjectId: string;
  sourceVersionId: string;
  sceneIds: string[];
  updatedAt: number;
};

export type PrompterVersion = {
  id: string;
  label: string;
  origin: string;
  createdAt: number;
  text: string;
};

export type PrompterRecordingMode = "camera" | "screen" | "camera-screen" | "voiceover" | "practice";

export const PROMPTER_RECORDING_MODES: { id: PrompterRecordingMode; label: string; hint: string }[] = [
  { id: "camera", label: "Camera", hint: "Read the script and record your face and voice." },
  { id: "screen", label: "Screen", hint: "Record a screen, window or tab with your voice." },
  { id: "camera-screen", label: "Camera + screen", hint: "Record the screen with your camera in the corner." },
  { id: "voiceover", label: "Voiceover", hint: "Record only your voice while the script scrolls." },
  { id: "practice", label: "Practice", hint: "Read the script with the prompter. Nothing is recorded." },
];

export type PrompterRecording = {
  id: string;
  name: string;
  mode: PrompterRecordingMode;
  projectId: string;
  projectName: string;
  sceneId: string;
  sceneNumber: number;
  sceneTitle: string;
  duration: number;
  createdAt: number;
  mime: string;
  extension: string;
  size: number;
  take: number;
  saved: boolean;
  sentToCuts: boolean;
  sentToEditor: boolean;
  thumb: string;
};

export const MAX_PROMPTER_VERSIONS = 20;
export const MAX_PROMPTER_RECORDINGS = 100;

function isPrompterRecordingMode(value: unknown): value is PrompterRecordingMode {
  return value === "camera" || value === "screen" || value === "camera-screen" || value === "voiceover" || value === "practice";
}

function sanitizePrompterDoc(raw: unknown): PrompterDoc | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const text = cleanText(row.text, 40000);
  if (!text) return null;
  const origin: PrompterDocOrigin = row.origin === "handoff" || row.origin === "custom" ? row.origin : "storyboard";
  const sceneIds = Array.isArray(row.sceneIds)
    ? row.sceneIds.map((id) => cleanLine(id, 60)).filter(Boolean).slice(0, MAX_HANDOFF_SCENES)
    : [];
  const updatedAt = Number(row.updatedAt);
  return {
    text,
    origin,
    sourceProjectId: cleanLine(row.sourceProjectId, 60),
    sourceVersionId: cleanLine(row.sourceVersionId, 60),
    sceneIds,
    updatedAt: Number.isFinite(updatedAt) && updatedAt > 0 ? updatedAt : 0,
  };
}

function sanitizePrompterVersion(raw: unknown, index: number, projectId: string): PrompterVersion | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const text = cleanText(row.text, 40000);
  if (!text) return null;
  const createdAt = Number(row.createdAt);
  return {
    id: cleanLine(row.id, 60) || `${projectId}-pv${index + 1}`,
    label: cleanLine(row.label, 80) || `Version ${index + 1}`,
    origin: cleanLine(row.origin, 40) || "manual",
    createdAt: Number.isFinite(createdAt) && createdAt > 0 ? createdAt : 0,
    text,
  };
}

function sanitizePrompterRecording(raw: unknown, index: number, projectId: string, projectName: string): PrompterRecording | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const id = cleanLine(row.id, 70);
  if (!id) return null;
  const thumb = typeof row.thumb === "string" && row.thumb.startsWith("data:image/") && row.thumb.length <= 200000 ? row.thumb : "";
  const createdAt = Number(row.createdAt);
  const rawExt = cleanLine(row.extension, 8).toLowerCase().replace(/[^a-z0-9]/g, "");
  return {
    id,
    name: cleanLine(row.name, 120) || `Take ${index + 1}`,
    mode: isPrompterRecordingMode(row.mode) ? row.mode : "camera",
    projectId: cleanLine(row.projectId, 60) || projectId,
    projectName: cleanLine(row.projectName, 80) || projectName,
    sceneId: cleanLine(row.sceneId, 60),
    sceneNumber: Math.round(clampNumber(row.sceneNumber, 0, MAX_SCENES, 0)),
    sceneTitle: cleanLine(row.sceneTitle, 80),
    duration: Math.round(clampNumber(row.duration, 0, 7200, 0) * 10) / 10,
    createdAt: Number.isFinite(createdAt) && createdAt > 0 ? createdAt : 0,
    mime: cleanLine(row.mime, 60) || "video/webm",
    extension: rawExt || "webm",
    size: Math.round(clampNumber(row.size, 0, 2_000_000_000, 0)),
    take: Math.round(clampNumber(row.take, 1, 999, 1)),
    saved: row.saved === true,
    sentToCuts: row.sentToCuts === true,
    sentToEditor: row.sentToEditor === true,
    thumb,
  };
}

export function sanitizeProject(raw: unknown, index: number = 0): Project | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const name = cleanLine(row.name, 80);
  if (!name) return null;
  const id = cleanLine(row.id, 60) || `project-${index + 1}`;
  const scenes: Scene[] = [];
  if (Array.isArray(row.scenes)) {
    for (let i = 0; i < row.scenes.length && scenes.length < MAX_SCENES; i += 1) {
      const scene = sanitizeScene(row.scenes[i], scenes.length, id);
      if (scene) scenes.push(scene);
    }
  }
  const clips: ClipItem[] = [];
  if (Array.isArray(row.clips)) {
    for (let i = 0; i < row.clips.length && clips.length < MAX_CLIPS; i += 1) {
      const clip = sanitizeClip(row.clips[i], clips.length);
      if (clip) clips.push(clip);
    }
  }
  const media: ClipItem[] = [];
  if (Array.isArray(row.media)) {
    for (let i = 0; i < row.media.length && media.length < MAX_CLIPS; i += 1) {
      const item = sanitizeClip(row.media[i], media.length);
      if (item && mediaKindFromType(item.type, item.name) !== "video") media.push(item);
    }
  }
  const timeline =
    row.timeline && typeof row.timeline === "object"
      ? bindTimelineToMedia(sanitizeTimeline(row.timeline), [
          ...clips,
          ...media,
          { id: VOICE_MEDIA_ID, duration: VOICE_MEDIA_MAX_SECONDS },
        ])
      : timelineFromClips(clips);
  const templateId = templateById(String(row.templateId ?? ""))?.id ?? BLANK_TEMPLATE_ID;
  const createdAt = Number(row.createdAt);
  const updatedAt = Number(row.updatedAt);
  const brief = cleanText(row.brief, 600);
  const audience = cleanLine(row.audience, 120);
  const tone = cleanLine(row.tone, 200);
  const scriptVersions: ScriptVersion[] = [];
  if (Array.isArray(row.scriptVersions)) {
    for (let i = 0; i < row.scriptVersions.length && scriptVersions.length < MAX_SCRIPT_VERSIONS; i += 1) {
      const version = sanitizeScriptVersion(row.scriptVersions[i], scriptVersions.length, id);
      if (version) scriptVersions.push(version);
    }
  }
  const approvedVersionId = scriptVersions.some((version) => version.id === cleanLine(row.approvedVersionId, 60))
    ? cleanLine(row.approvedVersionId, 60)
    : "";
  const prompterVersions: PrompterVersion[] = [];
  if (Array.isArray(row.prompterVersions)) {
    for (let i = 0; i < row.prompterVersions.length && prompterVersions.length < MAX_PROMPTER_VERSIONS; i += 1) {
      const version = sanitizePrompterVersion(row.prompterVersions[i], prompterVersions.length, id);
      if (version) prompterVersions.push(version);
    }
  }
  const prompterRecordings: PrompterRecording[] = [];
  if (Array.isArray(row.prompterRecordings)) {
    for (let i = 0; i < row.prompterRecordings.length && prompterRecordings.length < MAX_PROMPTER_RECORDINGS; i += 1) {
      const recording = sanitizePrompterRecording(row.prompterRecordings[i], i, id, name);
      if (recording) prompterRecordings.push(recording);
    }
  }
  return {
    id,
    name,
    templateId,
    aspect: isAspect(row.aspect) ? row.aspect : "9:16",
    brief,
    audience,
    tone,
    videoTitle: cleanLine(row.videoTitle, 120) || name,
    description: cleanText(row.description, 600) || brief,
    objective: cleanLine(row.objective, 200),
    platform: cleanLine(row.platform, 60),
    scriptBrief: sanitizeScriptBrief(row.scriptBrief, { brief, audience, tone }),
    scriptVersions,
    approvedVersionId,
    prompterHandoff: sanitizePrompterHandoff(row.prompterHandoff),
    storyboardTransfer: sanitizeStoryboardTransfer(row.storyboardTransfer),
    prompterScript: sanitizePrompterDoc(row.prompterScript),
    prompterVersions,
    prompterRecordings,
    scenes,
    clips,
    media,
    timeline,
    createdAt: Number.isFinite(createdAt) && createdAt > 0 ? createdAt : 0,
    updatedAt: Number.isFinite(updatedAt) && updatedAt > 0 ? updatedAt : 0,
  };
}

export function parseProjects(raw: string | null): Project[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const projects: Project[] = [];
    for (let i = 0; i < data.length && projects.length < MAX_PROJECTS; i += 1) {
      const project = sanitizeProject(data[i], projects.length);
      if (project) projects.push(project);
    }
    return projects;
  } catch {
    return [];
  }
}

/* ------------------------------------------------------------------ */
/* Scene edits, totals, script sheets                                  */
/* ------------------------------------------------------------------ */

export function addScene(
  scenes: readonly Scene[],
  options: {
    id?: string;
    kind?: SceneKind;
    title?: string;
    narration?: string;
    onScreen?: string;
    visual?: string;
    seconds?: number;
  } & Partial<SceneExtras> = {}
): Scene[] {
  if (scenes.length >= MAX_SCENES) return [...scenes];
  return [
    ...scenes,
    {
      id: cleanLine(options.id, 60) || makeId("scene"),
      kind: sanitizeKind(options.kind),
      title: cleanLine(options.title, 80) || "New scene",
      narration: cleanText(options.narration, MAX_NARRATION),
      onScreen: cleanLine(options.onScreen, 120),
      visual: cleanText(options.visual, 300),
      seconds: clampSeconds(options.seconds, 5),
      ...normalizeSceneExtras(options),
    },
  ];
}

export function updateScene(
  scenes: readonly Scene[],
  id: string,
  patch: Partial<Pick<Scene, "kind" | "title" | "narration" | "onScreen" | "visual" | "seconds">>
): Scene[] {
  return scenes.map((scene) => {
    if (scene.id !== id) return scene;
    const next = { ...scene };
    if (patch.kind !== undefined) next.kind = sanitizeKind(patch.kind);
    if (patch.title !== undefined) next.title = cleanLine(patch.title, 80);
    if (patch.narration !== undefined) next.narration = cleanText(patch.narration, MAX_NARRATION);
    if (patch.onScreen !== undefined) next.onScreen = cleanLine(patch.onScreen, 120);
    if (patch.visual !== undefined) next.visual = cleanText(patch.visual, 300);
    if (patch.seconds !== undefined) next.seconds = clampSeconds(patch.seconds, scene.seconds);
    return next;
  });
}

function keepLine(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/ {2,}/g, " ")
    .slice(0, max);
}

function keepText(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\t]+/g, " ")
    .replace(/ {2,}/g, " ")
    .slice(0, max);
}

/**
 * Same as updateScene, but made for live typing: spaces at the end of a line
 * stay until the next word arrives, so words do not glue together. Loading a
 * saved project trims the ends again.
 */
export function editScene(
  scenes: readonly Scene[],
  id: string,
  patch: Partial<Pick<Scene, "kind" | "title" | "narration" | "onScreen" | "visual" | "seconds">>
): Scene[] {
  return scenes.map((scene) => {
    if (scene.id !== id) return scene;
    const next = { ...scene };
    if (patch.kind !== undefined) next.kind = sanitizeKind(patch.kind);
    if (patch.title !== undefined) next.title = keepLine(patch.title, 80);
    if (patch.narration !== undefined) next.narration = keepText(patch.narration, MAX_NARRATION);
    if (patch.onScreen !== undefined) next.onScreen = keepLine(patch.onScreen, 120);
    if (patch.visual !== undefined) next.visual = keepText(patch.visual, 300);
    if (patch.seconds !== undefined) next.seconds = clampSeconds(patch.seconds, scene.seconds);
    return next;
  });
}

export function removeScene(scenes: readonly Scene[], id: string): Scene[] {
  return scenes.filter((scene) => scene.id !== id);
}

export function moveScene(scenes: readonly Scene[], index: number, delta: number): Scene[] {
  const next = [...scenes];
  const target = index + delta;
  if (index < 0 || index >= next.length || target < 0 || target >= next.length) return next;
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  return next;
}

export function duplicateScene(scenes: readonly Scene[], id: string, newId: string = makeId("scene")): Scene[] {
  if (scenes.length >= MAX_SCENES) return [...scenes];
  const index = scenes.findIndex((scene) => scene.id === id);
  if (index < 0) return [...scenes];
  const next = [...scenes];
  next.splice(index + 1, 0, { ...scenes[index], id: cleanLine(newId, 60) || makeId("scene") });
  return next;
}

export function countWords(text: string): number {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function totalSeconds(scenes: readonly Scene[]): number {
  return scenes.reduce((sum, scene) => sum + clampSeconds(scene.seconds, 0), 0);
}

/** 65 -> "1:05". Hours are added only when needed. */
export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.round(Number(seconds) || 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const rest = safe % 60;
  return hours > 0 ? `${hours}:${pad2(minutes)}:${pad2(rest)}` : `${minutes}:${pad2(rest)}`;
}

/** Seconds with tenths, for cut lists: 65.4 -> "1:05.4". */
export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Number(seconds) || 0);
  const tenths = Math.round(safe * 10);
  const hours = Math.floor(tenths / 36000);
  const minutes = Math.floor((tenths % 36000) / 600);
  const rest = ((tenths % 600) / 10);
  const whole = Math.floor(rest);
  const fraction = tenths % 10;
  const body = `${minutes}:${pad2(whole)}.${fraction}`;
  return hours > 0 ? `${hours}:${pad2(minutes)}:${pad2(whole)}.${fraction}` : body;
}

export function estimateSeconds(text: string, wpm: number = DEFAULT_WPM): number {
  const words = countWords(text);
  if (words === 0) return 0;
  const rate = clampNumber(wpm, 60, 300, DEFAULT_WPM);
  return Math.max(2, Math.round((words / rate) * 60));
}

export function narrationText(scenes: readonly Scene[]): string {
  return scenes
    .map((scene) => scene.narration.trim())
    .filter(Boolean)
    .join("\n\n");
}

function srtTimestamp(seconds: number): string {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  const secs = Math.floor((ms % 60000) / 1000);
  const rest = ms % 1000;
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(secs)},${String(rest).padStart(3, "0")}`;
}

export function srtFromScenes(scenes: readonly Scene[]): string {
  const lines: string[] = [];
  let cursor = 0;
  let number = 0;
  for (const scene of scenes) {
    const length = clampSeconds(scene.seconds, 1);
    const start = cursor;
    const end = cursor + length;
    cursor = end;
    const text = (scene.narration.trim() || scene.onScreen.trim()).slice(0, MAX_NARRATION);
    if (!text) continue;
    number += 1;
    lines.push(String(number));
    lines.push(`${srtTimestamp(start)} --> ${srtTimestamp(end)}`);
    lines.push(text);
    lines.push("");
  }
  return lines.join("\n").trimEnd();
}

/** A full sheet for copying or printing: timing, narration, on-screen text and visuals. */
export function shotListText(scenes: readonly Scene[]): string {
  if (scenes.length === 0) return "";
  const lines: string[] = [];
  let cursor = 0;
  scenes.forEach((scene, index) => {
    const length = clampSeconds(scene.seconds, 1);
    const start = cursor;
    const end = cursor + length;
    cursor = end;
    lines.push(
      `${String(index + 1).padStart(2, "0")} · ${sceneKindLabel(scene.kind).toUpperCase()} · ${formatClock(start)}–${formatClock(
        end
      )} · ${length}s${scene.title ? ` · ${scene.title}` : ""}`
    );
    if (scene.narration) lines.push(`Narration: ${scene.narration}`);
    if (scene.onScreen) lines.push(`On screen: ${scene.onScreen}`);
    if (scene.visual) lines.push(`Visual: ${scene.visual}`);
    lines.push("");
  });
  return lines.join("\n").trimEnd();
}

const SENTENCE_SPLIT = /(?<=[.!?…])\s+(?=[A-Z0-9"'“”‘’(])/;

function splitLineSentences(line: string): string[] {
  return line
    .split(SENTENCE_SPLIT)
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

export function splitSentences(text: string): string[] {
  const out: string[] = [];
  for (const rawLine of String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    out.push(...splitLineSentences(line));
  }
  return out;
}

function shortTitle(text: string): string {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const cut = words.slice(0, 6).join(" ");
  return (cut.length > 58 ? `${cut.slice(0, 55).trimEnd()}…` : cut) || "Scene";
}

/** Turns a pasted script into scenes: one per paragraph, or two sentences each. */
export function parseScriptToScenes(
  text: string,
  options: { wpm?: number; idPrefix?: string } = {}
): Scene[] {
  const source = cleanText(text, 40000);
  if (!source) return [];
  const paragraphs = source
    .split(/\n{2,}/)
    .map((part) => part.replace(/\s*\n\s*/g, " ").trim())
    .filter(Boolean);
  let chunks: string[] = [];
  if (paragraphs.length > 1) {
    chunks = paragraphs;
  } else {
    const sentences = splitLineSentences(source.replace(/\n+/g, " "));
    for (let i = 0; i < sentences.length; i += 2) {
      chunks.push(sentences.slice(i, i + 2).join(" "));
    }
  }
  chunks = chunks.map((chunk) => cleanText(chunk, MAX_NARRATION)).filter(Boolean).slice(0, MAX_SCENES);
  if (chunks.length === 0) return [];
  const prefix = cleanLine(options.idPrefix, 50) || makeId("script");
  return chunks.map((chunk, index) => {
    const kind: SceneKind = index === 0 ? "hook" : index === chunks.length - 1 && chunks.length > 1 ? "cta" : "point";
    const seconds = Math.min(MAX_SCENE_SECONDS, Math.max(2, estimateSeconds(chunk, options.wpm ?? DEFAULT_WPM)));
    return {
      id: `${prefix}-s${index + 1}`,
      kind,
      title: shortTitle(chunk),
      narration: chunk,
      onScreen: "",
      visual: "",
      seconds,
      ...emptySceneExtras(),
    };
  });
}

/* ------------------------------------------------------------------ */
/* Short-clip finder                                                   */
/* ------------------------------------------------------------------ */

export type ScriptSentence = { text: string; startSec: number; endSec: number; words: number };

export type ClipCandidate = {
  id: string;
  startIndex: number;
  endIndex: number;
  startSec: number;
  endSec: number;
  seconds: number;
  hook: string;
  text: string;
  score: number;
  reasons: string[];
};

/** "0:42", or "1:02:05" for an hour or more. */
export function formatTimestamp(seconds: number): string {
  const safe = Math.max(0, Math.round(Number(seconds) || 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const rest = safe % 60;
  return hours > 0 ? `${hours}:${pad2(minutes)}:${pad2(rest)}` : `${minutes}:${pad2(rest)}`;
}

const LINE_TIMESTAMP = /^\[?(\d{1,2}):([0-5]\d)(?::([0-5]\d))?\]?\s*[-–—:]?\s*/;

/** Splits text into sentences with start and end times, by words or by 0:00 markers. */
export function timedSentences(text: string, wpm: number = CLIP_WPM): ScriptSentence[] {
  const rate = clampNumber(wpm, 80, 300, CLIP_WPM);
  const out: ScriptSentence[] = [];
  let cursor = 0;
  for (const rawLine of String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")) {
    let line = rawLine.trim();
    if (!line) continue;
    const marker = LINE_TIMESTAMP.exec(line);
    if (marker) {
      const start =
        marker[3] !== undefined
          ? Number(marker[1]) * 3600 + Number(marker[2]) * 60 + Number(marker[3])
          : Number(marker[1]) * 60 + Number(marker[2]);
      const rest = line.slice(marker[0].length).trim();
      if (!rest) continue;
      cursor = start;
      line = rest;
    }
    for (const sentence of splitLineSentences(line)) {
      const words = countWords(sentence);
      if (words === 0) continue;
      const length = (words / rate) * 60;
      out.push({
        text: sentence,
        startSec: Math.round(cursor * 10) / 10,
        endSec: Math.round((cursor + length) * 10) / 10,
        words,
      });
      cursor += length;
    }
  }
  return out;
}

const HOOK_WORDS = [
  "how",
  "why",
  "stop",
  "never",
  "always",
  "secret",
  "mistake",
  "wrong",
  "best",
  "worst",
  "easy",
  "fast",
  "nobody",
  "everyone",
  "truth",
  "actually",
  "free",
  "new",
];

const CTA_WORDS = ["link", "follow", "save", "share", "subscribe", "comment", "try", "start", "today", "now", "below", "bio"];

function hasWord(text: string, word: string): boolean {
  return new RegExp(`\\b${word}\\b`, "i").test(text);
}

/**
 * Finds standalone short-clip windows in a script or transcript. Windows are
 * scored by their opening line, ending, and closeness to the target length.
 */
function scoreClipWindow(
  window: ScriptSentence[],
  startIndex: number,
  endIndex: number,
  target: number
): ClipCandidate | null {
    const words = window.reduce((sum, sentence) => sum + sentence.words, 0);
    if (words < 8) return null;
    const startSec = window[0].startSec;
    const endSec = window[window.length - 1].endSec;
    const seconds = Math.round((endSec - startSec) * 10) / 10;
    const hookText = window[0].text;
    const lastText = window[window.length - 1].text;
    const reasons: string[] = [];
    let score = Math.max(0, 30 - Math.abs(seconds - target));
    if (/\?$/.test(hookText)) {
      score += 25;
      reasons.push("Opens with a question");
    } else if (/\d/.test(hookText)) {
      score += 14;
      reasons.push("Opens with a number");
    }
    const hookHits = HOOK_WORDS.filter((word) => hasWord(hookText, word));
    if (hookHits.length > 0) {
      score += Math.min(20, hookHits.length * 10);
      reasons.push(`Strong opening word: ${hookHits[0]}`);
    }
    if (countWords(hookText) <= 12) {
      score += 8;
      if (reasons.length === 0) reasons.push("Short, punchy opening");
    }
    if (CTA_WORDS.some((word) => hasWord(lastText, word))) {
      score += 8;
      reasons.push("Ends with a call to action");
    }
    if (reasons.length === 0 || Math.abs(seconds - target) <= 3) {
      reasons.push(Math.abs(seconds - target) <= 2 ? "Spot-on length" : "Close to the target length");
    }
    return {
      id: `cand-${startIndex}-${endIndex}`,
      startIndex,
      endIndex,
      startSec,
      endSec,
      seconds,
      hook: hookText,
      text: window.map((sentence) => sentence.text).join(" "),
      score: Math.min(100, Math.round(score)),
      reasons: reasons.slice(0, 3),
    };
}

/**
 * Finds standalone short-clip windows in timed sentences. Windows are scored
 * by their opening line, ending, and closeness to the target length.
 */
export function findClipsFromSentences(
  sentencesInput: readonly ScriptSentence[],
  targetSeconds: number = 30,
  options: { limit?: number } = {}
): ClipCandidate[] {
  const target = clampNumber(targetSeconds, 10, 120, 30);
  const limit = Math.round(clampNumber(options.limit, 1, 8, 4));
  const sentences = Array.isArray(sentencesInput) ? sentencesInput.filter((item) => item && item.words > 0) : [];
  if (sentences.length === 0) return [];

  const candidates: ClipCandidate[] = [];
  for (let i = 0; i < sentences.length; i += 1) {
    let bestJ = -1;
    let bestDiff = Number.POSITIVE_INFINITY;
    let j = i;
    while (j < sentences.length) {
      const seconds = sentences[j].endSec - sentences[i].startSec;
      if (seconds > target * 1.35 && j > i) break;
      const diff = Math.abs(seconds - target);
      if (seconds >= target * 0.6 && diff < bestDiff) {
        bestDiff = diff;
        bestJ = j;
      }
      j += 1;
    }
    if (bestJ < 0) continue;
    const candidate = scoreClipWindow(sentences.slice(i, bestJ + 1), i, bestJ, target);
    if (candidate) candidates.push(candidate);
  }

  // A short script still gives one clip: the whole text.
  if (candidates.length === 0) {
    const whole = scoreClipWindow(sentences, 0, sentences.length - 1, target);
    if (whole) candidates.push(whole);
  }

  candidates.sort((a, b) => b.score - a.score || a.startIndex - b.startIndex);
  const chosen: ClipCandidate[] = [];
  for (const candidate of candidates) {
    if (chosen.length >= limit) break;
    const overlaps = chosen.some(
      (item) => !(candidate.endIndex < item.startIndex || candidate.startIndex > item.endIndex)
    );
    if (!overlaps) chosen.push(candidate);
  }
  chosen.sort((a, b) => a.startIndex - b.startIndex);
  return chosen.map((candidate, index) => ({ ...candidate, id: `clip-${index + 1}` }));
}

/** Finds clips in plain text. Times come from 0:00 markers or word count. */
export function findClips(
  text: string,
  targetSeconds: number = 30,
  options: { wpm?: number; limit?: number } = {}
): ClipCandidate[] {
  return findClipsFromSentences(timedSentences(text, options.wpm ?? CLIP_WPM), targetSeconds, options);
}

/**
 * Changes the start or end sentence of a suggested clip. Times, the hook,
 * the text and the reasons are scored again for the new window.
 */
export function trimCandidate(
  candidate: ClipCandidate,
  sentences: readonly ScriptSentence[],
  startIndex: number,
  endIndex: number,
  targetSeconds: number = 30
): ClipCandidate {
  if (!Array.isArray(sentences) || sentences.length === 0) return candidate;
  const last = sentences.length - 1;
  let start = Math.round(clampNumber(startIndex, 0, last, candidate.startIndex));
  let end = Math.round(clampNumber(endIndex, 0, last, candidate.endIndex));
  if (end < start) {
    const swap = start;
    start = end;
    end = swap;
  }
  const window = sentences.slice(start, end + 1);
  const rescored = scoreClipWindow(window, start, end, clampNumber(targetSeconds, 10, 120, 30));
  if (rescored) return { ...rescored, id: candidate.id };
  const startSec = window[0].startSec;
  const endSec = window[window.length - 1].endSec;
  return {
    ...candidate,
    startIndex: start,
    endIndex: end,
    startSec,
    endSec,
    seconds: Math.round((endSec - startSec) * 10) / 10,
    hook: window[0].text,
    text: window.map((sentence) => sentence.text).join(" "),
  };
}

export function clipsToText(candidates: readonly ClipCandidate[]): string {
  if (candidates.length === 0) return "";
  return candidates
    .map((candidate, index) => {
      const range = `${formatTimestamp(candidate.startSec)}–${formatTimestamp(candidate.endSec)}`;
      const lines = [
        `Clip ${index + 1} · ${range} (${Math.round(candidate.seconds)}s)`,
        `Hook: ${candidate.hook}`,
        `Why: ${candidate.reasons.join(" · ")}`,
        `Text: ${candidate.text}`,
      ];
      return lines.join("\n");
    })
    .join("\n\n");
}

/* ------------------------------------------------------------------ */
/* Media library helpers                                               */
/* ------------------------------------------------------------------ */

export type MediaKind = "video" | "audio" | "image" | "other";

/** Guesses what kind of media a file is from its MIME type, then from its name. */
export function mediaKindFromType(type: string, name: string = ""): MediaKind {
  const mime = String(type ?? "").toLowerCase();
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("image/")) return "image";
  const extension = String(name ?? "").toLowerCase().split(".").pop() ?? "";
  if (["mp4", "m4v", "mov", "webm", "mkv", "avi", "ogv"].includes(extension)) return "video";
  if (["mp3", "wav", "m4a", "aac", "ogg", "oga", "flac", "opus"].includes(extension)) return "audio";
  if (["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif"].includes(extension)) return "image";
  return "other";
}

/** Storage kept free for the browser and for saving projects. */
export const STORAGE_RESERVE_BYTES = 150 * 1024 * 1024;

export function formatMediaBytes(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "—";
  if (value >= 1024 * 1024 * 1024) return `${(value / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(value / 1024))} KB`;
}

/** How much of the browser's storage for this site is used, from 0 to 100. */
export function storagePercent(usage: number, quota: number): number {
  if (!Number.isFinite(usage) || !Number.isFinite(quota) || quota <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((usage / quota) * 100)));
}

/** A warning when browser storage is nearly full, or an empty string when there is room. */
export function storageWarning(
  usage: number,
  quota: number,
  reserveBytes: number = STORAGE_RESERVE_BYTES
): string {
  if (!Number.isFinite(usage) || !Number.isFinite(quota) || quota <= 0) return "";
  const free = quota - usage;
  if (free <= 0) {
    return "Browser storage for Clipwright is full. Remove a clip or clear an old project before you add more media.";
  }
  if (free < reserveBytes) {
    return `This browser has only ${formatMediaBytes(free)} of storage left for Clipwright. Remove a clip or clear an old project to make room.`;
  }
  return "";
}

/* ------------------------------------------------------------------ */
/* Local clips and cut lists                                           */
/* ------------------------------------------------------------------ */

export function clipLength(clip: Pick<ClipItem, "inSec" | "outSec">): number {
  return round2(Math.max(0, clip.outSec - clip.inSec));
}

export function addLocalClip(
  clips: readonly ClipItem[],
  input: { name: string; caption?: string; duration: number; size?: number; type?: string },
  id: string = makeId("clip")
): ClipItem[] {
  if (clips.length >= MAX_CLIPS) return [...clips];
  const clip = sanitizeClip(
    {
      id,
      name: input?.name,
      caption: input?.caption ?? "",
      duration: input?.duration,
      inSec: 0,
      outSec: input?.duration,
      size: input?.size ?? 0,
      type: input?.type ?? "",
    },
    clips.length
  );
  return clip ? [...clips, clip] : [...clips];
}

export function trimLocalClip(
  clips: readonly ClipItem[],
  id: string,
  patch: { inSec?: number; outSec?: number }
): ClipItem[] {
  return clips.map((clip) => {
    if (clip.id !== id) return clip;
    const maxIn = Math.max(0, round2(clip.duration - 0.1));
    let inSec = round2(clampNumber(patch.inSec, 0, maxIn, clip.inSec));
    let outSec = round2(clampNumber(patch.outSec, 0.1, clip.duration, clip.outSec));
    if (outSec - inSec < 0.1) {
      if (patch.outSec !== undefined && patch.inSec === undefined) {
        outSec = Math.min(clip.duration, round2(inSec + 0.1));
      } else {
        inSec = Math.max(0, round2(outSec - 0.1));
      }
      if (outSec - inSec < 0.05) {
        inSec = 0;
        outSec = Math.min(clip.duration, 0.1);
      }
    }
    return { ...clip, inSec, outSec };
  });
}

export function removeLocalClip(clips: readonly ClipItem[], id: string): ClipItem[] {
  return clips.filter((clip) => clip.id !== id);
}

/** Sets the words shown over one clip in the cut list. Keeps typing spaces; load-time clean-up trims the ends. */
export function setClipCaption(clips: readonly ClipItem[], id: string, caption: string): ClipItem[] {
  const text = String(caption ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/ {2,}/g, " ")
    .slice(0, 80);
  return clips.map((clip) => (clip.id === id ? { ...clip, caption: text } : clip));
}

/* ------------------------------------------------------------------ */
/* Shorts from clips                                                   */
/* ------------------------------------------------------------------ */

export const SHORT_PLATFORMS = [
  { id: "youtube-shorts", label: "YouTube Shorts", aspect: "9:16", hint: "Vertical, up to 60 seconds" },
  { id: "tiktok", label: "TikTok", aspect: "9:16", hint: "Vertical, hook in the first seconds" },
  { id: "instagram-reels", label: "Instagram Reels", aspect: "9:16", hint: "Vertical, up to 90 seconds" },
  { id: "youtube", label: "YouTube video", aspect: "16:9", hint: "Wide screen" },
] as const;

export type ShortPlatformId = (typeof SHORT_PLATFORMS)[number]["id"];

export function isShortPlatform(value: unknown): value is ShortPlatformId {
  return SHORT_PLATFORMS.some((item) => item.id === value);
}

/** One piece of a clip to put in a short, in source seconds. */
export type ShortClipPick = { clipId: string; inSec: number; outSec: number };

export type ShortBuild = {
  project: Project;
  /** Each copied piece and the clip id it came from, so the caller can copy its media. */
  media: { fromId: string; toId: string }[];
};

/**
 * Builds a new project for a short from chosen pieces of the project's clips.
 * The pieces sit back to back on the video track of the new timeline.
 */
export function buildShortProject(
  source: Project,
  picks: readonly ShortClipPick[],
  options: { name?: string; platform?: ShortPlatformId; id?: string; now?: number; brand?: BrandKit | null } = {}
): ShortBuild | null {
  if (!source || !Array.isArray(source.clips) || picks.length === 0) return null;
  const platform = SHORT_PLATFORMS.find((item) => item.id === options.platform) ?? SHORT_PLATFORMS[0];
  const pieces: ClipItem[] = [];
  const media: { fromId: string; toId: string }[] = [];
  for (const pick of picks) {
    if (pieces.length >= MAX_CLIPS) break;
    const clip = source.clips.find((item) => item.id === pick.clipId);
    if (!clip) continue;
    const range = trimLocalClip([clip], clip.id, { inSec: pick.inSec, outSec: pick.outSec })[0];
    if (!range || range.outSec - range.inSec < 0.1) continue;
    const toId = makeId("clip");
    pieces.push({ ...range, id: toId });
    media.push({ fromId: clip.id, toId });
  }
  if (pieces.length === 0) return null;
  const project = createProject(
    {
      name: cleanLine(options.name, 80) || `Short · ${platform.label}`,
      templateId: BLANK_TEMPLATE_ID,
      aspect: isAspect(platform.aspect) ? platform.aspect : "9:16",
      brief: `Short for ${platform.label} from ${source.name}`.slice(0, 600),
      audience: source.audience,
      tone: source.tone,
    },
    { id: options.id, now: options.now, brand: options.brand }
  );
  project.clips = pieces;
  project.timeline = timelineFromClips(pieces);
  return { project, media };
}

/** Sources the recorder can capture, in the order shown in the UI. */
export type RecordingSource = "camera" | "screen" | "both";

export const RECORDING_SOURCES: { id: RecordingSource; label: string; hint: string }[] = [
  { id: "camera", label: "Camera", hint: "Record your face and voice." },
  { id: "screen", label: "Screen", hint: "Record a window, a tab or the full screen, with your voice." },
  {
    id: "both",
    label: "Camera and screen",
    hint: "Record the screen with your camera in the bottom-right corner, with your voice.",
  },
];

export const RECORDING_LABELS: Record<RecordingSource, string> = {
  camera: "Camera",
  screen: "Screen",
  both: "Camera and screen",
};

export function isRecordingSource(value: unknown): value is RecordingSource {
  return value === "camera" || value === "screen" || value === "both";
}

/** Names the sound in a recording from the tracks that were mixed into it. */
export function recordingSoundLabel(hasMic: boolean, hasSystem: boolean): string {
  if (hasMic && hasSystem) return "Microphone + computer audio";
  if (hasMic) return "Microphone";
  if (hasSystem) return "Computer audio";
  return "No sound";
}

/** Picks the next unused clip name for a recording from the chosen source. */
export function recordingClipName(clips: readonly ClipItem[], source: RecordingSource): string {
  const base = `${RECORDING_LABELS[source]} recording`;
  const prefix = `${base.toLowerCase()} `;
  let next = 1;
  for (const clip of clips) {
    const name = String(clip?.name ?? "").toLowerCase();
    if (!name.startsWith(prefix)) continue;
    const count = Number(name.slice(prefix.length));
    if (Number.isInteger(count) && count >= next) next = count + 1;
  }
  return `${base} ${next}`;
}

/** True when an audio input name looks like a system-audio loopback, not a real microphone. */
export function isLoopbackInputLabel(label: string): boolean {
  return /stereo mix|what u hear|loopback|virtual audio|wave out|mixage st|record what you hear/i.test(
    String(label ?? "")
  );
}

/** Names a microphone from its device label. Browsers hide labels until the mic is allowed. */
export function microphoneLabel(label: string, index: number): string {
  const text = String(label ?? "")
    .replace(/\s+/g, " ")
    .trim();
  return text || `Microphone ${index + 1}`;
}

export function moveClip(clips: readonly ClipItem[], index: number, delta: number): ClipItem[] {
  const next = [...clips];
  const target = index + delta;
  if (index < 0 || index >= next.length || target < 0 || target >= next.length) return next;
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  return next;
}

export function sequenceSeconds(clips: readonly ClipItem[]): number {
  return round2(clips.reduce((sum, clip) => sum + clipLength(clip), 0));
}

function csvCell(value: string): string {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function cutsToCsv(clips: readonly ClipItem[]): string {
  const rows = ["Order,File,In,Out,Length"];
  clips.forEach((clip, index) => {
    rows.push(
      [
        String(index + 1),
        csvCell(clip.name),
        formatTimecode(clip.inSec),
        formatTimecode(clip.outSec),
        formatTimecode(clipLength(clip)),
      ].join(",")
    );
  });
  return rows.join("\n");
}

export function cutsToText(clips: readonly ClipItem[]): string {
  if (clips.length === 0) return "";
  const lines = [`Cut list · ${clips.length} ${clips.length === 1 ? "clip" : "clips"} · total ${formatTimecode(sequenceSeconds(clips))}`];
  clips.forEach((clip, index) => {
    lines.push(
      `${index + 1}. ${clip.name}  ${formatTimecode(clip.inSec)}–${formatTimecode(clip.outSec)}  (${formatTimecode(
        clipLength(clip)
      )})`
    );
  });
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* Backup                                                              */
/* ------------------------------------------------------------------ */

export function backupText(projects: readonly Project[], brand: BrandKit): string {
  const cleanProjects = projects
    .map((project, index) => sanitizeProject(project, index))
    .filter((project): project is Project => project !== null);
  return JSON.stringify(
    {
      app: "clipwright-studio",
      version: 1,
      exportedAt: new Date().toISOString(),
      brand: sanitizeBrand(brand),
      projects: cleanProjects,
    },
    null,
    2
  );
}

export function parseBackup(raw: string): { projects: Project[]; brand: BrandKit | null } | null {
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    const row = data as Record<string, unknown>;
    if (row.app !== "clipwright-studio" || !Array.isArray(row.projects)) return null;
    const projects = parseProjects(JSON.stringify(row.projects));
    const brand = row.brand && typeof row.brand === "object" ? sanitizeBrand(row.brand) : null;
    return { projects, brand };
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Subtitles, transcripts and real times                               */
/* ------------------------------------------------------------------ */

export type SubtitleCue = { startSec: number; endSec: number; text: string };

const SUBTITLE_TIME = /^(?:(\d{1,3}):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/;

function parseSubtitleTime(token: string): number | null {
  const match = SUBTITLE_TIME.exec(String(token ?? "").trim());
  if (!match) return null;
  const hours = match[1] ? Number(match[1]) : 0;
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  if (minutes > 59 || seconds > 59) return null;
  const fraction = Number(match[4].padEnd(3, "0").slice(0, 3)) / 1000;
  return hours * 3600 + minutes * 60 + seconds + fraction;
}

function cleanSubtitleLine(line: string): string {
  return line
    .replace(/<[^>]*>/g, "")
    .replace(/\{\\[^}]*\}/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** Reads SRT and WebVTT text into cues with real start and end times. */
export function parseSubtitles(raw: string): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  const source = String(raw ?? "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  for (const block of source.split(/\n{2,}/)) {
    const lines = block
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;
    if (/^(WEBVTT|NOTE|STYLE|REGION)\b/i.test(lines[0])) continue;
    const timingIndex = lines.findIndex((line) => line.includes("-->") && !/^NOTE\b/i.test(line));
    if (timingIndex < 0) continue;
    const timing = lines[timingIndex];
    const arrow = timing.indexOf("-->");
    const startToken = timing.slice(0, arrow).trim().split(/\s+/)[0] ?? "";
    const endToken = timing.slice(arrow + 3).trim().split(/\s+/)[0] ?? "";
    const start = parseSubtitleTime(startToken);
    const end = parseSubtitleTime(endToken);
    if (start === null || end === null || end <= start) continue;
    const text = lines
      .slice(timingIndex + 1)
      .map(cleanSubtitleLine)
      .filter(Boolean)
      .join(" ")
      .slice(0, MAX_NARRATION);
    if (!text) continue;
    const safeEnd = Math.min(end, start + 3600);
    cues.push({
      startSec: Math.round(start * 100) / 100,
      endSec: Math.round(safeEnd * 100) / 100,
      text,
    });
    if (cues.length >= 5000) break;
  }
  return cues;
}

/** Turns subtitle cues into timed sentences. Long cues are split by word share. */
export function sentencesFromSubtitles(cues: readonly SubtitleCue[]): ScriptSentence[] {
  const out: ScriptSentence[] = [];
  for (const cue of cues) {
    const start = Number(cue?.startSec);
    const end = Number(cue?.endSec);
    const text = String(cue?.text ?? "");
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    const parts = splitLineSentences(text);
    if (parts.length === 0) continue;
    const weights = parts.map((part) => Math.max(1, countWords(part)));
    const total = weights.reduce((sum, value) => sum + value, 0);
    const span = end - start;
    let cursor = start;
    parts.forEach((part, index) => {
      const length = (span * weights[index]) / total;
      const lastPart = index === parts.length - 1;
      const sentenceStart = Math.round(cursor * 10) / 10;
      const rawEnd = lastPart ? end : cursor + length;
      const sentenceEnd = Math.max(sentenceStart + 0.1, Math.round(rawEnd * 10) / 10);
      out.push({ text: part, startSec: sentenceStart, endSec: sentenceEnd, words: countWords(part) });
      cursor += length;
    });
  }
  return out;
}

/** Timed sentences from the project scenes, so the finder can use real scene times. */
export function sentencesFromScenes(scenes: readonly Scene[]): ScriptSentence[] {
  const out: ScriptSentence[] = [];
  let cursor = 0;
  for (const scene of scenes) {
    const length = clampSeconds(scene.seconds, 1);
    const start = cursor;
    cursor += length;
    const parts = splitSentences(scene.narration);
    if (parts.length === 0) continue;
    const weights = parts.map((part) => Math.max(1, countWords(part)));
    const total = weights.reduce((sum, value) => sum + value, 0);
    let at = start;
    parts.forEach((part, index) => {
      const segment = (length * weights[index]) / total;
      const sentenceStart = Math.round(at * 10) / 10;
      const sentenceEnd = Math.max(sentenceStart + 0.1, Math.round((at + segment) * 10) / 10);
      out.push({ text: part, startSec: sentenceStart, endSec: sentenceEnd, words: countWords(part) });
      at += segment;
    });
  }
  return out;
}

/** Plain lines for the transcript box after a subtitle import. */
export function transcriptFromSentences(sentences: readonly ScriptSentence[]): string {
  return sentences.map((sentence) => sentence.text).join("\n");
}

/* ------------------------------------------------------------------ */
/* Captions                                                            */
/* ------------------------------------------------------------------ */

export type CaptionCue = { startSec: number; endSec: number; text: string };

/** Breaks caption text into small chunks that are easy to read on screen. */
export function captionChunks(text: string, maxWords: number = 4): string[] {
  const words = cleanLine(text, 400).split(" ").filter(Boolean);
  if (words.length === 0) return [];
  const size = Math.round(clampNumber(maxWords, 1, 12, 4));
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += size) chunks.push(words.slice(i, i + size).join(" "));
  return chunks;
}

/** Spreads caption chunks over a time range. */
export function captionCues(text: string, startSec: number, endSec: number, maxWords: number = 4): CaptionCue[] {
  const chunks = captionChunks(text, maxWords);
  const span = Number(endSec) - Number(startSec);
  if (chunks.length === 0 || !Number.isFinite(span) || span <= 0) return [];
  return chunks.map((chunk, index) => ({
    startSec: startSec + (span * index) / chunks.length,
    endSec: startSec + (span * (index + 1)) / chunks.length,
    text: chunk,
  }));
}

function srtFromCues(cues: readonly CaptionCue[]): string {
  const lines: string[] = [];
  cues.forEach((cue, index) => {
    lines.push(String(index + 1));
    lines.push(`${srtTimestamp(cue.startSec)} --> ${srtTimestamp(cue.endSec)}`);
    lines.push(cue.text);
    lines.push("");
  });
  return lines.join("\n").trimEnd();
}

/** Caption file for one cut-list clip. Times run from the start of that clip. */
export function clipCaptionSrt(clip: Pick<ClipItem, "caption" | "inSec" | "outSec">): string {
  return srtFromCues(captionCues(clip.caption ?? "", 0, clipLength(clip)));
}

/** Caption file for the whole cut list, in cut order with joined times. */
export function captionsSrtFromClips(clips: readonly ClipItem[]): string {
  const cues: CaptionCue[] = [];
  let cursor = 0;
  for (const clip of clips) {
    const length = clipLength(clip);
    if (captionChunks(clip.caption ?? "").length > 0 && length > 0) {
      for (const cue of captionCues(clip.caption, cursor, cursor + length)) cues.push(cue);
    }
    cursor += length;
  }
  return srtFromCues(cues);
}

/* ------------------------------------------------------------------ */
/* Voice timing                                                        */
/* ------------------------------------------------------------------ */

/** Scales scene seconds so the full run matches a voice recording. */
export function fitScenesToDuration(scenes: readonly Scene[], seconds: number): Scene[] {
  if (scenes.length === 0) return [];
  const target = Math.round(clampNumber(seconds, 0, 24 * 3600, 0));
  if (!(target > 0)) return scenes.map((scene) => ({ ...scene }));
  const count = scenes.length;
  const total = target <= count ? count : Math.min(target, count * MAX_SCENE_SECONDS);
  const current = totalSeconds(scenes);
  const weights = scenes.map((scene) => (current > 0 ? clampSeconds(scene.seconds, 1) / current : 1 / count));
  const scaled = weights.map((value) => value * total);
  const base = scaled.map((value) => Math.min(MAX_SCENE_SECONDS, Math.max(MIN_SCENE_SECONDS, Math.floor(value))));
  let remainder = total - base.reduce((sum, value) => sum + value, 0);
  if (remainder > 0) {
    const order = scaled
      .map((value, index) => ({ index, part: value - Math.floor(value) }))
      .sort((a, b) => b.part - a.part);
    let guard = 0;
    while (remainder > 0 && guard < total + count) {
      let changed = false;
      for (const item of order) {
        if (remainder <= 0) break;
        if (base[item.index] < MAX_SCENE_SECONDS) {
          base[item.index] += 1;
          remainder -= 1;
          changed = true;
        }
      }
      if (!changed) break;
      guard += 1;
    }
  } else if (remainder < 0) {
    const order = base.map((value, index) => ({ index, value })).sort((a, b) => b.value - a.value);
    let guard = 0;
    while (remainder < 0 && guard < total + count) {
      let changed = false;
      for (const item of order) {
        if (remainder >= 0) break;
        if (base[item.index] > MIN_SCENE_SECONDS) {
          base[item.index] -= 1;
          remainder += 1;
          changed = true;
        }
      }
      if (!changed) break;
      guard += 1;
    }
  }
  return scenes.map((scene, index) => ({ ...scene, seconds: base[index] }));
}

/* ------------------------------------------------------------------ */
/* User templates                                                      */
/* ------------------------------------------------------------------ */

/** Saves the scenes of a project as a reusable template. Returns null when there is nothing to save. */
export function templateFromScenes(
  scenes: readonly Scene[],
  options: { name: string; aspect?: AspectId; tagline?: string; bestFor?: string; id?: string }
): VideoTemplate | null {
  const name = cleanLine(options?.name, 50);
  if (!name || !Array.isArray(scenes) || scenes.length === 0) return null;
  const beats: TemplateBeat[] = scenes.slice(0, MAX_SCENES).map((scene) => ({
    kind: sanitizeKind(scene.kind),
    title: cleanLine(scene.title, 80) || "Scene",
    seconds: clampSeconds(scene.seconds, 5),
    narration: cleanText(scene.narration, MAX_NARRATION),
    onScreen: cleanLine(scene.onScreen, 120),
    visual: cleanText(scene.visual, 300),
  }));
  return {
    id: cleanLine(options?.id, 60) || makeId("tpl"),
    name,
    tagline: cleanLine(options?.tagline, 120) || "Your saved structure",
    bestFor: cleanLine(options?.bestFor, 200) || "Saved from your storyboard.",
    aspect: isAspect(options?.aspect) ? options.aspect : "9:16",
    beats,
  };
}

export function sanitizeCustomTemplate(raw: unknown, index: number = 0): VideoTemplate | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const name = cleanLine(row.name, 50);
  if (!name || !Array.isArray(row.beats)) return null;
  const beats: TemplateBeat[] = [];
  for (let i = 0; i < row.beats.length && beats.length < MAX_SCENES; i += 1) {
    const beat = row.beats[i];
    if (!beat || typeof beat !== "object") continue;
    const line = beat as Record<string, unknown>;
    beats.push({
      kind: sanitizeKind(line.kind),
      title: cleanLine(line.title, 80) || "Scene",
      seconds: clampSeconds(line.seconds, 5),
      narration: cleanText(line.narration, MAX_NARRATION),
      onScreen: cleanLine(line.onScreen, 120),
      visual: cleanText(line.visual, 300),
    });
  }
  if (beats.length === 0) return null;
  return {
    id: cleanLine(row.id, 60) || `custom-${index + 1}`,
    name,
    tagline: cleanLine(row.tagline, 120) || "Your saved structure",
    bestFor: cleanLine(row.bestFor, 200) || "Saved from your storyboard.",
    aspect: isAspect(row.aspect) ? row.aspect : "9:16",
    beats,
  };
}

export function parseCustomTemplates(raw: string | null): VideoTemplate[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const out: VideoTemplate[] = [];
    for (let i = 0; i < data.length && out.length < MAX_CUSTOM_TEMPLATES; i += 1) {
      const template = sanitizeCustomTemplate(data[i], out.length);
      if (!template) continue;
      if (VIDEO_TEMPLATES.some((builtIn) => builtIn.id === template.id) || out.some((item) => item.id === template.id)) {
        template.id = `custom-${out.length + 1}-${template.id}`.slice(0, 60);
      }
      out.push(template);
    }
    return out;
  } catch {
    return [];
  }
}

export function customTemplatesText(templates: readonly VideoTemplate[]): string {
  return JSON.stringify(
    templates
      .slice(0, MAX_CUSTOM_TEMPLATES)
      .map((template, index) => sanitizeCustomTemplate(template, index))
      .filter((template): template is VideoTemplate => template !== null)
  );
}

/* ------------------------------------------------------------------ */
/* One-project files                                                   */
/* ------------------------------------------------------------------ */

/** One project as a small file. Other people can import it without touching their own data. */
export function projectFileText(project: Project): string {
  return JSON.stringify(
    {
      app: "clipwright-studio",
      version: 1,
      kind: "project",
      exportedAt: new Date().toISOString(),
      project: sanitizeProject(project, 0),
    },
    null,
    2
  );
}

export function parseProjectFile(raw: string): Project | null {
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    const row = data as Record<string, unknown>;
    if (row.app !== "clipwright-studio" || !row.project || typeof row.project !== "object") return null;
    return sanitizeProject(row.project, 0);
  } catch {
    return null;
  }
}
