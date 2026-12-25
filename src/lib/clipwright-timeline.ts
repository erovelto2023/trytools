/**
 * Timeline model for the Clipwright editor engine. Pure data and pure
 * functions only: tracks, clips, keyframes, snapping and the frame plan that
 * the preview and export engines read. Nothing here touches the DOM, so the
 * same code runs in the browser and in Node tests.
 */
import type { ClipItem } from "./clipwright.ts";

export type TrackKind = "video" | "overlay" | "text" | "audio";
export type TimelineMediaKind = "video" | "audio" | "image" | "text" | "shape";
export type TimelineProperty = "x" | "y" | "scale" | "rotation" | "opacity" | "volume";
export type KeyframeEase = "linear" | "easeIn" | "easeOut" | "easeInOut";

/** Picture grade values: brightness, contrast and saturation in percent, temperature and vignette from 0 to 100. */
export type TimelineGrade = {
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
  vignette: number;
};

/** Sound tools for a clip: EQ gains in dB, plus switches for compression, noise cut and ducking. */
export type TimelineAudio = {
  low: number;
  mid: number;
  high: number;
  compress: boolean;
  denoise: boolean;
  duck: boolean;
};

/** Crop edges of a picture clip, as fractions of the source frame. */
export type TimelineCrop = { left: number; right: number; top: number; bottom: number };

/** Colour key for a picture clip: removes one colour, like a green screen. */
export type TimelineChroma = { on: boolean; color: string; tolerance: number };

export type TimelineMaskId = "" | "circle" | "rounded";
export type SpeedCurveId = "" | "montage" | "hero" | "bullet";
export type TextAnimationId = "" | "pop" | "slide" | "typewriter";
export type TimelineFontId = "sans" | "serif" | "mono" | "display";
export type TimelineMarker = { id: string; atSec: number; label: string };

export type TimelineTransform = {
  /** Offset from the frame centre, as a fraction of the frame width or height. */
  x: number;
  y: number;
  scale: number;
  /** Degrees, clockwise. */
  rotation: number;
  opacity: number;
};

export type TimelineKeyframe = {
  id: string;
  property: TimelineProperty;
  /** Seconds from the start of the clip on the timeline. */
  atSec: number;
  value: number;
  /** Easing of the move from the keyframe before this one to this one. */
  ease: KeyframeEase;
};

export type TimelineTextStyle = {
  /** Text height as a percent of the frame height. */
  size: number;
  color: string;
  weight: number;
  align: "left" | "center" | "right";
  position: "top" | "middle" | "bottom";
  background: boolean;
  font: TimelineFontId;
  /** Outline thickness around the letters, as a fraction of the letter height. Zero is no outline. */
  outline: number;
  outlineColor: string;
  shadow: boolean;
  /** Short entrance animation for titles and captions. */
  animation: TextAnimationId;
};

export type TimelineTrack = {
  id: string;
  kind: TrackKind;
  name: string;
  locked: boolean;
  muted: boolean;
  hidden: boolean;
  /** A short note about this track. It shows in a tooltip on the track header. */
  note: string;
};

export type TimelineClip = {
  id: string;
  trackId: string;
  kind: TimelineMediaKind;
  /** The media library item this clip plays. Empty for text clips. */
  sourceId: string;
  name: string;
  /** Start on the timeline, in seconds. */
  startSec: number;
  /** In point inside the source media, in seconds. */
  inSec: number;
  /** Out point inside the source media, in seconds. */
  outSec: number;
  /** Playback speed: 1 is normal. Output length is (outSec - inSec) / speed. */
  speed: number;
  /** Sound level for this clip: 1 is normal, 0 is silent. */
  volume: number;
  transform: TimelineTransform;
  text: string;
  textStyle: TimelineTextStyle;
  effect: string;
  /** Clip-to-clip transition that starts with this clip: "", "crossfade", "dip" or "slide". */
  transition: string;
  /** Length of the transition, in seconds. */
  transitionSec: number;
  /** Sound fade at the start of the clip, in seconds. */
  fadeInSec: number;
  /** Sound fade at the end of the clip, in seconds. */
  fadeOutSec: number;
  /** One-click look preset id, "" for none, or "custom" after the grade sliders change. */
  look: string;
  grade: TimelineGrade;
  /** Picture effect id: "", "grain", "vhs", "glitch" or "leak". */
  fx: string;
  /** Strength of the picture effect, 0 to 1. */
  fxAmount: number;
  audio: TimelineAudio;
  /** Shape id for shape clips: "box", "circle", "pill" or "bar". */
  shape: string;
  shapeColor: string;
  keyframes: TimelineKeyframe[];
  /** Crop edges for video and image clips. */
  crop: TimelineCrop;
  /** True when the picture is flipped left to right. */
  mirror: boolean;
  chroma: TimelineChroma;
  mask: TimelineMaskId;
  /** Speed curve preset that changes the pace inside the clip. Empty is a steady speed. */
  speedCurve: SpeedCurveId;
};

export type Timeline = {
  version: 2;
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  /** Named points on the timeline, such as beats or notes. */
  markers: TimelineMarker[];
};

export const TIMELINE_VERSION = 2 as const;
export const MAX_TRACKS = 12;
export const MAX_TRACK_NOTE = 240;
export const MAX_TIMELINE_CLIPS = 100;
export const MAX_KEYFRAMES = 500;
export const MIN_TIMELINE_CLIP = 0.1;
export const MIN_SPEED = 0.25;
export const MAX_SPEED = 4;
export const MAX_VOLUME = 2;
export const DEFAULT_TEXT_SECONDS = 3;
export const DEFAULT_IMAGE_SECONDS = 5;
export const DEFAULT_TRANSITION_SECONDS = 0.8;
export const MIN_TRANSITION_SECONDS = 0.1;
export const MAX_TRANSITION_SECONDS = 3;
export const MAX_AUDIO_FADE_SECONDS = 10;
export const DEFAULT_FX_AMOUNT = 0.6;
export const DEFAULT_SHAPE = "box";
export const DEFAULT_SHAPE_COLOR = "#5aa9ff";
export const MIN_EQ_DB = -12;
export const MAX_EQ_DB = 12;
/** How much of its volume a ducked clip keeps while a voice clip plays. */
export const DUCK_REDUCTION = 0.7;

export const DEFAULT_GRADE: TimelineGrade = { brightness: 100, contrast: 100, saturation: 100, temperature: 0, vignette: 0 };
export const DEFAULT_AUDIO_TOOLS: TimelineAudio = { low: 0, mid: 0, high: 0, compress: false, denoise: false, duck: false };
export const DEFAULT_CROP: TimelineCrop = { left: 0, right: 0, top: 0, bottom: 0 };
export const MAX_CROP_EDGE = 0.45;
export const DEFAULT_CHROMA: TimelineChroma = { on: false, color: "#00b140", tolerance: 0.28 };
export const MIN_CHROMA_TOLERANCE = 0.05;
export const MAX_CHROMA_TOLERANCE = 0.7;
export const MAX_MARKERS = 200;
export const MAX_TEXT_OUTLINE = 0.2;

export const CHROMA_COLORS: { value: string; label: string }[] = [
  { value: "#00b140", label: "Green" },
  { value: "#0047ab", label: "Blue" },
  { value: "#ff00ff", label: "Magenta" },
];

export const CLIP_MASKS: { id: TimelineMaskId; label: string }[] = [
  { id: "", label: "None" },
  { id: "circle", label: "Circle" },
  { id: "rounded", label: "Rounded box" },
];

export const SPEED_CURVES: { id: SpeedCurveId; label: string; hint: string }[] = [
  { id: "", label: "Steady", hint: "One speed for the whole clip." },
  { id: "montage", label: "Montage", hint: "Slow at the ends, fast in the middle." },
  { id: "hero", label: "Hero", hint: "Fast at the ends, slow in the middle." },
  { id: "bullet", label: "Bullet", hint: "Starts slow and ends fast." },
];

export const TEXT_FONTS: { id: TimelineFontId; label: string; stack: string }[] = [
  { id: "sans", label: "Sans", stack: 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif' },
  { id: "serif", label: "Serif", stack: 'Georgia, "Times New Roman", serif' },
  { id: "mono", label: "Mono", stack: 'ui-monospace, Consolas, "Courier New", monospace' },
  { id: "display", label: "Display", stack: 'Impact, "Arial Black", "Segoe UI Black", sans-serif' },
];

export const TEXT_ANIMATIONS: { id: TextAnimationId; label: string }[] = [
  { id: "", label: "None" },
  { id: "pop", label: "Pop in" },
  { id: "slide", label: "Slide up" },
  { id: "typewriter", label: "Typewriter" },
];

export const CLIP_LOOKS: { id: string; label: string; grade: TimelineGrade }[] = [
  { id: "", label: "None", grade: { ...DEFAULT_GRADE } },
  { id: "vivid", label: "Vivid", grade: { brightness: 104, contrast: 112, saturation: 140, temperature: 6, vignette: 0 } },
  { id: "warm", label: "Warm", grade: { brightness: 104, contrast: 102, saturation: 112, temperature: 45, vignette: 8 } },
  { id: "cool", label: "Cool", grade: { brightness: 102, contrast: 104, saturation: 106, temperature: -45, vignette: 6 } },
  { id: "mono", label: "Mono", grade: { brightness: 102, contrast: 112, saturation: 0, temperature: 0, vignette: 12 } },
  { id: "faded", label: "Faded film", grade: { brightness: 108, contrast: 88, saturation: 82, temperature: 14, vignette: 26 } },
  { id: "night", label: "Night", grade: { brightness: 88, contrast: 114, saturation: 92, temperature: -35, vignette: 40 } },
];

export const CLIP_FX: { id: string; label: string }[] = [
  { id: "", label: "None" },
  { id: "grain", label: "Film grain" },
  { id: "vhs", label: "VHS" },
  { id: "glitch", label: "Glitch" },
  { id: "leak", label: "Light leak" },
];

export const CLIP_SHAPES: { id: string; label: string }[] = [
  { id: "box", label: "Box" },
  { id: "circle", label: "Circle" },
  { id: "pill", label: "Pill" },
  { id: "bar", label: "Bar" },
];

export const KEYFRAME_EASES: { id: KeyframeEase; label: string }[] = [
  { id: "linear", label: "Linear" },
  { id: "easeIn", label: "Ease in" },
  { id: "easeOut", label: "Ease out" },
  { id: "easeInOut", label: "Ease in and out" },
];

export const TRACK_KIND_LABELS: Record<TrackKind, string> = {
  video: "Video",
  overlay: "Overlay",
  text: "Text",
  audio: "Audio",
};

export const TIMELINE_PROPERTIES: TimelineProperty[] = ["x", "y", "scale", "rotation", "opacity", "volume"];

export const DEFAULT_TRANSFORM: TimelineTransform = { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 };

export const DEFAULT_TEXT_STYLE: TimelineTextStyle = {
  size: 7,
  color: "#ffffff",
  weight: 700,
  align: "center",
  position: "bottom",
  background: true,
  font: "sans",
  outline: 0,
  outlineColor: "#000000",
  shadow: false,
  animation: "",
};

/** Default track order from front to back. A track higher in the list draws in front in the preview. */
const TRACK_KIND_ORDER: TrackKind[] = ["text", "overlay", "video", "audio"];

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function makeTimelineId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** True when an in and out point leave less than the minimum clip length. Tolerates float noise. */
function tooShort(inSec: number, outSec: number): boolean {
  return Math.round((outSec - inSec) * 100) < Math.round(MIN_TIMELINE_CLIP * 100);
}

function finite(value: unknown, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function cleanLine(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function cleanBlock(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .slice(0, max);
}

function isTrackKind(value: unknown): value is TrackKind {
  return value === "video" || value === "overlay" || value === "text" || value === "audio";
}

function isMediaKind(value: unknown): value is TimelineMediaKind {
  return value === "video" || value === "audio" || value === "image" || value === "text" || value === "shape";
}

function isKeyframeEase(value: unknown): value is KeyframeEase {
  return value === "linear" || value === "easeIn" || value === "easeOut" || value === "easeInOut";
}

function isFxId(value: unknown): value is "" | "grain" | "vhs" | "glitch" | "leak" {
  return value === "" || value === "grain" || value === "vhs" || value === "glitch" || value === "leak";
}

function isSpeedCurveId(value: unknown): value is SpeedCurveId {
  return value === "" || value === "montage" || value === "hero" || value === "bullet";
}

function isMaskId(value: unknown): value is TimelineMaskId {
  return value === "" || value === "circle" || value === "rounded";
}

function isFontId(value: unknown): value is TimelineFontId {
  return value === "sans" || value === "serif" || value === "mono" || value === "display";
}

function isTextAnimation(value: unknown): value is TextAnimationId {
  return value === "" || value === "pop" || value === "slide" || value === "typewriter";
}

function sanitizeCrop(raw: unknown): TimelineCrop {
  const row = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const edge = (value: unknown) => Math.round(clamp(finite(value, 0), 0, MAX_CROP_EDGE) * 100) / 100;
  let left = edge(row.left);
  let right = edge(row.right);
  let top = edge(row.top);
  let bottom = edge(row.bottom);
  // Opposite edges may take at most 90 percent of the frame, so something always stays.
  if (left + right > 0.9) right = Math.max(0, Math.round((0.9 - left) * 100) / 100);
  if (top + bottom > 0.9) bottom = Math.max(0, Math.round((0.9 - top) * 100) / 100);
  return { left, right, top, bottom };
}

function sanitizeChroma(raw: unknown): TimelineChroma {
  const row = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    on: Boolean(row.on),
    color: isColor(row.color) ? row.color : DEFAULT_CHROMA.color,
    tolerance: Math.round(clamp(finite(row.tolerance, DEFAULT_CHROMA.tolerance), MIN_CHROMA_TOLERANCE, MAX_CHROMA_TOLERANCE) * 100) / 100,
  };
}

function clampGradeValue(key: keyof TimelineGrade, value: unknown, fallback: number): number {
  const number = finite(value, fallback);
  if (key === "brightness") return Math.round(clamp(number, 30, 180));
  if (key === "contrast") return Math.round(clamp(number, 30, 200));
  if (key === "saturation") return Math.round(clamp(number, 0, 250));
  if (key === "temperature") return Math.round(clamp(number, -100, 100));
  return Math.round(clamp(number, 0, 100));
}

function sanitizeGrade(raw: unknown): TimelineGrade {
  const row = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    brightness: clampGradeValue("brightness", row.brightness, DEFAULT_GRADE.brightness),
    contrast: clampGradeValue("contrast", row.contrast, DEFAULT_GRADE.contrast),
    saturation: clampGradeValue("saturation", row.saturation, DEFAULT_GRADE.saturation),
    temperature: clampGradeValue("temperature", row.temperature, DEFAULT_GRADE.temperature),
    vignette: clampGradeValue("vignette", row.vignette, DEFAULT_GRADE.vignette),
  };
}

function gradeEquals(a: TimelineGrade, b: TimelineGrade): boolean {
  return (
    a.brightness === b.brightness &&
    a.contrast === b.contrast &&
    a.saturation === b.saturation &&
    a.temperature === b.temperature &&
    a.vignette === b.vignette
  );
}

function sanitizeAudioTools(raw: unknown): TimelineAudio {
  const row = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const eq = (value: unknown) => Math.round(clamp(finite(value, 0), MIN_EQ_DB, MAX_EQ_DB) * 10) / 10;
  return {
    low: eq(row.low),
    mid: eq(row.mid),
    high: eq(row.high),
    compress: Boolean(row.compress),
    denoise: Boolean(row.denoise),
    duck: Boolean(row.duck),
  };
}

function isProperty(value: unknown): value is TimelineProperty {
  return value === "x" || value === "y" || value === "scale" || value === "rotation" || value === "opacity" || value === "volume";
}

function isColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-f]{3,8}$/i.test(value);
}

