/**
 * Preview engine: draws the visible layers of a timeline onto a canvas and
 * mixes the timeline's sound through one Web Audio graph. The same engine
 * feeds the export engine, so what you preview is what you export.
 */
import {
  DEFAULT_FRAME,
  TEXT_FONTS,
  frameBlendAlpha,
  layersAt,
  motionBlurPixels,
  pinQuad,
  sourceCropRect,
  timelineDuration,
  type Timeline,
  type TimelineAudio,
  type TimelineChroma,
  type TimelineClip,
  type TimelineGrade,
  type VisualLayer,
} from "./clipwright-timeline.ts";
import { drawClipFx } from "./clipwright-fx.ts";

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

let reflectCanvas: HTMLCanvasElement | null = null;
let shadowCanvas: HTMLCanvasElement | null = null;

/** A scratch surface at frame size for building a drop shadow without the picture clip path cutting it. */
function shadowScratch(width: number, height: number): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  if (!shadowCanvas) shadowCanvas = document.createElement("canvas");
  if (shadowCanvas.width !== width || shadowCanvas.height !== height) {
    shadowCanvas.width = width;
    shadowCanvas.height = height;
  }
  const g = shadowCanvas.getContext("2d");
  if (!g) return null;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  g.filter = "none";
  g.clearRect(0, 0, width, height);
  return g;
}

let fxCanvas: HTMLCanvasElement | null = null;

/** A scratch surface for transition picture effects such as pixelate and mosaic. */
function fxScratch(width: number, height: number): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  if (!fxCanvas) fxCanvas = document.createElement("canvas");
  if (fxCanvas.width !== width || fxCanvas.height !== height) {
    fxCanvas.width = width;
    fxCanvas.height = height;
  }
  const g = fxCanvas.getContext("2d");
  if (!g) return null;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  g.filter = "none";
  g.imageSmoothingEnabled = true;
  g.clearRect(0, 0, width, height);
  return g;
}

function previewRandom(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

/** Draws the picture as big square blocks for the pixelate and mosaic transitions. */
function drawPixelImage(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  x: number,
  y: number,
  w: number,
  h: number,
  amount: number
): void {
  const cells = Math.max(3, Math.round(56 - 48 * Math.min(1, Math.max(0, amount))));
  const smallW = cells;
  const smallH = Math.max(2, Math.round(cells * (h / Math.max(1, w))));
  const g = fxScratch(smallW, smallH);
  if (!g) {
    ctx.drawImage(source, sx, sy, sw, sh, x, y, w, h);
    return;
  }
  g.drawImage(source, sx, sy, sw, sh, 0, 0, smallW, smallH);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(g.canvas, 0, 0, smallW, smallH, x, y, w, h);
  ctx.restore();
}

/** Draws the picture in strips that wave sideways for the warp and distortion transitions. */
function drawWarpImage(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  x: number,
  y: number,
  w: number,
  h: number,
  amount: number,
  time: number
): void {
  const strips = 14;
  const strength = Math.min(1, Math.max(0, amount)) * w * 0.09;
  for (let i = 0; i < strips; i += 1) {
    const t0 = i / strips;
    const t1 = (i + 1) / strips;
    const wave = Math.sin(time * 8 + i * 1.7) * strength;
    ctx.drawImage(source, sx, sy + sh * t0, sw, sh * (t1 - t0), x + wave, y + h * t0, w, h * (t1 - t0) + 1);
  }
}

/** Draws the picture as tiles that drift apart for the shatter transition. */
function drawShatterImage(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  x: number,
  y: number,
  w: number,
  h: number,
  amount: number,
  time: number
): void {
  const cols = 5;
  const rows = 5;
  const strength = Math.min(1, Math.max(0, amount));
  const slot = Math.floor(time * 12);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const seed = (row * cols + col + 1) * 7.13;
      const rx = previewRandom(seed + slot) - 0.5;
      const ry = previewRandom(seed * 1.7 + slot) - 0.5;
      if (previewRandom(seed * 2.3) < strength * 0.5) continue;
      ctx.drawImage(
        source,
        sx + (sw * col) / cols,
        sy + (sh * row) / rows,
        sw / cols,
        sh / rows,
        x + (w * col) / cols + rx * w * 0.22 * strength,
        y + (h * row) / rows + ry * h * 0.22 * strength + strength * h * 0.05,
        w / cols + 1,
        h / rows + 1
      );
    }
  }
}

