/**
 * Pure helpers for the Storyboard module: scene organisation and patches,
 * the local script assistant, script versions, the Prompter handoff, and the
 * Editor transfer. Nothing here touches the DOM.
 */
import {
  MAX_HANDOFF_SCENES,
  MAX_SCENES,
  MAX_SCENE_SECONDS,
  MAX_SCRIPT_VERSIONS,
  MIN_SCENE_SECONDS,
  SCENE_COLORS,
  SCENE_KINDS,
  estimateSeconds,
  formatClock,
  isSceneKind,
  makeId,
  mediaKindFromType,
  narrationText,
  normalizeSceneExtras,
  parseScriptToScenes,
  totalSeconds,
  type Project,
  type PrompterHandoff,
  type Scene,
  type SceneHeading,
  type ScenePlacement,
  type ScriptBrief,
  type ScriptVersion,
  type StoryboardTransfer,
  type StoryboardTransferScene,
} from "./clipwright.ts";
import {
  TRANSITION_GROUPS,
  addTimelineClip,
  isTransitionKind,
  removeTimelineClips,
  setTimelineClipDuration,
  setTimelineClipTextStyle,
  setTimelineClipTransition,
  type Timeline,
} from "./clipwright-timeline.ts";

/* ------------------------------------------------------------------ */
/* Options used by the scene editor                                    */
/* ------------------------------------------------------------------ */

export const STORYBOARD_TABS: { id: "content" | "visual" | "media" | "audio" | "timing" | "design"; label: string }[] = [
  { id: "content", label: "Content" },
  { id: "visual", label: "Visual direction" },
  { id: "media", label: "Media" },
  { id: "audio", label: "Audio" },
  { id: "timing", label: "Timing" },
  { id: "design", label: "Design" },
];

export const SHOT_TYPES = ["", "Wide shot", "Medium shot", "Close-up", "Extreme close-up", "Over-the-shoulder", "POV", "Screen recording", "B-roll", "Title card"];
export const CAMERA_ANGLES = ["", "Eye level", "High angle", "Low angle", "Bird's-eye", "Dutch angle", "Top-down"];
export const CAMERA_MOVEMENTS = ["", "Static", "Pan left", "Pan right", "Tilt up", "Dolly in", "Dolly out", "Tracking shot", "Handheld", "Drone"];
export const LIGHTING_OPTIONS = ["", "Soft daylight", "Golden hour", "Studio softbox", "Neon", "Low key", "High key", "Backlit", "Natural window light"];
export const MOOD_OPTIONS = ["", "Friendly", "Confident", "Calm", "Energetic", "Serious", "Playful", "Inspirational"];
export const COMPOSITION_OPTIONS = ["", "Rule of thirds", "Centered", "Leading lines", "Frame within a frame", "Symmetrical", "Negative space"];
export const VOICE_TONES = ["", "Warm and friendly", "Clear and direct", "Calm and steady", "Bright and energetic", "Confident expert"];
export const MUSIC_MOODS = ["", "Upbeat", "Calm", "Cinematic", "Lo-fi", "Corporate", "Playful", "Suspense", "None"];
export const TRANSITION_OPTIONS: { id: string; label: string }[] = [
  { id: "", label: "None" },
  ...TRANSITION_GROUPS.flatMap((group) => group.items.map((item) => ({ id: item.id as string, label: item.label }))),
];
export const SCENE_BG_COLORS = SCENE_COLORS;

export const SCRIPT_ACTIONS: { id: string; label: string; hint: string }[] = [
  { id: "generate", label: "Generate script", hint: "Write a full first draft from the inputs." },
  { id: "rewrite", label: "Rewrite script", hint: "Say the same ideas in new words." },
  { id: "expand", label: "Expand script", hint: "Add detail and examples." },
  { id: "shorten", label: "Shorten script", hint: "Keep the key lines and cut the rest." },
  { id: "tone", label: "Change tone", hint: "Match the tone input." },
  { id: "hook", label: "Improve hook", hint: "Write a stronger opening line." },
  { id: "conclusion", label: "Improve conclusion", hint: "Write a stronger closing and call to action." },
  { id: "alternative", label: "Generate alternative", hint: "Write a draft with a different opening." },
  { id: "split", label: "Split script into scenes", hint: "Turn the current script into scenes." },
  { id: "narration", label: "Generate narration", hint: "Fill empty scene narration from its title and direction." },
  { id: "visuals", label: "Generate visual directions", hint: "Fill empty visual fields for every scene." },
  { id: "durations", label: "Suggest scene durations", hint: "Set each scene length from its narration words." },
];

/* ------------------------------------------------------------------ */
/* Small clean helpers                                                 */
/* ------------------------------------------------------------------ */

function cleanLine(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/ {2,}/g, " ")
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

/** Same as cleanText, but keeps a space that is still being typed. */
function keepText(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .slice(0, max);
}

function keepLine(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/ {2,}/g, " ")
    .slice(0, max);
}

function clampSeconds(value: unknown, fallback: number): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.round(Math.min(MAX_SCENE_SECONDS, Math.max(MIN_SCENE_SECONDS, number)));
}