function trackRank(kind: TrackKind): number {
  return TRACK_KIND_ORDER.indexOf(kind);
}

/** Inserts a track at its default place in the front-to-back list, in front of other tracks of the same kind. */
function insertTrackByKind(tracks: TimelineTrack[], track: TimelineTrack): TimelineTrack[] {
  const rank = trackRank(track.kind);
  let insertAt = tracks.length;
  for (let i = 0; i < tracks.length; i += 1) {
    if (trackRank(tracks[i].kind) >= rank) {
      insertAt = i;
      break;
    }
  }
  const next = [...tracks];
  next.splice(insertAt, 0, track);
  return next;
}

/** Track kinds that can hold a clip of this media kind. The first one is the default. */
export function allowedTrackKinds(kind: TimelineMediaKind): TrackKind[] {
  if (kind === "text") return ["text"];
  if (kind === "audio") return ["audio"];
  if (kind === "shape") return ["overlay", "video"];
  return ["video", "overlay"];
}

export function trackKindForMedia(kind: TimelineMediaKind): TrackKind {
  return allowedTrackKinds(kind)[0];
}

/** Clamps a keyframe value to the range the property allows. */
export function clampPropertyValue(property: TimelineProperty, value: number): number {
  const number = finite(value, 0);
  if (property === "x" || property === "y") return Math.round(clamp(number, -2, 2) * 100) / 100;
  if (property === "scale") return Math.round(clamp(number, 0.05, 10) * 1000) / 1000;
  if (property === "rotation") return Math.round(clamp(number, -360, 360) * 10) / 10;
  if (property === "opacity") return Math.round(clamp(number, 0, 1) * 1000) / 1000;
  return Math.round(clamp(number, 0, MAX_VOLUME) * 1000) / 1000;
}

/* ------------------------------------------------------------------ */
/* Creation, cleaning and migration                                    */
/* ------------------------------------------------------------------ */

export function createTrack(kind: TrackKind, name?: string, id?: string): TimelineTrack {
  return {
    id: cleanLine(id, 60) || makeTimelineId("track"),
    kind,
    name: cleanLine(name, 60) || TRACK_KIND_LABELS[kind],
    locked: false,
    muted: false,
    hidden: false,
    note: "",
  };
}

/** A new timeline holds one text track, one video track and one audio track, from front to back. */
export function createTimeline(): Timeline {
  return {
    version: TIMELINE_VERSION,
    tracks: [createTrack("text", "Text 1", "track-text-1"), createTrack("video", "Video 1", "track-video-1"), createTrack("audio", "Audio 1", "track-audio-1")],
    clips: [],
    markers: [],
  };
}

function sanitizeTransform(raw: unknown): TimelineTransform {
  const row = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    x: clampPropertyValue("x", finite(row.x, DEFAULT_TRANSFORM.x)),
    y: clampPropertyValue("y", finite(row.y, DEFAULT_TRANSFORM.y)),
    scale: clampPropertyValue("scale", finite(row.scale, DEFAULT_TRANSFORM.scale)),
    rotation: clampPropertyValue("rotation", finite(row.rotation, DEFAULT_TRANSFORM.rotation)),
    opacity: clampPropertyValue("opacity", finite(row.opacity, DEFAULT_TRANSFORM.opacity)),
  };
}

function sanitizeTextStyle(raw: unknown): TimelineTextStyle {
  const row = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const align = row.align === "left" || row.align === "right" ? row.align : "center";
  const position = row.position === "top" || row.position === "middle" ? row.position : "bottom";
  return {
    size: Math.round(clamp(finite(row.size, DEFAULT_TEXT_STYLE.size), 2, 25) * 10) / 10,
    color: isColor(row.color) ? row.color : DEFAULT_TEXT_STYLE.color,
    weight: Math.round(clamp(finite(row.weight, DEFAULT_TEXT_STYLE.weight), 300, 900) / 100) * 100,
    align,
    position,
    background: row.background === undefined ? true : Boolean(row.background),
    font: isFontId(row.font) ? row.font : DEFAULT_TEXT_STYLE.font,
    outline: Math.round(clamp(finite(row.outline, 0), 0, MAX_TEXT_OUTLINE) * 100) / 100,
    outlineColor: isColor(row.outlineColor) ? row.outlineColor : DEFAULT_TEXT_STYLE.outlineColor,
    shadow: Boolean(row.shadow),
    animation: isTextAnimation(row.animation) ? row.animation : DEFAULT_TEXT_STYLE.animation,
  };
}

function sanitizeTrack(raw: unknown, index: number): TimelineTrack | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  if (!isTrackKind(row.kind)) return null;
  return {
    id: cleanLine(row.id, 60) || `track-${index + 1}`,
    kind: row.kind,
    name: cleanLine(row.name, 60) || TRACK_KIND_LABELS[row.kind],
    locked: Boolean(row.locked),
    muted: Boolean(row.muted),
    hidden: Boolean(row.hidden),
    note: cleanBlock(row.note, MAX_TRACK_NOTE).trim(),
  };
}

function sanitizeKeyframes(raw: unknown): TimelineKeyframe[] {
  if (!Array.isArray(raw)) return [];
  const frames: TimelineKeyframe[] = [];
  for (let i = 0; i < raw.length && frames.length < MAX_KEYFRAMES; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (!isProperty(row.property)) continue;
    const atSec = Number(row.atSec);
    if (!Number.isFinite(atSec) || atSec < 0) continue;
    frames.push({
      id: cleanLine(row.id, 60) || `key-${i + 1}`,
      property: row.property,
      atSec: round2(atSec),
      value: clampPropertyValue(row.property, finite(row.value, 0)),
      ease: isKeyframeEase(row.ease) ? row.ease : "linear",
    });
  }
  return frames;
}

function sanitizeTimelineClip(raw: unknown, index: number, tracks: readonly TimelineTrack[]): TimelineClip | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  if (!isMediaKind(row.kind)) return null;
  const allowed = allowedTrackKinds(row.kind);
  const trackId = cleanLine(row.trackId, 60);
  const found = tracks.find((track) => track.id === trackId && allowed.includes(track.kind));
  const track = found ?? tracks.find((item) => allowed.includes(item.kind));
  if (!track) return null;

  let inSec = Math.max(0, round2(finite(row.inSec, 0)));
  let outSec = Math.max(0, round2(finite(row.outSec, inSec + DEFAULT_TEXT_SECONDS)));
  if (tooShort(inSec, outSec)) outSec = round2(inSec + MIN_TIMELINE_CLIP);
  const startSec = Math.max(0, round2(finite(row.startSec, 0)));
  const fastest = Math.max(MIN_SPEED, Math.min(MAX_SPEED, (outSec - inSec) / MIN_TIMELINE_CLIP));
  const speed = round2(clamp(finite(row.speed, 1), MIN_SPEED, fastest));
  return {
    id: cleanLine(row.id, 60) || `tlclip-${index + 1}`,
    trackId: track.id,
    kind: row.kind,
    sourceId: row.kind === "text" || row.kind === "shape" ? "" : cleanLine(row.sourceId, 60),
    name:
      cleanLine(row.name, 140) ||
      (row.kind === "text" ? cleanBlock(row.text, 40) || "Text" : row.kind === "shape" ? "Shape" : "Clip"),
    startSec,
    inSec,
    outSec,
    speed,
    volume: clampPropertyValue("volume", finite(row.volume, 1)),
    transform: sanitizeTransform(row.transform),
    text: cleanBlock(row.text, 500),
    textStyle: sanitizeTextStyle(row.textStyle),
    effect: cleanLine(row.effect, 40),
    transition: (row.kind === "video" || row.kind === "image") && isTransitionKind(row.transition) ? row.transition : "",
    transitionSec:
      Math.round(clamp(finite(row.transitionSec, DEFAULT_TRANSITION_SECONDS), MIN_TRANSITION_SECONDS, MAX_TRANSITION_SECONDS) * 100) / 100,
    fadeInSec:
      row.kind === "text" || row.kind === "shape"
        ? 0
        : Math.round(clamp(finite(row.fadeInSec, 0), 0, MAX_AUDIO_FADE_SECONDS) * 100) / 100,
    fadeOutSec:
      row.kind === "text" || row.kind === "shape"
        ? 0
        : Math.round(clamp(finite(row.fadeOutSec, 0), 0, MAX_AUDIO_FADE_SECONDS) * 100) / 100,
    look: cleanLine(row.look, 30),
    grade: sanitizeGrade(row.grade),
    fx: isFxId(row.fx) ? row.fx : "",
    fxAmount: Math.round(clamp(finite(row.fxAmount, DEFAULT_FX_AMOUNT), 0, 1) * 100) / 100,
    audio:
      row.kind === "audio" || row.kind === "video" ? sanitizeAudioTools(row.audio) : { ...DEFAULT_AUDIO_TOOLS },
    shape: row.kind === "shape" && CLIP_SHAPES.some((entry) => entry.id === row.shape) ? String(row.shape) : DEFAULT_SHAPE,
    shapeColor: isColor(row.shapeColor) ? row.shapeColor : DEFAULT_SHAPE_COLOR,
    keyframes: sanitizeKeyframes(row.keyframes),
    crop: row.kind === "video" || row.kind === "image" ? sanitizeCrop(row.crop) : { ...DEFAULT_CROP },
    mirror: Boolean(row.mirror),
    chroma: row.kind === "video" || row.kind === "image" ? sanitizeChroma(row.chroma) : { ...DEFAULT_CHROMA },
    mask: row.kind === "video" || row.kind === "image" ? (isMaskId(row.mask) ? row.mask : "") : "",
    speedCurve: row.kind === "text" || row.kind === "shape" ? "" : isSpeedCurveId(row.speedCurve) ? row.speedCurve : "",
  };
}