/** Warm orange burn overlay for the film burn transition. */
function drawBurn(ctx: CanvasRenderingContext2D, width: number, height: number, amount: number, time: number): void {
  const a = Math.min(1, Math.max(0, amount));
  if (a <= 0) return;
  const cx = width * (0.2 + 0.15 * Math.sin(time * 1.3));
  const gradient = ctx.createRadialGradient(cx, height * 0.15, 0, cx, height * 0.15, Math.max(width, height) * 0.95);
  gradient.addColorStop(0, `rgba(255, 120, 30, ${0.85 * a})`);
  gradient.addColorStop(0.4, `rgba(255, 70, 20, ${0.45 * a})`);
  gradient.addColorStop(1, `rgba(20, 5, 0, ${0.55 * a})`);
  ctx.save();
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

/** Draws the picture with a corner pinned shape. Two affine triangles map the source rect onto the quad. */
function drawTriangleMesh(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  quad: { x: number; y: number }[]
): void {
  const pts = [
    { sx, sy, dx: quad[0].x, dy: quad[0].y },
    { sx: sx + sw, sy, dx: quad[1].x, dy: quad[1].y },
    { sx: sx + sw, sy: sy + sh, dx: quad[2].x, dy: quad[2].y },
    { sx, sy: sy + sh, dx: quad[3].x, dy: quad[3].y },
  ];
  for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) {
    const a = pts[i];
    const b = pts[j];
    const c = pts[k];
    const det = (b.sx - a.sx) * (c.sy - a.sy) - (c.sx - a.sx) * (b.sy - a.sy);
    if (Math.abs(det) < 1e-6) continue;
    const m11 = ((b.dx - a.dx) * (c.sy - a.sy) - (c.dx - a.dx) * (b.sy - a.sy)) / det;
    const m12 = ((c.dx - a.dx) * (b.sx - a.sx) - (b.dx - a.dx) * (c.sx - a.sx)) / det;
    const m21 = ((b.dy - a.dy) * (c.sy - a.sy) - (c.dy - a.dy) * (b.sy - a.sy)) / det;
    const m22 = ((c.dy - a.dy) * (b.sx - a.sx) - (b.dy - a.dy) * (c.sx - a.sx)) / det;
    const tx = a.dx - m11 * a.sx - m12 * a.sy;
    const ty = a.dy - m21 * a.sx - m22 * a.sy;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(a.dx, a.dy);
    ctx.lineTo(b.dx, b.dy);
    ctx.lineTo(c.dx, c.dy);
    ctx.closePath();
    ctx.clip();
    ctx.transform(m11, m21, m12, m22, tx, ty);
    ctx.drawImage(source, 0, 0);
    ctx.restore();
  }
}