function clampPause(value: unknown): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.round(Math.min(30, Math.max(0, number)) * 10) / 10;
}

function capitalise(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

function sentencesOf(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function paragraphsOf(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((part) => part.replace(/\s*\n\s*/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function wordsOf(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function trimToWords(text: string, target: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= target) return text.trim();
  return `${words.slice(0, Math.max(1, target)).join(" ").replace(/[,;:.]?$/, "")}…`;
}

/* ------------------------------------------------------------------ */
/* Scene patches and organisation                                      */
/* ------------------------------------------------------------------ */

const LIVE_TEXT_EXTRAS = ["dialogue", "notes", "audioNote"] as const;
const LIVE_LINE_EXTRAS = ["supportingText", "cta", "subject", "location", "sfx", "musicMood", "graphicStyle"] as const;

/**
 * Patches one scene. Locked scenes only accept a lock or hidden change.
 * With live=true, trailing spaces stay while the user types.
 */
export function patchStoryboardScene(scenes: readonly Scene[], id: string, patch: Partial<Scene>, live: boolean = true): Scene[] {
  return scenes.map((scene) => {
    if (scene.id !== id) return scene;
    const lockChange = Object.prototype.hasOwnProperty.call(patch, "locked");
    const visibilityChange = Object.prototype.hasOwnProperty.call(patch, "hidden");
    const onlyLockOrVisibility = Object.keys(patch).every((key) => key === "locked" || key === "hidden");
    if (scene.locked && !lockChange && !onlyLockOrVisibility) return scene;
    if (scene.locked && visibilityChange && !onlyLockOrVisibility && !lockChange) return scene;
    const next: Scene = { ...scene };
    if (patch.kind !== undefined && isSceneKind(patch.kind)) next.kind = patch.kind;
    if (patch.title !== undefined) next.title = (live ? keepLine : cleanLine)(patch.title, 80);
    if (patch.narration !== undefined) next.narration = (live ? keepText : cleanText)(patch.narration, 2000);
    if (patch.onScreen !== undefined) next.onScreen = (live ? keepLine : cleanLine)(patch.onScreen, 120);
    if (patch.visual !== undefined) next.visual = (live ? keepText : cleanText)(patch.visual, 300);
    if (patch.seconds !== undefined) next.seconds = clampSeconds(patch.seconds, scene.seconds);
    const extras = normalizeSceneExtras({ ...(scene as unknown as Record<string, unknown>), ...(patch as Record<string, unknown>) });
    Object.assign(next, extras);
    if (live) {
      for (const key of LIVE_TEXT_EXTRAS) {
        if (typeof patch[key] === "string") (next as unknown as Record<string, unknown>)[key] = keepText(patch[key], 600);
      }
      for (const key of LIVE_LINE_EXTRAS) {
        if (typeof patch[key] === "string") (next as unknown as Record<string, unknown>)[key] = keepLine(patch[key], 200);
      }
    }
    return next;
  });
}

export function moveSceneTo(scenes: readonly Scene[], fromIndex: number, toIndex: number): Scene[] {
  if (fromIndex < 0 || fromIndex >= scenes.length) return [...scenes];
  const target = Math.min(scenes.length - 1, Math.max(0, toIndex));
  if (target === fromIndex) return [...scenes];
  const next = [...scenes];
  const [item] = next.splice(fromIndex, 1);
  next.splice(target, 0, item);
  return next;
}

export function insertSceneAt(
  scenes: readonly Scene[],
  index: number,
  options: { id?: string; kind?: Scene["kind"]; title?: string; narration?: string; onScreen?: string; visual?: string; seconds?: number; heading?: SceneHeading; color?: string } = {}
): Scene[] {
  if (scenes.length >= MAX_SCENES) return [...scenes];
  const created: Scene = {
    id: cleanLine(options.id, 60) || makeId("scene"),
    kind: isSceneKind(options.kind) ? options.kind : "point",
    title: cleanLine(options.title, 80) || "New scene",
    narration: cleanText(options.narration, 2000),
    onScreen: cleanLine(options.onScreen, 120),
    visual: cleanText(options.visual, 300),
    seconds: clampSeconds(options.seconds, 5),
    ...normalizeSceneExtras({ heading: options.heading ?? "", color: options.color ?? "" }),
  };
  const next = [...scenes];
  const at = Math.min(scenes.length, Math.max(0, index));
  next.splice(at, 0, created);
  return next;
}

export function headingOptions(scenes: readonly Scene[], heading: "chapter" | "section"): { kind: Scene["kind"]; title: string; seconds: number; heading: SceneHeading; color: string } {
  const count = scenes.filter((scene) => scene.heading === heading).length + 1;
  if (heading === "chapter") {
    return { kind: "context", title: `Chapter ${count}`, seconds: 3, heading, color: "#308CF0" };
  }
  return { kind: "context", title: `Section heading ${count}`, seconds: 2, heading, color: "#F0A64A" };
}

/** Splits one scene into two scenes with stable ids for the rest. */
export function splitSceneAt(scenes: readonly Scene[], id: string, newId: string = makeId("scene")): Scene[] {
  const index = scenes.findIndex((scene) => scene.id === id);
  if (index < 0) return [...scenes];
  const scene = scenes[index];
  if (scene.locked || scenes.length >= MAX_SCENES) return [...scenes];
  const sentences = sentencesOf(scene.narration);
  let firstNarration = scene.narration;
  let secondNarration = "";
  if (sentences.length >= 2) {
    const half = Math.ceil(sentences.length / 2);
    firstNarration = sentences.slice(0, half).join(" ");
    secondNarration = sentences.slice(half).join(" ");
  } else if (scene.narration.trim()) {
    const words = scene.narration.trim().split(/\s+/);
    if (words.length >= 4) {
      const half = Math.ceil(words.length / 2);
      firstNarration = words.slice(0, half).join(" ");
      secondNarration = words.slice(half).join(" ");
    }
  }
  const firstSeconds = clampSeconds(Math.max(MIN_SCENE_SECONDS, Math.floor(scene.seconds / 2)), scene.seconds);
  const secondSeconds = clampSeconds(Math.max(MIN_SCENE_SECONDS, scene.seconds - firstSeconds), Math.max(MIN_SCENE_SECONDS, scene.seconds - firstSeconds));
  const first: Scene = { ...scene, narration: firstNarration, seconds: firstSeconds, transitionOut: "" };
  const second: Scene = {
    ...scene,
    id: newId,
    title: `${scene.title || `Scene ${index + 1}`} (part 2)`.slice(0, 80),
    narration: secondNarration,
    onScreen: "",
    visual: "",
    dialogue: "",
    seconds: secondSeconds,
    transitionIn: "",
    completed: false,
    groupId: "",
  };
  const next = [...scenes];
  next.splice(index, 1, first, second);
  return next;
}

/** Merges one scene with the scene after it. */
export function mergeSceneWithNext(scenes: readonly Scene[], id: string): Scene[] {
  const index = scenes.findIndex((scene) => scene.id === id);
  if (index < 0 || index >= scenes.length - 1) return [...scenes];
  const first = scenes[index];
  const second = scenes[index + 1];
  if (first.locked || second.locked) return [...scenes];
  const join = (a: string, b: string, sep: string = " ") => [a.trim(), b.trim()].filter(Boolean).join(sep);
  const merged: Scene = {
    ...first,
    narration: cleanText(join(first.narration, second.narration), 2000),
    dialogue: cleanText(join(first.dialogue, second.dialogue), 600),
    visual: cleanText(join(first.visual, second.visual), 300),
    onScreen: cleanLine(join(first.onScreen, second.onScreen, " · "), 120),
    cta: first.cta || second.cta,
    supportingText: first.supportingText || second.supportingText,
    audioNote: cleanText(join(first.audioNote, second.audioNote), 400),
    sfx: join(first.sfx, second.sfx, " · "),
    notes: cleanText(join(first.notes, second.notes), 600),
    seconds: clampSeconds(first.seconds + second.seconds, first.seconds),
    mediaId: first.mediaId || second.mediaId,
    mediaName: first.mediaId ? first.mediaName : second.mediaName,
    voiceId: first.voiceId || second.voiceId,
    musicId: first.musicId || second.musicId,
    transitionOut: second.transitionOut,
    heading: first.heading,
    completed: first.completed && second.completed,
    groupId: first.groupId,
  };
  const next = [...scenes];
  next.splice(index, 2, merged);
  return next;
}

export function pasteSceneAt(scenes: readonly Scene[], index: number, source: Scene, newId: string = makeId("scene")): Scene[] {
  if (scenes.length >= MAX_SCENES) return [...scenes];
  const copy: Scene = { ...source, id: cleanLine(newId, 60) || makeId("scene"), locked: false, hidden: false, groupId: "" };
  const next = [...scenes];
  next.splice(Math.min(scenes.length, Math.max(0, index)), 0, copy);
  return next;
}

export function groupScenes(scenes: readonly Scene[], ids: readonly string[], groupId: string = makeId("group")): Scene[] {
  const set = new Set(ids);
  return scenes.map((scene) => (set.has(scene.id) ? { ...scene, groupId } : scene));
}

export function ungroupScenes(scenes: readonly Scene[], ids: readonly string[]): Scene[] {
  const set = new Set(ids);
  return scenes.map((scene) => (set.has(scene.id) ? { ...scene, groupId: "" } : scene));
}

export function visibleScenes(scenes: readonly Scene[]): Scene[] {
  return scenes.filter((scene) => !scene.hidden);
}

export function sceneNarrationDuration(scene: Scene): number {
  if (scene.narrationDuration > 0) return scene.narrationDuration;
  return estimateSeconds(scene.narration);
}

export type SceneTimeInfo = { scene: Scene; index: number; startSec: number; endSec: number };

/** Start and end time for each scene, in seconds, in scene order. */
export function sceneTimes(scenes: readonly Scene[]): SceneTimeInfo[] {
  let cursor = 0;
  return scenes.map((scene, index) => {
    const startSec = cursor;
    cursor += clampSeconds(scene.seconds, 1);
    return { scene, index, startSec, endSec: cursor };
  });
}

/* ------------------------------------------------------------------ */
/* Script assistant (local, rule based)                                */
/* ------------------------------------------------------------------ */

function briefFor(project: Pick<Project, "name" | "brief" | "audience" | "tone" | "objective" | "platform" | "scriptBrief" | "videoTitle">): ScriptBrief {
  const stored = project.scriptBrief;
  return {
    topic: cleanText(stored?.topic || project.brief || project.videoTitle || project.name, 600),
    audience: cleanLine(stored?.audience || project.audience, 120) || "your audience",
    objective: cleanLine(stored?.objective || project.objective, 200),
    durationSec: Number.isFinite(stored?.durationSec) && (stored?.durationSec ?? 0) >= 10 ? Math.min(600, Math.round(Number(stored?.durationSec))) : 60,
    tone: cleanLine(stored?.tone || project.tone, 200) || "Clear and friendly",
    platform: cleanLine(stored?.platform || project.platform, 60) || "YouTube",
    keyInfo: cleanText(stored?.keyInfo, 1200),
    cta: cleanLine(stored?.cta, 160),
  };
}

export { briefFor as scriptBriefFor };

function keyPointsOf(brief: ScriptBrief): string[] {
  const lines = brief.keyInfo
    .split(/\n|;|•/)
    .map((part) => cleanLine(part.replace(/^[-*\d.\s]+/, ""), 160))
    .filter(Boolean);
  if (lines.length > 0) return lines.slice(0, 5);
  const topic = brief.topic || "this idea";
  return [
    `${capitalise(topic)} gives ${brief.audience} a simple way to ${brief.objective || "get the result they want"}.`,
    `Start with the one step that matters most. Keep it short and easy to follow.`,
    `The result is less busy work and more time for the work that counts.`,
  ];
}

function ctaLine(brief: ScriptBrief): string {
  if (brief.cta) return brief.cta;
  if (brief.objective) return `Start today and ${brief.objective.replace(/^to\s+/i, "").replace(/\.$/, "")}.`;
  return `Try it today and see the difference.`;
}

/** Builds a full script from the brief. The same inputs always give the same script. */
export function generateScript(brief: ScriptBrief, style: "standard" | "alternative" = "standard"): string {
  const topic = brief.topic || "this idea";
  const audience = brief.audience || "your audience";
  const objective = brief.objective || `get more from ${topic}`;
  const targetWords = Math.max(40, Math.round(brief.durationSec * 2.5));
  const hook =
    style === "alternative"
      ? `Most ${audience} spend too much time on ${topic}. Here is the simple fix.`
      : `What if ${topic} took less time than you think?`;
  const context = `This ${formatClock(brief.durationSec)} video is for ${audience}. We will show you how to ${objective.replace(/\.$/, "")}${brief.platform ? ` on ${brief.platform}` : ""}, step by step.`;
  const points = keyPointsOf(brief).map((point, index) => {
    const lead = index === 0 ? "First" : index === 1 ? "Next" : index === 2 ? "Then" : "Also";
    const body = /[.!?]$/.test(point) ? point : `${point}.`;
    return `${lead}: ${capitalise(body)}`;
  });
  const proof = `That matters for ${audience}. When ${topic} is simple, you keep your focus on the work that counts.`;
  const close = `${ctaLine(brief)} ${brief.cta ? "" : `Start with ${topic} today.`}`.trim();

  const paragraphs: string[] = [hook, context, ...points, proof, close];
  let text = paragraphs.join("\n\n");
  if (wordsOf(text) > targetWords * 1.25) {
    while (points.length > 1 && wordsOf(text) > targetWords * 1.2) {
      points.pop();
      text = [hook, context, ...points, close].join("\n\n");
    }
    if (wordsOf(text) > targetWords * 1.25) {
      text = [hook, context, ...points.slice(0, 2), close].join("\n\n");
      text = trimToWords(text, Math.round(targetWords * 1.15));
    }
  }
  return text;
}

const REWRITE_LEADS = [
  "Let me be direct.",
  "Here is the simple version.",
  "Put it this way.",
  "The short answer is this.",
  "Look at it from another side.",
  "Now the useful part.",
];

function tonePrefix(tone: string): { lead: string; ending: string } {
  const value = tone.toLowerCase();
  if (value.includes("bold") || value.includes("direct") || value.includes("confident")) return { lead: "No fluff.", ending: "Do it now." };
  if (value.includes("calm")) return { lead: "Take a breath.", ending: "Take it one step at a time." };
  if (value.includes("energ") || value.includes("playful") || value.includes("bright")) return { lead: "Let's go!", ending: "Ready? Let's make it happen." };
  if (value.includes("profession") || value.includes("expert")) return { lead: "In practical terms,", ending: "Use this plan to get a clear result." };
  if (value.includes("serious")) return { lead: "Consider what is at stake.", ending: "The next step is yours." };
  return { lead: "Hey, let's keep this simple.", ending: "Ready when you are." };
}

export type ScriptAction =
  | "generate"
  | "rewrite"
  | "expand"
  | "shorten"
  | "tone"
  | "hook"
  | "conclusion"
  | "alternative";

/** Changes script text with a local rule. The result is always a proposal, never saved by itself. */
export function transformScript(text: string, action: ScriptAction, brief: ScriptBrief): string {
  const source = cleanText(text, 40000);
  const paragraphs = source ? paragraphsOf(source) : [];
  if (action === "generate") return generateScript(brief);
  if (action === "alternative") return generateScript(brief, "alternative");
  if (paragraphs.length === 0) return generateScript(brief);
  const topic = brief.topic || "this idea";
  const audience = brief.audience || "your audience";
  if (action === "rewrite") {
    return paragraphs
      .map((paragraph, index) => `${REWRITE_LEADS[index % REWRITE_LEADS.length]} ${paragraph.charAt(0).toLowerCase()}${paragraph.slice(1)}`)
      .join("\n\n");
  }
  if (action === "expand") {
    const totalWords = wordsOf(source);
    const extra = Math.max(2, Math.min(6, Math.round(totalWords * 0.05)));
    const expanded = paragraphs.map((paragraph) => {
      const local = wordsOf(paragraph);
      const add = Math.max(1, Math.min(extra, Math.round(local * 0.35 + 1)));
      const lines = [paragraph];
      for (let i = 0; i < add; i += 1) {
        lines.push(
          i % 2 === 0
            ? `For ${audience}, this matters because it turns ${topic} into a clear next step.`
            : `Keep this in mind: small, simple steps make ${topic} easier to repeat.`
        );
      }
      return lines.join(" ");
    });
    return expanded.join("\n\n");
  }
  if (action === "shorten") {
    const target = Math.max(20, Math.round(wordsOf(source) * 0.6));
    const kept = paragraphs.map((paragraph) => {
      const sentences = sentencesOf(paragraph);
      if (sentences.length <= 1) return paragraph;
      return sentences.slice(0, Math.max(1, Math.ceil(sentences.length / 2))).join(" ");
    });
    let result = kept.join("\n\n");
    if (wordsOf(result) > target) {
      const trimmed = kept.map((paragraph, index) =>
        index > 0 && index < kept.length - 1 ? sentencesOf(paragraph).slice(0, 1).join(" ") : paragraph
      );
      result = trimmed.join("\n\n");
    }
    return wordsOf(result) > target ? trimToWords(result, target) : result;
  }
  if (action === "tone") {
    const { lead, ending } = tonePrefix(brief.tone);
    const body = paragraphs.join("\n\n");
    return `${lead} ${body}\n\n${ending}`;
  }
  if (action === "hook") {
    const rest = paragraphs.slice(1).join("\n\n");
    const hook = `Stop for a second if ${topic} still takes too much of your time. Here is a faster way for ${audience}.`;
    return rest ? `${hook}\n\n${rest}` : hook;
  }
  if (action === "conclusion") {
    const head = paragraphs.slice(0, -1).join("\n\n");
    const close = `${ctaLine(brief)} ${brief.objective ? `You now have a simple path to ${brief.objective.replace(/^to\s+/i, "").replace(/\.$/, "")}.` : `Start with ${topic} today.`}`.trim();
    return head ? `${head}\n\n${close}` : close;
  }
  return source;
}

export type AiProposal =
  | { kind: "script"; id: string; action: string; label: string; text: string; summary: string; createdAt: number }
  | { kind: "scenes"; id: string; action: string; label: string; scenes: Scene[]; summary: string; createdAt: number };

/** Turns one scriptwriter action into a proposal. Nothing is written to the project until the user accepts it. */
export function makeProposal(action: string, project: Project, currentText: string): AiProposal | null {
  const brief = briefFor(project);
  const meta = SCRIPT_ACTIONS.find((item) => item.id === action);
  if (!meta) return null;
  const text = cleanText(currentText, 40000) || narrationText(project.scenes);
  const id = makeId("proposal");
  const createdAt = Date.now();
  const scriptActions = ["generate", "alternatives", "rewrite", "expand", "shorten", "tone", "hook", "conclusion", "alternative"];
  if (scriptActions.includes(action)) {
    const mapped: ScriptAction =
      action === "generate"
        ? "generate"
        : action === "alternative" || action === "alternatives"
          ? "alternative"
          : (action as ScriptAction);
    if (mapped !== "generate" && mapped !== "alternative" && !text.trim()) return null;
    const baseText = mapped === "generate" || mapped === "alternative" ? "" : text;
    const next = transformScript(baseText, mapped, brief);
    return {
      kind: "script",
      id,
      action,
      label: meta.label,
      text: next,
      summary: `${wordsOf(text)} words → ${wordsOf(next)} words`,
      createdAt,
    };
  }
  if (action === "split") {
    if (!text) return null;
    const scenes = parseScriptToScenes(text, { idPrefix: `${project.id}-ai` });
    if (scenes.length === 0) return null;
    return {
      kind: "scenes",
      id,
      action,
      label: meta.label,
      scenes,
      summary: `${scenes.length} scenes, ${formatClock(totalSeconds(scenes))} runtime`,
      createdAt,
    };
  }
  if (action === "narration") {
    const scenes = project.scenes.map((scene, index) => {
      if (scene.narration.trim()) return scene;
      const subject = scene.title || scene.onScreen || `scene ${index + 1}`;
      const line =
        brief.topic
          ? `${capitalise(subject)}: here is how ${brief.topic} helps ${brief.audience}.`
          : `${capitalise(subject)}. This part moves the story forward.`;
      return { ...scene, narration: line };
    });
    const changed = scenes.filter((scene, index) => scene.narration !== project.scenes[index].narration).length;
    return changed === 0
      ? null
      : { kind: "scenes", id, action, label: meta.label, scenes, summary: `Adds narration to ${changed} empty ${changed === 1 ? "scene" : "scenes"}`, createdAt };
  }
  if (action === "visuals") {
    const scenes = project.scenes.map((scene, index) => {
      if (scene.visual.trim() && scene.shotType) return scene;
      const visual = scene.visual.trim() || `${capitalise(sceneKindMeta(scene.kind))} for "${scene.title || `Scene ${index + 1}`}": ${scene.narration.trim() ? scene.narration.trim().split(/(?<=[.!?])\s+/)[0].slice(0, 140) : scene.onScreen || "show the idea clearly"}.`;
      const shotType = scene.shotType || (scene.kind === "hook" ? "Close-up" : scene.kind === "demo" ? "Screen recording" : scene.kind === "cta" ? "Medium shot" : "Wide shot");
      const cameraAngle = scene.cameraAngle || "Eye level";
      return { ...scene, visual, shotType, cameraAngle };
    });
    const changed = scenes.filter((scene, index) => scene.visual !== project.scenes[index].visual || scene.shotType !== project.scenes[index].shotType).length;
    return changed === 0
      ? null
      : { kind: "scenes", id, action, label: meta.label, scenes, summary: `Fills visual direction for ${changed} ${changed === 1 ? "scene" : "scenes"}`, createdAt };
  }
  if (action === "durations") {
    let changed = 0;
    const scenes = project.scenes.map((scene) => {
      const words = wordsOf(scene.narration);
      if (words === 0) return scene;
      const next = clampSeconds(sceneNarrationDuration(scene) + 1, scene.seconds);
      if (next !== scene.seconds) changed += 1;
      return { ...scene, seconds: next };
    });
    return changed === 0
      ? null
      : { kind: "scenes", id, action, label: meta.label, scenes, summary: `Updates ${changed} scene ${changed === 1 ? "duration" : "durations"} from narration length`, createdAt };
  }
  return null;
}

function sceneKindMeta(kind: Scene["kind"]): string {
  return SCENE_KINDS.find((entry) => entry.id === kind)?.label ?? "Point";
}

export type DiffRow = { kind: "same" | "changed" | "added" | "removed"; before: string; after: string };

/** Line-by-line (paragraph) compare of two scripts. */
export function compareScripts(before: string, after: string): DiffRow[] {
  const a = paragraphsOf(before);
  const b = paragraphsOf(after);
  const rows: DiffRow[] = [];
  const max = Math.max(a.length, b.length);
  for (let i = 0; i < max; i += 1) {
    const left = a[i] ?? "";
    const right = b[i] ?? "";
    if (!left && right) rows.push({ kind: "added", before: "", after: right });
    else if (left && !right) rows.push({ kind: "removed", before: left, after: "" });
    else if (left === right) rows.push({ kind: "same", before: left, after: right });
    else rows.push({ kind: "changed", before: left, after: right });
  }
  return rows;
}

/* ------------------------------------------------------------------ */
/* Script versions                                                     */
/* ------------------------------------------------------------------ */

export function makeScriptVersion(
  scenes: readonly Scene[],
  options: { label: string; origin: string; approved?: boolean; text?: string; id?: string; createdAt?: number }
): ScriptVersion {
  const copy = scenes.map((scene) => ({ ...scene }));
  return {
    id: cleanLine(options.id, 60) || makeId("ver"),
    label: cleanLine(options.label, 80) || "Version",
    origin: cleanLine(options.origin, 40) || "manual",
    createdAt: options.createdAt ?? Date.now(),
    text: cleanText(options.text, 40000) || narrationText(copy),
    scenes: copy,
    approved: options.approved === true,
  };
}

export function addScriptVersion(project: Project, version: ScriptVersion): { versions: ScriptVersion[]; approvedVersionId: string } {
  if (version.approved) {
    const others = project.scriptVersions.map((entry) => (entry.approved ? { ...entry, approved: false } : entry));
    return { versions: [version, ...others].slice(0, MAX_SCRIPT_VERSIONS), approvedVersionId: version.id };
  }
  const versions = [version, ...project.scriptVersions].slice(0, MAX_SCRIPT_VERSIONS);
  return { versions, approvedVersionId: project.approvedVersionId };
}

export function approvedVersionOf(project: Project): ScriptVersion | null {
  return project.scriptVersions.find((version) => version.id === project.approvedVersionId) ?? null;
}

export type ScriptStatus = { label: string; tone: "empty" | "draft" | "approved" | "changed"; approved: ScriptVersion | null };

export function scriptStatusOf(project: Project): ScriptStatus {
  const current = narrationText(project.scenes).trim();
  const approved = approvedVersionOf(project);
  if (!current) return { label: "No script", tone: "empty", approved };
  if (!approved) return { label: "Draft", tone: "draft", approved: null };
  const approvedText = approved.text.trim();
  return approvedText === current
    ? { label: "Approved", tone: "approved", approved }
    : { label: "Changed after approval", tone: "changed", approved };
}

/* ------------------------------------------------------------------ */
/* Prompter handoff                                                    */
/* ------------------------------------------------------------------ */

export type PrompterFormat = "narration" | "headings" | "stage";

/** Builds the speaking script. Visual directions and notes are only added in the explicit stage format. */
export function prompterScriptText(
  scenes: readonly Scene[],
  options: { format: PrompterFormat; includePauses: boolean; includeTitles?: boolean }
): string {
  const parts: string[] = [];
  for (let index = 0; index < scenes.length; index += 1) {
    const scene = scenes[index];
    if (scene.hidden) continue;
    const block: string[] = [];
    const isHeading = scene.heading === "chapter" || scene.heading === "section";
    if (isHeading) {
      if (options.format === "headings" || options.format === "stage") {
        block.push(scene.heading === "chapter" ? `# ${scene.title || "Chapter"}` : `## ${scene.title || "Section"}`);
      }
    } else if (options.format === "headings" || (options.includeTitles && options.format !== "narration")) {
      block.push(`## ${scene.title.trim() || `Scene ${index + 1}`}`);
    }
    if (options.format === "stage" && !isHeading) {
      const cues = [scene.shotType, scene.cameraAngle, scene.cameraMovement].filter(Boolean).join(", ");
      const direction = [cues, scene.visual, scene.onScreen ? `On screen: ${scene.onScreen}` : ""].filter(Boolean).join(" — ") || `Visual for ${scene.title.trim() || `scene ${index + 1}`}`;
      block.push(`[Stage direction: ${direction}]`);
    }
    if (options.includePauses && scene.pauseBefore > 0) block.push(`[pause ${scene.pauseBefore}s]`);
    const speech = (scene.narration || "").trim();
    if (speech) block.push(speech);
    if (options.includePauses && scene.pauseAfter > 0) block.push(`[pause ${scene.pauseAfter}s]`);
    if (block.length > 0) parts.push(block.join("\n"));
    if (options.includePauses && options.format === "narration" && !speech && !isHeading) {
      // Nothing to say in this scene. No pause marker is needed.
    }
  }
  return parts.join("\n\n");
}

export function buildPrompterHandoff(
  project: Project,
  options: { scope: "all" | "selected" | "approved"; sceneIds?: readonly string[]; format: PrompterFormat; includePauses: boolean }
): { ok: boolean; handoff?: PrompterHandoff; reason?: string } {
  let sourceScenes = project.scenes.filter((scene) => !scene.hidden);
  let sourceVersionId = "";
  if (options.scope === "approved") {
    const approved = approvedVersionOf(project);
    if (!approved) return { ok: false, reason: "There is no approved script version yet. Approve a version first." };
    sourceScenes = approved.scenes.filter((scene) => !scene.hidden);
    sourceVersionId = approved.id;
  } else if (options.scope === "selected") {
    const set = new Set(options.sceneIds ?? []);
    sourceScenes = sourceScenes.filter((scene) => set.has(scene.id));
    if (sourceScenes.length === 0) return { ok: false, reason: "Select at least one scene first." };
  }
  if (sourceScenes.length === 0) return { ok: false, reason: "There are no scenes to send. Add scenes and narration first." };
  const text = cleanText(prompterScriptText(sourceScenes, { format: options.format, includePauses: options.includePauses }), 40000);
  if (!text) return { ok: false, reason: "These scenes have no narration yet." };
  return {
    ok: true,
    handoff: {
      text,
      sceneIds: sourceScenes.map((scene) => scene.id).slice(0, MAX_HANDOFF_SCENES),
      format: options.format,
      includePauses: options.includePauses,
      sourceVersionId,
      createdAt: Date.now(),
      sceneCount: sourceScenes.length,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Editor transfer                                                     */
/* ------------------------------------------------------------------ */

export type TransferMediaItem = { id: string; name: string; kind: "video" | "audio" | "image"; duration: number; type: string };

export function transferMediaCatalog(project: Project): TransferMediaItem[] {
  const items: TransferMediaItem[] = [];
  for (const clip of project.clips) {
    const kind = mediaKindFromType(clip.type, clip.name);
    items.push({ id: clip.id, name: clip.name, kind: kind === "audio" || kind === "image" ? kind : "video", duration: clip.duration, type: clip.type });
  }
  for (const item of project.media) {
    const kind = mediaKindFromType(item.type, item.name);
    items.push({ id: item.id, name: item.name, kind: kind === "video" ? "video" : kind === "image" ? "image" : "audio", duration: item.duration, type: item.type });
  }
  return items;
}

export type EditorTransferResult = { timeline: Timeline; transfer: StoryboardTransfer };

/**
 * Puts the visible scenes on the timeline in scene order.
 * Clips from an earlier transfer are replaced. Every other timeline clip stays.
 */
export function buildEditorTransfer(project: Project): EditorTransferResult {
  const previous = project.storyboardTransfer;
  let timeline = project.timeline;
  if (previous && previous.clipIds.length > 0) {
    timeline = removeTimelineClips(timeline, previous.clipIds);
  }
  const catalog = transferMediaCatalog(project);
  const added: string[] = [];
  const transferScenes: StoryboardTransferScene[] = [];
  let cursor = 0;

  function addClip(options: Parameters<typeof addTimelineClip>[1]): string {
    const beforeIds = new Set(timeline.clips.map((clip) => clip.id));
    const next = addTimelineClip(timeline, options);
    if (next === timeline) return "";
    timeline = next;
    const fresh = timeline.clips.find((clip) => !beforeIds.has(clip.id));
    if (fresh && !added.includes(fresh.id)) {
      added.push(fresh.id);
      return fresh.id;
    }
    return "";
  }

  project.scenes.forEach((scene, index) => {
    if (scene.hidden) return;
    const seconds = clampSeconds(scene.seconds, 5);
    const startSec = cursor;
    const endSec = cursor + seconds;
    cursor = endSec;
    const title = scene.title || `Scene ${index + 1}`;

    {
      const text = scene.onScreen.trim() || scene.title.trim() || title;
      const textId = addClip({ kind: "text", text, name: title, duration: seconds, startSec });
      if (textId) {
        timeline = setTimelineClipTextStyle(timeline, textId, {
          color: scene.textColor || "#ffffff",
          position: scene.textPlacement,
          align: "center",
          background: false,
          size: scene.heading ? 7 : 6.5,
          weight: 800,
        });
        timeline = setTimelineClipDuration(timeline, textId, seconds);
      }
    }

    const media = scene.mediaId ? catalog.find((item) => item.id === scene.mediaId) : undefined;
    if (media && media.kind === "audio") {
      const audioId = addClip({ kind: "audio", sourceId: media.id, name: media.name, duration: media.duration || seconds, startSec });
      if (audioId && scene.transitionIn && isTransitionKind(scene.transitionIn)) {
        // Sound clips do not carry picture transitions.
      }
    } else if (media) {
      const mediaId = addClip({ kind: media.kind, sourceId: media.id, name: title === media.name ? media.name : `${title} — ${media.name}`, duration: media.duration || seconds, startSec });
      if (mediaId && scene.transitionOut && isTransitionKind(scene.transitionOut)) {
        timeline = setTimelineClipTransition(timeline, mediaId, { type: scene.transitionOut });
      }
    }

    const audioTracks: { id: string; label: string }[] = [
      { id: scene.voiceId, label: "Voiceover" },
      { id: scene.musicId, label: "Music" },
      { id: scene.dialogueId, label: "Dialogue" },
    ];
    const usedAudio = new Set<string>();
    for (const track of audioTracks) {
      if (!track.id || usedAudio.has(track.id)) continue;
      const item = catalog.find((entry) => entry.id === track.id && entry.kind === "audio");
      if (!item) continue;
      usedAudio.add(track.id);
      addClip({ kind: "audio", sourceId: item.id, name: `${title} · ${item.name}`, duration: item.duration || seconds, startSec });
    }

    transferScenes.push({
      sceneId: scene.id,
      title,
      narration: scene.narration,
      onScreen: scene.onScreen,
      visual: scene.visual,
      audioNote: scene.audioNote,
      dialogue: scene.dialogue,
      cta: scene.cta,
      seconds,
      startSec,
      endSec,
      transitionIn: scene.transitionIn,
      transitionOut: scene.transitionOut,
      mediaId: scene.mediaId,
      mediaName: scene.mediaName || media?.name || "",
      shotType: scene.shotType,
      cameraAngle: scene.cameraAngle,
      cameraMovement: scene.cameraMovement,
    });
  });

  return {
    timeline,
    transfer: {
      sentAt: Date.now(),
      sceneIds: transferScenes.map((entry) => entry.sceneId),
      clipIds: added,
      scenes: transferScenes,
      count: transferScenes.length,
    },
  };
}

/** A complete, self-contained storyboard file for backup or sharing. */
export function storyboardExportJson(project: Project, brandName: string = ""): string {
  return JSON.stringify(
    {
      format: "clipwright-storyboard",
      version: 1,
      exportedAt: new Date().toISOString(),
      brand: brandName,
      project: {
        name: project.name,
        videoTitle: project.videoTitle,
        description: project.description,
        objective: project.objective,
        aspect: project.aspect,
        audience: project.audience,
        tone: project.tone,
        platform: project.platform,
      },
      scriptStatus: scriptStatusOf(project).label,
      scriptBrief: project.scriptBrief,
      scenes: project.scenes,
      versions: project.scriptVersions.map((version) => ({ id: version.id, label: version.label, origin: version.origin, createdAt: version.createdAt, approved: version.approved, words: wordsOf(version.text) })),
      runtimeSeconds: totalSeconds(project.scenes),
      words: wordsOf(narrationText(project.scenes)),
      prompterHandoff: project.prompterHandoff,
      storyboardTransfer: project.storyboardTransfer,
    },
    null,
    2
  );
}

export function placeLabel(placement: ScenePlacement): string {
  return placement === "top" ? "Top" : placement === "bottom" ? "Bottom" : "Center";
}

export function narrationTextOf(scenes: readonly Scene[]): string {
  return narrationText(scenes.filter((scene) => !scene.hidden));
}
