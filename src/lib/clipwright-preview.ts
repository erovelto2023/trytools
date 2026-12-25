/**
 * Preview engine: draws the visible layers of a timeline onto a canvas and
 * mixes the timeline's sound through one Web Audio graph. The same engine
 * feeds the export engine, so what you preview is what you export.
 */
import {
  TEXT_FONTS,
  layersAt,
  timelineDuration,
  type Timeline,
  type TimelineAudio,
  type TimelineChroma,
  type TimelineClip,
  type TimelineGrade,
  type VisualLayer,
} from "./clipwright-timeline.ts";

export type PreviewMediaKind = "video" | "audio" | "image";
export type PreviewMedia = Record<string, { url: string; kind: PreviewMediaKind }>;

type Entry = {
  info: { url: string; kind: PreviewMediaKind };
  element: HTMLVideoElement | HTMLImageElement | HTMLAudioElement | null;
  gain: GainNode | null;
  sourceNode: MediaElementAudioSourceNode | null;
  highpass: BiquadFilterNode | null;
  lowShelf: BiquadFilterNode | null;
  midPeak: BiquadFilterNode | null;
  highShelf: BiquadFilterNode | null;
  compressor: DynamicsCompressorNode | null;
  toneKey: string;
  ready: boolean;
  failed: boolean;
};

let grainTile: HTMLCanvasElement | null = null;

function getGrainTile(): HTMLCanvasElement | null {
  if (grainTile) return grainTile;
  if (typeof document === "undefined") return null;
  const tile = document.createElement("canvas");
  tile.width = 128;
  tile.height = 128;
  const g = tile.getContext("2d");
  if (!g) return null;
  const img = g.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(Math.random() * 255);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  grainTile = tile;
  return tile;
}

/** CSS filter string for brightness, contrast and saturation. Other grade values draw as tints. */
function buildGradeFilter(grade: TimelineGrade): string {
  const parts: string[] = [];
  if (grade.brightness !== 100) parts.push(`brightness(${grade.brightness}%)`);
  if (grade.contrast !== 100) parts.push(`contrast(${grade.contrast}%)`);
  if (grade.saturation !== 100) parts.push(`saturate(${grade.saturation}%)`);
  return parts.join(" ");
}

function drawVignette(ctx: CanvasRenderingContext2D, width: number, height: number, strength: number): void {
  if (strength <= 0) return;
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.hypot(width, height) / 2;
  const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  gradient.addColorStop(0, "rgba(0, 0, 0, 0)");
  gradient.addColorStop(0.55, "rgba(0, 0, 0, 0)");
  gradient.addColorStop(1, `rgba(0, 0, 0, ${Math.min(0.92, strength * 0.9)})`);
  ctx.save();
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function drawGrain(ctx: CanvasRenderingContext2D, width: number, height: number, amount: number, time: number): void {
  const tile = getGrainTile();
  if (!tile) return;
  const pattern = ctx.createPattern(tile, "repeat");
  if (!pattern) return;
  const ox = Math.floor((Math.sin(time * 37.1) * 0.5 + 0.5) * 128);
  const oy = Math.floor((Math.cos(time * 29.3) * 0.5 + 0.5) * 128);
  ctx.save();
  ctx.globalAlpha = Math.min(0.75, amount * 0.6);
  ctx.globalCompositeOperation = "overlay";
  ctx.translate(-ox, -oy);
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width + 128, height + 128);
  ctx.restore();
}

function drawVhs(ctx: CanvasRenderingContext2D, width: number, height: number, amount: number, time: number): void {
  ctx.save();
  ctx.fillStyle = `rgba(0, 0, 0, ${0.2 * amount})`;
  for (let y = 0; y < height; y += 4) ctx.fillRect(0, y, width, 1.4);
  const bandY = ((time * 0.22) % 1.3) * height - height * 0.08;
  const band = ctx.createLinearGradient(0, bandY, 0, bandY + height * 0.09);
  band.addColorStop(0, "rgba(255, 255, 255, 0)");
  band.addColorStop(0.5, `rgba(255, 255, 255, ${0.2 * amount})`);
  band.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = band;
  ctx.fillRect(0, bandY, width, height * 0.09);
  ctx.fillStyle = `rgba(255, 90, 140, ${0.12 * amount})`;
  ctx.fillRect(0, height * 0.94, width, height * 0.02);
  ctx.restore();
}

