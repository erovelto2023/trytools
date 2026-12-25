/**
 * Captions for the Clipwright editor. Turns speech-to-text segments into
 * caption clips on a text track. Pure data functions only, so the same code
 * runs in the browser and in the transcription API route.
 */
import {
  MAX_TIMELINE_CLIPS,
  MAX_TRACKS,
  addTimelineClip,
  addTrack,
  setTimelineClipTextStyle,
  timelineClipEnd,
  timelineClipLength,
  type Timeline,
  type TimelineTextStyle,
} from "./clipwright-timeline.ts";

export type TranscriptSegment = { start: number; end: number; text: string };
export type CaptionCue = { startSec: number; endSec: number; text: string };

/** Caption look: bold white text in a dark box at the bottom of the frame. */
export const CAPTION_STYLE: Partial<TimelineTextStyle> = {
  size: 5.5,
  weight: 800,
  align: "center",
  position: "bottom",
  background: true,
  color: "#f6faff",
  outline: 0,
  shadow: false,
  animation: "",
};

const MAX_CAPTION_CHARS = 42;
const MAX_CAPTION_SECONDS = 4.5;
const MIN_CAPTION_SECONDS = 0.2;

function cleanText(value: unknown): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

/**
 * Reads the segments of a transcription reply. Accepts OpenAI style verbose
 * JSON with `segments` (or `words`), and a plain `text` reply as a last resort.
 */
export function parseTranscriptResponse(raw: unknown): TranscriptSegment[] {
  if (!raw || typeof raw !== "object") return [];
  const row = raw as Record<string, unknown>;
  const out: TranscriptSegment[] = [];
  const take = (list: unknown, keyA: string, keyB: string): boolean => {
    if (!Array.isArray(list)) return false;
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const entry = item as Record<string, unknown>;
      const start = Number(entry[keyA]);
      const end = Number(entry[keyB]);
      const text = cleanText(entry.text ?? entry.word);
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || !text) continue;
      out.push({ start: Math.max(0, start), end, text });
    }
    return out.length > 0;
  };
  if (take(row.segments, "start", "end")) return out;
  if (take(row.words, "start", "end")) return out;
  const text = cleanText(row.text);
  return text ? [{ start: 0, end: 0, text }] : [];
}

/** Splits long segments into short caption lines, sharing the time by word length. */
export function splitLongSegments(segments: readonly TranscriptSegment[]): TranscriptSegment[] {
  const out: TranscriptSegment[] = [];
  for (const segment of segments) {
    const text = cleanText(segment.text);
    const length = segment.end - segment.start;
    if (!text || length <= 0) continue;
    if (text.length <= MAX_CAPTION_CHARS && length <= MAX_CAPTION_SECONDS) {
      out.push({ start: segment.start, end: segment.end, text });
      continue;
    }
    const words = text.split(" ").filter(Boolean);
    const chunks: string[] = [];
    let current = "";
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (current && next.length > MAX_CAPTION_CHARS) {
        chunks.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) chunks.push(current);
    const totalWeight = chunks.reduce((sum, chunk) => sum + Math.max(1, chunk.length), 0);
    let cursor = segment.start;
    for (const chunk of chunks) {
      const share = (Math.max(1, chunk.length) / totalWeight) * length;
      const end = Math.min(segment.end, cursor + share);
      out.push({ start: Math.round(cursor * 100) / 100, end: Math.round(end * 100) / 100, text: chunk });
      cursor = end;
    }
  }
  return out;
}

/**
 * Maps source-time segments onto the timeline for one clip. Parts outside the
 * clip are dropped. `speed` is the clip speed; a speed curve is not applied.
 */
