/**
 * Export engine: turns a timeline into one video file in this browser.
 * It records the preview engine's canvas and mixed audio track with
 * MediaRecorder. The render runs in real time and reports progress. When a
 * browser cannot export, the caller gets a clear message instead of a
 * silent failure.
 */
import { formatMediaBytes, type AspectId } from "./clipwright.ts";
import { timelineDuration, type Timeline } from "./clipwright-timeline.ts";
import { TimelinePreview, type PreviewMedia } from "./clipwright-preview.ts";

export type ExportQualityId = "draft" | "standard" | "full";

export type ExportQuality = {
  id: ExportQualityId;
  label: string;
  /** The shorter side of the frame, in pixels. The aspect sets the other side. */
  shortSide: number;
  videoKbps: number;
  audioKbps: number;
};

export const EXPORT_QUALITIES: ExportQuality[] = [
  { id: "draft", label: "Draft (480p)", shortSide: 480, videoKbps: 1500, audioKbps: 96 },
  { id: "standard", label: "Standard (720p)", shortSide: 720, videoKbps: 4000, audioKbps: 128 },
  { id: "full", label: "Full HD (1080p)", shortSide: 1080, videoKbps: 8000, audioKbps: 160 },
];

export function exportQualityById(id: string): ExportQuality {
  return EXPORT_QUALITIES.find((quality) => quality.id === id) ?? EXPORT_QUALITIES[1];
}

function evenSize(value: number): number {
  return Math.max(2, Math.round(value / 2) * 2);
}

/** Frame width and height for an aspect and a short side. Both sides are even numbers. */
export function exportFrameSize(aspect: AspectId, shortSide: number): { width: number; height: number } {
  const side = Math.max(64, Math.round(Number.isFinite(shortSide) ? shortSide : 720));
  if (aspect === "16:9") return { width: evenSize((side * 16) / 9), height: evenSize(side) };
  if (aspect === "1:1") return { width: evenSize(side), height: evenSize(side) };
  if (aspect === "4:5") return { width: evenSize(side), height: evenSize((side * 5) / 4) };
  if (aspect === "4:3") return { width: evenSize((side * 4) / 3), height: evenSize(side) };
  if (aspect === "21:9") return { width: evenSize((side * 21) / 9), height: evenSize(side) };
  return { width: evenSize(side), height: evenSize((side * 16) / 9) };
}

/** Rough size of an export, based on the quality bitrates. Useful before the render starts. */
export type ExportFormatId = "auto" | "mp4" | "webm";

export const EXPORT_FORMATS: { id: ExportFormatId; label: string }[] = [
  { id: "auto", label: "Auto (MP4 when the browser can)" },
  { id: "mp4", label: "MP4" },
  { id: "webm", label: "WebM" },
];

export type ExportBitrateId = "auto" | "high" | "max";

export const EXPORT_BITRATES: { id: ExportBitrateId; label: string; multiplier: number }[] = [
  { id: "auto", label: "Recommended", multiplier: 1 },
  { id: "high", label: "Higher", multiplier: 1.5 },
  { id: "max", label: "Maximum", multiplier: 2 },
];

export function exportBitrateById(id: string): { id: ExportBitrateId; label: string; multiplier: number } {
  return EXPORT_BITRATES.find((entry) => entry.id === id) ?? EXPORT_BITRATES[0];
}

export const EXPORT_FRAME_RATES = [24, 30, 60] as const;

export function exportFrameRate(value: number): number {
  return (EXPORT_FRAME_RATES as readonly number[]).includes(value) ? value : 30;
}

export function estimateExportBytes(seconds: number, quality: ExportQuality, bitrate: ExportBitrateId = "auto"): number {
  const length = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  if (length <= 0) return 0;
  const multiplier = exportBitrateById(bitrate).multiplier;
  return Math.round(((quality.videoKbps * multiplier + quality.audioKbps) * 1000 * length) / 8);
}

export function estimateExportText(seconds: number, quality: ExportQuality, bitrate: ExportBitrateId = "auto"): string {
  const bytes = estimateExportBytes(seconds, quality, bitrate);
  return bytes > 0 ? `About ${formatMediaBytes(bytes)}` : "Add a clip to see the size";
}

