/**
 * Timeline model for the Clipwright editor engine. Pure data and pure
 * functions only: tracks, clips, keyframes, snapping and the frame plan that
 * the preview and export engines read. Nothing here touches the DOM, so the
 * same code runs in the browser and in Node tests.
 */
import type { ClipItem } from "./clipwright.ts";
import { isClipFxId } from "./clipwright-fx.ts";

export { CLIP_FX, CLIP_FX_GROUPS } from "./clipwright-fx.ts";

export type TrackKind = "video" | "overlay" | "image" | "text" | "captions" | "audio" | "effects" | "adjustment";
export type TimelineMediaKind = "video" | "audio" | "image" | "text" | "shape" | "nest";
export type TimelineProperty =
  | "x"
  | "y"
  | "width"
  | "height"
  | "scale"
  | "rotation"
  | "opacity"
  | "volume"
  | "brightness"
  | "contrast"
  | "saturation"
  | "blur"
  | "fxAmount"
  | "cropLeft"
  | "cropRight"
  | "cropTop"
  | "cropBottom"
  | "maskX"
  | "maskY"
  | "maskScale"
  | "maskRotation"
  | "textSize"
  | "textColor"
  | "speed";
export type TimelineInterpolation = "" | "blend" | "flow";
export type SpeedRampId = "slow-fast" | "fast-slow" | "slow-fast-slow" | "fast-slow-fast";
export type KeyframeEase = "linear" | "easeIn" | "easeOut" | "easeInOut" | "bezier";
/** Control points of a custom ease curve: x1, y1, x2, y2. Each x is 0 to 1, each y is -1 to 2. */
export type BezierCurve = [number, number, number, number];
export type TransitionEase = KeyframeEase;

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

/** How a picture clip sits in the frame before its move, scale and rotation. */
export type TimelineFit = "" | "fit" | "fill" | "stretch";
export type TimelineAlignX = "left" | "center" | "right";
export type TimelineAlignY = "top" | "middle" | "bottom";

/** Corner positions as offsets from the picture corners, as fractions of the picture width or height. */
export type TimelineCorners = {
  tlX: number;
  tlY: number;
  trX: number;
  trY: number;
  brX: number;
  brY: number;
  blX: number;
  blY: number;
};

/** Frame and picture look of a video or image clip. */
export type TimelineFrame = {
  /** "" keeps the track default: fill on a video track, fit on an overlay track. */
  fit: TimelineFit;
  alignX: TimelineAlignX;
  alignY: TimelineAlignY;
  /** Width and height multipliers from the fitted size: 1 is the natural shape. */
  width: number;
  height: number;
  /** Point that scale and rotation turn around, as a fraction of the picture. */
  anchorX: number;
  anchorY: number;
  flipY: boolean;
  /** Chosen aspect ratio crop id, or "" for free crop edges only. */
  aspect: string;
  /** Keystone amount from -100 to 100. Positive narrows the top edge. */
  perspective: number;
  corners: TimelineCorners;
  /** Border width as a fraction of the frame short side. */
  borderWidth: number;
  borderColor: string;
  /** Rounded corner size as a fraction of the picture short side. */
  cornerRadius: number;
  shadow: boolean;
  shadowBlur: number;
  shadowOffsetY: number;
  shadowOpacity: number;
  /** Size of the mirrored copy under the picture, 0 to 1. */
  reflection: number;
  /** Soft blur amount for fast movement, 0 to 1. */
  motionBlur: number;
};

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
  /** Control points of a custom curve. Present only when the ease is "bezier". */
  bezier?: BezierCurve;
  /** Hex colour for a text colour keyframe. Present only when the property is "textColor". */
  color?: string;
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
  /** A solo track plays alone: when any track is solo, other tracks are hidden and silent. */
  solo: boolean;
  /** A collapsed track keeps its clips but folds its lane in the timeline. */
  collapsed: boolean;
  /** Track sound level: 1 is normal, 0 is silent. Applies to sound on the track. */
  volume: number;
  /** Track picture opacity from 0 to 1. Applies to picture on the track. */
  opacity: number;
  /** Custom track colour as a hex value, or "" for the default colour of the track type. */
  color: string;
  /** Tracks with the same group id are grouped together. Empty means no group. */
  group: string;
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
  /** True when sound keeps its pitch at other speeds. False lets pitch follow the speed. */
  keepPitch: boolean;
  /** Seconds the last picture frame stays on screen after the clip plays. Video clips only. */
  holdSec: number;
  /** Slow-motion frame blending: "" off, "blend" frame blending, "flow" optical flow. */
  interpolation: TimelineInterpolation;
  /** Sound level for this clip: 1 is normal, 0 is silent. */
  volume: number;
  transform: TimelineTransform;
  text: string;
  textStyle: TimelineTextStyle;
  effect: string;
  /** Clip-to-clip transition that starts with this clip. Empty means none. */
  transition: string;
  /** Length of the transition, in seconds. */
  transitionSec: number;
  /** Side the transition moves from: "", "left", "right", "up" or "down". Empty picks the side of the kind. */
  transitionDirection: string;
  /** Strength of the transition effect, 0 to 1. */
  transitionIntensity: number;
  /** Where the effect starts inside the transition, 0 to 1. */
  transitionStart: number;
  /** Where the effect ends inside the transition, 0 to 1. */
  transitionEnd: number;
  /** How fast the transition moves, 0.25 to 4. One is the normal pace. */
  transitionSpeed: number;
  /** Easing curve that shapes the transition move. */
  transitionEase: TransitionEase;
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
  /** Frame, fit, alignment and picture look settings for video and image clips. */
  frame: TimelineFrame;
  chroma: TimelineChroma;
  mask: TimelineMaskId;
  /** Mask offset across the picture, -1 to 1. Zero is the centre. */
  maskX: number;
  /** Mask offset down the picture, -1 to 1. Zero is the centre. */
  maskY: number;
  /** Mask size: 1 is the natural shape. */
  maskScale: number;
  /** Mask rotation in degrees, clockwise. */
  maskRotation: number;
  /** Clip blur intensity, 0 to 1. Zero is sharp. */
  blur: number;
  /** Speed curve preset that changes the pace inside the clip. Empty is a steady speed. */
  speedCurve: SpeedCurveId;
  /** True when the clip plays backward. A reversed video plays without sound. */
  reverse: boolean;
  /** How many times the clip's span plays in a row: 1 is no loop. */
  repeat: number;
  /** Clips with the same group id move together. Empty means no group or link. */
  groupId: string;
  /** The sequence inside a nest clip. Null for every other clip. */
  nest: Timeline | null;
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
export const MAX_HOLD_SECONDS = 10;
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
export const MIN_FRAME_SIZE = 0.1;
export const MAX_FRAME_SIZE = 4;
export const MAX_PERSPECTIVE = 100;
export const MAX_CORNER_SHIFT = 0.5;
export const MAX_BORDER_WIDTH = 0.1;
export const MAX_CORNER_RADIUS = 0.5;
export const MAX_SHADOW_BLUR = 0.3;
export const DEFAULT_FRAME: TimelineFrame = {
  fit: "",
  alignX: "center",
  alignY: "middle",
  width: 1,
  height: 1,
  anchorX: 0.5,
  anchorY: 0.5,
  flipY: false,
  aspect: "",
  perspective: 0,
  corners: { tlX: 0, tlY: 0, trX: 0, trY: 0, brX: 0, brY: 0, blX: 0, blY: 0 },
  borderWidth: 0,
  borderColor: "#ffffff",
  cornerRadius: 0,
  shadow: false,
  shadowBlur: 0.08,
  shadowOffsetY: 0.03,
  shadowOpacity: 0.5,
  reflection: 0,
  motionBlur: 0,
};
export const CROP_ASPECTS: { id: string; label: string; ratio: number | null }[] = [
  { id: "", label: "Free crop (edge sliders)", ratio: null },
  { id: "1:1", label: "Square 1:1", ratio: 1 },
  { id: "4:3", label: "Landscape 4:3", ratio: 4 / 3 },
  { id: "3:4", label: "Portrait 3:4", ratio: 3 / 4 },
  { id: "16:9", label: "Wide 16:9", ratio: 16 / 9 },
  { id: "9:16", label: "Tall 9:16", ratio: 9 / 16 },
  { id: "4:5", label: "Portrait 4:5", ratio: 4 / 5 },
  { id: "5:4", label: "Landscape 5:4", ratio: 5 / 4 },
  { id: "21:9", label: "Cinema 21:9", ratio: 21 / 9 },
];
export const DEFAULT_CHROMA: TimelineChroma = { on: false, color: "#00b140", tolerance: 0.28 };
export const MIN_CHROMA_TOLERANCE = 0.05;
export const MAX_CHROMA_TOLERANCE = 0.7;
export const MAX_MARKERS = 200;
export const MAX_TEXT_OUTLINE = 0.2;
/** The most times a clip can repeat in a row. */
export const MAX_REPEAT = 20;
/** How deeply nest clips can sit inside other nest clips. */
export const MAX_NEST_DEPTH = 2;
/** Group id prefix for a picture clip and its detached sound. */
export const LINK_GROUP_PREFIX = "link-";
/** Group id prefix for clips the user grouped. */
export const CLIP_GROUP_PREFIX = "grp-";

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

export const SPEED_PRESETS: { id: string; label: string; value: number }[] = [
  { id: "normal", label: "Normal speed", value: 1 },
  { id: "half", label: "Half speed", value: 0.5 },
  { id: "quarter", label: "Quarter speed", value: 0.25 },
  { id: "double", label: "Double speed", value: 2 },
];

/** Speed ramp presets: keyframes of relative pace from the start to the end of the clip. */
export const SPEED_RAMPS: { id: SpeedRampId; label: string; points: { at: number; value: number }[] }[] = [
  { id: "slow-fast", label: "Slow to fast", points: [{ at: 0, value: 0.5 }, { at: 1, value: 2 }] },
  { id: "fast-slow", label: "Fast to slow", points: [{ at: 0, value: 2 }, { at: 1, value: 0.5 }] },
  {
    id: "slow-fast-slow",
    label: "Slow, fast, slow",
    points: [{ at: 0, value: 0.5 }, { at: 0.5, value: 2 }, { at: 1, value: 0.5 }],
  },
  {
    id: "fast-slow-fast",
    label: "Fast, slow, fast",
    points: [{ at: 0, value: 2 }, { at: 0.5, value: 0.5 }, { at: 1, value: 2 }],
  },
];

export const INTERPOLATIONS: { id: TimelineInterpolation; label: string }[] = [
  { id: "", label: "Off" },
  { id: "blend", label: "Frame blending" },
  { id: "flow", label: "Optical flow" },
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
  { id: "bezier", label: "Custom curve" },
];

/** The custom ease curve that a keyframe starts with. */
export const DEFAULT_BEZIER: BezierCurve = [0.25, 0.1, 0.25, 1];

export const TRACK_KIND_LABELS: Record<TrackKind, string> = {
  video: "Video",
  overlay: "Overlay",
  image: "Image",
  text: "Text",
  captions: "Captions",
  audio: "Audio",
  effects: "Effects",
  adjustment: "Adjustment",
};

/** Track kinds offered by the Add track buttons, in display order. */
export const TRACK_KINDS: TrackKind[] = ["video", "overlay", "image", "text", "captions", "audio", "effects", "adjustment"];

/** Track colour choices. The empty value keeps the default colour of the track type. */
export const TRACK_COLOR_CHOICES: { id: string; label: string; value: string }[] = [
  { id: "default", label: "Default", value: "" },
  { id: "blue", label: "Blue", value: "#3f7fd0" },
  { id: "purple", label: "Purple", value: "#a78bfa" },
  { id: "gold", label: "Gold", value: "#ffd166" },
  { id: "teal", label: "Teal", value: "#3fb7d9" },
  { id: "rose", label: "Rose", value: "#ff7a90" },
  { id: "green", label: "Green", value: "#5fd08a" },
];

export const TIMELINE_PROPERTIES: TimelineProperty[] = [
  "x",
  "y",
  "width",
  "height",
  "scale",
  "rotation",
  "opacity",
  "volume",
  "brightness",
  "contrast",
  "saturation",
  "blur",
  "fxAmount",
  "cropLeft",
  "cropRight",
  "cropTop",
  "cropBottom",
  "maskX",
  "maskY",
  "maskScale",
  "maskRotation",
  "textSize",
  "textColor",
  "speed",
];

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
const TRACK_KIND_ORDER: TrackKind[] = ["text", "captions", "overlay", "effects", "adjustment", "video", "image", "audio"];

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

/** Clamps a repeat count to a whole number from 1 to MAX_REPEAT. */
function repeatCount(value: unknown): number {
  return Math.round(clamp(finite(value, 1), 1, MAX_REPEAT));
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
  return (
    value === "video" ||
    value === "overlay" ||
    value === "image" ||
    value === "text" ||
    value === "captions" ||
    value === "audio" ||
    value === "effects" ||
    value === "adjustment"
  );
}

function isMediaKind(value: unknown): value is TimelineMediaKind {
  return value === "video" || value === "audio" || value === "image" || value === "text" || value === "shape" || value === "nest";
}

function isKeyframeEase(value: unknown): value is KeyframeEase {
  return value === "linear" || value === "easeIn" || value === "easeOut" || value === "easeInOut" || value === "bezier";
}

/** Reads a custom ease curve. Returns undefined when the data is not four numbers. */
function sanitizeBezier(raw: unknown): BezierCurve | undefined {
  if (!Array.isArray(raw) || raw.length !== 4) return undefined;
  const nums = raw.map((value) => Number(value));
  if (nums.some((value) => !Number.isFinite(value))) return undefined;
  const round = (value: number) => Math.round(value * 1000) / 1000;
  return [
    round(clamp(nums[0], 0, 1)),
    round(clamp(nums[1], -1, 2)),
    round(clamp(nums[2], 0, 1)),
    round(clamp(nums[3], -1, 2)),
  ];
}

/** Cubic curve value with ends at 0 and 1. */
function cubicBezier(a: number, b: number, t: number): number {
  const u = 1 - t;
  return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t;
}

