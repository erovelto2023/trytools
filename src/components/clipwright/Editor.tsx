"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  ArrowLeftToLine,
  ArrowRight,
  Camera,
  Captions,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ChevronsLeftRight,
  Copy,
  Crop,
  Download,
  Eye,
  EyeOff,
  Film,
  Flag,
  FlipHorizontal2,
  Grid3x3,
  Group,
  Hand,
  Image as ImageIcon,
  Lock,
  LockOpen,
  Magnet,
  Maximize,
  Mic,
  MousePointer2,
  Move,
  MoveHorizontal,
  Music,
  Pause,
  PanelRightClose,
  Pencil,
  Play,
  Plus,
  Scaling,
  Scan,
  Scissors,
  Shield,
  SkipBack,
  Slice,
  Square,
  SquareDashed,
  StickyNote,
  Trash2,
  Type,
  Unlink,
  Upload,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  ASPECTS,
  MAX_CLIPS,
  VOICE_MEDIA_ID,
  addLocalClip,
  formatMediaBytes,
  formatTimecode,
  makeId,
  mediaKindFromType,
  storageWarning,
  type AspectId,
  type ClipItem,
  type Project,
} from "@/lib/clipwright";
import {
  CHROMA_COLORS,
  CLIP_EFFECTS,
  CROP_ASPECTS,
  CLIP_FX,
  CLIP_FX_GROUPS,
  CLIP_LOOKS,
  CLIP_MASKS,
  CLIP_SHAPES,
  DEFAULT_BEZIER,
  DEFAULT_IMAGE_SECONDS,
  DEFAULT_TEXT_SECONDS,
  INTERPOLATIONS,
  KEYFRAME_EASES,
  KEYFRAME_PRESETS,
  MAX_AUDIO_FADE_SECONDS,
  MAX_BORDER_WIDTH,
  MAX_CHROMA_TOLERANCE,
  MAX_CORNER_RADIUS,
  MAX_CROP_EDGE,
  MAX_FRAME_SIZE,
  MAX_HOLD_SECONDS,
  MAX_MARKERS,
  MAX_PERSPECTIVE,
  MAX_SHADOW_BLUR,
  MAX_SPEED,
  MIN_FRAME_SIZE,
  MIN_SPEED,
  MAX_REPEAT,
  MAX_TEXT_OUTLINE,
  MAX_TIMELINE_CLIPS,
  MAX_TRACK_NOTE,
  MAX_TRACKS,
  MAX_TRANSITION_SECONDS,
  MIN_CHROMA_TOLERANCE,
  MIN_TIMELINE_CLIP,
  MIN_TRANSITION_SECONDS,
  SPEED_CURVES,
  SPEED_PRESETS,
  SPEED_RAMPS,
  TEXT_ANIMATIONS,
  TEXT_FONTS,
  TIMELINE_TEMPLATES,
  TRACK_COLOR_CHOICES,
  TRANSITION_DIRECTIONS,
  TRANSITION_EASES,
  TRANSITION_GROUPS,
  TRACK_KINDS,
  TRACK_KIND_LABELS,
  addKeyframe,
  addMarker,
  addMarkers,
  addTimelineClip,
  addTimelineTemplate,
  addTrack,
  allowedTrackKinds,
  applyKeyframePreset,
  applySpeedRampPreset,
  applyTransitionToAllCuts,
  areClipsGrouped,
  clipsInGroup,
  clearSpeedRamp,
  clearTrackClips,
  clipSourceTimeAt,
  clipsOnTrack,
  closeTimelineGaps,
  cutTimelineRanges,
  detachAudioFromClip,
  duplicateKeyframe,
  duplicateTimelineClip,
  duplicateTrack,
  groupTimelineClips,
  hasSpeedRamp,
  isTransitionKind,
  keyframeBaseValue,
  keyframedColor,
  keyframedValue,
  keyframesFor,
  motionPathPoints,
  neighborKeyframe,
  pasteKeyframe,
  liftTimelineRanges,
  linkTimelineClips,
  moveTimelineClip,
  moveTrack,
  nestTimelineClips,
  nextAdjacentClip,
  pasteTimelineClip,
  previousAdjacentClip,
  removeKeyframe,
  removeMarker,
  removeTimelineClip,
  removeTimelineClipTransition,
  removeTimelineClips,
  removeTrack,
  renameMarker,
  replaceTimelineClipSource,
  reverseTimelineClipOrder,
  rippleRemoveTimelineClips,
  rippleTrimTimelineClip,
  rollTimelineEdit,
  setKeyframeEase,
  setTimelineClipAudioTools,
  setTimelineClipChroma,
  setTimelineClipCrop,
  setTimelineClipDuration,
  setTimelineClipEffect,
  setTimelineClipFade,
  setTimelineClipFrame,
  setTimelineClipFx,
  setTimelineClipGrade,
  setTimelineClipHold,
  setTimelineClipLook,
  setTimelineClipMask,
  setTimelineClipMirror,
  setTimelineClipPlayback,
  setTimelineClipRepeat,
  setTimelineClipReverse,
  setTimelineClipShape,
  setTimelineClipSpeed,
  setTimelineClipSpeedCurve,
  setTimelineClipText,
  setTimelineClipTextStyle,
  setTimelineClipTransform,
  setTimelineClipTransition,
  setTimelineClipVolume,
  slideTimelineClip,
  slipTimelineClip,
  snapCandidates,
  snapTime,
  splitTimelineClip,
  timelineClipEnd,
  timelineClipLength,
  timelineDuration,
  toggleTrackGroupWithAbove,
  transitionLabel,
  trimTimelineClip,
  ungroupTimelineClips,
  unlinkTimelineClips,
  updateKeyframe,
  updateTrack,
  type BezierCurve,
  type KeyframeCopy,
  type KeyframeEase,
  type SpeedCurveId,
  type TimeRange,
  type TransitionKind,
  type TimelineAlignX,
  type TimelineAlignY,
  type TimelineFit,
  type TimelineFrame,
  type TimelineMaskId,
  type Timeline,
  type TimelineAudio,
  type TimelineClip,
  type TimelineGrade,
  type TimelineKeyframe,
  type TimelineMarker,
  type TimelineProperty,
  type TimelineTextStyle,
  type TimelineTrack,
  type TrackKind,
} from "@/lib/clipwright-timeline";
import { openMicrophone, readSavedAudioInput } from "@/lib/clipwright-audio";
import {
  MAX_WAVEFORM_BYTES,
  MAX_WAVEFORM_SECONDS,
  decodeUrl,
  detectBeats,
  encodeWav,
  findPauses,
  monoMix,
  normaliseGain,
  peaksForUrl,
  reverseChannels,
} from "@/lib/clipwright-analysis";
import {
  CAPTION_STYLE,
  addCaptionClips,
  cuesForClip,
  parseTranscriptResponse,
  splitLongSegments,
  transcriptClips,
  transcriptText,
} from "@/lib/clipwright-captions";
import { getStorageInfo, loadClipMedia, loadVoiceMedia, saveClipMedia, deleteClipMedia, type StorageInfo } from "@/lib/clipwright-media";
import { TimelinePreview, type PreviewMedia } from "@/lib/clipwright-preview";
import type { EditorStep } from "./Workflow";
import {
  EXPORT_BITRATES,
  EXPORT_FORMATS,
  EXPORT_FRAME_RATES,
  EXPORT_QUALITIES,
  estimateExportText,
  exportBitrateById,
  exportCover,
  exportFormatSupport,
  exportFrameSize,
  exportFrameRate,
  exportQualityById,
  exportSupportProblem,
  exportTimeline,
  type ExportBitrateId,
  type ExportFormatId,
} from "@/lib/clipwright-export";
import {
  ConfirmButton,
  dangerBtn,
  ghostBtn,
  inputClass,
  labelClass,
  panelClass,
  primaryBtn,
  secondaryBtn,
  safeFileName,
} from "./ui";
import {
  GuideToggle,
  LIBRARY_DRAG_TYPE,
  PreviewGuides,
  ShortcutsDialog,
  StudioLibrary,
  StudioTopBar,
  type LibraryCaption,
  type LibraryDragPayload,
  type StudioAssetKind,
  type StudioEditMode,
} from "./StudioPanels";

type CatalogItem = {
  id: string;
  name: string;
  kind: "video" | "audio" | "image";
  duration: number;
  group: "video" | "media" | "voice";
};

type DragMode = "move" | "trim-start" | "trim-end" | "slip" | "slide";

type DragPreview = { id: string; startSec: number; lengthSec: number; trackId?: string };

type SlideNeighbor = { id: string; startSec: number; lengthSec: number; duration: number };

type DragInfo = {
  id: string;
  mode: DragMode;
  pointerId: number;
  startX: number;
  pps: number;
  origStart: number;
  origIn: number;
  origOut: number;
  origLen: number;
  speed: number;
  repeat: number;
  holdSec: number;
  maxDuration: number;
  trackId: string;
  /** Other selected clips that move with the dragged clip. */
  others: { id: string; origStart: number; lengthSec: number }[];
  /** Clips that touch the dragged clip when the slide edit runs. */
  slidePrev?: SlideNeighbor;
  slideNext?: SlideNeighbor;
};

type RollInfo = {
  pointerId: number;
  leftId: string;
  rightId: string;
  leftStart: number;
  rightStart: number;
  rightEnd: number;
  boundary: number;
  startX: number;
  pps: number;
  minAt: number;
  maxAt: number;
  leftDuration: number;
  rightDuration: number;
};

type EditTool = "select" | "split" | "razor" | "trim" | "ripple" | "roll" | "slip" | "slide" | "hand" | "zoom" | "marker" | "range";

type TransitionFavorite = {
  name: string;
  kind: TransitionKind;
  sec: number;
  direction: string;
  intensity: number;
  start: number;
  end: number;
  speed: number;
  ease: string;
};

type PreviewHandleMode = "move" | "scale" | "rotate";

type PreviewDragInfo = {
  pointerId: number;
  mode: PreviewHandleMode;
  clipId: string;
  startTransform: { x: number; y: number; scale: number; rotation: number };
  startX: number;
  startY: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  startDistance: number;
  startAngle: number;
};

type ExportResultView = { url: string; name: string; size: number; width: number; height: number; duration: number };

type RecEntry = {
  recorder: MediaRecorder;
  stream: MediaStream;
  chunks: Blob[];
  /** Timeline time where this take starts. */
  startSec: number;
  startedAt: number;
  /** Timeline end that stops the take by itself. Zero means manual stop only. */
  autoStop: number;
  stopping: boolean;
};

const TRACK_HEADER_WIDTH = 136;
const TIMELINE_ACCENT = "#2ce0e6";

/** Small button for timeline navigation controls. */
const NAV_BTN =
  "inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded border border-[#2c2c32] bg-[#1a1a1d] px-1.5 text-[10px] whitespace-nowrap text-[#b9b9c2] transition hover:bg-[#2a2a31] hover:text-[#ffffff] disabled:cursor-not-allowed disabled:opacity-35 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#24d3d8]";
const NAV_ON = { background: "#123b3e", color: "#c6f4f6" };
const MINI_BTN =
  "rounded px-1.5 py-0.5 text-[10px] font-medium text-[#b9cdea] transition hover:bg-[#102036] hover:text-white disabled:cursor-not-allowed disabled:opacity-30 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff]";

const EDITOR_STEPS: { id: EditorStep; number: number; label: string; hint: string }[] = [
  { id: "media", number: 1, label: "Media", hint: "Add files and record your voice." },
  { id: "edit", number: 2, label: "Edit", hint: "Arrange clips and style them." },
  { id: "export", number: 3, label: "Export", hint: "Pick the format and save the video." },
];

const CLIP_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  video: { bg: "#12454b", border: "#1f9aa2", text: "#f0fdfd" },
  image: { bg: "#173c47", border: "#3a9fbd", text: "#f0fbfd" },
  audio: { bg: "#153f3a", border: "#35b8a6", text: "#e9fbf5" },
  text: { bg: "#3a3160", border: "#a78bfa", text: "#f0ecff" },
  shape: { bg: "#1d4b5c", border: "#5ac8fa", text: "#e6f8ff" },
  nest: { bg: "#243a66", border: "#7c9cff", text: "#e8edff" },
};

/** Track header colours by track type. */
const TRACK_COLORS: Record<TrackKind, { bg: string; border: string; text: string; label: string }> = {
  video: { bg: "#173a3d", border: "#1f9aa2", text: "#e6fbfb", label: "#8ad4d8" },
  overlay: { bg: "#2f2a55", border: "#a78bfa", text: "#f0ecff", label: "#c9b8ff" },
  image: { bg: "#1b3540", border: "#3a9fbd", text: "#eaf6ff", label: "#9fd0e0" },
  text: { bg: "#3d3418", border: "#ffd166", text: "#fff3d0", label: "#ffd98a" },
  captions: { bg: "#3a2c1d", border: "#f0a95c", text: "#fff0dc", label: "#ffc78f" },
  audio: { bg: "#16362f", border: "#35b8a6", text: "#e6f8f1", label: "#86d9c9" },
  effects: { bg: "#123a33", border: "#4fd1a5", text: "#e4fff6", label: "#8ce6c8" },
  adjustment: { bg: "#3a2330", border: "#f08ab0", text: "#ffeaf2", label: "#f5a9c6" },
};

/** Shared look for the small buttons in the timeline tool strips. */
const TOOL_BTN_BASE =
  "inline-flex h-6 cursor-pointer items-center justify-center rounded text-[#c2c2c9] transition hover:bg-[#2a2a31] hover:text-[#ffffff] disabled:cursor-not-allowed disabled:opacity-30 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#24d3d8]";
/** Small icon-only button for the timeline tool strip. */
const TOOL_BTN = `${TOOL_BTN_BASE} w-6`;
/** Tool strip button that also shows a short text label next to its icon. */
const TOOL_LABEL_BTN = `${TOOL_BTN_BASE} shrink-0 gap-1 px-1.5 text-[10px] whitespace-nowrap`;

/** Tools that change what a click or drag on the timeline does. */
const EDIT_TOOLS: { id: EditTool; label: string; short: string; hint: string; icon: ReactNode }[] = [
  {
    id: "select",
    label: "Selection tool",
    short: "Select",
    hint: "Select and move clips",
    icon: <MousePointer2 className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: "split",
    label: "Split tool",
    short: "Split",
    hint: "Click a clip to cut it at the playhead, or at the click point when the playhead is outside it",
    icon: <Scissors className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: "razor",
    label: "Razor tool",
    short: "Razor",
    hint: "Click a clip to cut it where you click",
    icon: <Slice className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: "trim",
    label: "Trim tool",
    short: "Trim",
    hint: "Drag a clip to trim its nearest edge",
    icon: <Crop className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: "ripple",
    label: "Ripple edit",
    short: "Ripple",
    hint: "Trim a clip and move the clips after it to close the gap",
    icon: <ChevronsLeftRight className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: "roll",
    label: "Roll edit",
    short: "Roll",
    hint: "Click a cut between two clips, then drag to move the edit point",
    icon: <MoveHorizontal className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: "slip",
    label: "Slip edit",
    short: "Slip",
    hint: "Drag a clip sideways to change the footage inside it. The clip stays in place.",
    icon: <Scaling className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: "slide",
    label: "Slide edit",
    short: "Slide",
    hint: "Drag a clip to move it, while the clips beside it grow or shrink",
    icon: <Move className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: "hand",
    label: "Hand tool",
    short: "Hand",
    hint: "Drag the timeline to move the view",
    icon: <Hand className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: "zoom",
    label: "Zoom tool",
    short: "Zoom",
    hint: "Click the timeline to zoom in. Hold Alt and click to zoom out.",
    icon: <ZoomIn className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: "marker",
    label: "Marker tool",
    short: "Marker",
    hint: "Click the ruler or a track to add a marker",
    icon: <Flag className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: "range",
    label: "Range selection",
    short: "Range",
    hint: "Drag across a track to select a section of time",
    icon: <Scan className="h-4 w-4" aria-hidden="true" />,
  },
];

/** Draggable IN or OUT flag on the timeline ruler. Click × on the flag to remove it. */
function RangeFlag({
  kind,
  at,
  pxPerSec,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onKeyDown,
  onRemove,
}: {
  kind: "in" | "out";
  at: number;
  pxPerSec: number;
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
  onRemove: () => void;
}) {
  const isIn = kind === "in";
  const label = isIn ? "IN" : "OUT";
  const word = isIn ? "in" : "out";
  /* IN extends left of its line and OUT extends right, so two close points never cover each other. */
  return (
    <div data-range-flag="" className="absolute top-0 bottom-0 z-[45] w-0" style={{ left: at * pxPerSec }}>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 bottom-0 -left-[1px] border-l-2 ${isIn ? "border-[#7dffb0]" : "border-[#ff9f7a]"}`}
      />
      <div className={`absolute top-0 flex items-stretch ${isIn ? "right-0" : "left-0"}`}>
        <button
          type="button"
          aria-label={`Move ${label} point at ${formatTimecode(at)}. Drag or use arrow keys.`}
          title={`${isIn ? "In" : "Out"} point ${formatTimecode(at)}. Drag to move it. Arrow keys nudge it. Delete removes it.`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
          className={`flex h-4 cursor-ew-resize touch-none items-center rounded-l-sm px-1 text-[8px] leading-none font-bold text-[#061326] transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#24d3d8] motion-reduce:transition-none ${
            isIn ? "bg-[#7dffb0] hover:bg-[#a8ffcb]" : "bg-[#ff9f7a] hover:bg-[#ffc2a8]"
          }`}
        >
          {label}
        </button>
        <button
          type="button"
          aria-label={`Remove ${label} point`}
          title={`Remove the ${word} point`}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
          className={`grid h-4 w-4 cursor-pointer place-items-center rounded-r-sm text-[10px] leading-none font-bold text-[#061326] hover:bg-[#ff9b9b] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#24d3d8] ${
            isIn ? "bg-[#7dffb0]" : "bg-[#ff9f7a]"
          }`}
        >
          ×
        </button>
      </div>
    </div>
  );
}

const TRANSITION_FAVORITES_KEY = "clipwright-transition-favorites-v1";

/** One command in the clip right-click menu. */
function ClipMenuItem({
  label,
  hint,
  disabled,
  danger,
  onPick,
}: {
  label: string;
  hint?: string;
  disabled?: boolean;
  danger?: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onPick}
      className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40 ${
        danger ? "text-[#ff9b9b] hover:bg-[#3a1a22]" : "text-[#d5e3f7] hover:bg-[#142741]"
      }`}
    >
      <span className="truncate">{label}</span>
      {hint && <span className="shrink-0 text-[10px] text-[#6f88a8]">{hint}</span>}
    </button>
  );
}

/** Width of one frame picture on a timeline clip. */
const THUMB_TILE_WIDTH = 64;

const SHAPE_COLORS: { value: string; label: string }[] = [
  { value: "#5aa9ff", label: "Blue" },
  { value: "#f6faff", label: "White" },
  { value: "#ffd166", label: "Gold" },
  { value: "#ff8a5b", label: "Coral" },
  { value: "#a78bfa", label: "Violet" },
  { value: "#061326", label: "Ink" },
];

const INSPECTOR_SUBHEAD = "text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase";

/** Base size of a clip on the preview canvas, before its scale is applied. Used for the drag handles. */
function previewBaseBox(clip: TimelineClip, width: number, height: number): { w: number; h: number } {
  const base = Math.min(width, height);
  if (clip.kind === "shape") {
    const shape = clip.shape || "box";
    if (shape === "circle") return { w: base * 0.44, h: base * 0.44 };
    if (shape === "pill") return { w: width * 0.5, h: height * 0.08 };
    if (shape === "bar") return { w: width * 0.46, h: Math.max(4, height * 0.014) };
    return { w: width * 0.62, h: height * 0.16 };
  }
  return { w: width, h: height };
}

/** A small waveform picture for an audio or video clip on the timeline. */
function ClipWaveform({
  url,
  width,
  height,
  seconds = 0,
  bytes = 0,
  clip,
  className = "pointer-events-none absolute inset-0 h-full w-full opacity-70",
}: {
  url: string;
  width: number;
  height: number;
  /** Length of the source media, in seconds. Long media skips the waveform to save memory. */
  seconds?: number;
  /** Size of the source file, in bytes. Large media skips the waveform to save memory. */
  bytes?: number;
  /** Timeline clip that shows this sound. Its in and out points pick the part of the file to draw. */
  clip?: Pick<TimelineClip, "kind" | "inSec" | "outSec" | "speed" | "speedCurve" | "reverse" | "repeat" | "holdSec">;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let cancelled = false;
    if (seconds > MAX_WAVEFORM_SECONDS || bytes > MAX_WAVEFORM_BYTES) return;
    const buckets = 240;
    void peaksForUrl(url, buckets).then((peaks) => {
      if (cancelled) return;
      const canvas = ref.current;
      if (!canvas) return;
      canvas.width = Math.max(1, Math.round(width));
      canvas.height = Math.max(1, Math.round(height));
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (peaks.length === 0) return;
      ctx.fillStyle = "rgba(230, 248, 255, 0.5)";
      const step = canvas.width / peaks.length;
      const barWidth = Math.max(1, step - 0.6);
      const span = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
      const clipLength = clip ? timelineClipLength(clip) : 0;
      peaks.forEach((peak, index) => {
        let value = peak;
        if (clip && span > 0 && clipLength > 0.001) {
          const localSec = ((index + 0.5) / peaks.length) * clipLength;
          const sourceSec = clipSourceTimeAt(clip, localSec);
          const bucket = Math.min(peaks.length - 1, Math.max(0, Math.floor((sourceSec / span) * peaks.length)));
          value = peaks[bucket] ?? 0;
        }
        const barHeight = Math.max(1, value * (canvas.height - 4));
        ctx.fillRect(index * step + 0.5, (canvas.height - barHeight) / 2, barWidth, barHeight);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [url, width, height, seconds, bytes, clip]);
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-waveform=""
      className={className}
    />
  );
}

/** Small frame pictures for a video or image clip on the timeline. */
function ClipThumbnails({
  url,
  kind,
  times,
  width,
  height,
}: {
  url: string;
  kind: "video" | "image";
  times: number[];
  width: number;
  height: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const timeKey = times.join(",");
  useEffect(() => {
    let cancelled = false;
    const canvas = ref.current;
    if (!canvas) return;
    // Very long clips can ask for more pixels than a canvas holds. Draw smaller and let CSS stretch it.
    const w = Math.max(1, Math.round(width * Math.min(1, 16384 / Math.max(1, width))));
    const h = Math.max(1, Math.round(height));
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    const wanted = timeKey ? timeKey.split(",").map(Number) : [0];
    const tiles = Math.max(1, Math.min(16, wanted.length));
    const tileW = w / tiles;
    const drawCover = (source: CanvasImageSource, sw: number, sh: number, x: number) => {
      if (!sw || !sh) return;
      const scale = Math.max(tileW / sw, h / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, 0, tileW, h);
      ctx.clip();
      ctx.drawImage(source, x + (tileW - dw) / 2, (h - dh) / 2, dw, dh);
      ctx.restore();
    };
    if (kind === "image") {
      const img = new Image();
      img.onload = () => {
        if (cancelled) return;
        for (let i = 0; i < tiles; i += 1) drawCover(img, img.naturalWidth, img.naturalHeight, i * tileW);
      };
      img.src = url;
      return () => {
        cancelled = true;
        img.onload = null;
      };
    }
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    const cleanup = () => {
      video.onseeked = null;
      video.onerror = null;
      video.removeAttribute("src");
      try {
        video.load();
      } catch {
        // The element may already be empty.
      }
    };
    /* Resolves when the video fires the event, after 700 ms, or at once if the action throws. */
    const waitFor = (event: string, action?: () => void) =>
      new Promise<void>((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          video.removeEventListener(event, finish);
          window.clearTimeout(timer);
          resolve();
        };
        const timer = window.setTimeout(finish, 700);
        video.addEventListener(event, finish);
        try {
          action?.();
        } catch {
          finish();
        }
      });
    const waitSeek = (target: number) => waitFor("seeked", () => void (video.currentTime = target));
    /* A clip that starts at 0 is not seeked, so its first frame must load before it is drawn. */
    const waitReady = () => (video.readyState >= 2 ? Promise.resolve() : waitFor("loadeddata"));
    const run = async () => {
      const span = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      for (let i = 0; i < tiles; i += 1) {
        if (cancelled) break;
        const want = wanted[Math.min(i, wanted.length - 1)] ?? 0;
        const target = span > 0.1 ? Math.max(0, Math.min(want, span - 0.05)) : Math.max(0, want);
        if (Math.abs(video.currentTime - target) > 0.01) await waitSeek(target);
        else if (video.readyState < 2) await waitReady();
        if (cancelled) break;
        if (video.readyState >= 2 && video.videoWidth > 0) {
          drawCover(video, video.videoWidth, video.videoHeight, i * tileW);
        }
      }
      cleanup();
    };
    video.onloadedmetadata = () => {
      if (!cancelled) void run();
    };
    video.onerror = () => cleanup();
    video.src = url;
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [url, kind, width, height, timeKey]);
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-thumbnails={kind}
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}

const PROPERTY_KEYS: TimelineProperty[] = [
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

const PROPERTY_RANGES: Record<TimelineProperty, { min: number; max: number; step: number; label: string }> = {
  x: { min: -2, max: 2, step: 0.02, label: "Position X" },
  y: { min: -2, max: 2, step: 0.02, label: "Position Y" },
  width: { min: MIN_FRAME_SIZE, max: MAX_FRAME_SIZE, step: 0.05, label: "Width" },
  height: { min: MIN_FRAME_SIZE, max: MAX_FRAME_SIZE, step: 0.05, label: "Height" },
  scale: { min: 0.05, max: 10, step: 0.05, label: "Scale" },
  rotation: { min: -360, max: 360, step: 5, label: "Rotation" },
  opacity: { min: 0, max: 1, step: 0.05, label: "Opacity" },
  volume: { min: 0, max: 2, step: 0.05, label: "Volume" },
  brightness: { min: 30, max: 180, step: 1, label: "Brightness" },
  contrast: { min: 30, max: 200, step: 1, label: "Contrast" },
  saturation: { min: 0, max: 250, step: 1, label: "Saturation" },
  blur: { min: 0, max: 1, step: 0.05, label: "Blur" },
  fxAmount: { min: 0, max: 1, step: 0.05, label: "Effect strength" },
  cropLeft: { min: 0, max: MAX_CROP_EDGE, step: 0.01, label: "Crop left" },
  cropRight: { min: 0, max: MAX_CROP_EDGE, step: 0.01, label: "Crop right" },
  cropTop: { min: 0, max: MAX_CROP_EDGE, step: 0.01, label: "Crop top" },
  cropBottom: { min: 0, max: MAX_CROP_EDGE, step: 0.01, label: "Crop bottom" },
  maskX: { min: -1, max: 1, step: 0.02, label: "Mask X" },
  maskY: { min: -1, max: 1, step: 0.02, label: "Mask Y" },
  maskScale: { min: 0.2, max: 2, step: 0.05, label: "Mask size" },
  maskRotation: { min: -360, max: 360, step: 5, label: "Mask rotation" },
  textSize: { min: 1, max: 30, step: 0.5, label: "Text size" },
  textColor: { min: 0, max: 1, step: 1, label: "Text color" },
  speed: { min: MIN_SPEED, max: MAX_SPEED, step: 0.05, label: "Speed ramp" },
};

/** True when a keyframe property applies to the kind of clip. */
function kfPropertyAllowed(property: TimelineProperty, clip: TimelineClip): boolean {
  if (clip.kind === "audio") return property === "volume" || property === "speed";
  if (property === "volume") return clip.kind === "video";
  if (property === "speed") return clip.kind === "video" || clip.kind === "image";
  if (property === "textSize" || property === "textColor") return clip.kind === "text";
  if (property === "x" || property === "y" || property === "scale" || property === "rotation" || property === "opacity") return true;
  if (clip.kind === "text" || clip.kind === "shape") return false;
  return true;
}

const KF_GRAPH_W = 320;
const KF_GRAPH_H = 150;
const KF_GRAPH_L = 40;
const KF_GRAPH_R = 10;
const KF_GRAPH_T = 12;
const KF_GRAPH_B = 20;
const KF_GRAPH_PLOT_W = KF_GRAPH_W - KF_GRAPH_L - KF_GRAPH_R;
const KF_GRAPH_PLOT_H = KF_GRAPH_H - KF_GRAPH_T - KF_GRAPH_B;

/** Graph editor for one property: draws the value curve and lets you drag keyframes and curve handles. */
function KeyframeGraph({
  frames,
  property,
  base,
  length,
  selectedId,
  disabled,
  onSelect,
  onMove,
  onBezier,
}: {
  frames: TimelineKeyframe[];
  property: TimelineProperty;
  base: string | number;
  length: number;
  selectedId: string | null;
  disabled: boolean;
  onSelect: (id: string) => void;
  onMove: (id: string, atSec: number, value: number) => void;
  onBezier: (id: string, bezier: BezierCurve) => void;
}) {
  const gradientId = useId();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ kind: "point" | "handle"; id: string; index?: number } | null>(null);
  const range = PROPERTY_RANGES[property];
  const span = Math.max(0.1, length);
  const isColor = property === "textColor";
  const xAt = (atSec: number) => KF_GRAPH_L + (Math.min(span, Math.max(0, atSec)) / span) * KF_GRAPH_PLOT_W;
  const yAt = (value: number) => {
    const clamped = Math.min(range.max, Math.max(range.min, value));
    const ratio = range.max === range.min ? 0.5 : (clamped - range.min) / (range.max - range.min);
    return KF_GRAPH_T + (1 - ratio) * KF_GRAPH_PLOT_H;
  };
  const pointerSpot = (event: ReactPointerEvent<SVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const sx = ((event.clientX - rect.left) / rect.width) * KF_GRAPH_W;
    const sy = ((event.clientY - rect.top) / rect.height) * KF_GRAPH_H;
    const atSec = Math.min(span, Math.max(0, ((sx - KF_GRAPH_L) / KF_GRAPH_PLOT_W) * span));
    const value = range.min + (1 - Math.min(1, Math.max(0, (sy - KF_GRAPH_T) / KF_GRAPH_PLOT_H))) * (range.max - range.min);
    return { atSec, value };
  };
  const frameById = (id: string) => frames.find((frame) => frame.id === id) ?? null;
  const selectedFrame = selectedId ? frameById(selectedId) : null;
  const selectedIndex = selectedFrame ? frames.findIndex((frame) => frame.id === selectedFrame.id) : -1;
  const prevFrame = selectedIndex > 0 ? frames[selectedIndex - 1] : null;
  const curve = selectedFrame && prevFrame && selectedFrame.ease === "bezier" ? selectedFrame.bezier ?? DEFAULT_BEZIER : null;
  const handleSpot = (which: 0 | 1) => {
    if (!selectedFrame || !prevFrame || !curve) return null;
    const dx = selectedFrame.atSec - prevFrame.atSec;
    const dv = selectedFrame.value - prevFrame.value;
    return {
      atSec: prevFrame.atSec + dx * (which === 0 ? curve[0] : curve[2]),
      value: prevFrame.value + dv * (which === 0 ? curve[1] : curve[3]),
    };
  };
  const handleOne = handleSpot(0);
  const handleTwo = handleSpot(1);
  const samples = isColor
    ? ""
    : Array.from({ length: 81 }, (_, index) => {
        const atSec = (index / 80) * span;
        const value = keyframedValue({ keyframes: frames }, property, Number(base) || 0, atSec);
        return `${index === 0 ? "M" : "L"}${xAt(atSec).toFixed(2)} ${yAt(value).toFixed(2)}`;
      }).join(" ");
  const colorStops = isColor
    ? Array.from({ length: 21 }, (_, index) => {
        const atSec = (index / 20) * span;
        return { offset: `${index * 5}%`, color: keyframedColor({ keyframes: frames }, typeof base === "string" ? base : "#ffffff", atSec) };
      })
    : [];
  const beginDrag = (kind: "point" | "handle", id: string, index: number | undefined, event: ReactPointerEvent<SVGElement>) => {
    if (disabled) return;
    event.stopPropagation();
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { kind, id, index };
    onSelect(id);
  };
  const moveDrag = (event: ReactPointerEvent<SVGElement>) => {
    const drag = dragRef.current;
    if (!drag || disabled) return;
    const spot = pointerSpot(event);
    if (!spot) return;
    if (drag.kind === "point") {
      onMove(drag.id, Math.round(spot.atSec * 100) / 100, spot.value);
      return;
    }
    const frame = frameById(drag.id);
    const prev = frame ? frames[frames.findIndex((item) => item.id === frame.id) - 1] : null;
    if (!frame || !prev) return;
    const curveNow = frame.bezier ?? DEFAULT_BEZIER;
    const index = drag.index ?? 0;
    const dx = frame.atSec - prev.atSec;
    const dv = frame.value - prev.value;
    const bx = dx > 0.0001 ? Math.min(1, Math.max(0, (spot.atSec - prev.atSec) / dx)) : curveNow[index === 0 ? 0 : 2];
    const by = Math.abs(dv) > 0.0001 ? Math.min(2, Math.max(-1, (spot.value - prev.value) / dv)) : curveNow[index === 0 ? 1 : 3];
    const next = [...curveNow] as BezierCurve;
    next[index === 0 ? 0 : 2] = Math.round(bx * 1000) / 1000;
    next[index === 0 ? 1 : 3] = Math.round(by * 1000) / 1000;
    onBezier(frame.id, next);
  };
  const endDrag = (event: ReactPointerEvent<SVGElement>) => {
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };
  if (isColor) {
    return (
      <svg
        ref={svgRef}
        viewBox={`0 0 ${KF_GRAPH_W} ${KF_GRAPH_H}`}
        role="img"
        aria-label="Keyframe graph editor"
        className="mt-2 w-full max-w-[560px] touch-none select-none rounded-lg border border-[#1c3049] bg-[#050b15]"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
            {colorStops.map((stop, index) => (
              <stop key={index} offset={stop.offset} stopColor={stop.color} />
            ))}
          </linearGradient>
        </defs>
        <rect x={KF_GRAPH_L} y={KF_GRAPH_T} width={KF_GRAPH_PLOT_W} height={KF_GRAPH_PLOT_H} rx="4" fill={`url(#${gradientId})`} stroke="#1c3049" />
        <text x={KF_GRAPH_L} y={KF_GRAPH_H - 6} fontSize="9" fill="#6f88a8">0:00</text>
        <text x={KF_GRAPH_W - KF_GRAPH_R} y={KF_GRAPH_H - 6} fontSize="9" fill="#6f88a8" textAnchor="end">{formatTimecode(span)}</text>
        {frames.map((frame) => (
          <circle
            key={frame.id}
            cx={xAt(frame.atSec)}
            cy={KF_GRAPH_T + KF_GRAPH_PLOT_H / 2}
            r={selectedId === frame.id ? 6 : 4.5}
            fill={frame.color || "#ffffff"}
            stroke={selectedId === frame.id ? "#ffd166" : "#061326"}
            strokeWidth="2"
            style={{ cursor: disabled ? "default" : "grab" }}
            aria-label={`Graph keyframe at ${frame.atSec}`}
            onPointerDown={(event) => beginDrag("point", frame.id, undefined, event)}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          >
            <title>{`${formatTimecode(frame.atSec)} · ${frame.color ?? "#ffffff"}`}</title>
          </circle>
        ))}
      </svg>
    );
  }
  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${KF_GRAPH_W} ${KF_GRAPH_H}`}
      role="img"
      aria-label="Keyframe graph editor"
      className="mt-2 w-full max-w-[560px] touch-none select-none rounded-lg border border-[#1c3049] bg-[#050b15]"
    >
      <rect x={KF_GRAPH_L} y={KF_GRAPH_T} width={KF_GRAPH_PLOT_W} height={KF_GRAPH_PLOT_H} fill="#050b15" stroke="#1c3049" rx="4" />
      {[0, 0.5, 1].map((ratio) => (
        <g key={`grid-${ratio}`}>
          <line x1={KF_GRAPH_L} x2={KF_GRAPH_W - KF_GRAPH_R} y1={KF_GRAPH_T + ratio * KF_GRAPH_PLOT_H} y2={KF_GRAPH_T + ratio * KF_GRAPH_PLOT_H} stroke="#14263d" strokeWidth="1" />
          <line x1={KF_GRAPH_L + ratio * KF_GRAPH_PLOT_W} x2={KF_GRAPH_L + ratio * KF_GRAPH_PLOT_W} y1={KF_GRAPH_T} y2={KF_GRAPH_T + KF_GRAPH_PLOT_H} stroke="#14263d" strokeWidth="1" />
        </g>
      ))}
      <text x={KF_GRAPH_L - 4} y={KF_GRAPH_T + 8} fontSize="8" fill="#6f88a8" textAnchor="end">{Math.round(range.max * 10) / 10}</text>
      <text x={KF_GRAPH_L - 4} y={KF_GRAPH_T + KF_GRAPH_PLOT_H} fontSize="8" fill="#6f88a8" textAnchor="end">{Math.round(range.min * 10) / 10}</text>
      <text x={KF_GRAPH_L} y={KF_GRAPH_H - 6} fontSize="9" fill="#6f88a8">0:00</text>
      <text x={KF_GRAPH_W - KF_GRAPH_R} y={KF_GRAPH_H - 6} fontSize="9" fill="#6f88a8" textAnchor="end">{formatTimecode(span)}</text>
      {frames.length === 0 ? (
        <text x={KF_GRAPH_W / 2} y={KF_GRAPH_T + KF_GRAPH_PLOT_H / 2} fontSize="10" fill="#6f88a8" textAnchor="middle">Add keyframes to see the curve</text>
      ) : (
        <>
          <path d={samples} fill="none" stroke="#5aa9ff" strokeWidth="2" strokeLinecap="round" />
          {selectedFrame && prevFrame && handleOne && handleTwo && curve ? (
            <g>
              <line x1={xAt(prevFrame.atSec)} y1={yAt(prevFrame.value)} x2={xAt(handleOne.atSec)} y2={yAt(handleOne.value)} stroke="#ffd166" strokeWidth="1.2" />
              <line x1={xAt(selectedFrame.atSec)} y1={yAt(selectedFrame.value)} x2={xAt(handleTwo.atSec)} y2={yAt(handleTwo.value)} stroke="#ffd166" strokeWidth="1.2" />
              {([0, 1] as const).map((index) => {
                const spot = index === 0 ? handleOne : handleTwo;
                return (
                  <circle
                    key={index}
                    cx={xAt(spot.atSec)}
                    cy={yAt(spot.value)}
                    r="5"
                    fill="#ffd166"
                    stroke="#061326"
                    strokeWidth="1.5"
                    style={{ cursor: disabled ? "default" : "grab" }}
                    aria-label={`Bézier handle ${index + 1}`}
                    onPointerDown={(event) => { if (selectedFrame) beginDrag("handle", selectedFrame.id, index, event); }}
                    onPointerMove={moveDrag}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                  />
                );
              })}
            </g>
          ) : null}
          {frames.map((frame) => (
            <circle
              key={frame.id}
              cx={xAt(frame.atSec)}
              cy={yAt(frame.value)}
              r={selectedId === frame.id ? 6 : 4.5}
              fill={selectedId === frame.id ? "#ffd166" : "#5aa9ff"}
              stroke="#061326"
              strokeWidth="1.5"
              style={{ cursor: disabled ? "default" : "grab" }}
              aria-label={`Graph keyframe at ${frame.atSec}`}
              onPointerDown={(event) => beginDrag("point", frame.id, undefined, event)}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            >
              <title>{`${formatTimecode(frame.atSec)} · ${Math.round(frame.value * 100) / 100}`}</title>
            </circle>
          ))}
        </>
      )}
    </svg>
  );
}

const GRADE_SLIDERS: {
  key: keyof TimelineGrade;
  label: string;
  min: number;
  max: number;
  step: number;
  suffix: string;
}[] = [
  { key: "brightness", label: "Brightness", min: 30, max: 180, step: 1, suffix: "%" },
  { key: "contrast", label: "Contrast", min: 30, max: 200, step: 1, suffix: "%" },
  { key: "saturation", label: "Saturation", min: 0, max: 250, step: 1, suffix: "%" },
  { key: "temperature", label: "Temperature", min: -100, max: 100, step: 1, suffix: "" },
  { key: "vignette", label: "Vignette", min: 0, max: 100, step: 1, suffix: "%" },
];

const TEXT_PRESETS: { id: string; label: string; style: Partial<TimelineTextStyle> }[] = [
  {
    id: "title",
    label: "Title",
    style: { size: 9, weight: 800, align: "center", position: "middle", background: false, color: "#f6faff" },
  },
  {
    id: "caption",
    label: "Caption",
    style: { size: 5.5, weight: 800, align: "center", position: "bottom", background: true, color: "#f6faff" },
  },
  {
    id: "lower",
    label: "Lower third",
    style: { size: 5, weight: 700, align: "left", position: "bottom", background: true, color: "#f6faff" },
  },
];

const TEXT_COLORS: { value: string; label: string }[] = [
  { value: "#f6faff", label: "White" },
  { value: "#5aa9ff", label: "Blue" },
  { value: "#ffd166", label: "Gold" },
  { value: "#061326", label: "Ink" },
];

const FRAME_COLORS: { value: string; label: string }[] = [
  { value: "#ffffff", label: "White" },
  { value: "#000000", label: "Black" },
  { value: "#5aa9ff", label: "Blue" },
  { value: "#ffd166", label: "Gold" },
  { value: "#ff6b8b", label: "Pink" },
];

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Reads a media length from a blob URL with a hidden media element. */
function probeBlobDuration(url: string, kind: "video" | "audio"): Promise<number> {
  return new Promise((resolve, reject) => {
    const element: HTMLMediaElement = kind === "audio" ? document.createElement("audio") : document.createElement("video");
    let settled = false;
    const finish = (ok: boolean, value: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      element.removeAttribute("src");
      if (ok) resolve(value);
      else reject(new Error("Could not read the media."));
    };
    const timer = window.setTimeout(() => finish(false, 0), 8000);
    element.preload = "metadata";
    element.onloadedmetadata = () => {
      if (Number.isFinite(element.duration) && element.duration > 0) {
        finish(true, element.duration);
        return;
      }
      // Some WebM files carry no length in the header. A far seek makes the browser find the end.
      const readDuration = () => {
        if (Number.isFinite(element.duration) && element.duration > 0) finish(true, element.duration);
      };
      element.ondurationchange = readDuration;
      try {
        element.currentTime = 1e7;
      } catch {
        // The timer below still ends the read.
      }
    };
    element.onerror = () => finish(false, 0);
    element.src = url;
  });
}

/** Next free name for a recorded voiceover take. */
function nextVoiceoverName(media: readonly ClipItem[]): string {
  let max = 0;
  for (const item of media) {
    const match = /^Voiceover (\d+)$/.exec(item.name);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `Voiceover ${max + 1}`;
}

function microphoneErrorMessage(error: unknown): string {
  const name = error && typeof error === "object" && "name" in error ? String((error as { name?: unknown }).name ?? "") : "";
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No microphone was found. Connect a microphone, then try again.";
  }
  if (name === "NotReadableError") return "The microphone is busy in another app. Close that app, then try again.";
  return "Microphone access was blocked. Allow the microphone in this browser, then try again.";
}

function rulerLabel(seconds: number, step: number): string {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = safe - minutes * 60;
  if (step < 1) return `${minutes}:${rest.toFixed(1).padStart(4, "0")}`;
  return `${minutes}:${String(Math.round(rest)).padStart(2, "0")}`;
}

/** Start time for a new clip: the wanted time when the track is free, else the end of the track. */
function startFor(timeline: Timeline, trackId: string, desired: number, length: number): number {
  const clash = timeline.clips.some(
    (clip) =>
      clip.trackId === trackId &&
      desired < timelineClipEnd(clip) - 0.001 &&
      desired + length > clip.startSec + 0.001
  );
  if (!clash) return Math.max(0, round2(desired));
  return timeline.clips
    .filter((clip) => clip.trackId === trackId)
    .reduce((max, clip) => Math.max(max, timelineClipEnd(clip)), 0);
}

/** A foldable group of clip controls. Closed groups show their hint line instead of the controls. */
function InspectorSection({
  title,
  hint,
  defaultOpen = false,
  children,
}: {
  title: string;
  hint?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="rounded-md border border-[#26262a] bg-[#1a1a1d]">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-2.5 py-1.5 text-left transition hover:bg-[#242428] motion-reduce:transition-none"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <ChevronRight
            className={`h-3 w-3 shrink-0 text-[#9a9aa3] transition-transform motion-reduce:transition-none ${open ? "rotate-90" : ""}`}
            aria-hidden="true"
          />
          <span className="truncate text-[11px] font-semibold text-[#e6e6ea]">{title}</span>
        </span>
        {hint && <span className={`truncate text-[10px] text-[#7b7b85] ${open ? "hidden" : ""}`}>{hint}</span>}
      </button>
      <div className={`border-t border-[#232327] p-2.5 ${open ? "" : "hidden"}`}>{children}</div>
    </section>
  );
}

/** A foldable panel for secondary editor tools. Closed panels stay in the page, like the inspector sections. */
function FoldPanel({
  label,
  title,
  badge,
  hint,
  defaultOpen = false,
  forceOpen = false,
  action,
  style,
  children,
}: {
  label: string;
  title: string;
  badge?: string;
  hint?: string;
  defaultOpen?: boolean;
  forceOpen?: boolean;
  action?: ReactNode;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  useEffect(() => {
    if (forceOpen) setOpen(true);
  }, [forceOpen]);
  return (
    <section aria-label={label} style={style} className="min-w-0 rounded-md border border-[#26262a] bg-[#1a1a1d]">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
          className={`flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-left transition hover:bg-[#242428] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#24d3d8] motion-reduce:transition-none ${action ? "" : "sm:px-2.5"}`}
        >
          <ChevronRight
            className={`h-3 w-3 shrink-0 text-[#9a9aa3] transition-transform motion-reduce:transition-none ${open ? "rotate-90" : ""}`}
            aria-hidden="true"
          />
          <span className="truncate text-[11px] font-semibold text-[#e6e6ea]">{title}</span>
          {badge && (
            <span className="shrink-0 whitespace-nowrap rounded-full border border-[#2c2c32] bg-[#141417] px-1.5 py-0.5 text-[10px] font-medium text-[#a8a8b0]">
              {badge}
            </span>
          )}
          {hint && !badge && (
            <span className={`ml-auto text-right text-[10px] text-[#7b7b85] ${open ? "hidden" : action ? "hidden sm:inline" : ""}`}>
              {hint}
            </span>
          )}
        </button>
        {action && <div className="flex shrink-0 items-center gap-1.5 pr-2.5 sm:pr-3">{action}</div>}
      </div>
      <div id={panelId} className={open ? "border-t border-[#232327] p-2.5 sm:p-3" : "hidden"}>
        {children}
      </div>
    </section>
  );
}

/** Number box for the exact clip length. It keeps the typed text while you edit, then saves a valid length. */
function ClipDurationInput({
  seconds,
  disabled,
  onApply,
}: {
  seconds: number;
  disabled: boolean;
  onApply: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(Math.round(seconds * 10) / 10));
  useEffect(() => {
    setDraft(String(Math.round(seconds * 10) / 10));
  }, [seconds]);
  return (
    <input
      type="number"
      aria-label="Clip length seconds"
      className={inputClass}
      min={0.1}
      step={0.1}
      value={draft}
      disabled={disabled}
      onChange={(event) => {
        const text = event.target.value;
        setDraft(text);
        const value = Number(text);
        if (text.trim() !== "" && Number.isFinite(value) && value >= 0.1 && Math.abs(value - seconds) >= 0.05) {
          onApply(value);
        }
      }}
      onBlur={() => setDraft(String(Math.round(seconds * 10) / 10))}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          const value = Number(draft);
          if (Number.isFinite(value) && value >= 0.1) onApply(value);
        }
      }}
    />
  );
}

export default function Editor({
  project,
  onUpdate,
  onGoCuts,
  step,
  onStep,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  embedded = false,
}: {
  project: Project;
  onUpdate: (updater: (project: Project) => Project) => void;
  onGoCuts?: () => void;
  step: EditorStep;
  onStep: (step: EditorStep) => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  /** True when the page around the editor already shows the project name, save state and undo buttons. */
  embedded?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const engineRef = useRef<TimelinePreview | null>(null);
  const timeRef = useRef(0);
  const lastShownRef = useRef(0);
  const urlsRef = useRef<Record<string, string>>({});
  const voiceUrlRef = useRef("");
  const exportUrlRef = useRef("");
  const cancelExportRef = useRef(false);
  const dragRef = useRef<DragInfo | null>(null);
  const previewDragRef = useRef<PreviewDragInfo | null>(null);
  const timelineScrollRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<RecEntry | null>(null);
  const stopVoiceoverRef = useRef<() => void>(() => undefined);
  const projectRef = useRef(project);
  const onUpdateRef = useRef(onUpdate);
  const mountedRef = useRef(true);
  /** Blob URLs of recordings that the browser could not store, for this session only. */
  const localUrlsRef = useRef<Record<string, string>>({});

  const [urls, setUrls] = useState<Record<string, string>>({});
  const [voice, setVoice] = useState<{ url: string; duration: number } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [alsoSelected, setAlsoSelected] = useState<string[]>([]);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [pxPerSec, setPxPerSec] = useState(64);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [libError, setLibError] = useState("");
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [drag, setDrag] = useState<DragPreview[] | null>(null);
  const [qualityId, setQualityId] = useState("standard");
  const [exportRangeOnly, setExportRangeOnly] = useState(true);
  const [formatId, setFormatId] = useState<ExportFormatId>("auto");
  const [fpsId, setFpsId] = useState("30");
  const [bitrateId, setBitrateId] = useState<ExportBitrateId>("auto");
  const [formatSupport, setFormatSupport] = useState({ mp4: false, webm: false });
  const [captionBusy, setCaptionBusy] = useState(false);
  const [captionNote, setCaptionNote] = useState("");
  const [captionError, setCaptionError] = useState("");
  const [captionKeyReady, setCaptionKeyReady] = useState<boolean | null>(null);
  const [soundBusy, setSoundBusy] = useState("");
  const [templateId, setTemplateId] = useState(TIMELINE_TEMPLATES[0]?.id ?? "");
  const [trackNameEdit, setTrackNameEdit] = useState<{ id: string; draft: string } | null>(null);
  const [trackNoteEdit, setTrackNoteEdit] = useState<{ id: string; draft: string; left: number; top: number } | null>(null);
  const [trackNoteTip, setTrackNoteTip] = useState<{ id: string; text: string; left: number; top: number } | null>(null);
  const [snapOn, setSnapOn] = useState(true);
  const [snapPlayhead, setSnapPlayhead] = useState(true);
  const [snapEdges, setSnapEdges] = useState(true);
  const [snapMarkers, setSnapMarkers] = useState(true);
  const [magneticOn, setMagneticOn] = useState(false);
  const [gridOn, setGridOn] = useState(true);
  const [loopOn, setLoopOn] = useState(false);
  const [inPoint, setInPoint] = useState<number | null>(null);
  const [outPoint, setOutPoint] = useState<number | null>(null);
  const [markerEdit, setMarkerEdit] = useState<{ id: string; draft: string; left: number; top: number } | null>(null);
  const [proxyOn, setProxyOn] = useState(false);
  const [editTool, setEditTool] = useState<EditTool>("select");
  const [multiSelectOn, setMultiSelectOn] = useState(false);
  const [followPlayhead, setFollowPlayhead] = useState(true);
  const [clipRename, setClipRename] = useState<{ id: string; draft: string } | null>(null);
  const [transitionMenu, setTransitionMenu] = useState<{ left: number; top: number } | null>(null);
  const [transitionFavorites, setTransitionFavorites] = useState<TransitionFavorite[]>([]);
  const rollRef = useRef<RollInfo | null>(null);
  const handRef = useRef<{ pointerId: number; x: number; y: number; left: number; top: number } | null>(null);
  const previewTimerRef = useRef<number | null>(null);
  const loopRef = useRef(false);
  const playRangeRef = useRef<{ startSec: number; endSec: number } | null>(null);
  const [rangeSel, setRangeSel] = useState<{ startSec: number; endSec: number } | null>(null);
  const [rangeDrag, setRangeDrag] = useState<{ startSec: number; endSec: number } | null>(null);
  const rangeAnchorRef = useRef<{ pointerId: number; atSec: number; x: number } | null>(null);
  const rangeDragRef = useRef<{ startSec: number; endSec: number } | null>(null);
  const rangeEdgeRef = useRef<{ pointerId: number; edge: "start" | "end"; rect: DOMRect } | null>(null);
  const scrubRef = useRef<{ pointerId: number; rect: DOMRect } | null>(null);
  const ioDragRef = useRef<{ pointerId: number; kind: "in" | "out"; rect: DOMRect } | null>(null);
  const followRef = useRef(true);
  const ppsRef = useRef(64);
  const [clipMenu, setClipMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [clipboardName, setClipboardName] = useState("");
  const clipClipboardRef = useRef<TimelineClip | null>(null);
  const [kfProperty, setKfProperty] = useState<TimelineProperty>("opacity");
  const [kfValue, setKfValue] = useState("1");
  const [kfColor, setKfColor] = useState("#ffffff");
  const [kfSelectedId, setKfSelectedId] = useState<string | null>(null);
  const [motionPathOn, setMotionPathOn] = useState(false);
  const kfClipboardRef = useRef<KeyframeCopy | null>(null);
  const [kfClipboardLabel, setKfClipboardLabel] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState("");
  const [exportResult, setExportResult] = useState<ExportResultView | null>(null);
  const [recState, setRecState] = useState<"idle" | "starting" | "recording" | "saving">("idle");
  const [recElapsed, setRecElapsed] = useState(0);
  const [recStart, setRecStart] = useState(0);
  const [recEnd, setRecEnd] = useState(0);
  const [recError, setRecError] = useState("");

  /* Studio workspace: preview tools and panel layout. */
  const [playbackRate, setPlaybackRate] = useState(1);
  const [previewFull, setPreviewFull] = useState(false);
  const [safeZoneOn, setSafeZoneOn] = useState(false);
  const [gridGuidesOn, setGridGuidesOn] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [editMode, setEditMode] = useState<StudioEditMode>("advanced");
  const [libraryWidth, setLibraryWidth] = useState(330);
  const [inspectorWidth, setInspectorWidth] = useState(340);
  const [timelineHeight, setTimelineHeight] = useState(300);
  const [libraryCollapsed, setLibraryCollapsed] = useState(false);
  const [inspectorCollapsed, setInspectorCollapsed] = useState(false);
  const [timelineCollapsed, setTimelineCollapsed] = useState(false);
  const [compactWorkspace, setCompactWorkspace] = useState(false);
  const layoutHydratedRef = useRef(false);

  /* Panel sizes, collapses, and the editing mode are kept in this browser. */
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("clipwright-workspace-layout-v1");
      if (raw) {
        const data = JSON.parse(raw) as Record<string, unknown>;
        if (typeof data.libraryWidth === "number") setLibraryWidth(Math.min(420, Math.max(230, Math.round(data.libraryWidth))));
        if (typeof data.inspectorWidth === "number") setInspectorWidth(Math.min(520, Math.max(300, Math.round(data.inspectorWidth))));
        if (typeof data.timelineHeight === "number") setTimelineHeight(Math.min(900, Math.max(160, Math.round(data.timelineHeight))));
        if (typeof data.libraryCollapsed === "boolean") setLibraryCollapsed(data.libraryCollapsed);
        if (typeof data.inspectorCollapsed === "boolean") setInspectorCollapsed(data.inspectorCollapsed);
        if (typeof data.timelineCollapsed === "boolean") setTimelineCollapsed(data.timelineCollapsed);
        if (data.editMode === "simple" || data.editMode === "advanced") setEditMode(data.editMode);
      }
    } catch {
      // The browser may block local storage. Defaults still work.
    }
    layoutHydratedRef.current = true;
  }, []);

  useEffect(() => {
    if (!layoutHydratedRef.current) return;
    try {
      window.localStorage.setItem(
        "clipwright-workspace-layout-v1",
        JSON.stringify({ libraryWidth, inspectorWidth, timelineHeight, libraryCollapsed, inspectorCollapsed, timelineCollapsed, editMode })
      );
    } catch {
      // Layout memory is optional.
    }
  }, [libraryWidth, inspectorWidth, timelineHeight, libraryCollapsed, inspectorCollapsed, timelineCollapsed, editMode]);

  /* Smaller windows stack the panels instead of squeezing the three columns. */
  useEffect(() => {
    function syncWidth() {
      setCompactWorkspace(window.innerWidth < 1180);
    }
    syncWidth();
    window.addEventListener("resize", syncWidth);
    return () => window.removeEventListener("resize", syncWidth);
  }, []);

  useEffect(() => {
    if (!previewFull) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setPreviewFull(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewFull]);

  useEffect(() => {
    if (step !== "edit") setPreviewFull(false);
  }, [step]);

  const frame = useMemo(() => exportFrameSize(project.aspect, proxyOn ? 288 : 576), [project.aspect, proxyOn]);
  const duration = timelineDuration(project.timeline);

  const refreshStorage = useCallback(async () => {
    try {
      setStorage(await getStorageInfo());
    } catch {
      setStorage(null);
    }
  }, []);

  /* Preview engine: one per open project. */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let engine: TimelinePreview;
    try {
      engine = new TimelinePreview(canvas, {
        onUpdate: (nextTime, isPlaying) => {
          timeRef.current = nextTime;
          if (Math.abs(nextTime - lastShownRef.current) >= 0.04 || !isPlaying) {
            lastShownRef.current = nextTime;
            setTime(nextTime);
          }
          setPlaying(isPlaying);
          if (isPlaying && followRef.current) keepPlayheadVisible(nextTime);
          // Playback range: loop back to the in point, or stop at the out point.
          const range = playRangeRef.current;
          if (isPlaying && range && nextTime >= range.endSec - 0.02) {
            if (loopRef.current) {
              engine.seek(range.startSec);
            } else {
              engine.pause();
              engine.seek(range.endSec);
            }
          }
          const recording = recRef.current;
          if (recording && recording.autoStop > 0 && nextTime >= recording.autoStop - 0.02) {
            stopVoiceoverRef.current();
          }
        },
      });
    } catch (error) {
      setLibError(error instanceof Error ? error.message : "The preview could not start.");
      return;
    }
    engineRef.current = engine;
    return () => {
      engineRef.current = null;
      engine.destroy();
    };
  }, []);

  /* Saved transition favorites live in this browser only. */
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(TRANSITION_FAVORITES_KEY);
      const list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) return;
      const clean: TransitionFavorite[] = [];
      for (const item of list) {
        if (!item || typeof item !== "object") continue;
        const row = item as Record<string, unknown>;
        if (typeof row.name !== "string" || !isTransitionKind(row.kind)) continue;
        clean.push({
          name: row.name.slice(0, 60),
          kind: row.kind,
          sec: Math.min(MAX_TRANSITION_SECONDS, Math.max(MIN_TRANSITION_SECONDS, Number(row.sec) || 0.8)),
          direction: typeof row.direction === "string" ? row.direction : "",
          intensity: Math.min(1, Math.max(0, Number(row.intensity ?? 1))),
          start: Math.min(1, Math.max(0, Number(row.start ?? 0))),
          end: Math.min(1, Math.max(0, Number(row.end ?? 1))),
          speed: Math.min(4, Math.max(0.25, Number(row.speed ?? 1))),
          ease: typeof row.ease === "string" ? row.ease : "easeInOut",
        });
      }
      setTransitionFavorites(clean.slice(-12));
    } catch {
      setTransitionFavorites([]);
    }
  }, []);

  /* The transition preview stops on its own. Clear its timer when the editor closes. */
  useEffect(
    () => () => {
      if (previewTimerRef.current !== null) window.clearTimeout(previewTimerRef.current);
    },
    []
  );

  /* Library blobs for clips (video) and media (audio, image). */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const blobs = await loadClipMedia(project.id);
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const [id, blob] of Object.entries(blobs)) next[id] = URL.createObjectURL(blob);
      const kept: Record<string, string> = {};
      for (const [id, url] of Object.entries(localUrlsRef.current)) {
        if (!next[id] && project.media.some((item) => item.id === id)) {
          next[id] = url;
          kept[id] = url;
        } else {
          URL.revokeObjectURL(url);
        }
      }
      localUrlsRef.current = kept;
      for (const [id, old] of Object.entries(urlsRef.current)) {
        if (old !== next[id]) URL.revokeObjectURL(old);
      }
      urlsRef.current = next;
      setUrls(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [project.id, project.clips, project.media]);

  /* Voice recording saved by the Prompter, when there is one. */
  useEffect(() => {
    let cancelled = false;
    setVoice(null);
    (async () => {
      const blob = await loadVoiceMedia(project.id);
      if (cancelled || !blob) return;
      const url = URL.createObjectURL(blob);
      let length = 30;
      try {
        length = Math.max(0.5, round2(await probeBlobDuration(url, "audio")));
      } catch {
        length = 30;
      }
      if (cancelled) {
        URL.revokeObjectURL(url);
        return;
      }
      if (voiceUrlRef.current) URL.revokeObjectURL(voiceUrlRef.current);
      voiceUrlRef.current = url;
      setVoice({ url, duration: length });
    })();
    return () => {
      cancelled = true;
    };
  }, [project.id]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const rec = recRef.current;
      recRef.current = null;
      if (rec) {
        rec.recorder.onstop = null;
        if (rec.recorder.state !== "inactive") {
          try {
            rec.recorder.stop();
          } catch {
            // The recorder may already be stopped.
          }
        }
        for (const track of rec.stream.getTracks()) track.stop();
      }
      for (const url of Object.values(urlsRef.current)) URL.revokeObjectURL(url);
      urlsRef.current = {};
      localUrlsRef.current = {};
      if (voiceUrlRef.current) URL.revokeObjectURL(voiceUrlRef.current);
      voiceUrlRef.current = "";
      if (exportUrlRef.current) URL.revokeObjectURL(exportUrlRef.current);
      exportUrlRef.current = "";
    };
  }, []);

  /* Keeps the latest project and callbacks for work that ends later, such as a voiceover take. */
  useEffect(() => {
    projectRef.current = project;
    onUpdateRef.current = onUpdate;
    stopVoiceoverRef.current = stopVoiceover;
    followRef.current = followPlayhead;
    ppsRef.current = pxPerSec;
  });

  /* Elapsed time of a running voiceover take. */
  useEffect(() => {
    if (recState !== "recording") return;
    const timer = window.setInterval(() => {
      const rec = recRef.current;
      if (rec) setRecElapsed((performance.now() - rec.startedAt) / 1000);
    }, 100);
    return () => window.clearInterval(timer);
  }, [recState]);

  /* A new project format gives the canvas a new size, so draw the current frame again. */
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.seek(Math.min(timeRef.current, timelineDuration(projectRef.current.timeline)));
  }, [frame.width, frame.height]);

  /* The keyframe value box starts from the value at the playhead of the chosen clip and property. */
  useEffect(() => {
    if (!selectedId) return;
    const clip = projectRef.current.timeline.clips.find((item) => item.id === selectedId);
    if (!clip) return;
    if (!kfPropertyAllowed(kfProperty, clip)) {
      setKfProperty(clip.kind === "audio" ? "volume" : "opacity");
      return;
    }
    const local = Math.max(0, timeRef.current - clip.startSec);
    if (kfProperty === "textColor") {
      setKfColor(keyframedColor(clip, clip.textStyle.color, local));
      setKfValue("0");
      return;
    }
    const value = keyframedValue(clip, kfProperty, keyframeBaseValue(clip, kfProperty), local);
    setKfValue(String(Math.round(value * 100) / 100));
  }, [selectedId, kfProperty]);

  /* A keyframe picked in the list or graph belongs to the old clip when the selection changes. */
  useEffect(() => {
    setKfSelectedId(null);
  }, [selectedId]);

  useEffect(() => {
    void refreshStorage();
  }, [refreshStorage]);

  /* Proxy preview draws the preview at half size while you edit. The browser remembers the choice. */
  useEffect(() => {
    try {
      setProxyOn(window.localStorage.getItem("clipwright-proxy-v1") === "1");
    } catch {
      // The browser may block local storage.
    }
  }, []);

  /* A new project starts with no selected range. */
  useEffect(() => {
    setRangeSel(null);
    setRangeDrag(null);
    rangeAnchorRef.current = null;
    rangeDragRef.current = null;
  }, [project.id]);

  /* Which export containers this browser can record, and whether captions have a key. */
  useEffect(() => {
    setFormatSupport(exportFormatSupport());
    let cancelled = false;
    fetch("/api/clipwright/transcribe")
      .then((res) => res.json())
      .then((data: { configured?: boolean }) => {
        if (!cancelled) setCaptionKeyReady(Boolean(data?.configured));
      })
      .catch(() => {
        if (!cancelled) setCaptionKeyReady(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const catalog = useMemo<CatalogItem[]>(() => {
    const items: CatalogItem[] = [];
    for (const clip of project.clips) {
      const kind = mediaKindFromType(clip.type, clip.name);
      items.push({
        id: clip.id,
        name: clip.name,
        kind: kind === "audio" || kind === "image" ? kind : "video",
        duration: clip.duration,
        group: "video",
      });
    }
    for (const item of project.media) {
      const kind = mediaKindFromType(item.type, item.name);
      items.push({
        id: item.id,
        name: item.name,
        kind: kind === "image" ? "image" : "audio",
        duration: item.duration,
        group: "media",
      });
    }
    if (voice) {
      items.push({
        id: VOICE_MEDIA_ID,
        name: "Voice recording (Prompter)",
        kind: "audio",
        duration: voice.duration,
        group: "voice",
      });
    }
    return items;
  }, [project.clips, project.media, voice]);

  const engineMedia = useMemo<PreviewMedia>(() => {
    const map: PreviewMedia = {};
    for (const item of catalog) {
      const url = item.id === VOICE_MEDIA_ID ? voice?.url : urls[item.id];
      if (url) map[item.id] = { url, kind: item.kind };
    }
    return map;
  }, [catalog, urls, voice]);

  /* Sends each timeline change to the preview engine and shows the same frame. */
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setTimeline(project.timeline, engineMedia);
    const end = timelineDuration(project.timeline);
    const target = Math.min(timeRef.current, end);
    engine.seek(target);
    void engine.whenReady(8000).then(() => {
      if (engineRef.current !== engine || engine.isPlaying) return;
      engine.seek(Math.min(timeRef.current, timelineDuration(project.timeline)));
    });
  }, [project.timeline, engineMedia]);

  const selectedClips = useMemo(() => {
    if (!selectedId) return [] as TimelineClip[];
    const ids = [selectedId, ...alsoSelected.filter((id) => id !== selectedId)];
    return ids
      .map((id) => project.timeline.clips.find((clip) => clip.id === id))
      .filter((clip): clip is TimelineClip => Boolean(clip));
  }, [selectedId, alsoSelected, project.timeline.clips]);
  const selected = selectedClips.length === 1 ? selectedClips[0] : null;
  const multiSelected = selectedClips.length > 1;
  const allSelectedIds = selectedClips.map((clip) => clip.id);
  const selectedTrack = selected ? project.timeline.tracks.find((track) => track.id === selected.trackId) ?? null : null;
  const locked = Boolean(selectedTrack?.locked);
  const selectedSource =
    selected && selected.kind !== "text" && selected.kind !== "shape"
      ? catalog.find((item) => item.id === selected.sourceId)
      : undefined;
  const selectedMax = selected
    ? selected.kind === "text" || selected.kind === "shape"
      ? Math.max(selected.outSec, 3600)
      : selectedSource?.duration ?? selected.outSec
    : 0;
  const selectedLength = selected ? timelineClipLength(selected) : 0;
  const selectedEnd = selected ? timelineClipEnd(selected) : 0;
  const inside = Boolean(selected && time > selected.startSec + 0.05 && time < selectedEnd - 0.05);
  const menuClip = clipMenu ? project.timeline.clips.find((clip) => clip.id === clipMenu.id) ?? null : null;
  const menuTrack = menuClip ? project.timeline.tracks.find((track) => track.id === menuClip.trackId) ?? null : null;
  const menuLocked = Boolean(menuTrack?.locked);
  const menuInside = Boolean(
    menuClip && time > menuClip.startSec + 0.05 && time < timelineClipEnd(menuClip) - 0.05
  );
  const transitionPrev = selected ? previousAdjacentClip(project.timeline, selected) : null;
  const selectedIsVisual = Boolean(selected && (selected.kind === "video" || selected.kind === "image"));
  const selectedHasSound = Boolean(selected && (selected.kind === "audio" || selected.kind === "video"));
  const kfList = selected ? keyframesFor(selected, kfProperty) : [];
  const kfSelected = kfList.find((frame) => frame.id === kfSelectedId) ?? null;
  const kfPropertyOptions = PROPERTY_KEYS.filter((key) => (selected ? kfPropertyAllowed(key, selected) : true));
  const templateHint = TIMELINE_TEMPLATES.find((entry) => entry.id === templateId)?.hint ?? "";
  const activeToolDef = EDIT_TOOLS.find((tool) => tool.id === editTool) ?? EDIT_TOOLS[0];
  const rangeShow = rangeDrag ?? rangeSel;
  const replaceChoices = useMemo(() => {
    if (!selected || selected.kind === "text" || selected.kind === "shape" || selected.kind === "nest") {
      return [] as CatalogItem[];
    }
    const family = selected.kind;
    return catalog.filter(
      (item) =>
        item.id !== selected.sourceId &&
        (family === "image" ? item.kind === "image" : family === "audio" ? item.kind === "audio" : item.kind === "video")
    );
  }, [catalog, selected]);

  const quality = exportQualityById(qualityId);
  const bitrate = exportBitrateById(bitrateId);
  const exportFrame = exportFrameSize(project.aspect, quality.shortSide);
  const captionList = transcriptClips(project.timeline);
  const transcriptFull = transcriptText(project.timeline);
  const libraryCaptions: LibraryCaption[] = captionList.map((cue) => ({
    id: cue.id,
    name: cue.text.trim() || "Caption",
    startSec: cue.startSec,
    lengthSec: Math.max(0, cue.endSec - cue.startSec),
  }));
  const handleClip = selected && (selected.kind === "video" || selected.kind === "image" || selected.kind === "shape") ? selected : null;

  /* Editor keyboard shortcuts for the timeline. They do not fire while you type, use a control, or watch the fullscreen preview. */
  useEffect(() => {
    if (step !== "edit" || previewFull) return;
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (clipMenu || transitionMenu || trackNoteEdit || markerEdit || clipRename || shortcutsOpen) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (
        target &&
        target.closest(
          "input, textarea, select, button, a, [contenteditable='true'], [role='button'], [role='slider'], [role='menuitem'], [role='menu']"
        )
      ) {
        return;
      }
      const key = event.key;
      if (key === " ") {
        event.preventDefault();
        togglePlay();
        return;
      }
      if (key === "ArrowLeft" || key === "ArrowRight") {
        event.preventDefault();
        const direction = key === "ArrowLeft" ? -1 : 1;
        if (event.shiftKey) {
          engineRef.current?.pause();
          seekTo(
            Math.min(timelineDuration(projectRef.current.timeline), Math.max(0, round2(timeRef.current + direction)))
          );
        } else {
          stepFrame(direction);
        }
        return;
      }
      if (key === "Home") {
        event.preventDefault();
        engineRef.current?.pause();
        seekTo(0);
        return;
      }
      if (key === "End") {
        event.preventDefault();
        engineRef.current?.pause();
        seekTo(timelineDuration(projectRef.current.timeline));
        return;
      }
      if (key === "i" || key === "I") {
        setInPointAtPlayhead();
        return;
      }
      if (key === "o" || key === "O") {
        setOutPointAtPlayhead();
        return;
      }
      if (key === "m" || key === "M") {
        addMarkerAtPlayhead();
        return;
      }
      if (key === "l" || key === "L") {
        setLoopOn((value) => !value);
        return;
      }
      if (key === "f" || key === "F") {
        setFollowPlayhead((value) => !value);
        return;
      }
      if (key === "s" || key === "S") {
        if (selected && inside && !locked) splitSelected();
        return;
      }
      if (key === "Delete" || key === "Backspace") {
        if (selected && !locked) {
          event.preventDefault();
          deleteSelected();
        }
        return;
      }
      if (key === "+" || key === "=") {
        event.preventDefault();
        setPxPerSec((value) => Math.min(200, value + 16));
        return;
      }
      if (key === "-" || key === "_") {
        event.preventDefault();
        setPxPerSec((value) => Math.max(24, value - 16));
        return;
      }
      if (key === "Escape") {
        if (rangeSel) {
          setRangeSel(null);
          setNote("Selected section cleared.");
        } else if (selectedId) {
          selectOnly(null);
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    step,
    clipMenu,
    transitionMenu,
    trackNoteEdit,
    markerEdit,
    clipRename,
    shortcutsOpen,
    selected,
    inside,
    locked,
    selectedId,
    rangeSel,
    previewFull,
  ]);

  function seekTo(value: number) {
    const engine = engineRef.current;
    const next = Math.min(duration, Math.max(0, value));
    timeRef.current = next;
    lastShownRef.current = next;
    setTime(next);
    engine?.seek(next);
  }

  /** Scrolls the timeline so the playhead stays in view. */
  function keepPlayheadVisible(sec: number) {
    const el = timelineScrollRef.current;
    if (!el) return;
    const x = TRACK_HEADER_WIDTH + sec * ppsRef.current;
    const left = el.scrollLeft + TRACK_HEADER_WIDTH;
    const right = el.scrollLeft + el.clientWidth;
    if (x > right - 48 || x < left + 16) {
      el.scrollLeft = Math.max(0, x - TRACK_HEADER_WIDTH - 32);
    }
  }

  const frameStep = 1 / 30;
  const rangeStart = inPoint ?? 0;
  const rangeEnd = Math.min(duration, outPoint ?? duration);
  const hasPlayRange = (inPoint !== null || outPoint !== null) && rangeEnd > rangeStart + 0.05;
  const exportUsesRange = exportRangeOnly && hasPlayRange;
  const exportLength = exportUsesRange ? rangeEnd - rangeStart : duration;

  useEffect(() => {
    loopRef.current = loopOn;
    playRangeRef.current = hasPlayRange ? { startSec: rangeStart, endSec: rangeEnd } : null;
  }, [loopOn, hasPlayRange, rangeStart, rangeEnd]);

  /* Keeps the playback range inside the timeline when edits make it shorter. */
  useEffect(() => {
    if (inPoint === null && outPoint === null) return;
    const max = Math.max(0, round2(duration));
    const nextIn = inPoint === null ? null : Math.min(inPoint, max);
    const nextOut = outPoint === null ? null : Math.min(outPoint, max);
    const start = nextIn ?? 0;
    const end = nextOut ?? max;
    if (end <= start + 0.05) {
      setInPoint(null);
      setOutPoint(null);
      setNote("Playback range cleared. The timeline is now shorter than the range.");
      return;
    }
    if (nextIn !== inPoint || nextOut !== outPoint) {
      setInPoint(nextIn);
      setOutPoint(nextOut);
      setNote(`Playback range adjusted to ${formatTimecode(start)} → ${formatTimecode(end)}. The timeline is shorter now.`);
    }
    // Only a change of the timeline length can move the points.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duration]);

  function togglePlay() {
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.isPlaying) {
      engine.pause();
      return;
    }
    if (duration <= 0) return;
    let from = timeRef.current;
    if (hasPlayRange && (from < rangeStart - 0.005 || from >= rangeEnd - 0.02)) from = rangeStart;
    engine.play(from);
  }

  /** Moves the playhead by one frame at 30 frames a second. */
  function stepFrame(direction: -1 | 1) {
    engineRef.current?.pause();
    const next = Math.round((timeRef.current + direction * frameStep) * 1000) / 1000;
    seekTo(next);
  }

  /** Jumps to the start of the previous or next clip. */
  function jumpToClip(direction: -1 | 1) {
    const starts = [...new Set(project.timeline.clips.map((clip) => Math.round(clip.startSec * 100) / 100))].sort(
      (a, b) => a - b
    );
    const at = timeRef.current;
    let target: number | null = null;
    if (direction < 0) {
      for (let i = starts.length - 1; i >= 0; i -= 1) {
        if (starts[i] < at - 0.05) {
          target = starts[i];
          break;
        }
      }
      if (target === null) target = 0;
    } else {
      for (const start of starts) {
        if (start > at + 0.05) {
          target = start;
          break;
        }
      }
      if (target === null) target = duration;
    }
    engineRef.current?.pause();
    seekTo(target);
  }

  /** Stops playback and returns to the start of the playback range, or to zero. */
  function stopPlayback() {
    engineRef.current?.pause();
    seekTo(hasPlayRange ? rangeStart : 0);
  }

  function setInPointAtPlayhead() {
    const at = Math.round(Math.min(timeRef.current, Math.max(duration, 0)) * 100) / 100;
    if (outPoint !== null && outPoint <= at + 0.05) setOutPoint(null);
    setInPoint(at);
    setNote(`In point set at ${formatTimecode(at)}. Set an out point to mark the end of the playback range.`);
  }

  function setOutPointAtPlayhead() {
    const at = Math.round(Math.min(timeRef.current, Math.max(duration, 0)) * 100) / 100;
    if (inPoint !== null && inPoint >= at - 0.05) setInPoint(null);
    setOutPoint(at);
    setNote(`Out point set at ${formatTimecode(at)}. Play now stops at the out point.`);
  }

  /** Uses the section drawn on the ruler as the playback range. */
  function setRangeFromSelection() {
    if (!rangeSel) {
      setNote("Drag across the ruler to select a section first, then press Set playback range.");
      return;
    }
    setInPoint(rangeSel.startSec);
    setOutPoint(rangeSel.endSec);
    setNote(
      `Playback range set to ${formatTimecode(rangeSel.startSec)} → ${formatTimecode(rangeSel.endSec)}. Press Play to watch only this part.`
    );
  }

  /** Puts keyboard focus on the playhead, so focus does not fall back to the top of the page when a control goes away. */
  function focusPlayhead() {
    timelineScrollRef.current
      ?.querySelector<HTMLElement>('[role="slider"][aria-label="Timeline playhead"]')
      ?.focus({ preventScroll: true });
  }

  function clearPlayRange() {
    setInPoint(null);
    setOutPoint(null);
    setNote("Playback range cleared. Play uses the whole timeline.");
    focusPlayhead();
  }

  /** Removes one end of the playback range. */
  function clearRangePoint(kind: "in" | "out") {
    if (kind === "in") setInPoint(null);
    else setOutPoint(null);
    setNote(`${kind === "in" ? "In point" : "Out point"} removed.`);
    focusPlayhead();
  }

  /** Moves one end of the playback range. It stops 0.1 s short of the other end and returns the new time. */
  function setRangePoint(kind: "in" | "out", at: number): number {
    if (kind === "in") {
      const next = outPoint !== null ? Math.min(at, Math.max(0, round2(outPoint - 0.1))) : at;
      setInPoint(next);
      return next;
    }
    const next = inPoint !== null ? Math.max(at, Math.min(duration, round2(inPoint + 0.1))) : at;
    setOutPoint(next);
    return next;
  }

  /** Starts a drag when the user grabs the IN or OUT flag on the ruler. */
  function beginIoDrag(kind: "in" | "out", event: ReactPointerEvent<HTMLElement>) {
    if (event.button > 0) return;
    const ruler = timelineScrollRef.current?.querySelector<HTMLElement>("[data-timeline-ruler]");
    if (!ruler) return;
    event.preventDefault();
    event.stopPropagation();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // The drag still works while the pointer stays on the flag.
    }
    ioDragRef.current = { pointerId: event.pointerId, kind, rect: ruler.getBoundingClientRect() };
  }

  function moveIoDrag(event: ReactPointerEvent<HTMLElement>) {
    const info = ioDragRef.current;
    if (!info || info.pointerId !== event.pointerId) return;
    setRangePoint(info.kind, scrubTimeAt(info.rect, event.clientX));
  }

  function endIoDrag(event: ReactPointerEvent<HTMLElement>) {
    const info = ioDragRef.current;
    if (!info || info.pointerId !== event.pointerId) return;
    ioDragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // The pointer capture may already be gone.
    }
  }

  /** Arrow keys on an IN or OUT flag move that point. Delete removes the flag. */
  function handleIoKey(kind: "in" | "out", event: ReactKeyboardEvent<HTMLElement>) {
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      event.stopPropagation();
      clearRangePoint(kind);
      return;
    }
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    event.stopPropagation();
    const current = kind === "in" ? inPoint : outPoint;
    if (current === null) return;
    const delta = (event.key === "ArrowLeft" ? -1 : 1) * (event.shiftKey ? 0.1 : frameStep);
    const next = setRangePoint(kind, round2(Math.max(0, Math.min(duration, current + delta))));
    setNote(`${kind === "in" ? "In point" : "Out point"} at ${formatTimecode(next)}.`);
  }

  /** Scrolls the timeline lanes left or right. */
  function scrollTimelineBy(delta: number) {
    timelineScrollRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  }

  /** Keeps clips fitted together after a move when the magnetic timeline is on. */
  function toggleMagnetic() {
    const next = !magneticOn;
    setMagneticOn(next);
    if (next) {
      const before = project.timeline;
      if (closeTimelineGaps(before) !== before) {
        onUpdate((current) => ({ ...current, timeline: closeTimelineGaps(current.timeline) }));
        setNote("Magnetic timeline on. Gaps closed, and clips pull together after a move.");
      } else {
        setNote("Magnetic timeline on. Clips pull together after a move.");
      }
    } else {
      setNote("Magnetic timeline off. Clips stay where you put them.");
    }
  }

  /** Switches the active timeline tool. */
  function chooseEditTool(tool: (typeof EDIT_TOOLS)[number]) {
    setEditTool(tool.id);
    setNote(`${tool.label}: ${tool.hint}.`);
    if (tool.id !== "range") {
      rangeAnchorRef.current = null;
      rangeDragRef.current = null;
      setRangeDrag(null);
    }
  }

  /** Adds a marker at a timeline time. */
  function addMarkerAtTime(atSec: number) {
    const at = round2(Math.max(0, Math.min(Math.max(duration, 0.1), atSec)));
    if (project.timeline.markers.length >= MAX_MARKERS) {
      setNote("The timeline marker list is full. Remove a marker first.");
      return;
    }
    commit((timeline) => addMarker(timeline, at));
    setNote(`Marker added at ${formatTimecode(at)}. Clips snap to markers when you drag them.`);
  }

  /** Zooms the timeline in or out around a time under the pointer. */
  function zoomAtTime(atSec: number, zoomOut: boolean, clientX?: number) {
    const el = timelineScrollRef.current;
    const old = pxPerSec;
    const next = Math.max(24, Math.min(200, zoomOut ? old - 16 : old + 16));
    if (next === old) return;
    setPxPerSec(next);
    if (el && clientX !== undefined) {
      const left = el.getBoundingClientRect().left;
      const want = TRACK_HEADER_WIDTH + atSec * next - (clientX - left);
      window.requestAnimationFrame(() => {
        el.scrollLeft = Math.max(0, want);
      });
    }
    setNote(`Timeline zoom ${zoomOut ? "out" : "in"}: ${next} pixels per second.`);
  }

  /** Time under the pointer while the playhead handle is dragged. */
  function scrubTimeAt(rect: DOMRect, clientX: number): number {
    const raw = Math.max(0, Math.min(Math.max(duration, 0.1), (clientX - rect.left) / pxPerSec));
    if (!snapOn) return round2(raw);
    const timeline = projectRef.current.timeline;
    const candidates = [0];
    for (const clip of timeline.clips) {
      candidates.push(clip.startSec, timelineClipEnd(clip));
    }
    for (const marker of timeline.markers) candidates.push(marker.atSec);
    return Math.max(0, Math.min(duration, round2(snapTime(raw, candidates, 8 / pxPerSec))));
  }

  /** Starts a scrub when the user drags the playhead handle on the ruler. */
  function beginPlayheadScrub(event: ReactPointerEvent<HTMLElement>) {
    if (event.button > 0) return;
    const ruler = timelineScrollRef.current?.querySelector<HTMLElement>("[data-timeline-ruler]");
    if (!ruler) return;
    event.preventDefault();
    event.stopPropagation();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // The drag still works while the pointer stays on the handle.
    }
    scrubRef.current = { pointerId: event.pointerId, rect: ruler.getBoundingClientRect() };
    engineRef.current?.pause();
    seekTo(scrubTimeAt(scrubRef.current.rect, event.clientX));
  }

  function movePlayheadScrub(event: ReactPointerEvent<HTMLElement>) {
    const info = scrubRef.current;
    if (!info || info.pointerId !== event.pointerId) return;
    seekTo(scrubTimeAt(info.rect, event.clientX));
  }

  function endPlayheadScrub(event: ReactPointerEvent<HTMLElement>) {
    const info = scrubRef.current;
    if (!info || info.pointerId !== event.pointerId) return;
    scrubRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // The pointer capture may already be gone.
    }
    setNote(`Playhead at ${formatTimecode(timeRef.current)}.`);
  }

  /** Arrow keys on the playhead handle move the playhead. */
  function handlePlayheadKey(event: ReactKeyboardEvent<HTMLElement>) {
    if (event.key === " ") {
      event.preventDefault();
      event.stopPropagation();
      togglePlay();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      event.stopPropagation();
      stepFrame(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      event.stopPropagation();
      stepFrame(1);
    } else if (event.key === "Home") {
      event.preventDefault();
      event.stopPropagation();
      engineRef.current?.pause();
      seekTo(0);
    } else if (event.key === "End") {
      event.preventDefault();
      event.stopPropagation();
      engineRef.current?.pause();
      seekTo(duration);
    }
  }

  /** Ruler clicks run the active tool, or drag a range as before. */
  function rulerPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    const atSec = rangeTimeAt(event.currentTarget, event.clientX);
    if (editTool === "marker") {
      addMarkerAtTime(atSec);
      return;
    }
    if (editTool === "zoom") {
      zoomAtTime(atSec, event.altKey || event.shiftKey, event.clientX);
      return;
    }
    if (editTool === "hand") return;
    startRangeSelect(event);
  }

  /** Lane clicks run the marker and zoom tools, and the range tool drags a section on the lane. */
  function lanePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    const atSec = rangeTimeAt(event.currentTarget, event.clientX);
    if (editTool === "marker") {
      addMarkerAtTime(atSec);
      return;
    }
    if (editTool === "zoom") {
      zoomAtTime(atSec, event.altKey || event.shiftKey, event.clientX);
      return;
    }
    if (editTool === "range") {
      startRangeSelect(event);
      return;
    }
    if (editTool === "select" && event.target === event.currentTarget) {
      if (selectedId !== null || alsoSelected.length > 0) selectOnly(null);
      startRangeSelect(event);
    }
  }

  /** Hand tool: drags the timeline view inside its scroll box. */
  function timelinePointerDownCapture(event: ReactPointerEvent<HTMLDivElement>) {
    if (editTool !== "hand") return;
    if (event.target instanceof HTMLElement && event.target.closest("[data-range-flag]")) return;
    const el = timelineScrollRef.current;
    if (!el) return;
    event.stopPropagation();
    event.preventDefault();
    handRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: el.scrollLeft,
      top: el.scrollTop,
    };
    try {
      el.setPointerCapture(event.pointerId);
    } catch {
      // The drag still works while the pointer stays over the timeline.
    }
  }

  function timelineHandMove(event: ReactPointerEvent<HTMLDivElement>) {
    const hand = handRef.current;
    if (!hand || hand.pointerId !== event.pointerId) return;
    const el = timelineScrollRef.current;
    if (!el) return;
    el.scrollLeft = Math.max(0, hand.left - (event.clientX - hand.x));
    el.scrollTop = Math.max(0, hand.top - (event.clientY - hand.y));
  }

  function timelineHandEnd(event: ReactPointerEvent<HTMLDivElement>) {
    const hand = handRef.current;
    if (!hand || hand.pointerId !== event.pointerId) return;
    handRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // The pointer capture may already be gone.
    }
  }

  /** Plays across the selected clip's transition so you can see it in the preview. */
  function previewSelectedTransition() {
    if (!selected || !isTransitionKind(selected.transition) || locked) return;
    const engine = engineRef.current;
    if (!engine) return;
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    const start = Math.max(0, selected.startSec);
    const span = Math.min(selectedLength, selected.transitionSec);
    seekTo(start);
    void engine.play();
    previewTimerRef.current = window.setTimeout(
      () => {
        previewTimerRef.current = null;
        engineRef.current?.pause();
      },
      Math.max(400, (span * 1000) / Math.max(0.25, selected.transitionSpeed) + 300)
    );
    setNote(`Previewing "${transitionLabel(selected.transition)}" from ${formatTimecode(start)} for ${span.toFixed(1)} s.`);
  }

  /** Opens the list of transitions that can replace the current one. */
  function openTransitionMenu(button: HTMLElement) {
    const rect = button.getBoundingClientRect();
    const width = 208;
    const height = 320;
    setTransitionMenu({
      left: Math.max(8, Math.min(rect.left, Math.max(8, window.innerWidth - width - 8))),
      top: Math.max(8, Math.min(rect.bottom + 6, Math.max(8, window.innerHeight - height - 8))),
    });
  }

  function replaceSelectedTransition(kind: TransitionKind) {
    setTransitionMenu(null);
    if (!selected || locked) return;
    commit((timeline) => setTimelineClipTransition(timeline, selected.id, { type: kind }));
    setNote(`Replaced the transition with "${transitionLabel(kind)}".`);
  }

  function removeSelectedTransition() {
    if (!selected || locked) return;
    commit((timeline) => removeTimelineClipTransition(timeline, selected.id));
    setNote("Transition removed from this cut.");
  }

  /** Keeps the selected transition and all its settings as a favorite in this browser. */
  function saveTransitionFavorite() {
    if (!selected || !isTransitionKind(selected.transition) || locked) return;
    const name = `${transitionLabel(selected.transition)} ${Math.min(selectedLength, selected.transitionSec).toFixed(1)} s`;
    const favorite: TransitionFavorite = {
      name,
      kind: selected.transition,
      sec: selected.transitionSec,
      direction: selected.transitionDirection,
      intensity: selected.transitionIntensity,
      start: selected.transitionStart,
      end: selected.transitionEnd,
      speed: selected.transitionSpeed,
      ease: selected.transitionEase,
    };
    setTransitionFavorites((prev) => {
      const next = [...prev.filter((entry) => entry.name !== name), favorite].slice(-12);
      try {
        window.localStorage.setItem(TRANSITION_FAVORITES_KEY, JSON.stringify(next));
      } catch {
        // The browser may block local storage.
      }
      return next;
    });
    setNote(`Saved "${name}" to transition favorites.`);
  }

  function applyTransitionFavorite(favorite: TransitionFavorite) {
    if (!selected || locked) return;
    commit((timeline) =>
      setTimelineClipTransition(timeline, selected.id, {
        type: favorite.kind,
        sec: favorite.sec,
        direction: favorite.direction,
        intensity: favorite.intensity,
        start: favorite.start,
        end: favorite.end,
        speed: favorite.speed,
        ease: favorite.ease,
      })
    );
    setNote(`Applied favorite "${favorite.name}".`);
  }

  /** Copies the selected transition and its settings to every other cut. */
  function applySelectedTransitionToAllCuts() {
    if (!selected || !isTransitionKind(selected.transition) || locked) return;
    const label = transitionLabel(selected.transition);
    const next = applyTransitionToAllCuts(project.timeline, selected.id);
    if (next === project.timeline) {
      setNote("No other cuts need this transition. A cut is where two clips touch.");
      return;
    }
    const count = next.clips.filter(
      (clip) =>
        clip.transition === selected.transition &&
        clip.transitionSec === selected.transitionSec &&
        clip.transitionDirection === selected.transitionDirection &&
        clip.transitionIntensity === selected.transitionIntensity &&
        clip.transitionStart === selected.transitionStart &&
        clip.transitionEnd === selected.transitionEnd &&
        clip.transitionSpeed === selected.transitionSpeed &&
        clip.transitionEase === selected.transitionEase
    ).length;
    onUpdate((current) => ({ ...current, timeline: applyTransitionToAllCuts(current.timeline, selected.id) }));
    setNote(`Applied "${label}" to every cut (${count} ${count === 1 ? "transition" : "transitions"}).`);
  }

  /** Opens a small editor to rename one marker. */
  function openMarkerEdit(marker: TimelineMarker, button: HTMLElement) {
    const rect = button.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left, Math.max(8, window.innerWidth - 280)));
    const top = Math.max(8, Math.min(rect.bottom + 6, Math.max(8, window.innerHeight - 170)));
    setMarkerEdit({ id: marker.id, draft: marker.label, left, top });
  }

  function saveMarkerEdit(markerId: string, draft: string) {
    setMarkerEdit(null);
    const name = draft.replace(/\s+/g, " ").trim();
    if (!name) {
      setNote("A marker needs a name.");
      return;
    }
    commit((timeline) => renameMarker(timeline, markerId, name));
    setNote(`Renamed the marker to "${name}".`);
  }

  function commit(change: (timeline: Timeline) => Timeline) {
    onUpdate((current) => {
      const next = change(current.timeline);
      return next === current.timeline ? current : { ...current, timeline: next };
    });
  }

  /** Selects one clip and clears any extra selection. */
  function selectOnly(id: string | null) {
    setSelectedId(id);
    setAlsoSelected([]);
  }

  /** Shift-click or Ctrl-click adds a clip to the selection, or takes it out again. */
  function selectClip(clipId: string, additive: boolean) {
    if (!additive || selectedId === null) {
      selectOnly(clipId);
      return;
    }
    if (clipId === selectedId) return;
    setAlsoSelected((prev) => (prev.includes(clipId) ? prev.filter((id) => id !== clipId) : [...prev, clipId]));
  }

  /** Snap points from the snap switches: clip edges, markers and the playhead. */
  function snapPoints(timeline: Timeline, excludeClipId: string = ""): number[] {
    const set = new Set<number>([0]);
    if (snapPlayhead) set.add(round2(timeRef.current));
    if (snapEdges) {
      for (const clip of timeline.clips) {
        if (clip.id === excludeClipId) continue;
        set.add(round2(clip.startSec));
        set.add(timelineClipEnd(clip));
      }
    }
    if (snapMarkers) {
      for (const marker of timeline.markers) set.add(round2(marker.atSec));
    }
    return [...set].sort((a, b) => a - b);
  }

  /** Time for a new clip at the playhead. Snaps to nearby edges when snapping is on. */
  function snapAtPlayhead(timeline: Timeline): number {
    const at = timeRef.current;
    if (!snapOn) return Math.max(0, round2(at));
    return snapTime(at, snapPoints(timeline), 0.15);
  }

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setLibError("");
    setNote("");
    setBusy(true);
    const newClips: ClipItem[] = [];
    const newMedia: ClipItem[] = [];
    const failed: string[] = [];
    const newUrls: Record<string, string> = {};
    for (const file of Array.from(fileList)) {
      const kind = mediaKindFromType(file.type, file.name);
      if (kind === "other") {
        failed.push(file.name);
        continue;
      }
      const isVideo = kind === "video";
      const used = isVideo ? project.clips.length + newClips.length : project.media.length + newMedia.length;
      if (used >= MAX_CLIPS) {
        failed.push(`${file.name} (library full)`);
        continue;
      }
      try {
        const id = makeId("clip");
        let length: number;
        if (kind === "image") {
          length = DEFAULT_IMAGE_SECONDS;
        } else {
          const probeUrl = URL.createObjectURL(file);
          try {
            length = round2(await probeBlobDuration(probeUrl, kind));
          } finally {
            URL.revokeObjectURL(probeUrl);
          }
        }
        if (!(length > 0)) throw new Error("No length");
        const item: ClipItem = {
          id,
          name: file.name.slice(0, 140),
          caption: "",
          duration: length,
          inSec: 0,
          outSec: length,
          size: file.size,
          type: file.type || (kind === "image" ? "image/png" : kind === "audio" ? "audio/mpeg" : "video/webm"),
        };
        const saved = await saveClipMedia(project.id, id, file);
        if (!saved) throw new Error("Storage full");
        if (isVideo) newClips.push(item);
        else newMedia.push(item);
        newUrls[id] = URL.createObjectURL(file);
      } catch {
        failed.push(file.name);
      }
    }
    const count = newClips.length + newMedia.length;
    if (count > 0) {
      onUpdate((current) => ({
        ...current,
        clips: newClips.reduce((list, item) => addLocalClip(list, item, item.id), current.clips),
        media: newMedia.reduce((list, item) => addLocalClip(list, item, item.id), current.media),
      }));
      setUrls((prev) => ({ ...prev, ...newUrls }));
      setNote(
        `Added ${count} ${count === 1 ? "file" : "files"} to the library.${
          failed.length ? ` Could not read: ${failed.join(", ")}.` : ""
        }`
      );
      void refreshStorage();
    } else {
      setLibError(
        failed.length
          ? `Could not read: ${failed.join(", ")}. Try video, audio or image files.`
          : "No files were added."
      );
    }
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  function addCatalogItem(item: CatalogItem) {
    const timeline = project.timeline;
    const preferred: TrackKind = item.kind === "audio" ? "audio" : item.kind === "image" ? "overlay" : "video";
    const fallback: TrackKind = item.kind === "image" ? "video" : preferred;
    const track =
      timeline.tracks.find((entry) => entry.kind === preferred && !entry.locked) ??
      timeline.tracks.find((entry) => entry.kind === fallback && !entry.locked) ??
      null;
    let next: Timeline;
    if (track) {
      const startSec = startFor(
        timeline,
        track.id,
        snapAtPlayhead(timeline),
        item.duration
      );
      next = addTimelineClip(timeline, {
        kind: item.kind,
        sourceId: item.id,
        name: item.name,
        duration: item.duration,
        startSec,
        trackId: track.id,
      });
    } else {
      next = addTimelineClip(timeline, {
        kind: item.kind,
        sourceId: item.id,
        name: item.name,
        duration: item.duration,
      });
    }
    if (next === timeline) {
      setNote("The timeline is full, or every track for this media is locked.");
      return;
    }
    const added = next.clips[next.clips.length - 1];
    onUpdate((current) => ({ ...current, timeline: next }));
    if (added) selectOnly(added.id);
    setNote(`Added "${item.name}" to the timeline.`);
  }

  function addTextClip() {
    const timeline = project.timeline;
    const track = timeline.tracks.find((entry) => entry.kind === "text" && !entry.locked) ?? null;
    const desired = snapAtPlayhead(timeline);
    const startSec = track ? startFor(timeline, track.id, desired, DEFAULT_TEXT_SECONDS) : desired;
    const next = addTimelineClip(timeline, {
      kind: "text",
      text: "New title",
      name: "New title",
      duration: DEFAULT_TEXT_SECONDS,
      startSec,
      trackId: track?.id,
    });
    if (next === timeline) {
      setNote("The timeline is full, or the text track is locked.");
      return;
    }
    const added = next.clips[next.clips.length - 1];
    onUpdate((current) => ({ ...current, timeline: next }));
    if (added) selectOnly(added.id);
    setNote("Added a text clip. Edit the words in the inspector.");
  }

  function addShapeClip() {
    let timeline = project.timeline;
    let track = timeline.tracks.find((entry) => entry.kind === "overlay" && !entry.locked) ?? null;
    if (!track && !timeline.tracks.some((entry) => entry.kind === "overlay") && timeline.tracks.length < MAX_TRACKS) {
      timeline = addTrack(timeline, "overlay");
      track = timeline.tracks.find((entry) => entry.kind === "overlay" && !entry.locked) ?? null;
    }
    const desired = snapAtPlayhead(timeline);
    const length = DEFAULT_IMAGE_SECONDS;
    const startSec = track ? startFor(timeline, track.id, desired, length) : desired;
    let next = addTimelineClip(timeline, {
      kind: "shape",
      name: "Box shape",
      duration: length,
      startSec,
      trackId: track?.id,
    });
    if (next === timeline) {
      setNote("The timeline is full, or every overlay and video track is locked.");
      return;
    }
    const added = next.clips[next.clips.length - 1];
    if (added) {
      next = setTimelineClipTransform(next, added.id, { y: 0.28 });
      selectOnly(added.id);
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote("Added a shape. Pick the shape and colour in the inspector.");
  }

  /** Finds an unlocked text or captions track for a new text clip. */
  function textTrackFor(timeline: Timeline, trackId?: string, preferCaptions = false): TimelineTrack | null {
    const kinds: TrackKind[] = ["text", "captions"];
    const chosen = trackId
      ? timeline.tracks.find((entry) => entry.id === trackId && !entry.locked && kinds.includes(entry.kind))
      : undefined;
    if (chosen) return chosen;
    const primary = preferCaptions ? "captions" : "text";
    const secondary = preferCaptions ? "text" : "captions";
    return (
      timeline.tracks.find((entry) => entry.kind === primary && !entry.locked) ??
      timeline.tracks.find((entry) => entry.kind === secondary && !entry.locked) ??
      null
    );
  }

  function addPresetText(presetId: string, trackId?: string, atSec?: number) {
    const timeline = project.timeline;
    const preset = presetId === "blank" ? undefined : TEXT_PRESETS.find((entry) => entry.id === presetId);
    if (presetId !== "blank" && !preset) return;
    const track = textTrackFor(timeline, trackId);
    const desired = atSec !== undefined ? round2(Math.max(0, atSec)) : snapAtPlayhead(timeline);
    const startSec = track ? startFor(timeline, track.id, desired, DEFAULT_TEXT_SECONDS) : desired;
    const words = !preset ? "New title" : preset.id === "caption" ? "New caption" : preset.id === "lower" ? "Name here" : "New title";
    let next = addTimelineClip(timeline, {
      kind: "text",
      text: words,
      name: preset?.label ?? "New title",
      duration: DEFAULT_TEXT_SECONDS,
      startSec,
      trackId: track?.id,
    });
    if (next === timeline) {
      setNote("The timeline is full, or the text track is locked.");
      return;
    }
    const added = next.clips[next.clips.length - 1];
    if (added) {
      if (preset) next = setTimelineClipTextStyle(next, added.id, preset.style);
      selectOnly(added.id);
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote(
      preset
        ? `Added a ${preset.label.toLowerCase()} text clip at ${formatTimecode(startSec)}.`
        : `Added a text clip at ${formatTimecode(startSec)}. Edit the words in the inspector.`
    );
  }

  function addCaptionClip(trackId?: string, atSec?: number) {
    let timeline = project.timeline;
    let track = textTrackFor(timeline, trackId, true);
    if (!track && !timeline.tracks.some((entry) => entry.kind === "captions") && timeline.tracks.length < MAX_TRACKS) {
      timeline = addTrack(timeline, "captions");
      track = timeline.tracks.find((entry) => entry.kind === "captions" && !entry.locked) ?? null;
    }
    const desired = atSec !== undefined ? round2(Math.max(0, atSec)) : snapAtPlayhead(timeline);
    const startSec = track ? startFor(timeline, track.id, desired, DEFAULT_TEXT_SECONDS) : desired;
    let next = addTimelineClip(timeline, {
      kind: "text",
      text: "New caption",
      name: "Caption",
      duration: DEFAULT_TEXT_SECONDS,
      startSec,
      trackId: track?.id,
    });
    if (next === timeline) {
      setNote("The timeline is full, or the text track is locked.");
      return;
    }
    const added = next.clips[next.clips.length - 1];
    if (added) {
      next = setTimelineClipTextStyle(next, added.id, TEXT_PRESETS.find((entry) => entry.id === "caption")?.style ?? {});
      selectOnly(added.id);
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote("Added a caption clip. Type the words in the inspector.");
  }

  function addStickerClip(emoji: string = "⭐", trackId?: string, atSec?: number) {
    const timeline = project.timeline;
    const track = textTrackFor(timeline, trackId);
    const desired = atSec !== undefined ? round2(Math.max(0, atSec)) : snapAtPlayhead(timeline);
    const startSec = track ? startFor(timeline, track.id, desired, DEFAULT_TEXT_SECONDS) : desired;
    let next = addTimelineClip(timeline, {
      kind: "text",
      text: emoji,
      name: "Sticker",
      duration: DEFAULT_TEXT_SECONDS,
      startSec,
      trackId: track?.id,
    });
    if (next === timeline) {
      setNote("The timeline is full, or the text track is locked.");
      return;
    }
    const added = next.clips[next.clips.length - 1];
    if (added) {
      next = setTimelineClipTextStyle(next, added.id, {
        size: 18,
        weight: 700,
        align: "center",
        position: "middle",
        background: false,
        color: "#f6faff",
      });
      selectOnly(added.id);
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote("Added a sticker. Type any emoji or word in the text box to change it.");
  }

  function addMediaDrop(item: CatalogItem, trackId: string, atSec: number) {
    const timeline = project.timeline;
    const track = timeline.tracks.find((entry) => entry.id === trackId);
    if (!track || track.locked) {
      setNote("Drop media on an unlocked track.");
      return;
    }
    const allowed = allowedTrackKinds(item.kind);
    if (!allowed.includes(track.kind)) {
      setNote(
        `"${item.name}" does not fit on a ${TRACK_KIND_LABELS[track.kind]} track. Use ${allowed
          .map((kind) => TRACK_KIND_LABELS[kind])
          .join(" or ")}.`
      );
      return;
    }
    const startSec = startFor(timeline, track.id, round2(Math.max(0, atSec)), item.duration);
    const next = addTimelineClip(timeline, {
      kind: item.kind,
      sourceId: item.id,
      name: item.name,
      duration: item.duration,
      startSec,
      trackId: track.id,
    });
    if (next === timeline) {
      setNote("The timeline is full, or the track is locked.");
      return;
    }
    const added = next.clips[next.clips.length - 1];
    onUpdate((current) => ({ ...current, timeline: next }));
    if (added) selectOnly(added.id);
    setNote(`Placed "${item.name}" on the ${TRACK_KIND_LABELS[track.kind]} track at ${formatTimecode(startSec)}.`);
  }

  /** Applies a library transition, animation, picture effect, or filter to a clip. */
  function applyAssetToClip(asset: "transition" | "effect" | "fx" | "look", id: string, clipId?: string) {
    const timeline = project.timeline;
    const clip = timeline.clips.find((entry) => entry.id === (clipId ?? selectedId));
    if (!clip) {
      setNote("Select a clip on the timeline first, then click the asset again.");
      return;
    }
    const track = timeline.tracks.find((entry) => entry.id === clip.trackId);
    if (track?.locked) {
      setNote("This track is locked. Unlock it to change the clip.");
      return;
    }
    if (asset === "transition") {
      if (clip.kind !== "video" && clip.kind !== "image") {
        setNote("Transitions need a video or image clip.");
        return;
      }
      if (!isTransitionKind(id)) return;
      commit((current) => setTimelineClipTransition(current, clip.id, { type: id }));
      setNote(`Applied the "${transitionLabel(id)}" transition to "${clip.name}".`);
    } else if (asset === "effect") {
      if (id !== "" && !CLIP_EFFECTS.some((entry) => entry.id === id)) return;
      commit((current) => setTimelineClipEffect(current, clip.id, id));
      const label = id === "" ? "No animation" : (CLIP_EFFECTS.find((entry) => entry.id === id)?.label ?? id);
      setNote(id === "" ? `Removed the animation from "${clip.name}".` : `Applied the ${label} animation to "${clip.name}".`);
    } else if (asset === "fx") {
      if (clip.kind !== "video" && clip.kind !== "image") {
        setNote("Picture effects need a video or image clip.");
        return;
      }
      if (id !== "" && !CLIP_FX.some((entry) => entry.id === id)) return;
      commit((current) => setTimelineClipFx(current, clip.id, { fx: id }));
      const label = id === "" ? "No picture effect" : (CLIP_FX.find((entry) => entry.id === id)?.label ?? id);
      setNote(id === "" ? `Removed the picture effect from "${clip.name}".` : `Applied the ${label} effect to "${clip.name}".`);
    } else {
      if (clip.kind === "audio") {
        setNote("Filters need a video, image, text, or shape clip.");
        return;
      }
      if (!CLIP_LOOKS.some((entry) => entry.id === id)) return;
      commit((current) => setTimelineClipLook(current, clip.id, id));
      const label = id === "" ? "None" : (CLIP_LOOKS.find((entry) => entry.id === id)?.label ?? id);
      setNote(id === "" ? `Removed the filter from "${clip.name}".` : `Applied the ${label} filter to "${clip.name}".`);
    }
    const inside = timeRef.current >= clip.startSec && timeRef.current < clip.startSec + timelineClipLength(clip);
    if (!inside) {
      engineRef.current?.pause();
      seekTo(clip.startSec);
    }
  }

  function handleLaneDragOver(event: ReactDragEvent<HTMLDivElement>) {
    if (Array.from(event.dataTransfer.types ?? []).includes(LIBRARY_DRAG_TYPE)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    }
  }

  function handleLaneDrop(event: ReactDragEvent<HTMLDivElement>, trackId: string) {
    const raw = event.dataTransfer.getData(LIBRARY_DRAG_TYPE);
    if (!raw) return;
    let payload: LibraryDragPayload;
    try {
      payload = JSON.parse(raw) as LibraryDragPayload;
    } catch {
      return;
    }
    event.preventDefault();
    const timeline = project.timeline;
    const track = timeline.tracks.find((entry) => entry.id === trackId);
    if (!track) return;
    if (track.locked) {
      setNote("This track is locked. Unlock it to add clips.");
      return;
    }
    const lane = event.currentTarget;
    const rect = lane.getBoundingClientRect();
    const atSec = round2(Math.max(0, (event.clientX - rect.left) / pxPerSec));
    const asset = payload.asset as StudioAssetKind;
    if (asset === "media") {
      const item = catalog.find((entry) => entry.id === payload.id);
      if (item) addMediaDrop(item, trackId, atSec);
      return;
    }
    if (asset === "text") {
      addPresetText(payload.id, trackId, atSec);
      return;
    }
    if (asset === "caption") {
      addCaptionClip(trackId, atSec);
      return;
    }
    if (asset === "sticker") {
      addStickerClip(payload.id, trackId, atSec);
      return;
    }
    if (asset === "transition" || asset === "effect" || asset === "fx" || asset === "look") {
      const hit = clipsOnTrack(timeline, trackId).find(
        (clip) => atSec >= clip.startSec && atSec < clip.startSec + timelineClipLength(clip)
      );
      if (!hit) {
        setNote("Drop this asset on a clip, or select a clip and click the asset.");
        return;
      }
      applyAssetToClip(asset, payload.id, hit.id);
    }
  }

  function addKeyframeAtPlayhead() {
    if (!selected) return;
    const colorKey = kfProperty === "textColor";
    const value = colorKey ? 0 : Number(kfValue);
    if (!colorKey && !Number.isFinite(value)) {
      setNote("Type a number for the keyframe value first.");
      return;
    }
    const atSec = round2(Math.max(0, time - selected.startSec));
    commit((timeline) =>
      addKeyframe(timeline, selected.id, { property: kfProperty, atSec, value, ...(colorKey ? { color: kfColor } : {}) })
    );
    setNote(`Added a ${PROPERTY_RANGES[kfProperty].label.toLowerCase()} keyframe at ${formatTimecode(time)}.`);
  }

  function applyKeyframeEaseToSelected(ease: KeyframeEase) {
    if (!selected || !kfSelected) {
      setNote("Select a keyframe first.");
      return;
    }
    commit((timeline) => setKeyframeEase(timeline, selected.id, kfSelected.id, ease));
  }

  function updateSelectedBezier(index: number, raw: string) {
    if (!selected || !kfSelected) return;
    const number = Number(raw);
    if (!Number.isFinite(number)) return;
    const current = (kfSelected.bezier ? [...kfSelected.bezier] : [...DEFAULT_BEZIER]) as BezierCurve;
    current[index] = index === 0 || index === 2 ? Math.min(1, Math.max(0, number)) : Math.min(2, Math.max(-1, number));
    commit((timeline) => updateKeyframe(timeline, selected.id, kfSelected.id, { ease: "bezier", bezier: current }));
  }

  function removeSelectedKeyframe() {
    if (!selected || !kfSelected) {
      setNote("Select a keyframe first.");
      return;
    }
    commit((timeline) => removeKeyframe(timeline, selected.id, kfSelected.id));
    setKfSelectedId(null);
    setNote("Removed the keyframe.");
  }

  function copySelectedKeyframe() {
    if (!selected || !kfSelected) {
      setNote("Select a keyframe first.");
      return;
    }
    const copied: KeyframeCopy = {
      property: kfSelected.property,
      value: kfSelected.value,
      ease: kfSelected.ease,
      ...(kfSelected.bezier ? { bezier: [...kfSelected.bezier] as BezierCurve } : {}),
      ...(kfSelected.color ? { color: kfSelected.color } : {}),
    };
    kfClipboardRef.current = copied;
    setKfClipboardLabel(PROPERTY_RANGES[kfSelected.property].label);
    setNote("Copied the keyframe. Move the playhead, then paste it.");
  }

  function pasteKeyframeAtPlayhead() {
    const copied = kfClipboardRef.current;
    if (!selected || !copied) {
      setNote("Copy a keyframe first.");
      return;
    }
    if (!kfPropertyAllowed(copied.property, selected)) {
      setNote("That keyframe does not fit this clip.");
      return;
    }
    const atSec = round2(Math.max(0, timeRef.current - selected.startSec));
    commit((timeline) => pasteKeyframe(timeline, selected.id, copied, atSec));
    if (copied.property !== kfProperty) setKfProperty(copied.property);
    setNote(`Pasted the ${PROPERTY_RANGES[copied.property].label.toLowerCase()} keyframe at ${formatTimecode(selected.startSec + atSec)}.`);
  }

  function duplicateSelectedKeyframe() {
    if (!selected || !kfSelected) {
      setNote("Select a keyframe first.");
      return;
    }
    const length = timelineClipLength(selected);
    const local = timeRef.current - selected.startSec;
    const atPlayhead = local >= 0 && local <= length ? round2(local) : undefined;
    commit((timeline) => duplicateKeyframe(timeline, selected.id, kfSelected.id, atPlayhead));
    setNote("Duplicated the keyframe.");
  }

  function jumpKeyframe(direction: -1 | 1) {
    if (!selected) return;
    const local = Math.max(0, timeRef.current - selected.startSec);
    const target = neighborKeyframe(selected, kfProperty, local, direction);
    if (!target) {
      setNote(direction < 0 ? "No earlier keyframe for this property." : "No later keyframe for this property.");
      return;
    }
    seekTo(round2(selected.startSec + target.atSec));
    setKfSelectedId(target.id);
  }

  function moveGraphKeyframe(id: string, atSec: number, value: number) {
    if (!selected) return;
    commit((timeline) => updateKeyframe(timeline, selected.id, id, { atSec, value }));
  }

  function changeGraphBezier(id: string, bezier: BezierCurve) {
    if (!selected) return;
    commit((timeline) => updateKeyframe(timeline, selected.id, id, { ease: "bezier", bezier }));
  }

  function applyKeyframePresetToClip(presetId: string) {
    if (!selected) return;
    const next = applyKeyframePreset(project.timeline, selected.id, presetId);
    if (next === project.timeline) {
      setNote("That preset does not fit this clip.");
      return;
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote("Keyframe preset applied. Move the playhead to see the move.");
  }

  function addTemplateClips() {
    const before = project.timeline;
    const next = addTimelineTemplate(before, templateId, round2(timeRef.current));
    if (next === before) {
      setNote("The timeline is full, or the tracks the template needs are locked. Pick another template.");
      return;
    }
    const added = next.clips.length - before.clips.length;
    const label = TIMELINE_TEMPLATES.find((entry) => entry.id === templateId)?.label ?? "template";
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote(`Added ${added} ${added === 1 ? "clip" : "clips"} from ${label} at ${formatTimecode(timeRef.current)}.`);
  }

  function removeMediaItem(id: string) {
    const item = project.media.find((entry) => entry.id === id);
    if (!item) return;
    const used = project.timeline.clips.some((clip) => clip.sourceId === id);
    onUpdate((current) => ({
      ...current,
      media: current.media.filter((entry) => entry.id !== id),
      timeline: { ...current.timeline, clips: current.timeline.clips.filter((clip) => clip.sourceId !== id) },
    }));
    void deleteClipMedia(project.id, id);
    void refreshStorage();
    setNote(`Removed "${item.name}"${used ? " and its timeline clips" : ""} from the project.`);
  }

  function addTrackOfKind(kind: TrackKind) {
    const timeline = project.timeline;
    const next = addTrack(timeline, kind);
    if (next === timeline) {
      setNote(`A timeline can hold up to ${MAX_TRACKS} tracks.`);
      return;
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote(`Added a ${TRACK_KIND_LABELS[kind].toLowerCase()} track.`);
  }

  function toggleTrackFlag(trackId: string, flag: "locked" | "muted" | "hidden" | "solo" | "collapsed") {
    commit((timeline) => {
      const track = timeline.tracks.find((entry) => entry.id === trackId);
      if (!track) return timeline;
      return updateTrack(timeline, trackId, { [flag]: !track[flag] });
    });
  }

  function removeEmptyTrack(trackId: string) {
    commit((timeline) => removeTrack(timeline, trackId));
  }

  /** Sets a track volume or opacity from a percent value. */
  function setTrackLevel(trackId: string, field: "volume" | "opacity", percent: number) {
    if (!Number.isFinite(percent)) return;
    const value = Math.max(0, Math.min(100, percent)) / 100;
    commit((timeline) => updateTrack(timeline, trackId, { [field]: value }));
  }

  function setTrackColor(trackId: string, color: string) {
    commit((timeline) => updateTrack(timeline, trackId, { color }));
  }

  /** Copies a track and its clips. */
  function duplicateTrackById(trackId: string) {
    const track = project.timeline.tracks.find((entry) => entry.id === trackId);
    if (!track) return;
    const before = project.timeline;
    const next = duplicateTrack(before, trackId);
    if (next === before) {
      setNote(`A timeline can hold up to ${MAX_TRACKS} tracks.`);
      return;
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote(`Duplicated "${track.name}" with its clips.`);
  }

  /** Deletes a track and the clips on it. */
  function deleteTrackById(trackId: string) {
    const track = project.timeline.tracks.find((entry) => entry.id === trackId);
    if (!track) return;
    const before = project.timeline;
    const next = removeTrack(before, trackId);
    if (next === before) {
      setNote("A timeline needs at least one track.");
      return;
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    if (selected && !next.clips.some((clip) => clip.id === selected.id)) selectOnly(null);
    setNote(`Deleted track "${track.name}" and its clips.`);
  }

  /** Selects every clip on one track. */
  function selectClipsOnTrack(trackId: string) {
    const track = project.timeline.tracks.find((entry) => entry.id === trackId);
    if (!track) return;
    const clips = clipsOnTrack(project.timeline, trackId).sort((a, b) => a.startSec - b.startSec);
    if (clips.length === 0) {
      setNote(`"${track.name}" has no clips to select.`);
      return;
    }
    setSelectedId(clips[0].id);
    setAlsoSelected(clips.slice(1).map((clip) => clip.id));
    setNote(`Selected ${clips.length} ${clips.length === 1 ? "clip" : "clips"} on "${track.name}".`);
  }

  /** Removes every clip on a track. */
  function clearClipsOnTrack(trackId: string) {
    const track = project.timeline.tracks.find((entry) => entry.id === trackId);
    if (!track) return;
    const before = project.timeline;
    const next = clearTrackClips(before, trackId);
    if (next === before) {
      setNote(track.locked ? `"${track.name}" is locked. Unlock it first.` : `"${track.name}" has no clips to remove.`);
      return;
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    setSelectedId(null);
    setAlsoSelected([]);
    setNote(`Removed all clips from "${track.name}".`);
  }

  /** Groups a track with the track above it, or takes the two out of their group. */
  function groupTrackWithAbove(trackId: string) {
    const track = project.timeline.tracks.find((entry) => entry.id === trackId);
    if (!track) return;
    const before = project.timeline;
    const next = toggleTrackGroupWithAbove(before, trackId);
    if (next === before) {
      setNote("To group a track, use the Group button on a track below another track.");
      return;
    }
    const grouped = next.tracks.find((entry) => entry.id === trackId)?.group !== "";
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote(grouped ? `Grouped "${track.name}" with the track above it.` : `Took "${track.name}" out of its group.`);
  }

  /** Sets the zoom so the selected clips, or the selected section, fill the timeline view. */
  function zoomToSelection() {
    const chosen = rangeSel
      ? []
      : project.timeline.clips.filter((clip) => allSelectedIds.includes(clip.id));
    let start = 0;
    let end = 0;
    if (rangeSel) {
      start = rangeSel.startSec;
      end = rangeSel.endSec;
    } else if (chosen.length > 0) {
      start = Math.min(...chosen.map((clip) => clip.startSec));
      end = Math.max(...chosen.map((clip) => clip.startSec + timelineClipLength(clip)));
    }
    if (end <= start) {
      setNote("Select a clip or drag a section on the ruler first. Zoom to selection needs a selection.");
      return;
    }
    const el = timelineScrollRef.current;
    const viewWidth = el ? el.clientWidth : 960;
    const usable = Math.max(160, viewWidth - TRACK_HEADER_WIDTH - 32);
    const px = Math.max(24, Math.min(200, Math.round(usable / (Math.max(0.5, end - start) + 1) / 4) * 4));
    setPxPerSec(px);
    window.requestAnimationFrame(() => {
      const node = timelineScrollRef.current;
      if (node) node.scrollLeft = Math.max(0, start * px - 16);
    });
    setNote(`Zoomed to the selection: ${formatTimecode(start)} to ${formatTimecode(end)}.`);
  }

  function startRenameTrack(track: TimelineTrack) {
    setTrackNoteEdit(null);
    setTrackNoteTip(null);
    setTrackNameEdit({ id: track.id, draft: track.name });
  }

  function saveTrackName(trackId: string, draft: string, original: string) {
    setTrackNameEdit(null);
    const name = draft.replace(/\s+/g, " ").trim();
    if (!name) {
      setNote("A track needs a name.");
      return;
    }
    if (name === original) return;
    commit((timeline) => {
      const current = timeline.tracks.find((track) => track.id === trackId);
      if (!current || current.name === name) return timeline;
      return updateTrack(timeline, trackId, { name });
    });
    setNote(`Renamed the track to "${name}".`);
  }

  function openTrackNote(track: TimelineTrack, button: HTMLElement) {
    setTrackNoteTip(null);
    setTrackNameEdit(null);
    const rect = button.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left, Math.max(8, window.innerWidth - 280)));
    const top = Math.max(8, Math.min(rect.bottom + 6, Math.max(8, window.innerHeight - 230)));
    setTrackNoteEdit({ id: track.id, draft: track.note, left, top });
  }

  function saveTrackNote(track: TimelineTrack, draft: string) {
    setTrackNoteEdit(null);
    const note = draft.replace(/\r\n?/g, "\n").trim().slice(0, MAX_TRACK_NOTE);
    if (note === track.note) return;
    commit((timeline) => updateTrack(timeline, track.id, { note }));
    setNote(note ? `Saved the note for "${track.name}".` : `Removed the note for "${track.name}".`);
  }

  function clearTrackNote(track: TimelineTrack) {
    setTrackNoteEdit(null);
    if (!track.note) return;
    commit((timeline) => updateTrack(timeline, track.id, { note: "" }));
    setNote(`Removed the note for "${track.name}".`);
  }

  function showTrackNoteTip(track: TimelineTrack, button: HTMLElement) {
    if (!track.note) return;
    if (trackNoteEdit && trackNoteEdit.id === track.id) return;
    const rect = button.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left, Math.max(8, window.innerWidth - 236)));
    setTrackNoteTip({ id: track.id, text: track.note, left, top: rect.bottom + 6 });
  }

  function hideTrackNoteTip(trackId: string) {
    setTrackNoteTip((current) => (current && current.id === trackId ? null : current));
  }

  /** The next unlocked track in a direction that accepts the clip kind. */
  function clipTrackTarget(clip: TimelineClip, direction: -1 | 1): string | null {
    const tracks = project.timeline.tracks;
    const index = tracks.findIndex((track) => track.id === clip.trackId);
    if (index < 0) return null;
    const allowed = allowedTrackKinds(clip.kind);
    for (let i = index + direction; i >= 0 && i < tracks.length; i += direction) {
      const track = tracks[i];
      if (!track.locked && allowed.includes(track.kind)) return track.id;
    }
    return null;
  }

  /** Moves a clip to the next track above or below it, at the same time. */
  function moveClipAcrossTracks(clip: TimelineClip, direction: -1 | 1) {
    const current = project.timeline.tracks.find((track) => track.id === clip.trackId);
    if (current?.locked) return;
    const targetId = clipTrackTarget(clip, direction);
    if (!targetId) {
      setNote("No matching unlocked track in that direction.");
      return;
    }
    const target = project.timeline.tracks.find((track) => track.id === targetId);
    commit((timeline) => moveTimelineClip(timeline, clip.id, { trackId: targetId }));
    setNote(`Moved "${clip.name}" to ${target?.name ?? "the next track"}.`);
  }

  function moveSelectedAcrossTracks(direction: -1 | 1) {
    if (!selected || locked) return;
    moveClipAcrossTracks(selected, direction);
  }

  /** Moves a track one place up or down in the track list. */
  function moveTrackBy(trackId: string, direction: -1 | 1) {
    const track = project.timeline.tracks.find((entry) => entry.id === trackId);
    if (!track) return;
    const next = moveTrack(project.timeline, trackId, direction);
    if (next === project.timeline) return;
    onUpdate((current) => ({ ...current, timeline: moveTrack(current.timeline, trackId, direction) }));
    setNote(`Moved ${track.name} ${direction < 0 ? "up" : "down"}.`);
  }

  /** Finds the unlocked track under the pointer that accepts the dragged clip. */
  function dropTrackFor(info: DragInfo, clientY: number): string {
    const clip = projectRef.current.timeline.clips.find((entry) => entry.id === info.id);
    if (!clip) return info.trackId;
    const allowed = allowedTrackKinds(clip.kind);
    const lanes = Array.from(document.querySelectorAll<HTMLElement>("[data-track-lane]"));
    for (const lane of lanes) {
      const rect = lane.getBoundingClientRect();
      if (clientY < rect.top || clientY > rect.bottom) continue;
      const id = lane.getAttribute("data-track-lane") ?? info.trackId;
      if (id === info.trackId) return info.trackId;
      const target = projectRef.current.timeline.tracks.find((track) => track.id === id);
      if (!target || target.locked || !allowed.includes(target.kind)) return info.trackId;
      return target.id;
    }
    return info.trackId;
  }

  function dragPreview(info: DragInfo, deltaSec: number): { startSec: number; inSec: number; outSec: number; lengthSec: number } {
    let startSec = info.origStart;
    let inSec = info.origIn;
    let outSec = info.origOut;
    const speed = Math.max(0.25, info.speed);
    if (info.mode === "move") {
      const free = Math.max(0, info.origStart + deltaSec);
      startSec = snapOn
        ? snapTime(free, snapPoints(project.timeline, info.id), 8 / info.pps)
        : free;
    } else if (info.mode === "trim-start") {
      let nextIn = info.origIn + deltaSec * speed;
      nextIn = Math.min(Math.max(nextIn, 0), info.origOut - 0.1);
      let shift = (nextIn - info.origIn) / speed;
      if (info.origStart + shift < 0) shift = -info.origStart;
      startSec = Math.max(0, info.origStart + shift);
      inSec = info.origIn + shift * speed;
    } else if (info.mode === "slip") {
      const span = info.origOut - info.origIn;
      const maxIn = Math.max(0, info.maxDuration - span);
      inSec = Math.min(Math.max(info.origIn + deltaSec * speed, 0), maxIn);
      outSec = inSec + span;
    } else if (info.mode === "slide") {
      startSec = Math.max(0, info.origStart + deltaSec);
    } else {
      outSec = Math.min(Math.max(info.origOut + deltaSec * speed, info.origIn + 0.1), info.maxDuration);
    }
    const lengthSec =
      info.mode === "slip" || info.mode === "slide"
        ? info.origLen
        : Math.max(0.1, round2(((outSec - inSec) / speed) * info.repeat + info.holdSec));
    return { startSec: Math.max(0, round2(startSec)), inSec: round2(inSec), outSec: round2(outSec), lengthSec };
  }

  function dragPreviews(info: DragInfo, deltaSec: number, trackId: string = info.trackId): DragPreview[] {
    const preview = dragPreview(info, deltaSec);
    const list: DragPreview[] = [{ id: info.id, startSec: preview.startSec, lengthSec: preview.lengthSec, trackId }];
    if (info.mode === "move" && info.others.length > 0) {
      const shift = preview.startSec - info.origStart;
      for (const other of info.others) {
        list.push({
          id: other.id,
          startSec: Math.max(0, round2(other.origStart + shift)),
          lengthSec: other.lengthSec,
        });
      }
    }
    if (info.mode === "slide") {
      const shift = preview.startSec - info.origStart;
      if (info.slidePrev) {
        list.push({
          id: info.slidePrev.id,
          startSec: info.slidePrev.startSec,
          lengthSec: Math.max(0.1, round2(info.slidePrev.lengthSec + shift)),
        });
      }
      if (info.slideNext) {
        list.push({
          id: info.slideNext.id,
          startSec: round2(info.slideNext.startSec + shift),
          lengthSec: Math.max(0.1, round2(info.slideNext.lengthSec - shift)),
        });
      }
    }
    return list;
  }

  function rollPreviews(info: RollInfo, boundary: number): DragPreview[] {
    const at = round2(Math.max(info.minAt, Math.min(info.maxAt, boundary)));
    return [
      { id: info.leftId, startSec: info.leftStart, lengthSec: Math.max(MIN_TIMELINE_CLIP, round2(at - info.leftStart)) },
      { id: info.rightId, startSec: at, lengthSec: Math.max(MIN_TIMELINE_CLIP, round2(info.rightEnd - at)) },
    ];
  }

  /** Starts a roll edit on the cut nearest the click: the left clip keeps its start, the right clip its end. */
  function beginRoll(event: ReactPointerEvent<HTMLElement>, clip: TimelineClip, clickSec: number) {
    const timeline = project.timeline;
    const track = timeline.tracks.find((entry) => entry.id === clip.trackId);
    if (track?.locked) return;
    if (event.button > 0) return;
    const simple = (item: TimelineClip) =>
      item.repeat > 1 || item.reverse || item.kind === "nest" || (item.kind === "video" && item.holdSec > 0);
    if (simple(clip)) {
      setNote("Roll edit cannot move the edge of this clip. Set Loops to 1 and turn Reverse off first.");
      return;
    }
    const prev = previousAdjacentClip(timeline, clip);
    const next = nextAdjacentClip(timeline, clip);
    const clipEnd = timelineClipEnd(clip);
    let left: TimelineClip | null = null;
    let right: TimelineClip | null = null;
    if (prev && next) {
      if (Math.abs(clickSec - clip.startSec) <= Math.abs(clickSec - clipEnd)) {
        left = prev;
        right = clip;
      } else {
        left = clip;
        right = next;
      }
    } else if (prev) {
      left = prev;
      right = clip;
    } else if (next) {
      left = clip;
      right = next;
    }
    if (!left || !right) {
      setNote("Roll edit needs two clips that touch. Move the clips together first.");
      return;
    }
    if (simple(left) || simple(right)) {
      setNote("Roll edit cannot move this cut. Set Loops to 1 and turn Reverse off on both clips first.");
      return;
    }
    const boundary = right.startSec;
    const leftDuration = catalog.find((item) => item.id === left.sourceId)?.duration ?? left.outSec + 10;
    const rightDuration = catalog.find((item) => item.id === right.sourceId)?.duration ?? right.outSec;
    const leftLimit = Math.max(left.outSec, leftDuration);
    const leftMaxLen = timelineClipLength({ ...left, outSec: leftLimit, holdSec: 0, repeat: 1 });
    const rightGrowth = right.inSec / Math.max(MIN_SPEED, right.speed);
    const minAt = Math.max(left.startSec + MIN_TIMELINE_CLIP, boundary - rightGrowth);
    const maxAt = Math.min(timelineClipEnd(right) - MIN_TIMELINE_CLIP, left.startSec + leftMaxLen);
    if (maxAt <= minAt) {
      setNote("There is no room to move this cut. Trim the clips first.");
      return;
    }
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // The drag still works while the pointer stays over the clip.
    }
    rollRef.current = {
      pointerId: event.pointerId,
      leftId: left.id,
      rightId: right.id,
      leftStart: left.startSec,
      rightStart: right.startSec,
      rightEnd: timelineClipEnd(right),
      boundary,
      startX: event.clientX,
      pps: pxPerSec,
      minAt,
      maxAt,
      leftDuration,
      rightDuration,
    };
    setDrag(rollPreviews(rollRef.current, boundary));
    setNote("Drag to move the edit point between the two clips.");
  }

  function beginDrag(event: ReactPointerEvent<HTMLElement>, clip: TimelineClip, mode: DragMode) {
    // The hand tool scrolls the timeline and the range tool drags on the lane. Let those handlers take the pointer.
    if (editTool === "hand" || editTool === "range") return;
    event.stopPropagation();
    const track = project.timeline.tracks.find((entry) => entry.id === clip.trackId);
    const rect = event.currentTarget.getBoundingClientRect();
    const clipEnd = timelineClipEnd(clip);
    const clickSec = Math.max(
      clip.startSec,
      Math.min(clipEnd, clip.startSec + (event.clientX - rect.left) / pxPerSec)
    );
    if (editTool === "marker") {
      addMarkerAtTime(clickSec);
      return;
    }
    if (editTool === "zoom") {
      zoomAtTime(clickSec, event.altKey || event.shiftKey, event.clientX);
      return;
    }
    if (editTool === "split") {
      const playheadInside = timeRef.current > clip.startSec + 0.05 && timeRef.current < clipEnd - 0.05;
      splitClipAt(clip, playheadInside ? timeRef.current : clickSec);
      return;
    }
    if (editTool === "razor") {
      splitClipAt(clip, clickSec);
      return;
    }
    if (editTool === "roll") {
      beginRoll(event, clip, clickSec);
      return;
    }
    if (editTool === "select" && multiSelectOn && mode === "move") {
      event.preventDefault();
      selectClip(clip.id, true);
      setNote("Multi-select is on. Click more clips to add them to the selection.");
      return;
    }
    if (mode === "move" && (event.shiftKey || event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      selectClip(clip.id, true);
      return;
    }
    let dragMode: DragMode = mode;
    if (mode === "move") {
      if (editTool === "slip") dragMode = "slip";
      else if (editTool === "slide") dragMode = "slide";
      else if (editTool === "trim" || editTool === "ripple") {
        dragMode = event.clientX - rect.left < rect.width / 2 ? "trim-start" : "trim-end";
      }
    }
    const wasInGroup = dragMode === "move" && allSelectedIds.includes(clip.id) && allSelectedIds.length > 1;
    if (dragMode === "move" && wasInGroup) {
      if (clip.id !== selectedId) {
        setSelectedId(clip.id);
        setAlsoSelected(allSelectedIds.filter((entry) => entry !== clip.id));
      }
    } else {
      selectOnly(clip.id);
    }
    if (track?.locked) return;
    if (event.button > 0) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // The drag still works while the pointer stays over the clip.
    }
    const source = catalog.find((item) => item.id === clip.sourceId);
    const partnerIds = new Set<string>(wasInGroup ? allSelectedIds.filter((id) => id !== clip.id) : []);
    for (const partner of clipsInGroup(project.timeline, clip)) {
      if (partner.id !== clip.id) partnerIds.add(partner.id);
    }
    const others = [...partnerIds]
      .map((id) => project.timeline.clips.find((entry) => entry.id === id))
      .filter((entry): entry is TimelineClip => {
        if (!entry) return false;
        const entryTrack = project.timeline.tracks.find((item) => item.id === entry.trackId);
        return Boolean(entryTrack && !entryTrack.locked);
      })
      .map((entry) => ({ id: entry.id, origStart: entry.startSec, lengthSec: timelineClipLength(entry) }));
    const neighborInfo = (entry: TimelineClip | null): SlideNeighbor | undefined =>
      entry
        ? {
            id: entry.id,
            startSec: entry.startSec,
            lengthSec: timelineClipLength(entry),
            duration: catalog.find((item) => item.id === entry.sourceId)?.duration ?? entry.outSec + 10,
          }
        : undefined;
    const prevSlide =
      dragMode === "slide"
        ? project.timeline.clips.find(
            (entry) =>
              entry.id !== clip.id && entry.trackId === clip.trackId && Math.abs(timelineClipEnd(entry) - clip.startSec) <= 0.06
          ) ?? null
        : null;
    const nextSlide =
      dragMode === "slide"
        ? project.timeline.clips.find(
            (entry) => entry.id !== clip.id && entry.trackId === clip.trackId && Math.abs(entry.startSec - clipEnd) <= 0.06
          ) ?? null
        : null;
    dragRef.current = {
      id: clip.id,
      mode: dragMode,
      pointerId: event.pointerId,
      startX: event.clientX,
      pps: pxPerSec,
      origStart: clip.startSec,
      origIn: clip.inSec,
      origOut: clip.outSec,
      origLen: timelineClipLength(clip),
      speed: clip.speed,
      repeat: Math.max(1, clip.repeat || 1),
      holdSec: clip.kind === "video" ? Math.max(0, clip.holdSec || 0) : 0,
      maxDuration:
        clip.kind === "text" || clip.kind === "shape" ? Math.max(clip.outSec, 3600) : source?.duration ?? clip.outSec,
      trackId: clip.trackId,
      others,
      slidePrev: neighborInfo(prevSlide),
      slideNext: neighborInfo(nextSlide),
    };
    setDrag(dragPreviews(dragRef.current, 0));
  }

  function moveDrag(event: ReactPointerEvent<HTMLElement>) {
    const roll = rollRef.current;
    if (roll && roll.pointerId === event.pointerId) {
      setDrag(rollPreviews(roll, roll.boundary + (event.clientX - roll.startX) / roll.pps));
      return;
    }
    const info = dragRef.current;
    if (!info || info.pointerId !== event.pointerId) return;
    const targetTrack = info.mode === "move" ? dropTrackFor(info, event.clientY) : info.trackId;
    setDrag(dragPreviews(info, (event.clientX - info.startX) / info.pps, targetTrack));
  }

  function endDrag(event: ReactPointerEvent<HTMLElement>) {
    const roll = rollRef.current;
    if (roll && roll.pointerId === event.pointerId) {
      rollRef.current = null;
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // The pointer capture may already be gone.
      }
      const at = round2(
        Math.max(roll.minAt, Math.min(roll.maxAt, roll.boundary + (event.clientX - roll.startX) / roll.pps))
      );
      setDrag(null);
      if (Math.abs(at - roll.boundary) < 0.01) return;
      commit((timeline) =>
        rollTimelineEdit(timeline, roll.leftId, roll.rightId, at, {
          leftDuration: roll.leftDuration,
          rightDuration: roll.rightDuration,
        })
      );
      setNote(`Roll edit: moved the edit point to ${formatTimecode(at)}.`);
      return;
    }
    const info = dragRef.current;
    if (!info || info.pointerId !== event.pointerId) return;
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // The pointer capture may already be gone.
    }
    const preview = dragPreview(info, (event.clientX - info.startX) / info.pps);
    const targetTrackId = info.mode === "move" ? dropTrackFor(info, event.clientY) : info.trackId;
    const previews = dragPreviews(info, (event.clientX - info.startX) / info.pps, targetTrackId);
    setDrag(null);
    if (info.mode === "move") {
      if (preview.startSec === info.origStart && targetTrackId === info.trackId) return;
      const targetName =
        projectRef.current.timeline.tracks.find((track) => track.id === targetTrackId)?.name ?? "the next track";
      commit((timeline) => {
        let next = moveTimelineClip(timeline, info.id, { startSec: preview.startSec, trackId: targetTrackId });
        for (const other of info.others) {
          const target = previews.find((entry) => entry.id === other.id);
          if (target && target.startSec !== other.origStart) {
            next = moveTimelineClip(next, other.id, { startSec: target.startSec });
          }
        }
        if (magneticOn) next = closeTimelineGaps(next);
        return next;
      });
      if (targetTrackId !== info.trackId) setNote(`Moved clip to ${targetName}.`);
    } else if (info.mode === "slip") {
      const deltaSource = round2(preview.inSec - info.origIn);
      if (Math.abs(deltaSource) < 0.001) return;
      commit((timeline) => slipTimelineClip(timeline, info.id, deltaSource, info.maxDuration));
      setNote(
        `Slip edit: footage moved ${deltaSource > 0 ? "forward" : "back"} ${Math.abs(deltaSource).toFixed(2)} s inside the clip.`
      );
    } else if (info.mode === "slide") {
      if (preview.startSec === info.origStart) return;
      commit((timeline) =>
        slideTimelineClip(timeline, info.id, preview.startSec, { prevDuration: info.slidePrev?.duration })
      );
      setNote("Slide edit: the clip moved and the clips beside it changed length to stay joined.");
    } else {
      if (preview.inSec === info.origIn && preview.outSec === info.origOut) return;
      const ripple = editTool === "ripple";
      commit((timeline) =>
        ripple
          ? rippleTrimTimelineClip(
              timeline,
              info.id,
              { startSec: preview.startSec, inSec: preview.inSec, outSec: preview.outSec },
              info.maxDuration
            )
          : trimTimelineClip(
              timeline,
              info.id,
              { startSec: preview.startSec, inSec: preview.inSec, outSec: preview.outSec },
              info.maxDuration
            )
      );
      if (ripple) setNote("Ripple edit: trimmed the clip and moved the clips after it to close the gap.");
    }
  }

  /* Preview handles: drag to move, pull the corner to scale, turn the top handle to rotate. */
  function beginPreviewDrag(event: ReactPointerEvent<HTMLElement>, mode: PreviewHandleMode) {
    const clip = handleClip;
    if (!clip || locked) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    event.stopPropagation();
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // The drag still works while the pointer stays over the handle.
    }
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const centerX = rect.left + rect.width * (0.5 + clip.transform.x);
    const centerY = rect.top + rect.height * (0.5 + clip.transform.y);
    const dx = event.clientX - centerX;
    const dy = event.clientY - centerY;
    previewDragRef.current = {
      pointerId: event.pointerId,
      mode,
      clipId: clip.id,
      startTransform: {
        x: clip.transform.x,
        y: clip.transform.y,
        scale: clip.transform.scale,
        rotation: clip.transform.rotation,
      },
      startX: event.clientX,
      startY: event.clientY,
      width: rect.width,
      height: rect.height,
      centerX,
      centerY,
      startDistance: Math.max(8, Math.hypot(dx, dy)),
      startAngle: Math.atan2(dy, dx),
    };
  }

  function movePreviewDrag(event: ReactPointerEvent<HTMLElement>) {
    const info = previewDragRef.current;
    if (!info || info.pointerId !== event.pointerId) return;
    const start = info.startTransform;
    const current = projectRef.current.timeline.clips.find((clip) => clip.id === info.clipId);
    if (!current) return;
    if (info.mode === "move") {
      let nextX = Math.round((start.x + (event.clientX - info.startX) / info.width) * 100) / 100;
      let nextY = Math.round((start.y + (event.clientY - info.startY) / info.height) * 100) / 100;
      if (Math.abs(nextX) < 0.015) nextX = 0;
      if (Math.abs(nextY) < 0.015) nextY = 0;
      nextX = Math.max(-2, Math.min(2, nextX));
      nextY = Math.max(-2, Math.min(2, nextY));
      if (nextX === current.transform.x && nextY === current.transform.y) return;
      commit((timeline) => setTimelineClipTransform(timeline, info.clipId, { x: nextX, y: nextY }));
      return;
    }
    if (info.mode === "scale") {
      const distance = Math.hypot(event.clientX - info.centerX, event.clientY - info.centerY);
      let next = Math.round(start.scale * (distance / info.startDistance) * 100) / 100;
      if (Math.abs(next - 1) < 0.03) next = 1;
      next = Math.min(4, Math.max(0.1, next));
      if (next === current.transform.scale) return;
      commit((timeline) => setTimelineClipTransform(timeline, info.clipId, { scale: next }));
      return;
    }
    const angle = Math.atan2(event.clientY - info.centerY, event.clientX - info.centerX);
    let degrees = start.rotation + ((angle - info.startAngle) * 180) / Math.PI;
    degrees = Math.round(degrees / 5) * 5;
    for (const snap of [0, 90, -90, 180, -180]) {
      if (Math.abs(degrees - snap) <= 4) degrees = snap;
    }
    degrees = Math.max(-180, Math.min(180, degrees));
    if (degrees === current.transform.rotation) return;
    commit((timeline) => setTimelineClipTransform(timeline, info.clipId, { rotation: degrees }));
  }

  function endPreviewDrag(event: ReactPointerEvent<HTMLElement>) {
    const info = previewDragRef.current;
    if (!info || info.pointerId !== event.pointerId) return;
    previewDragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // The pointer capture may already be gone.
    }
  }

  /** Arrow keys move, scale or turn the clip from the preview handles. */
  function handlePreviewKey(event: React.KeyboardEvent<HTMLElement>, mode: PreviewHandleMode) {
    const clip = handleClip;
    if (!clip || locked) return;
    if (mode === "move") {
      const step = event.shiftKey ? 0.1 : 0.02;
      let patch: { x?: number; y?: number } | null = null;
      if (event.key === "ArrowLeft") patch = { x: clip.transform.x - step };
      else if (event.key === "ArrowRight") patch = { x: clip.transform.x + step };
      else if (event.key === "ArrowUp") patch = { y: clip.transform.y - step };
      else if (event.key === "ArrowDown") patch = { y: clip.transform.y + step };
      if (!patch) return;
      event.preventDefault();
      event.stopPropagation();
      commit((timeline) => setTimelineClipTransform(timeline, clip.id, patch));
      return;
    }
    if (mode === "scale") {
      const step = event.shiftKey ? 0.2 : 0.05;
      let next: number | null = null;
      if (event.key === "ArrowUp" || event.key === "ArrowRight") next = clip.transform.scale + step;
      if (event.key === "ArrowDown" || event.key === "ArrowLeft") next = clip.transform.scale - step;
      if (next === null) return;
      event.preventDefault();
      event.stopPropagation();
      commit((timeline) => setTimelineClipTransform(timeline, clip.id, { scale: Math.min(4, Math.max(0.1, Math.round(next * 100) / 100)) }));
      return;
    }
    const turn = event.shiftKey ? 15 : 5;
    let next: number | null = null;
    if (event.key === "ArrowLeft") next = clip.transform.rotation - turn;
    if (event.key === "ArrowRight") next = clip.transform.rotation + turn;
    if (next === null) return;
    event.preventDefault();
    event.stopPropagation();
    commit((timeline) =>
      setTimelineClipTransform(timeline, clip.id, { rotation: Math.max(-180, Math.min(180, next as number)) })
    );
  }

  function splitClipAt(clip: TimelineClip, atSec: number) {
    const track = project.timeline.tracks.find((entry) => entry.id === clip.trackId);
    if (track?.locked) return;
    if (clip.repeat > 1) {
      setNote("Set Loops back to 1 before you split this clip.");
      return;
    }
    if (clip.reverse) {
      setNote("Turn Reverse clip off before you split this clip.");
      return;
    }
    if (clip.kind === "nest") {
      setNote("A nested sequence plays as one clip and cannot be split here.");
      return;
    }
    const local = atSec - clip.startSec;
    const length = timelineClipLength(clip);
    if (local <= 0.05 || local >= length - 0.05) {
      setNote("Move the playhead inside the clip to split it.");
      return;
    }
    commit((timeline) => splitTimelineClip(timeline, clip.id, round2(atSec)));
    setNote(`Split "${clip.name}" at ${formatTimecode(atSec)}.`);
  }

  function splitClipAtPlayhead(clip: TimelineClip) {
    splitClipAt(clip, timeRef.current);
  }

  function splitSelected() {
    if (!selected || !inside) return;
    splitClipAtPlayhead(selected);
  }

  function trimStartSelected() {
    if (!selected || !inside) return;
    const newIn = selected.inSec + (time - selected.startSec) * selected.speed;
    commit((timeline) => trimTimelineClip(timeline, selected.id, { startSec: time, inSec: newIn }, selectedMax));
  }

  function trimEndSelected() {
    if (!selected || !inside) return;
    const newOut = selected.inSec + (time - selected.startSec) * selected.speed;
    commit((timeline) => trimTimelineClip(timeline, selected.id, { outSec: newOut }, selectedMax));
  }

  /** Opens the inline name box on a clip. Double-click does this. */
  function startClipRename(clip: TimelineClip) {
    const track = project.timeline.tracks.find((entry) => entry.id === clip.trackId);
    if (track?.locked) return;
    selectOnly(clip.id);
    setClipRename({ id: clip.id, draft: clip.name });
  }

  /** Saves the inline clip name. For a text clip, the text changes too. */
  function saveClipRename(id: string, draft: string) {
    setClipRename(null);
    const name = draft.replace(/\s+/g, " ").trim().slice(0, 60);
    if (!name) return;
    const clip = projectRef.current.timeline.clips.find((entry) => entry.id === id);
    if (!clip) return;
    commit((timeline) => {
      const target = timeline.clips.find((entry) => entry.id === id);
      if (!target) return timeline;
      if (target.kind === "text") return setTimelineClipText(timeline, id, name);
      if (target.name === name) return timeline;
      return { ...timeline, clips: timeline.clips.map((entry) => (entry.id === id ? { ...entry, name } : entry)) };
    });
    setNote(`Renamed the clip to "${name}".`);
  }

  function duplicateClip(clip: TimelineClip) {
    const before = project.timeline;
    const next = duplicateTimelineClip(before, clip.id);
    if (next === before) {
      setNote("The clip could not be duplicated. The timeline may be full, or its track is locked.");
      return;
    }
    const copy = next.clips[next.clips.length - 1];
    onUpdate((current) => ({ ...current, timeline: next }));
    if (copy) selectOnly(copy.id);
  }

  function duplicateSelected() {
    if (!selected) return;
    duplicateClip(selected);
  }

  function detachClip(clip: TimelineClip) {
    const before = project.timeline;
    const next = detachAudioFromClip(before, clip.id);
    if (next === before) {
      setNote("The sound could not be detached. Add an unlocked audio track first.");
      return;
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote("Moved the sound to a new audio clip. Adjust its volume in the inspector.");
  }

  function detachSelected() {
    if (!selected) return;
    detachClip(selected);
  }

  function deleteClip(clip: TimelineClip) {
    const track = project.timeline.tracks.find((entry) => entry.id === clip.trackId);
    if (track?.locked) return;
    commit((timeline) => removeTimelineClip(timeline, clip.id));
    selectOnly(null);
  }

  function deleteSelected() {
    if (!selected) return;
    deleteClip(selected);
  }

  function deleteSelectedClips() {
    const ids = allSelectedIds;
    if (ids.length < 2) return;
    commit((timeline) => removeTimelineClips(timeline, ids));
    selectOnly(null);
    setNote(`Deleted ${ids.length} clips. The clips after them stay in place.`);
  }

  function rippleDeleteSelectedClips() {
    const ids = allSelectedIds;
    if (ids.length === 0) return;
    const before = project.timeline;
    const next = rippleRemoveTimelineClips(before, ids);
    if (next === before) {
      setNote("Nothing was removed. The selected clips are on locked tracks.");
      return;
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    selectOnly(null);
    setNote(`Ripple deleted ${ids.length} ${ids.length === 1 ? "clip" : "clips"}. The clips after them moved left.`);
  }

  function rippleDeleteClip(clip: TimelineClip) {
    const before = project.timeline;
    const next = rippleRemoveTimelineClips(before, [clip.id]);
    if (next === before) {
      setNote("Nothing was removed. The clip is on a locked track.");
      return;
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    selectOnly(null);
    setNote(`Ripple deleted "${clip.name}". The clips after it moved left.`);
  }

  function copyClip(clip: TimelineClip) {
    clipClipboardRef.current = clip;
    setClipboardName(clip.name);
    setNote(`Copied "${clip.name}". Press Ctrl+V to paste it at the playhead.`);
  }

  function pasteClip() {
    const source = clipClipboardRef.current;
    if (!source) {
      setNote("Copy a clip first.");
      return;
    }
    const hasMedia =
      source.kind === "text" ||
      source.kind === "shape" ||
      project.media.some((item) => item.id === source.sourceId) ||
      project.clips.some((item) => item.id === source.sourceId);
    if (!hasMedia) {
      setNote(`The media for "${source.name}" is not in this project.`);
      return;
    }
    const atSec = round2(Math.max(0, timeRef.current));
    const next = pasteTimelineClip(project.timeline, source, atSec);
    if (next === project.timeline) {
      setNote("The clip could not be pasted. The timeline may be full, or every track for it is locked.");
      return;
    }
    const added = next.clips[next.clips.length - 1];
    onUpdate((current) => ({ ...current, timeline: next }));
    if (added) selectOnly(added.id);
    setNote(`Pasted "${source.name}" at ${formatTimecode(atSec)}.`);
  }

  /** Turns the half-size proxy preview on or off. The choice is saved for next time. */
  function toggleProxy() {
    setProxyOn((value) => {
      const next = !value;
      try {
        window.localStorage.setItem("clipwright-proxy-v1", next ? "1" : "0");
      } catch {
        // The browser may block local storage.
      }
      setNote(
        next
          ? "Proxy preview on. The preview draws at half size while you edit. Exports keep full size."
          : "Proxy preview off. The preview draws at full editing size."
      );
      return next;
    });
  }

  function changePlaybackRate(value: number) {
    if (!Number.isFinite(value)) return;
    setPlaybackRate(value);
    engineRef.current?.setPlaybackRate(value);
    setNote(`Preview speed set to ${value}×. Clip speed and exports do not change.`);
  }

  function changeAspect(value: string) {
    const aspect = value as AspectId;
    if (!ASPECTS.some((entry) => entry.id === aspect)) return;
    onUpdate((current) => ({ ...current, aspect }));
    setNote(`Aspect ratio set to ${aspect}.`);
  }

  function togglePreviewFullscreen() {
    setPreviewFull((value) => {
      const next = !value;
      setNote(next ? "Fullscreen preview on. Press Esc or Close fullscreen preview to leave." : "Fullscreen preview off.");
      return next;
    });
  }

  function beginPanelResize(kind: "library" | "inspector" | "timeline", event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    const startX = event.clientX;
    const startY = event.clientY;
    const startLibrary = libraryWidth;
    const startInspector = inspectorWidth;
    const startTimeline = timelineHeight;
    function onMove(moveEvent: PointerEvent) {
      if (kind === "library") {
        setLibraryWidth(Math.round(Math.min(420, Math.max(230, startLibrary + (moveEvent.clientX - startX)))));
      } else if (kind === "inspector") {
        setInspectorWidth(Math.round(Math.min(520, Math.max(300, startInspector - (moveEvent.clientX - startX)))));
      } else {
        setTimelineHeight(Math.round(Math.min(900, Math.max(160, startTimeline + (moveEvent.clientY - startY)))));
      }
    }
    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  function nudgePanel(kind: "library" | "inspector" | "timeline", event: ReactKeyboardEvent<HTMLDivElement>) {
    const stepSize = event.shiftKey ? 30 : 10;
    let handled = true;
    if (kind === "library") {
      if (event.key === "ArrowLeft") setLibraryWidth((value) => Math.max(230, value - stepSize));
      else if (event.key === "ArrowRight") setLibraryWidth((value) => Math.min(420, value + stepSize));
      else handled = false;
    } else if (kind === "inspector") {
      const delta = event.key === "ArrowLeft" ? 1 : event.key === "ArrowRight" ? -1 : 0;
      if (delta === 0) handled = false;
      else setInspectorWidth((value) => Math.min(520, Math.max(300, value + delta * stepSize)));
    } else {
      const delta = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
      if (delta === 0) handled = false;
      else setTimelineHeight((value) => Math.min(900, Math.max(160, value + delta * stepSize)));
    }
    if (!handled) return;
    event.preventDefault();
  }

  /** Links or unlinks the selected clips so they move together or on their own. */
  function linkSelected(link: boolean) {
    const ids = allSelectedIds;
    if (link) {
      if (ids.length < 2) {
        setNote("Shift-click the clips to link, then press Link clips.");
        return;
      }
      const before = project.timeline;
      const next = linkTimelineClips(before, ids);
      if (next === before) {
        setNote("Those clips are already linked.");
        return;
      }
      onUpdate((current) => ({ ...current, timeline: next }));
      setNote(`Linked ${ids.length} clips. They move together until you unlink them.`);
      return;
    }
    const anyLinked = ids.some((id) => project.timeline.clips.find((clip) => clip.id === id)?.groupId.startsWith("link-"));
    if (!anyLinked) {
      setNote("The selected clips are not linked.");
      return;
    }
    const before = project.timeline;
    const next = unlinkTimelineClips(before, ids);
    if (next === before) return;
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote("Unlinked the clips. They can move on their own now.");
  }

  /** Groups or ungroups the selected clips so they move together or on their own. */
  function groupSelected(group: boolean) {
    const ids = allSelectedIds;
    if (group) {
      if (ids.length < 2) {
        setNote("Shift-click two or more clips to group them.");
        return;
      }
      const before = project.timeline;
      const next = groupTimelineClips(before, ids);
      if (next === before) {
        setNote("Those clips are already grouped.");
        return;
      }
      onUpdate((current) => ({ ...current, timeline: next }));
      setNote(`Grouped ${ids.length} clips. They move together until you ungroup them.`);
      return;
    }
    const anyGrouped = ids.some((id) => project.timeline.clips.find((clip) => clip.id === id)?.groupId.startsWith("grp-"));
    if (!anyGrouped) {
      setNote("The selected clips are not in a group.");
      return;
    }
    const before = project.timeline;
    const next = ungroupTimelineClips(before, ids);
    if (next === before) return;
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote("Ungrouped the clips. They can move on their own now.");
  }

  /** Puts the selected clips into a nested sequence that takes their place as one clip. */
  function nestSelected() {
    const ids = allSelectedIds;
    if (ids.length < 2) {
      setNote("Shift-click two or more clips to nest them into a sequence.");
      return;
    }
    const before = project.timeline;
    const name = `Sequence ${before.clips.filter((clip) => clip.kind === "nest").length + 1}`;
    const next = nestTimelineClips(before, ids, name);
    if (next === before) {
      setNote("The clips could not be nested. Select two or more clips on unlocked tracks.");
      return;
    }
    const added = next.clips.find((clip) => clip.kind === "nest" && !before.clips.some((entry) => entry.id === clip.id));
    onUpdate((current) => ({ ...current, timeline: next }));
    selectOnly(added?.id ?? null);
    setNote(`Nested ${ids.length} clips into "${added?.name ?? name}". It plays and exports as one clip.`);
  }

  /** Reverses the order of the selected clips on one track. */
  function reverseSelectionOrder() {
    const ids = allSelectedIds;
    if (ids.length < 2) {
      setNote("Shift-click two or more clips on one track, then reverse their order.");
      return;
    }
    const before = project.timeline;
    const next = reverseTimelineClipOrder(before, ids);
    if (next === before) {
      setNote("The clips could not be reversed. Select two or more clips on the same unlocked track.");
      return;
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote(`Reversed the order of ${ids.length} clips.`);
  }

  function toggleReverseSelected() {
    if (!selected) return;
    const nextValue = !selected.reverse;
    commit((timeline) => setTimelineClipReverse(timeline, selected.id, nextValue));
    setNote(
      nextValue
        ? "The clip plays backward. Its sound is muted while reversed. Exports play it the same way."
        : "The clip plays forward again."
    );
  }

  function toggleLoopSelected() {
    if (!selected) return;
    const nextValue = selected.repeat > 1 ? 1 : 2;
    commit((timeline) => setTimelineClipRepeat(timeline, selected.id, nextValue));
    setNote(nextValue > 1 ? "The clip repeats. Set Loops for more passes." : "The clip plays once again.");
  }

  function setLoopRepeats(value: number) {
    if (!selected || !Number.isFinite(value)) return;
    commit((timeline) => setTimelineClipRepeat(timeline, selected.id, value));
  }

  /** Changes the fit, alignment, anchor, crop shape or picture look of the selected video or image clip. */
  function patchSelectedFrame(patch: Partial<TimelineFrame>) {
    if (!selected) return;
    commit((timeline) => setTimelineClipFrame(timeline, selected.id, patch));
  }

  function setSelectedFit(fit: TimelineFit) {
    if (!selected) return;
    commit((timeline) => setTimelineClipFrame(timeline, selected.id, { fit, width: 1, height: 1 }));
    setNote(
      fit === "fit"
        ? "The picture fits inside the frame and keeps its shape."
        : fit === "fill"
          ? "The picture fills the frame and keeps its shape."
          : "The picture stretches to fill the frame."
    );
  }

  /** Sets a one-click speed: normal, half, quarter or double. */
  function setSpeedPreset(value: number, label: string) {
    if (!selected) return;
    commit((timeline) => setTimelineClipSpeed(timeline, selected.id, value));
    setNote(`${label}: speed set to ${Math.round(value * 100)}%.`);
  }

  function setSpeedPercent(percent: number) {
    if (!selected || !Number.isFinite(percent) || percent <= 0) return;
    commit((timeline) => setTimelineClipSpeed(timeline, selected.id, percent / 100));
  }

  function applySpeedRamp(rampId: string) {
    if (!selected) return;
    const ramp = SPEED_RAMPS.find((entry) => entry.id === rampId);
    const before = project.timeline;
    const next = applySpeedRampPreset(before, selected.id, rampId);
    if (next === before) {
      setNote("That speed ramp does not fit this clip.");
      return;
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote(`Speed ramp "${ramp?.label ?? "preset"}" added. Press Play to see the speed change through the clip.`);
  }

  function clearSpeedRampSelected() {
    if (!selected) return;
    commit((timeline) => clearSpeedRamp(timeline, selected.id));
    setNote("Speed ramp removed. The clip plays at its steady speed again.");
  }

  function setHoldFrameSeconds(value: number) {
    if (!selected || !Number.isFinite(value)) return;
    commit((timeline) => setTimelineClipHold(timeline, selected.id, value));
  }

  function setSelectedDuration(value: number) {
    if (!selected || !Number.isFinite(value) || value <= 0) return;
    const before = project.timeline;
    const next = setTimelineClipDuration(
      before,
      selected.id,
      value,
      selected.kind === "text" || selected.kind === "shape" ? undefined : selectedMax
    );
    if (next === before) return;
    onUpdate((current) => ({ ...current, timeline: next }));
    const updated = next.clips.find((clip) => clip.id === selected.id);
    const reachable = updated ? timelineClipLength(updated) : 0;
    if (updated && reachable + 0.06 < value) {
      setNote(`This clip can last ${reachable.toFixed(1)} s at its current speed. Raise the speed to fit more in.`);
    }
  }

  /** Swaps the media behind the selected clip. Its place, sound and effects stay the same. */
  function replaceSelectedMedia(sourceId: string) {
    if (!selected) return;
    const item = catalog.find((entry) => entry.id === sourceId);
    if (!item) return;
    const before = project.timeline;
    const next = replaceTimelineClipSource(before, selected.id, {
      sourceId: item.id,
      name: item.name,
      duration: item.duration,
    });
    if (next === before) return;
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote(`Replaced the clip with "${item.name}". Its place and effects stay the same.`);
  }

  /** Removes the selected ruler range from every unlocked track and closes the gap. */
  function cutSelectedRange() {
    if (!rangeSel) return;
    const before = project.timeline;
    const next = cutTimelineRanges(before, [rangeSel]);
    if (next === before) {
      setNote("The selected range could not be cut. The clips may be on locked tracks.");
      return;
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote(`Cut ${formatTimecode(rangeSel.endSec - rangeSel.startSec)} from the timeline and closed the gap.`);
    setRangeSel(null);
    selectOnly(null);
  }

  function rangeTimeAt(target: HTMLElement, clientX: number): number {
    const rect = target.getBoundingClientRect();
    return Math.max(0, Math.min(Math.max(duration, 0.1), (clientX - rect.left) / pxPerSec));
  }

  function startRangeSelect(event: ReactPointerEvent<HTMLDivElement>) {
    const atSec = rangeTimeAt(event.currentTarget, event.clientX);
    rangeAnchorRef.current = { pointerId: event.pointerId, atSec, x: event.clientX };
    rangeDragRef.current = null;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // The drag still works while the pointer stays on the ruler.
    }
  }

  function moveRangeSelect(event: ReactPointerEvent<HTMLDivElement>) {
    const anchor = rangeAnchorRef.current;
    if (!anchor || anchor.pointerId !== event.pointerId) return;
    if (Math.abs(event.clientX - anchor.x) < 4) return;
    const atSec = rangeTimeAt(event.currentTarget, event.clientX);
    const span = {
      startSec: round2(Math.min(anchor.atSec, atSec)),
      endSec: round2(Math.max(anchor.atSec, atSec)),
    };
    rangeDragRef.current = span;
    setRangeDrag(span);
  }

  function endRangeSelect(event: ReactPointerEvent<HTMLDivElement>) {
    const anchor = rangeAnchorRef.current;
    if (!anchor || anchor.pointerId !== event.pointerId) return;
    rangeAnchorRef.current = null;
    const dragged = rangeDragRef.current;
    rangeDragRef.current = null;
    setRangeDrag(null);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // The pointer capture may already be gone.
    }
    if (dragged && dragged.endSec - dragged.startSec >= 0.1) {
      setRangeSel(dragged);
      setNote(
        `Selected ${formatTimecode(dragged.startSec)} to ${formatTimecode(dragged.endSec)}. Drag the gold handles to change it, or use Play section, Cut section, or Delete section.`
      );
      return;
    }
    seekTo(rangeTimeAt(event.currentTarget, event.clientX));
  }

  function cancelRangeSelect() {
    rangeAnchorRef.current = null;
    rangeDragRef.current = null;
    setRangeDrag(null);
  }

  /** Starts a drag on one edge of the selected section. */
  function beginRangeEdge(event: ReactPointerEvent<HTMLElement>, edge: "start" | "end") {
    if (event.button > 0) return;
    const ruler = timelineScrollRef.current?.querySelector<HTMLElement>("[data-timeline-ruler]");
    if (!ruler || !rangeSel) return;
    event.preventDefault();
    event.stopPropagation();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // The drag still works while the pointer stays on the edge.
    }
    rangeEdgeRef.current = { pointerId: event.pointerId, edge, rect: ruler.getBoundingClientRect() };
  }

  function moveRangeEdge(event: ReactPointerEvent<HTMLElement>) {
    const info = rangeEdgeRef.current;
    if (!info || info.pointerId !== event.pointerId) return;
    const at = Math.max(0, Math.min(Math.max(duration, 0.1), (event.clientX - info.rect.left) / pxPerSec));
    setRangeSel((prev) => {
      if (!prev) return prev;
      if (info.edge === "start") {
        const startSec = Math.round(Math.min(at, prev.endSec - 0.1) * 100) / 100;
        return { startSec: Math.max(0, startSec), endSec: prev.endSec };
      }
      const endSec = Math.round(Math.max(at, prev.startSec + 0.1) * 100) / 100;
      return { startSec: prev.startSec, endSec: Math.min(Math.max(duration, prev.startSec + 0.1), endSec) };
    });
  }

  function endRangeEdge(event: ReactPointerEvent<HTMLElement>) {
    const info = rangeEdgeRef.current;
    if (!info || info.pointerId !== event.pointerId) return;
    rangeEdgeRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // The pointer capture may already be gone.
    }
    if (rangeSel) {
      setNote(
        `Selected ${formatTimecode(rangeSel.startSec)} → ${formatTimecode(rangeSel.endSec)} (${formatTimecode(rangeSel.endSec - rangeSel.startSec)}).`
      );
    }
  }

  /** Arrow keys on a gold range handle move that edge. */
  function nudgeRangeEdge(edge: "start" | "end", delta: number) {
    setRangeSel((prev) => {
      if (!prev) return prev;
      if (edge === "start") {
        const startSec = Math.max(0, Math.min(prev.endSec - 0.1, Math.round((prev.startSec + delta) * 100) / 100));
        return { startSec, endSec: prev.endSec };
      }
      const endSec = Math.min(
        Math.max(duration, prev.startSec + 0.1),
        Math.max(prev.startSec + 0.1, Math.round((prev.endSec + delta) * 100) / 100)
      );
      return { startSec: prev.startSec, endSec };
    });
  }

  /** Plays only the selected section. */
  function playSection() {
    if (!rangeSel) return;
    const engine = engineRef.current;
    if (!engine) return;
    const startSec = rangeSel.startSec;
    const endSec = rangeSel.endSec;
    setInPoint(startSec);
    setOutPoint(endSec);
    playRangeRef.current = { startSec, endSec };
    seekTo(startSec);
    engine.play(startSec);
    setNote(`Playing the selected section ${formatTimecode(startSec)} → ${formatTimecode(endSec)}.`);
  }

  /** Uses the selected section as the playback range. */
  function useRangeAsPlayback() {
    if (!rangeSel) return;
    setInPoint(rangeSel.startSec);
    setOutPoint(rangeSel.endSec);
    setNote(
      `Playback range set to ${formatTimecode(rangeSel.startSec)} → ${formatTimecode(rangeSel.endSec)}.`
    );
  }

  /** Removes the selected section from every unlocked track and leaves a gap. */
  function deleteSelectedRange() {
    if (!rangeSel) return;
    const before = project.timeline;
    const next = liftTimelineRanges(before, [rangeSel]);
    if (next === before) {
      setNote("The selected section could not be deleted. The clips may be on locked tracks.");
      return;
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote(`Deleted ${formatTimecode(rangeSel.endSec - rangeSel.startSec)} from the timeline. The gap stays.`);
    setRangeSel(null);
    selectOnly(null);
  }

  /** Keeps only the selected section and moves it to the start. */
  function trimTimelineToRange() {
    if (!rangeSel) return;
    const before = project.timeline;
    const end = timelineDuration(before);
    const ranges: TimeRange[] = [];
    if (rangeSel.startSec > 0.01) ranges.push({ startSec: 0, endSec: rangeSel.startSec });
    if (end - rangeSel.endSec > 0.01) ranges.push({ startSec: rangeSel.endSec, endSec: end + 1 });
    const next = ranges.length > 0 ? cutTimelineRanges(before, ranges) : before;
    if (next === before) {
      setNote("Nothing outside the selected section to trim.");
      return;
    }
    const startSec = rangeSel.startSec;
    const endSec = rangeSel.endSec;
    onUpdate((current) => ({ ...current, timeline: next }));
    setRangeSel(null);
    setInPoint(null);
    setOutPoint(null);
    selectOnly(null);
    seekTo(0);
    setNote(`Trimmed the timeline to ${formatTimecode(startSec)} → ${formatTimecode(endSec)}. The rest is gone.`);
  }

  /** Sets the zoom so all clips fit in the timeline view. */
  function zoomToFit() {
    const el = timelineScrollRef.current;
    const viewWidth = el ? el.clientWidth : 960;
    const usable = Math.max(160, viewWidth - TRACK_HEADER_WIDTH - 32);
    const span = duration > 0 ? round2(duration) + 1 : 12;
    const px = Math.round(usable / span / 4) * 4;
    setPxPerSec(Math.max(24, Math.min(200, px)));
  }

  function addMarkerAtPlayhead() {
    const before = project.timeline;
    const next = addMarker(before, round2(Math.min(timeRef.current, Math.max(duration, timeRef.current))));
    if (next === before) {
      setNote("The timeline marker list is full. Remove a marker first.");
      return;
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote(`Marker added at ${formatTimecode(timeRef.current)}. Clips snap to markers when you drag them.`);
  }

  function closeGaps() {
    const before = project.timeline;
    const next = closeTimelineGaps(before);
    if (next === before) {
      setNote("There are no gaps between clips on the unlocked tracks.");
      return;
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote("Closed the gaps between clips on each unlocked track.");
  }

  /* Sound tools that read the selected clip's samples in the browser. */
  async function analyseClipSound(clip: TimelineClip, label: string) {
    if (soundBusy) return null;
    const url = engineMedia[clip.sourceId]?.url;
    if (!url) {
      setNote("The sound of this clip is not loaded yet. Wait a moment and try again.");
      return null;
    }
    setSoundBusy(label);
    try {
      const decoded = await decodeUrl(url);
      return { url, ...decoded };
    } catch (error) {
      setNote(error instanceof Error && error.message ? error.message : "This clip's sound could not be read for analysis.");
      return null;
    } finally {
      if (mountedRef.current) setSoundBusy("");
    }
  }

  async function normaliseSelected() {
    if (!selected) return;
    const clip = selected;
    if (clip.kind !== "audio" && clip.kind !== "video") {
      setNote("Select an audio or video clip to even out its level.");
      return;
    }
    const sound = await analyseClipSound(clip, "normalise");
    if (!sound || !mountedRef.current) return;
    const gain = normaliseGain(monoMix(sound.channels), sound.sampleRate);
    commit((timeline) => setTimelineClipVolume(timeline, clip.id, gain));
    setNote(`Evened out the level. Volume is now ${Math.round(gain * 100)}%.`);
  }

  async function findBeats() {
    if (!selected) return;
    const clip = selected;
    if (clip.kind !== "audio") {
      setNote("Select a music or voice clip on the timeline to find its beats.");
      return;
    }
    const sound = await analyseClipSound(clip, "beats");
    if (!sound || !mountedRef.current) return;
    const beats = detectBeats(monoMix(sound.channels), sound.sampleRate);
    if (beats.length === 0) {
      setNote("No clear beats were found in this clip.");
      return;
    }
    const speed = Math.max(0.25, clip.speed);
    const times = beats
      .filter((beat) => beat >= clip.inSec - 0.01 && beat <= clip.outSec + 0.01)
      .map((beat) => round2(clip.startSec + (Math.min(beat, clip.outSec) - clip.inSec) / speed));
    if (times.length === 0) {
      setNote("No beats fall inside this clip.");
      return;
    }
    commit((timeline) => addMarkers(timeline, times, "Beat"));
    setNote(`Added ${times.length} beat markers. Clips snap to markers when you drag them.`);
  }

  function cutAtBeats() {
    const markers = project.timeline.markers;
    const beats = markers.filter((marker) => /^Beat \d+$/.test(marker.label));
    const times = (beats.length > 0 ? beats : markers).map((marker) => marker.atSec);
    if (times.length === 0) {
      setNote("Add markers or find beats first. Then the picture clips can be cut on them.");
      return;
    }
    let next = project.timeline;
    for (const at of times) {
      const targets = next.clips.filter((clip) => {
        if (clip.kind !== "video" && clip.kind !== "image") return false;
        const track = next.tracks.find((entry) => entry.id === clip.trackId);
        if (!track || track.locked) return false;
        return at > clip.startSec + 0.2 && at < timelineClipEnd(clip) - 0.2;
      });
      for (const clip of targets) next = splitTimelineClip(next, clip.id, at);
    }
    if (next === project.timeline) {
      setNote("No picture clip crosses a marker. Move a marker inside a clip first.");
      return;
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    setNote(`Cut the picture clips on ${times.length} ${times.length === 1 ? "marker" : "markers"}.`);
  }

  async function cutPausesSelected() {
    if (!selected) return;
    const clip = selected;
    if (clip.kind !== "audio" && clip.kind !== "video") {
      setNote("Select a voice or video clip to cut its long pauses.");
      return;
    }
    const sound = await analyseClipSound(clip, "pauses");
    if (!sound || !mountedRef.current) return;
    const pauses = findPauses(monoMix(sound.channels), sound.sampleRate);
    const speed = Math.max(0.25, clip.speed);
    const ranges: TimeRange[] = [];
    for (const pause of pauses) {
      const from = Math.max(pause.startSec, clip.inSec);
      const to = Math.min(pause.endSec, clip.outSec);
      if (to - from < 0.1) continue;
      ranges.push({
        startSec: round2(clip.startSec + (from - clip.inSec) / speed),
        endSec: round2(clip.startSec + (to - clip.inSec) / speed),
      });
    }
    if (ranges.length === 0) {
      setNote("No long pauses were found in this clip. It is quiet for less than half a second at a time, or the level drops too little.");
      return;
    }
    const before = project.timeline;
    const next = cutTimelineRanges(before, ranges);
    if (next === before) {
      setNote("The pauses could not be cut. The clips may be on locked tracks.");
      return;
    }
    onUpdate((current) => ({ ...current, timeline: next }));
    const removed = ranges.reduce((sum, range) => sum + (range.endSec - range.startSec), 0);
    setNote(
      `Cut ${ranges.length} ${ranges.length === 1 ? "pause" : "pauses"} (${removed.toFixed(1)} s). Later clips moved left to close the gaps.`
    );
  }

  async function reverseSelected() {
    if (!selected) return;
    const clip = selected;
    if (clip.kind !== "audio") {
      setNote("Reverse works on audio clips. For a video, detach its sound first, then reverse the sound clip.");
      return;
    }
    if (!clip.sourceId) return;
    if (project.media.length >= MAX_CLIPS) {
      setNote("The library is full. Remove a media item, then reverse again.");
      return;
    }
    const url = engineMedia[clip.sourceId]?.url;
    if (!url) {
      setNote("The clip's sound is not loaded yet. Wait a moment and try again.");
      return;
    }
    if (soundBusy) return;
    setSoundBusy("reverse");
    try {
      const decoded = await decodeUrl(url);
      const wav = encodeWav(reverseChannels(decoded.channels), decoded.sampleRate);
      const blob = new Blob([wav], { type: "audio/wav" });
      const id = makeId("clip");
      const baseName = clip.name.replace(/\.[a-z0-9]{1,6}$/i, "");
      const name = `${baseName} (reversed).wav`.slice(0, 140);
      const sourceLength = round2((decoded.channels[0]?.length ?? 0) / decoded.sampleRate || clip.outSec);
      const item: ClipItem = {
        id,
        name,
        caption: "",
        duration: sourceLength,
        inSec: 0,
        outSec: sourceLength,
        size: blob.size,
        type: "audio/wav",
      };
      const saved = await saveClipMedia(project.id, id, blob);
      if (!mountedRef.current) {
        if (saved) void deleteClipMedia(project.id, id);
        return;
      }
      const newUrl = URL.createObjectURL(blob);
      if (saved) {
        URL.revokeObjectURL(newUrl);
      } else {
        localUrlsRef.current = { ...localUrlsRef.current, [id]: newUrl };
        const nextUrls = { ...urlsRef.current, [id]: newUrl };
        urlsRef.current = nextUrls;
        setUrls(nextUrls);
      }
      onUpdateRef.current((current) => {
        const media = addLocalClip(current.media, item, id);
        if (media === current.media || media.length === current.media.length) return current;
        let timeline = replaceTimelineClipSource(current.timeline, clip.id, { sourceId: id, name, duration: sourceLength });
        const inSec = round2(Math.max(0, sourceLength - clip.outSec));
        const outSec = round2(Math.min(sourceLength, Math.max(inSec + 0.1, sourceLength - clip.inSec)));
        timeline = trimTimelineClip(timeline, clip.id, { inSec, outSec }, sourceLength);
        return { ...current, media, timeline };
      });
      setNote(`Reversed the clip. "${name}" is a new sound file in the library.`);
      void refreshStorage();
    } catch (error) {
      setNote(
        error instanceof Error && error.message
          ? error.message
          : "The clip's sound could not be read, so it was not reversed."
      );
    } finally {
      if (mountedRef.current) setSoundBusy("");
    }
  }

  /** Grabs the frame at the playhead as a PNG and puts it on an overlay track for two seconds. */
  async function freezeFrameAtPlayhead() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (project.media.length >= MAX_CLIPS) {
      setNote("The library is full. Remove a media item, then try a freeze frame again.");
      return;
    }
    engineRef.current?.pause();
    const atSec = round2(Math.min(timeRef.current, duration));
    engineRef.current?.seek(atSec);
    await new Promise((resolve) => window.setTimeout(resolve, 140));
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((result) => resolve(result), "image/png"));
    if (!blob) {
      setNote("The frame could not be grabbed. Try again in a moment.");
      return;
    }
    const id = makeId("clip");
    const name = `Freeze frame ${formatTimecode(atSec)}`;
    const length = 2;
    const item: ClipItem = {
      id,
      name,
      caption: "",
      duration: length,
      inSec: 0,
      outSec: length,
      size: blob.size,
      type: "image/png",
    };
    const saved = await saveClipMedia(project.id, id, blob);
    if (!mountedRef.current) {
      if (saved) void deleteClipMedia(project.id, id);
      return;
    }
    const url = URL.createObjectURL(blob);
    if (saved) {
      URL.revokeObjectURL(url);
    } else {
      localUrlsRef.current = { ...localUrlsRef.current, [id]: url };
      const nextUrls = { ...urlsRef.current, [id]: url };
      urlsRef.current = nextUrls;
      setUrls(nextUrls);
    }
    onUpdateRef.current((current) => {
      if (current.media.length >= MAX_CLIPS || current.timeline.clips.length >= MAX_TIMELINE_CLIPS) return current;
      const media = addLocalClip(current.media, item, id);
      if (media === current.media || media.length === current.media.length) return current;
      let timeline = current.timeline;
      let track = timeline.tracks.find((entry) => entry.kind === "overlay" && !entry.locked);
      if (!track && !timeline.tracks.some((entry) => entry.kind === "overlay") && timeline.tracks.length < MAX_TRACKS) {
        timeline = addTrack(timeline, "overlay");
        track = timeline.tracks.find((entry) => entry.kind === "overlay" && !entry.locked);
      }
      timeline = addTimelineClip(timeline, {
        kind: "image",
        sourceId: id,
        name,
        duration: length,
        startSec: atSec,
        trackId: track?.id,
      });
      return { ...current, media, timeline };
    });
    setNote(`Freeze frame added at ${formatTimecode(atSec)}. It sits on an overlay track for ${length} seconds.`);
    void refreshStorage();
  }

  async function makeCaptions() {
    if (captionBusy) return;
    setCaptionError("");
    setCaptionNote("");
    if (!selected) {
      setCaptionError("Select a voice or video clip on the timeline first, then make captions.");
      return;
    }
    const clip = selected;
    if (clip.kind !== "audio" && clip.kind !== "video") {
      setCaptionError("Captions come from a voice, music or video clip. Select one first.");
      return;
    }
    const url = engineMedia[clip.sourceId]?.url;
    if (!url) {
      setCaptionError("The sound of this clip is not loaded yet. Wait a moment and try again.");
      return;
    }
    setCaptionBusy(true);
    try {
      const soundBlob = await (await fetch(url)).blob();
      const typeToName: Record<string, string> = {
        "audio/wav": "sound.wav",
        "audio/x-wav": "sound.wav",
        "audio/wave": "sound.wav",
        "audio/mpeg": "sound.mp3",
        "audio/mp3": "sound.mp3",
        "audio/mp4": "sound.m4a",
        "audio/x-m4a": "sound.m4a",
        "audio/ogg": "sound.ogg",
        "audio/webm": "sound.webm",
        "video/mp4": "sound.mp4",
        "video/webm": "sound.webm",
      };
      const form = new FormData();
      form.append("file", soundBlob, typeToName[soundBlob.type.split(";")[0].trim().toLowerCase()] ?? "sound.webm");
      const res = await fetch("/api/clipwright/transcribe", { method: "POST", body: form });
      const data = (await res.json().catch(() => null)) as { segments?: unknown; error?: string } | null;
      if (!res.ok) {
        setCaptionError(data?.error || "The captions could not be made. Try again.");
        return;
      }
      const segments = parseTranscriptResponse(data);
      if (segments.length === 0) {
        setCaptionError("No speech was found in this clip.");
        return;
      }
      const cues = cuesForClip(splitLongSegments(segments), clip);
      if (cues.length === 0) {
        setCaptionError("No speech falls inside this clip's time range.");
        return;
      }
      const planned = addCaptionClips(projectRef.current.timeline, cues, CAPTION_STYLE);
      if (planned.added === 0) {
        setCaptionError("The captions could not be placed. The timeline may be full.");
        return;
      }
      onUpdateRef.current((current) => ({ ...current, timeline: addCaptionClips(current.timeline, cues, CAPTION_STYLE).timeline }));
      setCaptionNote(
        `Added ${planned.added} ${planned.added === 1 ? "caption" : "captions"} on the Captions track. Edit the words below or in the inspector.`
      );
    } catch {
      setCaptionError("The sound file could not be sent for transcription. Check the connection and try again.");
    } finally {
      if (mountedRef.current) setCaptionBusy(false);
    }
  }

  function updateCaptionText(id: string, value: string) {
    commit((timeline) => setTimelineClipText(timeline, id, value));
  }

  function deleteCaptionClip(id: string) {
    commit((timeline) => removeTimelineClip(timeline, id));
    if (allSelectedIds.includes(id)) {
      const remaining = allSelectedIds.filter((entry) => entry !== id);
      if (remaining.length === 0) selectOnly(null);
      else {
        setSelectedId(remaining[remaining.length - 1]);
        setAlsoSelected(remaining.slice(0, -1));
      }
    }
  }

  function cutCaptionRange(id: string) {
    const clip = projectRef.current.timeline.clips.find((entry) => entry.id === id);
    if (!clip || clip.kind !== "text") return;
    const startSec = clip.startSec;
    const endSec = round2(startSec + timelineClipLength(clip));
    const before = projectRef.current.timeline;
    const next = cutTimelineRanges(before, [{ startSec, endSec }]);
    if (next === before) {
      setNote("That caption's time could not be cut. Its clip may be on a locked track.");
      return;
    }
    onUpdateRef.current((current) => ({
      ...current,
      timeline: cutTimelineRanges(current.timeline, [{ startSec, endSec }]),
    }));
    setCaptionNote(`Cut ${formatTimecode(startSec)} to ${formatTimecode(endSec)} from every track and closed the gap.`);
  }

  /** Copies every caption and title line as plain text. */
  async function copyTranscript() {
    const text = transcriptText(projectRef.current.timeline);
    if (!text) {
      setNote("There is no transcript text to copy yet.");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setNote(`Copied ${text.split("\n").length} transcript ${text.includes("\n") ? "lines" : "line"} to the clipboard.`);
    } catch {
      setNote("This browser could not copy the transcript. Select the text in the box and copy it by hand.");
    }
  }

  async function saveCover() {
    if (duration <= 0) {
      setExportError("Add at least one clip to the timeline first.");
      return;
    }
    setExportError("");
    engineRef.current?.pause();
    try {
      const result = await exportCover({
        timeline: project.timeline,
        media: engineMedia,
        aspect: project.aspect,
        atSec: timeRef.current,
        shortSide: 1080,
      });
      const url = URL.createObjectURL(result.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${safeFileName(project.name)}-${project.aspect.replace(":", "x")}-cover.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      setNote(`Saved a cover image (${result.width} × ${result.height}) from ${formatTimecode(result.time)}.`);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "The cover image could not be made.");
    }
  }

  async function runExport() {
    if (exporting) return;
    setExportError("");
    const problem = exportSupportProblem();
    if (problem) {
      setExportError(problem);
      return;
    }
    if (duration <= 0) {
      setExportError("Add at least one clip to the timeline first.");
      return;
    }
    cancelExportRef.current = false;
    engineRef.current?.pause();
    setExportResult(null);
    setExporting(true);
    setExportProgress(0);
    try {
      const result = await exportTimeline({
        timeline: project.timeline,
        media: engineMedia,
        aspect: project.aspect,
        quality,
        format: formatId,
        fps: exportFrameRate(Number(fpsId)),
        bitrate: bitrateId,
        range: exportUsesRange ? { startSec: rangeStart, endSec: rangeEnd } : undefined,
        onProgress: (progress) => setExportProgress(Math.max(0, Math.min(1, progress.ratio))),
        shouldCancel: () => cancelExportRef.current,
      });
      if (exportUrlRef.current) URL.revokeObjectURL(exportUrlRef.current);
      const url = URL.createObjectURL(result.blob);
      exportUrlRef.current = url;
      setExportResult({
        url,
        name: `${safeFileName(project.name)}-${project.aspect.replace(":", "x")}-${quality.id}${exportUsesRange ? "-range" : ""}.${result.extension}`,
        size: result.size,
        width: result.width,
        height: result.height,
        duration: result.duration,
      });
      setExportProgress(1);
      setNote(
        exportUsesRange
          ? `Exported the playback range (${formatTimecode(rangeStart)} → ${formatTimecode(rangeEnd)}) as a ${result.width} × ${result.height} ${result.extension.toUpperCase()} video (${formatMediaBytes(result.size)}).`
          : `Exported a ${result.width} × ${result.height} ${result.extension.toUpperCase()} video at ${result.fps} fps (${formatMediaBytes(result.size)}).`
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "The export could not finish.";
      if (/cancel/i.test(message)) setNote(message);
      else setExportError(message);
    } finally {
      setExporting(false);
    }
  }

  /* Voiceover recording: the microphone records while the timeline plays from the playhead. */
  async function startVoiceover() {
    if (recState !== "idle") return;
    setRecError("");
    setNote("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setRecError("This browser cannot record audio.");
      return;
    }
    if (projectRef.current.media.length >= MAX_CLIPS) {
      setRecError("The library is full. Remove a media item, then record again.");
      return;
    }
    const engine = engineRef.current;
    if (!engine) {
      setRecError("The preview is not ready. Try again in a moment.");
      return;
    }
    setRecState("starting");
    setRecElapsed(0);
    let stream: MediaStream;
    try {
      stream = await openMicrophone(readSavedAudioInput());
    } catch (error) {
      if (mountedRef.current) {
        setRecState("idle");
        setRecError(microphoneErrorMessage(error));
      }
      return;
    }
    if (!mountedRef.current || engineRef.current !== engine) {
      for (const track of stream.getTracks()) track.stop();
      return;
    }
    try {
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      const total = timelineDuration(projectRef.current.timeline);
      let startSec = Math.max(0, round2(timeRef.current));
      if (total > 0 && startSec >= total - 0.05) startSec = 0;
      const record: RecEntry = {
        recorder,
        stream,
        chunks: [],
        startSec,
        startedAt: performance.now(),
        autoStop: total > 0 && startSec < total - 0.05 ? total : 0,
        stopping: false,
      };
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) record.chunks.push(event.data);
      };
      recorder.onstop = () => {
        void finishVoiceover(record);
      };
      recRef.current = record;
      recorder.start();
      engine.pause();
      seekTo(startSec);
      if (record.autoStop > 0) engine.play(startSec);
      setRecStart(startSec);
      setRecEnd(record.autoStop);
      setRecState("recording");
    } catch {
      for (const track of stream.getTracks()) track.stop();
      recRef.current = null;
      if (mountedRef.current) {
        setRecState("idle");
        setRecError("This browser could not start the recorder.");
      }
    }
  }

  function stopVoiceover() {
    const rec = recRef.current;
    if (!rec || rec.stopping) return;
    rec.stopping = true;
    engineRef.current?.pause();
    if (rec.recorder.state !== "inactive") {
      setRecState("saving");
      try {
        rec.recorder.stop();
      } catch {
        void finishVoiceover(rec);
      }
    } else {
      void finishVoiceover(rec);
    }
  }

  async function finishVoiceover(record: RecEntry) {
    if (recRef.current === record) recRef.current = null;
    for (const track of record.stream.getTracks()) track.stop();
    if (!mountedRef.current) return;
    setRecElapsed(0);
    const elapsed = Math.max(0.1, (performance.now() - record.startedAt) / 1000);
    const chunks = record.chunks;
    if (chunks.length === 0 || elapsed < 0.25) {
      setRecState("idle");
      setNote("The voiceover was too short. Record again and speak for at least a second.");
      return;
    }
    const blob = new Blob(chunks, { type: chunks[0].type || "audio/webm" });
    const url = URL.createObjectURL(blob);
    let length = round2(elapsed);
    try {
      const probed = round2(await probeBlobDuration(url, "audio"));
      if (Number.isFinite(probed) && probed >= 0.1) length = Math.max(0.1, Math.min(probed, round2(elapsed + 1)));
    } catch {
      // Use the elapsed time when the browser cannot read the file length.
    }
    if (!mountedRef.current) {
      URL.revokeObjectURL(url);
      return;
    }
    const current = projectRef.current;
    if (current.media.length >= MAX_CLIPS) {
      URL.revokeObjectURL(url);
      setRecState("idle");
      setRecError("The library is full. Remove a media item, then record again.");
      return;
    }
    const name = nextVoiceoverName(current.media);
    const id = makeId("clip");
    const item: ClipItem = {
      id,
      name,
      caption: "",
      duration: length,
      inSec: 0,
      outSec: length,
      size: blob.size,
      type: blob.type || "audio/webm",
    };
    const saved = await saveClipMedia(current.id, id, blob);
    if (!mountedRef.current) {
      if (saved) void deleteClipMedia(current.id, id);
      URL.revokeObjectURL(url);
      return;
    }
    if (saved) {
      URL.revokeObjectURL(url);
    } else {
      localUrlsRef.current = { ...localUrlsRef.current, [id]: url };
      const nextUrls = { ...urlsRef.current, [id]: url };
      urlsRef.current = nextUrls;
      setUrls(nextUrls);
    }
    const clipId = makeId("tlclip");
    const audioTrack = current.timeline.tracks.find((entry) => entry.kind === "audio");
    const planned = addTimelineClip(current.timeline, {
      id: clipId,
      kind: "audio",
      sourceId: id,
      name,
      duration: length,
      startSec: record.startSec,
      trackId: audioTrack?.id,
    });
    const placed = planned !== current.timeline;
    onUpdateRef.current((project) => {
      const media = addLocalClip(project.media, item, item.id);
      if (media === project.media || media.length === project.media.length) return project;
      let timeline = project.timeline;
      if (timeline.clips.length < MAX_TIMELINE_CLIPS) {
        const track = timeline.tracks.find((entry) => entry.kind === "audio");
        timeline = addTimelineClip(timeline, {
          id: clipId,
          kind: "audio",
          sourceId: id,
          name,
          duration: length,
          startSec: record.startSec,
          trackId: track?.id,
        });
      }
      return { ...project, media, timeline };
    });
    if (placed) selectOnly(clipId);
    setRecState("idle");
    const clock = formatTimecode(length);
    setNote(
      placed
        ? `Recorded ${clock} of voiceover. "${name}" is on the audio track at ${formatTimecode(record.startSec)}.${
            saved ? "" : " This browser could not keep it after a reload."
          }`
        : `Recorded ${clock}. "${name}" is in the library, but the timeline is full or has no free audio track.`
    );
    void refreshStorage();
  }

  /* Timeline geometry */
  const laneSeconds = Math.max(round2(duration) + 4, 12);
  const laneWidth = Math.ceil(laneSeconds * pxPerSec);
  const tickStep = pxPerSec >= 180 ? 1 : pxPerSec >= 90 ? 2 : pxPerSec >= 40 ? 5 : pxPerSec >= 18 ? 10 : 30;
  const ticks: number[] = [];
  for (let i = 0; i * tickStep <= laneSeconds && i <= 300; i += 1) ticks.push(round2(i * tickStep));
  const playheadPx = Math.max(0, time) * pxPerSec;
  const dragPreviewItem = drag && drag.length > 0 ? drag[0] : null;
  const dragModeRaw = dragRef.current?.mode ?? (rollRef.current ? "roll" : "move");
  const dragModeLabel =
    dragModeRaw === "trim-start"
      ? "Trim in"
      : dragModeRaw === "trim-end"
        ? "Trim out"
        : dragModeRaw === "roll"
          ? "Roll"
          : dragModeRaw === "slip"
            ? "Slip"
            : dragModeRaw === "slide"
              ? "Slide"
              : "Move";
  const dragReadout = dragPreviewItem
    ? `${dragModeLabel}: ${formatTimecode(dragPreviewItem.startSec)} → ${formatTimecode(dragPreviewItem.startSec + dragPreviewItem.lengthSec)} (${formatTimecode(dragPreviewItem.lengthSec)})`
    : "";
  const storageMessage = storage ? storageWarning(storage.usage, storage.quota) : "";
  const textColorKnown = selected ? TEXT_COLORS.some((entry) => entry.value === selected.textStyle.color) : true;
  const noteTrack = trackNoteEdit
    ? project.timeline.tracks.find((entry) => entry.id === trackNoteEdit.id) ?? null
    : null;

  /* Edit workspace geometry */
  const editGrid = step === "edit" && !compactWorkspace;
  const libraryVisible = editMode === "advanced" && !libraryCollapsed;
  const libraryColumn = libraryVisible ? libraryWidth : 0;
  const inspectorColumn = inspectorCollapsed ? 0 : inspectorWidth;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [fitHeight, setFitHeight] = useState<number | null>(null);

  /* In a page with its own header, the editor fills the rest of the window so the timeline stays in view. */
  useLayoutEffect(() => {
    if (!embedded || !editGrid) {
      setFitHeight(null);
      return;
    }
    function measure() {
      const el = rootRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      setFitHeight(Math.max(620, Math.floor(window.innerHeight - top - 24)));
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  });

  /* Keep room for the preview on short windows; the timeline then scrolls inside its own box. */
  const timelineCap = editGrid && fitHeight !== null ? Math.max(180, fitHeight - 102 - 300) : null;

  function toggleLibraryPanel() {
    if (editMode === "simple") {
      setEditMode("advanced");
      setLibraryCollapsed(false);
      return;
    }
    setLibraryCollapsed((value) => !value);
  }

  function changeEditMode(mode: StudioEditMode) {
    setEditMode(mode);
    setNote(
      mode === "simple"
        ? "Simple mode. The asset library and the advanced timeline tools are hidden."
        : "Advanced mode. All editing tools are shown."
    );
  }

  return (
    <div
      ref={rootRef}
      className={`cw-capcut min-w-0 ${
        editGrid
          ? `grid min-h-[620px] grid-rows-[auto_auto_minmax(0,1fr)_auto_auto] items-stretch gap-2 ${
              embedded ? "" : "h-[calc(100vh-92px)]"
            }`
          : "space-y-4"
      }`}
      style={
        editGrid
          ? {
              gridTemplateColumns: `${libraryColumn}px minmax(0, 1fr) ${inspectorColumn}px`,
              ...(embedded && fitHeight !== null ? { height: fitHeight } : {}),
            }
          : undefined
      }
    >
      <div style={editGrid ? { gridColumn: "1 / -1" } : undefined} className="min-w-0">
        <StudioTopBar
          embedded={embedded}
          projectName={project.name}
          saved={!libError}
          storageWarning={Boolean(storageMessage)}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={onUndo}
          onRedo={onRedo}
          mode={editMode}
          onMode={changeEditMode}
          libraryVisible={libraryVisible}
          onToggleLibrary={toggleLibraryPanel}
          inspectorVisible={!inspectorCollapsed}
          onToggleInspector={() => setInspectorCollapsed((value) => !value)}
          timelineVisible={!timelineCollapsed}
          onToggleTimeline={() => setTimelineCollapsed((value) => !value)}
          canPreview={duration > 0}
          playing={playing}
          onPreview={togglePlay}
          onExport={() => onStep("export")}
          onShortcuts={() => setShortcutsOpen(true)}
        />
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2" style={editGrid ? { gridColumn: "1 / -1" } : undefined}>
        <div
          role="tablist"
          aria-label="Editor steps"
          className="inline-flex items-center gap-0.5 rounded-lg border border-[#26262a] bg-[#18181b] p-0.5"
        >
          {EDITOR_STEPS.map((entry) => {
            const active = step === entry.id;
            const busyNow = recState !== "idle" || exporting;
            return (
              <button
                key={entry.id}
                type="button"
                role="tab"
                id={`editor-step-${entry.id}`}
                aria-selected={active}
                aria-controls="editor-step-panel"
                aria-label={`Editor step ${entry.label}`}
                disabled={busyNow}
                title={busyNow ? "Finish the recording or the export first." : entry.hint}
                onClick={() => onStep(entry.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#24d3d8] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none ${
                  active
                    ? "bg-[#2a2a30] text-[#f3f3f5] shadow-[inset_0_-2px_0_#00c2c8]"
                    : "text-[#9c9ca5] hover:bg-[#242428] hover:text-[#f3f3f5]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`grid h-4 w-4 place-items-center rounded-full text-[9px] font-semibold ${
                    active ? "bg-[#00c2c8] text-[#061415]" : "bg-[#2c2c32] text-[#a6a6ae]"
                  }`}
                >
                  {entry.number}
                </span>
                {entry.label}
                <span className="sr-only">{entry.hint}</span>
              </button>
            );
          })}
        </div>
        <span className="text-[11px] text-[#7b7b85] tabular-nums">
          {project.timeline.clips.length}/{MAX_TIMELINE_CLIPS} clips · {project.timeline.tracks.length} tracks
        </span>
        {onGoCuts && (
          <button type="button" className={`${ghostBtn} ml-auto`} onClick={onGoCuts}>
            Switch to simple cuts
          </button>
        )}
      </div>

      {libError && (
        <p
          role="alert"
          style={editGrid ? { gridColumn: "1 / -1" } : undefined}
          className="rounded-md border border-[#5a3540] bg-[#2a1a22] px-3 py-1.5 text-xs text-[#ffb9b0]"
        >
          {libError}
        </p>
      )}
      {note && step !== "edit" && (
        <p role="status" className="rounded-md border border-[#1e5f63] bg-[#123b3e] px-3 py-2 text-xs text-[#c6f4f6]">
          {note}
        </p>
      )}

      <div
        id="editor-step-panel"
        role="tabpanel"
        aria-labelledby={`editor-step-${step}`}
        className={editGrid ? "contents" : "min-w-0 space-y-4"}
      >
        {step === "edit" && libraryVisible && (
          <aside
            aria-label="Asset library"
            style={editGrid ? { gridColumn: 1, gridRow: 3 } : undefined}
            className={`relative min-w-0 self-start rounded-lg border border-[#26262a] bg-[#161618] p-2.5 ${editGrid ? "h-full overflow-x-hidden overflow-y-auto" : ""}`}
          >
            <StudioLibrary
              catalog={catalog}
              textPresets={TEXT_PRESETS}
              captions={libraryCaptions}
              busy={busy}
              onUpload={(files) => void handleFiles(files)}
              onAddCatalog={(id) => {
                const item = catalog.find((entry) => entry.id === id);
                if (item) addCatalogItem(item);
              }}
              onAddTextPreset={(id) => addPresetText(id)}
              onAddCaption={() => addCaptionClip()}
              onAddSticker={(emoji) => addStickerClip(emoji)}
              onApplyTransition={(id) => applyAssetToClip("transition", id)}
              onApplyEffect={(id) => applyAssetToClip("effect", id)}
              onApplyFx={(id) => applyAssetToClip("fx", id)}
              onApplyLook={(id) => applyAssetToClip("look", id)}
              onJumpCaption={(id) => {
                const cue = captionList.find((entry) => entry.id === id);
                if (!cue) return;
                engineRef.current?.pause();
                const caption = project.timeline.clips.find(
                  (clip) => clip.kind === "text" && cue.startSec >= clip.startSec - 0.05 && cue.startSec < timelineClipEnd(clip)
                );
                if (caption) selectOnly(caption.id);
                seekTo(cue.startSec);
                setNote(`Jumped to the caption at ${formatTimecode(cue.startSec)}.`);
              }}
              onCollapse={() => setLibraryCollapsed(true)}
            />
            {editGrid && (
            <div
              role="separator"
              aria-label="Resize asset library"
              aria-orientation="vertical"
              tabIndex={0}
              title="Drag to resize the asset library. Double-click to reset."
              onPointerDown={(event) => beginPanelResize("library", event)}
              onDoubleClick={() => setLibraryWidth(330)}
              onKeyDown={(event) => nudgePanel("library", event)}
              className="absolute -right-2 top-0 z-20 h-full w-4 cursor-col-resize touch-none"
            />
            )}
          </aside>
        )}
        <section
          aria-label="Preview"
          style={editGrid ? { gridColumn: 2, gridRow: 3 } : undefined}
          className={`flex min-w-0 flex-col rounded-lg border border-[#26262a] bg-[#161618] ${editGrid ? "h-full min-h-0" : "p-3"}`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#232327] px-2.5 py-1.5">
            <h2 className="truncate text-[11px] font-semibold text-[#e6e6ea]">Player · {project.name}</h2>
            <span className="shrink-0 text-[10px] text-[#7b7b85]">
              {project.aspect} · {formatTimecode(duration)}
              {proxyOn ? " · Proxy" : ""}
            </span>
          </div>
          <div
            className={`flex items-center justify-center bg-[#0c0c0e] ${
              previewFull
                ? "fixed inset-0 z-40 h-screen w-screen bg-[#050b15] p-4"
                : editGrid
                  ? "min-h-0 flex-1 p-2"
                  : "mt-2 rounded-md border border-[#26262a] p-2"
            }`}
          >
            {previewFull && (
              <>
                <span className="pointer-events-none absolute top-4 left-4 z-50 rounded-md border border-[#223650] bg-[#101D31] px-2.5 py-1.5 text-xs font-semibold text-[#E7EFFB]">
                  Preview · {project.aspect}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewFull(false)}
                  aria-label="Close fullscreen preview"
                  title="Leave fullscreen preview (Esc)"
                  className="absolute top-4 right-4 z-50 inline-flex items-center gap-1.5 rounded-lg border border-[#223650] bg-[#15243A] px-2.5 py-1.5 text-xs font-medium text-[#E7EFFB] transition hover:border-[#308CF0] hover:bg-[#1B385A] motion-reduce:transition-none"
                >
                  Close fullscreen
                </button>
              </>
            )}
            <div
              className={`relative max-w-full ${
                previewFull ? "flex h-full items-center justify-center" : editGrid ? "h-full" : "inline-block"
              }`}
              style={editGrid && !previewFull ? { aspectRatio: `${frame.width} / ${frame.height}` } : undefined}
            >
              <canvas
                ref={canvasRef}
                width={frame.width}
                height={frame.height}
                className={`block rounded-sm ${
                  previewFull
                    ? "h-auto w-auto max-h-[96vh] max-w-full"
                    : editGrid
                      ? "h-full w-full"
                      : `h-auto w-auto max-w-full ${
                          step === "edit"
                            ? "max-h-[min(44vh,440px)]"
                            : step === "media"
                              ? "max-h-[200px] sm:max-h-[260px]"
                              : "max-h-[420px]"
                        }`
                }`}
                role="img"
                aria-label="Timeline preview"
              />
              {!exporting && motionPathOn && selected && (() => {
                const points = motionPathPoints(selected).map((point) => ({ x: 50 + point.x * 100, y: 50 + point.y * 100 }));
                if (points.length === 0) return null;
                const path = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(" ");
                return (
                  <svg
                    aria-label="Motion path overlay"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden"
                  >
                    <path d={path} fill="none" stroke="#ffd166" strokeWidth="0.7" strokeDasharray="2 1.4" />
                    {points.map((point, index) => (
                      <circle key={index} cx={point.x} cy={point.y} r="1.1" fill={index === 0 ? "#5aa9ff" : "#ffd166"} stroke="#061326" strokeWidth="0.4" />
                    ))}
                  </svg>
                );
              })()}
              {!exporting && <PreviewGuides safeZone={safeZoneOn} grid={gridGuidesOn} />}
              {handleClip && !exporting && (() => {
                const box = previewBaseBox(handleClip, frame.width, frame.height);
                const centerLeft = 50 + handleClip.transform.x * 100;
                const centerTop = 50 + handleClip.transform.y * 100;
                const widthPct = (box.w / frame.width) * 100 * handleClip.transform.scale;
                const heightPct = (box.h / frame.height) * 100 * handleClip.transform.scale;
                const frameStyle = {
                  left: `${centerLeft}%`,
                  top: `${centerTop}%`,
                  width: `${widthPct}%`,
                  height: `${heightPct}%`,
                  transform: `translate(-50%, -50%) rotate(${handleClip.transform.rotation}deg)`,
                };
                return (
                  <div className="absolute inset-0" style={{ touchAction: "none" }}>
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Move clip on preview"
                      onPointerDown={(event) => beginPreviewDrag(event, "move")}
                      onPointerMove={movePreviewDrag}
                      onPointerUp={endPreviewDrag}
                      onPointerCancel={endPreviewDrag}
                      onKeyDown={(event) => handlePreviewKey(event, "move")}
                      className="absolute cursor-move border border-[#5aa9ff] bg-[#5aa9ff]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff]"
                      style={frameStyle}
                    >
                      <span
                        role="button"
                        tabIndex={0}
                        aria-label="Resize clip on preview"
                        title="Drag to resize the clip"
                        onPointerDown={(event) => beginPreviewDrag(event, "scale")}
                        onPointerMove={movePreviewDrag}
                        onPointerUp={endPreviewDrag}
                        onPointerCancel={endPreviewDrag}
                        onKeyDown={(event) => handlePreviewKey(event, "scale")}
                        className="absolute -right-2 -bottom-2 h-4 w-4 cursor-nwse-resize rounded-sm border border-[#061326] bg-[#5aa9ff]"
                      />
                      <span
                        role="button"
                        tabIndex={0}
                        aria-label="Rotate clip on preview"
                        title="Drag to rotate the clip"
                        onPointerDown={(event) => beginPreviewDrag(event, "rotate")}
                        onPointerMove={movePreviewDrag}
                        onPointerUp={endPreviewDrag}
                        onPointerCancel={endPreviewDrag}
                        onKeyDown={(event) => handlePreviewKey(event, "rotate")}
                        className="absolute -top-6 left-1/2 h-4 w-4 -translate-x-1/2 cursor-grab rounded-full border border-[#061326] bg-[#ffd166]"
                      />
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
          {handleClip && (
            <p className="mt-2 text-[11px] text-[#6f88a8]">
              Drag the box on the preview to move the clip. Pull the blue corner to resize it, or turn the gold handle to
              rotate it. Arrow keys also move, resize or turn it.
            </p>
          )}
          <div className={editGrid ? "border-t border-[#232327]" : "mt-3"}>
            <div className="flex items-center gap-2 px-2 py-1.5">
              <span
                className="font-mono text-[11px] font-semibold text-[#3fd7dc] tabular-nums"
                aria-label="Timecode display"
                title="Playhead time"
              >
                {formatTimecode(time)}
              </span>
              <span className="font-mono text-[10px] text-[#7b7b85] tabular-nums">/ {formatTimecode(duration)}</span>
              <input
                type="range"
                aria-label="Playhead"
                min={0}
                max={Math.max(duration, 0.1)}
                step={0.05}
                value={Math.min(time, Math.max(duration, 0.1))}
                onChange={(event) => seekTo(Number(event.target.value))}
                className="mx-1 min-w-0 flex-1 accent-[#5aa9ff]"
              />
              <button
                type="button"
                className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full bg-[#00c2c8] text-[#061415] transition hover:bg-[#3fdfe4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#24d3d8] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none"
                onClick={togglePlay}
                disabled={duration <= 0}
                aria-label={playing ? "Pause timeline" : "Play timeline"}
                title={playing ? "Pause" : "Play"}
              >
                {playing ? (
                  <Pause className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Play className="ml-0.5 h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <select
                aria-label="Aspect ratio"
                value={project.aspect}
                onChange={(event) => changeAspect(event.target.value)}
                className="h-7 rounded-md border border-[#2c2c32] bg-[#141417] px-1.5 text-[11px] text-[#e6e6ea]"
              >
                {ASPECTS.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.id}
                  </option>
                ))}
              </select>
              <GuideToggle label={previewFull ? "Exit fullscreen preview" : "Fullscreen preview"} pressed={previewFull} onClick={togglePreviewFullscreen}>
                <Maximize className="h-3 w-3" aria-hidden="true" /> <span className="sr-only">Fullscreen</span>
              </GuideToggle>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 px-2 pb-1.5">
              <button
                type="button"
                className={NAV_BTN}
                onClick={() => {
                  engineRef.current?.pause();
                  seekTo(0);
                }}
                aria-label="Go to the start"
                title="Go to the start"
              >
                <SkipBack className="h-3 w-3" aria-hidden="true" /> Start
              </button>
              <label className="flex items-center gap-1 text-[10px] text-[#9c9ca5]">
                Speed
                <select
                  aria-label="Playback speed"
                  value={String(playbackRate)}
                  onChange={(event) => changePlaybackRate(Number(event.target.value))}
                  className="h-6 rounded border border-[#2c2c32] bg-[#141417] px-1 text-[10px] text-[#e6e6ea]"
                >
                  {[0.5, 0.75, 1, 1.5, 2].map((value) => (
                    <option key={value} value={String(value)}>
                      {value}×
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1 text-[10px] text-[#9c9ca5]">
                Resolution
                <select
                  aria-label="Preview resolution"
                  value={proxyOn ? "half" : "full"}
                  onChange={(event) => {
                    if ((event.target.value === "half") !== proxyOn) toggleProxy();
                  }}
                  className="h-6 rounded border border-[#2c2c32] bg-[#141417] px-1 text-[10px] text-[#e6e6ea]"
                >
                  <option value="full">Full</option>
                  <option value="half">Half (proxy)</option>
                </select>
              </label>
              <span className="ml-auto flex items-center gap-1">
                <GuideToggle label="Safe zone guides" pressed={safeZoneOn} onClick={() => setSafeZoneOn((value) => !value)}>
                  <Shield className="h-3 w-3" aria-hidden="true" /> Safe zones
                </GuideToggle>
                <GuideToggle label="Grid guides" pressed={gridGuidesOn} onClick={() => setGridGuidesOn((value) => !value)}>
                  <Grid3x3 className="h-3 w-3" aria-hidden="true" /> Grid
                </GuideToggle>
              </span>
            </div>
          </div>
        </section>

        {step === "media" && (
          <>
          <section aria-label="Editor media library" className={`${panelClass} p-3 sm:p-4`}>
            <h2 className="text-sm font-semibold text-[#eaf2ff]">Media library</h2>
            <p className="mt-1 text-[11px] text-[#8fa7c7]">Videos, music, sound files and images for this project.</p>
            <div className="mt-3">
              <button
                type="button"
                className={secondaryBtn}
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                aria-label="Add media files"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                {busy ? "Reading…" : "Add media"}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="video/*,audio/*,image/*"
                multiple
                className="sr-only"
                aria-label="Choose media files"
                onChange={(event) => void handleFiles(event.target.files)}
              />
            </div>
            <ul className="mt-3 max-h-[300px] space-y-1.5 overflow-y-auto pr-1">
              {catalog.length === 0 && (
                <li className="rounded-lg border border-dashed border-[#223650] px-3 py-4 text-center text-xs text-[#6f88a8]">
                  No media yet. Add a video, a song, or an image.
                </li>
              )}
              {catalog.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-1.5 rounded-lg border border-[#1c3049] bg-[#0a1526] px-2 py-1.5"
                >
                  {item.kind === "video" ? (
                    <Film className="h-4 w-4 shrink-0 text-[#5aa9ff]" aria-hidden="true" />
                  ) : item.kind === "image" ? (
                    <ImageIcon className="h-4 w-4 shrink-0 text-[#5aa9ff]" aria-hidden="true" />
                  ) : (
                    <Music className="h-4 w-4 shrink-0 text-[#7fd0ff]" aria-hidden="true" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-[#e6effc]" title={item.name}>
                      {item.name}
                    </span>
                    <span className="block text-[10px] text-[#6f88a8]">
                      {item.group === "voice" ? "Prompter voice · " : ""}
                      {formatTimecode(item.duration)}
                    </span>
                  </span>
                  <button
                    type="button"
                    className={ghostBtn}
                    onClick={() => addCatalogItem(item)}
                    aria-label={`Add ${item.name} to timeline`}
                    title="Add to timeline"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  {item.group === "media" && (
                    <ConfirmButton
                      label="Remove"
                      confirmLabel="Remove?"
                      ariaLabel={`Remove ${item.name} from the library`}
                      className={ghostBtn}
                      onConfirm={() => removeMediaItem(item.id)}
                    />
                  )}
                </li>
              ))}
            </ul>
            {storage && storage.supported && (
              <p className="mt-3 text-[11px] text-[#6f88a8]">
                Browser storage: {storage.percent}% used
                {storage.quota > 0 ? ` of ${formatMediaBytes(storage.quota)}` : ""}.
              </p>
            )}
            {storageMessage && (
              <p
                role="alert"
                className="mt-2 rounded-lg border border-[#4a4468] bg-[#1c1f3d] px-3 py-2 text-[11px] text-[#f0d9a8]"
              >
                {storageMessage}
              </p>
            )}
          </section>

          <FoldPanel
            label="Voiceover recorder"
            title="Voiceover"
            hint="Record your voice over the timeline"
            forceOpen={recState !== "idle"}
            action={
              recState === "recording" ? (
                <>
                  <span className="hidden items-center gap-1.5 text-[11px] font-semibold text-[#ffb9b0] tabular-nums sm:inline-flex">
                    <span className="h-2 w-2 rounded-full bg-[#ff6b6b]" aria-hidden="true" />
                    {formatTimecode(recElapsed)}
                  </span>
                  <button
                    type="button"
                    className={dangerBtn}
                    onClick={stopVoiceover}
                    aria-label="Stop voiceover recording"
                  >
                    <Square className="h-3.5 w-3.5" aria-hidden="true" />
                    Stop recording
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className={`${primaryBtn} px-3 py-1.5 text-xs`}
                  onClick={() => void startVoiceover()}
                  disabled={recState !== "idle" || busy || exporting}
                  aria-label="Record voiceover"
                >
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  {recState === "starting" ? "Starting…" : recState === "saving" ? "Saving…" : "Record voiceover"}
                </button>
              )
            }
          >
            <p className="text-[11px] text-[#8fa7c7]">
              Record your voice while the timeline plays. The take goes on the first audio track at the playhead. Use
              headphones so the speaker sound does not get into the microphone.
            </p>
            {recState === "recording" ? (
              <p className="mt-2 text-[11px] text-[#8fa7c7]">
                Started at {formatTimecode(recStart)}.{" "}
                {recEnd > 0
                  ? `The timeline stops at ${formatTimecode(recEnd)} and ends the take.`
                  : "Click Stop recording when you are done."}
              </p>
            ) : (
              <p className="mt-2 text-[11px] text-[#6f88a8]">
                {project.timeline.clips.length === 0
                  ? "The timeline is empty. Add media first so the take has something to play under."
                  : "The timeline plays from the playhead. Move the playhead first to pick where the take starts."}
              </p>
            )}
            {recError && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-xs text-[#ffb9b0]"
              >
                {recError}
              </p>
            )}
          </FoldPanel>
            <div className="rounded-xl border border-[#1c3049] bg-[#0c1729] px-3 py-2.5">
              <p className="text-xs text-[#c5d8f0]">
                {project.timeline.clips.length === 0
                  ? "Your timeline is empty. Press + on a file to place it at the playhead."
                  : `${project.timeline.clips.length} clips on the timeline · ${formatTimecode(duration)}.`}
              </p>
              <button
                type="button"
                className={`${primaryBtn} mt-2`}
                onClick={() => onStep("edit")}
                aria-label="Go to the Edit step"
              >
                Continue to Edit
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </>
        )}

        {step === "export" && (
          <section aria-label="Export video" className={`${panelClass} p-3 sm:p-4`}>
            <h2 className="text-sm font-semibold text-[#eaf2ff]">Export</h2>
            <p className="mt-1 text-xs text-[#8fa7c7]">
              Renders in real time in this browser. Keep this tab open until it ends.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="block">
                <span className={labelClass}>Format</span>
                <select
                  aria-label="Project format"
                  className={inputClass}
                  value={project.aspect}
                  disabled={exporting}
                  onChange={(event) => {
                    const aspect = event.target.value as AspectId;
                    if (ASPECTS.some((entry) => entry.id === aspect)) {
                      onUpdate((current) => ({ ...current, aspect }));
                    }
                  }}
                >
                  {ASPECTS.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.short} ({entry.id})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className={labelClass}>Quality</span>
                <select
                  aria-label="Export quality"
                  className={inputClass}
                  value={qualityId}
                  disabled={exporting}
                  onChange={(event) => setQualityId(event.target.value)}
                >
                  {EXPORT_QUALITIES.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.label}
                    </option>
                  ))}
                </select>
              </label>
              <div>
                <span className={labelClass}>Estimated file size</span>
                <p className="text-sm text-[#e6effc]">{estimateExportText(exportLength, quality, bitrateId)}</p>
                <p className="text-[11px] text-[#6f88a8]">
                  Frame: {exportFrame.width} × {exportFrame.height} · {project.aspect}
                </p>
              </div>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="block">
                <span className={labelClass}>File format</span>
                <select
                  aria-label="Export format"
                  className={inputClass}
                  value={formatId}
                  disabled={exporting}
                  onChange={(event) => setFormatId(event.target.value as ExportFormatId)}
                >
                  {EXPORT_FORMATS.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.label}
                    </option>
                  ))}
                </select>
                {!formatSupport.mp4 && (
                  <span className="mt-1 block text-[11px] text-[#6f88a8]">
                    This browser cannot record MP4. Auto uses WebM instead.
                  </span>
                )}
              </label>
              <label className="block">
                <span className={labelClass}>Frame rate</span>
                <select
                  aria-label="Export frame rate"
                  className={inputClass}
                  value={fpsId}
                  disabled={exporting}
                  onChange={(event) => setFpsId(event.target.value)}
                >
                  {EXPORT_FRAME_RATES.map((rate) => (
                    <option key={rate} value={String(rate)}>
                      {rate} fps
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className={labelClass}>Video bitrate</span>
                <select
                  aria-label="Export bitrate"
                  className={inputClass}
                  value={bitrateId}
                  disabled={exporting}
                  onChange={(event) => setBitrateId(event.target.value as ExportBitrateId)}
                >
                  {EXPORT_BITRATES.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.label} ({((quality.videoKbps * entry.multiplier) / 1000).toFixed(1)} Mbps)
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="mt-3 flex items-start gap-2 text-xs text-[#c5d8f0]">
              <input
                type="checkbox"
                aria-label="Export the in–out range only"
                className="mt-0.5 h-4 w-4 accent-[#308CF0]"
                checked={exportUsesRange}
                disabled={exporting || !hasPlayRange}
                onChange={(event) => setExportRangeOnly(event.target.checked)}
              />
              <span>
                Export the in–out range only
                <span className="block text-[11px] text-[#6f88a8]">
                  {hasPlayRange
                    ? `Exports ${formatTimecode(rangeStart)} → ${formatTimecode(rangeEnd)} (${formatTimecode(rangeEnd - rangeStart)}). Uncheck to export the whole timeline.`
                    : "Set an in and out point on the timeline to export a range. Without a range, the whole timeline is exported."}
                </span>
              </span>
            </label>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={secondaryBtn}
                onClick={() => void saveCover()}
                disabled={exporting || duration <= 0 || recState !== "idle"}
                aria-label="Save cover image"
                title="Saves the frame at the playhead as a PNG cover image"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Save cover image
              </button>
              <span className="text-[11px] text-[#6f88a8]">Cover image comes from the frame at the playhead.</span>
            </div>
            <button
              type="button"
              className={`${primaryBtn} mt-3 w-full`}
              onClick={() => void runExport()}
              disabled={exporting || duration <= 0 || recState !== "idle"}
              aria-label="Export timeline video"
              title={exportUsesRange ? `Export only ${formatTimecode(rangeStart)} → ${formatTimecode(rangeEnd)}` : "Export the whole timeline"}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {exporting ? "Exporting…" : "Export video"}
            </button>
            {exporting && (
              <div className="mt-3" aria-live="polite">
                <p className="text-xs text-[#c5d8f0]">Rendering… {Math.round(exportProgress * 100)}%</p>
                <div
                  className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#152a47]"
                  role="progressbar"
                  aria-label="Export progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(exportProgress * 100)}
                >
                  <div
                    className="h-full rounded-full bg-[#5aa9ff] transition-[width] duration-200 motion-reduce:transition-none"
                    style={{ width: `${Math.round(exportProgress * 100)}%` }}
                  />
                </div>
                <button
                  type="button"
                  className={`${secondaryBtn} mt-2`}
                  onClick={() => {
                    cancelExportRef.current = true;
                  }}
                >
                  Cancel export
                </button>
              </div>
            )}
            {exportError && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-xs text-[#ffb9b0]"
              >
                {exportError}
              </p>
            )}
            {exportResult && (
              <div className="mt-4 rounded-xl border border-[#223650] bg-[#0a1526] p-3">
                <p className="text-xs text-[#c5d8f0]">
                  Exported {exportResult.width} × {exportResult.height} video ({formatMediaBytes(exportResult.size)},{" "}
                  {formatTimecode(exportResult.duration)}).
                </p>
                <a
                  href={exportResult.url}
                  download={exportResult.name}
                  className={`${primaryBtn} mt-2`}
                  aria-label="Download exported video"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download video
                </a>
                <video
                  controls
                  src={exportResult.url}
                  className="mt-3 max-h-72 w-full rounded-lg bg-black"
                  aria-label="Exported video player"
                />
              </div>
            )}
          </section>
        )}

        {step === "edit" && (
          <div
            className={`relative min-w-0 ${editGrid ? "h-full min-h-0" : "space-y-4"} ${inspectorCollapsed ? "hidden" : ""}`}
            style={editGrid ? { gridColumn: 3, gridRow: 3 } : undefined}
          >
          {editGrid && (
          <div
            role="separator"
            aria-label="Resize clip inspector"
            aria-orientation="vertical"
            tabIndex={0}
            title="Drag to resize the inspector. Double-click to reset."
            onPointerDown={(event) => beginPanelResize("inspector", event)}
            onDoubleClick={() => setInspectorWidth(340)}
            onKeyDown={(event) => nudgePanel("inspector", event)}
            className="absolute -left-2 top-0 z-20 h-full w-4 cursor-col-resize touch-none"
          />
          )}
          <section aria-label="Clip inspector" className={`min-w-0 space-y-2.5 rounded-lg border border-[#26262a] bg-[#161618] p-2.5 ${editGrid ? "h-full overflow-y-auto" : ""}`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[11px] font-semibold tracking-wide text-[#e6e6ea] uppercase">Inspector</h2>
              {selected && <span className="truncate text-[10px] text-[#7b7b85]">{selected.name}</span>}
            </div>
            {!selected && !multiSelected && (
              <p className="mt-2 text-xs text-[#8fa7c7]">
                Select a clip on the timeline to edit it. Drag a clip to move it, or drag its edges to trim it.
              </p>
            )}
            {multiSelected && (
              <div className="mt-3 space-y-2">
                <p className="text-xs text-[#c5d8f0]">
                  {selectedClips.length} clips selected. Drag any selected clip to move them together, or use the buttons
                  below.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {!areClipsGrouped(selectedClips, "link-") && (
                    <button type="button" className={secondaryBtn} onClick={() => linkSelected(true)} aria-label="Link selected clips">
                      Link clips
                    </button>
                  )}
                  {selectedClips.some((clip) => clip.groupId.startsWith("link-")) && (
                    <button type="button" className={secondaryBtn} onClick={() => linkSelected(false)} aria-label="Unlink selected clips">
                      Unlink clips
                    </button>
                  )}
                  {!areClipsGrouped(selectedClips, "grp-") && (
                    <button type="button" className={secondaryBtn} onClick={() => groupSelected(true)} aria-label="Group selected clips">
                      Group clips
                    </button>
                  )}
                  {selectedClips.some((clip) => clip.groupId.startsWith("grp-")) && (
                    <button type="button" className={secondaryBtn} onClick={() => groupSelected(false)} aria-label="Ungroup selected clips">
                      Ungroup clips
                    </button>
                  )}
                  {selectedClips.length >= 2 && selectedClips.every((clip) => clip.kind !== "nest") && (
                    <button type="button" className={secondaryBtn} onClick={nestSelected} aria-label="Nest selected clips">
                      Nest clips
                    </button>
                  )}
                  {selectedClips.length >= 2 && (
                    <button type="button" className={secondaryBtn} onClick={reverseSelectionOrder} aria-label="Reverse clip order">
                      Reverse order
                    </button>
                  )}
                  <ConfirmButton
                    label="Delete clips"
                    confirmLabel="Delete clips?"
                    ariaLabel="Delete selected clips"
                    className={secondaryBtn}
                    onConfirm={deleteSelectedClips}
                  />
                  <button type="button" className={secondaryBtn} onClick={() => selectOnly(null)} aria-label="Clear clip selection">
                    Clear selection
                  </button>
                </div>
              </div>
            )}
            {selected && (
              <div className="mt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#e6effc]">{selected.name}</span>
                  <span className="rounded-full border border-[#223650] bg-[#0a1526] px-2 py-0.5 text-[10px] font-medium text-[#9db4d2]">
                    {selectedTrack?.name ?? "Track"} · {formatTimecode(selected.startSec)} → {formatTimecode(selectedEnd)}
                  </span>
                </div>
                {locked && (
                  <p className="mt-2 rounded-lg border border-[#4a4468] bg-[#1c1f3d] px-3 py-2 text-[11px] text-[#f0d9a8]">
                    This track is locked. Unlock it in the timeline to change this clip.
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    className={secondaryBtn}
                    onClick={splitSelected}
                    disabled={locked || !inside}
                    title={inside ? "Split at the playhead" : "Move the playhead inside this clip to split it"}
                    aria-label="Split clip at playhead"
                  >
                    <Scissors className="h-4 w-4" aria-hidden="true" />
                    Split
                  </button>
                  <button
                    type="button"
                    className={secondaryBtn}
                    onClick={trimStartSelected}
                    disabled={locked || !inside}
                    title="Trim the start to the playhead"
                    aria-label="Trim clip start to playhead"
                  >
                    Trim start
                  </button>
                  <button
                    type="button"
                    className={secondaryBtn}
                    onClick={trimEndSelected}
                    disabled={locked || !inside}
                    title="Trim the end to the playhead"
                    aria-label="Trim clip end to playhead"
                  >
                    Trim end
                  </button>
                  <button
                    type="button"
                    className={secondaryBtn}
                    onClick={duplicateSelected}
                    disabled={locked}
                    aria-label="Duplicate clip"
                  >
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    Duplicate
                  </button>
                  <button
                    type="button"
                    className={secondaryBtn}
                    onClick={() => moveSelectedAcrossTracks(-1)}
                    disabled={locked || !clipTrackTarget(selected, -1)}
                    aria-label="Move clip up"
                    title="Move this clip to the track above"
                  >
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                    Move up
                  </button>
                  <button
                    type="button"
                    className={secondaryBtn}
                    onClick={() => moveSelectedAcrossTracks(1)}
                    disabled={locked || !clipTrackTarget(selected, 1)}
                    aria-label="Move clip down"
                    title="Move this clip to the track below"
                  >
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    Move down
                  </button>
                  {selected.kind === "video" && selected.sourceId && (
                    <button
                      type="button"
                      className={secondaryBtn}
                      onClick={detachSelected}
                      disabled={locked}
                      aria-label="Detach audio from clip"
                    >
                      <Unlink className="h-4 w-4" aria-hidden="true" />
                      Detach audio
                    </button>
                  )}
                  {selected.groupId && (
                    <button
                      type="button"
                      className={secondaryBtn}
                      onClick={() => (selected.groupId.startsWith("link-") ? linkSelected(false) : groupSelected(false))}
                      disabled={locked}
                      aria-label={selected.groupId.startsWith("link-") ? "Unlink clips" : "Ungroup clips"}
                    >
                      <Unlink className="h-4 w-4" aria-hidden="true" />
                      {selected.groupId.startsWith("link-") ? "Unlink clips" : "Ungroup clips"}
                    </button>
                  )}
                  <ConfirmButton
                    label="Delete"
                    confirmLabel="Delete clip?"
                    ariaLabel="Delete selected clip"
                    className={secondaryBtn}
                    onConfirm={deleteSelected}
                  />
                </div>

                <div key={selected.id} className="mt-4 space-y-2">
                <InspectorSection title="Basics" hint="Text, timing and motion" defaultOpen>
                {selected.kind === "text" && (
                  <div className="mb-4 space-y-3">
                    <label className="block">
                      <span className={labelClass}>Text</span>
                      <textarea
                        aria-label="Clip text"
                        className={`${inputClass} min-h-20`}
                        value={selected.text}
                        disabled={locked}
                        onChange={(event) => {
                          const value = event.target.value;
                          commit((timeline) => setTimelineClipText(timeline, selected.id, value));
                        }}
                      />
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-[#8fa7c7]">Style preset:</span>
                      {TEXT_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          className={ghostBtn}
                          disabled={locked}
                          aria-label={`Apply ${preset.label} style`}
                          onClick={() => commit((timeline) => setTimelineClipTextStyle(timeline, selected.id, preset.style))}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <label className="block">
                        <span className={labelClass}>Size: {selected.textStyle.size}%</span>
                        <input
                          type="range"
                          aria-label="Text size"
                          min={2}
                          max={20}
                          step={0.5}
                          value={selected.textStyle.size}
                          disabled={locked}
                          onChange={(event) => {
                            const value = Number(event.target.value);
                            commit((timeline) => setTimelineClipTextStyle(timeline, selected.id, { size: value }));
                          }}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                      <label className="block">
                        <span className={labelClass}>Color</span>
                        <select
                          aria-label="Text color"
                          className={inputClass}
                          value={selected.textStyle.color}
                          disabled={locked}
                          onChange={(event) => {
                            const value = event.target.value;
                            commit((timeline) => setTimelineClipTextStyle(timeline, selected.id, { color: value }));
                          }}
                        >
                          {TEXT_COLORS.map((entry) => (
                            <option key={entry.value} value={entry.value}>
                              {entry.label}
                            </option>
                          ))}
                          {!textColorKnown && <option value={selected.textStyle.color}>Custom</option>}
                        </select>
                      </label>
                      <label className="block">
                        <span className={labelClass}>Align</span>
                        <select
                          aria-label="Text alignment"
                          className={inputClass}
                          value={selected.textStyle.align}
                          disabled={locked}
                          onChange={(event) => {
                            const value = event.target.value as TimelineTextStyle["align"];
                            commit((timeline) => setTimelineClipTextStyle(timeline, selected.id, { align: value }));
                          }}
                        >
                          <option value="left">Left</option>
                          <option value="center">Center</option>
                          <option value="right">Right</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className={labelClass}>Position</span>
                        <select
                          aria-label="Text position"
                          className={inputClass}
                          value={selected.textStyle.position}
                          disabled={locked}
                          onChange={(event) => {
                            const value = event.target.value as TimelineTextStyle["position"];
                            commit((timeline) => setTimelineClipTextStyle(timeline, selected.id, { position: value }));
                          }}
                        >
                          <option value="top">Top</option>
                          <option value="middle">Middle</option>
                          <option value="bottom">Bottom</option>
                        </select>
                      </label>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-[#d5e3f7]">
                      <input
                        type="checkbox"
                        aria-label="Text background box"
                        checked={selected.textStyle.background}
                        disabled={locked}
                        onChange={(event) => {
                          const value = event.target.checked;
                          commit((timeline) => setTimelineClipTextStyle(timeline, selected.id, { background: value }));
                        }}
                        className="h-4 w-4 accent-[#5aa9ff]"
                      />
                      Dark box behind the text
                    </label>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <label className="block">
                        <span className={labelClass}>Font</span>
                        <select
                          aria-label="Text font"
                          className={inputClass}
                          value={selected.textStyle.font}
                          disabled={locked}
                          onChange={(event) => {
                            const value = event.target.value as TimelineTextStyle["font"];
                            commit((timeline) => setTimelineClipTextStyle(timeline, selected.id, { font: value }));
                          }}
                        >
                          {TEXT_FONTS.map((entry) => (
                            <option key={entry.id} value={entry.id}>
                              {entry.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className={labelClass}>Entrance animation</span>
                        <select
                          aria-label="Text animation"
                          className={inputClass}
                          value={selected.textStyle.animation}
                          disabled={locked}
                          onChange={(event) => {
                            const value = event.target.value as TimelineTextStyle["animation"];
                            commit((timeline) => setTimelineClipTextStyle(timeline, selected.id, { animation: value }));
                          }}
                        >
                          {TEXT_ANIMATIONS.map((entry) => (
                            <option key={entry.id} value={entry.id}>
                              {entry.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className={labelClass}>Outline: {Math.round(selected.textStyle.outline * 100)}%</span>
                        <input
                          type="range"
                          aria-label="Text outline"
                          min={0}
                          max={MAX_TEXT_OUTLINE}
                          step={0.01}
                          value={selected.textStyle.outline}
                          disabled={locked}
                          onChange={(event) => {
                            const value = Number(event.target.value);
                            commit((timeline) => setTimelineClipTextStyle(timeline, selected.id, { outline: value }));
                          }}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                      <label className="block">
                        <span className={labelClass}>Outline colour</span>
                        <select
                          aria-label="Text outline color"
                          className={inputClass}
                          value={selected.textStyle.outlineColor}
                          disabled={locked}
                          onChange={(event) => {
                            const value = event.target.value;
                            commit((timeline) => setTimelineClipTextStyle(timeline, selected.id, { outlineColor: value }));
                          }}
                        >
                          {TEXT_COLORS.map((entry) => (
                            <option key={entry.value} value={entry.value}>
                              {entry.label}
                            </option>
                          ))}
                          {!TEXT_COLORS.some((entry) => entry.value === selected.textStyle.outlineColor) && (
                            <option value={selected.textStyle.outlineColor}>Custom</option>
                          )}
                        </select>
                      </label>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-[#d5e3f7]">
                      <input
                        type="checkbox"
                        aria-label="Text shadow"
                        checked={selected.textStyle.shadow}
                        disabled={locked}
                        onChange={(event) => {
                          const value = event.target.checked;
                          commit((timeline) => setTimelineClipTextStyle(timeline, selected.id, { shadow: value }));
                        }}
                        className="h-4 w-4 accent-[#5aa9ff]"
                      />
                      Drop shadow behind the letters
                    </label>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {selected.kind !== "text" && (
                    <label className="block">
                      <span className={labelClass}>Speed: {selected.speed.toFixed(2)}×</span>
                      <input
                        type="range"
                        aria-label="Clip speed"
                        min={0.25}
                        max={4}
                        step={0.05}
                        value={selected.speed}
                        disabled={locked}
                        onChange={(event) => {
                          const value = Number(event.target.value);
                          commit((timeline) => setTimelineClipSpeed(timeline, selected.id, value));
                        }}
                        className="w-full accent-[#5aa9ff]"
                      />
                    </label>
                  )}
                  {selected.kind !== "text" && selected.kind !== "shape" && (
                    <label className="block">
                      <span className={labelClass}>Speed curve</span>
                      <select
                        aria-label="Clip speed curve"
                        className={inputClass}
                        value={selected.speedCurve}
                        disabled={locked}
                        onChange={(event) => {
                          const value = event.target.value as SpeedCurveId;
                          commit((timeline) => setTimelineClipSpeedCurve(timeline, selected.id, value));
                        }}
                      >
                        {SPEED_CURVES.map((entry) => (
                          <option key={entry.id} value={entry.id}>
                            {entry.label}
                          </option>
                        ))}
                      </select>
                      <span className="mt-1 block text-[11px] text-[#6f88a8]">
                        {SPEED_CURVES.find((entry) => entry.id === selected.speedCurve)?.hint ?? ""}
                      </span>
                    </label>
                  )}
                  <label className="block">
                    <span className={labelClass}>Clip effect</span>
                    <select
                      aria-label="Clip effect"
                      className={inputClass}
                      value={selected.effect}
                      disabled={locked}
                      onChange={(event) => {
                        const value = event.target.value;
                        commit((timeline) => setTimelineClipEffect(timeline, selected.id, value));
                      }}
                    >
                      {CLIP_EFFECTS.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.label}
                        </option>
                      ))}
                      {selected.effect && !CLIP_EFFECTS.some((entry) => entry.id === selected.effect) && (
                        <option value={selected.effect}>Custom</option>
                      )}
                    </select>
                  </label>
                  {(selected.kind === "video" || selected.kind === "image") && (
                    <div className="rounded-lg border border-[#1c3049] bg-[#0b1829]/60 p-2.5 sm:col-span-2 lg:col-span-3">
                      <p className={INSPECTOR_SUBHEAD}>Transition into this clip</p>
                      <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <label className="block">
                          <span className={labelClass}>Transition</span>
                          <select
                            aria-label="Clip transition"
                            className={inputClass}
                            value={selected.transition}
                            disabled={locked}
                            onChange={(event) => {
                              const value = event.target.value;
                              commit((timeline) => setTimelineClipTransition(timeline, selected.id, { type: value }));
                            }}
                          >
                            <option value="">None</option>
                            {TRANSITION_GROUPS.map((group) => (
                              <optgroup key={group.id} label={group.label}>
                                {group.items.map((entry) => (
                                  <option key={entry.id} value={entry.id}>
                                    {entry.label}
                                  </option>
                                ))}
                              </optgroup>
                            ))}
                          </select>
                        </label>
                        {selected.transition && (
                          <>
                            <label className="block">
                              <span className={labelClass}>
                                Transition length: {Math.min(selectedLength, selected.transitionSec).toFixed(1)} s
                              </span>
                              <input
                                type="range"
                                aria-label="Transition length"
                                min={MIN_TRANSITION_SECONDS}
                                max={MAX_TRANSITION_SECONDS}
                                step={0.1}
                                value={Math.min(MAX_TRANSITION_SECONDS, Math.max(MIN_TRANSITION_SECONDS, selected.transitionSec))}
                                disabled={locked}
                                onChange={(event) => {
                                  const value = Number(event.target.value);
                                  commit((timeline) => setTimelineClipTransition(timeline, selected.id, { sec: value }));
                                }}
                                className="w-full accent-[#5aa9ff]"
                              />
                            </label>
                            <label className="block">
                              <span className={labelClass}>Direction</span>
                              <select
                                aria-label="Transition direction"
                                className={inputClass}
                                value={selected.transitionDirection}
                                disabled={locked}
                                onChange={(event) => {
                                  const value = event.target.value;
                                  commit((timeline) => setTimelineClipTransition(timeline, selected.id, { direction: value }));
                                }}
                              >
                                {TRANSITION_DIRECTIONS.map((entry) => (
                                  <option key={entry.id} value={entry.id}>
                                    {entry.label}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="block">
                              <span className={labelClass}>Easing</span>
                              <select
                                aria-label="Transition easing"
                                className={inputClass}
                                value={selected.transitionEase}
                                disabled={locked}
                                onChange={(event) => {
                                  const value = event.target.value;
                                  commit((timeline) => setTimelineClipTransition(timeline, selected.id, { ease: value }));
                                }}
                              >
                                {TRANSITION_EASES.map((entry) => (
                                  <option key={entry.id} value={entry.id}>
                                    {entry.label}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="block">
                              <span className={labelClass}>Speed: {selected.transitionSpeed.toFixed(2)}×</span>
                              <input
                                type="range"
                                aria-label="Transition speed"
                                min={0.25}
                                max={4}
                                step={0.05}
                                value={selected.transitionSpeed}
                                disabled={locked}
                                onChange={(event) => {
                                  const value = Number(event.target.value);
                                  commit((timeline) => setTimelineClipTransition(timeline, selected.id, { speed: value }));
                                }}
                                className="w-full accent-[#5aa9ff]"
                              />
                            </label>
                            <label className="block">
                              <span className={labelClass}>Intensity: {Math.round(selected.transitionIntensity * 100)}%</span>
                              <input
                                type="range"
                                aria-label="Transition intensity"
                                min={0}
                                max={1}
                                step={0.05}
                                value={selected.transitionIntensity}
                                disabled={locked}
                                onChange={(event) => {
                                  const value = Number(event.target.value);
                                  commit((timeline) => setTimelineClipTransition(timeline, selected.id, { intensity: value }));
                                }}
                                className="w-full accent-[#5aa9ff]"
                              />
                            </label>
                            <label className="block">
                              <span className={labelClass}>Start position: {Math.round(selected.transitionStart * 100)}%</span>
                              <input
                                type="range"
                                aria-label="Transition start position"
                                min={0}
                                max={1}
                                step={0.05}
                                value={selected.transitionStart}
                                disabled={locked}
                                onChange={(event) => {
                                  const value = Number(event.target.value);
                                  commit((timeline) => setTimelineClipTransition(timeline, selected.id, { start: value }));
                                }}
                                className="w-full accent-[#5aa9ff]"
                              />
                            </label>
                            <label className="block">
                              <span className={labelClass}>End position: {Math.round(selected.transitionEnd * 100)}%</span>
                              <input
                                type="range"
                                aria-label="Transition end position"
                                min={0}
                                max={1}
                                step={0.05}
                                value={selected.transitionEnd}
                                disabled={locked}
                                onChange={(event) => {
                                  const value = Number(event.target.value);
                                  commit((timeline) => setTimelineClipTransition(timeline, selected.id, { end: value }));
                                }}
                                className="w-full accent-[#5aa9ff]"
                              />
                            </label>
                          </>
                        )}
                      </div>
                      {selected.transition && (
                        <>
                          <span className="mt-2 block text-[11px] text-[#6f88a8]">
                            {transitionPrev
                              ? `Blends with "${transitionPrev.name}" over the first ${Math.min(selectedLength, selected.transitionSec).toFixed(1)} s of this clip.`
                              : "No clip touches the start of this clip on its track, so it enters on its own."}
                          </span>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              className={ghostBtn}
                              onClick={previewSelectedTransition}
                              disabled={locked}
                              aria-label="Preview transition"
                            >
                              Preview
                            </button>
                            <button
                              type="button"
                              className={ghostBtn}
                              onClick={(event) => openTransitionMenu(event.currentTarget)}
                              disabled={locked}
                              aria-label="Replace transition"
                            >
                              Replace transition
                            </button>
                            <button
                              type="button"
                              className={ghostBtn}
                              onClick={removeSelectedTransition}
                              disabled={locked}
                              aria-label="Remove transition"
                            >
                              Remove transition
                            </button>
                            <button
                              type="button"
                              className={ghostBtn}
                              onClick={saveTransitionFavorite}
                              disabled={locked}
                              aria-label="Save as favorite"
                            >
                              Save as favorite
                            </button>
                            <button
                              type="button"
                              className={ghostBtn}
                              onClick={applySelectedTransitionToAllCuts}
                              disabled={locked}
                              aria-label="Apply to all cuts"
                            >
                              Apply to all cuts
                            </button>
                          </div>
                          {transitionFavorites.length > 0 && (
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] text-[#8fa7c7]">Favorites:</span>
                              {transitionFavorites.map((favorite) => (
                                <button
                                  key={favorite.name}
                                  type="button"
                                  className={ghostBtn}
                                  onClick={() => applyTransitionFavorite(favorite)}
                                  disabled={locked}
                                  aria-label={`Apply favorite ${favorite.name}`}
                                  title={`Apply ${favorite.name}`}
                                >
                                  {favorite.name}
                                </button>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                  {selected.kind !== "text" && (
                    <>
                      <label className="block">
                        <span className={labelClass}>Position X: {Math.round(selected.transform.x * 100)}%</span>
                        <input
                          type="range"
                          aria-label="Clip position X"
                          min={-1}
                          max={1}
                          step={0.02}
                          value={selected.transform.x}
                          disabled={locked}
                          onChange={(event) => {
                            const value = Number(event.target.value);
                            commit((timeline) => setTimelineClipTransform(timeline, selected.id, { x: value }));
                          }}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                      <label className="block">
                        <span className={labelClass}>Position Y: {Math.round(selected.transform.y * 100)}%</span>
                        <input
                          type="range"
                          aria-label="Clip position Y"
                          min={-1}
                          max={1}
                          step={0.02}
                          value={selected.transform.y}
                          disabled={locked}
                          onChange={(event) => {
                            const value = Number(event.target.value);
                            commit((timeline) => setTimelineClipTransform(timeline, selected.id, { y: value }));
                          }}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                      <label className="block">
                        <span className={labelClass}>Scale: {Math.round(selected.transform.scale * 100)}%</span>
                        <input
                          type="range"
                          aria-label="Clip scale"
                          min={0.1}
                          max={4}
                          step={0.05}
                          value={selected.transform.scale}
                          disabled={locked}
                          onChange={(event) => {
                            const value = Number(event.target.value);
                            commit((timeline) => setTimelineClipTransform(timeline, selected.id, { scale: value }));
                          }}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                      <label className="block">
                        <span className={labelClass}>Rotation: {Math.round(selected.transform.rotation)}°</span>
                        <input
                          type="range"
                          aria-label="Clip rotation"
                          min={-180}
                          max={180}
                          step={5}
                          value={selected.transform.rotation}
                          disabled={locked}
                          onChange={(event) => {
                            const value = Number(event.target.value);
                            commit((timeline) => setTimelineClipTransform(timeline, selected.id, { rotation: value }));
                          }}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                      <label className="block">
                        <span className={labelClass}>Opacity: {Math.round(selected.transform.opacity * 100)}%</span>
                        <input
                          type="range"
                          aria-label="Clip opacity"
                          min={0}
                          max={1}
                          step={0.05}
                          value={selected.transform.opacity}
                          disabled={locked}
                          onChange={(event) => {
                            const value = Number(event.target.value);
                            commit((timeline) => setTimelineClipTransform(timeline, selected.id, { opacity: value }));
                          }}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                    </>
                  )}
                </div>
                {(selected.kind === "video" || selected.kind === "image") && (
                  <div className="mt-4 border-t border-[#14263d] pt-3">
                    <p className={INSPECTOR_SUBHEAD}>Position and transform</p>
                    <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <label className="block">
                        <span className={labelClass}>Horizontal alignment</span>
                        <select
                          aria-label="Horizontal alignment"
                          className={inputClass}
                          value={selected.frame.alignX}
                          disabled={locked}
                          onChange={(event) =>
                            patchSelectedFrame({ alignX: event.target.value as TimelineAlignX })
                          }
                        >
                          <option value="left">Left</option>
                          <option value="center">Center</option>
                          <option value="right">Right</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className={labelClass}>Vertical alignment</span>
                        <select
                          aria-label="Vertical alignment"
                          className={inputClass}
                          value={selected.frame.alignY}
                          disabled={locked}
                          onChange={(event) =>
                            patchSelectedFrame({ alignY: event.target.value as TimelineAlignY })
                          }
                        >
                          <option value="top">Top</option>
                          <option value="middle">Middle</option>
                          <option value="bottom">Bottom</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className={labelClass}>Width: {Math.round(selected.frame.width * 100)}%</span>
                        <input
                          type="range"
                          aria-label="Clip width"
                          min={MIN_FRAME_SIZE}
                          max={MAX_FRAME_SIZE}
                          step={0.05}
                          value={selected.frame.width}
                          disabled={locked}
                          onChange={(event) => patchSelectedFrame({ width: Number(event.target.value) })}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                      <label className="block">
                        <span className={labelClass}>Height: {Math.round(selected.frame.height * 100)}%</span>
                        <input
                          type="range"
                          aria-label="Clip height"
                          min={MIN_FRAME_SIZE}
                          max={MAX_FRAME_SIZE}
                          step={0.05}
                          value={selected.frame.height}
                          disabled={locked}
                          onChange={(event) => patchSelectedFrame({ height: Number(event.target.value) })}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                      <label className="block">
                        <span className={labelClass}>Anchor X: {Math.round(selected.frame.anchorX * 100)}%</span>
                        <input
                          type="range"
                          aria-label="Clip anchor X"
                          min={0}
                          max={1}
                          step={0.05}
                          value={selected.frame.anchorX}
                          disabled={locked}
                          onChange={(event) => patchSelectedFrame({ anchorX: Number(event.target.value) })}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                      <label className="block">
                        <span className={labelClass}>Anchor Y: {Math.round(selected.frame.anchorY * 100)}%</span>
                        <input
                          type="range"
                          aria-label="Clip anchor Y"
                          min={0}
                          max={1}
                          step={0.05}
                          value={selected.frame.anchorY}
                          disabled={locked}
                          onChange={(event) => patchSelectedFrame({ anchorY: Number(event.target.value) })}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                      <label className="block sm:col-span-2">
                        <span className={labelClass}>Perspective: {selected.frame.perspective}</span>
                        <input
                          type="range"
                          aria-label="Perspective"
                          min={-MAX_PERSPECTIVE}
                          max={MAX_PERSPECTIVE}
                          step={1}
                          value={selected.frame.perspective}
                          disabled={locked}
                          onChange={(event) => patchSelectedFrame({ perspective: Number(event.target.value) })}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-[#8fa7c7]">Fit:</span>
                      <button
                        type="button"
                        className={ghostBtn}
                        disabled={locked}
                        aria-label="Fit to frame"
                        aria-pressed={selected.frame.fit === "fit"}
                        onClick={() => setSelectedFit("fit")}
                      >
                        Fit to frame
                      </button>
                      <button
                        type="button"
                        className={ghostBtn}
                        disabled={locked}
                        aria-label="Fill frame"
                        aria-pressed={selected.frame.fit === "fill"}
                        onClick={() => setSelectedFit("fill")}
                      >
                        Fill frame
                      </button>
                      <button
                        type="button"
                        className={ghostBtn}
                        disabled={locked}
                        aria-label="Stretch to frame"
                        aria-pressed={selected.frame.fit === "stretch"}
                        onClick={() => setSelectedFit("stretch")}
                      >
                        Stretch to frame
                      </button>
                      <span className="text-[11px] text-[#6f88a8]">
                        {selected.frame.fit === "fit"
                          ? "Shows the whole picture inside the frame."
                          : selected.frame.fit === "fill"
                            ? "Fills the frame and may cut the edges."
                            : selected.frame.fit === "stretch"
                              ? "Stretches the whole picture to the frame."
                              : "Uses the default fit for this track."}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-2">
                      <label className="flex items-center gap-2 text-xs text-[#d5e3f7]">
                        <input
                          type="checkbox"
                          aria-label="Mirror clip"
                          checked={selected.mirror}
                          disabled={locked}
                          onChange={(event) => {
                            const value = event.target.checked;
                            commit((timeline) => setTimelineClipMirror(timeline, selected.id, value));
                          }}
                          className="h-4 w-4 accent-[#5aa9ff]"
                        />
                        Horizontal flip
                      </label>
                      <label className="flex items-center gap-2 text-xs text-[#d5e3f7]">
                        <input
                          type="checkbox"
                          aria-label="Vertical flip"
                          checked={selected.frame.flipY}
                          disabled={locked}
                          onChange={(event) => patchSelectedFrame({ flipY: event.target.checked })}
                          className="h-4 w-4 accent-[#5aa9ff]"
                        />
                        Vertical flip
                      </label>
                      <label className="block">
                        <span className={labelClass}>Aspect ratio crop</span>
                        <select
                          aria-label="Aspect ratio crop"
                          className={`${inputClass} w-48`}
                          value={selected.frame.aspect}
                          disabled={locked}
                          onChange={(event) => patchSelectedFrame({ aspect: event.target.value })}
                        >
                          {CROP_ASPECTS.map((entry) => (
                            <option key={entry.id} value={entry.id}>
                              {entry.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <p className="mt-1 text-[11px] text-[#6f88a8]">
                      Free crop: set the crop edges one by one in Looks. Aspect ratio crop cuts the picture to the
                      chosen shape. Width and Height stretch the picture from its fit size.
                    </p>
                    <div className="mt-3">
                      <p className={INSPECTOR_SUBHEAD}>Corner positioning</p>
                      <div className="mt-2 grid grid-cols-1 gap-2">
                        {([
                          ["tlX", "Top left X"],
                          ["tlY", "Top left Y"],
                          ["trX", "Top right X"],
                          ["trY", "Top right Y"],
                          ["blX", "Bottom left X"],
                          ["blY", "Bottom left Y"],
                          ["brX", "Bottom right X"],
                          ["brY", "Bottom right Y"],
                        ] as const).map(([key, label]) => (
                          <label key={key} className="flex min-w-0 items-center gap-2 text-[11px] text-[#8fa7c7]">
                            <span className="w-24 shrink-0">{label}:</span>
                            <input
                              type="number"
                              aria-label={`${label} corner`}
                              className={`${inputClass} min-w-0 flex-1 py-1 text-xs`}
                              min={-50}
                              max={50}
                              step={1}
                              value={Math.round(selected.frame.corners[key] * 100)}
                              disabled={locked}
                              onChange={(event) => {
                                const value = Number(event.target.value);
                                if (!Number.isFinite(value)) return;
                                patchSelectedFrame({ corners: { ...selected.frame.corners, [key]: value / 100 } });
                              }}
                            />
                            <span>%</span>
                          </label>
                        ))}
                      </div>
                      <button
                        type="button"
                        className={`${ghostBtn} mt-2`}
                        disabled={locked}
                        aria-label="Reset perspective and corners"
                        onClick={() =>
                          patchSelectedFrame({
                            perspective: 0,
                            corners: { tlX: 0, tlY: 0, trX: 0, trY: 0, brX: 0, brY: 0, blX: 0, blY: 0 },
                          })
                        }
                      >
                        Reset perspective and corners
                      </button>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <label className="block">
                        <span className={labelClass}>Border: {Math.round(selected.frame.borderWidth * 1000) / 10}%</span>
                        <input
                          type="range"
                          aria-label="Border width"
                          min={0}
                          max={MAX_BORDER_WIDTH}
                          step={0.005}
                          value={selected.frame.borderWidth}
                          disabled={locked}
                          onChange={(event) => patchSelectedFrame({ borderWidth: Number(event.target.value) })}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                      <label className="block">
                        <span className={labelClass}>Border colour</span>
                        <select
                          aria-label="Border color"
                          className={inputClass}
                          value={selected.frame.borderColor}
                          disabled={locked}
                          onChange={(event) => patchSelectedFrame({ borderColor: event.target.value })}
                        >
                          {FRAME_COLORS.map((entry) => (
                            <option key={entry.value} value={entry.value}>
                              {entry.label}
                            </option>
                          ))}
                          {!FRAME_COLORS.some((entry) => entry.value === selected.frame.borderColor) && (
                            <option value={selected.frame.borderColor}>Custom</option>
                          )}
                        </select>
                      </label>
                      <label className="block">
                        <span className={labelClass}>Rounded corners: {Math.round(selected.frame.cornerRadius * 100)}%</span>
                        <input
                          type="range"
                          aria-label="Rounded corners"
                          min={0}
                          max={MAX_CORNER_RADIUS}
                          step={0.01}
                          value={selected.frame.cornerRadius}
                          disabled={locked}
                          onChange={(event) => patchSelectedFrame({ cornerRadius: Number(event.target.value) })}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                      <label className="block">
                        <span className={labelClass}>Reflection: {Math.round(selected.frame.reflection * 100)}%</span>
                        <input
                          type="range"
                          aria-label="Reflection"
                          min={0}
                          max={1}
                          step={0.05}
                          value={selected.frame.reflection}
                          disabled={locked}
                          onChange={(event) => patchSelectedFrame({ reflection: Number(event.target.value) })}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                      <label className="block">
                        <span className={labelClass}>Motion blur: {Math.round(selected.frame.motionBlur * 100)}%</span>
                        <input
                          type="range"
                          aria-label="Motion blur"
                          min={0}
                          max={1}
                          step={0.05}
                          value={selected.frame.motionBlur}
                          disabled={locked}
                          onChange={(event) => patchSelectedFrame({ motionBlur: Number(event.target.value) })}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                      <label className="flex items-center gap-2 text-xs text-[#d5e3f7]">
                        <input
                          type="checkbox"
                          aria-label="Shadow"
                          checked={selected.frame.shadow}
                          disabled={locked}
                          onChange={(event) => patchSelectedFrame({ shadow: event.target.checked })}
                          className="h-4 w-4 accent-[#5aa9ff]"
                        />
                        Drop shadow
                      </label>
                    </div>
                    {selected.frame.shadow && (
                      <div className="mt-2 grid gap-3 sm:grid-cols-3">
                        <label className="block">
                          <span className={labelClass}>Shadow blur: {Math.round(selected.frame.shadowBlur * 100)}%</span>
                          <input
                            type="range"
                            aria-label="Shadow blur"
                            min={0}
                            max={MAX_SHADOW_BLUR}
                            step={0.01}
                            value={selected.frame.shadowBlur}
                            disabled={locked}
                            onChange={(event) => patchSelectedFrame({ shadowBlur: Number(event.target.value) })}
                            className="w-full accent-[#5aa9ff]"
                          />
                        </label>
                        <label className="block">
                          <span className={labelClass}>
                            Shadow offset Y: {Math.round(selected.frame.shadowOffsetY * 100)}%
                          </span>
                          <input
                            type="range"
                            aria-label="Shadow offset Y"
                            min={-MAX_SHADOW_BLUR}
                            max={MAX_SHADOW_BLUR}
                            step={0.01}
                            value={selected.frame.shadowOffsetY}
                            disabled={locked}
                            onChange={(event) => patchSelectedFrame({ shadowOffsetY: Number(event.target.value) })}
                            className="w-full accent-[#5aa9ff]"
                          />
                        </label>
                        <label className="block">
                          <span className={labelClass}>Shadow opacity: {Math.round(selected.frame.shadowOpacity * 100)}%</span>
                          <input
                            type="range"
                            aria-label="Shadow opacity"
                            min={0}
                            max={1}
                            step={0.05}
                            value={selected.frame.shadowOpacity}
                            disabled={locked}
                            onChange={(event) => patchSelectedFrame({ shadowOpacity: Number(event.target.value) })}
                            className="w-full accent-[#5aa9ff]"
                          />
                        </label>
                      </div>
                    )}
                    <p className="mt-1 text-[11px] text-[#6f88a8]">
                      These controls change how this picture sits in the preview. Previews and exports use the same
                      picture engine.
                    </p>
                  </div>
                )}
                {(selected.kind === "video" || selected.kind === "audio" || selected.kind === "image") && (
                  <div className="mt-4 border-t border-[#14263d] pt-3">
                    <p className={INSPECTOR_SUBHEAD}>Speed and playback</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {SPEED_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          className={ghostBtn}
                          disabled={locked}
                          aria-label={preset.label}
                          aria-pressed={Math.abs(selected.speed - preset.value) < 0.001}
                          onClick={() => setSpeedPreset(preset.value, preset.label)}
                        >
                          {preset.label}
                        </button>
                      ))}
                      <label className="flex items-center gap-2 text-xs text-[#d5e3f7]">
                        <span className={labelClass}>Custom speed %</span>
                        <input
                          type="number"
                          aria-label="Custom speed percent"
                          className={`${inputClass} w-24 py-1 text-xs`}
                          min={MIN_SPEED * 100}
                          max={MAX_SPEED * 100}
                          step={5}
                          value={Math.round(selected.speed * 100)}
                          disabled={locked}
                          onChange={(event) => setSpeedPercent(Number(event.target.value))}
                        />
                      </label>
                    </div>
                    <p className="mt-1 text-[11px] text-[#6f88a8]">
                      Half and Quarter make slow motion. Double makes fast motion. A speed over 100% plays faster and
                      a speed under 100% plays slower. Use Length under Clip actions to change how long the clip lasts.
                    </p>
                    <div className="mt-3">
                      <p className={INSPECTOR_SUBHEAD}>Speed ramp</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-[#8fa7c7]">Curve presets:</span>
                        {SPEED_RAMPS.map((ramp) => (
                          <button
                            key={ramp.id}
                            type="button"
                            className={ghostBtn}
                            disabled={locked}
                            aria-label={`Apply ${ramp.label} speed ramp`}
                            onClick={() => applySpeedRamp(ramp.id)}
                          >
                            {ramp.label}
                          </button>
                        ))}
                        {hasSpeedRamp(selected) && (
                          <button
                            type="button"
                            className={ghostBtn}
                            disabled={locked}
                            aria-label="Clear speed ramp"
                            onClick={clearSpeedRampSelected}
                          >
                            Clear ramp
                          </button>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-[#6f88a8]">
                        A speed ramp changes speed through the clip. Pick a preset, or add Speed keyframes in Keyframes.
                        The clip keeps its length and the ramp is scaled so its average speed matches the clip speed.
                        {hasSpeedRamp(selected)
                          ? ` Ramp on: ${keyframesFor(selected, "speed").length} speed keyframe(s).`
                          : ""}
                      </p>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {selected.kind === "video" && (
                        <label className="block">
                          <span className={labelClass}>Hold frame at end: {selected.holdSec.toFixed(1)} s</span>
                          <input
                            type="number"
                            aria-label="Hold frame seconds"
                            className={inputClass}
                            min={0}
                            max={MAX_HOLD_SECONDS}
                            step={0.5}
                            value={selected.holdSec}
                            disabled={locked}
                            onChange={(event) => setHoldFrameSeconds(Number(event.target.value))}
                          />
                        </label>
                      )}
                      {selected.kind === "video" && (
                        <label className="block">
                          <span className={labelClass}>Frame interpolation</span>
                          <select
                            aria-label="Frame interpolation"
                            className={inputClass}
                            value={selected.interpolation}
                            disabled={locked}
                            onChange={(event) => {
                              const value = event.target.value;
                              commit((timeline) =>
                                setTimelineClipPlayback(timeline, selected.id, { interpolation: value })
                              );
                            }}
                          >
                            {INTERPOLATIONS.map((entry) => (
                              <option key={entry.id} value={entry.id}>
                                {entry.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>
                    {selected.kind === "video" && selected.holdSec > 0 && (
                      <p className="mt-1 text-[11px] text-[#6f88a8]">
                        The picture stays on its last frame for {selected.holdSec.toFixed(1)} s after it plays. Its
                        sound stops during the hold, and the hold adds to the clip length.
                      </p>
                    )}
                    {selected.kind === "video" && selected.interpolation !== "" && (
                      <p className="mt-1 text-[11px] text-[#6f88a8]">
                        {selected.interpolation === "flow"
                          ? "Optical flow keeps more of the frame before, so slow motion looks smoother."
                          : "Frame blending mixes each slow frame with the one before it."}{" "}
                        It only changes slow clips (under 100% speed).
                      </p>
                    )}
                    {(selected.kind === "video" || selected.kind === "audio") && (
                      <label className="mt-3 flex items-start gap-2 text-xs text-[#d5e3f7]">
                        <input
                          type="checkbox"
                          aria-label="Maintain audio pitch"
                          checked={selected.keepPitch}
                          disabled={locked}
                          onChange={(event) => {
                            const value = event.target.checked;
                            commit((timeline) =>
                              setTimelineClipPlayback(timeline, selected.id, { keepPitch: value })
                            );
                          }}
                          className="mt-0.5 h-4 w-4 accent-[#5aa9ff]"
                        />
                        <span>
                          Maintain audio pitch at other speeds
                          <span className="mt-1 block text-[11px] text-[#6f88a8]">
                            On: the sound keeps its pitch. Off: pitch follows the speed, so it rises at fast speed and
                            falls at slow speed.
                          </span>
                        </span>
                      </label>
                    )}
                  </div>
                )}
                <p className="mt-3 text-[11px] text-[#6f88a8]">
                  Clip length: {formatTimecode(selectedLength)} · Source {formatTimecode(selected.inSec)} →{" "}
                  {formatTimecode(selected.outSec)}
                </p>
                <div className="mt-4 border-t border-[#14263d] pt-3">
                  <p className={INSPECTOR_SUBHEAD}>Clip actions</p>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {selected.kind !== "nest" && (
                      <label className="block">
                        <span className={labelClass}>Length (seconds)</span>
                        <ClipDurationInput
                          key={selected.id}
                          seconds={selectedLength}
                          disabled={locked}
                          onApply={setSelectedDuration}
                        />
                      </label>
                    )}
                    {(selected.kind === "video" || selected.kind === "image" || selected.kind === "audio") && (
                      <label className="block">
                        <span className={labelClass}>Replace media</span>
                        <select
                          aria-label="Replace media file"
                          className={inputClass}
                          value=""
                          disabled={locked || replaceChoices.length === 0}
                          onChange={(event) => {
                            const value = event.target.value;
                            if (value) replaceSelectedMedia(value);
                          }}
                        >
                          <option value="">
                            {replaceChoices.length > 0 ? "Choose a file…" : "No other file in the library"}
                          </option>
                          {replaceChoices.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name} ({formatTimecode(item.duration)})
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {selected.kind === "nest" && (
                      <p className="text-[11px] text-[#8fa7c7] sm:col-span-2">
                        Nested sequence with {selected.nest?.clips.length ?? 0} clips. It plays and exports as one clip.
                      </p>
                    )}
                  </div>
                  {(selected.kind === "video" || selected.kind === "audio") && (
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                      {selected.kind === "video" && (
                        <label className="flex items-center gap-2 text-xs text-[#d5e3f7]">
                          <input
                            type="checkbox"
                            aria-label="Reverse clip"
                            checked={selected.reverse}
                            disabled={locked}
                            onChange={toggleReverseSelected}
                            className="h-4 w-4 accent-[#5aa9ff]"
                          />
                          Reverse clip (plays backward, no sound)
                        </label>
                      )}
                      <label className="flex items-center gap-2 text-xs text-[#d5e3f7]">
                        <input
                          type="checkbox"
                          aria-label="Loop clip"
                          checked={selected.repeat > 1}
                          disabled={locked}
                          onChange={toggleLoopSelected}
                          className="h-4 w-4 accent-[#5aa9ff]"
                        />
                        Loop clip
                      </label>
                      {selected.repeat > 1 && (
                        <label className="flex items-center gap-2 text-xs text-[#d5e3f7]">
                          Loops:
                          <input
                            type="number"
                            aria-label="Loop repeats"
                            className={`${inputClass} w-20 py-1 text-xs`}
                            min={2}
                            max={MAX_REPEAT}
                            step={1}
                            value={selected.repeat}
                            disabled={locked}
                            onChange={(event) => {
                              const value = Number(event.target.value);
                              if (Number.isFinite(value) && value >= 1) setLoopRepeats(value);
                            }}
                          />
                        </label>
                      )}
                    </div>
                  )}
                  {selected.groupId && (
                    <p className="mt-2 text-[11px] text-[#ffd98a]">
                      {selected.groupId.startsWith("link-")
                        ? `Linked to ${Math.max(0, clipsInGroup(project.timeline, selected).length - 1)} other clip(s). Linked clips move together.`
                        : `In a group with ${Math.max(0, clipsInGroup(project.timeline, selected).length - 1)} other clip(s). Grouped clips move together.`}
                    </p>
                  )}
                  {selected.reverse && selected.kind === "video" && (
                    <p className="mt-1 text-[11px] text-[#6f88a8]">
                      This video plays backward in the preview and in the export. Its sound is muted while reversed.
                    </p>
                  )}
                  {selected.repeat > 1 && (
                    <p className="mt-1 text-[11px] text-[#6f88a8]">
                      The clip repeats {selected.repeat} times. Set Loops to 1 to turn looping off.
                    </p>
                  )}
                </div>
                </InspectorSection>
                {(selected.kind === "video" || selected.kind === "image") && (
                  <InspectorSection title="Looks" hint="Colour, effects, framing and background">
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <label className="block">
                        <span className={labelClass}>Look</span>
                        <select
                          aria-label="Clip look"
                          className={inputClass}
                          value={selected.look}
                          disabled={locked}
                          onChange={(event) => {
                            const value = event.target.value;
                            commit((timeline) => setTimelineClipLook(timeline, selected.id, value));
                          }}
                        >
                          {CLIP_LOOKS.map((entry) => (
                            <option key={entry.id} value={entry.id}>
                              {entry.label}
                            </option>
                          ))}
                          {selected.look && !CLIP_LOOKS.some((entry) => entry.id === selected.look) && (
                            <option value={selected.look}>Custom</option>
                          )}
                        </select>
                      </label>
                      <label className="block">
                        <span className={labelClass}>Picture effect</span>
                        <select
                          aria-label="Clip picture effect"
                          className={inputClass}
                          value={selected.fx}
                          disabled={locked}
                          onChange={(event) => {
                            const value = event.target.value;
                            commit((timeline) => setTimelineClipFx(timeline, selected.id, { fx: value }));
                          }}
                        >
                          <option value="">None</option>
                          {CLIP_FX_GROUPS.map((group) => (
                            <optgroup key={group.id} label={group.label}>
                              {CLIP_FX.filter((entry) => entry.id !== "" && entry.group === group.id).map((entry) => (
                                <option key={entry.id} value={entry.id}>
                                  {entry.label}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                          {selected.fx && !CLIP_FX.some((entry) => entry.id === selected.fx) && (
                            <option value={selected.fx}>Custom</option>
                          )}
                        </select>
                      </label>
                      {selected.fx && (
                        <label className="block">
                          <span className={labelClass}>Effect strength: {Math.round(selected.fxAmount * 100)}%</span>
                          <input
                            type="range"
                            aria-label="Picture effect strength"
                            min={0}
                            max={1}
                            step={0.05}
                            value={selected.fxAmount}
                            disabled={locked}
                            onChange={(event) => {
                              const value = Number(event.target.value);
                              commit((timeline) => setTimelineClipFx(timeline, selected.id, { amount: value }));
                            }}
                            className="w-full accent-[#5aa9ff]"
                          />
                        </label>
                      )}
                      {GRADE_SLIDERS.map((slider) => (
                        <label key={slider.key} className="block">
                          <span className={labelClass}>
                            {slider.label}: {selected.grade[slider.key]}
                            {slider.suffix}
                          </span>
                          <input
                            type="range"
                            aria-label={slider.label}
                            min={slider.min}
                            max={slider.max}
                            step={slider.step}
                            value={selected.grade[slider.key]}
                            disabled={locked}
                            onChange={(event) => {
                              const value = Number(event.target.value);
                              const patch = { [slider.key]: value } as Partial<TimelineGrade>;
                              commit((timeline) => setTimelineClipGrade(timeline, selected.id, patch));
                            }}
                            className="w-full accent-[#5aa9ff]"
                          />
                        </label>
                      ))}
                    </div>
                    <p className="mt-1 text-[11px] text-[#6f88a8]">
                      A look changes the colour of this clip. The sliders fine-tune it. Picture effects add light, colour,
                      particles, patterns, motion and retro styles. Open the Effects tab in the library to browse them by
                      group.
                    </p>
                    {(selected.kind === "video" || selected.kind === "image") && (
                      <div className="mt-4 border-t border-[#14263d] pt-3">
                        <p className={INSPECTOR_SUBHEAD}>Framing and background</p>
                        <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <label className="block">
                            <span className={labelClass}>Crop left: {Math.round(selected.crop.left * 100)}%</span>
                            <input
                              type="range"
                              aria-label="Crop left"
                              min={0}
                              max={MAX_CROP_EDGE}
                              step={0.01}
                              value={selected.crop.left}
                              disabled={locked}
                              onChange={(event) => {
                                const value = Number(event.target.value);
                                commit((timeline) => setTimelineClipCrop(timeline, selected.id, { left: value }));
                              }}
                              className="w-full accent-[#5aa9ff]"
                            />
                          </label>
                          <label className="block">
                            <span className={labelClass}>Crop right: {Math.round(selected.crop.right * 100)}%</span>
                            <input
                              type="range"
                              aria-label="Crop right"
                              min={0}
                              max={MAX_CROP_EDGE}
                              step={0.01}
                              value={selected.crop.right}
                              disabled={locked}
                              onChange={(event) => {
                                const value = Number(event.target.value);
                                commit((timeline) => setTimelineClipCrop(timeline, selected.id, { right: value }));
                              }}
                              className="w-full accent-[#5aa9ff]"
                            />
                          </label>
                          <label className="block">
                            <span className={labelClass}>Crop top: {Math.round(selected.crop.top * 100)}%</span>
                            <input
                              type="range"
                              aria-label="Crop top"
                              min={0}
                              max={MAX_CROP_EDGE}
                              step={0.01}
                              value={selected.crop.top}
                              disabled={locked}
                              onChange={(event) => {
                                const value = Number(event.target.value);
                                commit((timeline) => setTimelineClipCrop(timeline, selected.id, { top: value }));
                              }}
                              className="w-full accent-[#5aa9ff]"
                            />
                          </label>
                          <label className="block">
                            <span className={labelClass}>Crop bottom: {Math.round(selected.crop.bottom * 100)}%</span>
                            <input
                              type="range"
                              aria-label="Crop bottom"
                              min={0}
                              max={MAX_CROP_EDGE}
                              step={0.01}
                              value={selected.crop.bottom}
                              disabled={locked}
                              onChange={(event) => {
                                const value = Number(event.target.value);
                                commit((timeline) => setTimelineClipCrop(timeline, selected.id, { bottom: value }));
                              }}
                              className="w-full accent-[#5aa9ff]"
                            />
                          </label>
                        </div>
                        {(selected.crop.left > 0 || selected.crop.right > 0 || selected.crop.top > 0 || selected.crop.bottom > 0) && (
                          <button
                            type="button"
                            className={`${ghostBtn} mt-2`}
                            disabled={locked}
                            aria-label="Reset crop"
                            onClick={() =>
                              commit((timeline) =>
                                setTimelineClipCrop(timeline, selected.id, { left: 0, right: 0, top: 0, bottom: 0 })
                              )
                            }
                          >
                            Reset crop
                          </button>
                        )}
                        <p className="mt-1 text-[11px] text-[#6f88a8]">
                          Crop cuts the edges off this picture and stretches the rest to fit the frame.
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                          <label className="block">
                            <span className={labelClass}>Mask</span>
                            <select
                              aria-label="Clip mask"
                              className={`${inputClass} w-44`}
                              value={selected.mask}
                              disabled={locked}
                              onChange={(event) => {
                                const value = event.target.value as TimelineMaskId;
                                commit((timeline) => setTimelineClipMask(timeline, selected.id, value));
                              }}
                            >
                              {CLIP_MASKS.map((entry) => (
                                <option key={entry.id} value={entry.id}>
                                  {entry.label}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                        <p className="mt-1 text-[11px] text-[#6f88a8]">
                          A mask keeps only the middle of the picture in a circle or a rounded box. The rest turns
                          see-through.
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                          <label className="flex items-center gap-2 text-xs text-[#d5e3f7]">
                            <input
                              type="checkbox"
                              aria-label="Chroma key"
                              checked={selected.chroma.on}
                              disabled={locked}
                              onChange={(event) => {
                                const value = event.target.checked;
                                commit((timeline) => setTimelineClipChroma(timeline, selected.id, { on: value }));
                              }}
                              className="h-4 w-4 accent-[#5aa9ff]"
                            />
                            Remove one colour (green screen)
                          </label>
                          {selected.chroma.on && (
                            <>
                              <label className="block">
                                <span className={labelClass}>Colour to remove</span>
                                <select
                                  aria-label="Chroma key color"
                                  className={`${inputClass} w-40`}
                                  value={selected.chroma.color}
                                  disabled={locked}
                                  onChange={(event) => {
                                    const value = event.target.value;
                                    commit((timeline) => setTimelineClipChroma(timeline, selected.id, { color: value }));
                                  }}
                                >
                                  {CHROMA_COLORS.map((entry) => (
                                    <option key={entry.value} value={entry.value}>
                                      {entry.label}
                                    </option>
                                  ))}
                                  {!CHROMA_COLORS.some((entry) => entry.value === selected.chroma.color) && (
                                    <option value={selected.chroma.color}>Custom</option>
                                  )}
                                </select>
                              </label>
                              <label className="block w-full sm:w-56">
                                <span className={labelClass}>
                                  Key strength: {Math.round(selected.chroma.tolerance * 100)}%
                                </span>
                                <input
                                  type="range"
                                  aria-label="Chroma key strength"
                                  min={MIN_CHROMA_TOLERANCE}
                                  max={MAX_CHROMA_TOLERANCE}
                                  step={0.01}
                                  value={selected.chroma.tolerance}
                                  disabled={locked}
                                  onChange={(event) => {
                                    const value = Number(event.target.value);
                                    commit((timeline) =>
                                      setTimelineClipChroma(timeline, selected.id, { tolerance: value })
                                    );
                                  }}
                                  className="w-full accent-[#5aa9ff]"
                                />
                              </label>
                            </>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] text-[#6f88a8]">
                          Chroma key makes pixels close to the chosen colour see-through. Put another clip below it to
                          show through. A higher key strength removes more shades.
                        </p>
                      </div>
                    )}
                  </InspectorSection>
                )}
                {selected.kind === "shape" && (
                  <InspectorSection title="Looks" hint="Shape and colour">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className={labelClass}>Shape</span>
                        <select
                          aria-label="Shape kind"
                          className={inputClass}
                          value={selected.shape}
                          disabled={locked}
                          onChange={(event) => {
                            const value = event.target.value;
                            commit((timeline) => setTimelineClipShape(timeline, selected.id, { shape: value }));
                          }}
                        >
                          {CLIP_SHAPES.map((entry) => (
                            <option key={entry.id} value={entry.id}>
                              {entry.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className={labelClass}>Color</span>
                        <select
                          aria-label="Shape color"
                          className={inputClass}
                          value={selected.shapeColor}
                          disabled={locked}
                          onChange={(event) => {
                            const value = event.target.value;
                            commit((timeline) => setTimelineClipShape(timeline, selected.id, { color: value }));
                          }}
                        >
                          {SHAPE_COLORS.map((entry) => (
                            <option key={entry.value} value={entry.value}>
                              {entry.label}
                            </option>
                          ))}
                          {!SHAPE_COLORS.some((entry) => entry.value === selected.shapeColor) && (
                            <option value={selected.shapeColor}>Custom</option>
                          )}
                        </select>
                      </label>
                    </div>
                    <p className="mt-1 text-[11px] text-[#6f88a8]">
                      Shapes sit on an overlay track. Move them with Position X and Y, Scale and Rotation.
                    </p>
                  </InspectorSection>
                )}
                {(selected.kind === "audio" || selected.kind === "video") && (
                  <InspectorSection title="Sound" hint="Volume, fades and tone">
                    <p className={INSPECTOR_SUBHEAD}>Audio fades</p>
                    <div className="mt-2 grid gap-3 sm:grid-cols-3">
                      <label className="block">
                        <span className={labelClass}>Volume: {Math.round(selected.volume * 100)}%</span>
                        <input
                          type="range"
                          aria-label="Clip volume"
                          min={0}
                          max={2}
                          step={0.05}
                          value={selected.volume}
                          disabled={locked}
                          onChange={(event) => {
                            const value = Number(event.target.value);
                            commit((timeline) => setTimelineClipVolume(timeline, selected.id, value));
                          }}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                      <label className="block">
                        <span className={labelClass}>Fade in: {selected.fadeInSec.toFixed(1)} s</span>
                        <input
                          type="range"
                          aria-label="Audio fade in"
                          min={0}
                          max={MAX_AUDIO_FADE_SECONDS}
                          step={0.1}
                          value={Math.min(MAX_AUDIO_FADE_SECONDS, selected.fadeInSec)}
                          disabled={locked}
                          onChange={(event) => {
                            const value = Number(event.target.value);
                            commit((timeline) => setTimelineClipFade(timeline, selected.id, { inSec: value }));
                          }}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                      <label className="block">
                        <span className={labelClass}>Fade out: {selected.fadeOutSec.toFixed(1)} s</span>
                        <input
                          type="range"
                          aria-label="Audio fade out"
                          min={0}
                          max={MAX_AUDIO_FADE_SECONDS}
                          step={0.1}
                          value={Math.min(MAX_AUDIO_FADE_SECONDS, selected.fadeOutSec)}
                          disabled={locked}
                          onChange={(event) => {
                            const value = Number(event.target.value);
                            commit((timeline) => setTimelineClipFade(timeline, selected.id, { outSec: value }));
                          }}
                          className="w-full accent-[#5aa9ff]"
                        />
                      </label>
                    </div>
                    <p className="mt-1 text-[11px] text-[#6f88a8]">
                      Smooths the sound of this clip at its start and end. A fade longer than the clip keeps the sound
                      below full level.
                    </p>
                    {selectedHasSound && (
                      <>
                        <p className={`${INSPECTOR_SUBHEAD} mt-4`}>Audio tools</p>
                        <div className="mt-2 grid gap-3 sm:grid-cols-3">
                      {(["low", "mid", "high"] as const).map((band) => (
                        <label key={band} className="block">
                          <span className={labelClass}>
                            {band === "low" ? "Low" : band === "mid" ? "Mid" : "High"}:{" "}
                            {selected.audio[band] > 0 ? "+" : ""}
                            {selected.audio[band]} dB
                          </span>
                          <input
                            type="range"
                            aria-label={`EQ ${band}`}
                            min={-12}
                            max={12}
                            step={1}
                            value={selected.audio[band]}
                            disabled={locked}
                            onChange={(event) => {
                              const value = Number(event.target.value);
                              const patch = { [band]: value } as Partial<TimelineAudio>;
                              commit((timeline) => setTimelineClipAudioTools(timeline, selected.id, patch));
                            }}
                            className="w-full accent-[#5aa9ff]"
                          />
                        </label>
                      ))}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
                      <label className="flex items-center gap-2 text-xs text-[#d5e3f7]">
                        <input
                          type="checkbox"
                          aria-label="Compress audio"
                          checked={selected.audio.compress}
                          disabled={locked}
                          onChange={(event) => {
                            const value = event.target.checked;
                            commit((timeline) => setTimelineClipAudioTools(timeline, selected.id, { compress: value }));
                          }}
                          className="h-4 w-4 accent-[#5aa9ff]"
                        />
                        Compress loud and quiet parts
                      </label>
                      <label className="flex items-center gap-2 text-xs text-[#d5e3f7]">
                        <input
                          type="checkbox"
                          aria-label="Reduce noise"
                          checked={selected.audio.denoise}
                          disabled={locked}
                          onChange={(event) => {
                            const value = event.target.checked;
                            commit((timeline) => setTimelineClipAudioTools(timeline, selected.id, { denoise: value }));
                          }}
                          className="h-4 w-4 accent-[#5aa9ff]"
                        />
                        Reduce hum and low noise
                      </label>
                      <label className="flex items-center gap-2 text-xs text-[#d5e3f7]">
                        <input
                          type="checkbox"
                          aria-label="Duck under voice"
                          checked={selected.audio.duck}
                          disabled={locked}
                          onChange={(event) => {
                            const value = event.target.checked;
                            commit((timeline) => setTimelineClipAudioTools(timeline, selected.id, { duck: value }));
                          }}
                          className="h-4 w-4 accent-[#5aa9ff]"
                        />
                        Lower this clip while a voice clip plays
                      </label>
                    </div>
                    <p className="mt-1 text-[11px] text-[#6f88a8]">
                      Low, mid and high shape the tone. Compression evens out loud and quiet parts. The noise switch cuts
                      low hum and rumble; it does not remove voices or hiss.
                    </p>
                      </>
                    )}
                    <div className="mt-4 border-t border-[#14263d] pt-3">
                      <p className={INSPECTOR_SUBHEAD}>Level and speech tools</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          className={secondaryBtn}
                          onClick={() => void normaliseSelected()}
                          disabled={locked || Boolean(soundBusy)}
                          aria-label="Even out clip level"
                          title="Sets the clip volume so speech sits at an even loudness"
                        >
                          {soundBusy === "normalise" ? "Reading sound…" : "Even out level"}
                        </button>
                        <button
                          type="button"
                          className={secondaryBtn}
                          onClick={() => void cutPausesSelected()}
                          disabled={locked || Boolean(soundBusy)}
                          aria-label="Cut long pauses in clip"
                          title="Removes quiet gaps of half a second or more and closes them up"
                        >
                          {soundBusy === "pauses" ? "Finding pauses…" : "Cut long pauses"}
                        </button>
                        {selected.kind === "audio" && (
                          <>
                            <button
                              type="button"
                              className={secondaryBtn}
                              onClick={() => void findBeats()}
                              disabled={locked || Boolean(soundBusy)}
                              aria-label="Find beats in clip"
                              title="Adds a marker on the ruler at each beat"
                            >
                              {soundBusy === "beats" ? "Listening…" : "Find beats"}
                            </button>
                            <button
                              type="button"
                              className={secondaryBtn}
                              onClick={() => void reverseSelected()}
                              disabled={locked || Boolean(soundBusy)}
                              aria-label="Reverse audio clip"
                              title="Makes a reversed sound file and swaps it into this clip"
                            >
                              {soundBusy === "reverse" ? "Reversing…" : "Reverse audio"}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          className={secondaryBtn}
                          onClick={cutAtBeats}
                          disabled={locked}
                          aria-label="Cut clips at beat markers"
                          title="Splits picture clips at each beat marker"
                        >
                          Cut at markers
                        </button>
                      </div>
                      <p className="mt-1 text-[11px] text-[#6f88a8]">
                        Even out level sets the volume so speech sits near the same loudness in every clip. Cut long
                        pauses removes quiet gaps of half a second or more and closes them up. Find beats marks the beat
                        times on the ruler. Cut at markers splits picture clips at those marks.
                      </p>
                    </div>
                  </InspectorSection>
                )}
                <InspectorSection title="Keyframes" hint="Motion over time">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[#8fa7c7]">Presets:</span>
                    {KEYFRAME_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        className={ghostBtn}
                        disabled={locked || (Boolean(preset.soundOnly) && !selectedHasSound)}
                        aria-label={`Apply ${preset.label} keyframes`}
                        onClick={() => applyKeyframePresetToClip(preset.id)}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="block">
                      <span className={labelClass}>Property</span>
                      <select
                        aria-label="Keyframe property"
                        className={inputClass}
                        value={kfProperty}
                        disabled={locked}
                        onChange={(event) => {
                          setKfProperty(event.target.value as TimelineProperty);
                          setKfSelectedId(null);
                        }}
                      >
                        {kfPropertyOptions.map((key) => (
                          <option key={key} value={key}>
                            {PROPERTY_RANGES[key].label}
                          </option>
                        ))}
                      </select>
                    </label>
                    {kfProperty === "textColor" ? (
                      <label className="block">
                        <span className={labelClass}>Color</span>
                        <input
                          type="color"
                          aria-label="Keyframe color"
                          className={`${inputClass} h-10 py-1`}
                          value={/^#[0-9a-f]{6}$/i.test(kfColor) ? kfColor : "#ffffff"}
                          disabled={locked}
                          onChange={(event) => setKfColor(event.target.value)}
                        />
                      </label>
                    ) : (
                      <label className="block">
                        <span className={labelClass}>Value</span>
                        <input
                          type="number"
                          aria-label="Keyframe value"
                          className={inputClass}
                          min={PROPERTY_RANGES[kfProperty].min}
                          max={PROPERTY_RANGES[kfProperty].max}
                          step={PROPERTY_RANGES[kfProperty].step}
                          value={kfValue}
                          disabled={locked}
                          onChange={(event) => setKfValue(event.target.value)}
                        />
                      </label>
                    )}
                    <div className="flex items-end">
                      <button
                        type="button"
                        className={secondaryBtn}
                        onClick={addKeyframeAtPlayhead}
                        disabled={locked || !inside}
                        title={inside ? "Add a keyframe at the playhead" : "Move the playhead inside this clip first"}
                        aria-label="Add keyframe at playhead"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Add keyframe
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Keyframe controls">
                    <button type="button" className={ghostBtn} disabled={locked} aria-label="Previous keyframe" onClick={() => jumpKeyframe(-1)}>
                      Previous
                    </button>
                    <button type="button" className={ghostBtn} disabled={locked} aria-label="Next keyframe" onClick={() => jumpKeyframe(1)}>
                      Next
                    </button>
                    <button type="button" className={ghostBtn} disabled={locked || !kfSelected} aria-label="Copy keyframe" onClick={copySelectedKeyframe}>
                      Copy
                    </button>
                    <button type="button" className={ghostBtn} disabled={locked || !kfClipboardLabel} aria-label="Paste keyframe" onClick={pasteKeyframeAtPlayhead} title={kfClipboardLabel ? `Paste the copied ${kfClipboardLabel.toLowerCase()} keyframe at the playhead` : "Copy a keyframe first"}>
                      Paste
                    </button>
                    <button type="button" className={ghostBtn} disabled={locked || !kfSelected} aria-label="Duplicate keyframe" onClick={duplicateSelectedKeyframe}>
                      Duplicate
                    </button>
                    <button type="button" className={ghostBtn} disabled={locked || !kfSelected} aria-label="Remove keyframe" onClick={removeSelectedKeyframe}>
                      Remove
                    </button>
                    <button
                      type="button"
                      className={`${ghostBtn} ${motionPathOn ? "border-[#5aa9ff] bg-[#12325a] text-[#eaf2ff]" : ""}`}
                      aria-label="Motion path"
                      aria-pressed={motionPathOn}
                      title="Show the position path on the preview"
                      onClick={() => setMotionPathOn((on) => !on)}
                    >
                      Motion path {motionPathOn ? "on" : "off"}
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Keyframe easing">
                    <span className="text-[11px] text-[#8fa7c7]">Easing:</span>
                    {([
                      { id: "linear", label: "Linear interpolation" },
                      { id: "easeIn", label: "Ease in" },
                      { id: "easeOut", label: "Ease out" },
                      { id: "easeInOut", label: "Ease in/out" },
                      { id: "bezier", label: "Custom Bézier curves" },
                    ] as { id: KeyframeEase; label: string }[]).map((entry) => {
                      const activeEase = kfSelected?.ease === entry.id;
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          className={`${ghostBtn} ${activeEase ? "border-[#5aa9ff] bg-[#12325a] text-[#eaf2ff]" : ""}`}
                          disabled={locked || !kfSelected}
                          aria-label={entry.label}
                          aria-pressed={activeEase}
                          onClick={() => applyKeyframeEaseToSelected(entry.id)}
                        >
                          {entry.label}
                        </button>
                      );
                    })}
                  </div>
                  {kfSelected ? (
                    <div className="mt-2 grid gap-2 rounded-lg border border-[#234b80] bg-[#0a1a30] p-2 sm:grid-cols-4">
                      <label className="block">
                        <span className={labelClass}>Selected keyframe time</span>
                        <input
                          type="number"
                          aria-label="Move keyframe time"
                          className={inputClass}
                          min={0}
                          max={selected ? timelineClipLength(selected) : 0}
                          step={0.05}
                          value={kfSelected.atSec}
                          disabled={locked}
                          onChange={(event) => {
                            const nextTime = Number(event.target.value);
                            if (!Number.isFinite(nextTime) || !selected) return;
                            commit((timeline) => updateKeyframe(timeline, selected.id, kfSelected.id, { atSec: nextTime }));
                          }}
                        />
                      </label>
                      {kfSelected.property === "textColor" ? (
                        <label className="block">
                          <span className={labelClass}>Color</span>
                          <input
                            type="color"
                            aria-label="Selected keyframe color"
                            className={`${inputClass} h-10 py-1`}
                            value={/^#[0-9a-f]{6}$/i.test(kfSelected.color ?? "") ? (kfSelected.color as string) : "#ffffff"}
                            disabled={locked}
                            onChange={(event) => {
                              const color = event.target.value;
                              if (!selected) return;
                              commit((timeline) => updateKeyframe(timeline, selected.id, kfSelected.id, { color }));
                            }}
                          />
                        </label>
                      ) : (
                        <label className="block">
                          <span className={labelClass}>Value</span>
                          <input
                            type="number"
                            aria-label="Selected keyframe value"
                            className={inputClass}
                            min={PROPERTY_RANGES[kfSelected.property].min}
                            max={PROPERTY_RANGES[kfSelected.property].max}
                            step={PROPERTY_RANGES[kfSelected.property].step}
                            value={kfSelected.value}
                            disabled={locked}
                            onChange={(event) => {
                              const nextValue = Number(event.target.value);
                              if (!Number.isFinite(nextValue) || !selected) return;
                              commit((timeline) => updateKeyframe(timeline, selected.id, kfSelected.id, { value: nextValue }));
                            }}
                          />
                        </label>
                      )}
                      {kfSelected.ease === "bezier" ? (
                        <>
                          {([
                            { index: 0, label: "Bézier P1 X", min: 0, max: 1 },
                            { index: 1, label: "Bézier P1 Y", min: -1, max: 2 },
                            { index: 2, label: "Bézier P2 X", min: 0, max: 1 },
                            { index: 3, label: "Bézier P2 Y", min: -1, max: 2 },
                          ] as const).map((entry) => (
                            <label key={entry.index} className="block">
                              <span className={labelClass}>{entry.label}</span>
                              <input
                                type="number"
                                aria-label={entry.label}
                                className={inputClass}
                                min={entry.min}
                                max={entry.max}
                                step={0.05}
                                value={(kfSelected.bezier ?? DEFAULT_BEZIER)[entry.index]}
                                disabled={locked}
                                onChange={(event) => updateSelectedBezier(entry.index, event.target.value)}
                              />
                            </label>
                          ))}
                        </>
                      ) : null}
                    </div>
                  ) : (
                    <p className="mt-2 text-[11px] text-[#6f88a8]">
                      Select a keyframe in the list or the graph to copy, move, curve or remove it.
                    </p>
                  )}
                  {kfList.length === 0 ? (
                    <p className="mt-2 text-[11px] text-[#6f88a8]">
                      No {PROPERTY_RANGES[kfProperty].label.toLowerCase()} keyframes on this clip yet.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {kfList.map((frame) => (
                        <li
                          key={frame.id}
                          className={`flex flex-wrap items-center gap-2 rounded-lg border px-2 py-1.5 text-[11px] text-[#c5d8f0] ${
                            kfSelectedId === frame.id ? "border-[#5aa9ff] bg-[#0a1a30]" : "border-[#1c3049] bg-[#081221]"
                          }`}
                        >
                          <button
                            type="button"
                            className="rounded px-1 py-0.5 tabular-nums text-[#9db4d2] hover:bg-[#152a47]"
                            aria-label={`Select keyframe at ${frame.atSec}`}
                            aria-pressed={kfSelectedId === frame.id}
                            onClick={() => setKfSelectedId(kfSelectedId === frame.id ? null : frame.id)}
                          >
                            {formatTimecode(frame.atSec)}
                          </button>
                          {frame.property === "textColor" ? (
                            <span className="inline-flex items-center gap-1 tabular-nums font-semibold text-[#eaf2ff]">
                              <span className="h-3 w-3 rounded-sm border border-[#1c3049]" style={{ background: frame.color || "#ffffff" }} />
                              {frame.color ?? "#ffffff"}
                            </span>
                          ) : (
                            <span className="tabular-nums font-semibold text-[#eaf2ff]">
                              {Math.round(frame.value * 100) / 100}
                            </span>
                          )}
                          <select
                            aria-label={`Keyframe ease at ${frame.atSec}`}
                            className={`${inputClass} w-auto py-1 text-xs`}
                            value={frame.ease}
                            disabled={locked}
                            onChange={(event) => {
                              const value = event.target.value;
                              setKfSelectedId(frame.id);
                              commit((timeline) => setKeyframeEase(timeline, selected.id, frame.id, value));
                            }}
                          >
                            {KEYFRAME_EASES.map((entry) => (
                              <option key={entry.id} value={entry.id}>
                                {entry.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className={ghostBtn}
                            disabled={locked}
                            aria-label={`Remove keyframe at ${frame.atSec}`}
                            onClick={() => {
                              if (kfSelectedId === frame.id) setKfSelectedId(null);
                              commit((timeline) => removeKeyframe(timeline, selected.id, frame.id));
                            }}
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-3">
                    <span className={labelClass}>Graph editor</span>
                    <KeyframeGraph
                      frames={kfList}
                      property={kfProperty}
                      base={kfProperty === "textColor" ? selected?.textStyle.color ?? "#ffffff" : selected ? keyframeBaseValue(selected, kfProperty) : 0}
                      length={selected ? timelineClipLength(selected) : 1}
                      selectedId={kfSelectedId}
                      disabled={locked}
                      onSelect={setKfSelectedId}
                      onMove={moveGraphKeyframe}
                      onBezier={changeGraphBezier}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-[#6f88a8]">
                    Keyframe times are measured from the start of the clip. Set the value, put the playhead inside the
                    clip, then add the keyframe. Drag a point in the graph to move it in time and value. The ease shapes
                    the move into each keyframe. Turn on Motion path to see the position path on the preview.
                  </p>
                </InspectorSection>
                </div>
              </div>
            )}
          </section>
          </div>
        )}
      </div>

      {step === "edit" && (
        <>
        {editGrid && !timelineCollapsed && (
          <div
            role="separator"
            aria-label="Resize timeline height"
            aria-orientation="horizontal"
            tabIndex={0}
            title="Drag to change the timeline height. Double-click to reset."
            onPointerDown={(event) => beginPanelResize("timeline", event)}
            onDoubleClick={() => setTimelineHeight(300)}
            onKeyDown={(event) => nudgePanel("timeline", event)}
            style={{ gridColumn: "1 / -1", gridRow: 4 }}
            className="group relative z-10 -my-2 flex h-4 cursor-row-resize touch-none items-center justify-center"
          >
            <span className="h-0.5 w-12 rounded-full bg-[#3a3a40] transition group-hover:bg-[#00c2c8] motion-reduce:transition-none" aria-hidden="true" />
          </div>
        )}
        <section
          aria-label="Timeline"
          style={
            editGrid
              ? {
                  gridColumn: "1 / -1",
                  gridRow: 5,
                  ...(timelineCap !== null && !timelineCollapsed ? { maxHeight: timelineCap } : {}),
                }
              : undefined
          }
          className={`min-w-0 rounded-lg border border-[#26262a] bg-[#161618] p-2 ${editGrid ? "flex min-h-0 flex-col" : ""} ${
            timelineCollapsed ? "hidden" : ""
          }`}
        >
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={togglePlay}
            disabled={duration <= 0}
            aria-label={playing ? "Pause timeline" : "Play timeline"}
            title={playing ? "Pause the timeline (Space)" : "Play the timeline (Space)"}
            className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded border border-[#24d3d8]/70 bg-[#123b3e] px-2 text-[10px] font-semibold text-[#c6f4f6] transition hover:bg-[#1a5257] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#24d3d8] disabled:cursor-not-allowed disabled:opacity-35 motion-reduce:transition-none"
          >
            {playing ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
            {playing ? "Pause" : "Play"}
          </button>
          <div
            role="toolbar"
            aria-label="Timeline tools"
            data-timeline-tools=""
            className="inline-flex items-center gap-0.5 rounded-md border border-[#26262a] bg-[#1a1a1d] p-0.5"
          >
            <button
              type="button"
              className={TOOL_BTN}
              onClick={splitSelected}
              disabled={!selected || locked || !inside}
              title={inside ? "Split at the playhead" : "Move the playhead inside a clip to split it"}
              aria-label="Split clip"
            >
              <Scissors className="h-4 w-4" aria-hidden="true" />
            </button>
            <ConfirmButton
              label="Delete clip"
              icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
              confirmLabel="Delete?"
              ariaLabel="Delete clip"
              title="Delete the selected clip"
              className={TOOL_BTN}
              disabled={!selected || locked}
              onConfirm={deleteSelected}
            />
            <button
              type="button"
              className={TOOL_BTN}
              onClick={duplicateSelected}
              disabled={!selected || locked}
              title="Duplicate the selected clip"
              aria-label="Duplicate selected clip"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={TOOL_BTN}
              onClick={() => moveSelectedAcrossTracks(-1)}
              disabled={!selected || locked || !clipTrackTarget(selected, -1)}
              title="Move the selected clip to the track above"
              aria-label="Move clip up one track"
            >
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={TOOL_BTN}
              onClick={() => moveSelectedAcrossTracks(1)}
              disabled={!selected || locked || !clipTrackTarget(selected, 1)}
              title="Move the selected clip to the track below"
              aria-label="Move clip down one track"
            >
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </button>
            <ConfirmButton
              label="Ripple delete"
              icon={<ArrowLeftToLine className="h-4 w-4" aria-hidden="true" />}
              confirmLabel="Ripple?"
              ariaLabel="Ripple delete selected clips"
              title="Delete the selected clips and move later clips left"
              className={TOOL_BTN}
              disabled={allSelectedIds.length === 0}
              onConfirm={rippleDeleteSelectedClips}
            />
            <span className="mx-0.5 h-5 w-px bg-[#2c2c32]" aria-hidden="true" />
            <button
              type="button"
              className={TOOL_BTN}
              onClick={() => void freezeFrameAtPlayhead()}
              disabled={exporting || recState !== "idle" || duration <= 0}
              aria-label="Freeze frame at playhead"
              title="Grab the frame at the playhead as a 2 second image clip on an overlay track"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={TOOL_BTN}
              onClick={addMarkerAtPlayhead}
              disabled={project.timeline.markers.length >= MAX_MARKERS}
              aria-label="Add marker at playhead"
              title="Put a marker on the ruler at the playhead. Clips snap to it."
            >
              <Flag className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={TOOL_BTN}
              onClick={closeGaps}
              aria-label="Close gaps"
              title="Slide clips left on each track so there are no empty spaces"
            >
              <ArrowLeftToLine className="h-4 w-4 rotate-180" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={TOOL_BTN}
              onClick={zoomToFit}
              aria-label="Zoom to fit"
              title="Zoom to fit all clips in the timeline"
            >
              <Maximize className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div
            role="toolbar"
            aria-label="Editing tools"
            data-timeline-edit-tools=""
            className={`inline-flex flex-wrap items-center gap-0.5 rounded-md border border-[#26262a] bg-[#1a1a1d] p-0.5 ${editMode === "simple" ? "hidden" : ""}`}
          >
            {EDIT_TOOLS.map((tool) => (
              <button
                key={tool.id}
                type="button"
                className={TOOL_LABEL_BTN}
                onClick={() => chooseEditTool(tool)}
                aria-label={tool.label}
                aria-pressed={editTool === tool.id}
                title={`${tool.label}: ${tool.hint}`}
                style={editTool === tool.id ? NAV_ON : undefined}
              >
                {tool.icon}
                <span>{tool.short}</span>
              </button>
            ))}
            <span className="mx-0.5 h-5 w-px bg-[#2c2c32]" aria-hidden="true" />
            <button
              type="button"
              className={TOOL_BTN}
              onClick={() => {
                setMultiSelectOn((value) => !value);
                setNote(
                  multiSelectOn
                    ? "Multi-select off. A click selects one clip again."
                    : "Multi-select on. Click clips to add them to the selection."
                );
              }}
              aria-label="Multi-select"
              aria-pressed={multiSelectOn}
              title="Multi-select: select more than one clip without holding Shift"
              style={multiSelectOn ? NAV_ON : undefined}
            >
              <SquareDashed className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={TOOL_BTN}
              onClick={() => groupSelected(true)}
              aria-label="Group tool"
              title="Group tool: group the selected clips so they move together"
            >
              <Group className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={TOOL_BTN}
              onClick={toggleMagnetic}
              aria-label="Snap tool"
              aria-pressed={magneticOn}
              title="Snap tool: toggle magnetic alignment. Clips pull together after a move."
              style={magneticOn ? NAV_ON : undefined}
            >
              <Magnet className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="flex items-center gap-0.5">
            <button type="button" className={`${NAV_BTN} h-7`} onClick={addTextClip} aria-label="Add text clip" title="Add a text clip at the playhead">
              <Type className="h-3.5 w-3.5" aria-hidden="true" />
              Text
            </button>
            <button type="button" className={`${NAV_BTN} h-7`} onClick={() => addStickerClip()} aria-label="Add sticker clip" title="Add a sticker at the playhead">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Sticker
            </button>
            <button type="button" className={`${NAV_BTN} h-7`} onClick={addShapeClip} aria-label="Add shape clip" title="Add a shape at the playhead">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Shape
            </button>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-1">
            <button
              type="button"
              className={TOOL_BTN}
              onClick={() => setPxPerSec((value) => Math.max(24, value - 16))}
              disabled={pxPerSec <= 24}
              aria-label="Zoom out timeline"
              title="Zoom out"
            >
              <ZoomOut className="h-4 w-4" aria-hidden="true" />
            </button>
            <input
              type="range"
              aria-label="Timeline zoom"
              min={24}
              max={200}
              step={4}
              value={pxPerSec}
              onChange={(event) => setPxPerSec(Number(event.target.value))}
              className="w-20 accent-[#5aa9ff]"
            />
            <button
              type="button"
              className={TOOL_BTN}
              onClick={() => setPxPerSec((value) => Math.min(200, value + 16))}
              disabled={pxPerSec >= 200}
              aria-label="Zoom in timeline"
              title="Zoom in"
            >
              <ZoomIn className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="mx-0.5 h-4 w-px bg-[#2c2c32]" aria-hidden="true" />
            <button
              type="button"
              className={TOOL_BTN}
              onClick={() => {
                setNote(
                  snapOn
                    ? "Snapping off. Clips move freely."
                    : "Snapping on. Clips line up with the playhead, clip edges and markers."
                );
                setSnapOn((value) => !value);
              }}
              aria-label="Toggle snapping"
              aria-pressed={snapOn}
              title={snapOn ? "Snapping is on. Click to turn it off." : "Snapping is off. Click to turn it on."}
              style={snapOn ? NAV_ON : undefined}
            >
              <Magnet className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`${NAV_BTN} h-7`}
              onClick={toggleProxy}
              aria-label="Proxy preview"
              aria-pressed={proxyOn}
              title="Proxy preview draws the preview at half size while you edit. Exports keep full size."
              style={proxyOn ? NAV_ON : undefined}
            >
              Proxy
            </button>
          </div>
        </div>
        {editMode !== "simple" && (
          <p className="mt-1 text-[10px] leading-relaxed text-[#8a8a93]" data-tool-hint="">
            <span className="font-semibold text-[#c6c6cd]">{activeToolDef.label}:</span> {activeToolDef.hint}.
          </p>
        )}
        {(inPoint !== null || outPoint !== null) && (
          <div
            role="group"
            aria-label="Playback range"
            className="mt-1.5 flex flex-wrap items-center gap-1.5 rounded-md border border-[#4f4433] bg-[#2a2312] px-1.5 py-1 text-[10px] text-[#f0d9a8]"
          >
            <span className="tabular-nums">
              Playback range: {formatTimecode(rangeStart)} → {formatTimecode(rangeEnd)}
              {hasPlayRange ? ` (${formatTimecode(rangeEnd - rangeStart)})` : ""}
            </span>
            <button
              type="button"
              className={NAV_BTN}
              onClick={togglePlay}
              disabled={!hasPlayRange || duration <= 0}
              aria-label={playing ? "Pause playback range" : "Play playback range"}
              title="Play only the in to out range"
            >
              {playing ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
              {playing ? "Pause" : "Play range"}
            </button>
            <button
              type="button"
              className={NAV_BTN}
              onClick={clearPlayRange}
              aria-label="Clear playback range"
              title="Remove the in and out points and play the whole timeline"
            >
              Clear range
            </button>
            {!hasPlayRange && (
              <span className="text-[10px] text-[#ffb9b0]">The range is empty. Move the out point later, or clear the range.</span>
            )}
            <span className="hidden text-[10px] text-[#b9a57e] sm:inline">Drag a flag to move it. Click × on a flag to remove it.</span>
          </div>
        )}
        <details className="group/options relative mt-1.5">
          <summary className="inline-flex h-6 cursor-pointer list-none items-center gap-1 rounded-md border border-[#2c2c32] bg-[#1a1a1d] px-2 text-[10px] text-[#b9b9c2] hover:bg-[#2a2a31] [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="text-[8px] transition group-open/options:rotate-90">▶</span>
            Timeline options
          </summary>
          <div className="absolute top-full left-0 z-30 mt-1 w-[min(96vw,920px)] space-y-1.5 rounded-md border border-[#2c2c32] bg-[#1b1b1f] p-2 shadow-2xl">
        <div
          className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#232327] bg-[#141417] px-1.5 py-1"
          role="group"
          aria-label="Timeline navigation"
        >
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              className={NAV_BTN}
              onClick={() => {
                engineRef.current?.pause();
                seekTo(0);
              }}
              aria-label="Jump to beginning"
              title="Jump to the beginning of the timeline"
            >
              <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
              Start
            </button>
            <button
              type="button"
              className={NAV_BTN}
              onClick={() => jumpToClip(-1)}
              aria-label="Previous clip"
              title="Jump to the start of the previous clip"
            >
              Prev clip
            </button>
            <button
              type="button"
              className={NAV_BTN}
              onClick={() => stepFrame(-1)}
              aria-label="Previous frame"
              title="Step back one frame"
            >
              Prev frame
            </button>
            <button
              type="button"
              className={NAV_BTN}
              onClick={() => stepFrame(1)}
              aria-label="Next frame"
              title="Step forward one frame"
            >
              Next frame
            </button>
            <button
              type="button"
              className={NAV_BTN}
              onClick={() => jumpToClip(1)}
              aria-label="Next clip"
              title="Jump to the start of the next clip"
            >
              Next clip
            </button>
            <button
              type="button"
              className={NAV_BTN}
              onClick={() => {
                engineRef.current?.pause();
                seekTo(duration);
              }}
              aria-label="Jump to end"
              title="Jump to the end of the timeline"
            >
              End
            </button>
            <button
              type="button"
              className={NAV_BTN}
              onClick={stopPlayback}
              aria-label="Stop timeline"
              title="Stop playback and go back to the start of the playback range"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              Stop
            </button>
            <button
              type="button"
              className={NAV_BTN}
              onClick={() => setLoopOn((value) => !value)}
              aria-pressed={loopOn}
              aria-label="Loop playback"
              title={loopOn ? "Loop playback is on. Play starts again at the end of the range." : "Loop playback is off"}
              style={loopOn ? NAV_ON : undefined}
            >
              Loop
            </button>
            <button
              type="button"
              className={NAV_BTN}
              onClick={() => {
                setFollowPlayhead((value) => !value);
                setNote(
                  followPlayhead
                    ? "Follow playhead off. The timeline stays where you scroll it."
                    : "Follow playhead on. The timeline scrolls to keep the playhead in view during playback."
                );
              }}
              aria-pressed={followPlayhead}
              aria-label="Follow playhead"
              title="Scroll the timeline to keep the playhead in view during playback"
              style={followPlayhead ? NAV_ON : undefined}
            >
              Follow
            </button>
          </div>
          <span aria-hidden="true" className="h-5 w-px bg-[#223650]" />
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              className={NAV_BTN}
              onClick={setInPointAtPlayhead}
              aria-label="Set in point"
              title="Set the start of the playback range at the playhead"
            >
              Set in point
            </button>
            <button
              type="button"
              className={NAV_BTN}
              onClick={setOutPointAtPlayhead}
              aria-label="Set out point"
              title="Set the end of the playback range at the playhead"
            >
              Set out point
            </button>
            <button
              type="button"
              className={NAV_BTN}
              onClick={setRangeFromSelection}
              disabled={!rangeSel}
              aria-label="Set playback range"
              title="Use the section you dragged on the ruler as the playback range"
            >
              Set playback range
            </button>
          </div>
          <span aria-hidden="true" className="h-5 w-px bg-[#223650]" />
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              className={NAV_BTN}
              onClick={zoomToSelection}
              aria-label="Zoom to selection"
              title="Zoom to the selected clips or the selected section"
            >
              <Maximize className="h-3.5 w-3.5" aria-hidden="true" />
              Zoom to selection
            </button>
            <button
              type="button"
              className={NAV_BTN}
              onClick={() => scrollTimelineBy(-260)}
              aria-label="Scroll timeline left"
              title="Scroll the timeline left"
            >
              Scroll left
            </button>
            <button
              type="button"
              className={NAV_BTN}
              onClick={() => scrollTimelineBy(260)}
              aria-label="Scroll timeline right"
              title="Scroll the timeline right"
            >
              Scroll right
            </button>
            <label className="flex shrink-0 items-center gap-1 text-[10px] text-[#9c9ca5]">
              Playback quality
              <select
                aria-label="Playback quality"
                className="h-6 w-auto rounded border border-[#2c2c32] bg-[#141417] px-1 text-[10px] text-[#e6e6ea]"
                value={proxyOn ? "draft" : "full"}
                onChange={(event) => setProxyOn(event.target.value === "draft")}
              >
                <option value="full">Full</option>
                <option value="draft">Draft (half size)</option>
              </select>
            </label>
          </div>
          <span aria-hidden="true" className="h-5 w-px bg-[#223650]" />
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              className={NAV_BTN}
              onClick={() => setSnapPlayhead((value) => !value)}
              aria-pressed={snapPlayhead}
              aria-label="Snap to playhead"
              title="Clips snap to the playhead"
              style={snapPlayhead ? NAV_ON : undefined}
            >
              Snap playhead
            </button>
            <button
              type="button"
              className={NAV_BTN}
              onClick={() => setSnapEdges((value) => !value)}
              aria-pressed={snapEdges}
              aria-label="Snap to clip edges"
              title="Clips snap to the edges of other clips"
              style={snapEdges ? NAV_ON : undefined}
            >
              Snap clip edges
            </button>
            <button
              type="button"
              className={NAV_BTN}
              onClick={() => setSnapMarkers((value) => !value)}
              aria-pressed={snapMarkers}
              aria-label="Snap to markers"
              title="Clips snap to markers"
              style={snapMarkers ? NAV_ON : undefined}
            >
              Snap markers
            </button>
            <button
              type="button"
              className={NAV_BTN}
              onClick={toggleMagnetic}
              aria-pressed={magneticOn}
              aria-label="Magnetic timeline"
              title="Clips pull together after a move"
              style={magneticOn ? NAV_ON : undefined}
            >
              Magnetic
            </button>
            <button
              type="button"
              className={NAV_BTN}
              onClick={() => setGridOn((value) => !value)}
              aria-pressed={gridOn}
              aria-label="Timeline grid"
              title="Show or hide the timeline grid lines"
              style={gridOn ? NAV_ON : undefined}
            >
              Grid
            </button>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2 text-[10px] text-[#c6c6cd] tabular-nums">
            {dragReadout && (
              <span
                aria-label="Drag readout"
                className="rounded-md border border-[#308CF0]/60 bg-[#10294a] px-2 py-0.5 text-[10px] font-semibold text-[#b9dcff] tabular-nums"
              >
                {dragReadout}
              </span>
            )}
            <span aria-label="Timecode display">
              {formatTimecode(time)} / {formatTimecode(duration)}
            </span>
            <span aria-label="Frame counter" className="text-[#8fa7c7]">
              Frame {Math.round(time * 30)} of {Math.round(duration * 30)}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] text-[#7b7b85]">Add track:</span>
          {TRACK_KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              className={MINI_BTN}
              disabled={project.timeline.tracks.length >= MAX_TRACKS}
              onClick={() => addTrackOfKind(kind)}
              aria-label={`Add ${TRACK_KIND_LABELS[kind].toLowerCase()} track`}
              title={`Add a ${TRACK_KIND_LABELS[kind].toLowerCase()} track`}
            >
              <Plus className="inline h-3 w-3" aria-hidden="true" /> {TRACK_KIND_LABELS[kind]}
            </button>
          ))}
          <span className="mx-0.5 h-4 w-px bg-[#2c2c32]" aria-hidden="true" />
          <label className="flex items-center gap-1 text-[10px] text-[#7b7b85]">
            Template
            <select
              aria-label="Timeline template"
              className="h-6 rounded border border-[#2c2c32] bg-[#141417] px-1 text-[10px] text-[#e6e6ea]"
              value={templateId}
              onChange={(event) => setTemplateId(event.target.value)}
            >
              {TIMELINE_TEMPLATES.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.label}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className={MINI_BTN} onClick={addTemplateClips} aria-label="Add template clips" title={templateHint}>
            <Plus className="inline h-3 w-3" aria-hidden="true" /> Add template clips
          </button>
          <span className="hidden text-[10px] text-[#7b7b85] xl:inline">{templateHint}</span>
        </div>
          </div>
          <p className="text-[10px] leading-relaxed text-[#7b7b85]">
            Drag the playhead handle on the ruler to move the playhead, or click the ruler. Drag on the ruler or on empty
            track space to select a section, then play, cut, delete or trim the timeline to it. Double-click a clip to
            rename it. To change the playback range, drag the IN or OUT flag on the ruler. Click × on a flag to remove
            it. Keys: Space plays, arrows step frames, I and O set in and out points, M adds a marker, S splits, L
            toggles loop, F toggles follow playhead, + and - zoom, Delete removes the selected clip, Esc clears the
            selection.
          </p>
        </details>
        {(project.timeline.markers.length > 0 || rangeSel) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {project.timeline.markers.length > 0 && (
            <div className="flex min-w-0 flex-wrap items-center gap-1" role="group" aria-label="Timeline markers">
              {project.timeline.markers.map((marker) => (
                <span
                  key={marker.id}
                  className="inline-flex items-center gap-1 rounded border border-[#4f4433] bg-[#2a2312] px-1.5 py-0.5 text-[10px] text-[#f0d9a8]"
                >
                  <button
                    type="button"
                    className="cursor-pointer hover:text-[#ffffff]"
                    onClick={() => seekTo(marker.atSec)}
                    aria-label={`Go to ${marker.label} at ${formatTimecode(marker.atSec)}`}
                  >
                    {marker.label} · {formatTimecode(marker.atSec)}
                  </button>
                  <button
                    type="button"
                    className="cursor-pointer text-[#d9c79f] hover:text-[#ffffff]"
                    onClick={(event) => openMarkerEdit(marker, event.currentTarget)}
                    aria-label={`Rename ${marker.label}`}
                    title="Rename marker"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="cursor-pointer text-[#b9a57e] hover:text-[#ffb9b0]"
                    onClick={() => commit((timeline) => removeMarker(timeline, marker.id))}
                    aria-label={`Remove ${marker.label}`}
                    title="Remove marker"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
          {rangeSel && (
            <div
              className="flex min-w-0 flex-wrap items-center gap-1 rounded border border-[#4f4433] bg-[#2a2312] px-1.5 py-0.5 text-[10px] text-[#f0d9a8]"
              role="group"
              aria-label="Selected timeline range"
            >
              <span className="tabular-nums">
                Selected section: {formatTimecode(rangeSel.startSec)} → {formatTimecode(rangeSel.endSec)} ·{" "}
                {formatTimecode(rangeSel.endSec - rangeSel.startSec)}
              </span>
              <button
                type="button"
                className={MINI_BTN}
                onClick={playSection}
                aria-label="Play selected section"
                title="Play only the selected part of the timeline, then stop"
              >
                <Play className="inline h-3 w-3" aria-hidden="true" /> Play section
              </button>
              <button
                type="button"
                className={MINI_BTN}
                onClick={useRangeAsPlayback}
                aria-label="Use selected section as playback range"
                title="Make this section the in and out range for playback"
              >
                Use as range
              </button>
              <button
                type="button"
                className={MINI_BTN}
                onClick={cutSelectedRange}
                aria-label="Cut selected section"
                title="Remove this time from every unlocked track and close the gap"
              >
                Cut section
              </button>
              <button
                type="button"
                className={MINI_BTN}
                onClick={deleteSelectedRange}
                aria-label="Delete selected section"
                title="Remove this time from every unlocked track and leave a gap"
              >
                Delete section
              </button>
              <button
                type="button"
                className={MINI_BTN}
                onClick={trimTimelineToRange}
                aria-label="Trim timeline to selected section"
                title="Keep only this section and move it to the start"
              >
                Trim to section
              </button>
              <button
                type="button"
                className={MINI_BTN}
                onClick={() => setRangeSel(null)}
                aria-label="Clear selected range"
              >
                Clear
              </button>
            </div>
          )}
          </div>
        )}


        <div
          ref={timelineScrollRef}
          onPointerDownCapture={timelinePointerDownCapture}
          onPointerMove={timelineHandMove}
          onPointerUp={timelineHandEnd}
          onPointerCancel={timelineHandEnd}
          style={{ maxHeight: timelineHeight }}
          className={`mt-1.5 overflow-auto rounded-md border border-[#232327] bg-[#111113] ${
            editGrid ? "min-h-0 flex-1" : ""
          } ${editTool === "hand" ? "cursor-grab" : ""}`}
        >
          <div style={{ width: TRACK_HEADER_WIDTH + laneWidth }}>
            <div className="flex items-stretch">
              <div
                className="sticky left-0 z-20 flex shrink-0 items-center border-r border-b border-[#232327] bg-[#141417] px-2 py-1 text-[9px] font-semibold tracking-wider text-[#6f6f79] uppercase"
                style={{ width: TRACK_HEADER_WIDTH }}
              >
                Tracks
              </div>
              <div
                data-timeline-ruler=""
                className="relative h-8 flex-none cursor-pointer border-b border-[#232327] bg-[#141417]"
                style={{ width: laneWidth }}
                onPointerDown={rulerPointerDown}
                onPointerMove={moveRangeSelect}
                onPointerUp={endRangeSelect}
                onPointerCancel={cancelRangeSelect}
              >
                {ticks.map((tick) => (
                  <span
                    key={tick}
                    className="absolute top-0 bottom-0 border-l border-[#2c2c32] pl-1 text-[9px] text-[#77777f] select-none"
                    style={{ left: tick * pxPerSec }}
                  >
                    {rulerLabel(tick, tickStep)}
                  </span>
                ))}
                {inPoint !== null && (
                  <RangeFlag
                    kind="in"
                    at={inPoint}
                    pxPerSec={pxPerSec}
                    onPointerDown={(event) => beginIoDrag("in", event)}
                    onPointerMove={moveIoDrag}
                    onPointerUp={endIoDrag}
                    onKeyDown={(event) => handleIoKey("in", event)}
                    onRemove={() => clearRangePoint("in")}
                  />
                )}
                {outPoint !== null && (
                  <RangeFlag
                    kind="out"
                    at={outPoint}
                    pxPerSec={pxPerSec}
                    onPointerDown={(event) => beginIoDrag("out", event)}
                    onPointerMove={moveIoDrag}
                    onPointerUp={endIoDrag}
                    onKeyDown={(event) => handleIoKey("out", event)}
                    onRemove={() => clearRangePoint("out")}
                  />
                )}
                {project.timeline.markers.map((marker) => (
                  <span
                    key={marker.id}
                    title={marker.label}
                    className="pointer-events-none absolute top-0 bottom-0 z-20 border-l border-[#ffd166]/80"
                    style={{ left: marker.atSec * pxPerSec }}
                  >
                    <span className="absolute top-0.5 left-0 h-2 w-2 -translate-x-1/2 rotate-45 bg-[#ffd166]" />
                  </span>
                ))}
                {hasPlayRange && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 bottom-0 z-[5] border-x border-[#7dffb0]/50 bg-[#7dffb0]/10"
                    style={{
                      left: rangeStart * pxPerSec,
                      width: Math.max(1, (rangeEnd - rangeStart) * pxPerSec),
                    }}
                  />
                )}
                {rangeShow && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 bottom-0 z-10 border-x border-[#ffd166] bg-[#ffd166]/25"
                    style={{
                      left: rangeShow.startSec * pxPerSec,
                      width: Math.max(1, (rangeShow.endSec - rangeShow.startSec) * pxPerSec),
                    }}
                  />
                )}
                {rangeSel && !rangeDrag && (
                  <>
                    <button
                      type="button"
                      aria-label={`Drag range start at ${formatTimecode(rangeSel.startSec)}`}
                      title="Drag to change the start of the selected section. Left and Right arrows nudge it."
                      onPointerDown={(event) => beginRangeEdge(event, "start")}
                      onPointerMove={moveRangeEdge}
                      onPointerUp={endRangeEdge}
                      onPointerCancel={endRangeEdge}
                      onKeyDown={(event) => {
                        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                          event.preventDefault();
                          event.stopPropagation();
                          nudgeRangeEdge("start", event.key === "ArrowLeft" ? -0.1 : 0.1);
                        }
                      }}
                      className="absolute top-0 bottom-0 z-30 w-3 -translate-x-1/2 cursor-ew-resize touch-none rounded-sm border-x-2 border-[#ffd166] bg-[#ffd166]/20 hover:bg-[#ffd166]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
                      style={{ left: rangeSel.startSec * pxPerSec, touchAction: "none" }}
                    />
                    <button
                      type="button"
                      aria-label={`Drag range end at ${formatTimecode(rangeSel.endSec)}`}
                      title="Drag to change the end of the selected section. Left and Right arrows nudge it."
                      onPointerDown={(event) => beginRangeEdge(event, "end")}
                      onPointerMove={moveRangeEdge}
                      onPointerUp={endRangeEdge}
                      onPointerCancel={endRangeEdge}
                      onKeyDown={(event) => {
                        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                          event.preventDefault();
                          event.stopPropagation();
                          nudgeRangeEdge("end", event.key === "ArrowLeft" ? -0.1 : 0.1);
                        }
                      }}
                      className="absolute top-0 bottom-0 z-30 w-3 -translate-x-1/2 cursor-ew-resize touch-none rounded-sm border-x-2 border-[#ffd166] bg-[#ffd166]/20 hover:bg-[#ffd166]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
                      style={{ left: rangeSel.endSec * pxPerSec, touchAction: "none" }}
                    />
                  </>
                )}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 z-30 w-[2px] -translate-x-1/2 bg-[#6cc0ff] shadow-[0_0_8px_rgba(90,169,255,0.85)]"
                  style={{ left: playheadPx }}
                />
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Timeline playhead"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(Math.max(duration, 0.1) * 10) / 10}
                  aria-valuenow={Math.round(Math.min(time, Math.max(duration, 0.1)) * 10) / 10}
                  aria-valuetext={formatTimecode(time)}
                  title="Drag to move the playhead. Arrow keys move one frame."
                  onPointerDown={beginPlayheadScrub}
                  onPointerMove={movePlayheadScrub}
                  onPointerUp={endPlayheadScrub}
                  onPointerCancel={endPlayheadScrub}
                  onKeyDown={handlePlayheadKey}
                  className="absolute top-0 z-40 flex h-8 cursor-ew-resize touch-none items-end focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#24d3d8]"
                  style={{ left: playheadPx, touchAction: "none" }}
                >
                  <span
                    aria-hidden="true"
                    className="flex h-4 items-center gap-1 rounded-r-sm border border-l-0 border-[#24d3d8] bg-[#123b3e] px-1 text-[9px] leading-none font-semibold whitespace-nowrap text-[#dcf7f8] shadow-[0_2px_8px_rgba(0,0,0,0.55)]"
                  >
                    {formatTimecode(time)}
                  </span>
                </div>
              </div>
            </div>

            {project.timeline.tracks.map((track, trackIndex) => {
              const trackClips = project.timeline.clips.filter((clip) => clip.trackId === track.id);
              const trackColors = TRACK_COLORS[track.kind] ?? TRACK_COLORS.video;
              const customColor = /^#[0-9a-f]{3,8}$/i.test(track.color) ? track.color : "";
              const isDropTarget = Boolean(
                drag?.some(
                  (entry) =>
                    entry.trackId === track.id &&
                    project.timeline.clips.find((clip) => clip.id === entry.id)?.trackId !== track.id
                )
              );
              return (
                <div key={track.id} className="flex items-stretch border-b border-[#1e1e22] last:border-b-0">
                  <div
                    className="sticky left-0 z-20 shrink-0 border-r border-[#232327] px-1.5 py-1"
                    style={{
                      width: TRACK_HEADER_WIDTH,
                      background: customColor ? `${customColor}33` : trackColors.bg,
                      borderLeft: `3px solid ${customColor || trackColors.border}`,
                    }}
                    data-track-kind={track.kind}
                  >
                    {trackNameEdit && trackNameEdit.id === track.id ? (
                      <input
                        type="text"
                        aria-label={`Track name for ${track.name}`}
                        className="w-full rounded border border-[#24d3d8] bg-[#141417] px-1 py-0.5 text-[11px] font-semibold text-[#f1f1f3] focus:outline-none"
                        maxLength={60}
                        value={trackNameEdit.draft}
                        autoFocus
                        onFocus={(event) => event.currentTarget.select()}
                        onChange={(event) => setTrackNameEdit({ id: track.id, draft: event.target.value })}
                        onBlur={() => saveTrackName(track.id, trackNameEdit.draft, track.name)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            saveTrackName(track.id, trackNameEdit.draft, track.name);
                          } else if (event.key === "Escape") {
                            event.preventDefault();
                            setTrackNameEdit(null);
                          }
                        }}
                      />
                    ) : (
                      <div className="flex items-center justify-between gap-0.5">
                        <p
                          className="truncate text-[10px] font-semibold"
                          style={{ color: trackColors.text }}
                          title={`${track.name} · ${TRACK_KIND_LABELS[track.kind]}`}
                        >
                          {track.name}
                        </p>
                        <span className="flex shrink-0 items-center">
                          <button
                            type="button"
                            onClick={(event) => openTrackNote(track, event.currentTarget)}
                            onMouseEnter={(event) => showTrackNoteTip(track, event.currentTarget)}
                            onMouseLeave={() => hideTrackNoteTip(track.id)}
                            onFocus={(event) => showTrackNoteTip(track, event.currentTarget)}
                            onBlur={() => hideTrackNoteTip(track.id)}
                            aria-label={`${track.note ? "Note for" : "Add note for"} ${track.name}`}
                            title={track.note ? undefined : "Add a note for this track"}
                            className={`rounded p-0.5 transition hover:bg-[#0c0c0e]/40 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#24d3d8] motion-reduce:transition-none ${
                              track.note ? "text-[#ffd166]" : "text-[#c0c0c8]/70"
                            }`}
                          >
                            <StickyNote className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleTrackFlag(track.id, "collapsed")}
                            aria-pressed={track.collapsed}
                            aria-label={`${track.collapsed ? "Expand" : "Collapse"} ${track.name}`}
                            title={track.collapsed ? "Expand track" : "Collapse track"}
                            className="rounded p-0.5 text-[#c0c0c8]/70 transition hover:bg-[#0c0c0e]/40 hover:text-white motion-reduce:transition-none"
                          >
                            {track.collapsed ? (
                              <ChevronRight className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="h-3 w-3" aria-hidden="true" />
                            )}
                          </button>
                        </span>
                      </div>
                    )}
                    <div className="mt-1 flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => toggleTrackFlag(track.id, "locked")}
                        aria-pressed={track.locked}
                        aria-label={`${track.locked ? "Unlock" : "Lock"} ${track.name}`}
                        title={track.locked ? "Unlock track" : "Lock track"}
                        className={`rounded p-0.5 transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#24d3d8] ${
                          track.locked ? "text-[#7fe6ea]" : "text-[#c0c0c8]/70 hover:bg-[#0c0c0e]/40 hover:text-white"
                        }`}
                      >
                        {track.locked ? (
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                      {(track.kind === "video" || track.kind === "audio" || track.kind === "overlay") && (
                        <button
                          type="button"
                          onClick={() => toggleTrackFlag(track.id, "muted")}
                          aria-pressed={track.muted}
                          aria-label={`${track.muted ? "Unmute" : "Mute"} ${track.name}`}
                          title={track.muted ? "Unmute track" : "Mute track"}
                          className={`rounded p-0.5 transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#24d3d8] ${
                            track.muted ? "text-[#7fe6ea]" : "text-[#c0c0c8]/70 hover:bg-[#0c0c0e]/40 hover:text-white"
                          }`}
                        >
                          {track.muted ? (
                            <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleTrackFlag(track.id, "solo")}
                        aria-pressed={track.solo}
                        aria-label={`${track.solo ? "Unsolo" : "Solo"} ${track.name}`}
                        title={track.solo ? "Solo is on. Turn it off to hear and see the other tracks." : "Solo this track: other tracks go quiet and out of view."}
                        className={`rounded px-1 py-0.5 text-[9px] font-bold transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#24d3d8] ${
                          track.solo ? "bg-[#123b3e] text-[#ffd166]" : "text-[#c0c0c8]/70 hover:bg-[#0c0c0e]/40 hover:text-white"
                        }`}
                      >
                        S
                      </button>
                      {track.kind !== "audio" && (
                        <button
                          type="button"
                          onClick={() => toggleTrackFlag(track.id, "hidden")}
                          aria-pressed={track.hidden}
                          aria-label={`${track.hidden ? "Show" : "Hide"} ${track.name}`}
                          title={track.hidden ? "Show track" : "Hide track"}
                          className={`rounded p-0.5 transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#24d3d8] ${
                            track.hidden ? "text-[#7fe6ea]" : "text-[#c0c0c8]/70 hover:bg-[#0c0c0e]/40 hover:text-white"
                          }`}
                        >
                          {track.hidden ? (
                            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      )}
                      <details className="relative ml-auto">
                        <summary
                          aria-label={`More options for ${track.name}`}
                          title="More track options"
                          className="flex h-5 w-5 cursor-pointer list-none items-center justify-center rounded text-[11px] leading-none text-[#c0c0c8]/70 hover:bg-[#0c0c0e]/40 hover:text-white [&::-webkit-details-marker]:hidden"
                        >
                          ⋯
                        </summary>
                        <div className="absolute top-full left-0 z-40 mt-1 w-44 space-y-1.5 rounded-md border border-[#2c2c32] bg-[#1b1b1f] p-1.5 text-[10px] text-[#c6c6cd] shadow-2xl">
                          <div className="flex flex-wrap items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startRenameTrack(track)}
                              aria-label={`Rename ${track.name}`}
                              title="Rename track"
                              className={MINI_BTN}
                            >
                              Rename
                            </button>
                            <button
                              type="button"
                              onClick={() => moveTrackBy(track.id, -1)}
                              disabled={trackIndex === 0}
                              aria-label={`Move ${track.name} up`}
                              title="Move track up (draws in front)"
                              className={`${MINI_BTN} disabled:opacity-30`}
                            >
                              Up
                            </button>
                            <button
                              type="button"
                              onClick={() => moveTrackBy(track.id, 1)}
                              disabled={trackIndex === project.timeline.tracks.length - 1}
                              aria-label={`Move ${track.name} down`}
                              title="Move track down (draws further back)"
                              className={`${MINI_BTN} disabled:opacity-30`}
                            >
                              Down
                            </button>
                            <button
                              type="button"
                              onClick={() => duplicateTrackById(track.id)}
                              aria-label={`Duplicate ${track.name}`}
                              title="Duplicate track with its clips"
                              className={MINI_BTN}
                            >
                              Duplicate
                            </button>
                            <ConfirmButton
                              label="Delete track"
                              confirmLabel="Delete?"
                              ariaLabel={`Delete ${track.name}`}
                              title="Delete this track and its clips"
                              className={MINI_BTN}
                              onConfirm={() => deleteTrackById(track.id)}
                            />
                            {trackClips.length === 0 && (
                              <button
                                type="button"
                                onClick={() => removeEmptyTrack(track.id)}
                                aria-label={`Remove ${track.name}`}
                                title="Remove empty track"
                                className={MINI_BTN}
                              >
                                Remove
                              </button>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            <button
                              type="button"
                              onClick={() => selectClipsOnTrack(track.id)}
                              aria-label={`Select clips on ${track.name}`}
                              title="Select all clips on this track"
                              className={MINI_BTN}
                            >
                              Select clips
                            </button>
                            <ConfirmButton
                              label="Clear clips"
                              confirmLabel="Remove all?"
                              ariaLabel={`Clear clips on ${track.name}`}
                              title="Remove all clips on this track"
                              className={MINI_BTN}
                              onConfirm={() => clearClipsOnTrack(track.id)}
                            />
                            <button
                              type="button"
                              onClick={() => groupTrackWithAbove(track.id)}
                              aria-label={`${track.group ? "Ungroup" : "Group"} ${track.name}`}
                              title="Group this track with the track above it"
                              className={`${MINI_BTN} ${track.group ? "text-[#ffd166]" : ""}`}
                            >
                              {track.group ? "Ungroup" : "Group"}
                            </button>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[#a6a6ae]">
                            <label className="flex items-center gap-1" title="Track volume in percent">
                              Vol
                              <input
                                type="number"
                                aria-label={`Volume for ${track.name}`}
                                min={0}
                                max={200}
                                step={5}
                                value={Math.round(track.volume * 100)}
                                disabled={track.locked}
                                onChange={(event) => setTrackLevel(track.id, "volume", Number(event.target.value))}
                                className="w-11 rounded border border-[#2c2c32] bg-[#141417] px-1 py-0.5 text-[10px] text-[#f1f1f3] tabular-nums focus:border-[#24d3d8] focus:outline-none disabled:opacity-50"
                              />
                            </label>
                            {track.kind !== "audio" && (
                              <label className="flex items-center gap-1" title="Track picture opacity in percent">
                                Opacity
                                <input
                                  type="number"
                                  aria-label={`Opacity for ${track.name}`}
                                  min={0}
                                  max={100}
                                  step={5}
                                  value={Math.round(track.opacity * 100)}
                                  disabled={track.locked}
                                  onChange={(event) => setTrackLevel(track.id, "opacity", Number(event.target.value))}
                                  className="w-11 rounded border border-[#2c2c32] bg-[#141417] px-1 py-0.5 text-[10px] text-[#f1f1f3] tabular-nums focus:border-[#24d3d8] focus:outline-none disabled:opacity-50"
                                />
                              </label>
                            )}
                            <label className="flex items-center gap-1" title="Track colour">
                              Color
                              <select
                                aria-label={`Color for ${track.name}`}
                                value={track.color}
                                onChange={(event) => setTrackColor(track.id, event.target.value)}
                                className="w-16 rounded border border-[#2c2c32] bg-[#141417] px-1 py-0.5 text-[10px] text-[#f1f1f3] focus:border-[#24d3d8] focus:outline-none"
                              >
                                {TRACK_COLOR_CHOICES.map((choice) => (
                                  <option key={choice.id} value={choice.value}>
                                    {choice.label}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>
                        </div>
                      </details>
                    </div>
                  </div>

                  <div
                    className={`relative min-h-16 flex-none self-stretch ${
                      track.collapsed ? "hidden" : ""
                    } ${isDropTarget ? "ring-2 ring-[#5aa9ff] ring-inset" : ""}`}
                    data-track-lane={track.id}
                    onDragOver={handleLaneDragOver}
                    onDrop={(event) => handleLaneDrop(event, track.id)}
                    onPointerDown={lanePointerDown}
                    onPointerMove={moveRangeSelect}
                    onPointerUp={endRangeSelect}
                    onPointerCancel={cancelRangeSelect}
                    style={{
                      width: laneWidth,
                      backgroundImage: gridOn
                        ? "linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px)"
                        : undefined,
                      backgroundSize: `${Math.max(8, tickStep * pxPerSec)}px 100%`,
                    }}
                  >
                    {trackClips.map((clip) => {
                      const preview = drag?.find((entry) => entry.id === clip.id) ?? null;
                      const startSec = preview ? preview.startSec : clip.startSec;
                      const lengthSec = preview ? preview.lengthSec : timelineClipLength(clip);
                      const colors = CLIP_COLORS[clip.kind] ?? CLIP_COLORS.video;
                      const isSelected = allSelectedIds.includes(clip.id);
                      const moving = Boolean(preview);
                      const soundUrl =
                        clip.kind === "audio" || clip.kind === "video" ? engineMedia[clip.sourceId]?.url : undefined;
                      const soundSource =
                        clip.sourceId === VOICE_MEDIA_ID
                          ? { duration: voice?.duration ?? 0, size: 0 }
                          : project.clips.find((item) => item.id === clip.sourceId) ??
                            project.media.find((item) => item.id === clip.sourceId);
                      const frameUrl =
                        clip.kind === "video" || clip.kind === "image" ? engineMedia[clip.sourceId]?.url : undefined;
                      const clipWidth = Math.max(20, lengthSec * pxPerSec);
                      const thumbCount = Math.max(1, Math.min(16, Math.ceil(clipWidth / THUMB_TILE_WIDTH)));
                      const thumbTimes: number[] = [];
                      if (frameUrl && clipWidth >= 40) {
                        for (let i = 0; i < thumbCount; i += 1) {
                          const offsetSec = (i * (clipWidth / thumbCount)) / Math.max(1, pxPerSec);
                          const sourceSec = clipSourceTimeAt(clip, offsetSec);
                          thumbTimes.push(round2(Math.min(sourceSec, Math.max(clip.inSec, clip.outSec - 0.05))));
                        }
                      }
                      return (
                        <div
                          key={clip.id}
                          role="button"
                          tabIndex={0}
                          aria-label={`${clip.name}, starts at ${formatTimecode(clip.startSec)}, length ${formatTimecode(
                            timelineClipLength(clip)
                          )}`}
                          aria-pressed={isSelected}
                          onKeyDown={(event) => {
                            if (
                              (event.ctrlKey || event.metaKey) &&
                              (event.key === "ArrowUp" || event.key === "ArrowDown")
                            ) {
                              event.preventDefault();
                              selectOnly(clip.id);
                              moveClipAcrossTracks(clip, event.key === "ArrowUp" ? -1 : 1);
                              return;
                            }
                            const mod = event.ctrlKey || event.metaKey;
                            if (mod && !event.shiftKey && !event.altKey) {
                              const key = event.key.toLowerCase();
                              if (key === "c") {
                                event.preventDefault();
                                copyClip(clip);
                                return;
                              }
                              if (key === "v") {
                                event.preventDefault();
                                pasteClip();
                                return;
                              }
                              if (key === "d") {
                                event.preventDefault();
                                duplicateClip(clip);
                                return;
                              }
                            }
                            if (!mod && !event.altKey && (event.key === "s" || event.key === "S")) {
                              event.preventDefault();
                              splitClipAtPlayhead(clip);
                              return;
                            }
                            if (!mod && !event.altKey && (event.key === "Delete" || event.key === "Backspace")) {
                              event.preventDefault();
                              deleteClip(clip);
                              return;
                            }
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              selectClip(clip.id, event.shiftKey);
                            }
                          }}
                          onContextMenu={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            selectOnly(clip.id);
                            const menuWidth = 232;
                            const menuHeight = 620;
                            setClipMenu({
                              id: clip.id,
                              x: Math.max(8, Math.min(event.clientX, window.innerWidth - menuWidth - 8)),
                              y: Math.max(8, Math.min(event.clientY, window.innerHeight - menuHeight - 8)),
                            });
                          }}
                          onDoubleClick={(event) => {
                            event.stopPropagation();
                            startClipRename(clip);
                          }}
                          onPointerDown={(event) => beginDrag(event, clip, "move")}
                          onPointerMove={moveDrag}
                          onPointerUp={endDrag}
                          onPointerCancel={endDrag}
                          title={`${clip.name}. Double-click to rename.`}
                          className={`group absolute top-1.5 bottom-1.5 flex items-center overflow-hidden rounded-lg border px-2 text-left text-[11px] font-semibold select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff] ${
                            track.locked ? "cursor-not-allowed opacity-60" : moving ? "cursor-grabbing" : "cursor-grab"
                          }`}
                          style={{
                            left: startSec * pxPerSec,
                            width: clipWidth,
                            background: colors.bg,
                            borderColor: isSelected ? TIMELINE_ACCENT : colors.border,
                            color: colors.text,
                            boxShadow: isSelected ? `0 0 0 2px ${TIMELINE_ACCENT}` : undefined,
                            touchAction: "none",
                            zIndex: isSelected || moving ? 10 : 1,
                          }}
                        >
                          {(clip.kind === "audio" || clip.kind === "video") && (clip.fadeInSec > 0 || clip.fadeOutSec > 0) && (
                            <>
                              {clip.fadeInSec > 0 && (
                                <span
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-[#061326]/80 to-transparent"
                                  style={{ width: `${Math.min(60, (clip.fadeInSec / Math.max(0.1, lengthSec)) * 100)}%` }}
                                />
                              )}
                              {clip.fadeOutSec > 0 && (
                                <span
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-y-0 right-0 bg-gradient-to-l from-[#061326]/80 to-transparent"
                                  style={{ width: `${Math.min(60, (clip.fadeOutSec / Math.max(0.1, lengthSec)) * 100)}%` }}
                                />
                              )}
                            </>
                          )}
                          {frameUrl && (clip.kind === "video" || clip.kind === "image") && clipWidth >= 40 && (
                            <>
                              <ClipThumbnails
                                url={frameUrl}
                                kind={clip.kind}
                                times={thumbTimes}
                                width={clipWidth}
                                height={52}
                              />
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#061326]/85 via-[#061326]/35 to-transparent"
                              />
                            </>
                          )}
                          {soundUrl && (
                            <ClipWaveform
                              url={soundUrl}
                              clip={clip}
                              width={Math.max(24, Math.round(lengthSec * pxPerSec))}
                              height={52}
                              seconds={soundSource?.duration ?? 0}
                              bytes={soundSource?.size ?? 0}
                              className="pointer-events-none absolute inset-0 h-full w-full opacity-70"
                            />
                          )}
                          {clipRename && clipRename.id === clip.id ? (
                            <input
                              type="text"
                              aria-label={`Rename clip ${clip.name}`}
                              className="relative z-20 w-28 min-w-0 rounded border border-[#5aa9ff] bg-[#081221] px-1 py-0.5 text-[11px] font-semibold text-[#eaf2ff] focus:outline-none"
                              maxLength={60}
                              autoFocus
                              value={clipRename.draft}
                              onFocus={(event) => event.currentTarget.select()}
                              onChange={(event) => setClipRename({ id: clip.id, draft: event.target.value })}
                              onBlur={() => saveClipRename(clip.id, clipRename.draft)}
                              onKeyDown={(event) => {
                                event.stopPropagation();
                                if (event.key === "Enter") {
                                  event.preventDefault();
                                  saveClipRename(clip.id, clipRename.draft);
                                } else if (event.key === "Escape") {
                                  event.preventDefault();
                                  setClipRename(null);
                                }
                              }}
                              onPointerDown={(event) => event.stopPropagation()}
                              onDoubleClick={(event) => event.stopPropagation()}
                            />
                          ) : (
                            <span className="pointer-events-none relative truncate rounded-sm bg-[#07191a]/80 px-1 py-0.5 text-[10px]">
                              {clip.name}
                            </span>
                          )}
                          {clip.transition && transitionLabel(clip.transition) && (
                            <span className="pointer-events-none ml-1 shrink-0 rounded-full border border-[#7cbcff]/50 bg-[#0a1526]/85 px-1.5 text-[9px] font-medium text-[#a9d1ff]">
                              {transitionLabel(clip.transition)}
                            </span>
                          )}
                          {clip.reverse && (
                            <span className="pointer-events-none ml-1 shrink-0 rounded-full border border-[#7cbcff]/50 bg-[#0a1526]/85 px-1.5 text-[9px] font-medium text-[#a9d1ff]">
                              Reverse
                            </span>
                          )}
                          {clip.repeat > 1 && (
                            <span className="pointer-events-none ml-1 shrink-0 rounded-full border border-[#ffd166]/50 bg-[#0a1526]/85 px-1.5 text-[9px] font-medium text-[#ffe2a0]">
                              Loop ×{clip.repeat}
                            </span>
                          )}
                          {clip.groupId && (
                            <span
                              className="pointer-events-none ml-1 shrink-0 rounded-full border border-[#ffd166]/50 bg-[#0a1526]/85 px-1.5 text-[9px] font-medium text-[#ffe2a0]"
                              title={clip.groupId.startsWith("link-") ? "Linked clip" : "Grouped clip"}
                            >
                              {clip.groupId.startsWith("link-") ? "Linked" : "Group"}
                            </span>
                          )}
                          {clipWidth >= 96 && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute right-2.5 bottom-1 rounded bg-[#061326]/75 px-1 text-[9px] leading-4 font-medium text-[#c5d8f0] tabular-nums"
                            >
                              {formatTimecode(lengthSec)}
                            </span>
                          )}
                          {!track.locked && (
                            <>
                              <span
                                aria-hidden="true"
                                title="Drag to trim the start"
                                onPointerDown={(event) => beginDrag(event, clip, "trim-start")}
                                onPointerMove={moveDrag}
                                onPointerUp={endDrag}
                                onPointerCancel={endDrag}
                                className={`absolute top-0 bottom-0 left-0 z-20 w-2 cursor-ew-resize touch-none rounded-l-md transition-colors motion-reduce:transition-none ${
                                  isSelected
                                    ? "bg-[#7cc4ff]"
                                    : "bg-[#5aa9ff]/50 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                                } hover:bg-[#9dd4ff]`}
                                style={{ touchAction: "none" }}
                              >
                                <span className="pointer-events-none absolute top-1/2 left-1/2 h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded bg-[#061326]/70" />
                              </span>
                              <span
                                aria-hidden="true"
                                title="Drag to trim the end"
                                onPointerDown={(event) => beginDrag(event, clip, "trim-end")}
                                onPointerMove={moveDrag}
                                onPointerUp={endDrag}
                                onPointerCancel={endDrag}
                                className={`absolute top-0 right-0 bottom-0 z-20 w-2 cursor-ew-resize touch-none rounded-r-md transition-colors motion-reduce:transition-none ${
                                  isSelected
                                    ? "bg-[#7cc4ff]"
                                    : "bg-[#5aa9ff]/50 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                                } hover:bg-[#9dd4ff]`}
                                style={{ touchAction: "none" }}
                              >
                                <span className="pointer-events-none absolute top-1/2 left-1/2 h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded bg-[#061326]/70" />
                              </span>
                            </>
                          )}
                        </div>
                      );
                    })}
                    {rangeShow && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 bottom-0 z-10 border-x border-[#ffd166]/60 bg-[#ffd166]/10"
                        style={{
                          left: rangeShow.startSec * pxPerSec,
                          width: Math.max(1, (rangeShow.endSec - rangeShow.startSec) * pxPerSec),
                        }}
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 bottom-0 z-20 w-[2px] -translate-x-1/2 bg-[#6cc0ff]/90 shadow-[0_0_6px_rgba(90,169,255,0.6)]"
                      style={{ left: playheadPx }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        {project.timeline.clips.length === 0 && (
          <div className="mt-1.5 rounded-md border border-dashed border-[#303036] px-3 py-2 text-center text-[11px] text-[#7b7b85]">
            <p>
              The timeline is empty. Open Media and press + on a file, or add a text clip.{" "}
              <button
                type="button"
                className={`${MINI_BTN} text-[#a8f0f3] underline`}
                onClick={() => onStep("media")}
                aria-label="Open the Media step"
              >
                Open Media
              </button>
            </p>
          </div>
        )}
        <div className="mt-1.5">
        <FoldPanel
          label="Captions and transcript"
          title="Captions and transcript"
          badge={`${captionList.length} ${captionList.length === 1 ? "text clip" : "text clips"}`}
          hint="Speech to text, captions and transcript"
        >
          <div className="grid min-w-0 gap-2">
            <InspectorSection title="Speech to text" hint="Turn speech in a clip into timed captions" defaultOpen>
              <p className="text-[11px] text-[#8fa7c7]">
                Make timed captions from a voice or video clip. Each caption is a text clip on the Captions track, so
                you can restyle it in the inspector.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={secondaryBtn}
                  onClick={() => void makeCaptions()}
                  disabled={captionBusy || exporting || recState !== "idle"}
                  aria-label="Make captions from selected clip"
                >
                  <Captions className="h-4 w-4" aria-hidden="true" />
                  {captionBusy ? "Making captions…" : "Make captions"}
                </button>
                {selected && (selected.kind === "audio" || selected.kind === "video") ? (
                  <span className="text-[11px] text-[#8fa7c7]">From &quot;{selected.name}&quot;</span>
                ) : (
                  <span className="text-[11px] text-[#6f88a8]">Select a voice or video clip first.</span>
                )}
              </div>
              {captionKeyReady === false && (
                <p className="mt-2 text-[11px] text-[#6f88a8]">
                  Automatic captions need a speech-to-text key on this computer. Add CLIPWRIGHT_STT_KEY (or
                  OPENAI_API_KEY) to the server environment and restart the site. You can still add or import captions
                  by hand.
                </p>
              )}
              {captionError && (
                <p role="alert" className="mt-2 rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-xs text-[#ffb9b0]">
                  {captionError}
                </p>
              )}
              {captionNote && (
                <p role="status" className="mt-2 rounded-lg border border-[#234b80] bg-[#0d2240] px-3 py-2 text-xs text-[#a9d1ff]">
                  {captionNote}
                </p>
              )}
            </InspectorSection>

            <InspectorSection
              title="Captions"
              hint={`${captionList.length} ${captionList.length === 1 ? "text clip" : "text clips"}`}
              defaultOpen={captionList.length > 0}
            >
              {captionList.length === 0 ? (
                <p className="text-[11px] text-[#8fa7c7]">
                  No captions yet. Make captions from a voice or video clip in Speech to text, or add a caption clip
                  from the Captions tab in the asset library.
                </p>
              ) : (
                <ul className="max-h-[260px] space-y-1.5 overflow-y-auto pr-1">
                  {captionList.map((entry, index) => (
                    <li
                      key={entry.id}
                      className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#1c3049] bg-[#0a1526] px-2 py-1.5"
                    >
                      <span className="shrink-0 text-[10px] tabular-nums text-[#6f88a8]">
                        {formatTimecode(entry.startSec)}
                      </span>
                      <input
                        type="text"
                        aria-label={`Caption ${index + 1} text`}
                        className={`${inputClass} min-w-[140px] flex-1 py-1 text-xs`}
                        value={entry.text}
                        onChange={(event) => updateCaptionText(entry.id, event.target.value)}
                      />
                      <button
                        type="button"
                        className={ghostBtn}
                        onClick={() => cutCaptionRange(entry.id)}
                        aria-label={`Cut out caption ${index + 1}`}
                        title="Remove this time from every track and close the gap"
                      >
                        Cut out
                      </button>
                      <button
                        type="button"
                        className={ghostBtn}
                        onClick={() => deleteCaptionClip(entry.id)}
                        aria-label={`Delete caption ${index + 1}`}
                        title="Remove this caption only"
                      >
                        Delete
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </InspectorSection>

            <InspectorSection title="Transcript" hint="All caption and title text as one script">
              {transcriptFull ? (
                <>
                  <label className="block">
                    <span className={labelClass}>Transcript</span>
                    <textarea
                      aria-label="Transcript text"
                      readOnly
                      className={`${inputClass} min-h-28 resize-y font-normal`}
                      value={transcriptFull}
                    />
                  </label>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      className={secondaryBtn}
                      onClick={() => void copyTranscript()}
                      aria-label="Copy transcript"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copy transcript
                    </button>
                    <span className="text-[11px] text-[#6f88a8]">One line for each caption or title clip.</span>
                  </div>
                </>
              ) : (
                <p className="text-[11px] text-[#8fa7c7]">
                  No text yet. Captions and titles on the timeline appear here as a transcript you can copy.
                </p>
              )}
            </InspectorSection>
          </div>
        </FoldPanel>
        </div>
        {note && (
          <div
            role="status"
            className="pointer-events-none fixed right-4 bottom-4 z-40 max-w-sm rounded-md border border-[#1e5f63] bg-[#123b3e] px-3 py-2 text-xs text-[#c6f4f6] shadow-2xl"
          >
            {note}
          </div>
        )}
        {transitionMenu && (
          <>
            <div
              className="fixed inset-0 z-40"
              aria-hidden="true"
              onPointerDown={() => setTransitionMenu(null)}
              onContextMenu={(event) => {
                event.preventDefault();
                setTransitionMenu(null);
              }}
            />
            <div
              role="menu"
              aria-label="Transition choices"
              className="fixed z-50 w-52 overflow-y-auto rounded-xl border border-[#223650] bg-[#0d1b30] p-1 text-left shadow-2xl"
              style={{ left: transitionMenu.left, top: transitionMenu.top, maxHeight: 320 }}
            >
              {TRANSITION_GROUPS.map((group) => (
                <div key={group.id}>
                  <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-[#6f88a8] uppercase">
                    {group.label}
                  </p>
                  {group.items.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      role="menuitem"
                      aria-label={`Replace with ${entry.label}`}
                      className="block w-full rounded px-2 py-1 text-left text-xs text-[#d5e3f7] transition hover:bg-[#17304d] motion-reduce:transition-none"
                      onClick={() => replaceSelectedTransition(entry.id)}
                    >
                      {entry.label}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}
          {clipMenu && menuClip && (
            <>
              <div
                className="fixed inset-0 z-40"
                aria-hidden="true"
                onPointerDown={() => setClipMenu(null)}
                onContextMenu={(event) => {
                  event.preventDefault();
                  setClipMenu(null);
                }}
              />
              <div
                role="menu"
                aria-label={`Clip options for ${menuClip.name}`}
                tabIndex={-1}
                autoFocus
                className="fixed z-50 w-60 rounded-xl border border-[#223650] bg-[#0d1b30] p-1 text-left shadow-2xl focus:outline-none"
                style={{ left: clipMenu.x, top: clipMenu.y }}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    setClipMenu(null);
                  }
                }}
                onContextMenu={(event) => event.preventDefault()}
              >
                <p className="truncate px-2 py-1.5 text-[10px] font-semibold tracking-wider text-[#6f88a8] uppercase">
                  Clip options
                </p>
                <ClipMenuItem
                  label="Split at playhead"
                  hint="S"
                  disabled={menuLocked || !menuInside}
                  onPick={() => {
                    setClipMenu(null);
                    splitClipAtPlayhead(menuClip);
                  }}
                />
                <ClipMenuItem
                  label="Copy"
                  hint="Ctrl+C"
                  onPick={() => {
                    setClipMenu(null);
                    copyClip(menuClip);
                  }}
                />
                <ClipMenuItem
                  label="Paste"
                  hint="Ctrl+V"
                  disabled={!clipboardName}
                  onPick={() => {
                    setClipMenu(null);
                    pasteClip();
                  }}
                />
                <ClipMenuItem
                  label="Duplicate"
                  hint="Ctrl+D"
                  disabled={menuLocked}
                  onPick={() => {
                    setClipMenu(null);
                    duplicateClip(menuClip);
                  }}
                />
                <ClipMenuItem
                  label="Rename clip"
                  disabled={menuLocked}
                  onPick={() => {
                    setClipMenu(null);
                    startClipRename(menuClip);
                  }}
                />
                <ClipMenuItem
                  label="Freeze frame at playhead"
                  disabled={exporting || recState !== "idle" || duration <= 0}
                  onPick={() => {
                    setClipMenu(null);
                    void freezeFrameAtPlayhead();
                  }}
                />
                {menuClip.kind === "video" && (
                  <ClipMenuItem
                    label="Reverse clip"
                    onPick={() => {
                      setClipMenu(null);
                      commit((timeline) => setTimelineClipReverse(timeline, menuClip.id, !menuClip.reverse));
                    }}
                  />
                )}
                {(menuClip.kind === "video" || menuClip.kind === "audio") && (
                  <ClipMenuItem
                    label="Loop clip"
                    onPick={() => {
                      setClipMenu(null);
                      commit((timeline) => setTimelineClipRepeat(timeline, menuClip.id, menuClip.repeat > 1 ? 1 : 2));
                    }}
                  />
                )}
                <div className="my-1 h-px bg-[#16263d]" aria-hidden="true" />
                <ClipMenuItem
                  label="Move up a track"
                  disabled={menuLocked || !clipTrackTarget(menuClip, -1)}
                  onPick={() => {
                    setClipMenu(null);
                    moveClipAcrossTracks(menuClip, -1);
                  }}
                />
                <ClipMenuItem
                  label="Move down a track"
                  disabled={menuLocked || !clipTrackTarget(menuClip, 1)}
                  onPick={() => {
                    setClipMenu(null);
                    moveClipAcrossTracks(menuClip, 1);
                  }}
                />
                <ClipMenuItem
                  label="Detach audio"
                  disabled={menuClip.kind !== "video" || !menuClip.sourceId}
                  onPick={() => {
                    setClipMenu(null);
                    detachClip(menuClip);
                  }}
                />
                <div className="my-1 h-px bg-[#16263d]" aria-hidden="true" />
                <ClipMenuItem
                  label="Ripple delete"
                  onPick={() => {
                    setClipMenu(null);
                    rippleDeleteClip(menuClip);
                  }}
                />
                <ClipMenuItem
                  label="Delete clip"
                  hint="Del"
                  danger
                  disabled={menuLocked}
                  onPick={() => {
                    setClipMenu(null);
                    deleteClip(menuClip);
                  }}
                />
              </div>
            </>
          )}
          {noteTrack && trackNoteEdit && (
            <div
              className="fixed z-50 w-64 rounded-xl border border-[#223650] bg-[#0d1b30] p-2.5 shadow-2xl"
              style={{ left: trackNoteEdit.left, top: trackNoteEdit.top }}
              role="dialog"
              aria-label="Track note editor"
            >
              <label className="block">
                <span className={`${labelClass} text-[10px]`}>Note for {noteTrack.name}</span>
                <textarea
                  aria-label="Track note text"
                  className={`${inputClass} min-h-16 resize-y text-xs`}
                  maxLength={MAX_TRACK_NOTE}
                  value={trackNoteEdit.draft}
                  autoFocus
                  onChange={(event) => setTrackNoteEdit({ ...trackNoteEdit, draft: event.target.value })}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.preventDefault();
                      setTrackNoteEdit(null);
                    }
                  }}
                />
              </label>
              <p className="mt-1 text-[10px] text-[#6f88a8]">
                Point at or focus the note icon on the track to show this note. Up to {MAX_TRACK_NOTE} characters.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  className={secondaryBtn}
                  aria-label="Save track note"
                  onClick={() => saveTrackNote(noteTrack, trackNoteEdit.draft)}
                >
                  Save note
                </button>
                {noteTrack.note && (
                  <button
                    type="button"
                    className={ghostBtn}
                    aria-label="Clear track note"
                    onClick={() => clearTrackNote(noteTrack)}
                  >
                    Clear note
                  </button>
                )}
                <button
                  type="button"
                  className={ghostBtn}
                  aria-label="Close track note editor"
                  onClick={() => setTrackNoteEdit(null)}
                >
                  Close
                </button>
              </div>
            </div>
          )}
          {trackNoteTip && (
            <div
              role="tooltip"
              className="pointer-events-none fixed z-50 max-w-56 rounded-lg border border-[#223650] bg-[#081221] px-2.5 py-1.5 text-[11px] leading-snug whitespace-pre-wrap text-[#e6effc] shadow-xl"
              style={{ left: trackNoteTip.left, top: trackNoteTip.top }}
            >
              {trackNoteTip.text}
            </div>
          )}
          {markerEdit && (() => {
            const editing = project.timeline.markers.find((marker) => marker.id === markerEdit.id);
            if (!editing) return null;
            return (
              <div
                className="fixed z-50 w-64 rounded-xl border border-[#223650] bg-[#0d1b30] p-2.5 shadow-2xl"
                style={{ left: markerEdit.left, top: markerEdit.top }}
                role="dialog"
                aria-label="Marker name editor"
              >
                <label className="block">
                  <span className={`${labelClass} text-[10px]`}>Name for {editing.label}</span>
                  <input
                    type="text"
                    aria-label="Marker name"
                    className={`${inputClass} py-1 text-xs`}
                    maxLength={60}
                    value={markerEdit.draft}
                    autoFocus
                    onChange={(event) => setMarkerEdit({ ...markerEdit, draft: event.target.value })}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        saveMarkerEdit(markerEdit.id, markerEdit.draft);
                      } else if (event.key === "Escape") {
                        event.preventDefault();
                        setMarkerEdit(null);
                      }
                    }}
                  />
                </label>
                <p className="mt-1 text-[10px] text-[#6f88a8]">Markers show on the ruler and clips can snap to them.</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    className={secondaryBtn}
                    aria-label="Save marker name"
                    onClick={() => saveMarkerEdit(markerEdit.id, markerEdit.draft)}
                  >
                    Save name
                  </button>
                  <button
                    type="button"
                    className={ghostBtn}
                    aria-label="Close marker name editor"
                    onClick={() => setMarkerEdit(null)}
                  >
                    Close
                  </button>
                </div>
              </div>
            );
          })()}
        </section>
        </>
      )}
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