export function cuesForClip(
  segments: readonly TranscriptSegment[],
  clip: { startSec: number; inSec: number; outSec: number; speed: number }
): CaptionCue[] {
  const speed = Number.isFinite(clip.speed) && clip.speed > 0 ? clip.speed : 1;
  const cues: CaptionCue[] = [];
  for (const segment of segments) {
    const text = cleanText(segment.text);
    if (!text) continue;
    const from = Math.max(segment.start, clip.inSec);
    const to = Math.min(segment.end, clip.outSec);
    if (to <= from) continue;
    const startSec = Math.round((clip.startSec + (from - clip.inSec) / speed) * 100) / 100;
    let endSec = Math.round((clip.startSec + (to - clip.inSec) / speed) * 100) / 100;
    if (endSec - startSec < MIN_CAPTION_SECONDS) endSec = Math.round((startSec + MIN_CAPTION_SECONDS) * 100) / 100;
    cues.push({ startSec, endSec, text });
  }
  return cues.sort((a, b) => a.startSec - b.startSec);
}

/** True when the timeline has a text clip covering any part of the range on this track. */
function trackClash(timeline: Timeline, trackId: string, startSec: number, endSec: number): number | null {
  for (const clip of timeline.clips) {
    if (clip.trackId !== trackId) continue;
    const clipStart = clip.startSec;
    const clipEnd = timelineClipEnd(clip);
    if (startSec < clipEnd - 0.001 && endSec > clipStart + 0.001) return clipEnd;
  }
  return null;
}

/**
 * Adds caption clips to the timeline. They go on a text track named
 * "Captions", created when there is room. A cue that would overlap an existing
 * clip on that track moves right to the next free spot; a cue with no time
 * left is skipped. Returns the timeline and the number of clips added.
 */
export function addCaptionClips(
  timeline: Timeline,
  cues: readonly CaptionCue[],
  style: Partial<TimelineTextStyle> = CAPTION_STYLE
): { timeline: Timeline; added: number } {
  if (cues.length === 0) return { timeline, added: 0 };
  let next = timeline;
  let track = next.tracks.find((entry) => entry.kind === "text" && !entry.locked && /caption/i.test(entry.name));
  if (!track) {
    if (next.tracks.length < MAX_TRACKS) {
      next = addTrack(next, "text", "Captions");
      track = next.tracks.find((entry) => entry.kind === "text" && /caption/i.test(entry.name) && !entry.locked);
    }
  }
  if (!track) track = next.tracks.find((entry) => entry.kind === "text" && !entry.locked);
  if (!track) return { timeline, added: 0 };
  let added = 0;
  const sorted = [...cues].sort((a, b) => a.startSec - b.startSec);
  for (const cue of sorted) {
    if (next.clips.length >= MAX_TIMELINE_CLIPS) break;
    const text = cleanText(cue.text);
    if (!text) continue;
    let startSec = Math.max(0, cue.startSec);
    const endSec = Math.max(startSec + MIN_CAPTION_SECONDS, cue.endSec);
    for (let guard = 0; guard < 20; guard += 1) {
      const clashEnd = trackClash(next, track.id, startSec, endSec);
      if (clashEnd === null) break;
      startSec = clashEnd;
      if (startSec >= endSec) break;
    }
    if (startSec >= endSec - 0.05) continue;
    const duration = Math.round((endSec - startSec) * 100) / 100;
    const before = next;
    next = addTimelineClip(next, {
      kind: "text",
      text,
      name: text.slice(0, 40),
      duration,
      startSec,
      trackId: track.id,
    });
    if (next === before) continue;
    const created = next.clips[next.clips.length - 1];
    if (created) next = setTimelineClipTextStyle(next, created.id, style);
    added += 1;
  }
  return { timeline: next, added };
}

/** Text clips in time order, used by the transcript and caption list. */
export function transcriptClips(timeline: Timeline): { id: string; startSec: number; endSec: number; text: string }[] {
  return timeline.clips
    .filter((clip) => clip.kind === "text")
    .map((clip) => ({
      id: clip.id,
      startSec: clip.startSec,
      endSec: Math.round((clip.startSec + timelineClipLength(clip)) * 100) / 100,
      text: clip.text,
    }))
    .sort((a, b) => a.startSec - b.startSec);
}

/** A plain text transcript of the caption clips, one line each. */
export function transcriptText(timeline: Timeline): string {
  return transcriptClips(timeline)
    .map((clip) => clip.text.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}