export const MP4_MIME_CANDIDATES = [
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4;codecs=avc1,mp4a.40.2",
  "video/mp4;codecs=avc1",
  "video/mp4",
];

export const WEBM_MIME_CANDIDATES = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];

/** Preferred export types in order: MP4 first when the browser can record it, then WebM. */
export const EXPORT_MIME_CANDIDATES = [...MP4_MIME_CANDIDATES, ...WEBM_MIME_CANDIDATES];

/** Which container formats this browser can record right now. */
export function exportFormatSupport(): { mp4: boolean; webm: boolean } {
  if (typeof MediaRecorder === "undefined") return { mp4: false, webm: false };
  const works = (list: string[]) => list.some((type) => MediaRecorder.isTypeSupported(type));
  return { mp4: works(MP4_MIME_CANDIDATES), webm: works(WEBM_MIME_CANDIDATES) };
}

/** A message written for the user when this browser cannot export, or an empty string. */
export function exportSupportProblem(): string {
  if (typeof window === "undefined") return "Export runs in the browser.";
  if (typeof MediaRecorder === "undefined") {
    return "This browser cannot export video. Try a newer Chrome, Edge or Firefox.";
  }
  if (
    typeof HTMLCanvasElement === "undefined" ||
    typeof HTMLCanvasElement.prototype.captureStream !== "function"
  ) {
    return "This browser cannot capture the video picture for export. Try a newer Chrome, Edge or Firefox.";
  }
  return "";
}