/** Shapes a 0 to 1 progress value with a custom curve. */
function bezierMix(bezier: BezierCurve, progress: number): number {
  const p = clamp(finite(progress, 0), 0, 1);
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  const [x1, y1, x2, y2] = bezier;
  let low = 0;
  let high = 1;
  let t = p;
  for (let i = 0; i < 28; i += 1) {
    const x = cubicBezier(x1, x2, t);
    if (Math.abs(x - p) < 0.00001) break;
    if (x < p) low = t;
    else high = t;
    t = (low + high) / 2;
  }
  return cubicBezier(y1, y2, t);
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

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** Cleans frame settings from saved or unknown data and clamps every value to its range. */
function cleanFrame(raw: unknown): TimelineFrame {
  const row = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const cornersRaw = row.corners && typeof row.corners === "object" ? (row.corners as Record<string, unknown>) : {};
  const corner = (key: keyof TimelineCorners) =>
    round2(clamp(finite(cornersRaw[key], 0), -MAX_CORNER_SHIFT, MAX_CORNER_SHIFT));
  const aspect = CROP_ASPECTS.some((entry) => entry.id !== "" && entry.id === row.aspect) ? String(row.aspect) : "";
  return {
    fit: row.fit === "fit" || row.fit === "fill" || row.fit === "stretch" ? row.fit : "",
    alignX: row.alignX === "left" || row.alignX === "right" ? row.alignX : "center",
    alignY: row.alignY === "top" || row.alignY === "bottom" ? row.alignY : "middle",
    width: round2(clamp(finite(row.width, DEFAULT_FRAME.width), MIN_FRAME_SIZE, MAX_FRAME_SIZE)),
    height: round2(clamp(finite(row.height, DEFAULT_FRAME.height), MIN_FRAME_SIZE, MAX_FRAME_SIZE)),
    anchorX: round2(clamp(finite(row.anchorX, DEFAULT_FRAME.anchorX), 0, 1)),
    anchorY: round2(clamp(finite(row.anchorY, DEFAULT_FRAME.anchorY), 0, 1)),
    flipY: Boolean(row.flipY),
    aspect,
    perspective: Math.round(clamp(finite(row.perspective, 0), -MAX_PERSPECTIVE, MAX_PERSPECTIVE)),
    corners: {
      tlX: corner("tlX"),
      tlY: corner("tlY"),
      trX: corner("trX"),
      trY: corner("trY"),
      brX: corner("brX"),
      brY: corner("brY"),
      blX: corner("blX"),
      blY: corner("blY"),
    },
    borderWidth: round3(clamp(finite(row.borderWidth, 0), 0, MAX_BORDER_WIDTH)),
    borderColor: isColor(row.borderColor) ? row.borderColor : DEFAULT_FRAME.borderColor,
    cornerRadius: round3(clamp(finite(row.cornerRadius, 0), 0, MAX_CORNER_RADIUS)),
    shadow: Boolean(row.shadow),
    shadowBlur: round3(clamp(finite(row.shadowBlur, DEFAULT_FRAME.shadowBlur), 0, MAX_SHADOW_BLUR)),
    shadowOffsetY: round3(clamp(finite(row.shadowOffsetY, DEFAULT_FRAME.shadowOffsetY), -MAX_SHADOW_BLUR, MAX_SHADOW_BLUR)),
    shadowOpacity: round3(clamp(finite(row.shadowOpacity, DEFAULT_FRAME.shadowOpacity), 0, 1)),
    reflection: round3(clamp(finite(row.reflection, 0), 0, 1)),
    motionBlur: round3(clamp(finite(row.motionBlur, 0), 0, 1)),
  };
}

function framesEqual(a: TimelineFrame, b: TimelineFrame): boolean {
  return (
    a.fit === b.fit &&
    a.alignX === b.alignX &&
    a.alignY === b.alignY &&
    a.width === b.width &&
    a.height === b.height &&
    a.anchorX === b.anchorX &&
    a.anchorY === b.anchorY &&
    a.flipY === b.flipY &&
    a.aspect === b.aspect &&
    a.perspective === b.perspective &&
    a.borderWidth === b.borderWidth &&
    a.borderColor === b.borderColor &&
    a.cornerRadius === b.cornerRadius &&
    a.shadow === b.shadow &&
    a.shadowBlur === b.shadowBlur &&
    a.shadowOffsetY === b.shadowOffsetY &&
    a.shadowOpacity === b.shadowOpacity &&
    a.reflection === b.reflection &&
    a.motionBlur === b.motionBlur &&
    a.corners.tlX === b.corners.tlX &&
    a.corners.tlY === b.corners.tlY &&
    a.corners.trX === b.corners.trX &&
    a.corners.trY === b.corners.trY &&
    a.corners.brX === b.corners.brX &&
    a.corners.brY === b.corners.brY &&
    a.corners.blX === b.corners.blX &&
    a.corners.blY === b.corners.blY
  );
}

function sanitizeFrame(raw: unknown): TimelineFrame {
  return cleanFrame(raw);
}

/**
 * The part of the source picture a clip shows, as fractions of the source
 * width and height. Crop edges cut first, then an aspect ratio crop keeps the
 * middle of what is left.
 */
export function sourceCropRect(
  crop: TimelineCrop,
  aspect: string,
  sourceWidth: number,
  sourceHeight: number
): { x: number; y: number; w: number; h: number } {
  const clean = sanitizeCrop(crop);
  let w = Math.max(0.1, 1 - clean.left - clean.right);
  let h = Math.max(0.1, 1 - clean.top - clean.bottom);
  let x = clean.left;
  let y = clean.top;
  const ratio = CROP_ASPECTS.find((entry) => entry.id !== "" && entry.id === aspect)?.ratio ?? null;
  if (ratio !== null && sourceWidth > 0 && sourceHeight > 0) {
    const pixelW = w * sourceWidth;
    const pixelH = h * sourceHeight;
    if (pixelW / pixelH > ratio) {
      const nextW = pixelH * ratio;
      x += (pixelW - nextW) / 2 / sourceWidth;
      w = nextW / sourceWidth;
    } else {
      const nextH = pixelW / ratio;
      y += (pixelH - nextH) / 2 / sourceHeight;
      h = nextH / sourceHeight;
    }
  }
  return { x, y, w, h };
}

/**
 * The four corner points of a picture after perspective and corner moves.
 * The order is top left, top right, bottom right, bottom left.
 */
export function pinQuad(
  rect: { x: number; y: number; w: number; h: number },
  perspective: number,
  corners: TimelineCorners
): { x: number; y: number }[] {
  const p = clamp(finite(perspective, 0), -MAX_PERSPECTIVE, MAX_PERSPECTIVE) / 100;
  const c = corners ?? DEFAULT_FRAME.corners;
  const tl = { x: rect.x + c.tlX * rect.w, y: rect.y + c.tlY * rect.h };
  const tr = { x: rect.x + rect.w + c.trX * rect.w, y: rect.y + c.trY * rect.h };
  const br = { x: rect.x + rect.w + c.brX * rect.w, y: rect.y + rect.h + c.brY * rect.h };
  const bl = { x: rect.x + c.blX * rect.w, y: rect.y + rect.h + c.blY * rect.h };
  const k = Math.abs(p) * 0.25 * rect.w;
  if (p > 0) {
    // Positive perspective narrows the top edge, like tilting the top away.
    tl.x += k;
    tr.x -= k;
  } else if (p < 0) {
    // Negative perspective narrows the bottom edge.
    bl.x += k;
    br.x -= k;
  }
  return [tl, tr, br, bl];
}

/** Blur radius in frame pixels for the motion blur setting at a playback rate. */
export function motionBlurPixels(amount: number, rate: number): number {
  const a = clamp(finite(amount, 0), 0, 1);
  if (a <= 0) return 0;
  const r = Math.min(2, Math.max(0.5, Math.abs(finite(rate, 1))));
  return Math.round(a * 8 * r * 100) / 100;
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
  return typeof value === "string" && (TIMELINE_PROPERTIES as string[]).includes(value);
}

function isInterpolation(value: unknown): value is TimelineInterpolation {
  return value === "" || value === "blend" || value === "flow";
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
  if (kind === "text") return ["text", "captions"];
  if (kind === "audio") return ["audio"];
  if (kind === "shape" || kind === "nest") return ["overlay", "video", "effects", "adjustment"];
  if (kind === "image") return ["video", "overlay", "image", "effects", "adjustment"];
  return ["video", "overlay", "effects", "adjustment"];
}

export function trackKindForMedia(kind: TimelineMediaKind): TrackKind {
  return allowedTrackKinds(kind)[0];
}

/** Clamps a keyframe value to the range the property allows. */
export function clampPropertyValue(property: TimelineProperty, value: number): number {
  const number = finite(value, 0);
  if (property === "x" || property === "y") return Math.round(clamp(number, -2, 2) * 100) / 100;
  if (property === "width" || property === "height") return Math.round(clamp(number, MIN_FRAME_SIZE, MAX_FRAME_SIZE) * 1000) / 1000;
  if (property === "scale") return Math.round(clamp(number, 0.05, 10) * 1000) / 1000;
  if (property === "rotation" || property === "maskRotation") return Math.round(clamp(number, -360, 360) * 10) / 10;
  if (property === "opacity") return Math.round(clamp(number, 0, 1) * 1000) / 1000;
  if (property === "speed") return Math.round(clamp(number, MIN_SPEED, MAX_SPEED) * 100) / 100;
  if (property === "brightness") return Math.round(clamp(number, 30, 180));
  if (property === "contrast") return Math.round(clamp(number, 30, 200));
  if (property === "saturation") return Math.round(clamp(number, 0, 250));
  if (property === "blur" || property === "fxAmount") return Math.round(clamp(number, 0, 1) * 1000) / 1000;
  if (property === "cropLeft" || property === "cropRight" || property === "cropTop" || property === "cropBottom") {
    return Math.round(clamp(number, 0, MAX_CROP_EDGE) * 100) / 100;
  }
  if (property === "maskX" || property === "maskY") return Math.round(clamp(number, -1, 1) * 100) / 100;
  if (property === "maskScale") return Math.round(clamp(number, 0.2, 2) * 100) / 100;
  if (property === "textSize") return Math.round(clamp(number, 1, 30) * 10) / 10;
  if (property === "textColor") return 0;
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
    solo: false,
    collapsed: false,
    volume: 1,
    opacity: 1,
    color: "",
    group: "",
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
    solo: Boolean(row.solo),
    collapsed: Boolean(row.collapsed),
    volume: Math.round(clamp(finite(row.volume, 1), 0, MAX_VOLUME) * 100) / 100,
    opacity: Math.round(clamp(finite(row.opacity, 1), 0, 1) * 100) / 100,
    color: isColor(row.color) ? row.color : "",
    group: cleanLine(row.group, 60),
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
      ...(isKeyframeEase(row.ease) && row.ease === "bezier"
        ? { bezier: sanitizeBezier(row.bezier) ?? ([...DEFAULT_BEZIER] as BezierCurve) }
        : {}),
      ...(row.property === "textColor" ? { color: isColor(row.color) ? row.color : "#ffffff" } : {}),
    });
  }
  return frames;
}

function sanitizeTimelineClip(
  raw: unknown,
  index: number,
  tracks: readonly TimelineTrack[],
  depth: number = 0
): TimelineClip | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  if (!isMediaKind(row.kind)) return null;
  let nest: Timeline | null = null;
  if (row.kind === "nest") {
    if (depth >= MAX_NEST_DEPTH) return null;
    if (!row.nest || typeof row.nest !== "object") return null;
    nest = sanitizeTimelineAt(row.nest, depth + 1);
    if (nest.clips.length === 0) return null;
  }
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
    sourceId: row.kind === "text" || row.kind === "shape" || row.kind === "nest" ? "" : cleanLine(row.sourceId, 60),
    name:
      cleanLine(row.name, 140) ||
      (row.kind === "text" ? cleanBlock(row.text, 40) || "Text" : row.kind === "shape" ? "Shape" : "Clip"),
    startSec,
    inSec,
    outSec,
    speed,
    keepPitch: row.keepPitch === undefined ? true : Boolean(row.keepPitch),
    holdSec:
      row.kind === "video" ? Math.round(clamp(finite(row.holdSec, 0), 0, MAX_HOLD_SECONDS) * 100) / 100 : 0,
    interpolation: row.kind === "video" && isInterpolation(row.interpolation) ? row.interpolation : "",
    volume: clampPropertyValue("volume", finite(row.volume, 1)),
    transform: sanitizeTransform(row.transform),
    text: cleanBlock(row.text, 500),
    textStyle: sanitizeTextStyle(row.textStyle),
    effect: cleanLine(row.effect, 40),
    transition: (row.kind === "video" || row.kind === "image") && isTransitionKind(row.transition) ? row.transition : "",
    transitionSec:
      Math.round(clamp(finite(row.transitionSec, DEFAULT_TRANSITION_SECONDS), MIN_TRANSITION_SECONDS, MAX_TRANSITION_SECONDS) * 100) / 100,
    transitionDirection: isTransitionDirection(row.transitionDirection) ? row.transitionDirection : "",
    transitionIntensity: round2(clamp(finite(row.transitionIntensity, DEFAULT_TRANSITION_INTENSITY), 0, 1)),
    transitionStart: round2(clamp(finite(row.transitionStart, DEFAULT_TRANSITION_START), 0, 1)),
    transitionEnd: Math.max(
      round2(clamp(finite(row.transitionStart, DEFAULT_TRANSITION_START), 0, 1)),
      round2(clamp(finite(row.transitionEnd, DEFAULT_TRANSITION_END), 0, 1))
    ),
    transitionSpeed: round2(clamp(finite(row.transitionSpeed, DEFAULT_TRANSITION_SPEED), MIN_TRANSITION_SPEED, MAX_TRANSITION_SPEED)),
    transitionEase: isTransitionEase(row.transitionEase) ? row.transitionEase : DEFAULT_TRANSITION_EASE,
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
    fx: isClipFxId(row.fx) ? row.fx : "",
    fxAmount: Math.round(clamp(finite(row.fxAmount, DEFAULT_FX_AMOUNT), 0, 1) * 100) / 100,
    audio:
      row.kind === "audio" || row.kind === "video" ? sanitizeAudioTools(row.audio) : { ...DEFAULT_AUDIO_TOOLS },
    shape: row.kind === "shape" && CLIP_SHAPES.some((entry) => entry.id === row.shape) ? String(row.shape) : DEFAULT_SHAPE,
    shapeColor: isColor(row.shapeColor) ? row.shapeColor : DEFAULT_SHAPE_COLOR,
    keyframes: sanitizeKeyframes(row.keyframes),
    crop: row.kind === "video" || row.kind === "image" ? sanitizeCrop(row.crop) : { ...DEFAULT_CROP },
    mirror: Boolean(row.mirror),
    frame: row.kind === "video" || row.kind === "image" ? sanitizeFrame(row.frame) : cleanFrame(null),
    chroma: row.kind === "video" || row.kind === "image" ? sanitizeChroma(row.chroma) : { ...DEFAULT_CHROMA },
    mask: row.kind === "video" || row.kind === "image" ? (isMaskId(row.mask) ? row.mask : "") : "",
    maskX: row.kind === "video" || row.kind === "image" ? clampPropertyValue("maskX", finite(row.maskX, 0)) : 0,
    maskY: row.kind === "video" || row.kind === "image" ? clampPropertyValue("maskY", finite(row.maskY, 0)) : 0,
    maskScale: row.kind === "video" || row.kind === "image" ? clampPropertyValue("maskScale", finite(row.maskScale, 1)) : 1,
    maskRotation: row.kind === "video" || row.kind === "image" ? clampPropertyValue("maskRotation", finite(row.maskRotation, 0)) : 0,
    blur: row.kind === "video" || row.kind === "image" ? clampPropertyValue("blur", finite(row.blur, 0)) : 0,
    speedCurve: row.kind === "text" || row.kind === "shape" ? "" : isSpeedCurveId(row.speedCurve) ? row.speedCurve : "",
    reverse: row.kind === "video" || row.kind === "audio" || row.kind === "image" ? Boolean(row.reverse) : false,
    repeat: row.kind === "text" || row.kind === "shape" ? 1 : repeatCount(row.repeat),
    groupId: cleanLine(row.groupId, 60),
    nest,
  };
}