/** Draws a mirrored, fading copy of the picture under its bottom edge. */
function drawReflection(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  x: number,
  y: number,
  w: number,
  h: number,
  strength: number
): void {
  if (typeof document === "undefined" || w <= 1 || h <= 1) return;
  const reflectW = 256;
  const reflectH = Math.max(1, Math.round((reflectW * h * strength) / w));
  if (!reflectCanvas) reflectCanvas = document.createElement("canvas");
  reflectCanvas.width = reflectW;
  reflectCanvas.height = reflectH;
  const g = reflectCanvas.getContext("2d");
  if (!g) return;
  g.clearRect(0, 0, reflectW, reflectH);
  g.save();
  g.translate(0, reflectH);
  g.scale(1, -1);
  g.drawImage(source, sx, sy, sw, sh, 0, 0, reflectW, reflectH);
  g.restore();
  g.globalCompositeOperation = "destination-in";
  const fade = g.createLinearGradient(0, 0, 0, reflectH);
  fade.addColorStop(0, `rgba(0, 0, 0, ${Math.min(1, 0.4 + 0.4 * strength)})`);
  fade.addColorStop(1, "rgba(0, 0, 0, 0)");
  g.fillStyle = fade;
  g.fillRect(0, 0, reflectW, reflectH);
  g.globalCompositeOperation = "source-over";
  ctx.drawImage(reflectCanvas, 0, 0, reflectW, reflectH, x, y + h, w, h * strength);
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
  private blendFrames = new Map<string, HTMLCanvasElement>();
  private audioCtx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private playing = false;
  private timeValue = 0;
  private startTime = 0;
  private startWall = 0;
  private playbackRate = 1;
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
    return Math.min(this.duration, this.startTime + ((performance.now() - this.startWall) / 1000) * this.playbackRate);
  }

  /** Sets how fast the preview plays. Clip speed and exports do not change. */
  setPlaybackRate(rate: number): void {
    const next = Math.min(4, Math.max(0.1, finite(rate, 1)));
    if (Math.abs(next - this.playbackRate) < 0.001) return;
    if (this.playing) {
      this.timeValue = this.currentTime;
      this.startTime = this.timeValue;
      this.startWall = performance.now();
    }
    this.playbackRate = next;
    if (this.playing) this.syncForTime(this.timeValue, true);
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
    this.blendFrames.clear();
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
    const wants = new Map<
      string,
      {
        sourceTime: number;
        volume: number;
        tone: TimelineAudio | null;
        rate: number;
        reverse: boolean;
        keepPitch: boolean;
      }
    >();
    for (const layer of plan.visuals) {
      if (layer.clip.kind !== "video") continue;
      const keepPitch = layer.clip.keepPitch !== false;
      const existing = wants.get(layer.clip.sourceId);
      if (!existing) {
        wants.set(layer.clip.sourceId, {
          sourceTime: layer.sourceTime,
          volume: 0,
          tone: null,
          rate: layer.rate,
          reverse: Boolean(layer.clip.reverse),
          keepPitch,
        });
      } else {
        if (layer.clip.reverse) existing.reverse = true;
        existing.keepPitch = existing.keepPitch && keepPitch;
      }
    }
    for (const layer of plan.audio) {
      if (layer.clip.kind === "image" || layer.clip.kind === "text") continue;
      const keepPitch = layer.clip.keepPitch !== false;
      const existing = wants.get(layer.clip.sourceId);
      if (existing) {
        existing.volume = Math.min(2, existing.volume + layer.volume);
        existing.tone = layer.clip.audio;
        existing.rate = layer.rate;
        if (layer.clip.reverse) existing.reverse = true;
        existing.keepPitch = existing.keepPitch && keepPitch;
      } else {
        wants.set(layer.clip.sourceId, {
          sourceTime: layer.sourceTime,
          volume: layer.volume,
          tone: layer.clip.audio,
          rate: layer.rate,
          reverse: Boolean(layer.clip.reverse),
          keepPitch,
        });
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
      const wantRate = Math.min(4, Math.max(0.1, (want.rate || 1) * this.playbackRate));
      if (Math.abs(element.playbackRate - wantRate) > 0.01) {
        try {
          element.playbackRate = wantRate;
        } catch {
          /* Some browsers limit the rate for media that is still loading. */
        }
      }
      // pitch kept: the browser keeps the original pitch at other speeds. Off lets pitch follow the speed.
      const pitchMedia = element as HTMLMediaElement & { preservesPitch?: boolean; webkitPreservesPitch?: boolean };
      const keepPitch = want.keepPitch !== false;
      if (pitchMedia.preservesPitch !== keepPitch) {
        try {
          pitchMedia.preservesPitch = keepPitch;
          pitchMedia.webkitPreservesPitch = keepPitch;
        } catch {
          /* Older browsers may not support pitch control. */
        }
      }
      const mediaDuration = element.duration;
      const sourceTime = Math.max(0, Math.min(want.sourceTime, Math.max(0, (mediaDuration || want.sourceTime) - 0.02)));
      // A clip that plays on past its media end (under a transition) holds its last frame instead of starting again.
      const atEnd = Number.isFinite(mediaDuration) && mediaDuration > 0 && want.sourceTime >= mediaDuration - 0.05;
      if (want.reverse) {
        // A browser cannot play a file backward, so a reversed clip pauses and steps back by seeking.
        if (!element.paused) element.pause();
        if (Math.abs(element.currentTime - sourceTime) > 0.04) {
          try {
            element.currentTime = sourceTime;
          } catch {
            /* The seek may fail before the first data arrives. */
          }
        }
        continue;
      }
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
    const txFx = layer.transitionFx;
    const frame = clip.frame ?? DEFAULT_FRAME;
    const frameWidth = layer.frameWidth ?? frame.width;
    const frameHeight = layer.frameHeight ?? frame.height;
    const crop = layer.crop ?? clip.crop ?? { left: 0, right: 0, top: 0, bottom: 0 };
    const rect = sourceCropRect(crop, frame.aspect, sourceWidth, sourceHeight);
    let drawSource: CanvasImageSource = element as CanvasImageSource;
    let sourceX = rect.x * sourceWidth;
    let sourceY = rect.y * sourceHeight;
    let sourceW = rect.w * sourceWidth;
    let sourceH = rect.h * sourceHeight;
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
    // Slow-motion frame blending mixes the current frame with the one drawn before it.
    const blendAlpha = frameBlendAlpha(clip.interpolation, layer.rate);
    if (blendAlpha > 0 && typeof document !== "undefined" && sourceW > 0 && sourceH > 0) {
      const cacheW = Math.max(1, Math.round(Math.min(480, sourceW)));
      const cacheH = Math.max(1, Math.round(cacheW * (sourceH / sourceW)));
      let cache = this.blendFrames.get(clip.id);
      if (!cache) {
        cache = document.createElement("canvas");
        this.blendFrames.set(clip.id, cache);
      }
      const g = cache.getContext("2d");
      if (g) {
        const fresh = cache.width !== cacheW || cache.height !== cacheH;
        if (fresh) {
          cache.width = cacheW;
          cache.height = cacheH;
        }
        // Canvas draws the new frame over the old one: alpha 1 - blendAlpha leaves blendAlpha of the old frame.
        g.globalAlpha = fresh ? 1 : 1 - blendAlpha;
        g.drawImage(drawSource, sourceX, sourceY, sourceW, sourceH, 0, 0, cacheW, cacheH);
        g.globalAlpha = 1;
        drawSource = cache;
        sourceX = 0;
        sourceY = 0;
        sourceW = cacheW;
        sourceH = cacheH;
      }
    } else if (blendAlpha <= 0) {
      this.blendFrames.delete(clip.id);
    }
    // Fit sets the starting size in the frame. Width and height then stretch that size.
    const fitMode = frame.fit || (layer.track.kind === "video" ? "fill" : "fit");
    let baseWidth: number;
    let baseHeight: number;
    if (fitMode === "stretch") {
      baseWidth = width;
      baseHeight = height;
    } else {
      const fit =
        fitMode === "fill" ? Math.max(width / sourceW, height / sourceH) : Math.min(width / sourceW, height / sourceH);
      baseWidth = sourceW * fit;
      baseHeight = sourceH * fit;
    }
    const drawWidth = baseWidth * frameWidth;
    const drawHeight = baseHeight * frameHeight;
    const scale = layer.scale;
    const scaledWidth = drawWidth * scale;
    const scaledHeight = drawHeight * scale;
    const minSide = Math.min(width, height);
    let centerX = width / 2 + layer.x * width;
    let centerY = height / 2 + layer.y * height;
    if (frame.alignX === "left") centerX -= (width - scaledWidth) / 2;
    else if (frame.alignX === "right") centerX += (width - scaledWidth) / 2;
    if (frame.alignY === "top") centerY -= (height - scaledHeight) / 2;
    else if (frame.alignY === "bottom") centerY += (height - scaledHeight) / 2;
    // The anchor point of the picture sits at the clip position when the picture turns or scales.
    const drawX = -frame.anchorX * drawWidth;
    const drawY = -frame.anchorY * drawHeight;
    const ctx = this.ctx;
    const grade = layer.grade ?? clip.grade;
    const fxAmount = layer.fxAmount ?? clip.fxAmount;
    const blurPx = motionBlurPixels(frame.motionBlur, layer.rate);
    const clipBlurPx = layer.blur > 0 ? layer.blur * 0.05 * Math.min(width, height) : 0;
    const txBlurPx = txFx && txFx.blur > 0 ? txFx.blur * 0.05 * Math.min(width, height) : 0;
    const filter = [
      buildGradeFilter(grade),
      clipBlurPx > 0 ? `blur(${clipBlurPx}px)` : "",
      blurPx > 0 ? `blur(${blurPx}px)` : "",
      txBlurPx > 0 ? `blur(${txBlurPx}px)` : "",
    ]
      .filter(Boolean)
      .join(" ");
    const corners = frame.corners;
    const pinned =
      frame.perspective !== 0 ||
      corners.tlX !== 0 ||
      corners.tlY !== 0 ||
      corners.trX !== 0 ||
      corners.trY !== 0 ||
      corners.brX !== 0 ||
      corners.brY !== 0 ||
      corners.blX !== 0 ||
      corners.blY !== 0;
    const quad = pinQuad({ x: drawX, y: drawY, w: drawWidth, h: drawHeight }, frame.perspective, corners);
    const quadPath = (target: CanvasRenderingContext2D = ctx) => {
      target.beginPath();
      target.moveTo(quad[0].x, quad[0].y);
      target.lineTo(quad[1].x, quad[1].y);
      target.lineTo(quad[2].x, quad[2].y);
      target.lineTo(quad[3].x, quad[3].y);
      target.closePath();
    };
    // Keyframed mask values move, turn and scale the mask shape around the picture centre.
    const maskX = layer.maskX ?? 0;
    const maskY = layer.maskY ?? 0;
    const maskScale = layer.maskScale ?? 1;
    const maskRotation = layer.maskRotation ?? 0;
    const maskOff = maskX !== 0 || maskY !== 0 || maskScale !== 1 || maskRotation !== 0;
    const maskShift = (target: CanvasRenderingContext2D, centerX: number, centerY: number) => {
      target.translate(maskX * drawWidth, maskY * drawHeight);
      target.translate(centerX, centerY);
      target.rotate((maskRotation * Math.PI) / 180);
      target.scale(maskScale, maskScale);
      target.translate(-centerX, -centerY);
    };
    // The silhouette matches the visible picture shape, so a mask, rounded corners or a corner pin still cast a shadow.
    const silhouettePath = (target: CanvasRenderingContext2D = ctx) => {
      if (clip.mask === "circle") {
        target.save();
        if (maskOff) maskShift(target, 0, 0);
        target.beginPath();
        target.arc(0, 0, Math.min(drawWidth, drawHeight) * 0.496, 0, Math.PI * 2);
        target.restore();
      } else if (clip.mask === "rounded") {
        target.save();
        if (maskOff) maskShift(target, drawX + drawWidth / 2, drawY + drawHeight / 2);
        target.beginPath();
        roundRectPath(target, drawX, drawY, drawWidth, drawHeight, Math.min(drawWidth, drawHeight) * 0.12);
        target.restore();
      } else if (pinned) {
        quadPath(target);
      } else if (frame.cornerRadius > 0) {
        target.beginPath();
        roundRectPath(target, drawX, drawY, drawWidth, drawHeight, Math.min(drawWidth, drawHeight) * frame.cornerRadius);
      } else {
        target.beginPath();
        target.rect(drawX, drawY, drawWidth, drawHeight);
      }
    };
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
    ctx.translate(centerX, centerY);
    ctx.rotate((layer.rotation * Math.PI) / 180);
    ctx.scale(scale * (clip.mirror ? -1 : 1), scale * (frame.flipY ? -1 : 1));
    if (frame.shadow) {
      // Build the shadow on its own layer, outside the picture clip path, so rounded corners, a mask or a
      // corner pin keep their shadow. Erasing the shape from that layer leaves only the offset soft shadow.
      const g = shadowScratch(ctx.canvas.width, ctx.canvas.height);
      if (g) {
        const transform = ctx.getTransform();
        g.save();
        g.setTransform(transform.a, transform.b, transform.c, transform.d, transform.e, transform.f);
        g.shadowColor = `rgba(0, 0, 0, ${Math.max(0, Math.min(1, frame.shadowOpacity))})`;
        g.shadowBlur = frame.shadowBlur * minSide;
        g.shadowOffsetY = frame.shadowOffsetY * minSide;
        g.fillStyle = "#000000";
        silhouettePath(g);
        g.fill();
        g.shadowColor = "transparent";
        g.shadowBlur = 0;
        g.shadowOffsetY = 0;
        g.globalCompositeOperation = "destination-out";
        silhouettePath(g);
        g.fill();
        g.restore();
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
        ctx.drawImage(g.canvas, 0, 0);
        ctx.restore();
      }
    }
    if (frame.reflection > 0) {
      drawReflection(ctx, drawSource, sourceX, sourceY, sourceW, sourceH, drawX, drawY, drawWidth, drawHeight, frame.reflection);
    }
    ctx.save();
    if (clip.mask === "circle" || clip.mask === "rounded" || pinned || frame.cornerRadius > 0) {
      // Build the clip path with the mask shift applied, then restore the transform before clipping.
      ctx.save();
      if (clip.mask === "circle") {
        if (maskOff) maskShift(ctx, 0, 0);
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(drawWidth, drawHeight) * 0.496, 0, Math.PI * 2);
      } else if (clip.mask === "rounded") {
        if (maskOff) maskShift(ctx, drawX + drawWidth / 2, drawY + drawHeight / 2);
        ctx.beginPath();
        roundRectPath(ctx, drawX, drawY, drawWidth, drawHeight, Math.min(drawWidth, drawHeight) * 0.12);
      } else if (pinned) {
        quadPath();
      } else {
        ctx.beginPath();
        roundRectPath(ctx, drawX, drawY, drawWidth, drawHeight, Math.min(drawWidth, drawHeight) * frame.cornerRadius);
      }
      ctx.restore();
      ctx.clip();
    }
    if (filter) ctx.filter = filter;
    if (pinned) {
      drawTriangleMesh(ctx, drawSource, sourceX, sourceY, sourceW, sourceH, quad);
    } else if (txFx && txFx.warp > 0.001) {
      drawWarpImage(ctx, drawSource, sourceX, sourceY, sourceW, sourceH, drawX, drawY, drawWidth, drawHeight, txFx.warp, time);
    } else if (txFx && txFx.shatter > 0.001) {
      drawShatterImage(ctx, drawSource, sourceX, sourceY, sourceW, sourceH, drawX, drawY, drawWidth, drawHeight, txFx.shatter, time);
    } else if (txFx && txFx.pixelate > 0.001) {
      drawPixelImage(ctx, drawSource, sourceX, sourceY, sourceW, sourceH, drawX, drawY, drawWidth, drawHeight, txFx.pixelate);
    } else {
      ctx.drawImage(drawSource, sourceX, sourceY, sourceW, sourceH, drawX, drawY, drawWidth, drawHeight);
    }
    if (txFx && txFx.rgbSplit > 0.001) {
      const split = txFx.rgbSplit * drawWidth * 0.035;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity)) * 0.45;
      ctx.drawImage(drawSource, sourceX, sourceY, sourceW, sourceH, drawX - split, drawY, drawWidth, drawHeight);
      ctx.drawImage(drawSource, sourceX, sourceY, sourceW, sourceH, drawX + split, drawY, drawWidth, drawHeight);
      ctx.restore();
    }
    ctx.filter = "none";
    if (grade.temperature !== 0) {
      ctx.globalCompositeOperation = "soft-light";
      ctx.fillStyle =
        grade.temperature > 0
          ? `rgba(255, 150, 60, ${Math.min(0.6, Math.abs(grade.temperature) / 180)})`
          : `rgba(80, 150, 255, ${Math.min(0.6, Math.abs(grade.temperature) / 180)})`;
      if (pinned) {
        quadPath();
        ctx.fill();
      } else {
        ctx.fillRect(drawX, drawY, drawWidth, drawHeight);
      }
    }
    if (clip.fx === "glitch" && fxAmount > 0) {
      const slot = Math.floor(time * 9);
      for (let i = 0; i < 4; i += 1) {
        const seed = Math.sin((slot + 1) * (i + 3) * 12.9898) * 43758.5453;
        const rnd = seed - Math.floor(seed);
        if (rnd > 0.78) continue;
        const bandY = drawY + drawHeight * ((Math.sin((slot + i) * 78.233) * 0.5 + 0.5) * 0.86);
        const bandH = drawHeight * (0.015 + rnd * 0.05);
        const shift = drawWidth * (rnd - 0.3) * 0.25 * fxAmount;
        ctx.save();
        ctx.beginPath();
        ctx.rect(drawX - drawWidth, bandY, drawWidth * 3, bandH);
        ctx.clip();
        ctx.drawImage(drawSource, sourceX, sourceY, sourceW, sourceH, drawX + shift, drawY, drawWidth, drawHeight);
        ctx.restore();
      }
    }
    if (txFx && txFx.glitch > 0.001) {
      const slot = Math.floor(time * 11);
      for (let i = 0; i < 5; i += 1) {
        const rnd = previewRandom((slot + 1) * (i + 3) * 12.9898);
        if (rnd > 0.85) continue;
        const bandY = drawY + drawHeight * ((Math.sin((slot + i) * 78.233) * 0.5 + 0.5) * 0.9);
        const bandH = drawHeight * (0.02 + rnd * 0.07);
        const shift = drawWidth * (rnd - 0.3) * 0.35 * txFx.glitch;
        ctx.save();
        ctx.beginPath();
        ctx.rect(drawX - drawWidth, bandY, drawWidth * 3, bandH);
        ctx.clip();
        ctx.drawImage(drawSource, sourceX, sourceY, sourceW, sourceH, drawX + shift, drawY, drawWidth, drawHeight);
        ctx.restore();
      }
    }
    if (frame.borderWidth > 0) {
      // The border line width is given in frame pixels, so undo the clip scale for the stroke.
      const strokeScale = Math.max(0.1, Math.abs(scale));
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = frame.borderColor;
      ctx.lineWidth = Math.max(1, frame.borderWidth * minSide) / strokeScale;
      ctx.beginPath();
      if (pinned) {
        ctx.moveTo(quad[0].x, quad[0].y);
        ctx.lineTo(quad[1].x, quad[1].y);
        ctx.lineTo(quad[2].x, quad[2].y);
        ctx.lineTo(quad[3].x, quad[3].y);
        ctx.closePath();
      } else {
        roundRectPath(ctx, drawX, drawY, drawWidth, drawHeight, Math.min(drawWidth, drawHeight) * frame.cornerRadius);
      }
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    ctx.restore();
    if (grade.vignette > 0) drawVignette(ctx, width, height, (grade.vignette / 100) * layer.opacity);
    if (clip.fx && fxAmount > 0) {
      const amount = Math.max(0, Math.min(1, fxAmount)) * layer.opacity;
      if (clip.fx === "grain") drawGrain(ctx, width, height, amount, time);
      else if (clip.fx === "vhs") drawVhs(ctx, width, height, amount, time);
      else if (clip.fx === "leak") drawLeak(ctx, width, height, amount, time);
      else if (clip.fx === "glitch") drawGlitchBars(ctx, width, height, amount, time);
      else drawClipFx(ctx, clip.fx, width, height, amount, time);
    }
    if (txFx) {
      const alpha = Math.max(0, Math.min(1, layer.opacity));
      // Flash and dip-to-white overlays light the whole frame, even while the clip itself is still transparent.
      if (txFx.flash > 0.001) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * txFx.flash})`;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
      if (txFx.whiteout > 0.001) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, txFx.whiteout * 1.4)})`;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
      const overlay = Math.max(alpha, 0.5);
      if (txFx.light > 0.001) drawLeak(ctx, width, height, txFx.light * overlay, time);
      if (txFx.burn > 0.001) drawBurn(ctx, width, height, txFx.burn * overlay, time);
      if (txFx.glitch > 0.001) drawGlitchBars(ctx, width, height, txFx.glitch * overlay, time);
    }
  }

  private drawTextLayer(layer: VisualLayer, width: number, height: number): void {
    const clip = layer.clip;
    const fullText = clip.text.trim();
    if (!fullText) return;
    const style = {
      ...clip.textStyle,
      size: layer.textSize ?? clip.textStyle.size,
      color: layer.textColor ?? clip.textStyle.color,
    };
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