function drawLeak(ctx: CanvasRenderingContext2D, width: number, height: number, amount: number, time: number): void {
  const cx = width * (0.16 + 0.12 * Math.sin(time * 0.7));
  const cy = height * 0.16;
  const radius = Math.max(width, height) * 0.8;
  const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  gradient.addColorStop(0, `rgba(255, 150, 60, ${0.55 * amount})`);
  gradient.addColorStop(0.45, `rgba(255, 96, 90, ${0.2 * amount})`);
  gradient.addColorStop(1, "rgba(255, 96, 90, 0)");
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function drawGlitchBars(ctx: CanvasRenderingContext2D, width: number, height: number, amount: number, time: number): void {
  const slot = Math.floor(time * 9);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 3; i += 1) {
    const seed = Math.sin((slot + 1) * (i + 2) * 12.9898) * 43758.5453;
    const rnd = seed - Math.floor(seed);
    const y = height * ((Math.sin((slot + i) * 78.233) * 0.5 + 0.5) * 0.92);
    const h = Math.max(2, height * (0.004 + rnd * 0.012));
    ctx.fillStyle = i % 2 ? `rgba(0, 240, 255, ${0.5 * amount})` : `rgba(255, 40, 160, ${0.5 * amount})`;
    ctx.fillRect(width * (rnd * 0.4), y, width * (0.3 + rnd * 0.7), h);
  }
  ctx.restore();
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

export type TimelinePreviewOptions = {
  /** Send sound to the speakers while previewing. Exports use false. */
  monitor?: boolean;
  onUpdate?: (time: number, playing: boolean) => void;
};

const BACKGROUND = "#070e1c";

function parseHexColor(color: string): [number, number, number] {
  const hex = color.replace("#", "");
  const full = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex.padEnd(6, "0").slice(0, 6);
  return [parseInt(full.slice(0, 2), 16) || 0, parseInt(full.slice(2, 4), 16) || 0, parseInt(full.slice(4, 6), 16) || 0];
}

let keyCanvas: HTMLCanvasElement | null = null;

/**
 * Copies the visible source area onto a scratch canvas and makes pixels that
 * match the key colour see-through. Returns null when the browser cannot read
 * the pixels, so the caller can draw the plain picture.
 */
function keyOutColour(
  source: CanvasImageSource,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  chroma: TimelineChroma
): HTMLCanvasElement | null {
  if (typeof document === "undefined" || sw <= 0 || sh <= 0) return null;
  const scale = Math.min(1, 640 / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  if (!keyCanvas) keyCanvas = document.createElement("canvas");
  keyCanvas.width = w;
  keyCanvas.height = h;
  const g = keyCanvas.getContext("2d", { willReadFrequently: true });
  if (!g) return null;
  g.clearRect(0, 0, w, h);
  g.drawImage(source, sx, sy, sw, sh, 0, 0, w, h);
  try {
    const image = g.getImageData(0, 0, w, h);
    const data = image.data;
    const [kr, kg, kb] = parseHexColor(chroma.color);
    const maxDistance = 20 + chroma.tolerance * 300;
    const inner = maxDistance * 0.6;
    const outer = maxDistance * 1.05;
    for (let i = 0; i < data.length; i += 4) {
      const dr = data[i] - kr;
      const dg = data[i + 1] - kg;
      const db = data[i + 2] - kb;
      const distance = Math.sqrt(dr * dr + dg * dg + db * db);
      if (distance >= outer) continue;
      const keep = distance <= inner ? 0 : (distance - inner) / (outer - inner);
      data[i + 3] = Math.round(data[i + 3] * keep);
    }
    g.putImageData(image, 0, 0);
    return keyCanvas;
  } catch {
    return null;
  }
}

function finite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split(/\n+/);
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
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
  }
  return lines.length > 0 ? lines : [text];
}

export class TimelinePreview {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly monitor: boolean;
  private onUpdate: TimelinePreviewOptions["onUpdate"];
  private timeline: Timeline = { version: 2, tracks: [], clips: [], markers: [] };
  private media: PreviewMedia = {};
  private entries = new Map<string, Entry>();
  private audioCtx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private playing = false;
  private timeValue = 0;
  private startTime = 0;
  private startWall = 0;
  private raf = 0;
  private destroyed = false;