/** Turns saved or unknown data into a valid timeline. Always keeps at least one video track. */
export function sanitizeTimeline(raw: unknown): Timeline {
  return sanitizeTimelineAt(raw, 0);
}

function sanitizeTimelineAt(raw: unknown, depth: number): Timeline {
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
      const clip = sanitizeTimelineClip(row.clips[i], clips.length, tracks, depth);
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
        keepPitch: true,
        holdSec: 0,
        interpolation: "",
        volume: 1,
        transform: { ...DEFAULT_TRANSFORM },
        text: "",
        textStyle: { ...DEFAULT_TEXT_STYLE },
        effect: "",
        transition: "",
        transitionSec: DEFAULT_TRANSITION_SECONDS,
        ...DEFAULT_TRANSITION_SETTINGS,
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
        frame: { ...DEFAULT_FRAME, corners: { ...DEFAULT_FRAME.corners } },
        chroma: { ...DEFAULT_CHROMA },
        mask: "",
        maskX: 0,
        maskY: 0,
        maskScale: 1,
        maskRotation: 0,
        blur: 0,
        speedCurve: "",
        reverse: false,
        repeat: 1,
        groupId: "",
        nest: null,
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
        keepPitch: true,
        holdSec: 0,
        interpolation: "",
        volume: 1,
        transform: { ...DEFAULT_TRANSFORM },
        text: "",
        textStyle: { ...DEFAULT_TEXT_STYLE },
        effect: "",
        transition: "",
        transitionSec: DEFAULT_TRANSITION_SECONDS,
        ...DEFAULT_TRANSITION_SETTINGS,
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
        frame: { ...DEFAULT_FRAME, corners: { ...DEFAULT_FRAME.corners } },
        chroma: { ...DEFAULT_CHROMA },
        mask: "",
        maskX: 0,
        maskY: 0,
        maskScale: 1,
        maskRotation: 0,
        blur: 0,
        speedCurve: "",
        reverse: false,
        repeat: 1,
        groupId: "",
        nest: null,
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
    if (clip.kind === "text" || clip.kind === "shape" || clip.kind === "nest") {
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
  // The detached sound stays linked to its picture, so both move together until they are unlinked.
  const linkId = clip.groupId.startsWith(LINK_GROUP_PREFIX) ? clip.groupId : makeTimelineId("link");
  const audioClip: TimelineClip = {
    ...clip,
    id: makeTimelineId("tlclip"),
    trackId: track.id,
    kind: "audio",
    name: `${clip.name} (audio)`.slice(0, 140),
    volume: clampPropertyValue("volume", clip.volume),
    groupId: linkId,
    nest: null,
    keyframes: clip.keyframes
      .filter((frame) => frame.property === "volume")
      .map((frame) => ({ ...frame, id: makeTimelineId("key") })),
  };
  return {
    ...timeline,
    clips: [
      ...timeline.clips.map((item) =>
        item.id === clipId
          ? { ...item, volume: 0, groupId: linkId, keyframes: item.keyframes.filter((frame) => frame.property !== "volume") }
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
  patch: Partial<
    Pick<TimelineTrack, "name" | "locked" | "muted" | "hidden" | "solo" | "collapsed" | "volume" | "opacity" | "color" | "group" | "note">
  >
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
      if (patch.solo !== undefined) next.solo = Boolean(patch.solo);
      if (patch.collapsed !== undefined) next.collapsed = Boolean(patch.collapsed);
      if (patch.volume !== undefined) next.volume = Math.round(clamp(finite(patch.volume, 1), 0, MAX_VOLUME) * 100) / 100;
      if (patch.opacity !== undefined) next.opacity = Math.round(clamp(finite(patch.opacity, 1), 0, 1) * 100) / 100;
      if (patch.color !== undefined) next.color = isColor(patch.color) ? patch.color : "";
      if (patch.group !== undefined) next.group = cleanLine(patch.group, 60);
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

/** Clips that sit on one track. */
export function clipsOnTrack(timeline: Timeline, trackId: string): TimelineClip[] {
  return timeline.clips.filter((clip) => clip.trackId === trackId);
}

/** Copies a track and its clips right below it. The copy is unlocked and not solo. */
export function duplicateTrack(timeline: Timeline, id: string): Timeline {
  const index = timeline.tracks.findIndex((track) => track.id === id);
  if (index < 0 || timeline.tracks.length >= MAX_TRACKS) return timeline;
  const source = timeline.tracks[index];
  const trackId = makeTimelineId("track");
  const copy: TimelineTrack = {
    ...source,
    id: trackId,
    name: cleanLine(`${source.name} copy`, 60),
    locked: false,
    solo: false,
    collapsed: false,
  };
  const room = Math.max(0, MAX_TIMELINE_CLIPS - timeline.clips.length);
  const copies = timeline.clips
    .filter((clip) => clip.trackId === id)
    .slice(0, room)
    .map((clip) => ({
      ...clip,
      id: makeTimelineId("tlclip"),
      trackId,
      groupId: "",
      nest: clip.nest ? (JSON.parse(JSON.stringify(clip.nest)) as Timeline) : null,
    }));
  const tracks = [...timeline.tracks];
  tracks.splice(index + 1, 0, copy);
  return { ...timeline, tracks, clips: [...timeline.clips, ...copies] };
}

/** Removes every clip on a track. A locked track is not changed. */
export function clearTrackClips(timeline: Timeline, id: string): Timeline {
  const track = timeline.tracks.find((item) => item.id === id);
  if (!track || track.locked) return timeline;
  if (!timeline.clips.some((clip) => clip.trackId === id)) return timeline;
  return { ...timeline, clips: timeline.clips.filter((clip) => clip.trackId !== id) };
}

/**
 * Groups a track with the track above it, or takes the two out of their group
 * when they already share one. Grouped tracks keep their own settings.
 */
export function toggleTrackGroupWithAbove(timeline: Timeline, id: string): Timeline {
  const index = timeline.tracks.findIndex((track) => track.id === id);
  if (index <= 0) return timeline;
  const above = timeline.tracks[index - 1];
  const current = timeline.tracks[index];
  const grouped = current.group !== "" && current.group === above.group;
  const group = grouped ? "" : makeTimelineId("tgroup");
  return {
    ...timeline,
    tracks: timeline.tracks.map((track, at) =>
      at === index || at === index - 1 ? { ...track, group } : track
    ),
  };
}

/** Renames one marker. An empty name keeps the old name. */
export function renameMarker(timeline: Timeline, id: string, label: string): Timeline {
  const marker = timeline.markers.find((item) => item.id === id);
  if (!marker) return timeline;
  const name = cleanLine(label, 60);
  if (!name || name === marker.label) return timeline;
  return {
    ...timeline,
    markers: timeline.markers.map((item) => (item.id === id ? { ...item, label: name } : item)),
  };
}

/* ------------------------------------------------------------------ */
/* Clips                                                               */
/* ------------------------------------------------------------------ */

/** Length of one pass of a clip in seconds, before looping. */
export function clipCycleLength(clip: Pick<TimelineClip, "inSec" | "outSec" | "speed">): number {
  const speed = Math.max(MIN_SPEED, Number.isFinite(clip.speed) ? clip.speed : 1);
  return Math.max(MIN_TIMELINE_CLIP, round2((clip.outSec - clip.inSec) / speed));
}

function holdSeconds(value: unknown): number {
  return Math.round(clamp(finite(value, 0), 0, MAX_HOLD_SECONDS) * 100) / 100;
}

/** Output length of a clip in seconds, with its speed, loops and end hold frame. */
export function timelineClipLength(
  clip: Pick<TimelineClip, "inSec" | "outSec" | "speed"> & { repeat?: number; holdSec?: number; kind?: TimelineMediaKind }
): number {
  const hold = clip.kind === "video" ? holdSeconds(clip.holdSec) : 0;
  return round2(clipCycleLength(clip) * repeatCount(clip.repeat) + hold);
}

/**
 * Seconds inside the source media that a clip plays at a timeline-local time.
 * Looped clips start again at the in point after each pass. Reversed clips
 * play from the out point back to the in point. A video hold keeps the last
 * frame on screen for the hold time after the clip plays.
 */
export function clipSourceTimeAt(
  clip: Pick<TimelineClip, "inSec" | "outSec" | "speed" | "speedCurve"> & {
    reverse?: boolean;
    repeat?: number;
    holdSec?: number;
    kind?: TimelineMediaKind;
  },
  localSec: number
): number {
  const cycle = clipCycleLength(clip);
  const loops = repeatCount(clip.repeat);
  const local = Math.max(0, finite(localSec, 0));
  const hold = clip.kind === "video" ? holdSeconds(clip.holdSec) : 0;
  if (hold > 0 && local >= cycle * loops - 1e-6) {
    return clip.reverse ? round2(clip.inSec) : round2(clip.outSec);
  }
  const within = loops > 1 ? local % cycle : local;
  const offset = sourceOffsetAt(clip, within);
  if (clip.reverse) return round2(Math.max(clip.inSec, clip.outSec - offset));
  return round2(Math.max(0, clip.inSec + offset));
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

/** True when the clip has speed keyframes that shape its speed through the clip. */
export function hasSpeedRamp(clip: Pick<TimelineClip, "keyframes">): boolean {
  return Array.isArray(clip.keyframes) && clip.keyframes.some((frame) => frame.property === "speed");
}

function keyedSpeedAt(
  clip: Pick<TimelineClip, "speed" | "keyframes">,
  localSec: number,
  length: number
): number {
  return keyframedValue(clip, "speed", clip.speed, clamp(localSec, 0, Math.max(0, length)));
}

/** Numeric integral of the keyed speed from 0 to upTo over a clip length. */
function keyedSpeedIntegral(
  clip: Pick<TimelineClip, "speed" | "keyframes">,
  upTo: number,
  length: number
): number {
  const top = clamp(upTo, 0, length);
  if (top <= 0) return 0;
  const steps = 32;
  const h = top / steps;
  let sum = 0;
  for (let i = 0; i < steps; i += 1) sum += keyedSpeedAt(clip, (i + 0.5) * h, length);
  return sum * h;
}

/**
 * How much faster or slower the speed ramp is at a clip-local time,
 * compared with the clip's average ramp pace. The clip keeps its length.
 */
export function speedRampFactor(
  clip: Pick<TimelineClip, "speed" | "keyframes" | "inSec" | "outSec">,
  localSec: number,
  lengthSec?: number
): number {
  if (!hasSpeedRamp(clip)) return 1;
  const speed = Math.max(MIN_SPEED, finite(clip.speed, 1));
  const span = Math.max(0, clip.outSec - clip.inSec);
  const length = Math.max(MIN_TIMELINE_CLIP, lengthSec ?? span / speed);
  const average = keyedSpeedIntegral(clip, length, length) / length;
  if (average <= 0) return 1;
  return keyedSpeedAt(clip, localSec, length) / average;
}

/** The pace shape of the clip at a local time, before it is scaled to keep the clip length. */
function clipPaceAt(
  clip: Pick<TimelineClip, "speed" | "speedCurve" | "keyframes">,
  localSec: number,
  length: number
): number {
  const curve = clip.speedCurve;
  const p = length > 0 ? clamp(localSec / length, 0, 1) : 0;
  const curveValue = curve ? curveShape(curve, p) : 1;
  if (!hasSpeedRamp(clip)) return curveValue;
  return curveValue * keyedSpeedAt(clip, localSec, length);
}

/** Integral of the pace shape from 0 to upTo over a clip length. */
function clipPaceIntegral(
  clip: Pick<TimelineClip, "speed" | "speedCurve" | "keyframes">,
  upTo: number,
  length: number
): number {
  const top = clamp(upTo, 0, length);
  if (top <= 0) return 0;
  const steps = 48;
  const h = top / steps;
  let sum = 0;
  for (let i = 0; i < steps; i += 1) sum += clipPaceAt(clip, (i + 0.5) * h, length);
  return sum * h;
}

/**
 * Source seconds played after `localSec` output seconds of a clip, with its
 * speed, speed curve and speed ramp keyframes. Speed keyframes and curves
 * divide their total pace out, so the clip keeps its length.
 */
export function sourceOffsetAt(
  clip: Pick<TimelineClip, "inSec" | "outSec" | "speed" | "speedCurve"> & { keyframes?: TimelineKeyframe[] },
  localSec: number
): number {
  const speed = Math.max(MIN_SPEED, finite(clip.speed, 1));
  const span = Math.max(0, clip.outSec - clip.inSec);
  const length = Math.max(MIN_TIMELINE_CLIP, span / speed);
  const keyframes = clip.keyframes ?? [];
  const full = { ...clip, keyframes };
  const ramp = hasSpeedRamp(full);
  if (!ramp) {
    // A steady clip or a speed curve alone keeps the original curve mapping.
    const curve = clip.speedCurve;
    if (!curve) return Math.max(0, finite(localSec, 0)) * speed;
    const local = clamp(finite(localSec, 0), 0, length);
    const total = speedCurveTotal(curve);
    if (total <= 0) return local * speed;
    return span * (curveIntegral(curve, clamp(local / length, 0, 1)) / total);
  }
  const local = clamp(finite(localSec, 0), 0, length);
  const total = clipPaceIntegral(full, length, length);
  if (total <= 0) return local * speed;
  return span * (clipPaceIntegral(full, local, length) / total);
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
    sourceId: kind === "text" || kind === "shape" || kind === "nest" ? "" : cleanLine(options.sourceId, 60),
    name:
      cleanLine(options.name, 140) ||
      (kind === "text" ? cleanBlock(text, 40) || "Text" : kind === "shape" ? "Shape" : kind === "nest" ? "Nested sequence" : "Clip"),
    startSec,
    inSec,
    outSec,
    speed: 1,
    keepPitch: true,
    holdSec: 0,
    interpolation: "",
    volume: 1,
    transform: { ...DEFAULT_TRANSFORM },
    text,
    textStyle: { ...DEFAULT_TEXT_STYLE },
    effect: "",
    transition: "",
    transitionSec: DEFAULT_TRANSITION_SECONDS,
    ...DEFAULT_TRANSITION_SETTINGS,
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
    frame: { ...DEFAULT_FRAME, corners: { ...DEFAULT_FRAME.corners } },
    chroma: { ...DEFAULT_CHROMA },
    mask: "",
    maskX: 0,
    maskY: 0,
    maskScale: 1,
    maskRotation: 0,
    blur: 0,
    speedCurve: "",
    reverse: false,
    repeat: 1,
    groupId: "",
    nest: null,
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
  if (clip.repeat > 1 || clip.reverse || clip.kind === "nest") return timeline;
  const track = timeline.tracks.find((item) => item.id === clip.trackId);
  if (track?.locked) return timeline;
  const local = round2(atSec - clip.startSec);
  const length = timelineClipLength(clip);
  if (local < MIN_TIMELINE_CLIP || local > length - MIN_TIMELINE_CLIP) return timeline;
  const hold = clip.kind === "video" ? holdSeconds(clip.holdSec) : 0;
  // A split inside a held frame cannot pick a source frame, so it is not allowed.
  if (hold > 0 && local >= clipCycleLength(clip) * repeatCount(clip.repeat) - 1e-6) return timeline;
  const splitSource = round2(clip.inSec + sourceOffsetAt(clip, local));
  if (tooShort(clip.inSec, splitSource) || tooShort(splitSource, clip.outSec)) return timeline;
  // Keyframes count from the start of their clip, so the right half gets the later frames moved to its start.
  // Boundary frames at the cut keep the motion smooth on both sides.
  const leftKeys: TimelineKeyframe[] = [];
  const rightKeys: TimelineKeyframe[] = [];
  const properties = [...new Set(clip.keyframes.map((frame) => frame.property))];
  for (const property of properties) {
    const frames = keyframesFor(clip, property);
    const isColor = property === "textColor";
    const valueAtSplit = isColor ? 0 : keyframedValue(clip, property, keyframeBaseValue(clip, property), local);
    const colorAtSplit = isColor ? keyframedColor(clip, clip.textStyle.color, local) : "";
    const after = frames.filter((frame) => frame.atSec >= local - 1e-6);
    const before = frames.filter((frame) => frame.atSec < local - 1e-6);
    const reference = after[0] ?? frames[frames.length - 1];
    const boundary = (atSec: number): TimelineKeyframe => ({
      id: makeTimelineId("key"),
      property,
      atSec,
      value: valueAtSplit,
      ease: reference.ease,
      ...(reference.bezier ? { bezier: { ...reference.bezier } } : {}),
      ...(isColor ? { color: colorAtSplit } : {}),
    });
    leftKeys.push(...before);
    if (after.length > 0) leftKeys.push(boundary(local));
    const startsAtCut = after.length > 0 && Math.abs(after[0].atSec - local) <= 1e-6;
    if (!startsAtCut) rightKeys.push(boundary(0));
    rightKeys.push(
      ...after.map((frame) => ({
        ...frame,
        id: makeTimelineId("key"),
        atSec: Math.max(0, round2(frame.atSec - local)),
        ...(frame.bezier ? { bezier: { ...frame.bezier } } : {}),
      }))
    );
  }
  const right: TimelineClip = {
    ...clip,
    id: makeTimelineId("tlclip"),
    startSec: round2(clip.startSec + local),
    inSec: splitSource,
    holdSec: hold,
    transform: { ...clip.transform },
    textStyle: { ...clip.textStyle, animation: "" },
    crop: { ...clip.crop },
    chroma: { ...clip.chroma },
    // The transition and the sound fade-in belong to the start of the clip, which stays with the left half.
    transition: "",
    fadeInSec: 0,
    keyframes: rightKeys,
  };
  return {
    ...timeline,
    clips: timeline.clips.flatMap((item) =>
      item.id === id ? [{ ...item, outSec: splitSource, holdSec: 0, fadeOutSec: 0, keyframes: leftKeys }, right] : [item]
    ),
  };
}

/**
 * Ripple trim: trims a clip and shifts the clips after it on the same track so
 * they stay joined to its end. A head trim keeps the clip start in place, so
 * the clip gets shorter and the clips after it move left.
 */
export function rippleTrimTimelineClip(
  timeline: Timeline,
  id: string,
  patch: { inSec?: number; outSec?: number; startSec?: number },
  sourceDuration?: number
): Timeline {
  const clip = timeline.clips.find((item) => item.id === id);
  if (!clip) return timeline;
  const track = timeline.tracks.find((item) => item.id === clip.trackId);
  if (!track || track.locked) return timeline;
  const oldEnd = timelineClipEnd(clip);
  let next = trimTimelineClip(timeline, id, patch, sourceDuration);
  if (next === timeline) return timeline;
  // A head trim with ripple keeps the clip in place: the head change shortens the clip.
  if (patch.startSec !== undefined && patch.inSec !== undefined) {
    next = {
      ...next,
      clips: next.clips.map((item) => (item.id === id ? { ...item, startSec: clip.startSec } : item)),
    };
  }
  const trimmed = next.clips.find((item) => item.id === id);
  if (!trimmed) return timeline;
  const newEnd = timelineClipEnd(trimmed);
  const delta = round2(newEnd - oldEnd);
  if (Math.abs(delta) < 0.0001) return next;
  const clips = next.clips.map((item) => {
    if (item.id === id || item.trackId !== clip.trackId) return item;
    if (item.startSec < oldEnd - 0.06) return item;
    return { ...item, startSec: Math.max(newEnd, round2(item.startSec + delta)) };
  });
  return { ...next, clips };
}

/**
 * Roll edit: moves the edit point between two touching clips on one track.
 * The left clip keeps its start and the right clip keeps its end, so the move
 * only changes how the two clips share the time between them.
 */
export function rollTimelineEdit(
  timeline: Timeline,
  leftId: string,
  rightId: string,
  boundarySec: number,
  limits?: { leftDuration?: number; rightDuration?: number }
): Timeline {
  const left = timeline.clips.find((item) => item.id === leftId);
  const right = timeline.clips.find((item) => item.id === rightId);
  if (!left || !right || left.id === right.id || left.trackId !== right.trackId) return timeline;
  const track = timeline.tracks.find((item) => item.id === left.trackId);
  if (!track || track.locked) return timeline;
  if (left.repeat > 1 || right.repeat > 1 || left.reverse || right.reverse) return timeline;
  if (left.kind === "nest" || right.kind === "nest") return timeline;
  if (left.kind === "video" && left.holdSec > 0) return timeline;
  if (right.kind === "video" && right.holdSec > 0) return timeline;
  const leftEnd = timelineClipEnd(left);
  const oldBoundary = right.startSec;
  if (Math.abs(leftEnd - oldBoundary) > 0.06) return timeline;
  const rightEnd = timelineClipEnd(right);
  const leftLimit = Math.max(left.outSec, finite(limits?.leftDuration, left.outSec + 10));
  const leftMaxLen = timelineClipLength({ ...left, outSec: leftLimit, holdSec: 0, repeat: 1 });
  const rightRate = Math.max(MIN_SPEED, right.speed);
  // Output seconds the right clip can gain at its head before its in point reaches zero.
  const rightGrowth = right.inSec / rightRate;
  const minAt = Math.max(left.startSec + MIN_TIMELINE_CLIP, oldBoundary - rightGrowth);
  const maxAt = Math.min(rightEnd - MIN_TIMELINE_CLIP, left.startSec + leftMaxLen);
  if (maxAt < minAt) return timeline;
  const at = round2(clamp(finite(boundarySec, oldBoundary), minAt, maxAt));
  if (Math.abs(at - oldBoundary) < 0.0001) return timeline;
  const leftTargetLen = at - left.startSec;
  let newLeftOut = round2(left.inSec + sourceOffsetAt(left, leftTargetLen));
  newLeftOut = clamp(newLeftOut, Math.min(leftLimit, round2(left.inSec + MIN_TIMELINE_CLIP)), leftLimit);
  if (tooShort(left.inSec, newLeftOut)) return timeline;
  const actualLeftLen = timelineClipLength({ ...left, outSec: newLeftOut, holdSec: 0, repeat: 1 });
  const actualAt = round2(left.startSec + actualLeftLen);
  const shift = round2(actualAt - oldBoundary);
  let newRightIn: number;
  if (shift >= 0) newRightIn = round2(right.inSec + sourceOffsetAt(right, shift));
  else newRightIn = round2(Math.max(0, right.inSec + shift * rightRate));
  if (tooShort(newRightIn, right.outSec)) return timeline;
  return {
    ...timeline,
    clips: timeline.clips.map((item) => {
      if (item.id === leftId) return { ...item, outSec: newLeftOut };
      if (item.id === rightId) return { ...item, startSec: actualAt, inSec: newRightIn };
      return item;
    }),
  };
}

/**
 * Slip edit: moves the source footage inside a clip while the clip stays in
 * place with the same length.
 */
export function slipTimelineClip(timeline: Timeline, id: string, deltaSourceSec: number, sourceDuration?: number): Timeline {
  const clip = timeline.clips.find((item) => item.id === id);
  if (!clip) return timeline;
  const track = timeline.tracks.find((item) => item.id === clip.trackId);
  if (!track || track.locked) return timeline;
  if (clip.kind === "text" || clip.kind === "shape" || clip.kind === "nest") return timeline;
  const span = round2(clip.outSec - clip.inSec);
  if (span <= 0) return timeline;
  const reach = Number.isFinite(sourceDuration) && (sourceDuration ?? 0) > 0 ? (sourceDuration as number) : clip.outSec + span;
  const maxIn = Math.max(0, round2(reach - span));
  const nextIn = round2(clamp(clip.inSec + finite(deltaSourceSec, 0), 0, maxIn));
  if (nextIn === clip.inSec) return timeline;
  return patchClip(timeline, id, (item) => ({ ...item, inSec: nextIn, outSec: round2(nextIn + span) }));
}

/**
 * Slide edit: moves a clip along its track while the clips that touch it grow
 * or shrink to keep the joins closed.
 */
export function slideTimelineClip(
  timeline: Timeline,
  id: string,
  newStartSec: number,
  limits?: { prevDuration?: number }
): Timeline {
  const clip = timeline.clips.find((item) => item.id === id);
  if (!clip) return timeline;
  const track = timeline.tracks.find((item) => item.id === clip.trackId);
  if (!track || track.locked) return timeline;
  if (clip.repeat > 1 || clip.reverse || clip.kind === "nest") return timeline;
  if (clip.kind === "video" && clip.holdSec > 0) return timeline;
  const oldStart = clip.startSec;
  const oldEnd = timelineClipEnd(clip);
  const prev =
    timeline.clips.find(
      (item) => item.id !== id && item.trackId === clip.trackId && Math.abs(timelineClipEnd(item) - oldStart) <= 0.06
    ) ?? null;
  const next =
    timeline.clips.find(
      (item) => item.id !== id && item.trackId === clip.trackId && Math.abs(item.startSec - oldEnd) <= 0.06
    ) ?? null;
  let minTarget = 0;
  let maxTarget = Number.POSITIVE_INFINITY;
  if (prev) {
    const simplePrev = prev.kind === "text" || prev.kind === "shape" || prev.kind === "nest" || prev.reverse || prev.repeat > 1;
    if (simplePrev) {
      minTarget = Math.max(minTarget, oldStart);
      maxTarget = Math.min(maxTarget, oldStart);
    } else {
      const prevLen = timelineClipLength(prev);
      const prevLimit = Math.max(prev.outSec, finite(limits?.prevDuration, prev.outSec + 10));
      const prevMaxLen = timelineClipLength({ ...prev, outSec: prevLimit, holdSec: 0, repeat: 1 });
      // The previous clip can shrink to the shortest clip and grow to the end of its source.
      minTarget = Math.max(minTarget, oldStart + MIN_TIMELINE_CLIP - prevLen);
      maxTarget = Math.min(maxTarget, oldStart + (prevMaxLen - prevLen));
    }
  }
  if (next) {
    const nextLen = timelineClipLength(next);
    const simpleNext = next.kind === "text" || next.kind === "shape" || next.kind === "nest" || next.reverse || next.repeat > 1;
    // The next clip can shrink to the shortest clip.
    maxTarget = Math.min(maxTarget, oldStart + nextLen - MIN_TIMELINE_CLIP);
    if (simpleNext) {
      minTarget = Math.max(minTarget, oldStart);
    } else {
      // The next clip can grow its head until its in point reaches zero.
      minTarget = Math.max(minTarget, oldStart - next.inSec / Math.max(MIN_SPEED, next.speed));
    }
  }
  if (maxTarget < minTarget) return timeline;
  const target = round2(clamp(finite(newStartSec, oldStart), minTarget, maxTarget));
  const delta = round2(target - oldStart);
  if (Math.abs(delta) < 0.0001) return timeline;
  let prevOut = prev ? prev.outSec : 0;
  if (prev && prev.kind !== "text" && prev.kind !== "shape" && prev.kind !== "nest") {
    const prevLen = timelineClipLength(prev);
    const prevLimit = Math.max(prev.outSec, finite(limits?.prevDuration, prev.outSec + 10));
    const wantLen = Math.max(MIN_TIMELINE_CLIP, prevLen + delta);
    prevOut = round2(clamp(prev.inSec + sourceOffsetAt(prev, wantLen), prev.inSec + MIN_TIMELINE_CLIP, prevLimit));
    if (tooShort(prev.inSec, prevOut)) return timeline;
  }
  let nextIn = next ? next.inSec : 0;
  if (next && next.kind !== "text" && next.kind !== "shape" && next.kind !== "nest") {
    if (delta >= 0) nextIn = round2(next.inSec + sourceOffsetAt(next, delta));
    else nextIn = round2(Math.max(0, next.inSec + delta * Math.max(MIN_SPEED, next.speed)));
    if (tooShort(nextIn, next.outSec)) return timeline;
  }
  return {
    ...timeline,
    clips: timeline.clips.map((item) => {
      if (item.id === id) return { ...item, startSec: target };
      if (prev && item.id === prev.id) return { ...item, outSec: prevOut };
      if (next && item.id === next.id) return { ...item, startSec: round2(next.startSec + delta), inSec: nextIn };
      return item;
    }),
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

/** Changes frame, fit, alignment and picture look settings of a video or image clip. */
export function setTimelineClipFrame(timeline: Timeline, id: string, patch: Partial<TimelineFrame>): Timeline {
  return patchClip(timeline, id, (item) => {
    if (item.kind !== "video" && item.kind !== "image") return item;
    const merged: Record<string, unknown> = { ...item.frame, ...patch };
    if (patch.corners) merged.corners = { ...item.frame.corners, ...patch.corners };
    const next = cleanFrame(merged);
    return framesEqual(item.frame, next) ? item : { ...item, frame: next };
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

export type TransitionKind =
  | "cut"
  | "fade-in"
  | "fade-out"
  | "crossfade"
  | "dip"
  | "dip-white"
  | "slide"
  | "slide-left"
  | "slide-right"
  | "slide-up"
  | "slide-down"
  | "push"
  | "zoom-in"
  | "zoom-out"
  | "spin"
  | "rotate"
  | "glitch"
  | "flash"
  | "blur"
  | "pixelate"
  | "light-leak"
  | "rgb-split"
  | "warp"
  | "distortion"
  | "mosaic"
  | "shatter"
  | "whip-pan"
  | "film-burn";

/** The first three transition kinds, kept for old projects and old labels. */
const LEGACY_TRANSITIONS: { id: "" | TransitionKind; label: string }[] = [
  { id: "", label: "None" },
  { id: "crossfade", label: "Crossfade" },
  { id: "dip", label: "Dip to black" },
  { id: "slide", label: "Slide between clips" },
];

/** Old short list of clip transitions. New code uses TRANSITION_GROUPS. */
export const CLIP_TRANSITIONS: { id: "" | TransitionKind; label: string }[] = LEGACY_TRANSITIONS;

export type TransitionCategoryId = "basic" | "movement" | "creative";

/** Every clip-to-clip transition, sorted into the three transition categories. */
export const TRANSITION_GROUPS: {
  id: TransitionCategoryId;
  label: string;
  items: { id: TransitionKind; label: string }[];
}[] = [
  {
    id: "basic",
    label: "Basic",
    items: [
      { id: "cut", label: "Cut" },
      { id: "fade-in", label: "Fade in" },
      { id: "fade-out", label: "Fade out" },
      { id: "crossfade", label: "Cross dissolve" },
      { id: "dip", label: "Dip to black" },
      { id: "dip-white", label: "Dip to white" },
    ],
  },
  {
    id: "movement",
    label: "Movement",
    items: [
      { id: "slide-left", label: "Slide left" },
      { id: "slide-right", label: "Slide right" },
      { id: "slide-up", label: "Slide up" },
      { id: "slide-down", label: "Slide down" },
      { id: "push", label: "Push" },
      { id: "zoom-in", label: "Zoom in" },
      { id: "zoom-out", label: "Zoom out" },
      { id: "spin", label: "Spin" },
      { id: "rotate", label: "Rotate" },
      { id: "slide", label: "Slide between clips" },
    ],
  },
  {
    id: "creative",
    label: "Creative",
    items: [
      { id: "glitch", label: "Glitch" },
      { id: "flash", label: "Flash" },
      { id: "blur", label: "Blur" },
      { id: "pixelate", label: "Pixelate" },
      { id: "light-leak", label: "Light leak" },
      { id: "rgb-split", label: "RGB split" },
      { id: "warp", label: "Warp" },
      { id: "distortion", label: "Distortion" },
      { id: "mosaic", label: "Mosaic" },
      { id: "shatter", label: "Shatter" },
      { id: "whip-pan", label: "Whip pan" },
      { id: "film-burn", label: "Film burn" },
    ],
  },
];

export const TRANSITION_DIRECTIONS: { id: string; label: string }[] = [
  { id: "", label: "Automatic" },
  { id: "left", label: "Left" },
  { id: "right", label: "Right" },
  { id: "up", label: "Up" },
  { id: "down", label: "Down" },
];

export const TRANSITION_EASES: { id: TransitionEase; label: string }[] = [
  { id: "linear", label: "Linear" },
  { id: "easeIn", label: "Ease in" },
  { id: "easeOut", label: "Ease out" },
  { id: "easeInOut", label: "Ease in and out" },
];

export const DEFAULT_TRANSITION_DIRECTION = "";
export const DEFAULT_TRANSITION_INTENSITY = 1;
export const DEFAULT_TRANSITION_START = 0;
export const DEFAULT_TRANSITION_END = 1;
export const DEFAULT_TRANSITION_SPEED = 1;
export const DEFAULT_TRANSITION_EASE: TransitionEase = "easeInOut";
export const MIN_TRANSITION_SPEED = 0.25;
export const MAX_TRANSITION_SPEED = 4;
export const DEFAULT_TRANSITION_SETTINGS = {
  transitionDirection: DEFAULT_TRANSITION_DIRECTION,
  transitionIntensity: DEFAULT_TRANSITION_INTENSITY,
  transitionStart: DEFAULT_TRANSITION_START,
  transitionEnd: DEFAULT_TRANSITION_END,
  transitionSpeed: DEFAULT_TRANSITION_SPEED,
  transitionEase: DEFAULT_TRANSITION_EASE,
};

const TRANSITION_IDS = new Set<string>(TRANSITION_GROUPS.flatMap((group) => group.items.map((entry) => entry.id)));

export function isTransitionKind(value: unknown): value is TransitionKind {
  return typeof value === "string" && TRANSITION_IDS.has(value);
}

export function isTransitionDirection(value: unknown): value is string {
  return value === "" || value === "left" || value === "right" || value === "up" || value === "down";
}

export function isTransitionEase(value: unknown): value is TransitionEase {
  return value === "linear" || value === "easeIn" || value === "easeOut" || value === "easeInOut";
}

/** The label of a transition kind, or an empty string for an unknown kind. */
export function transitionLabel(id: string): string {
  for (const group of TRANSITION_GROUPS) {
    const found = group.items.find((entry) => entry.id === id);
    if (found) return found.label;
  }
  return "";
}

/** The category a transition kind sits in, or null for an unknown kind. */
export function transitionCategory(id: string): TransitionCategoryId | null {
  for (const group of TRANSITION_GROUPS) {
    if (group.items.some((entry) => entry.id === id)) return group.id;
  }
  return null;
}

/** True for the three transition kinds that existed before the full library. */
export function isLegacyTransition(kind: string): boolean {
  return kind === "crossfade" || kind === "dip" || kind === "slide";
}

export type TransitionSettingsPatch = {
  type?: string;
  sec?: number;
  direction?: string;
  intensity?: number;
  start?: number;
  end?: number;
  speed?: number;
  ease?: string;
};

/** Sets a clip-to-clip transition and its settings at the start of a video or image clip. */
export function setTimelineClipTransition(
  timeline: Timeline,
  id: string,
  patch: TransitionSettingsPatch
): Timeline {
  return patchClip(timeline, id, (item) => {
    if (item.kind !== "video" && item.kind !== "image") return item;
    const next = { ...item };
    if (patch.type !== undefined) next.transition = isTransitionKind(patch.type) ? patch.type : "";
    if (patch.sec !== undefined) {
      next.transitionSec =
        Math.round(clamp(finite(patch.sec, item.transitionSec), MIN_TRANSITION_SECONDS, MAX_TRANSITION_SECONDS) * 100) / 100;
    }
    if (patch.direction !== undefined && isTransitionDirection(patch.direction)) next.transitionDirection = patch.direction;
    if (patch.intensity !== undefined) next.transitionIntensity = round2(clamp(finite(patch.intensity, item.transitionIntensity), 0, 1));
    if (patch.start !== undefined) next.transitionStart = round2(clamp(finite(patch.start, item.transitionStart), 0, 1));
    if (patch.end !== undefined) next.transitionEnd = round2(clamp(finite(patch.end, item.transitionEnd), 0, 1));
    if (next.transitionEnd < next.transitionStart) {
      if (patch.end !== undefined && patch.start === undefined) next.transitionStart = next.transitionEnd;
      else next.transitionEnd = next.transitionStart;
    }
    if (patch.speed !== undefined) {
      next.transitionSpeed = round2(clamp(finite(patch.speed, item.transitionSpeed), MIN_TRANSITION_SPEED, MAX_TRANSITION_SPEED));
    }
    if (patch.ease !== undefined && isTransitionEase(patch.ease)) next.transitionEase = patch.ease;
    return next;
  });
}

/** Removes the transition at the start of a video or image clip. */
export function removeTimelineClipTransition(timeline: Timeline, id: string): Timeline {
  const clip = timeline.clips.find((item) => item.id === id);
  if (!clip || !clip.transition) return timeline;
  return patchClip(timeline, id, (item) => ({ ...item, transition: "" }));
}

/**
 * Copies the transition and its settings to every other cut (a clip that
 * touches the clip before it on its track) on all unlocked tracks.
 */
export function applyTransitionToAllCuts(timeline: Timeline, sourceId: string): Timeline {
  const source = timeline.clips.find((clip) => clip.id === sourceId);
  if (!source || !isVisualClipKind(source.kind) || !isTransitionKind(source.transition)) return timeline;
  const open = unlockedTrackIds(timeline);
  let changed = false;
  const clips = timeline.clips.map((clip) => {
    if (clip.id === source.id || !isVisualClipKind(clip.kind) || !open.has(clip.trackId)) return clip;
    if (!previousAdjacentClip(timeline, clip)) return clip;
    if (
      clip.transition === source.transition &&
      clip.transitionSec === source.transitionSec &&
      clip.transitionDirection === source.transitionDirection &&
      clip.transitionIntensity === source.transitionIntensity &&
      clip.transitionStart === source.transitionStart &&
      clip.transitionEnd === source.transitionEnd &&
      clip.transitionSpeed === source.transitionSpeed &&
      clip.transitionEase === source.transitionEase
    ) {
      return clip;
    }
    changed = true;
    return {
      ...clip,
      transition: source.transition,
      transitionSec: source.transitionSec,
      transitionDirection: source.transitionDirection,
      transitionIntensity: source.transitionIntensity,
      transitionStart: source.transitionStart,
      transitionEnd: source.transitionEnd,
      transitionSpeed: source.transitionSpeed,
      transitionEase: source.transitionEase,
    };
  });
  return changed ? { ...timeline, clips } : timeline;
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
    if (patch.fx !== undefined) next.fx = isClipFxId(patch.fx) ? patch.fx : "";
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
/* Clip actions: reverse, loop, length, link, group, nest              */
/* ------------------------------------------------------------------ */

/** Turns backward playback on or off for a video, audio or image clip. */
export function setTimelineClipReverse(timeline: Timeline, id: string, reverse: boolean): Timeline {
  return patchClip(timeline, id, (item) => {
    if (item.kind !== "video" && item.kind !== "audio" && item.kind !== "image") return item;
    const next = Boolean(reverse);
    return next === item.reverse ? item : { ...item, reverse: next };
  });
}

/** Sets how many times a media clip plays in a row. 1 turns looping off. */
export function setTimelineClipRepeat(timeline: Timeline, id: string, repeat: number): Timeline {
  return patchClip(timeline, id, (item) => {
    if (item.kind === "text" || item.kind === "shape") return item;
    const next = repeatCount(repeat);
    return next === item.repeat ? item : { ...item, repeat: next };
  });
}

/** Sets how long a video clip holds its last picture frame after it plays. */
export function setTimelineClipHold(timeline: Timeline, id: string, seconds: number): Timeline {
  return patchClip(timeline, id, (item) => {
    if (item.kind !== "video") return item;
    const next = holdSeconds(seconds);
    return next === item.holdSec ? item : { ...item, holdSec: next };
  });
}

/** Changes pitch keeping, the end hold frame or slow-motion frame interpolation of a clip. */
export function setTimelineClipPlayback(
  timeline: Timeline,
  id: string,
  patch: { keepPitch?: boolean; holdSec?: number; interpolation?: string }
): Timeline {
  return patchClip(timeline, id, (item) => {
    if (item.kind === "text" || item.kind === "shape" || item.kind === "nest") return item;
    const next = { ...item };
    if (patch.keepPitch !== undefined) next.keepPitch = Boolean(patch.keepPitch);
    if (patch.holdSec !== undefined && item.kind === "video") next.holdSec = holdSeconds(patch.holdSec);
    if (patch.interpolation !== undefined && item.kind === "video") {
      next.interpolation = isInterpolation(patch.interpolation) ? patch.interpolation : "";
    }
    return next;
  });
}

/**
 * Sets the output length of a clip in seconds. Text and shape clips take any
 * length. A media clip stays inside its source, so a longer request stops at
 * the end of the source. Speed and loops keep their values.
 */
export function setTimelineClipDuration(
  timeline: Timeline,
  id: string,
  seconds: number,
  sourceDuration?: number
): Timeline {
  const clip = timeline.clips.find((item) => item.id === id);
  if (!clip || clip.kind === "nest") return timeline;
  const track = timeline.tracks.find((item) => item.id === clip.trackId);
  if (track?.locked) return timeline;
  const target = finite(seconds, 0);
  if (!(target > 0)) return timeline;
  const speed = Math.max(MIN_SPEED, finite(clip.speed, 1));
  const loops = repeatCount(clip.repeat);
  const hold = clip.kind === "video" ? holdSeconds(clip.holdSec) : 0;
  // Seconds of playable span needed after the hold frame.
  const wanted = Math.max(MIN_TIMELINE_CLIP, target - hold);
  const openEnded = clip.kind === "text" || clip.kind === "shape";
  const limit = openEnded
    ? Math.max(clip.outSec, 3600)
    : Number.isFinite(sourceDuration) && (sourceDuration ?? 0) > 0
      ? (sourceDuration as number)
      : Math.max(clip.outSec, clip.inSec + (wanted * speed) / loops);
  const maxSpan = Math.max(MIN_TIMELINE_CLIP, limit - clip.inSec);
  const span = clamp((wanted * speed) / loops, MIN_TIMELINE_CLIP, maxSpan);
  const outSec = round2(clip.inSec + span);
  if (Math.abs(outSec - clip.outSec) < 0.005) return timeline;
  return patchClip(timeline, id, (item) => ({ ...item, outSec }));
}

function setClipGroup(timeline: Timeline, ids: readonly string[], prefix: string): Timeline {
  const wanted = new Set(ids);
  const open = unlockedTrackIds(timeline);
  const chosen = timeline.clips.filter((clip) => wanted.has(clip.id) && open.has(clip.trackId));
  if (chosen.length < 2) return timeline;
  const groupId = chosen.find((clip) => clip.groupId.startsWith(prefix))?.groupId || makeTimelineId(prefix.replace(/-$/, ""));
  let changed = false;
  const clips = timeline.clips.map((clip) => {
    if (!open.has(clip.trackId) || !wanted.has(clip.id) || clip.groupId === groupId) return clip;
    changed = true;
    return { ...clip, groupId };
  });
  return changed ? { ...timeline, clips } : timeline;
}

/** Links clips together so they move as one, such as a picture and its detached sound. */
export function linkTimelineClips(timeline: Timeline, ids: readonly string[]): Timeline {
  return setClipGroup(timeline, ids, LINK_GROUP_PREFIX);
}

/** Groups clips so they move as one. */
export function groupTimelineClips(timeline: Timeline, ids: readonly string[]): Timeline {
  return setClipGroup(timeline, ids, CLIP_GROUP_PREFIX);
}

function clearClipGroup(timeline: Timeline, ids: readonly string[], prefix: string): Timeline {
  const wanted = new Set(ids);
  // Clearing any clip of a link or group clears the whole group, so no half-linked clips are left behind.
  const groups = new Set<string>();
  for (const clip of timeline.clips) {
    if (wanted.has(clip.id) && clip.groupId.startsWith(prefix)) groups.add(clip.groupId);
  }
  if (groups.size === 0) return timeline;
  let changed = false;
  const clips = timeline.clips.map((clip) => {
    if (!groups.has(clip.groupId)) return clip;
    changed = true;
    return { ...clip, groupId: "" };
  });
  return changed ? { ...timeline, clips } : timeline;
}

/** Removes the link between clips. They can move on their own again. */
export function unlinkTimelineClips(timeline: Timeline, ids: readonly string[]): Timeline {
  return clearClipGroup(timeline, ids, LINK_GROUP_PREFIX);
}

/** Breaks a group. Its clips can move on their own again. */
export function ungroupTimelineClips(timeline: Timeline, ids: readonly string[]): Timeline {
  return clearClipGroup(timeline, ids, CLIP_GROUP_PREFIX);
}

/** True when two or more clips share one link or group. Pass a prefix to check only links or only groups. */
export function areClipsGrouped(
  clips: readonly Pick<TimelineClip, "groupId">[],
  prefix?: string
): boolean {
  if (clips.length < 2) return false;
  const first = clips[0].groupId;
  if (!first) return false;
  if (prefix && !first.startsWith(prefix)) return false;
  return clips.every((clip) => clip.groupId === first);
}

/** Every clip in the same link or group as this clip, including the clip itself. */
export function clipsInGroup(timeline: Timeline, clip: Pick<TimelineClip, "id" | "groupId">): TimelineClip[] {
  if (!clip.groupId) return timeline.clips.filter((item) => item.id === clip.id);
  return timeline.clips.filter((item) => item.groupId === clip.groupId);
}

/** Reverses the order of selected clips on one track. They keep the same start slots. */
export function reverseTimelineClipOrder(timeline: Timeline, ids: readonly string[]): Timeline {
  const wanted = new Set(ids);
  const chosen = timeline.clips.filter((clip) => wanted.has(clip.id));
  if (chosen.length < 2) return timeline;
  const trackIds = new Set(chosen.map((clip) => clip.trackId));
  if (trackIds.size !== 1) return timeline;
  const track = timeline.tracks.find((entry) => entry.id === chosen[0].trackId);
  if (!track || track.locked) return timeline;
  const sorted = [...chosen].sort((a, b) => a.startSec - b.startSec || a.id.localeCompare(b.id));
  const slots = sorted.map((clip) => clip.startSec);
  const order = [...sorted].reverse();
  const starts = new Map(order.map((clip, index) => [clip.id, slots[index]]));
  let changed = false;
  const clips = timeline.clips.map((clip) => {
    const start = starts.get(clip.id);
    if (start === undefined || start === clip.startSec) return clip;
    changed = true;
    return { ...clip, startSec: start };
  });
  return changed ? { ...timeline, clips } : timeline;
}

function blankNestClip(trackId: string): TimelineClip {
  return {
    id: makeTimelineId("tlclip"),
    trackId,
    kind: "nest",
    sourceId: "",
    name: "Nested sequence",
    startSec: 0,
    inSec: 0,
    outSec: DEFAULT_IMAGE_SECONDS,
    speed: 1,
    keepPitch: true,
    holdSec: 0,
    interpolation: "",
    volume: 1,
    transform: { ...DEFAULT_TRANSFORM },
    text: "",
    textStyle: { ...DEFAULT_TEXT_STYLE },
    effect: "",
    transition: "",
    transitionSec: DEFAULT_TRANSITION_SECONDS,
    ...DEFAULT_TRANSITION_SETTINGS,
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
    frame: { ...DEFAULT_FRAME, corners: { ...DEFAULT_FRAME.corners } },
    chroma: { ...DEFAULT_CHROMA },
    mask: "",
    maskX: 0,
    maskY: 0,
    maskScale: 1,
    maskRotation: 0,
    blur: 0,
    speedCurve: "",
    reverse: false,
    repeat: 1,
    groupId: "",
    nest: null,
  };
}

/**
 * Puts two or more clips on unlocked tracks into a nested sequence. The chosen
 * clips leave the main timeline and one nest clip takes their place at the
 * same start time. The nested sequence plays and exports like any other clip.
 */
export function nestTimelineClips(timeline: Timeline, ids: readonly string[], name?: string): Timeline {
  const wanted = new Set(ids);
  const open = unlockedTrackIds(timeline);
  const chosen = timeline.clips.filter((clip) => wanted.has(clip.id) && open.has(clip.trackId) && clip.kind !== "nest");
  if (chosen.length < 2) return timeline;
  const allowed = allowedTrackKinds("nest");
  const host =
    timeline.tracks.find(
      (track) => !track.locked && allowed.includes(track.kind) && chosen.some((clip) => clip.trackId === track.id)
    ) ?? timeline.tracks.find((track) => !track.locked && allowed.includes(track.kind));
  if (!host) return timeline;
  const startSec = round2(Math.min(...chosen.map((clip) => clip.startSec)));
  const endSec = Math.max(...chosen.map((clip) => timelineClipEnd(clip)));
  const lengthSec = Math.max(MIN_TIMELINE_CLIP, round2(endSec - startSec));
  const keptTrackIds = new Set(chosen.map((clip) => clip.trackId));
  const nestedTracks = timeline.tracks.filter((track) => keptTrackIds.has(track.id)).map((track) => ({ ...track }));
  const nestedClips = chosen
    .map((clip) => ({
      ...clip,
      startSec: Math.max(0, round2(clip.startSec - startSec)),
      groupId: "",
      keyframes: clip.keyframes.map((frame) => ({ ...frame })),
    }))
    .sort((a, b) => a.startSec - b.startSec);
  const nested: Timeline = { version: TIMELINE_VERSION, tracks: nestedTracks, clips: nestedClips, markers: [] };
  const nestClip: TimelineClip = {
    ...blankNestClip(host.id),
    name: cleanLine(name, 140) || `Nested sequence ${nestedClips.length}`,
    startSec,
    inSec: 0,
    outSec: lengthSec,
    nest: nested,
  };
  const drop = new Set(chosen.map((clip) => clip.id));
  return { ...timeline, clips: [...timeline.clips.filter((clip) => !drop.has(clip.id)), nestClip] };
}

/* ------------------------------------------------------------------ */
/* Keyframes                                                           */
/* ------------------------------------------------------------------ */

/** A keyframe copied from a clip, ready to paste on any clip. */
export type KeyframeCopy = {
  property: TimelineProperty;
  value: number;
  ease: KeyframeEase;
  bezier?: BezierCurve;
  color?: string;
};

function normalizeKeyframeEase(ease: KeyframeEase, bezier: unknown, fallback?: BezierCurve): TimelineKeyframe["bezier"] {
  if (ease !== "bezier") return undefined;
  return sanitizeBezier(bezier) ?? sanitizeBezier(fallback) ?? ([...DEFAULT_BEZIER] as BezierCurve);
}

/** Adds a keyframe. When one already sits at the same time for the property, it is replaced. */
export function addKeyframe(
  timeline: Timeline,
  clipId: string,
  frame: {
    property: TimelineProperty;
    atSec: number;
    value: number;
    ease?: KeyframeEase;
    bezier?: BezierCurve;
    color?: string;
  }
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
  const bezier = normalizeKeyframeEase(ease, frame.bezier, existing?.bezier);
  const color = frame.property === "textColor" ? (isColor(frame.color) ? frame.color : existing?.color ?? "#ffffff") : undefined;
  const nextFrame: TimelineKeyframe = {
    id: existing?.id ?? makeTimelineId("key"),
    property: frame.property,
    atSec,
    value,
    ease,
    ...(bezier ? { bezier } : {}),
    ...(color ? { color } : {}),
  };
  const keyframes = existing
    ? clip.keyframes.map((item) => (item.id === existing.id ? nextFrame : item))
    : [...clip.keyframes, nextFrame];
  keyframes.sort((a, b) => a.atSec - b.atSec);
  return patchClip(timeline, clipId, (item) => ({ ...item, keyframes }));
}

/**
 * Changes one keyframe: its time, value, ease, curve or colour. Moving a keyframe
 * onto another keyframe of the same property replaces the other one.
 */
export function updateKeyframe(
  timeline: Timeline,
  clipId: string,
  keyframeId: string,
  patch: { atSec?: number; value?: number; ease?: KeyframeEase; bezier?: BezierCurve; color?: string }
): Timeline {
  const clip = timeline.clips.find((item) => item.id === clipId);
  const frame = clip?.keyframes.find((item) => item.id === keyframeId);
  if (!clip || !frame) return timeline;
  const atSec = patch.atSec === undefined ? frame.atSec : round2(clamp(finite(patch.atSec, frame.atSec), 0, timelineClipLength(clip)));
  const value = patch.value === undefined ? frame.value : clampPropertyValue(frame.property, patch.value);
  const ease = patch.ease !== undefined && isKeyframeEase(patch.ease) ? patch.ease : frame.ease;
  const bezier = normalizeKeyframeEase(ease, patch.bezier, frame.bezier);
  const color = frame.property === "textColor" ? (patch.color !== undefined && isColor(patch.color) ? patch.color : frame.color ?? "#ffffff") : undefined;
  const nextFrame: TimelineKeyframe = {
    id: frame.id,
    property: frame.property,
    atSec,
    value,
    ease,
    ...(bezier ? { bezier } : {}),
    ...(color ? { color } : {}),
  };
  const keyframes = clip.keyframes
    .filter((item) => item.id === frame.id || !(item.property === frame.property && item.atSec === atSec))
    .map((item) => (item.id === frame.id ? nextFrame : item));
  keyframes.sort((a, b) => a.atSec - b.atSec);
  return patchClip(timeline, clipId, (item) => ({ ...item, keyframes }));
}

/** Moves a keyframe to a new time inside its clip. */
export function moveKeyframe(timeline: Timeline, clipId: string, keyframeId: string, atSec: number): Timeline {
  return updateKeyframe(timeline, clipId, keyframeId, { atSec });
}

/** Copies a keyframe on the same clip. Without a new time, the copy lands 0.25 seconds later. */
export function duplicateKeyframe(timeline: Timeline, clipId: string, keyframeId: string, atSec?: number): Timeline {
  const clip = timeline.clips.find((item) => item.id === clipId);
  const frame = clip?.keyframes.find((item) => item.id === keyframeId);
  if (!clip || !frame) return timeline;
  const length = timelineClipLength(clip);
  let nextAt = round2(clamp(finite(atSec === undefined ? frame.atSec + 0.25 : atSec, frame.atSec), 0, length));
  if (nextAt === frame.atSec) nextAt = round2(clamp(frame.atSec - 0.25, 0, length));
  if (nextAt === frame.atSec) return timeline;
  const copy: TimelineKeyframe = {
    ...frame,
    id: makeTimelineId("key"),
    atSec: nextAt,
    ...(frame.bezier ? { bezier: [...frame.bezier] as BezierCurve } : {}),
  };
  const keyframes = [
    ...clip.keyframes.filter((item) => !(item.property === frame.property && item.atSec === nextAt)),
    copy,
  ];
  keyframes.sort((a, b) => a.atSec - b.atSec);
  return patchClip(timeline, clipId, (item) => ({ ...item, keyframes }));
}

/** Adds a copied keyframe to a clip at a time inside the clip. */
export function pasteKeyframe(timeline: Timeline, clipId: string, copied: KeyframeCopy | null | undefined, atSec: number): Timeline {
  if (!copied || !isProperty(copied.property)) return timeline;
  return addKeyframe(timeline, clipId, {
    property: copied.property,
    atSec,
    value: copied.value,
    ease: copied.ease,
    bezier: copied.bezier,
    color: copied.color,
  });
}

/** Changes how the move from the previous keyframe to this one is eased. */
export function setKeyframeEase(timeline: Timeline, clipId: string, keyframeId: string, ease: string, bezier?: BezierCurve): Timeline {
  if (!isKeyframeEase(ease)) return timeline;
  const clip = timeline.clips.find((item) => item.id === clipId);
  if (!clip || !clip.keyframes.some((frame) => frame.id === keyframeId)) return timeline;
  return updateKeyframe(timeline, clipId, keyframeId, { ease, ...(bezier ? { bezier } : {}) });
}

/** Shapes a 0 to 1 progress value for the named ease. */
export function easeMix(ease: KeyframeEase, progress: number, bezier?: BezierCurve): number {
  const p = clamp(finite(progress, 0), 0, 1);
  if (ease === "easeIn") return p * p;
  if (ease === "easeOut") return 1 - (1 - p) * (1 - p);
  if (ease === "easeInOut") return p * p * (3 - 2 * p);
  if (ease === "bezier") return bezierMix(bezier ?? DEFAULT_BEZIER, p);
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
export function keyframedValue(clip: Pick<TimelineClip, "keyframes">, property: TimelineProperty, base: number, localSec: number): number {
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
      return clampPropertyValue(property, a.value + (b.value - a.value) * easeMix(b.ease, mix, b.bezier));
    }
  }
  return clampPropertyValue(property, last.value);
}

function parseHexColor(color: string): [number, number, number] {
  let hex = color.replace("#", "");
  if (hex.length === 3) hex = hex.split("").map((ch) => ch + ch).join("");
  const number = parseInt(hex.slice(0, 6), 16);
  if (!Number.isFinite(number)) return [255, 255, 255];
  return [(number >> 16) & 255, (number >> 8) & 255, number & 255];
}

function toHexColor(rgb: [number, number, number]): string {
  return `#${rgb.map((value) => Math.round(clamp(value, 0, 255)).toString(16).padStart(2, "0")).join("")}`;
}

/** The colour of a text clip at a clip-local time. Without colour keyframes it is the base colour. */
export function keyframedColor(clip: Pick<TimelineClip, "keyframes">, base: string, localSec: number): string {
  const frames = keyframesFor(clip, "textColor");
  const safeBase = isColor(base) ? base : "#ffffff";
  if (frames.length === 0) return safeBase;
  const colorAt = (frame: TimelineKeyframe) => parseHexColor(frame.color && isColor(frame.color) ? frame.color : safeBase);
  if (localSec <= frames[0].atSec) return toHexColor(colorAt(frames[0]));
  const last = frames[frames.length - 1];
  if (localSec >= last.atSec) return toHexColor(colorAt(last));
  for (let i = 0; i < frames.length - 1; i += 1) {
    const a = frames[i];
    const b = frames[i + 1];
    if (localSec >= a.atSec && localSec <= b.atSec) {
      const span = b.atSec - a.atSec;
      const mix = span > 0 ? easeMix(b.ease, (localSec - a.atSec) / span, b.bezier) : 1;
      const ca = colorAt(a);
      const cb = colorAt(b);
      return toHexColor([ca[0] + (cb[0] - ca[0]) * mix, ca[1] + (cb[1] - ca[1]) * mix, ca[2] + (cb[2] - ca[2]) * mix]);
    }
  }
  return toHexColor(colorAt(last));
}

/** The value a clip property has without keyframes. */
export function keyframeBaseValue(clip: TimelineClip, property: TimelineProperty): number {
  if (property === "x") return clip.transform.x;
  if (property === "y") return clip.transform.y;
  if (property === "scale") return clip.transform.scale;
  if (property === "rotation") return clip.transform.rotation;
  if (property === "opacity") return clip.transform.opacity;
  if (property === "volume") return clip.volume;
  if (property === "speed") return clip.speed;
  if (property === "width") return clip.frame?.width ?? 1;
  if (property === "height") return clip.frame?.height ?? 1;
  if (property === "brightness") return clip.grade.brightness;
  if (property === "contrast") return clip.grade.contrast;
  if (property === "saturation") return clip.grade.saturation;
  if (property === "blur") return clip.blur;
  if (property === "fxAmount") return clip.fxAmount;
  if (property === "cropLeft") return clip.crop.left;
  if (property === "cropRight") return clip.crop.right;
  if (property === "cropTop") return clip.crop.top;
  if (property === "cropBottom") return clip.crop.bottom;
  if (property === "maskX") return clip.maskX;
  if (property === "maskY") return clip.maskY;
  if (property === "maskScale") return clip.maskScale;
  if (property === "maskRotation") return clip.maskRotation;
  if (property === "textSize") return clip.textStyle.size;
  if (property === "textColor") return 0;
  return clip.volume;
}

/** The keyframe just before or just after a clip-local time. Uses the chosen property, then any property. */
export function neighborKeyframe(
  clip: Pick<TimelineClip, "keyframes">,
  property: TimelineProperty,
  localSec: number,
  direction: -1 | 1
): TimelineKeyframe | null {
  let frames = keyframesFor(clip, property);
  if (frames.length === 0) frames = [...clip.keyframes].sort((a, b) => a.atSec - b.atSec);
  if (direction < 0) {
    let found: TimelineKeyframe | null = null;
    for (const frame of frames) if (frame.atSec < localSec - 0.015) found = frame;
    return found;
  }
  for (const frame of frames) if (frame.atSec > localSec + 0.015) return frame;
  return null;
}

export type MotionPathPoint = { atSec: number; x: number; y: number };

/** Points along a clip's motion path: its picture position over time, sampled at each position keyframe. */
export function motionPathPoints(clip: TimelineClip): MotionPathPoint[] {
  const frames = clip.keyframes.filter((frame) => frame.property === "x" || frame.property === "y");
  if (frames.length === 0) return [];
  const length = timelineClipLength(clip);
  const times = new Set<number>([0, length]);
  for (const frame of frames) times.add(clamp(frame.atSec, 0, length));
  return [...times]
    .sort((a, b) => a - b)
    .map((atSec) => ({
      atSec: round2(atSec),
      x: keyframedValue(clip, "x", clip.transform.x, atSec),
      y: keyframedValue(clip, "y", clip.transform.y, atSec),
    }));
}

export type KeyframePresetId =
  | "fade-in"
  | "fade-out"
  | "slide-in"
  | "slide-out"
  | "zoom-in"
  | "zoom-out"
  | "spin-in"
  | "blur-in"
  | "color-pop"
  | "pulse"
  | "sound-out";

export const KEYFRAME_PRESETS: { id: KeyframePresetId; label: string; soundOnly?: boolean }[] = [
  { id: "fade-in", label: "Fade in" },
  { id: "fade-out", label: "Fade out" },
  { id: "slide-in", label: "Slide in from the right" },
  { id: "slide-out", label: "Slide out to the left" },
  { id: "zoom-in", label: "Slow zoom in" },
  { id: "zoom-out", label: "Slow zoom out" },
  { id: "spin-in", label: "Spin in" },
  { id: "blur-in", label: "Blur in" },
  { id: "color-pop", label: "Colour pop" },
  { id: "pulse", label: "Pulse" },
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
  } else if (presetId === "slide-out") {
    property = "x";
    const start = Math.max(0, length - 0.7);
    frames = [
      { atSec: start, value: 0, ease: "easeIn" },
      { atSec: length, value: -0.6, ease: "easeIn" },
    ];
  } else if (presetId === "zoom-out") {
    property = "scale";
    frames = [
      { atSec: 0, value: 1.18, ease: "easeInOut" },
      { atSec: length, value: 1, ease: "easeInOut" },
    ];
  } else if (presetId === "spin-in") {
    property = "rotation";
    const end = Math.min(length, 0.8);
    frames = [
      { atSec: 0, value: -90, ease: "easeOut" },
      { atSec: end, value: 0, ease: "easeOut" },
    ];
  } else if (presetId === "blur-in") {
    if (clip.kind !== "video" && clip.kind !== "image") return timeline;
    property = "blur";
    const end = Math.min(length, 0.7);
    frames = [
      { atSec: 0, value: 1, ease: "easeOut" },
      { atSec: end, value: 0, ease: "easeOut" },
    ];
  } else if (presetId === "color-pop") {
    if (clip.kind !== "video" && clip.kind !== "image") return timeline;
    property = "saturation";
    const end = Math.min(length, 0.8);
    frames = [
      { atSec: 0, value: 40, ease: "easeOut" },
      { atSec: end, value: 100, ease: "easeOut" },
    ];
  } else if (presetId === "pulse") {
    property = "scale";
    const peak = round2(length / 2);
    frames = [
      { atSec: 0, value: 1, ease: "easeInOut" },
      { atSec: peak, value: 1.12, ease: "easeInOut" },
      { atSec: length, value: 1, ease: "easeInOut" },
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

/** Replaces the speed keyframes of a media clip with a ramp preset. The clip keeps its length. */
export function applySpeedRampPreset(timeline: Timeline, clipId: string, rampId: string): Timeline {
  const clip = timeline.clips.find((item) => item.id === clipId);
  if (!clip) return timeline;
  if (clip.kind === "text" || clip.kind === "shape" || clip.kind === "nest") return timeline;
  const track = timeline.tracks.find((item) => item.id === clip.trackId);
  if (track?.locked) return timeline;
  const ramp = SPEED_RAMPS.find((entry) => entry.id === rampId);
  if (!ramp) return timeline;
  const length = clipCycleLength(clip);
  let next = patchClip(timeline, clipId, (item) => ({
    ...item,
    keyframes: item.keyframes.filter((frame) => frame.property !== "speed"),
  }));
  for (const point of ramp.points) {
    next = addKeyframe(next, clipId, {
      property: "speed",
      atSec: round2(point.at * length),
      value: point.value,
      ease: "easeInOut",
    });
  }
  return next;
}

/** Removes all speed keyframes from a clip, turning its speed ramp off. */
export function clearSpeedRamp(timeline: Timeline, clipId: string): Timeline {
  const clip = timeline.clips.find((item) => item.id === clipId);
  if (!clip || !hasSpeedRamp(clip)) return timeline;
  return patchClip(timeline, clipId, (item) => ({
    ...item,
    keyframes: item.keyframes.filter((frame) => frame.property !== "speed"),
  }));
}

/**
 * How much of the previous frame stays in the mix for slow-motion frame
 * interpolation. Zero when interpolation is off or the clip is not slow.
 */
export function frameBlendAlpha(interpolation: string, rate: number): number {
  if (interpolation !== "blend" && interpolation !== "flow") return 0;
  const r = Math.abs(finite(rate, 1));
  if (r >= 0.999) return 0;
  const slow = clamp(1 - r, 0, 1);
  return Math.round((interpolation === "flow" ? 0.65 : 0.45) * slow * 100) / 100;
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

/**
 * Removes time ranges from the whole timeline and leaves the gaps in place.
 * Clips that cross a range are split so the kept parts stay where they are.
 * Clips on locked tracks stay as they are.
 */
export function liftTimelineRanges(timeline: Timeline, ranges: readonly TimeRange[]): Timeline {
  const cuts = normalizeRanges(ranges);
  if (cuts.length === 0) return timeline;
  const open = unlockedTrackIds(timeline);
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
      clips.push(clip);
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
        startSec: Math.max(0, round2(piece.a)),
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
  /** Picture effects that a transition adds to this frame. Absent when the transition adds none. */
  transitionFx?: TransitionFx;
  /** Grade after colour keyframes. */
  grade: TimelineGrade;
  /** Blur intensity after keyframes, 0 to 1. */
  blur: number;
  /** Picture effect strength after keyframes, 0 to 1. */
  fxAmount: number;
  /** Crop edges after keyframes. */
  crop: TimelineCrop;
  maskX: number;
  maskY: number;
  maskScale: number;
  maskRotation: number;
  /** Text size after keyframes, as a percent of the frame height. */
  textSize: number;
  /** Text colour after keyframes. */
  textColor: string;
  /** Picture width after keyframes, as a fraction of the fitted width. */
  frameWidth: number;
  /** Picture height after keyframes, as a fraction of the fitted height. */
  frameHeight: number;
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

/** The clip that starts where this clip ends on the same track, or null. */
export function nextAdjacentClip(timeline: Timeline, clip: TimelineClip): TimelineClip | null {
  if (!isVisualClipKind(clip.kind)) return null;
  const end = timelineClipEnd(clip);
  let best: TimelineClip | null = null;
  let bestGap = 0.06;
  for (const other of timeline.clips) {
    if (other.id === clip.id || other.trackId !== clip.trackId || !isVisualClipKind(other.kind)) continue;
    const gap = Math.abs(other.startSec - end);
    if (gap <= bestGap) {
      bestGap = gap;
      best = other;
    }
  }
  return best;
}

export type TransitionBlend = { opacity: number; volume: number; xOffset: number };

export type TransitionSettings = {
  direction: string;
  intensity: number;
  start: number;
  end: number;
  speed: number;
  ease: TransitionEase;
};

/** Picture effects a transition can add to a frame: 0 is off and 1 is full strength. */
export type TransitionFx = {
  blur: number;
  pixelate: number;
  rgbSplit: number;
  flash: number;
  glitch: number;
  warp: number;
  light: number;
  burn: number;
  whiteout: number;
  shatter: number;
};

export type TransitionFrame = {
  opacity: number;
  volume: number;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  fx: TransitionFx;
};

/** Reads the transition settings saved on a clip. */
export function transitionSettingsOf(
  clip: Pick<
    TimelineClip,
    "transitionDirection" | "transitionIntensity" | "transitionStart" | "transitionEnd" | "transitionSpeed" | "transitionEase"
  >
): TransitionSettings {
  return resolveTransitionSettings({
    direction: clip.transitionDirection,
    intensity: clip.transitionIntensity,
    start: clip.transitionStart,
    end: clip.transitionEnd,
    speed: clip.transitionSpeed,
    ease: clip.transitionEase,
  });
}

function resolveTransitionSettings(settings?: Partial<TransitionSettings>): TransitionSettings {
  const s = settings ?? {};
  const start = clamp(finite(s.start, 0), 0, 1);
  return {
    direction: isTransitionDirection(s.direction ?? "") ? (s.direction ?? "") : "",
    intensity: clamp(finite(s.intensity, 1), 0, 1),
    start,
    end: Math.max(start, clamp(finite(s.end, 1), 0, 1)),
    speed: clamp(finite(s.speed, 1), MIN_TRANSITION_SPEED, MAX_TRANSITION_SPEED),
    ease: isTransitionEase(s.ease) ? (s.ease as TransitionEase) : DEFAULT_TRANSITION_EASE,
  };
}

/** True when any transition setting differs from its default. */
export function hasCustomTransitionSettings(settings?: Partial<TransitionSettings>): boolean {
  if (!settings) return false;
  const s = resolveTransitionSettings(settings);
  return s.direction !== "" || s.intensity !== 1 || s.start !== 0 || s.end !== 1 || s.speed !== 1 || s.ease !== "easeInOut";
}

/** Eased progress through a transition after speed, start position and end position. */
export function transitionEasedProgress(progress: number, settings?: Partial<TransitionSettings>): number {
  const s = resolveTransitionSettings(settings);
  const p = clamp(finite(progress, 0), 0, 1);
  const paced = Math.pow(p, 1 / s.speed);
  const eased = easeMix(s.ease, paced);
  return clamp(s.start + (s.end - s.start) * eased, 0, 1);
}

function pseudoRandom(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

function emptyFx(): TransitionFx {
  return { blur: 0, pixelate: 0, rgbSplit: 0, flash: 0, glitch: 0, warp: 0, light: 0, burn: 0, whiteout: 0, shatter: 0 };
}

function neutralFrame(): TransitionFrame {
  return { opacity: 1, volume: 1, x: 0, y: 0, scale: 1, rotation: 0, fx: emptyFx() };
}

function hasFx(fx: TransitionFx): boolean {
  return (
    fx.blur > 0.0001 ||
    fx.pixelate > 0.0001 ||
    fx.rgbSplit > 0.0001 ||
    fx.flash > 0.0001 ||
    fx.glitch > 0.0001 ||
    fx.warp > 0.0001 ||
    fx.light > 0.0001 ||
    fx.burn > 0.0001 ||
    fx.whiteout > 0.0001 ||
    fx.shatter > 0.0001
  );
}

function transitionSide(kind: string, settings: TransitionSettings): string {
  if (settings.direction) return settings.direction;
  if (kind === "slide-right") return "right";
  if (kind === "slide-up") return "up";
  if (kind === "slide-down") return "down";
  return "left";
}

/** Side offset: the picture starts this far from its place and moves to zero. */
function sideOffset(side: string, amount: number): { x: number; y: number } {
  if (side === "right") return { x: -amount, y: 0 };
  if (side === "up") return { x: 0, y: amount };
  if (side === "down") return { x: 0, y: -amount };
  return { x: amount, y: 0 };
}

/**
 * What the incoming clip shows at `progress` (0 to 1) through its transition,
 * with every transition setting applied. The legacy kinds keep their labels and
 * simple blends so old projects look the same.
 */
export function transitionFrameIn(kind: string, progress: number, settings?: Partial<TransitionSettings>): TransitionFrame {
  const s = resolveTransitionSettings(settings);
  const e = transitionEasedProgress(progress, s);
  const i = s.intensity;
  const frame = neutralFrame();
  const fx = frame.fx;
  const side = transitionSide(kind, s);
  switch (kind) {
    case "cut":
      return frame;
    case "fade-in":
      frame.opacity = e;
      frame.volume = e;
      return frame;
    case "fade-out": {
      const appear = e >= 0.9999 ? 1 : smoothStep(clamp((e - 0.85) / 0.15, 0, 1));
      frame.opacity = appear;
      frame.volume = appear;
      return frame;
    }
    case "crossfade":
      frame.opacity = e;
      frame.volume = e;
      return frame;
    case "dip":
    case "dip-white": {
      const dark = e < 0.5 ? 0 : smoothStep((e - 0.5) * 2);
      frame.opacity = dark;
      frame.volume = dark;
      if (kind === "dip-white") fx.whiteout = (1 - Math.abs(2 * e - 1)) * i;
      return frame;
    }
    case "slide":
    case "slide-left":
    case "slide-right":
    case "slide-up":
    case "slide-down":
    case "push": {
      const off = sideOffset(side, (1 - e) * i);
      frame.x = off.x;
      frame.y = off.y;
      return frame;
    }
    case "zoom-in":
      frame.scale = 1 - 0.7 * (1 - e) * i;
      frame.opacity = smoothStep(clamp(e * 1.6, 0, 1));
      frame.volume = frame.opacity;
      return frame;
    case "zoom-out":
      frame.scale = 1 + 0.8 * (1 - e) * i;
      frame.opacity = smoothStep(clamp(e * 1.6, 0, 1));
      frame.volume = frame.opacity;
      return frame;
    case "spin":
      frame.rotation = -(1 - e) * 360 * i;
      frame.scale = 1 - 0.5 * (1 - e) * i;
      frame.opacity = smoothStep(clamp(e * 1.5, 0, 1));
      frame.volume = frame.opacity;
      return frame;
    case "rotate":
      frame.rotation = (1 - e) * 90 * i;
      frame.scale = 1 + 0.2 * (1 - e) * i;
      frame.opacity = smoothStep(clamp(e * 1.5, 0, 1));
      frame.volume = frame.opacity;
      return frame;
    case "glitch": {
      const wild = 1 - e;
      frame.opacity = e < 0.15 ? clamp(e / 0.15, 0, 1) : 1;
      frame.volume = e;
      frame.x = (pseudoRandom(Math.floor(e * 24) + 7) - 0.5) * 0.1 * wild * i;
      fx.glitch = wild * i;
      return frame;
    }
    case "flash":
      frame.opacity = smoothStep(clamp(e * 2, 0, 1));
      frame.volume = e;
      fx.flash = (1 - e) * i;
      return frame;
    case "blur":
      frame.opacity = e;
      frame.volume = e;
      fx.blur = (1 - e) * i;
      return frame;
    case "pixelate":
    case "mosaic":
      frame.opacity = e;
      frame.volume = e;
      fx.pixelate = (1 - e) * i;
      return frame;
    case "light-leak":
      frame.opacity = e;
      frame.volume = e;
      fx.light = (1 - e) * i;
      return frame;
    case "rgb-split":
      frame.opacity = e;
      frame.volume = e;
      fx.rgbSplit = (1 - e) * i;
      return frame;
    case "warp":
      frame.opacity = e;
      frame.volume = e;
      frame.x = Math.sin(e * Math.PI * 4) * 0.04 * (1 - e) * i;
      fx.warp = (1 - e) * i;
      return frame;
    case "distortion":
      frame.opacity = e;
      frame.volume = e;
      frame.y = Math.cos(e * Math.PI * 5) * 0.04 * (1 - e) * i;
      fx.warp = (1 - e) * i;
      return frame;
    case "shatter":
      frame.opacity = e;
      frame.volume = e;
      fx.shatter = (1 - e) * i;
      return frame;
    case "whip-pan": {
      const off = sideOffset(side, Math.pow(1 - e, 3) * i);
      frame.x = off.x;
      frame.y = off.y;
      frame.opacity = smoothStep(clamp(e * 3, 0, 1));
      frame.volume = frame.opacity;
      fx.blur = (1 - e) * i * 0.8;
      return frame;
    }
    case "film-burn":
      frame.opacity = smoothStep(clamp(e * 1.5, 0, 1));
      frame.volume = e;
      fx.burn = (1 - e) * i;
      return frame;
    default:
      return frame;
  }
}

/** What the outgoing clip keeps at `progress` (0 to 1) through the next clip's transition. */
export function transitionFrameOut(kind: string, progress: number, settings?: Partial<TransitionSettings>): TransitionFrame {
  const s = resolveTransitionSettings(settings);
  const e = transitionEasedProgress(progress, s);
  const i = s.intensity;
  const frame = neutralFrame();
  const fx = frame.fx;
  const side = transitionSide(kind, s);
  switch (kind) {
    case "cut":
    case "fade-in":
      frame.opacity = 0;
      frame.volume = 0;
      return frame;
    case "fade-out":
      frame.opacity = 1 - smoothStep(e);
      frame.volume = 1 - smoothStep(e);
      return frame;
    case "crossfade":
      frame.volume = 1 - e;
      return frame;
    case "dip":
    case "dip-white": {
      const dark = e < 0.5 ? 1 - smoothStep(e * 2) : 0;
      frame.opacity = dark;
      frame.volume = dark;
      if (kind === "dip-white") fx.whiteout = (1 - Math.abs(2 * e - 1)) * i;
      return frame;
    }
    case "slide":
    case "slide-left":
    case "slide-right":
    case "slide-up":
    case "slide-down":
      return frame;
    case "push": {
      const off = sideOffset(side, -e * i);
      frame.x = off.x;
      frame.y = off.y;
      return frame;
    }
    case "zoom-in":
      frame.scale = 1 + 0.5 * e * i;
      frame.opacity = 1 - e;
      frame.volume = 1 - e;
      return frame;
    case "zoom-out":
      frame.scale = 1 - 0.3 * e * i;
      frame.opacity = 1 - e;
      frame.volume = 1 - e;
      return frame;
    case "spin":
      frame.rotation = e * 180 * i;
      frame.scale = 1 - 0.2 * e * i;
      frame.opacity = 1 - e;
      frame.volume = 1 - e;
      return frame;
    case "rotate":
      frame.rotation = e * 90 * i;
      frame.scale = 1 + 0.1 * e * i;
      frame.opacity = 1 - e;
      frame.volume = 1 - e;
      return frame;
    case "glitch":
      frame.volume = 1 - e;
      frame.x = (pseudoRandom(Math.floor(e * 24) + 3) - 0.5) * 0.1 * e * i;
      fx.glitch = e * i;
      return frame;
    case "flash":
      frame.volume = clamp(1 - e * 2, 0, 1);
      return frame;
    case "blur":
      frame.volume = 1 - e;
      fx.blur = e * i;
      return frame;
    case "pixelate":
    case "mosaic":
      frame.volume = 1 - e;
      fx.pixelate = e * i;
      return frame;
    case "light-leak":
      frame.volume = 1 - e;
      return frame;
    case "rgb-split":
      frame.volume = 1 - e;
      fx.rgbSplit = e * i;
      return frame;
    case "warp":
    case "distortion":
      frame.volume = 1 - e;
      fx.warp = e * i;
      return frame;
    case "shatter":
      frame.volume = 1 - e;
      fx.shatter = e * i;
      return frame;
    case "whip-pan": {
      const off = sideOffset(side, -e * i);
      frame.x = off.x;
      frame.y = off.y;
      frame.volume = 1 - e;
      fx.blur = e * i * 0.8;
      return frame;
    }
    case "film-burn":
      frame.volume = 1 - e;
      fx.burn = e * i;
      return frame;
    default:
      return frame;
  }
}

/**
 * What the incoming clip shows at `progress` (0 to 1) through its transition.
 * The legacy kinds keep the old fade, dip and slide numbers. Other kinds read
 * the full transition frame.
 */
export function transitionBlendAt(kind: TransitionKind, progress: number, settings?: Partial<TransitionSettings>): TransitionBlend {
  if (isLegacyTransition(kind) && (!settings || !hasCustomTransitionSettings(settings))) {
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
  const frame = transitionFrameIn(kind, progress, settings);
  return { opacity: frame.opacity, volume: frame.volume, xOffset: frame.x };
}

/**
 * What the outgoing clip keeps at `progress` (0 to 1) through the next clip's
 * transition. The legacy kinds keep the old fade, dip and slide numbers.
 */
export function transitionOutAt(kind: TransitionKind, progress: number, settings?: Partial<TransitionSettings>): TransitionBlend {
  if (isLegacyTransition(kind) && (!settings || !hasCustomTransitionSettings(settings))) {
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
  const frame = transitionFrameOut(kind, progress, settings);
  return { opacity: frame.opacity, volume: frame.volume, xOffset: frame.x };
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

  type EnterSpan = { duration: number; kind: TransitionKind; settings: TransitionSettings };
  type TailSpan = { startSec: number; until: number; duration: number; kind: TransitionKind; settings: TransitionSettings };
  const enters = new Map<string, EnterSpan>();
  const tails = new Map<string, TailSpan>();
  for (const clip of timeline.clips) {
    if (!isVisualClipKind(clip.kind) || !isTransitionKind(clip.transition)) continue;
    const length = timelineClipLength(clip);
    const duration = Math.min(length, Math.max(MIN_TIMELINE_CLIP, finite(clip.transitionSec, DEFAULT_TRANSITION_SECONDS)));
    const previous = previousAdjacentClip(timeline, clip);
    const settings = transitionSettingsOf(clip);
    enters.set(clip.id, { duration, kind: clip.transition, settings });
    if (previous) {
      const until = round2(clip.startSec + duration);
      const existing = tails.get(previous.id);
      if (!existing || until > existing.until) {
        tails.set(previous.id, { startSec: clip.startSec, until, duration, kind: clip.transition, settings });
      }
    }
  }

  /* A voice clip that is playing lowers the music and other ducked clips. */
  const soloActive = timeline.tracks.some((track) => track.solo);
  const isActive = (track: TimelineTrack): boolean => !soloActive || track.solo;
  const voiceActive = timeline.clips.some((clip) => {
    if (!isVoiceClip(clip)) return false;
    const track = timeline.tracks.find((item) => item.id === clip.trackId);
    if (!track || track.muted || !isActive(track)) return false;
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
    let yShift = 0;
    let scaleMul = 1;
    let rotationAdd = 0;
    let transitionFx: TransitionFx | undefined;
    if (inBody) {
      const enter = enters.get(clip.id);
      if (enter && local < enter.duration) {
        const p = enter.duration > 0 ? local / enter.duration : 1;
        if (isLegacyTransition(enter.kind) && !hasCustomTransitionSettings(enter.settings)) {
          const blend = transitionBlendAt(enter.kind, p);
          visualFactor *= blend.opacity;
          audioFactor *= blend.volume;
          xShift += blend.xOffset;
        } else {
          const frame = transitionFrameIn(enter.kind, p, enter.settings);
          visualFactor *= frame.opacity;
          audioFactor *= frame.volume;
          xShift += frame.x;
          yShift += frame.y;
          scaleMul *= frame.scale;
          rotationAdd += frame.rotation;
          if (hasFx(frame.fx)) transitionFx = frame.fx;
        }
      }
    } else if (tail) {
      const p = tail.duration > 0 ? (t - tail.startSec) / tail.duration : 1;
      if (isLegacyTransition(tail.kind) && !hasCustomTransitionSettings(tail.settings)) {
        const blend = transitionOutAt(tail.kind, p);
        visualFactor *= blend.opacity;
        audioFactor *= blend.volume;
      } else {
        const frame = transitionFrameOut(tail.kind, p, tail.settings);
        visualFactor *= frame.opacity;
        audioFactor *= frame.volume;
        xShift += frame.x;
        yShift += frame.y;
        scaleMul *= frame.scale;
        rotationAdd += frame.rotation;
        if (hasFx(frame.fx)) transitionFx = frame.fx;
      }
      // The outgoing clip plays on past its out point, or holds its last frame, under the transition.
      local = length + Math.max(0, t - end);
    }
    const clampedLocal = Math.min(local, length);
    const cycle = clipCycleLength(clip);
    const loops = repeatCount(clip.repeat);
    const playedLength = cycle * loops;
    const hold = clip.kind === "video" ? holdSeconds(clip.holdSec) : 0;
    const inHold = hold > 0 && inBody && local >= playedLength - 1e-6;
    const cycleLocal = loops > 1 ? local % cycle : Math.min(local, cycle);
    const progress = inHold ? 1 : cycle > 0 ? clamp(cycleLocal / cycle, 0, 1) : 0;
    const sourceTime =
      clip.kind === "text" || clip.kind === "nest" ? clampedLocal : clipSourceTimeAt(clip, local);
    const rate =
      clip.kind === "text" || inHold
        ? 0
        : clip.speed * speedCurveFactor(clip.speedCurve, progress) * speedRampFactor(clip, cycleLocal, cycle);
    const effect = effectAt(clip.effect, local, length);
    const x = keyframedValue(clip, "x", clip.transform.x, local) + effect.xOffset + xShift;
    const y = keyframedValue(clip, "y", clip.transform.y, local) + yShift;
    const scale = keyframedValue(clip, "scale", clip.transform.scale, local) * effect.scale * scaleMul;
    const rotation = keyframedValue(clip, "rotation", clip.transform.rotation, local) + rotationAdd;
    const opacity = clamp(
      keyframedValue(clip, "opacity", clip.transform.opacity, local) * effect.opacity * visualFactor,
      0,
      1
    );
    const fade = audioFadeAt(clip.fadeInSec, clip.fadeOutSec, local, length);
    const duck = voiceActive && clip.audio.duck && !isVoiceClip(clip) ? 1 - DUCK_REDUCTION : 1;
    const gain = keyframedValue(clip, "volume", clip.volume, local) * effect.volume * fade * audioFactor * duck;
    if (clip.kind === "nest") {
      // A nest clip shows and plays the clips inside its own sequence, inside the nest clip's frame.
      const nested = clip.nest;
      if (!nested) continue;
      const inner = layersAt(nested, Math.max(0, cycleLocal));
      if (!track.hidden && isActive(track)) {
        for (const layer of inner.visuals) {
          visuals.push({
            ...layer,
            track,
            x: x + layer.x * scale,
            y: y + layer.y * scale,
            scale: layer.scale * scale,
            rotation: rotation + layer.rotation,
            opacity: clamp(layer.opacity * opacity * track.opacity, 0, 1),
          });
        }
      }
      if (!track.muted && isActive(track)) {
        for (const layer of inner.audio) {
          const volume = layer.volume * gain * track.volume;
          if (volume > 0.0001) audio.push({ ...layer, track, volume });
        }
      }
      continue;
    }
    const resolvedGrade: TimelineGrade = {
      ...clip.grade,
      brightness: keyframedValue(clip, "brightness", clip.grade.brightness, local),
      contrast: keyframedValue(clip, "contrast", clip.grade.contrast, local),
      saturation: keyframedValue(clip, "saturation", clip.grade.saturation, local),
    };
    const resolvedCrop: TimelineCrop = {
      left: keyframedValue(clip, "cropLeft", clip.crop.left, local),
      right: keyframedValue(clip, "cropRight", clip.crop.right, local),
      top: keyframedValue(clip, "cropTop", clip.crop.top, local),
      bottom: keyframedValue(clip, "cropBottom", clip.crop.bottom, local),
    };
    if (clip.kind !== "audio" && !track.hidden && isActive(track)) {
      visuals.push({
        clip,
        track,
        layer: 0,
        sourceTime,
        progress,
        rate,
        x,
        y,
        scale,
        rotation,
        opacity: clamp(opacity * track.opacity, 0, 1),
        ...(transitionFx ? { transitionFx } : {}),
        grade: resolvedGrade,
        blur: keyframedValue(clip, "blur", clip.blur, local),
        fxAmount: keyframedValue(clip, "fxAmount", clip.fxAmount, local),
        crop: resolvedCrop,
        maskX: keyframedValue(clip, "maskX", clip.maskX, local),
        maskY: keyframedValue(clip, "maskY", clip.maskY, local),
        maskScale: keyframedValue(clip, "maskScale", clip.maskScale, local),
        maskRotation: keyframedValue(clip, "maskRotation", clip.maskRotation, local),
        textSize: keyframedValue(clip, "textSize", clip.textStyle.size, local),
        textColor: keyframedColor(clip, clip.textStyle.color, local),
        frameWidth: keyframedValue(clip, "width", clip.frame?.width ?? 1, local),
        frameHeight: keyframedValue(clip, "height", clip.frame?.height ?? 1, local),
      });
    }
    // A reversed clip plays backward without sound, and a held frame is silent during the hold.
    // Track volume scales the sound; a muted track or a non-solo track beside a solo track is silent.
    if ((clip.kind === "audio" || clip.kind === "video") && !track.muted && isActive(track) && !clip.reverse && !inHold) {
      const volume = gain * track.volume;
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