/** Picks the best video format this browser can record for the chosen container, or an empty string. */
export function pickExportMime(format: ExportFormatId = "auto"): string {
  if (typeof MediaRecorder === "undefined") return "";
  const list = format === "webm" ? WEBM_MIME_CANDIDATES : format === "mp4" ? MP4_MIME_CANDIDATES : EXPORT_MIME_CANDIDATES;
  return list.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

export type ExportProgress = { ratio: number; seconds: number; duration: number };

export type ExportOptions = {
  timeline: Timeline;
  media: PreviewMedia;
  aspect: AspectId;
  quality?: ExportQuality;
  /** Container choice. Auto prefers MP4 and falls back to WebM. */
  format?: ExportFormatId;
  /** Frames per second. One of 24, 30 or 60. */
  fps?: number;
  /** Video bitrate boost over the quality preset. */
  bitrate?: ExportBitrateId;
  /** Exports only this part of the timeline. The file starts at startSec and ends at endSec. */
  range?: { startSec: number; endSec: number };
  mime?: string;
  onProgress?: (progress: ExportProgress) => void;
  /** Return true to stop the render. Nothing is saved in that case. */
  shouldCancel?: () => boolean;
};

export type ExportResult = {
  blob: Blob;
  mime: string;
  extension: "webm" | "mp4";
  width: number;
  height: number;
  duration: number;
  size: number;
  fps: number;
};

export type CoverOptions = {
  timeline: Timeline;
  media: PreviewMedia;
  aspect: AspectId;
  /** Time on the timeline to grab the picture from. */
  atSec: number;
  /** Short side of the cover image in pixels. */
  shortSide?: number;
};

export type CoverResult = { blob: Blob; width: number; height: number; time: number };

/** Renders one frame of the timeline as a PNG cover image. */
export async function exportCover(options: CoverOptions): Promise<CoverResult> {
  const duration = timelineDuration(options.timeline);
  if (duration <= 0) throw new Error("The timeline is empty. Add a clip first.");
  const { width, height } = exportFrameSize(options.aspect, options.shortSide ?? 1080);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const engine = new TimelinePreview(canvas, { monitor: false });
  try {
    engine.setTimeline(options.timeline, options.media);
    await engine.whenReady(8000);
    const time = Math.min(Math.max(0, Number.isFinite(options.atSec) ? options.atSec : 0), Math.max(0, duration - 0.02));
    engine.seek(time);
    await wait(250);
    engine.seek(time);
    await wait(120);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((result) => resolve(result), "image/png"));
    if (!blob) throw new Error("The cover image could not be made.");
    return { blob, width, height, time };
  } finally {
    engine.destroy();
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/**
 * Records the timeline into one video file. The picture comes from the
 * preview engine's canvas and the sound from its mixed audio stream.
 */
export async function exportTimeline(options: ExportOptions): Promise<ExportResult> {
  const problem = exportSupportProblem();
  if (problem) throw new Error(problem);
  const timelineLength = timelineDuration(options.timeline);
  if (timelineLength <= 0) throw new Error("The timeline is empty. Add a clip first.");
  const rawStart = options.range ? Number(options.range.startSec) : 0;
  const rawEnd = options.range ? Number(options.range.endSec) : timelineLength;
  const exportStart = Number.isFinite(rawStart) ? Math.min(Math.max(0, rawStart), timelineLength) : 0;
  const exportEnd = Number.isFinite(rawEnd)
    ? Math.min(Math.max(exportStart, rawEnd), timelineLength)
    : timelineLength;
  const duration = exportEnd - exportStart;
  if (duration < 0.05) throw new Error("The export range is empty. Move the out point later, or clear the range.");
  const quality = options.quality ?? EXPORT_QUALITIES[1];
  const { width, height } = exportFrameSize(options.aspect, quality.shortSide);
  const fps = exportFrameRate(Number(options.fps ?? 30));
  const bitrate = exportBitrateById(options.bitrate ?? "auto");
  const mime = options.mime || pickExportMime(options.format ?? "auto");
  if (!mime) {
    throw new Error(
      options.format === "mp4"
        ? "This browser cannot record an MP4 file. Pick Auto or WebM, or use a newer Chrome or Edge."
        : "This browser has no video format it can record."
    );
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const engine = new TimelinePreview(canvas, { monitor: false });
  let stream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  try {
    engine.setTimeline(options.timeline, options.media);
    // Make the audio context during the click, so the browser lets it run after the media loads.
    const audioStream = engine.createAudioStream();
    await engine.whenReady(8000);
    stream = canvas.captureStream(fps);
    const audioTrack = audioStream?.getAudioTracks()[0];
    if (audioTrack) stream.addTrack(audioTrack);
    const chunks: Blob[] = [];
    const recorderOptions: MediaRecorderOptions = {
      mimeType: mime,
      videoBitsPerSecond: Math.round(quality.videoKbps * bitrate.multiplier * 1000),
      audioBitsPerSecond: Math.round(quality.audioKbps * 1000),
    };
    try {
      recorder = new MediaRecorder(stream, recorderOptions);
    } catch {
      recorder = new MediaRecorder(stream, { mimeType: mime });
    }
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) chunks.push(event.data);
    };
    const stopped = new Promise<void>((resolve) => {
      if (recorder) recorder.onstop = () => resolve();
    });
    recorder.start(200);
    options.onProgress?.({ ratio: 0, seconds: 0, duration });
    engine.play(exportStart);
    let cancelled = false;
    const hardStopAt = performance.now() + (duration + 20) * 1000;
    await new Promise<void>((resolve) => {
      const step = () => {
        if (options.shouldCancel?.()) {
          cancelled = true;
          resolve();
          return;
        }
        const now = engine.currentTime;
        const elapsed = Math.max(0, Math.min(now - exportStart, duration));
        options.onProgress?.({ ratio: duration > 0 ? Math.min(1, elapsed / duration) : 1, seconds: elapsed, duration });
        if (now >= exportEnd - 0.02) {
          resolve();
          return;
        }
        if (performance.now() >= hardStopAt) {
          resolve();
          return;
        }
        window.setTimeout(step, 80);
      };
      step();
    });
    engine.pause();
    if (!cancelled) engine.seek(exportEnd);
    await wait(160);
    if (recorder.state !== "inactive") recorder.stop();
    await stopped;
    if (cancelled) throw new Error("Export stopped. Nothing was saved.");
    const type = mime.split(";")[0];
    const blob = new Blob(chunks, { type });
    if (blob.size === 0) throw new Error("The browser made an empty video. Try again.");
    options.onProgress?.({ ratio: 1, seconds: duration, duration });
    return {
      blob,
      mime,
      extension: mime.includes("mp4") ? "mp4" : "webm",
      width,
      height,
      duration,
      size: blob.size,
      fps,
    };
  } finally {
    try {
      if (recorder && recorder.state !== "inactive") recorder.stop();
    } catch {
      /* The recorder may already be stopped. */
    }
    if (stream) {
      for (const track of stream.getTracks()) track.stop();
    }
    engine.destroy();
  }
}