  constructor(canvas: HTMLCanvasElement, options: TimelinePreviewOptions = {}) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("The browser could not make a drawing surface.");
    this.ctx = ctx;
    this.monitor = options.monitor !== false;
    this.onUpdate = options.onUpdate;
    this.drawFrame(this.timeValue);
  }

  get duration(): number {
    return timelineDuration(this.timeline);
  }

  get currentTime(): number {
    if (!this.playing) return this.timeValue;
    return Math.min(this.duration, this.startTime + (performance.now() - this.startWall) / 1000);
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  setOnUpdate(listener: TimelinePreviewOptions["onUpdate"]): void {
    this.onUpdate = listener;
  }

  /** Uses a new timeline and media map. Playback stops and elements reload. */
  setTimeline(timeline: Timeline, media: PreviewMedia): void {
    this.pause();
    this.timeline = timeline;
    this.media = media;
    const needed = new Set<string>();
    for (const clip of timeline.clips) {
      if (clip.kind !== "text" && clip.sourceId && media[clip.sourceId]) needed.add(clip.sourceId);
    }
    for (const [sourceId, entry] of [...this.entries]) {
      const info = media[sourceId];
      const same = needed.has(sourceId) && info && entry.info.url === info.url && entry.info.kind === info.kind;
      if (!same) {
        this.removeEntry(sourceId);
      }
    }
    for (const sourceId of needed) {
      if (!this.entries.has(sourceId)) this.createEntry(sourceId, media[sourceId]);
    }
    if (this.timeValue > this.duration) this.timeValue = this.duration;
    this.drawFrame(this.timeValue);
    this.emit();
  }

  /** Resolves when all media has loaded, or when the timeout ends. */
  async whenReady(timeoutMs: number = 10000): Promise<boolean> {
    const started = performance.now();
    await new Promise<void>((resolve) => {
      const check = () => {
        if (this.destroyed) {
          resolve();
          return;
        }
        let pending = false;
        for (const entry of this.entries.values()) {
          if (!entry.ready && !entry.failed) pending = true;
        }
        if (!pending || performance.now() - started >= timeoutMs) {
          resolve();
          return;
        }
        window.setTimeout(check, 60);
      };
      check();
    });
    for (const entry of this.entries.values()) {
      if (!entry.ready) continue;
      if (entry.element instanceof HTMLVideoElement || entry.element instanceof HTMLAudioElement) {
        if (entry.element.readyState < 2) await waitForMedia(entry.element, "loadeddata", 2500);
      }
    }
    return [...this.entries.values()].every((entry) => entry.ready || entry.failed);
  }

  /** Creates the mixed audio stream the export engine records. */
  createAudioStream(): MediaStream | null {
    const ctx = this.ensureAudio();
    if (!ctx || !this.masterGain) return null;
    if (!this.streamDest) {
      this.streamDest = ctx.createMediaStreamDestination();
      this.masterGain.connect(this.streamDest);
    }
    if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
    return this.streamDest.stream;
  }

  /** Shows the frame at a time, without playing. */
  seek(time: number): void {
    const next = Math.min(this.duration, Math.max(0, finite(time, 0)));
    this.timeValue = next;
    if (this.playing) {
      this.startTime = next;
      this.startWall = performance.now();
    } else {
      this.syncForTime(next, false);
      this.drawFrame(next);
    }
    this.emit();
  }

  play(from?: number): void {
    if (this.destroyed || this.playing) return;
    const duration = this.duration;
    if (duration <= 0) return;
    let start = from !== undefined ? finite(from, 0) : this.timeValue;
    if (start >= duration - 0.01) start = 0;
    this.startTime = Math.max(0, start);
    this.startWall = performance.now();
    this.timeValue = this.startTime;
    this.playing = true;
    const ctx = this.ensureAudio();
    if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => undefined);
    this.emit();
    this.raf = window.requestAnimationFrame(this.tick);
  }

  pause(): void {
    if (this.raf) window.cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (this.playing) {
      this.timeValue = this.currentTime;
      this.playing = false;
      this.syncForTime(this.timeValue, false);
      this.drawFrame(this.timeValue);
      this.emit();
    }
    for (const entry of this.entries.values()) {
      this.pauseEntry(entry);
      if (entry.gain && this.audioCtx) entry.gain.gain.setValueAtTime(0, this.audioCtx.currentTime);
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.pause();
    this.destroyed = true;
    for (const sourceId of [...this.entries.keys()]) this.removeEntry(sourceId);
    if (this.audioCtx) void this.audioCtx.close().catch(() => undefined);
    this.audioCtx = null;
    this.masterGain = null;
    this.streamDest = null;
  }

  /* -------------------------------------------------------------- */

  private emit(): void {
    this.onUpdate?.(this.currentTime, this.playing);
  }

  private ensureAudio(): AudioContext | null {
    if (this.audioCtx) return this.audioCtx;
    if (typeof window === "undefined") return null;
    const AudioCtor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      const ctx = new AudioCtor();
      this.audioCtx = ctx;
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = 1;
      if (this.monitor) this.masterGain.connect(ctx.destination);
      for (const entry of this.entries.values()) this.wireAudio(entry);
      return ctx;
    } catch {
      this.audioCtx = null;
      this.masterGain = null;
      return null;
    }
  }

  private wireAudio(entry: Entry): void {
    if (entry.sourceNode || !this.audioCtx || !this.masterGain) return;
    const element = entry.element;
    if (!(element instanceof HTMLVideoElement) && !(element instanceof HTMLAudioElement)) return;
    try {
      const source = this.audioCtx.createMediaElementSource(element);
      const highpass = this.audioCtx.createBiquadFilter();
      highpass.type = "highpass";
      highpass.frequency.value = 10;
      const lowShelf = this.audioCtx.createBiquadFilter();
      lowShelf.type = "lowshelf";
      lowShelf.frequency.value = 200;
      const midPeak = this.audioCtx.createBiquadFilter();
      midPeak.type = "peaking";
      midPeak.frequency.value = 1200;
      midPeak.Q.value = 1;
      const highShelf = this.audioCtx.createBiquadFilter();
      highShelf.type = "highshelf";
      highShelf.frequency.value = 4000;
      const compressor = this.audioCtx.createDynamicsCompressor();
      this.setCompressor(compressor, false);
      const gain = this.audioCtx.createGain();
      gain.gain.value = 0;
      source.connect(highpass);
      highpass.connect(lowShelf);
      lowShelf.connect(midPeak);
      midPeak.connect(highShelf);
      highShelf.connect(compressor);
      compressor.connect(gain);
      gain.connect(this.masterGain);
      entry.sourceNode = source;
      entry.gain = gain;
      entry.highpass = highpass;
      entry.lowShelf = lowShelf;
      entry.midPeak = midPeak;
      entry.highShelf = highShelf;
      entry.compressor = compressor;
      entry.toneKey = "flat";
    } catch {
      entry.sourceNode = null;
      entry.gain = null;
      entry.highpass = null;
      entry.lowShelf = null;
      entry.midPeak = null;
      entry.highShelf = null;
      entry.compressor = null;
    }
  }

  private setCompressor(node: DynamicsCompressorNode, on: boolean): void {
    if (on) {
      node.threshold.value = -24;
      node.knee.value = 24;
      node.ratio.value = 6;
      node.attack.value = 0.01;
      node.release.value = 0.25;
    } else {
      node.threshold.value = 0;
      node.knee.value = 0;
      node.ratio.value = 1;
      node.attack.value = 0.003;
      node.release.value = 0.25;
    }
  }

  /** Sets the EQ, noise cut and compressor of one player to the active clip's sound tools. */
  private applyTone(entry: Entry, tone: TimelineAudio | null): void {
    const key = tone ? `${tone.low}|${tone.mid}|${tone.high}|${tone.compress}|${tone.denoise}` : "flat";
    if (entry.toneKey === key) return;
    entry.toneKey = key;
    if (entry.lowShelf) entry.lowShelf.gain.value = tone?.low ?? 0;
    if (entry.midPeak) entry.midPeak.gain.value = tone?.mid ?? 0;
    if (entry.highShelf) entry.highShelf.gain.value = tone?.high ?? 0;
    if (entry.highpass) entry.highpass.frequency.value = tone?.denoise ? 120 : 10;
    if (entry.compressor) this.setCompressor(entry.compressor, Boolean(tone?.compress));
  }

  private createEntry(sourceId: string, info: { url: string; kind: PreviewMediaKind }): void {
    const entry: Entry = {
      info,
      element: null,
      gain: null,
      sourceNode: null,
      highpass: null,
      lowShelf: null,
      midPeak: null,
      highShelf: null,
      compressor: null,
      toneKey: "flat",
      ready: false,
      failed: false,
    };
    if (info.kind === "image") {
      const image = new Image();
      image.onload = () => {
        entry.ready = true;
        if (!this.playing) this.drawFrame(this.timeValue);
      };
      image.onerror = () => {
        entry.failed = true;
      };
      image.src = info.url;
      entry.element = image;
    } else {
      const media = info.kind === "audio" ? document.createElement("audio") : document.createElement("video");
      media.preload = "auto";
      if (media instanceof HTMLVideoElement) {
        media.playsInline = true;
        media.muted = false;
      }
      const markReady = (ready: boolean) => {
        if (ready) entry.ready = true;
        if (!this.playing && !this.destroyed) {
          this.syncForTime(this.timeValue, false);
          this.drawFrame(this.timeValue);
        }
      };
      media.addEventListener("loadeddata", () => markReady(true));
      media.addEventListener("loadedmetadata", () => {
        markReady(entry.element instanceof HTMLVideoElement ? media.readyState >= 2 : true);
      });
      media.addEventListener("seeked", () => {
        if (!this.playing && !this.destroyed) this.drawFrame(this.timeValue);
      });
      media.addEventListener("error", () => {
        entry.failed = true;
      });
      media.src = info.url;
      entry.element = media;
      this.wireAudio(entry);
    }
    this.entries.set(sourceId, entry);
  }

  private removeEntry(sourceId: string): void {
    const entry = this.entries.get(sourceId);
    if (!entry) return;
    this.pauseEntry(entry);
    for (const node of [entry.sourceNode, entry.highpass, entry.lowShelf, entry.midPeak, entry.highShelf, entry.compressor, entry.gain]) {
      try {
        node?.disconnect();
      } catch {
        /* Nodes may already be gone. */
      }
    }
    if (entry.element instanceof HTMLMediaElement) {
      try {
        entry.element.removeAttribute("src");
        entry.element.load();
      } catch {
        /* The element is already gone. */
      }
    }
    this.entries.delete(sourceId);
  }

  private pauseEntry(entry: Entry): void {
    const element = entry.element;
    if (element instanceof HTMLVideoElement || element instanceof HTMLAudioElement) {
      if (!element.paused) element.pause();
    }
  }

  /** Lines up every media element with the timeline time. */
  private syncForTime(time: number, playing: boolean): void {
    const plan = layersAt(this.timeline, time);
    const wants = new Map<string, { sourceTime: number; volume: number; tone: TimelineAudio | null; rate: number }>();
    for (const layer of plan.visuals) {
      if (layer.clip.kind !== "video") continue;
      const existing = wants.get(layer.clip.sourceId);
      if (!existing) wants.set(layer.clip.sourceId, { sourceTime: layer.sourceTime, volume: 0, tone: null, rate: layer.rate });
    }
    for (const layer of plan.audio) {
      if (layer.clip.kind === "image" || layer.clip.kind === "text") continue;
      const existing = wants.get(layer.clip.sourceId);
      if (existing) {
        existing.volume = Math.min(2, existing.volume + layer.volume);
        existing.tone = layer.clip.audio;
        existing.rate = layer.rate;
      } else {
        wants.set(layer.clip.sourceId, { sourceTime: layer.sourceTime, volume: layer.volume, tone: layer.clip.audio, rate: layer.rate });
      }
    }
    const ctx = this.audioCtx;
    for (const [sourceId, entry] of this.entries) {
      const element = entry.element;
      if (!(element instanceof HTMLVideoElement) && !(element instanceof HTMLAudioElement)) continue;
      const want = wants.get(sourceId);
      this.applyTone(entry, want?.tone ?? null);
      if (entry.gain && ctx) {
        const target = playing && want ? want.volume : 0;
        entry.gain.gain.setValueAtTime(target, ctx.currentTime);
      }
      if (!want || !entry.ready) {
        if (!element.paused) element.pause();
        continue;
      }
      const wantRate = Math.min(4, Math.max(0.1, want.rate || 1));
      if (Math.abs(element.playbackRate - wantRate) > 0.01) {
        try {
          element.playbackRate = wantRate;
        } catch {
          /* Some browsers limit the rate for media that is still loading. */
        }
      }
      const mediaDuration = element.duration;
      const sourceTime = Math.max(0, Math.min(want.sourceTime, Math.max(0, (mediaDuration || want.sourceTime) - 0.02)));
      // A clip that plays on past its media end (under a transition) holds its last frame instead of starting again.
      const atEnd = Number.isFinite(mediaDuration) && mediaDuration > 0 && want.sourceTime >= mediaDuration - 0.05;
      if (playing) {
        if (atEnd) {
          if (!element.paused) element.pause();
          if (Math.abs(element.currentTime - sourceTime) > 0.05) {
            try {
              element.currentTime = sourceTime;
            } catch {
              /* The seek may fail before the first data arrives. */
            }
          }
        } else {
          if (Math.abs(element.currentTime - sourceTime) > 0.3) {
            try {
              element.currentTime = sourceTime;
            } catch {
              /* The seek may fail before the first data arrives. */
            }
          }
          if (element.paused) {
            const started = element.play();
            if (started && typeof started.catch === "function") started.catch(() => undefined);
          }
        }
      } else {
        if (!element.paused) element.pause();
        if (Math.abs(element.currentTime - sourceTime) > 0.05) {
          try {
            element.currentTime = sourceTime;
          } catch {
            /* The seek may fail before the first data arrives. */
          }
        }
      }
    }
  }

  private tick = (): void => {
    if (!this.playing || this.destroyed) return;
    const duration = this.duration;
    if (duration <= 0) {
      this.pause();
      return;
    }
    const now = this.startTime + (performance.now() - this.startWall) / 1000;
    if (now >= duration) {
      this.timeValue = duration;
      this.playing = false;
      this.raf = 0;
      this.syncForTime(Math.max(0, duration - 0.001), false);
      this.drawFrame(Math.max(0, duration - 0.001));
      for (const entry of this.entries.values()) this.pauseEntry(entry);
      this.emit();
      return;
    }
    this.timeValue = now;
    this.syncForTime(now, true);
    this.drawFrame(now);
    this.emit();
    this.raf = window.requestAnimationFrame(this.tick);
  };

  private drawFrame(time: number): void {
    const ctx = this.ctx;
    const width = this.canvas.width;
    const height = this.canvas.height;
    if (width <= 0 || height <= 0) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    const plan = layersAt(this.timeline, time);
    for (const layer of plan.visuals) {
      if (layer.clip.kind === "text") {
        this.drawTextLayer(layer, width, height);
      } else if (layer.clip.kind === "shape") {
        this.drawShapeLayer(layer, width, height);
      } else {
        this.drawMediaLayer(layer, width, height, time);
      }
    }
  }

  private drawShapeLayer(layer: VisualLayer, width: number, height: number): void {
    const ctx = this.ctx;
    const base = Math.min(width, height);
    const shape = layer.clip.shape || "box";
    let w = width * 0.62;
    let h = height * 0.16;
    let radius = base * 0.04;
    if (shape === "circle") {
      w = base * 0.44;
      h = base * 0.44;
      radius = w / 2;
    } else if (shape === "pill") {
      w = width * 0.5;
      h = height * 0.08;
      radius = h / 2;
    } else if (shape === "bar") {
      w = width * 0.46;
      h = Math.max(4, height * 0.014);
      radius = h / 2;
    }
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
    ctx.translate(width / 2 + layer.x * width, height / 2 + layer.y * height);
    ctx.rotate((layer.rotation * Math.PI) / 180);
    ctx.scale(layer.scale, layer.scale);
    ctx.fillStyle = layer.clip.shapeColor || "#5aa9ff";
    ctx.beginPath();
    roundRectPath(ctx, -w / 2, -h / 2, w, h, radius);
    ctx.fill();
    ctx.restore();
  }

  private drawMediaLayer(layer: VisualLayer, width: number, height: number, time: number): void {
    const entry = this.entries.get(layer.clip.sourceId);
    const element = entry?.element;
    if (!entry || !element) return;
    if (!(element instanceof HTMLVideoElement) && !(element instanceof HTMLImageElement)) return;
    let sourceWidth = 0;
    let sourceHeight = 0;
    if (element instanceof HTMLVideoElement) {
      if (element.readyState < 2) return;
      sourceWidth = element.videoWidth;
      sourceHeight = element.videoHeight;
    } else if (element instanceof HTMLImageElement) {
      if (!element.complete) return;
      sourceWidth = element.naturalWidth;
      sourceHeight = element.naturalHeight;
    }
    if (sourceWidth <= 0 || sourceHeight <= 0) return;
    const clip = layer.clip;
    const crop = clip.crop ?? { left: 0, right: 0, top: 0, bottom: 0 };
    const cropWidth = Math.max(0.1, 1 - crop.left - crop.right);
    const cropHeight = Math.max(0.1, 1 - crop.top - crop.bottom);
    let drawSource: CanvasImageSource = element as CanvasImageSource;
    let sourceX = crop.left * sourceWidth;
    let sourceY = crop.top * sourceHeight;
    let sourceW = cropWidth * sourceWidth;
    let sourceH = cropHeight * sourceHeight;
    if (clip.chroma?.on) {
      const keyed = keyOutColour(drawSource, sourceX, sourceY, sourceW, sourceH, clip.chroma);
      if (keyed) {
        drawSource = keyed;
        sourceX = 0;
        sourceY = 0;
        sourceW = keyed.width;
        sourceH = keyed.height;
      }
    }
    const cover = layer.track.kind === "video";
    const fit = cover ? Math.max(width / sourceW, height / sourceH) : Math.min(width / sourceW, height / sourceH);
    const drawWidth = sourceW * fit;
    const drawHeight = sourceH * fit;
    const ctx = this.ctx;
    const grade = clip.grade;
    const filter = buildGradeFilter(grade);
    const drawX = -drawWidth / 2;
    const drawY = -drawHeight / 2;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
    ctx.translate(width / 2 + layer.x * width, height / 2 + layer.y * height);
    ctx.rotate((layer.rotation * Math.PI) / 180);
    ctx.scale(layer.scale * (clip.mirror ? -1 : 1), layer.scale);
    if (clip.mask === "circle") {
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(drawWidth, drawHeight) * 0.496, 0, Math.PI * 2);
      ctx.clip();
    } else if (clip.mask === "rounded") {
      ctx.beginPath();
      roundRectPath(ctx, drawX, drawY, drawWidth, drawHeight, Math.min(drawWidth, drawHeight) * 0.12);
      ctx.clip();
    }
    if (filter) ctx.filter = filter;
    ctx.drawImage(drawSource, sourceX, sourceY, sourceW, sourceH, drawX, drawY, drawWidth, drawHeight);
    ctx.filter = "none";
    if (grade.temperature !== 0) {
      ctx.globalCompositeOperation = "soft-light";
      ctx.fillStyle =
        grade.temperature > 0
          ? `rgba(255, 150, 60, ${Math.min(0.6, Math.abs(grade.temperature) / 180)})`
          : `rgba(80, 150, 255, ${Math.min(0.6, Math.abs(grade.temperature) / 180)})`;
      ctx.fillRect(drawX, drawY, drawWidth, drawHeight);
    }
    if (clip.fx === "glitch" && clip.fxAmount > 0) {
      const slot = Math.floor(time * 9);
      for (let i = 0; i < 4; i += 1) {
        const seed = Math.sin((slot + 1) * (i + 3) * 12.9898) * 43758.5453;
        const rnd = seed - Math.floor(seed);
        if (rnd > 0.78) continue;
        const bandY = drawY + drawHeight * ((Math.sin((slot + i) * 78.233) * 0.5 + 0.5) * 0.86);
        const bandH = drawHeight * (0.015 + rnd * 0.05);
        const shift = drawWidth * (rnd - 0.3) * 0.25 * clip.fxAmount;
        ctx.save();
        ctx.beginPath();
        ctx.rect(drawX - drawWidth, bandY, drawWidth * 3, bandH);
        ctx.clip();
        ctx.drawImage(drawSource, sourceX, sourceY, sourceW, sourceH, drawX + shift, drawY, drawWidth, drawHeight);
        ctx.restore();
      }
    }
    ctx.restore();
    if (grade.vignette > 0) drawVignette(ctx, width, height, (grade.vignette / 100) * layer.opacity);
    if (clip.fx && clip.fxAmount > 0) {
      const amount = Math.max(0, Math.min(1, clip.fxAmount)) * layer.opacity;
      if (clip.fx === "grain") drawGrain(ctx, width, height, amount, time);
      else if (clip.fx === "vhs") drawVhs(ctx, width, height, amount, time);
      else if (clip.fx === "leak") drawLeak(ctx, width, height, amount, time);
      else if (clip.fx === "glitch") drawGlitchBars(ctx, width, height, amount, time);
    }
  }

  private drawTextLayer(layer: VisualLayer, width: number, height: number): void {
    const clip = layer.clip;
    const fullText = clip.text.trim();
    if (!fullText) return;
    const style = clip.textStyle;
    const ctx = this.ctx;
    const font = TEXT_FONTS.find((entry) => entry.id === style.font) ?? TEXT_FONTS[0];
    const fontPx = Math.max(10, (height * style.size) / 100);
    // Entrance animation, timed from the start of the clip. Text layers carry their local time in sourceTime.
    const localSec = Math.max(0, layer.sourceTime);
    const animSpan = 0.45;
    const t = Math.min(1, localSec / animSpan);
    let animScale = 1;
    let animOpacity = 1;
    let animY = 0;
    let text = fullText;
    if (style.animation === "pop" && t < 1) {
      const eased = 1 - Math.pow(1 - t, 3);
      animScale = 0.55 + 0.45 * eased * (1 + 0.12 * Math.sin(Math.PI * t));
      animOpacity = Math.min(1, t * 2);
    } else if (style.animation === "slide" && t < 1) {
      const eased = 1 - Math.pow(1 - t, 3);
      animY = (1 - eased) * height * 0.09;
      animOpacity = Math.min(1, t * 2.5);
    } else if (style.animation === "typewriter") {
      const clipSeconds = layer.progress > 0.001 ? localSec / layer.progress : 1.2;
      const span = Math.max(0.4, Math.min(1.3, clipSeconds * 0.6));
      const chars = Math.max(1, Math.ceil(fullText.length * Math.min(1, localSec / span)));
      text = fullText.slice(0, chars);
    }
    const outline = Number.isFinite(style.outline) ? style.outline : 0;
    ctx.save();
    ctx.font = `${style.weight} ${fontPx}px ${font.stack}`;
    const lines = wrapText(ctx, text, width * 0.82);
    const lineHeight = fontPx * 1.22;
    const blockHeight = lineHeight * lines.length;
    const widest = Math.max(...lines.map((line) => ctx.measureText(line).width), 1);
    const padX = fontPx * 0.45;
    const padY = fontPx * 0.28;
    const anchorY = style.position === "top" ? height * 0.2 : style.position === "middle" ? height * 0.5 : height * 0.82;
    const centerY = anchorY - height / 2;
    const left = -widest / 2;
    const top = centerY - blockHeight / 2;
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity)) * animOpacity;
    ctx.translate(width / 2 + layer.x * width, height / 2 + layer.y * height + animY);
    ctx.rotate((layer.rotation * Math.PI) / 180);
    ctx.scale(layer.scale * animScale, layer.scale * animScale);
    if (style.background) {
      ctx.fillStyle = "rgba(5, 11, 22, 0.76)";
      ctx.fillRect(left - padX, top - padY, widest + padX * 2, blockHeight + padY * 2);
    }
    const lineX = style.align === "left" ? left : style.align === "right" ? -left : 0;
    ctx.textBaseline = "middle";
    ctx.textAlign = style.align;
    ctx.lineJoin = "round";
    if (style.shadow) {
      ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
      ctx.shadowBlur = fontPx * 0.16;
      ctx.shadowOffsetY = fontPx * 0.05;
    }
    if (outline > 0) {
      ctx.strokeStyle = style.outlineColor || "#000000";
      ctx.lineWidth = Math.max(1, fontPx * outline * 2);
      lines.forEach((line, index) => {
        ctx.strokeText(line, lineX, top + lineHeight * (index + 0.5));
      });
    }
    ctx.fillStyle = style.color;
    lines.forEach((line, index) => {
      ctx.fillText(line, lineX, top + lineHeight * (index + 0.5));
    });
    ctx.restore();
  }
}

function waitForMedia(element: HTMLMediaElement, event: string, timeoutMs: number): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      element.removeEventListener(event, finish);
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    element.addEventListener(event, finish);
  });
}

/** True when the clip is a text layer or has media in the map. */
export function clipHasMedia(clip: TimelineClip, media: PreviewMedia): boolean {
  return clip.kind === "text" || Boolean(media[clip.sourceId]);
}