/** Turns saved or unknown data into a valid timeline. Always keeps at least one video track. */
export function sanitizeTimeline(raw: unknown): Timeline {
  const base = createTimeline();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
  const row = raw as Record<string, unknown>;
  let tracks: TimelineTrack[] = [];
  const seenTracks = new Set<string>();
  if (Array.isArray(row.tracks)) {
    for (let i = 0; i < row.tracks.length && tracks.length < MAX_TRACKS; i += 1) {
      const track = sanitizeTrack(row.tracks[i], tracks.length);
      if (!track || seenTracks.has(track.id)) continue;
      seenTracks.add(track.id);
      tracks.push(track);
    }
  }
  if (tracks.length === 0) tracks.push(...base.tracks);
  if (row.version !== TIMELINE_VERSION) {
    // Older timelines kept the track list in an unrelated order. Move tracks once into the stacking they had then.
    tracks = [...tracks].sort((a, b) => trackRank(a.kind) - trackRank(b.kind));
  }
  if (!tracks.some((track) => track.kind === "video")) {
    tracks = insertTrackByKind(
      tracks,
      createTrack("video", "Video 1", seenTracks.has("track-video-1") ? undefined : "track-video-1")
    );
  }
  const clips: TimelineClip[] = [];
  const seenClips = new Set<string>();
  if (Array.isArray(row.clips)) {
    for (let i = 0; i < row.clips.length && clips.length < MAX_TIMELINE_CLIPS; i += 1) {
      const clip = sanitizeTimelineClip(row.clips[i], clips.length, tracks);
      if (!clip || seenClips.has(clip.id)) continue;
      seenClips.add(clip.id);
      clips.push(clip);
    }
  }
  const markers: TimelineMarker[] = [];
  if (Array.isArray(row.markers)) {
    for (let i = 0; i < row.markers.length && markers.length < MAX_MARKERS; i += 1) {
      const item = row.markers[i];
      if (!item || typeof item !== "object") continue;
      const source = item as Record<string, unknown>;
      const atSec = Number(source.atSec);
      if (!Number.isFinite(atSec) || atSec < 0) continue;
      const id = cleanLine(source.id, 60) || makeTimelineId("mark");
      if (markers.some((marker) => marker.id === id)) continue;
      markers.push({
        id,
        atSec: round2(atSec),
        label: cleanLine(source.label, 60) || `Marker ${markers.length + 1}`,
      });
    }
    markers.sort((a, b) => a.atSec - b.atSec);
  }
  return { version: TIMELINE_VERSION, tracks, clips, markers };
}

function mediaKindForClip(clip: Pick<ClipItem, "type" | "name">): TimelineMediaKind {
  const type = String(clip.type ?? "").toLowerCase();
  const name = String(clip.name ?? "").toLowerCase();
  if (type.startsWith("audio/")) return "audio";
  if (type.startsWith("image/")) return "image";
  const ext = name.split(".").pop() ?? "";
  if (["mp3", "wav", "m4a", "aac", "ogg", "oga", "flac", "opus"].includes(ext)) return "audio";
  if (["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif"].includes(ext)) return "image";
  return "video";
}

/**
 * Builds a timeline from an old cut list (the simple mode). Clips sit back to
 * back in their list order, with the same in and out points.
 */
export function timelineFromClips(clips: readonly ClipItem[]): Timeline {
  const timeline = createTimeline();
  const videoTrack = timeline.tracks.find((track) => track.kind === "video");
  const audioTrack = timeline.tracks.find((track) => track.kind === "audio");
  if (!videoTrack || !audioTrack) return timeline;
  let videoCursor = 0;
  let audioCursor = 0;
  for (const clip of clips) {
    if (timeline.clips.length >= MAX_TIMELINE_CLIPS) break;
    const kind = mediaKindForClip(clip);
    const inSec = Math.max(0, round2(finite(clip.inSec, 0)));
    let outSec = Math.max(inSec + MIN_TIMELINE_CLIP, round2(finite(clip.outSec, clip.duration)));
    if (Number.isFinite(clip.duration) && clip.duration > 0) outSec = Math.min(outSec, round2(clip.duration));
    if (tooShort(inSec, outSec)) continue;
    const length = round2(outSec - inSec);
    if (kind === "audio") {
      timeline.clips.push({
        id: makeTimelineId("tlclip"),
        trackId: audioTrack.id,
        kind: "audio",
        sourceId: clip.id,
        name: clip.name,
        startSec: audioCursor,
        inSec,
        outSec,
        speed: 1,
        volume: 1,
        transform: { ...DEFAULT_TRANSFORM },
        text: "",
        textStyle: { ...DEFAULT_TEXT_STYLE },
        effect: "",
        transition: "",
        transitionSec: DEFAULT_TRANSITION_SECONDS,
        fadeInSec: 0,
        fadeOutSec: 0,
        look: "",
        grade: { ...DEFAULT_GRADE },
        fx: "",
        fxAmount: DEFAULT_FX_AMOUNT,
        audio: { ...DEFAULT_AUDIO_TOOLS },
        shape: DEFAULT_SHAPE,
        shapeColor: DEFAULT_SHAPE_COLOR,
        keyframes: [],
        crop: { ...DEFAULT_CROP },
        mirror: false,
        chroma: { ...DEFAULT_CHROMA },
        mask: "",
        speedCurve: "",
      });
      audioCursor = round2(audioCursor + length);
    } else {
      timeline.clips.push({
        id: makeTimelineId("tlclip"),
        trackId: videoTrack.id,
        kind,
        sourceId: clip.id,
        name: clip.name,
        startSec: videoCursor,
        inSec,
        outSec,
        speed: 1,
        volume: 1,
        transform: { ...DEFAULT_TRANSFORM },
        text: "",
        textStyle: { ...DEFAULT_TEXT_STYLE },
        effect: "",
        transition: "",
        transitionSec: DEFAULT_TRANSITION_SECONDS,
        fadeInSec: 0,
        fadeOutSec: 0,
        look: "",
        grade: { ...DEFAULT_GRADE },
        fx: "",
        fxAmount: DEFAULT_FX_AMOUNT,
        audio: { ...DEFAULT_AUDIO_TOOLS },
        shape: DEFAULT_SHAPE,
        shapeColor: DEFAULT_SHAPE_COLOR,
        keyframes: [],
        crop: { ...DEFAULT_CROP },
        mirror: false,
        chroma: { ...DEFAULT_CHROMA },
        mask: "",
        speedCurve: "",
      });
      videoCursor = round2(videoCursor + length);
    }
  }
  return timeline;
}

/**
 * Drops timeline clips whose media is gone, and trims clips to the length of
 * their media. Text clips do not need media, so they stay.
 */
export function bindTimelineToMedia(timeline: Timeline, media: readonly { id: string; duration: number }[]): Timeline {
  const lengths = new Map<string, number>();
  for (const item of media) lengths.set(item.id, Number.isFinite(item.duration) && item.duration > 0 ? item.duration : 0);
  const clips: TimelineClip[] = [];
  for (const clip of timeline.clips) {
    if (clip.kind === "text" || clip.kind === "shape") {
      clips.push(clip);
      continue;
    }
    const duration = lengths.get(clip.sourceId);
    if (duration === undefined) continue;
    if (duration < MIN_TIMELINE_CLIP) continue;
    let inSec = Math.min(clip.inSec, Math.max(0, duration - MIN_TIMELINE_CLIP));
    let outSec = Math.min(clip.outSec, duration);
    if (tooShort(inSec, outSec)) {
      inSec = 0;
      outSec = Math.min(duration, MIN_TIMELINE_CLIP);
    }
    if (tooShort(inSec, outSec)) continue;
    if (round2(inSec) !== clip.inSec || round2(outSec) !== clip.outSec) {
      clips.push({ ...clip, inSec: round2(inSec), outSec: round2(outSec) });
    } else {
      clips.push(clip);
    }
  }
  return { ...timeline, clips };
}

/**
 * Moves a video clip's sound onto a new audio clip on the first audio track,
 * and makes the video silent. Does nothing when there is no audio track.
 */
