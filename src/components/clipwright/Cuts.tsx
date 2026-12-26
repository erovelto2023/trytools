"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Clapperboard, Download, Play, Square, Upload } from "lucide-react";
import {
  MAX_CLIPS,
  addLocalClip,
  captionChunks,
  captionsSrtFromClips,
  clipCaptionSrt,
  clipLength,
  cutsToCsv,
  cutsToText,
  formatClock,
  formatTimecode,
  makeId,
  moveClip,
  removeLocalClip,
  sequenceSeconds,
  setClipCaption,
  trimLocalClip,
  type AspectId,
  type BrandKit,
  type ClipItem,
  type Project,
} from "@/lib/clipwright";
import { deleteClipMedia, loadClipMedia, saveClipMedia } from "@/lib/clipwright-media";
import {
  ConfirmButton,
  CopyButton,
  Stat,
  downloadText,
  ghostBtn,
  inputClass,
  panelClass,
  primaryBtn,
  safeFileName,
  secondaryBtn,
} from "./ui";

function formatBytes(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "—";
  if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(value / 1024))} KB`;
}

function probeDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    let settled = false;
    const finish = (ok: boolean, value: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      video.removeAttribute("src");
      URL.revokeObjectURL(url);
      if (ok) resolve(value);
      else reject(new Error("Could not read the video."));
    };
    const timer = window.setTimeout(() => finish(false, 0), 8000);
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        finish(true, video.duration);
        return;
      }
      // Some WebM files carry no length in the header. A far seek makes the browser find the end.
      const readDuration = () => {
        if (Number.isFinite(video.duration) && video.duration > 0) finish(true, video.duration);
      };
      video.ondurationchange = readDuration;
      video.ontimeupdate = readDuration;
      try {
        video.currentTime = 1e7;
      } catch {
        // The timer below still ends the read.
      }
    };
    video.onerror = () => finish(false, 0);
    video.src = url;
  });
}

function frameSizeForAspect(aspect: AspectId): { width: number; height: number } {
  if (aspect === "16:9") return { width: 1280, height: 720 };
  if (aspect === "1:1") return { width: 720, height: 720 };
  if (aspect === "4:5") return { width: 720, height: 900 };
  if (aspect === "4:3") return { width: 960, height: 720 };
  if (aspect === "21:9") return { width: 1680, height: 720 };
  return { width: 720, height: 1280 };
}

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (current && ctx.measureText(next).width > maxWidth) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [text];
}

/** Draws one large caption chunk near the bottom of the frame. */
function drawCaptionChunk(
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number,
  height: number,
  accent: string
) {
  if (!text) return;
  const maxWidth = width * 0.84;
  let size = Math.round(Math.min(width, height) * 0.075);
  let lines: string[] = [text];
  for (let attempt = 0; attempt < 6; attempt += 1) {
    ctx.font = `800 ${size}px system-ui, -apple-system, "Segoe UI", Arial, sans-serif`;
    lines = wrapCanvasText(ctx, text, maxWidth);
    if (lines.length <= 2) break;
    size = Math.round(size * 0.86);
  }
  if (lines.length > 2) lines = [lines[0], lines.slice(1).join(" ")];
  const lineHeight = Math.round(size * 1.2);
  const blockHeight = lineHeight * lines.length;
  const bottom = height - Math.round(height * 0.12);
  const top = bottom - blockHeight;
  const widest = Math.max(...lines.map((line) => ctx.measureText(line).width), 1);
  const padX = Math.round(size * 0.5);
  const padY = Math.round(size * 0.3);
  const left = width / 2 - widest / 2 - padX;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(5, 11, 22, 0.8)";
  ctx.fillRect(left, top - padY, widest + padX * 2, blockHeight + padY * 2);
  ctx.fillStyle = accent;
  ctx.fillRect(left, top - padY, Math.max(4, Math.round(size * 0.16)), blockHeight + padY * 2);
  ctx.fillStyle = "#f6faff";
  lines.forEach((line, index) => ctx.fillText(line, width / 2, top + lineHeight * index + lineHeight / 2));
}

function mediaEvent(element: HTMLMediaElement, name: string, timeout: number): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      element.removeEventListener(name, onEvent);
      resolve(ok);
    };
    const onEvent = () => finish(true);
    const timer = window.setTimeout(() => finish(false), timeout);
    element.addEventListener(name, onEvent);
  });
}

export default function Cuts({
  project,
  brand,
  onUpdate,
}: {
  project: Project;
  brand?: BrandKit;
  onUpdate: (updater: (project: Project) => Project) => void;
}) {
  const accent = brand?.accent || "#5aa9ff";
  const clips = project.clips;
  const [media, setMedia] = useState<Record<string, string>>({});
  const [mediaChecked, setMediaChecked] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [autoPlay, setAutoPlay] = useState(false);
  const [playingAll, setPlayingAll] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [burnCaptions, setBurnCaptions] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [renderInfo, setRenderInfo] = useState<{ done: number; total: number; clip: string } | null>(null);
  const [renderResult, setRenderResult] = useState<{ url: string; name: string; size: number; type: string } | null>(null);
  const [renderError, setRenderError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const clipsRef = useRef(clips);
  const mediaRef = useRef(media);
  const urlsRef = useRef<string[]>([]);
  const cancelRenderRef = useRef(false);
  const renderResultRef = useRef("");

  useEffect(() => {
    clipsRef.current = clips;
  }, [clips]);

  useEffect(() => {
    mediaRef.current = media;
  }, [media]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const blobs = await loadClipMedia(project.id);
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const clip of clipsRef.current) {
        const blob = blobs[clip.id];
        if (blob) {
          const url = URL.createObjectURL(blob);
          urlsRef.current.push(url);
          next[clip.id] = url;
        }
      }
      if (Object.keys(next).length > 0) setMedia((prev) => ({ ...next, ...prev }));
      setMediaChecked(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [project.id]);

  useEffect(
    () => () => {
      cancelRenderRef.current = true;
      for (const url of urlsRef.current) URL.revokeObjectURL(url);
      urlsRef.current = [];
      if (renderResultRef.current) URL.revokeObjectURL(renderResultRef.current);
      renderResultRef.current = "";
    },
    []
  );

  const activeClip = clips.find((clip) => clip.id === activeId) ?? null;
  const runTime = sequenceSeconds(clips);
  const readyCount = clips.filter((clip) => Boolean(media[clip.id])).length;
  const captionCount = clips.filter((clip) => clip.caption.trim().length > 0).length;

  function stopPlayback() {
    const video = videoRef.current;
    if (video) video.pause();
    setPlayingAll(false);
    setAutoPlay(false);
    setIsPlaying(false);
  }

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const room = MAX_CLIPS - clipsRef.current.length;
    if (room <= 0) {
      setNote(`A project can hold up to ${MAX_CLIPS} clips.`);
      return;
    }
    setBusy(true);
    const files = Array.from(fileList).slice(0, room);
    const added: ClipItem[] = [];
    const newUrls: Record<string, string> = {};
    const failed: string[] = [];
    for (const file of files) {
      try {
        const duration = await probeDuration(file);
        const id = makeId("clip");
        const rounded = Math.round(duration * 100) / 100;
        added.push({
          id,
          name: file.name,
          caption: "",
          duration: rounded,
          inSec: 0,
          outSec: rounded,
          size: file.size,
          type: file.type || "video",
        });
        const url = URL.createObjectURL(file);
        newUrls[id] = url;
        urlsRef.current.push(url);
        void saveClipMedia(project.id, id, file);
      } catch {
        failed.push(file.name);
      }
    }
    if (added.length > 0) {
      onUpdate((current) => ({
        ...current,
        clips: added.reduce((list, item) => addLocalClip(list, item, item.id), current.clips),
      }));
      setMedia((prev) => ({ ...prev, ...newUrls }));
      setNote(
        `Added ${added.length} ${added.length === 1 ? "clip" : "clips"}.${
          failed.length ? ` Could not read: ${failed.join(", ")}.` : ""
        }`
      );
    } else {
      setNote(
        failed.length
          ? `Could not read: ${failed.join(", ")}. Try MP4, WebM or MOV files.`
          : "No clips were added."
      );
    }
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  function playNext(afterId: string) {
    const list = clipsRef.current;
    const index = list.findIndex((clip) => clip.id === afterId);
    let next: ClipItem | null = null;
    for (let i = index + 1; i < list.length; i += 1) {
      if (mediaRef.current[list[i].id]) {
        next = list[i];
        break;
      }
    }
    if (next) {
      setPlayingAll(true);
      setAutoPlay(true);
      setActiveId(next.id);
    } else {
      setPlayingAll(false);
      setAutoPlay(false);
      setActiveId(null);
      setIsPlaying(false);
      setNote("End of the run.");
    }
  }

  function playClip(id: string, all: boolean) {
    if (!mediaRef.current[id]) {
      setNote("The media for this clip is not loaded. Add the file again to preview it.");
      return;
    }
    setNote("");
    setPlayingAll(all);
    const video = videoRef.current;
    if (activeId === id && video) {
      const clip = clipsRef.current.find((item) => item.id === id);
      try {
        video.currentTime = clip ? clip.inSec : 0;
      } catch {
        /* Seeking may fail before metadata is ready; play still starts. */
      }
      video.play().catch(() => setIsPlaying(false));
    } else {
      setAutoPlay(true);
      setActiveId(id);
    }
  }

  function playAll() {
    const first = clips.find((clip) => media[clip.id]);
    if (!first) {
      setNote("Add a clip with loaded media first.");
      return;
    }
    playClip(first.id, true);
  }

  function handleLoaded() {
    const video = videoRef.current;
    if (!video || !activeId) return;
    const clip = clipsRef.current.find((item) => item.id === activeId);
    if (!clip) return;
    try {
      video.currentTime = Math.min(clip.inSec, clip.duration);
    } catch {
      /* Some browsers seek once more data arrives. */
    }
    if (autoPlay) {
      setAutoPlay(false);
      video.play().catch(() => setIsPlaying(false));
    }
  }

  function handleTime() {
    const video = videoRef.current;
    if (!video || !activeId) return;
    const clip = clipsRef.current.find((item) => item.id === activeId);
    if (!clip) return;
    if (video.currentTime >= clip.outSec - 0.03) {
      if (video.currentTime > clip.outSec) {
        try {
          video.currentTime = clip.outSec;
        } catch {
          /* Ignore seek errors. */
        }
      }
      if (playingAll) {
        playNext(clip.id);
      } else {
        video.pause();
        try {
          video.currentTime = clip.inSec;
        } catch {
          /* Ignore seek errors. */
        }
        setIsPlaying(false);
      }
    }
  }

  function handleEnded() {
    if (!activeId) return;
    if (playingAll) playNext(activeId);
    else setActiveId(null);
  }

  function trimClip(id: string, patch: { inSec?: number; outSec?: number }) {
    onUpdate((current) => ({ ...current, clips: trimLocalClip(current.clips, id, patch) }));
  }

  function removeClip(clip: ClipItem) {
    if (activeId === clip.id) {
      stopPlayback();
      setActiveId(null);
    }
    const url = mediaRef.current[clip.id];
    if (url) {
      URL.revokeObjectURL(url);
      urlsRef.current = urlsRef.current.filter((item) => item !== url);
      setMedia((prev) => {
        const next = { ...prev };
        delete next[clip.id];
        return next;
      });
    }
    void deleteClipMedia(project.id, clip.id);
    onUpdate((current) => ({ ...current, clips: removeLocalClip(current.clips, clip.id) }));
  }

  function stopRender() {
    cancelRenderRef.current = true;
  }

  async function renderVideo() {
    if (rendering) return;
    stopPlayback();
    setRenderError("");
    setNote("");
    const readyClips = clipsRef.current.filter((clip) => Boolean(mediaRef.current[clip.id]));
    if (readyClips.length === 0) {
      setRenderError("Add video clips with loaded media first.");
      return;
    }
    if (
      typeof MediaRecorder === "undefined" ||
      typeof HTMLCanvasElement.prototype.captureStream !== "function"
    ) {
      setRenderError("This browser cannot render video here. Try a newer Chrome, Edge or Firefox.");
      return;
    }
    const mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"].find((type) =>
      MediaRecorder.isTypeSupported(type)
    );
    if (!mime) {
      setRenderError("This browser has no video format it can record.");
      return;
    }
    cancelRenderRef.current = false;
    if (renderResultRef.current) URL.revokeObjectURL(renderResultRef.current);
    renderResultRef.current = "";
    setRenderResult(null);
    setRendering(true);
    setRenderInfo({ done: 0, total: readyClips.length, clip: readyClips[0].name });

    const { width, height } = frameSizeForAspect(project.aspect);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setRendering(false);
      setRenderError("The browser could not make a drawing surface.");
      return;
    }
    ctx.fillStyle = "#070e1c";
    ctx.fillRect(0, 0, width, height);

    const stream = canvas.captureStream(30);
    let audioCtx: AudioContext | null = null;
    let audioDest: MediaStreamAudioDestinationNode | null = null;
    try {
      const AudioCtor =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        audioCtx = new AudioCtor();
        await audioCtx.resume().catch(() => undefined);
        audioDest = audioCtx.createMediaStreamDestination();
        const audioTrack = audioDest.stream.getAudioTracks()[0];
        if (audioTrack) stream.addTrack(audioTrack);
      }
    } catch {
      audioCtx = null;
      audioDest = null;
    }

    const chunks: Blob[] = [];
    const videos: HTMLVideoElement[] = [];
    let produced = false;
    let recorder: MediaRecorder | null = null;
    try {
      recorder = new MediaRecorder(stream, { mimeType: mime });
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunks.push(event.data);
      };
      const stopped = new Promise<void>((resolve) => {
        if (recorder) recorder.onstop = () => resolve();
      });
      recorder.start(200);

      for (let index = 0; index < readyClips.length; index += 1) {
        if (cancelRenderRef.current) break;
        const clip = readyClips[index];
        const url = mediaRef.current[clip.id];
        setRenderInfo({ done: index, total: readyClips.length, clip: clip.name });
        const video = document.createElement("video");
        video.src = url;
        video.playsInline = true;
        video.preload = "auto";
        videos.push(video);
        if (audioCtx && audioDest) {
          try {
            const source = audioCtx.createMediaElementSource(video);
            source.connect(audioDest);
            source.connect(audioCtx.destination);
          } catch {
            /* Sound is optional; the video track still records. */
          }
        }
        const loaded = await mediaEvent(video, "loadedmetadata", 8000);
        if (!loaded) throw new Error(`Could not read ${clip.name}.`);
        const fullLength = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : clip.duration;
        const startAt = Math.max(0, Math.min(clip.inSec, Math.max(0, fullLength - 0.05)));
        const length = Math.max(0.1, Math.min(clipLength(clip), Math.max(0.1, fullLength - startAt)));
        if (startAt > 0.05) {
          try {
            video.currentTime = startAt;
          } catch {
            /* Playback still starts from the first frame. */
          }
          await mediaEvent(video, "seeked", 3000);
        }
        video.play().catch(() => undefined);
        const captionParts = burnCaptions ? captionChunks(clip.caption) : [];
        const startedAt = performance.now();
        await new Promise<void>((resolve) => {
          const step = () => {
            if (cancelRenderRef.current) {
              resolve();
              return;
            }
            const elapsed = (performance.now() - startedAt) / 1000;
            ctx.fillStyle = "#070e1c";
            ctx.fillRect(0, 0, width, height);
            if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
              const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
              const drawW = video.videoWidth * scale;
              const drawH = video.videoHeight * scale;
              ctx.drawImage(video, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
            }
            if (captionParts.length > 0) {
              const partIndex = Math.min(
                captionParts.length - 1,
                Math.max(0, Math.floor(elapsed / (length / captionParts.length)))
              );
              drawCaptionChunk(ctx, captionParts[partIndex], width, height, accent);
            }
            if (elapsed >= length || video.ended) {
              resolve();
              return;
            }
            window.setTimeout(step, 33);
          };
          step();
        });
        video.pause();
      }

      await new Promise((resolve) => window.setTimeout(resolve, 160));
      if (recorder.state !== "inactive") recorder.stop();
      await stopped;
      produced = true;
    } catch (error) {
      try {
        if (recorder && recorder.state !== "inactive") recorder.stop();
      } catch {
        /* Nothing left to stop. */
      }
      setRenderError(error instanceof Error ? error.message : "The render stopped before it finished.");
    } finally {
      for (const video of videos) {
        try {
          video.pause();
          video.removeAttribute("src");
          video.load();
        } catch {
          /* The element is already gone. */
        }
      }
      for (const track of stream.getTracks()) track.stop();
      if (audioCtx) void audioCtx.close().catch(() => undefined);
      setRendering(false);
      setRenderInfo(null);
    }
    if (cancelRenderRef.current) {
      cancelRenderRef.current = false;
      setNote("Render stopped. Nothing was saved.");
      return;
    }
    if (!produced) return;
    const blob = new Blob(chunks, { type: mime.split(";")[0] });
    if (blob.size === 0) {
      setRenderError("The browser made an empty video. Try again.");
      return;
    }
    const ext = mime.includes("mp4") ? "mp4" : "webm";
    const url = URL.createObjectURL(blob);
    renderResultRef.current = url;
    setRenderResult({
      url,
      name: `${safeFileName(project.name)}-render.${ext}`,
      size: blob.size,
      type: blob.type,
    });
    setNote(`Rendered ${readyClips.length} ${readyClips.length === 1 ? "clip" : "clips"} into one video.`);
  }

  return (
    <div className="space-y-5">
      <section className={`${panelClass} p-4 sm:p-5`} aria-label="Cut list summary">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat label="Clips" value={clips.length} />
          <Stat label="Run time" value={formatClock(runTime)} />
          <Stat label="Media ready" value={`${readyCount} of ${clips.length}`} />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" className={primaryBtn} disabled={busy || clips.length >= MAX_CLIPS} onClick={() => inputRef.current?.click()}>
            <Upload className="h-4 w-4" aria-hidden="true" /> {busy ? "Reading clips…" : "Add video clips"}
          </button>
          <button type="button" className={secondaryBtn} disabled={readyCount === 0} onClick={playAll} aria-label="Play all clips">
            <Play className="h-4 w-4" aria-hidden="true" /> Play all
          </button>
          {!rendering ? (
            <button
              type="button"
              className={secondaryBtn}
              disabled={readyCount === 0}
              onClick={() => void renderVideo()}
              aria-label="Render video"
            >
              <Clapperboard className="h-4 w-4" aria-hidden="true" /> Render video
            </button>
          ) : (
            <button type="button" className={secondaryBtn} onClick={stopRender} aria-label="Stop render">
              <Square className="h-4 w-4" aria-hidden="true" /> Stop render
            </button>
          )}
          <label className="flex items-center gap-2 pb-1 text-[13px] text-[#c5d8f0]">
            <input
              type="checkbox"
              checked={burnCaptions}
              onChange={(event) => setBurnCaptions(event.target.checked)}
              className="h-4 w-4 accent-[#5aa9ff]"
            />
            Burn captions into the video
          </label>
          <input
            ref={inputRef}
            type="file"
            accept="video/*"
            multiple
            className="sr-only"
            aria-label="Choose video files"
            onChange={(event) => void handleFiles(event.target.files)}
          />
        </div>
        <p className="mt-3 text-[12px] leading-5 text-[#8fa7c7]">
          Add clips from this computer, set the in and out points, and put them in order. Use “Play all” to watch the
          whole run, or “Render video” to join the cuts, add captions, and save one video file. Files stay on this
          device and are kept in this browser when storage allows.
        </p>
        {renderInfo && (
          <p role="status" className="mt-3 rounded-lg border border-[#22456f] bg-[#0c2140] px-3 py-2 text-[12px] text-[#cfe5ff]">
            Rendering clip {renderInfo.done + 1} of {renderInfo.total}: {renderInfo.clip}. Keep this tab open until it
            finishes.
          </p>
        )}
        {renderError && (
          <p role="alert" className="mt-3 rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-[12px] text-[#ffb9b0]">
            {renderError}
          </p>
        )}
        {note && (
          <p role="status" className="mt-3 rounded-lg border border-[#223650] bg-[#0c1729] px-3 py-2 text-[12px] text-[#c5d8f0]">
            {note}
          </p>
        )}
      </section>

      {renderResult && (
        <section aria-label="Rendered video" className={`${panelClass} p-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[#eaf2ff]">Rendered video</h2>
              <p className="truncate text-[12px] text-[#8fa7c7]">
                {renderResult.name} · {formatBytes(renderResult.size)} · made in this browser
              </p>
            </div>
            <a href={renderResult.url} download={renderResult.name} className={primaryBtn}>
              <Download className="h-4 w-4" aria-hidden="true" /> Download video
            </a>
          </div>
          <video controls src={renderResult.url} className="mt-3 max-h-[360px] w-full rounded-xl bg-black" aria-label="Rendered video player" />
          <p className="mt-2 text-[12px] leading-5 text-[#6f88a8]">
            The file plays in most browsers and editors. Some sites ask for MP4, so convert the file if a site rejects
            WebM.
          </p>
        </section>
      )}

      {activeId && media[activeId] && (
        <section aria-label="Clip preview" className={`${panelClass} p-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[#eaf2ff]">Preview</h2>
              <p className="truncate text-[12px] text-[#8fa7c7]">
                {activeClip
                  ? `${activeClip.name} · ${formatTimecode(activeClip.inSec)}–${formatTimecode(activeClip.outSec)}`
                  : "Clip"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span role="status" className="text-[12px] text-[#9db4d2]">
                {isPlaying ? (playingAll ? "Playing the full run" : "Playing clip") : "Paused"}
              </span>
              <button type="button" className={secondaryBtn} onClick={stopPlayback}>
                <Square className="h-4 w-4" aria-hidden="true" /> Stop
              </button>
            </div>
          </div>
          <video
            key={activeId}
            ref={videoRef}
            src={media[activeId]}
            playsInline
            className="mt-3 max-h-[360px] w-full rounded-xl bg-black"
            onLoadedMetadata={handleLoaded}
            onTimeUpdate={handleTime}
            onEnded={handleEnded}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
          />
        </section>
      )}

      <section className="space-y-3" aria-label="Local clips">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold tracking-tight text-[#eaf2ff]">
            Cut order <span className="font-normal text-[#6f88a8]">({clips.length})</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            <CopyButton label="Copy cut list" text={cutsToText(clips)} title="Copy the cut list" />
            <button
              type="button"
              className={secondaryBtn}
              disabled={clips.length === 0}
              onClick={() =>
                downloadText(`${safeFileName(project.name)}-cut-list.csv`, cutsToCsv(clips), "text/csv")
              }
            >
              <Download className="h-4 w-4" aria-hidden="true" /> Download CSV
            </button>
            <button
              type="button"
              className={secondaryBtn}
              disabled={captionCount === 0}
              aria-label="Download captions"
              onClick={() =>
                downloadText(`${safeFileName(project.name)}-captions.srt`, captionsSrtFromClips(clips), "text/plain")
              }
            >
              <Download className="h-4 w-4" aria-hidden="true" /> Download captions
            </button>
          </div>
        </div>

        {clips.length === 0 && (
          <p className="rounded-xl border border-dashed border-[#223650] px-4 py-8 text-center text-sm text-[#8fa7c7]">
            No local clips yet. Add an MP4, WebM or MOV file from this computer. Nothing is uploaded.
          </p>
        )}

        {clips.map((clip, index) => {
          const length = clipLength(clip);
          const hasMedia = Boolean(media[clip.id]);
          return (
            <article key={clip.id} aria-label={`Clip ${index + 1}: ${clip.name}`} className={`${panelClass} p-4`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="flex items-center gap-2">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#5aa9ff] text-[11px] font-bold text-[#061326]">
                      {index + 1}
                    </span>
                    <span className="truncate text-sm font-semibold text-[#eaf2ff]">{clip.name}</span>
                  </p>
                  <p className="mt-1 text-[12px] text-[#8fa7c7]">
                    Full clip {formatTimecode(clip.duration)} · {formatBytes(clip.size)} · Cut length{" "}
                    <span className="font-semibold text-[#d5e3f7] tabular-nums">{formatTimecode(length)}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    className={secondaryBtn}
                    disabled={!hasMedia}
                    aria-label={`Preview clip ${index + 1}`}
                    onClick={() => playClip(clip.id, false)}
                  >
                    <Play className="h-4 w-4" aria-hidden="true" /> Preview
                  </button>
                  <button
                    type="button"
                    className={ghostBtn}
                    disabled={index === 0}
                    aria-label={`Move clip ${index + 1} up`}
                    onClick={() => onUpdate((current) => ({ ...current, clips: moveClip(current.clips, index, -1) }))}
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" /> Up
                  </button>
                  <button
                    type="button"
                    className={ghostBtn}
                    disabled={index === clips.length - 1}
                    aria-label={`Move clip ${index + 1} down`}
                    onClick={() => onUpdate((current) => ({ ...current, clips: moveClip(current.clips, index, 1) }))}
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" /> Down
                  </button>
                  <ConfirmButton
                    label="Remove"
                    confirmLabel="Confirm remove"
                    ariaLabel={`Remove clip ${index + 1}`}
                    className={ghostBtn}
                    onConfirm={() => removeClip(clip)}
                  />
                </div>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="flex items-center justify-between text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">
                    <span>In point</span>
                    <span className="text-[#d5e3f7] tabular-nums">{formatTimecode(clip.inSec)}</span>
                  </span>
                  <input
                    aria-label={`In point for clip ${index + 1}`}
                    type="range"
                    min={0}
                    max={clip.duration}
                    step={0.1}
                    value={clip.inSec}
                    onChange={(event) => trimClip(clip.id, { inSec: Number(event.target.value) })}
                    className="mt-1.5 w-full accent-[#5aa9ff]"
                  />
                </label>
                <label className="block">
                  <span className="flex items-center justify-between text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">
                    <span>Out point</span>
                    <span className="text-[#d5e3f7] tabular-nums">{formatTimecode(clip.outSec)}</span>
                  </span>
                  <input
                    aria-label={`Out point for clip ${index + 1}`}
                    type="range"
                    min={0}
                    max={clip.duration}
                    step={0.1}
                    value={clip.outSec}
                    onChange={(event) => trimClip(clip.id, { outSec: Number(event.target.value) })}
                    className="mt-1.5 w-full accent-[#5aa9ff]"
                  />
                </label>
              </div>

              <div className="mt-3 flex flex-wrap items-end gap-2">
                <label className="block min-w-[220px] flex-1">
                  <span className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">
                    Caption text
                  </span>
                  <input
                    aria-label={`Caption for clip ${index + 1}`}
                    className={inputClass}
                    maxLength={80}
                    value={clip.caption}
                    placeholder="Words shown on the clip during render"
                    onChange={(event) =>
                      onUpdate((current) => ({
                        ...current,
                        clips: setClipCaption(current.clips, clip.id, event.target.value),
                      }))
                    }
                  />
                </label>
                <button
                  type="button"
                  className={ghostBtn}
                  disabled={!clip.caption.trim()}
                  aria-label={`Download caption file for clip ${index + 1}`}
                  onClick={() =>
                    downloadText(
                      `${safeFileName(project.name)}-clip-${index + 1}.srt`,
                      clipCaptionSrt(clip),
                      "text/plain"
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" /> Clip SRT
                </button>
              </div>

              {mediaChecked && !hasMedia && (
                <p className="mt-2 text-[12px] text-[#e0b97a]">
                  Media is not loaded in this browser. Add the file again to preview it.
                </p>
              )}
            </article>
          );
        })}
        {clips.length > 0 && clips.length >= MAX_CLIPS && (
          <p className="text-[12px] text-[#8fa7c7]">This project has the maximum of {MAX_CLIPS} clips.</p>
        )}
      </section>
    </div>
  );
}