export function detachAudioFromClip(timeline: Timeline, clipId: string): Timeline {
  const clip = timeline.clips.find((item) => item.id === clipId);
  if (!clip || clip.kind !== "video" || !clip.sourceId) return timeline;
  if (timeline.clips.length >= MAX_TIMELINE_CLIPS) return timeline;
  const track = timeline.tracks.find((item) => item.kind === "audio");
  if (!track || track.locked) return timeline;
  const audioClip: TimelineClip = {
    ...clip,
    id: makeTimelineId("tlclip"),
    trackId: track.id,
    kind: "audio",
    name: `${clip.name} (audio)`.slice(0, 140),
    volume: clampPropertyValue("volume", clip.volume),
    keyframes: clip.keyframes
      .filter((frame) => frame.property === "volume")
      .map((frame) => ({ ...frame, id: makeTimelineId("key") })),
  };
  return {
    ...timeline,
    clips: [
      ...timeline.clips.map((item) =>
        item.id === clipId
          ? { ...item, volume: 0, keyframes: item.keyframes.filter((frame) => frame.property !== "volume") }
          : item
      ),
      audioClip,
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Tracks                                                              */
/* ------------------------------------------------------------------ */

export function addTrack(timeline: Timeline, kind: TrackKind, name?: string): Timeline {
  if (timeline.tracks.length >= MAX_TRACKS) return timeline;
  const count = timeline.tracks.filter((track) => track.kind === kind).length;
  const track = createTrack(kind, name || `${TRACK_KIND_LABELS[kind]} ${count + 1}`);
  return { ...timeline, tracks: insertTrackByKind(timeline.tracks, track) };
}

export function updateTrack(
  timeline: Timeline,
  id: string,
  patch: Partial<Pick<TimelineTrack, "name" | "locked" | "muted" | "hidden" | "note">>
): Timeline {
  return {
    ...timeline,
    tracks: timeline.tracks.map((track) => {
      if (track.id !== id) return track;
      const next = { ...track };
      if (patch.name !== undefined) next.name = cleanLine(patch.name, 60) || TRACK_KIND_LABELS[track.kind];
      if (patch.locked !== undefined) next.locked = Boolean(patch.locked);
      if (patch.muted !== undefined) next.muted = Boolean(patch.muted);
      if (patch.hidden !== undefined) next.hidden = Boolean(patch.hidden);
      if (patch.note !== undefined) next.note = cleanBlock(patch.note, MAX_TRACK_NOTE).trim();
      return next;
    }),
  };
}

export function removeTrack(timeline: Timeline, id: string): Timeline {
  if (!timeline.tracks.some((track) => track.id === id)) return timeline;
  const removed = timeline.tracks.find((track) => track.id === id);
  let tracks = timeline.tracks.filter((track) => track.id !== id);
  if (tracks.length === 0) return timeline;
  if (removed?.kind === "video" && !tracks.some((track) => track.kind === "video")) {
    const count = tracks.filter((track) => track.kind === "video").length;
    tracks = insertTrackByKind(tracks, createTrack("video", `Video ${count + 1}`));
  }
  const remainingIds = new Set(tracks.map((track) => track.id));
  return {
    ...timeline,
    tracks,
    clips: timeline.clips.filter((clip) => remainingIds.has(clip.trackId)),
  };
}

/** Moves a track one place up or down in the track list. */
export function moveTrack(timeline: Timeline, id: string, direction: -1 | 1): Timeline {
  const index = timeline.tracks.findIndex((track) => track.id === id);
  if (index < 0) return timeline;
  const target = index + direction;
  if (target < 0 || target >= timeline.tracks.length) return timeline;
  const tracks = [...timeline.tracks];
  const [moved] = tracks.splice(index, 1);
  tracks.splice(target, 0, moved);
  return { ...timeline, tracks };
}

/* ------------------------------------------------------------------ */
/* Clips                                                               */
/* ------------------------------------------------------------------ */

export function timelineClipLength(clip: Pick<TimelineClip, "inSec" | "outSec" | "speed">): number {
  const speed = Math.max(MIN_SPEED, Number.isFinite(clip.speed) ? clip.speed : 1);
  return Math.max(MIN_TIMELINE_CLIP, round2((clip.outSec - clip.inSec) / speed));
}

export function timelineClipEnd(clip: TimelineClip): number {
  return round2(clip.startSec + timelineClipLength(clip));
}

export function timelineDuration(timeline: Timeline): number {
  let end = 0;
  for (const clip of timeline.clips) {
    const clipEnd = timelineClipEnd(clip);
    if (clipEnd > end) end = clipEnd;
  }
  return round2(end);
}

/* ------------------------------------------------------------------ */
/* Speed curves                                                        */
/* ------------------------------------------------------------------ */

/** The pace shape of a speed curve, before it is scaled to keep the clip length. */
function curveShape(id: SpeedCurveId, p: number): number {
  if (id === "montage") return 0.45 + 1.1 * Math.sin(Math.PI * p);
  if (id === "hero") return 1.25 - 0.85 * Math.sin(Math.PI * p);
  if (id === "bullet") return 0.35 + 1.3 * p;
  return 1;
}

const speedCurveTotals: Partial<Record<SpeedCurveId, number>> = {};

function curveIntegral(id: SpeedCurveId, p: number): number {
  const top = clamp(p, 0, 1);
  if (id === "") return top;
  const steps = 64;
  const h = top / steps;
  let sum = 0;
  for (let i = 0; i < steps; i += 1) {
    const a = h * i;
    sum += (curveShape(id, a) + curveShape(id, a + h)) * 0.5 * h;
  }
  return sum;
}

/** The average pace of a curve. The curve is divided by it, so the clip keeps its length. */
export function speedCurveTotal(id: SpeedCurveId): number {
  if (id === "") return 1;
  const cached = speedCurveTotals[id];
  if (cached !== undefined) return cached;
  const total = curveIntegral(id, 1);
  speedCurveTotals[id] = total;
  return total;
}

/**
 * How fast the clip plays at a point, as a multiplier of its steady speed.
 * One is the steady speed, two is twice as fast.
 */
export function speedCurveFactor(id: SpeedCurveId, progress: number): number {
  if (id === "") return 1;
  const total = speedCurveTotal(id);
  if (total <= 0) return 1;
  return curveShape(id, clamp(progress, 0, 1)) / total;
}

/** Source seconds played after `localSec` output seconds of a clip, with its speed and speed curve. */
export function sourceOffsetAt(
  clip: Pick<TimelineClip, "inSec" | "outSec" | "speed" | "speedCurve">,
  localSec: number
): number {
  const speed = Math.max(MIN_SPEED, finite(clip.speed, 1));
  const span = Math.max(0, clip.outSec - clip.inSec);
  const length = Math.max(MIN_TIMELINE_CLIP, span / speed);
  const local = clamp(finite(localSec, 0), 0, length);
  const curve = clip.speedCurve;
  if (!curve) return Math.max(0, finite(localSec, 0)) * speed;
  const total = speedCurveTotal(curve);
  if (total <= 0) return local * speed;
  return span * (curveIntegral(curve, clamp(local / length, 0, 1)) / total);
}

export type AddTimelineClipOptions = {
  id?: string;
  trackId?: string;
  kind: TimelineMediaKind;
  sourceId?: string;
  name?: string;
  /** Full length of the source media, in seconds. */
  duration?: number;
  inSec?: number;
  outSec?: number;
  startSec?: number;
  text?: string;
};

function defaultSourceLength(kind: TimelineMediaKind, duration: unknown): number {
  const raw = Number(duration);
  if (Number.isFinite(raw) && raw > 0) return Math.max(MIN_TIMELINE_CLIP, round2(raw));
  return kind === "text" ? DEFAULT_TEXT_SECONDS : DEFAULT_IMAGE_SECONDS;
}

function appendableStart(timeline: Timeline, trackId: string): number {
  let maxEnd = 0;
  for (const clip of timeline.clips) {
    if (clip.trackId !== trackId) continue;
    const end = timelineClipEnd(clip);
    if (end > maxEnd) maxEnd = end;
  }
  return round2(maxEnd);
}

/** Adds a clip to the timeline. Without a track or start time it goes at the end of a free track. */
export function addTimelineClip(timeline: Timeline, options: AddTimelineClipOptions): Timeline {
  if (timeline.clips.length >= MAX_TIMELINE_CLIPS) return timeline;
  const kind = options.kind;
  const allowed = allowedTrackKinds(kind);
  const usable = (track: TimelineTrack | undefined): track is TimelineTrack =>
    Boolean(track && allowed.includes(track.kind) && !track.locked);
  let nextTimeline = timeline;
  let track = usable(options.trackId ? timeline.tracks.find((item) => item.id === options.trackId) : undefined)
    ? timeline.tracks.find((item) => item.id === options.trackId)
    : timeline.tracks.find(usable);
  if (!track) {
    if (timeline.tracks.length >= MAX_TRACKS) return timeline;
    nextTimeline = addTrack(timeline, trackKindForMedia(kind));
    track = nextTimeline.tracks.find(usable);
    if (!track) return timeline;
  }
  const duration = defaultSourceLength(kind, options.duration);
  const inSec = Math.max(0, round2(finite(options.inSec, 0)));
  let outSec = Math.min(duration, Math.max(0, round2(finite(options.outSec, duration))));
  if (tooShort(inSec, outSec)) outSec = Math.min(duration, round2(inSec + MIN_TIMELINE_CLIP));
  if (tooShort(inSec, outSec)) return nextTimeline;
  const startSec =
    options.startSec !== undefined ? Math.max(0, round2(finite(options.startSec, 0))) : appendableStart(nextTimeline, track.id);
  const text = kind === "text" ? cleanBlock(options.text, 500) : "";
  const clip: TimelineClip = {
    id: cleanLine(options.id, 60) || makeTimelineId("tlclip"),
    trackId: track.id,
    kind,
    sourceId: kind === "text" || kind === "shape" ? "" : cleanLine(options.sourceId, 60),
    name:
      cleanLine(options.name, 140) ||
      (kind === "text" ? cleanBlock(text, 40) || "Text" : kind === "shape" ? "Shape" : "Clip"),
    startSec,
    inSec,
    outSec,
    speed: 1,
    volume: 1,
    transform: { ...DEFAULT_TRANSFORM },
    text,
    textStyle: { ...DEFAULT_TEXT_STYLE },
    effect: "",
    transition: "",
    transitionSec: DEFAULT_TRANSITION_SECONDS,
    fadeInSec: 0,
    fadeOutSec: 0,
    look: "",
    grade: { ...DEFAULT_GRADE },
    fx: "",
    fxAmount: DEFAULT_FX_AMOUNT,
    audio: { ...DEFAULT_AUDIO_TOOLS },
    shape: DEFAULT_SHAPE,
    shapeColor: DEFAULT_SHAPE_COLOR,
    keyframes: [],
    crop: { ...DEFAULT_CROP },
    mirror: false,
    chroma: { ...DEFAULT_CHROMA },
    mask: "",
    speedCurve: "",
  };
  return { ...nextTimeline, clips: [...nextTimeline.clips, clip] };
}

export function removeTimelineClip(timeline: Timeline, id: string): Timeline {
  if (!timeline.clips.some((clip) => clip.id === id)) return timeline;
  return { ...timeline, clips: timeline.clips.filter((clip) => clip.id !== id) };
}

/** Copies a clip and places the copy right after the original on the same track. */
export function duplicateTimelineClip(timeline: Timeline, id: string): Timeline {
  if (timeline.clips.length >= MAX_TIMELINE_CLIPS) return timeline;
  const source = timeline.clips.find((clip) => clip.id === id);
  if (!source) return timeline;
  const track = timeline.tracks.find((item) => item.id === source.trackId);
  if (!track || track.locked) return timeline;
  const copy: TimelineClip = {
    ...source,
    id: makeTimelineId("tlclip"),
    startSec: timelineClipEnd(source),
    transform: { ...source.transform },
    textStyle: { ...source.textStyle },
    crop: { ...source.crop },
    chroma: { ...source.chroma },
    keyframes: source.keyframes.map((frame) => ({ ...frame, id: makeTimelineId("key") })),
  };
  return { ...timeline, clips: [...timeline.clips, copy] };
}

/**
 * Copies a clip and places the copy at a time. The copy stays on the same
 * track when that track is unlocked and accepts the clip. Else it goes on the
 * first unlocked track that accepts it. Fresh ids are made for the clip and
 * its keyframes.
 */
export function pasteTimelineClip(timeline: Timeline, source: TimelineClip, atSec: number): Timeline {
  if (timeline.clips.length >= MAX_TIMELINE_CLIPS) return timeline;
  const allowed = allowedTrackKinds(source.kind);
  const own = timeline.tracks.find(
    (track) => track.id === source.trackId && !track.locked && allowed.includes(track.kind)
  );
  const track = own ?? timeline.tracks.find((item) => !item.locked && allowed.includes(item.kind));
  if (!track) return timeline;
  const copy: TimelineClip = {
    ...source,
    id: makeTimelineId("tlclip"),
    trackId: track.id,
    startSec: Math.max(0, round2(finite(atSec, 0))),
    transform: { ...source.transform },
    textStyle: { ...source.textStyle },
    crop: { ...source.crop },
    chroma: { ...source.chroma },
    audio: { ...source.audio },
    grade: { ...source.grade },
    keyframes: source.keyframes.map((frame) => ({ ...frame, id: makeTimelineId("key") })),
  };
  return { ...timeline, clips: [...timeline.clips, copy] };
}

function patchClip(timeline: Timeline, id: string, patch: (clip: TimelineClip) => TimelineClip): Timeline {
  if (!timeline.clips.some((clip) => clip.id === id)) return timeline;
  let changed = false;
  const clips = timeline.clips.map((clip) => {
    if (clip.id !== id) return clip;
    const next = patch(clip);
    if (next !== clip) changed = true;
    return next;
  });
  return changed ? { ...timeline, clips } : timeline;
}

/** Moves a clip along the timeline or onto another track that accepts its kind. */
export function moveTimelineClip(
  timeline: Timeline,
  id: string,
  patch: { startSec?: number; trackId?: string }
): Timeline {
  const clip = timeline.clips.find((item) => item.id === id);
  if (!clip) return timeline;
  const currentTrack = timeline.tracks.find((track) => track.id === clip.trackId);
  if (currentTrack?.locked) return timeline;
  let trackId = clip.trackId;
  if (patch.trackId && patch.trackId !== clip.trackId) {
    const target = timeline.tracks.find((track) => track.id === patch.trackId);
    if (target && !target.locked && allowedTrackKinds(clip.kind).includes(target.kind)) trackId = target.id;
  }
  const startSec = patch.startSec !== undefined ? Math.max(0, round2(finite(patch.startSec, clip.startSec))) : clip.startSec;
  if (trackId === clip.trackId && startSec === clip.startSec) return timeline;
  return patchClip(timeline, id, (item) => ({ ...item, trackId, startSec }));
}

/** Changes the in and out points (or start time) of a clip. Pass the source length to stop at its end. */
export function trimTimelineClip(
  timeline: Timeline,
  id: string,
  patch: { inSec?: number; outSec?: number; startSec?: number },
  sourceDuration?: number
): Timeline {
  const clip = timeline.clips.find((item) => item.id === id);
  if (!clip) return timeline;
  const track = timeline.tracks.find((item) => item.id === clip.trackId);
  if (track?.locked) return timeline;
  if (clip.kind === "text" && patch.inSec === undefined && patch.outSec === undefined && patch.startSec === undefined) {
    return timeline;
  }
  const limit = Number.isFinite(sourceDuration) && (sourceDuration ?? 0) > 0 ? (sourceDuration as number) : Number.POSITIVE_INFINITY;
  const maxOut = Math.max(MIN_TIMELINE_CLIP, limit);
  let inSec = patch.inSec !== undefined ? Math.max(0, round2(finite(patch.inSec, clip.inSec))) : clip.inSec;
  let outSec = patch.outSec !== undefined ? Math.max(0, round2(finite(patch.outSec, clip.outSec))) : clip.outSec;
  outSec = Math.min(outSec, maxOut);
  if (tooShort(inSec, outSec)) {
    if (patch.outSec !== undefined) inSec = Math.max(0, round2(outSec - MIN_TIMELINE_CLIP));
    else outSec = Math.min(maxOut, round2(inSec + MIN_TIMELINE_CLIP));
  }
  if (tooShort(inSec, outSec)) return timeline;
  const startSec = patch.startSec !== undefined ? Math.max(0, round2(finite(patch.startSec, clip.startSec))) : clip.startSec;
  if (inSec === clip.inSec && outSec === clip.outSec && startSec === clip.startSec) return timeline;
  return {
    ...timeline,
    clips: timeline.clips.map((item) =>
      item.id === id ? { ...item, inSec: round2(inSec), outSec: round2(outSec), startSec } : item
    ),
  };
}

/** Splits a clip at a timeline time into two clips that play the same source without a gap. */
export function splitTimelineClip(timeline: Timeline, id: string, atSec: number): Timeline {
  if (timeline.clips.length >= MAX_TIMELINE_CLIPS) return timeline;
  const clip = timeline.clips.find((item) => item.id === id);
  if (!clip) return timeline;
  const track = timeline.tracks.find((item) => item.id === clip.trackId);
  if (track?.locked) return timeline;
  const local = round2(atSec - clip.startSec);
  const length = timelineClipLength(clip);
  if (local < MIN_TIMELINE_CLIP || local > length - MIN_TIMELINE_CLIP) return timeline;
  const splitSource = round2(clip.inSec + local * clip.speed);
  if (tooShort(clip.inSec, splitSource) || tooShort(splitSource, clip.outSec)) return timeline;
  const right: TimelineClip = {
    ...clip,
    id: makeTimelineId("tlclip"),
    startSec: round2(clip.startSec + local),
    inSec: splitSource,
    transform: { ...clip.transform },
    textStyle: { ...clip.textStyle },
    crop: { ...clip.crop },
    chroma: { ...clip.chroma },
    keyframes: clip.keyframes.map((frame) => ({ ...frame, id: makeTimelineId("key") })),
  };
  return {
    ...timeline,
    clips: timeline.clips.flatMap((item) => (item.id === id ? [{ ...item, outSec: splitSource }, right] : [item])),
  };
}

/** Clamps a crop edge value. Opposite edges never cut more than 90 percent of the frame. */
export function clampCropEdge(value: number): number {
  return Math.round(clamp(finite(value, 0), 0, MAX_CROP_EDGE) * 100) / 100;
}

/** Sets the crop edges of a video or image clip. */
export function setTimelineClipCrop(timeline: Timeline, id: string, patch: Partial<TimelineCrop>): Timeline {
  return patchClip(timeline, id, (item) => {
    if (item.kind !== "video" && item.kind !== "image") return item;
    const next = { ...item.crop };
    if (patch.left !== undefined) next.left = clampCropEdge(patch.left);
    if (patch.right !== undefined) next.right = clampCropEdge(patch.right);
    if (patch.top !== undefined) next.top = clampCropEdge(patch.top);
    if (patch.bottom !== undefined) next.bottom = clampCropEdge(patch.bottom);
    if (next.left + next.right > 0.9) next.right = clampCropEdge(0.9 - next.left);
    if (next.top + next.bottom > 0.9) next.bottom = clampCropEdge(0.9 - next.top);
    if (
      next.left === item.crop.left &&
      next.right === item.crop.right &&
      next.top === item.crop.top &&
      next.bottom === item.crop.bottom
    ) {
      return item;
    }
    return { ...item, crop: next };
  });
}

/** Flips a video or image clip left to right. */
export function setTimelineClipMirror(timeline: Timeline, id: string, mirror: boolean): Timeline {
  return patchClip(timeline, id, (item) => {
    if (item.kind !== "video" && item.kind !== "image") return item;
    const next = Boolean(mirror);
    return next === item.mirror ? item : { ...item, mirror: next };
  });
}

/** Changes the colour key of a video or image clip. */
export function setTimelineClipChroma(timeline: Timeline, id: string, patch: Partial<TimelineChroma>): Timeline {
  return patchClip(timeline, id, (item) => {
    if (item.kind !== "video" && item.kind !== "image") return item;
    const next = { ...item.chroma };
    if (patch.on !== undefined) next.on = Boolean(patch.on);
    if (patch.color !== undefined && isColor(patch.color)) next.color = patch.color;
    if (patch.tolerance !== undefined) {
      next.tolerance =
        Math.round(clamp(finite(patch.tolerance, next.tolerance), MIN_CHROMA_TOLERANCE, MAX_CHROMA_TOLERANCE) * 100) / 100;
    }
    return { ...item, chroma: next };
  });
}

/** Sets the mask shape of a picture or shape clip. */
export function setTimelineClipMask(timeline: Timeline, id: string, mask: string): Timeline {
  return patchClip(timeline, id, (item) => {
    if (item.kind !== "video" && item.kind !== "image") return item;
    const next: TimelineMaskId = isMaskId(mask) ? mask : "";
    return next === item.mask ? item : { ...item, mask: next };
  });
}

/** Sets the speed curve preset of a clip that has media. */
export function setTimelineClipSpeedCurve(timeline: Timeline, id: string, curve: string): Timeline {
  return patchClip(timeline, id, (item) => {
    if (item.kind === "text" || item.kind === "shape") return item;
    const next: SpeedCurveId = isSpeedCurveId(curve) ? curve : "";
    return next === item.speedCurve ? item : { ...item, speedCurve: next };
  });
}

/** Changes playback speed. The clip keeps its start time and stays at least the minimum length. */
export function setTimelineClipSpeed(timeline: Timeline, id: string, speed: number): Timeline {
  const clip = timeline.clips.find((item) => item.id === id);
  if (!clip) return timeline;
  const sourceLength = clip.outSec - clip.inSec;
  const fastest = Math.max(MIN_SPEED, sourceLength / MIN_TIMELINE_CLIP);
  const next = round2(clamp(finite(speed, 1), MIN_SPEED, Math.min(MAX_SPEED, fastest)));
  if (next === clip.speed) return timeline;
  return patchClip(timeline, id, (item) => ({ ...item, speed: next }));
}

export function setTimelineClipVolume(timeline: Timeline, id: string, volume: number): Timeline {
  return patchClip(timeline, id, (item) => ({ ...item, volume: clampPropertyValue("volume", volume) }));
}

export function setTimelineClipTransform(
  timeline: Timeline,
  id: string,
  patch: Partial<TimelineTransform>
): Timeline {
  return patchClip(timeline, id, (item) => {
    const next = { ...item.transform };
    if (patch.x !== undefined) next.x = clampPropertyValue("x", patch.x);
    if (patch.y !== undefined) next.y = clampPropertyValue("y", patch.y);
    if (patch.scale !== undefined) next.scale = clampPropertyValue("scale", patch.scale);
    if (patch.rotation !== undefined) next.rotation = clampPropertyValue("rotation", patch.rotation);
    if (patch.opacity !== undefined) next.opacity = clampPropertyValue("opacity", patch.opacity);
    return { ...item, transform: next };
  });
}

export function setTimelineClipText(timeline: Timeline, id: string, text: string): Timeline {
  const clean = cleanBlock(text, 500);
  return patchClip(timeline, id, (item) => {
    if (item.kind !== "text") return item;
    const fallbackName = item.name === "Text" || item.name === cleanBlock(item.text, 40);
    return { ...item, text: clean, name: fallbackName ? cleanLine(clean, 40) || "Text" : item.name };
  });
}

export function setTimelineClipTextStyle(
  timeline: Timeline,
  id: string,
  patch: Partial<TimelineTextStyle>
): Timeline {
  return patchClip(timeline, id, (item) => {
    if (item.kind !== "text") return item;
    const next = { ...item.textStyle };
    if (patch.size !== undefined) next.size = Math.round(clamp(finite(patch.size, next.size), 2, 25) * 10) / 10;
    if (patch.color !== undefined && isColor(patch.color)) next.color = patch.color;
    if (patch.weight !== undefined) next.weight = Math.round(clamp(finite(patch.weight, next.weight), 300, 900) / 100) * 100;
    if (patch.align !== undefined) next.align = patch.align;
    if (patch.position !== undefined) next.position = patch.position;
    if (patch.background !== undefined) next.background = Boolean(patch.background);
    if (patch.font !== undefined && isFontId(patch.font)) next.font = patch.font;
    if (patch.outline !== undefined) next.outline = Math.round(clamp(finite(patch.outline, next.outline), 0, MAX_TEXT_OUTLINE) * 100) / 100;
    if (patch.outlineColor !== undefined && isColor(patch.outlineColor)) next.outlineColor = patch.outlineColor;
    if (patch.shadow !== undefined) next.shadow = Boolean(patch.shadow);
    if (patch.animation !== undefined && isTextAnimation(patch.animation)) next.animation = patch.animation;
    return { ...item, textStyle: next };
  });
}

/** Sets the named effect preset on a clip. An empty name removes the effect. */
export function setTimelineClipEffect(timeline: Timeline, id: string, effect: string): Timeline {
  return patchClip(timeline, id, (item) => ({ ...item, effect: cleanLine(effect, 40) }));
}

export type TransitionKind = "crossfade" | "dip" | "slide";

export const CLIP_TRANSITIONS: { id: "" | TransitionKind; label: string }[] = [
  { id: "", label: "None" },
  { id: "crossfade", label: "Crossfade" },
  { id: "dip", label: "Dip to black" },
  { id: "slide", label: "Slide between clips" },
];

export function isTransitionKind(value: unknown): value is TransitionKind {
  return value === "crossfade" || value === "dip" || value === "slide";
}

export function transitionLabel(id: string): string {
  return CLIP_TRANSITIONS.find((entry) => entry.id === id)?.label ?? "";
}

/** Sets the clip-to-clip transition at the start of a video or image clip. */
export function setTimelineClipTransition(
  timeline: Timeline,
  id: string,
  patch: { type?: string; sec?: number }
): Timeline {
  return patchClip(timeline, id, (item) => {
    if (item.kind !== "video" && item.kind !== "image") return item;
    const next = { ...item };
    if (patch.type !== undefined) next.transition = isTransitionKind(patch.type) ? patch.type : "";
    if (patch.sec !== undefined) {
      next.transitionSec =
        Math.round(clamp(finite(patch.sec, item.transitionSec), MIN_TRANSITION_SECONDS, MAX_TRANSITION_SECONDS) * 100) / 100;
    }
    return next;
  });
}

/** Sets the length of the sound fade in and fade out on a clip that has sound. */
export function setTimelineClipFade(
  timeline: Timeline,
  id: string,
  patch: { inSec?: number; outSec?: number }
): Timeline {
  return patchClip(timeline, id, (item) => {
    if (item.kind === "text") return item;
    const next = { ...item };
    if (patch.inSec !== undefined) {
      next.fadeInSec = Math.round(clamp(finite(patch.inSec, item.fadeInSec), 0, MAX_AUDIO_FADE_SECONDS) * 100) / 100;
    }
    if (patch.outSec !== undefined) {
      next.fadeOutSec = Math.round(clamp(finite(patch.outSec, item.fadeOutSec), 0, MAX_AUDIO_FADE_SECONDS) * 100) / 100;
    }
    return next;
  });
}

/** Sets a one-click look on a video or image clip and copies its grade values. */
export function setTimelineClipLook(timeline: Timeline, id: string, lookId: string): Timeline {
  const preset = CLIP_LOOKS.find((entry) => entry.id === lookId);
  if (!preset) return timeline;
  return patchClip(timeline, id, (item) => {
    if (item.kind !== "video" && item.kind !== "image") return item;
    return { ...item, look: preset.id, grade: { ...preset.grade } };
  });
}

/** Changes single grade values of a video or image clip. The look becomes "custom" unless it matches a preset. */
export function setTimelineClipGrade(timeline: Timeline, id: string, patch: Partial<TimelineGrade>): Timeline {
  return patchClip(timeline, id, (item) => {
    if (item.kind !== "video" && item.kind !== "image") return item;
    const next = { ...item.grade };
    const keys: (keyof TimelineGrade)[] = ["brightness", "contrast", "saturation", "temperature", "vignette"];
    for (const key of keys) {
      const value = patch[key];
      if (value !== undefined) next[key] = clampGradeValue(key, value, next[key]);
    }
    const matched = CLIP_LOOKS.find((entry) => gradeEquals(entry.grade, next));
    return { ...item, grade: next, look: matched ? matched.id : "custom" };
  });
}

/** Sets the picture effect and its strength on a video or image clip. */
export function setTimelineClipFx(timeline: Timeline, id: string, patch: { fx?: string; amount?: number }): Timeline {
  return patchClip(timeline, id, (item) => {
    if (item.kind !== "video" && item.kind !== "image") return item;
    const next = { ...item };
    if (patch.fx !== undefined) next.fx = isFxId(patch.fx) ? patch.fx : "";
    if (patch.amount !== undefined) {
      next.fxAmount = Math.round(clamp(finite(patch.amount, item.fxAmount), 0, 1) * 100) / 100;
    }
    return next;
  });
}

/** Changes the sound tools of a clip that has sound. */
export function setTimelineClipAudioTools(timeline: Timeline, id: string, patch: Partial<TimelineAudio>): Timeline {
  return patchClip(timeline, id, (item) => {
    if (item.kind !== "audio" && item.kind !== "video") return item;
    const next = { ...item.audio };
    for (const key of ["low", "mid", "high"] as const) {
      const value = patch[key];
      if (value !== undefined) {
        next[key] = Math.round(clamp(finite(value, next[key]), MIN_EQ_DB, MAX_EQ_DB) * 10) / 10;
      }
    }
    if (patch.compress !== undefined) next.compress = Boolean(patch.compress);
    if (patch.denoise !== undefined) next.denoise = Boolean(patch.denoise);
    if (patch.duck !== undefined) next.duck = Boolean(patch.duck);
    return { ...item, audio: next };
  });
}

/** Changes the shape and colour of a shape clip. */
export function setTimelineClipShape(timeline: Timeline, id: string, patch: { shape?: string; color?: string }): Timeline {
  return patchClip(timeline, id, (item) => {
    if (item.kind !== "shape") return item;
    const next = { ...item };
    if (patch.shape !== undefined) {
      const found = CLIP_SHAPES.find((entry) => entry.id === patch.shape);
      if (found) {
        const defaultName = item.name === "Shape" || CLIP_SHAPES.some((entry) => item.name === `${entry.label} shape` || item.name === entry.label);
        next.shape = found.id;
        if (defaultName) next.name = `${found.label} shape`;
      }
    }
    if (patch.color !== undefined && isColor(patch.color)) next.shapeColor = patch.color;
    return next;
  });
}

export type ClipEffectId = "fade" | "slide" | "zoom";

export const CLIP_EFFECTS: { id: "" | ClipEffectId; label: string }[] = [
  { id: "", label: "None" },
  { id: "fade", label: "Fade in and out" },
  { id: "slide", label: "Slide in" },
  { id: "zoom", label: "Zoom in" },
];

export type EffectState = { opacity: number; volume: number; xOffset: number; scale: number };

/**
 * What a clip effect changes at a point inside the clip. Fade smooths the
 * picture and the sound in at the start and out at the end. Slide brings the
 * picture in from the right. Zoom starts a little larger and settles. Unknown
 * effects change nothing.
 */
export function effectAt(effect: string, localSec: number, lengthSec: number): EffectState {
  const none: EffectState = { opacity: 1, volume: 1, xOffset: 0, scale: 1 };
  if (effect !== "fade" && effect !== "slide" && effect !== "zoom") return none;
  const length = Math.max(MIN_TIMELINE_CLIP, finite(lengthSec, MIN_TIMELINE_CLIP));
  const local = clamp(finite(localSec, 0), 0, length);
  const ramp = Math.min(0.45, length / 2);
  const enter = ramp > 0 ? clamp(local / ramp, 0, 1) : 1;
  if (effect === "fade") {
    const leave = ramp > 0 ? clamp((length - local) / ramp, 0, 1) : 1;
    const t = Math.min(enter, leave);
    const smooth = t * t * (3 - 2 * t);
    return { opacity: smooth, volume: smooth, xOffset: 0, scale: 1 };
  }
  const eased = 1 - Math.pow(1 - enter, 3);
  if (effect === "slide") return { opacity: 1, volume: 1, xOffset: (1 - eased) * 0.65, scale: 1 };
  return { opacity: 1, volume: 1, xOffset: 0, scale: 1 + (1 - eased) * 0.18 };
}

/** Swaps the media behind a clip, keeping its place, timing, sound and effects. */
export function replaceTimelineClipSource(
  timeline: Timeline,
  id: string,
  source: { sourceId: string; name: string; duration: number }
): Timeline {
  const duration = Math.max(MIN_TIMELINE_CLIP, round2(finite(source.duration, 0)));
  return patchClip(timeline, id, (item) => {
    if (item.kind === "text") return item;
    const inSec = Math.min(item.inSec, Math.max(0, duration - MIN_TIMELINE_CLIP));
    const outSec = Math.min(item.outSec, duration);
    const safeOut = !tooShort(inSec, outSec) ? outSec : Math.min(duration, round2(inSec + MIN_TIMELINE_CLIP));
    return {
      ...item,
      sourceId: cleanLine(source.sourceId, 60) || item.sourceId,
      name: cleanLine(source.name, 140) || item.name,
      inSec: round2(inSec),
      outSec: round2(safeOut),
    };
  });
}

/* ------------------------------------------------------------------ */
/* Keyframes                                                           */
/* ------------------------------------------------------------------ */

/** Adds a keyframe. When one already sits at the same time for the property, it is replaced. */
export function addKeyframe(
  timeline: Timeline,
  clipId: string,
  frame: { property: TimelineProperty; atSec: number; value: number; ease?: KeyframeEase }
): Timeline {
  const clip = timeline.clips.find((item) => item.id === clipId);
  if (!clip || !isProperty(frame.property)) return timeline;
  if (clip.keyframes.length >= MAX_KEYFRAMES && !clip.keyframes.some((item) => item.property === frame.property && item.atSec === round2(frame.atSec))) {
    return timeline;
  }
  const atSec = round2(clamp(finite(frame.atSec, 0), 0, timelineClipLength(clip)));
  const value = clampPropertyValue(frame.property, frame.value);
  const existing = clip.keyframes.find((item) => item.property === frame.property && item.atSec === atSec);
  const ease: KeyframeEase =
    frame.ease !== undefined && isKeyframeEase(frame.ease) ? frame.ease : existing?.ease ?? "linear";
  const keyframes = existing
    ? clip.keyframes.map((item) => (item.id === existing.id ? { ...item, value, ease } : item))
    : [...clip.keyframes, { id: makeTimelineId("key"), property: frame.property, atSec, value, ease }];
  keyframes.sort((a, b) => a.atSec - b.atSec);
  return patchClip(timeline, clipId, (item) => ({ ...item, keyframes }));
}

/** Changes how the move from the previous keyframe to this one is eased. */
export function setKeyframeEase(timeline: Timeline, clipId: string, keyframeId: string, ease: string): Timeline {
  if (!isKeyframeEase(ease)) return timeline;
  const clip = timeline.clips.find((item) => item.id === clipId);
  if (!clip || !clip.keyframes.some((frame) => frame.id === keyframeId)) return timeline;
  return patchClip(timeline, clipId, (item) => ({
    ...item,
    keyframes: item.keyframes.map((frame) => (frame.id === keyframeId ? { ...frame, ease } : frame)),
  }));
}

/** Shapes a 0 to 1 progress value for the named ease. */
export function easeMix(ease: KeyframeEase, progress: number): number {
  const p = clamp(finite(progress, 0), 0, 1);
  if (ease === "easeIn") return p * p;
  if (ease === "easeOut") return 1 - (1 - p) * (1 - p);
  if (ease === "easeInOut") return p * p * (3 - 2 * p);
  return p;
}

export function removeKeyframe(timeline: Timeline, clipId: string, keyframeId: string): Timeline {
  return patchClip(timeline, clipId, (item) => ({
    ...item,
    keyframes: item.keyframes.filter((frame) => frame.id !== keyframeId),
  }));
}

/** Keyframes for one property, in time order. */
export function keyframesFor(clip: Pick<TimelineClip, "keyframes">, property: TimelineProperty): TimelineKeyframe[] {
  return clip.keyframes.filter((frame) => frame.property === property).sort((a, b) => a.atSec - b.atSec);
}

/** The value of a property at a clip-local time. Without keyframes it is the base value. */
export function keyframedValue(clip: TimelineClip, property: TimelineProperty, base: number, localSec: number): number {
  const frames = keyframesFor(clip, property);
  if (frames.length === 0) return clampPropertyValue(property, base);
  if (localSec <= frames[0].atSec) return clampPropertyValue(property, frames[0].value);
  const last = frames[frames.length - 1];
  if (localSec >= last.atSec) return clampPropertyValue(property, last.value);
  for (let i = 0; i < frames.length - 1; i += 1) {
    const a = frames[i];
    const b = frames[i + 1];
    if (localSec >= a.atSec && localSec <= b.atSec) {
      const span = b.atSec - a.atSec;
      const mix = span > 0 ? (localSec - a.atSec) / span : 1;
      return clampPropertyValue(property, a.value + (b.value - a.value) * easeMix(b.ease, mix));
    }
  }
  return clampPropertyValue(property, last.value);
}

export type KeyframePresetId = "fade-in" | "fade-out" | "slide-in" | "zoom-in" | "sound-out";

export const KEYFRAME_PRESETS: { id: KeyframePresetId; label: string; soundOnly?: boolean }[] = [
  { id: "fade-in", label: "Fade in" },
  { id: "fade-out", label: "Fade out" },
  { id: "slide-in", label: "Slide in from the right" },
  { id: "zoom-in", label: "Slow zoom in" },
  { id: "sound-out", label: "Sound fade out", soundOnly: true },
];

/**
 * Replaces the keyframes of one property with a named preset: fade in, fade
 * out, slide in, slow zoom in, or sound fade out at the end of the clip.
 */
export function applyKeyframePreset(timeline: Timeline, clipId: string, presetId: string): Timeline {
  const clip = timeline.clips.find((item) => item.id === clipId);
  if (!clip) return timeline;
  const length = timelineClipLength(clip);
  let property: TimelineProperty;
  let frames: { atSec: number; value: number; ease: KeyframeEase }[];
  if (presetId === "fade-in") {
    property = "opacity";
    const end = Math.min(length, 0.6);
    frames = [
      { atSec: 0, value: 0, ease: "easeOut" },
      { atSec: end, value: 1, ease: "easeOut" },
    ];
  } else if (presetId === "fade-out") {
    property = "opacity";
    const start = Math.max(0, length - 0.6);
    frames = [
      { atSec: start, value: 1, ease: "easeIn" },
      { atSec: length, value: 0, ease: "easeIn" },
    ];
  } else if (presetId === "slide-in") {
    property = "x";
    const end = Math.min(length, 0.7);
    frames = [
      { atSec: 0, value: 0.6, ease: "easeOut" },
      { atSec: end, value: 0, ease: "easeOut" },
    ];
  } else if (presetId === "zoom-in") {
    property = "scale";
    frames = [
      { atSec: 0, value: 1, ease: "easeInOut" },
      { atSec: length, value: 1.18, ease: "easeInOut" },
    ];
  } else if (presetId === "sound-out") {
    if (clip.kind !== "audio" && clip.kind !== "video") return timeline;
    property = "volume";
    const start = Math.max(0, length - 1);
    frames = [
      { atSec: start, value: clampPropertyValue("volume", clip.volume), ease: "easeOut" },
      { atSec: length, value: 0, ease: "easeOut" },
    ];
  } else {
    return timeline;
  }
  // The preset replaces earlier keyframes for the same property and keeps the others.
  let next = patchClip(timeline, clipId, (item) => ({
    ...item,
    keyframes: item.keyframes.filter((frame) => frame.property !== property),
  }));
  for (const frame of frames) {
    next = addKeyframe(next, clipId, { property, atSec: frame.atSec, value: frame.value, ease: frame.ease });
  }
  return next;
}

/** True when the clip is a voice recording: the Prompter take or a take recorded in the Editor. */
export function isVoiceClip(clip: Pick<TimelineClip, "kind" | "sourceId" | "name">): boolean {
  return clip.kind === "audio" && (clip.sourceId === "voice" || /^voice/i.test(clip.name));
}

/* ------------------------------------------------------------------ */
/* Snapping                                                            */
/* ------------------------------------------------------------------ */

/** Moves a time to the nearest snap point when it is within the threshold. */
export function snapTime(value: number, candidates: readonly number[], thresholdSec: number = 0.15): number {
  if (!Number.isFinite(value) || !Number.isFinite(thresholdSec) || thresholdSec < 0) return round2(finite(value, 0));
  let best = value;
  let bestDistance = thresholdSec;
  for (const candidate of candidates) {
    if (!Number.isFinite(candidate)) continue;
    const distance = Math.abs(candidate - value);
    if (distance <= bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return round2(Math.max(0, best));
}

/**
 * Times a moving clip can snap to: zero, extra points such as the playhead,
 * and the start and end of every other clip.
 */
export function snapCandidates(timeline: Timeline, excludeClipId: string = "", extra: readonly number[] = []): number[] {
  const set = new Set<number>([0]);
  for (const value of extra) {
    if (Number.isFinite(value) && value >= 0) set.add(round2(value));
  }
  for (const clip of timeline.clips) {
    if (clip.id === excludeClipId) continue;
    set.add(round2(clip.startSec));
    set.add(timelineClipEnd(clip));
  }
  for (const marker of timeline.markers) set.add(round2(marker.atSec));
  return [...set].sort((a, b) => a - b);
}

/* ------------------------------------------------------------------ */
/* Markers                                                             */
/* ------------------------------------------------------------------ */

/** Adds a marker at a timeline time. Markers past the limit are ignored. */
export function addMarker(timeline: Timeline, atSec: number, label?: string): Timeline {
  if (timeline.markers.length >= MAX_MARKERS) return timeline;
  const time = Math.max(0, round2(finite(atSec, 0)));
  const marker: TimelineMarker = {
    id: makeTimelineId("mark"),
    atSec: time,
    label: cleanLine(label, 60) || `Marker ${timeline.markers.length + 1}`,
  };
  const markers = [...timeline.markers, marker].sort((a, b) => a.atSec - b.atSec);
  return { ...timeline, markers };
}

/** Adds many markers at once, skipping any that land on an existing marker. */
export function addMarkers(timeline: Timeline, times: readonly number[], labelPrefix: string = "Beat"): Timeline {
  let next = timeline;
  let count = 0;
  for (const value of times) {
    if (next.markers.length >= MAX_MARKERS) break;
    const atSec = round2(value);
    if (!Number.isFinite(atSec) || atSec < 0) continue;
    if (next.markers.some((marker) => Math.abs(marker.atSec - atSec) < 0.05)) continue;
    count += 1;
    next = addMarker(next, atSec, `${labelPrefix} ${count}`);
  }
  return next;
}

export function removeMarker(timeline: Timeline, id: string): Timeline {
  if (!timeline.markers.some((marker) => marker.id === id)) return timeline;
  return { ...timeline, markers: timeline.markers.filter((marker) => marker.id !== id) };
}

/* ------------------------------------------------------------------ */
/* Bulk clip edits                                                     */
/* ------------------------------------------------------------------ */

function unlockedTrackIds(timeline: Timeline): Set<string> {
  return new Set(timeline.tracks.filter((track) => !track.locked).map((track) => track.id));
}

/** Removes several clips at once. The clips after them stay where they are. */
export function removeTimelineClips(timeline: Timeline, ids: readonly string[]): Timeline {
  const drop = new Set(ids);
  const open = unlockedTrackIds(timeline);
  let changed = false;
  const clips = timeline.clips.filter((clip) => {
    if (drop.has(clip.id) && open.has(clip.trackId)) {
      changed = true;
      return false;
    }
    return true;
  });
  return changed ? { ...timeline, clips } : timeline;
}

/**
 * Removes clips and pulls the clips after them left on the same track, so the
 * gap closes. A clip that is not on an unlocked track stays.
 */
export function rippleRemoveTimelineClips(timeline: Timeline, ids: readonly string[]): Timeline {
  const drop = new Set(ids);
  const open = unlockedTrackIds(timeline);
  const removed = timeline.clips.filter((clip) => drop.has(clip.id) && open.has(clip.trackId));
  if (removed.length === 0) return timeline;
  const removedIds = new Set(removed.map((clip) => clip.id));
  const kept: TimelineClip[] = [];
  for (const clip of timeline.clips) {
    if (removedIds.has(clip.id)) continue;
    if (!open.has(clip.trackId)) {
      kept.push(clip);
      continue;
    }
    let shift = 0;
    for (const gone of removed) {
      if (gone.trackId === clip.trackId && gone.startSec < clip.startSec) shift += timelineClipLength(gone);
    }
    if (shift <= 0) {
      kept.push(clip);
      continue;
    }
    kept.push({ ...clip, startSec: Math.max(0, round2(clip.startSec - shift)) });
  }
  return { ...timeline, clips: kept };
}

/** Pulls clips left so that each clip touches the clip before it on its track. */
export function closeTimelineGaps(timeline: Timeline): Timeline {
  const open = unlockedTrackIds(timeline);
  const byTrack = new Map<string, TimelineClip[]>();
  for (const clip of timeline.clips) {
    const list = byTrack.get(clip.trackId) ?? [];
    list.push(clip);
    byTrack.set(clip.trackId, list);
  }
  const moved = new Map<string, number>();
  for (const [trackId, list] of byTrack) {
    if (!open.has(trackId)) continue;
    const sorted = [...list].sort((a, b) => a.startSec - b.startSec || a.id.localeCompare(b.id));
    let cursor = sorted[0]?.startSec ?? 0;
    for (const clip of sorted) {
      const length = timelineClipLength(clip);
      if (clip.startSec > cursor + 0.001) moved.set(clip.id, round2(cursor));
      else cursor = Math.max(cursor, clip.startSec);
      cursor = round2(cursor + length);
    }
  }
  if (moved.size === 0) return timeline;
  return { ...timeline, clips: timeline.clips.map((clip) => (moved.has(clip.id) ? { ...clip, startSec: moved.get(clip.id) as number } : clip)) };
}

export type TimeRange = { startSec: number; endSec: number };

/** Sorts and merges time ranges. Ranges shorter than 0.05 s are dropped. */
export function normalizeRanges(ranges: readonly TimeRange[]): TimeRange[] {
  const clean = ranges
    .map((range) => ({
      startSec: Math.max(0, round2(finite(range.startSec, 0))),
      endSec: Math.max(0, round2(finite(range.endSec, 0))),
    }))
    .filter((range) => range.endSec - range.startSec >= 0.05)
    .sort((a, b) => a.startSec - b.startSec);
  const merged: TimeRange[] = [];
  for (const range of clean) {
    const last = merged[merged.length - 1];
    if (last && range.startSec <= last.endSec + 0.001) {
      last.endSec = Math.max(last.endSec, range.endSec);
    } else {
      merged.push({ ...range });
    }
  }
  return merged;
}

/**
 * Removes time ranges from the whole timeline, like cutting out a bad take.
 * Clips that cross a range are split so the kept parts stay. Everything after
 * a range moves left by its length. Clips on locked tracks stay as they are.
 */
export function cutTimelineRanges(timeline: Timeline, ranges: readonly TimeRange[]): Timeline {
  const cuts = normalizeRanges(ranges);
  if (cuts.length === 0) return timeline;
  const open = unlockedTrackIds(timeline);
  const removedBefore = (time: number): number => {
    let total = 0;
    for (const range of cuts) {
      if (range.endSec <= time + 0.0001) total += range.endSec - range.startSec;
    }
    return total;
  };
  const clips: TimelineClip[] = [];
  let changed = false;
  let full = false;
  for (const clip of timeline.clips) {
    if (!open.has(clip.trackId)) {
      clips.push(clip);
      continue;
    }
    const length = timelineClipLength(clip);
    const start = clip.startSec;
    const end = round2(start + length);
    const touches = cuts.some((range) => range.startSec < end - 0.0001 && range.endSec > start + 0.0001);
    if (!touches) {
      const shift = removedBefore(start);
      if (shift > 0) {
        changed = true;
        clips.push({ ...clip, startSec: Math.max(0, round2(start - shift)) });
      } else {
        clips.push(clip);
      }
      continue;
    }
    changed = true;
    const pieces: { a: number; b: number }[] = [];
    let cursor = start;
    for (const range of cuts) {
      if (range.endSec <= cursor + 0.0001) continue;
      if (range.startSec >= end - 0.0001) break;
      if (range.startSec > cursor + 0.0001) pieces.push({ a: cursor, b: Math.min(range.startSec, end) });
      cursor = Math.max(cursor, range.endSec);
      if (cursor >= end - 0.0001) break;
    }
    if (cursor < end - 0.0001) pieces.push({ a: cursor, b: end });
    for (const piece of pieces) {
      const pieceLength = piece.b - piece.a;
      if (pieceLength < MIN_TIMELINE_CLIP - 0.0001) continue;
      if (clips.length >= MAX_TIMELINE_CLIPS) {
        full = true;
        break;
      }
      const dA = piece.a - start;
      const dB = piece.b - start;
      const inSec = round2(clip.inSec + sourceOffsetAt(clip, dA));
      const outSec = round2(Math.min(clip.outSec, clip.inSec + sourceOffsetAt(clip, dB)));
      if (tooShort(inSec, outSec)) continue;
      const isFirst = piece.a === start;
      clips.push({
        ...clip,
        id: isFirst ? clip.id : makeTimelineId("tlclip"),
        startSec: Math.max(0, round2(piece.a - removedBefore(piece.a))),
        inSec,
        outSec,
        transform: { ...clip.transform },
        textStyle: { ...clip.textStyle },
        crop: { ...clip.crop },
        chroma: { ...clip.chroma },
        keyframes: clip.keyframes.map((frame) => ({ ...frame })),
      });
    }
  }
  if (!changed) return timeline;
  if (full) return timeline;
  return { ...timeline, clips };
}

/* ------------------------------------------------------------------ */
/* Frame plan                                                          */
/* ------------------------------------------------------------------ */

export type VisualLayer = {
  clip: TimelineClip;
  track: TimelineTrack;
  /** Draw order: 0 is the bottom layer. */
  layer: number;
  /** Seconds inside the source media for this frame. */
  sourceTime: number;
  /** How far the playhead is through the clip, from 0 to 1. */
  progress: number;
  /** Playback rate right now: speed times the speed curve. */
  rate: number;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
};

export type AudioLayer = {
  clip: TimelineClip;
  track: TimelineTrack;
  sourceTime: number;
  progress: number;
  /** Playback rate right now: speed times the speed curve. */
  rate: number;
  volume: number;
};

export type FramePlan = {
  time: number;
  visuals: VisualLayer[];
  audio: AudioLayer[];
};

function isVisualClipKind(kind: TimelineMediaKind): boolean {
  return kind === "video" || kind === "image";
}

function smoothStep(progress: number): number {
  const p = clamp(progress, 0, 1);
  return p * p * (3 - 2 * p);
}

/** Sound fade multiplier from the clip's own fade in and fade out at a clip-local time. */
export function audioFadeAt(fadeInSec: number, fadeOutSec: number, localSec: number, lengthSec: number): number {
  const length = Math.max(MIN_TIMELINE_CLIP, finite(lengthSec, MIN_TIMELINE_CLIP));
  const local = clamp(finite(localSec, 0), 0, length);
  let value = 1;
  const fadeIn = finite(fadeInSec, 0);
  const fadeOut = finite(fadeOutSec, 0);
  if (fadeIn > 0) value = Math.min(value, smoothStep(local / fadeIn));
  if (fadeOut > 0) value = Math.min(value, smoothStep((length - local) / fadeOut));
  return value;
}

/**
 * The video or image clip that ends where this clip starts on the same track.
 * A clip-to-clip transition blends the incoming clip with this one. Returns
 * null when no clip touches the start.
 */
export function previousAdjacentClip(timeline: Timeline, clip: TimelineClip): TimelineClip | null {
  if (!isVisualClipKind(clip.kind)) return null;
  let best: TimelineClip | null = null;
  let bestGap = 0.06;
  for (const other of timeline.clips) {
    if (other.id === clip.id || other.trackId !== clip.trackId || !isVisualClipKind(other.kind)) continue;
    const otherEnd = timelineClipEnd(other);
    if (otherEnd > clip.startSec + 0.06) continue;
    const gap = Math.abs(otherEnd - clip.startSec);
    if (gap <= bestGap) {
      bestGap = gap;
      best = other;
    }
  }
  return best;
}

export type TransitionBlend = { opacity: number; volume: number; xOffset: number };

/**
 * What the incoming clip shows at `progress` (0 to 1) through its transition.
 * Crossfade fades it in. Dip to black holds it dark for the first half, then
 * fades it in. Slide pushes it in from the right edge.
 */
export function transitionBlendAt(kind: TransitionKind, progress: number): TransitionBlend {
  const p = clamp(progress, 0, 1);
  if (kind === "crossfade") {
    const s = smoothStep(p);
    return { opacity: s, volume: s, xOffset: 0 };
  }
  if (kind === "dip") {
    const s = p < 0.5 ? 0 : smoothStep((p - 0.5) * 2);
    return { opacity: s, volume: s, xOffset: 0 };
  }
  const eased = 1 - Math.pow(1 - p, 3);
  return { opacity: 1, volume: 1, xOffset: (1 - eased) * 1 };
}

/**
 * What the outgoing clip keeps at `progress` (0 to 1) through the next clip's
 * transition. Crossfade keeps its picture whole under the incoming clip, which
 * fades in over it, and fades its sound out. Dip to black fades picture and
 * sound out in the first half. Slide keeps everything in place under the
 * incoming clip.
 */
export function transitionOutAt(kind: TransitionKind, progress: number): TransitionBlend {
  const p = clamp(progress, 0, 1);
  if (kind === "crossfade") {
    return { opacity: 1, volume: 1 - smoothStep(p), xOffset: 0 };
  }
  if (kind === "dip") {
    const s = p < 0.5 ? 1 - smoothStep(p * 2) : 0;
    return { opacity: s, volume: s, xOffset: 0 };
  }
  return { opacity: 1, volume: 1, xOffset: 0 };
}

/**
 * Works out what the viewer sees and hears at a timeline time: the visual
 * layers from the back to the front, in track order, and the sound layers with
 * their volume. A track higher in the list draws in front. Hidden tracks are
 * not drawn. Muted tracks are silent. Locked tracks still play.
 * Clip-to-clip transitions blend the incoming clip with the clip before it on
 * the same track: the outgoing clip runs on past its out point for the length
 * of the transition. Sound fades shape the volume at the clip edges.
 */
export function layersAt(timeline: Timeline, time: number): FramePlan {
  const t = Math.max(0, finite(time, 0));
  const trackIndex = new Map<string, number>();
  timeline.tracks.forEach((track, index) => trackIndex.set(track.id, index));

  type EnterSpan = { duration: number; kind: TransitionKind };
  type TailSpan = { startSec: number; until: number; duration: number; kind: TransitionKind };
  const enters = new Map<string, EnterSpan>();
  const tails = new Map<string, TailSpan>();
  for (const clip of timeline.clips) {
    if (!isVisualClipKind(clip.kind) || !isTransitionKind(clip.transition)) continue;
    const length = timelineClipLength(clip);
    const duration = Math.min(length, Math.max(MIN_TIMELINE_CLIP, finite(clip.transitionSec, DEFAULT_TRANSITION_SECONDS)));
    const previous = previousAdjacentClip(timeline, clip);
    enters.set(clip.id, { duration, kind: clip.transition });
    if (previous) {
      const until = round2(clip.startSec + duration);
      const existing = tails.get(previous.id);
      if (!existing || until > existing.until) {
        tails.set(previous.id, { startSec: clip.startSec, until, duration, kind: clip.transition });
      }
    }
  }

  /* A voice clip that is playing lowers the music and other ducked clips. */
  const voiceActive = timeline.clips.some((clip) => {
    if (!isVoiceClip(clip)) return false;
    const track = timeline.tracks.find((item) => item.id === clip.trackId);
    if (!track || track.muted) return false;
    const local = t - clip.startSec;
    return local >= 0 && local < timelineClipLength(clip) - 1e-6;
  });

  const visuals: VisualLayer[] = [];
  const audio: AudioLayer[] = [];
  for (const clip of timeline.clips) {
    const track = timeline.tracks.find((item) => item.id === clip.trackId);
    if (!track) continue;
    const length = timelineClipLength(clip);
    const end = round2(clip.startSec + length);
    let local = t - clip.startSec;
    const inBody = local >= 0 && local < length - 1e-6;
    const tail = tails.get(clip.id);
    const inTail = !inBody && tail !== undefined && t >= end - 1e-6 && t < tail.until - 1e-6;
    if (!inBody && !inTail) continue;
    let visualFactor = 1;
    let audioFactor = 1;
    let xShift = 0;
    if (inBody) {
      const enter = enters.get(clip.id);
      if (enter && local < enter.duration) {
        const blend = transitionBlendAt(enter.kind, enter.duration > 0 ? local / enter.duration : 1);
        visualFactor *= blend.opacity;
        audioFactor *= blend.volume;
        xShift += blend.xOffset;
      }
    } else if (tail) {
      const blend = transitionOutAt(tail.kind, tail.duration > 0 ? (t - tail.startSec) / tail.duration : 1);
      visualFactor *= blend.opacity;
      audioFactor *= blend.volume;
      // The outgoing clip plays on past its out point, or holds its last frame, under the transition.
      local = length + Math.max(0, t - end);
    }
    const clampedLocal = Math.min(local, length);
    const progress = length > 0 ? clamp(clampedLocal / length, 0, 1) : 0;
    const sourceTime =
      clip.kind === "text" ? clampedLocal : round2(clip.inSec + sourceOffsetAt(clip, local));
    const rate = clip.kind === "text" ? 1 : clip.speed * speedCurveFactor(clip.speedCurve, progress);
    const effect = effectAt(clip.effect, local, length);
    if (clip.kind !== "audio" && !track.hidden) {
      visuals.push({
        clip,
        track,
        layer: 0,
        sourceTime,
        progress,
        rate,
        x: keyframedValue(clip, "x", clip.transform.x, local) + effect.xOffset + xShift,
        y: keyframedValue(clip, "y", clip.transform.y, local),
        scale: keyframedValue(clip, "scale", clip.transform.scale, local) * effect.scale,
        rotation: keyframedValue(clip, "rotation", clip.transform.rotation, local),
        opacity: clamp(keyframedValue(clip, "opacity", clip.transform.opacity, local) * effect.opacity * visualFactor, 0, 1),
      });
    }
    if ((clip.kind === "audio" || clip.kind === "video") && !track.muted) {
      const fade = audioFadeAt(clip.fadeInSec, clip.fadeOutSec, local, length);
      const duck = voiceActive && clip.audio.duck && !isVoiceClip(clip) ? 1 - DUCK_REDUCTION : 1;
      const volume = keyframedValue(clip, "volume", clip.volume, local) * effect.volume * fade * audioFactor * duck;
      if (volume > 0.0001) audio.push({ clip, track, sourceTime, progress, rate, volume });
    }
  }
  visuals.sort((a, b) => {
    // Track order sets the picture order: a lower row draws first, and a track higher in the list draws in front.
    const order = (trackIndex.get(b.track.id) ?? 0) - (trackIndex.get(a.track.id) ?? 0);
    if (order !== 0) return order;
    return a.clip.startSec - b.clip.startSec;
  });
  visuals.forEach((layer, index) => {
    layer.layer = index;
  });
  return { time: t, visuals, audio };
}

/* ------------------------------------------------------------------ */
/* Timeline templates                                                  */
/* ------------------------------------------------------------------ */

export type TimelineTemplateClip = {
  kind: "text" | "shape";
  name: string;
  text?: string;
  /** Seconds from the start of the template. */
  startSec: number;
  lengthSec: number;
  style?: Partial<TimelineTextStyle>;
  effect?: string;
  shape?: string;
  shapeColor?: string;
  x?: number;
  y?: number;
};

export type TimelineTemplate = {
  id: string;
  label: string;
  hint: string;
  aspect: string;
  clips: TimelineTemplateClip[];
};

export const TIMELINE_TEMPLATES: TimelineTemplate[] = [
  {
    id: "reels-hook",
    label: "Reels hook (9:16)",
    hint: "Hook title, a caption, an accent bar and a call to action, about 7 seconds.",
    aspect: "9:16",
    clips: [
      {
        kind: "text",
        name: "Hook title",
        text: "Stop scrolling",
        startSec: 0,
        lengthSec: 2,
        style: { size: 11, weight: 800, align: "center", position: "middle", background: false, color: "#f6faff" },
        effect: "slide",
      },
      {
        kind: "shape",
        name: "Bar shape",
        shape: "bar",
        shapeColor: "#5aa9ff",
        startSec: 1.6,
        lengthSec: 1.6,
        y: 0.08,
      },
      {
        kind: "text",
        name: "Caption",
        text: "One clear idea here",
        startSec: 2,
        lengthSec: 3,
        style: { size: 5.5, weight: 800, align: "center", position: "bottom", background: true, color: "#f6faff" },
        effect: "fade",
      },
      {
        kind: "text",
        name: "Call to action",
        text: "Follow for more",
        startSec: 5,
        lengthSec: 2,
        style: { size: 8, weight: 800, align: "center", position: "middle", background: true, color: "#5aa9ff" },
        effect: "zoom",
      },
    ],
  },
  {
    id: "shorts-story",
    label: "Shorts story (9:16)",
    hint: "Hook, three short points and a closing card, about 10 seconds.",
    aspect: "9:16",
    clips: [
      {
        kind: "text",
        name: "Hook title",
        text: "Three quick tips",
        startSec: 0,
        lengthSec: 2,
        style: { size: 11, weight: 800, align: "center", position: "middle", background: true, color: "#f6faff" },
        effect: "zoom",
      },
      {
        kind: "text",
        name: "Point 1",
        text: "1. Start with one idea",
        startSec: 2,
        lengthSec: 2.4,
        style: { size: 6, weight: 700, align: "center", position: "bottom", background: true, color: "#f6faff" },
        effect: "slide",
      },
      {
        kind: "text",
        name: "Point 2",
        text: "2. Show it working",
        startSec: 4.4,
        lengthSec: 2.4,
        style: { size: 6, weight: 700, align: "center", position: "bottom", background: true, color: "#f6faff" },
        effect: "slide",
      },
      {
        kind: "text",
        name: "Call to action",
        text: "Save this for later",
        startSec: 7.4,
        lengthSec: 2.4,
        style: { size: 8, weight: 800, align: "center", position: "middle", background: true, color: "#5aa9ff" },
        effect: "fade",
      },
    ],
  },
  {
    id: "youtube-intro",
    label: "YouTube intro (16:9)",
    hint: "A zooming title, a lower third and an accent bar, about 4 seconds.",
    aspect: "16:9",
    clips: [
      {
        kind: "text",
        name: "Intro title",
        text: "Welcome back",
        startSec: 0,
        lengthSec: 3,
        style: { size: 10, weight: 800, align: "center", position: "middle", background: false, color: "#f6faff" },
        effect: "zoom",
      },
      {
        kind: "shape",
        name: "Bar shape",
        shape: "bar",
        shapeColor: "#5aa9ff",
        startSec: 0.4,
        lengthSec: 2.6,
        y: 0.1,
      },
      {
        kind: "text",
        name: "Lower third",
        text: "Your name here",
        startSec: 0.6,
        lengthSec: 2.6,
        style: { size: 5, weight: 700, align: "left", position: "bottom", background: true, color: "#f6faff" },
        effect: "fade",
      },
    ],
  },
  {
    id: "youtube-outro",
    label: "YouTube outro (16:9)",
    hint: "A title that fades out and a closing call to action, about 5 seconds.",
    aspect: "16:9",
    clips: [
      {
        kind: "text",
        name: "Outro title",
        text: "Thanks for watching",
        startSec: 0,
        lengthSec: 5,
        style: { size: 9, weight: 800, align: "center", position: "middle", background: false, color: "#f6faff" },
        effect: "fade",
      },
      {
        kind: "shape",
        name: "Pill shape",
        shape: "pill",
        shapeColor: "#5aa9ff",
        startSec: 1,
        lengthSec: 3,
        y: 0.12,
      },
      {
        kind: "text",
        name: "Call to action",
        text: "Subscribe for more",
        startSec: 1,
        lengthSec: 3,
        style: { size: 5.5, weight: 800, align: "center", position: "bottom", background: true, color: "#061326" },
        effect: "fade",
      },
    ],
  },
];

/**
 * Adds the text and shape clips of a timeline template, starting at a
 * timeline time. Returns the same timeline when the template is unknown or
 * its tracks are locked or full.
 */
export function addTimelineTemplate(timeline: Timeline, templateId: string, atSec: number = 0): Timeline {
  const template = TIMELINE_TEMPLATES.find((entry) => entry.id === templateId);
  if (!template) return timeline;
  const offset = Math.max(0, finite(atSec, 0));
  let next = timeline;
  for (const part of template.clips) {
    if (next.clips.length >= MAX_TIMELINE_CLIPS) break;
    const startSec = round2(offset + part.startSec);
    if (part.kind === "text") {
      const track = next.tracks.find((entry) => entry.kind === "text" && !entry.locked) ?? null;
      let after = addTimelineClip(next, {
        kind: "text",
        text: part.text ?? "",
        name: part.name,
        duration: part.lengthSec,
        startSec,
        trackId: track?.id,
      });
      if (after === next) continue;
      const added = after.clips[after.clips.length - 1];
      if (added) {
        if (part.style) after = setTimelineClipTextStyle(after, added.id, part.style);
        if (part.effect) after = setTimelineClipEffect(after, added.id, part.effect);
        if (part.x !== undefined || part.y !== undefined) {
          after = setTimelineClipTransform(after, added.id, { x: part.x, y: part.y });
        }
      }
      next = after;
    } else {
      let track = next.tracks.find((entry) => entry.kind === "overlay" && !entry.locked) ?? null;
      if (!track && !next.tracks.some((entry) => entry.kind === "overlay") && next.tracks.length < MAX_TRACKS) {
        next = addTrack(next, "overlay");
        track = next.tracks.find((entry) => entry.kind === "overlay" && !entry.locked) ?? null;
      }
      let after = addTimelineClip(next, {
        kind: "shape",
        name: part.name,
        duration: part.lengthSec,
        startSec,
        trackId: track?.id,
      });
      if (after === next) continue;
      const added = after.clips[after.clips.length - 1];
      if (added) {
        after = setTimelineClipShape(after, added.id, { shape: part.shape, color: part.shapeColor });
        if (part.x !== undefined || part.y !== undefined) {
          after = setTimelineClipTransform(after, added.id, { x: part.x, y: part.y });
        }
      }
      next = after;
    }
  }
  return next;
}
