/**
 * Picture effects for video and image clips. This file holds the effect
 * catalogue and the canvas drawing code of each effect. The preview engine and
 * the export engine both call drawClipFx, so an effect shows in the editor and
 * lands in the exported video. The four simple effects (grain, VHS, glitch,
 * light leak) still draw in clipwright-preview.ts.
 */

export type ClipFxGroupId = "light" | "color" | "particles" | "pattern" | "distort" | "retro";

export const CLIP_FX_GROUPS: { id: ClipFxGroupId; label: string }[] = [
  { id: "light", label: "Light" },
  { id: "color", label: "Colour" },
  { id: "particles", label: "Particles" },
  { id: "pattern", label: "Patterns" },
  { id: "distort", label: "Distortion" },
  { id: "retro", label: "Retro" },
];

type Ctx = CanvasRenderingContext2D;
type RGB = [number, number, number];
type Render = (ctx: Ctx, w: number, h: number, a: number, t: number) => void;

const TAU = Math.PI * 2;

/** Steady pseudo-random value from a number, so effects look the same in preview and export. */
function rnd(n: number): number {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/** Positive fractional part of a number. */
function frac(v: number): number {
  return v - Math.floor(v);
}

function rgba(c: RGB, alpha: number): string {
  return `rgba(${c[0]},${c[1]},${c[2]},${clamp01(alpha)})`;
}

/* ------------------------------------------------------------------ */
/* Canvas helpers                                                      */
/* ------------------------------------------------------------------ */

const pool: (HTMLCanvasElement | null)[] = [];
/** Scratch canvases for the small library thumbnails, so they never resize the preview's scratch canvases. */
const thumbPool: (HTMLCanvasElement | null)[] = [];

/** True for the small canvases used by the library thumbnails. */
function isThumbSize(w: number, h: number): boolean {
  return w <= 256 && h <= 256;
}

function reset(ctx: Ctx): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.filter = "none";
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}

/** Copies the frame drawn so far into a scratch canvas, so an effect can move, blur or tile the picture. */
function snapshot(ctx: Ctx, w: number, h: number, slot = 1): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const store = isThumbSize(w, h) ? thumbPool : pool;
  let c = store[slot];
  if (!c) {
    c = document.createElement("canvas");
    store[slot] = c;
  }
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const g = c.getContext("2d");
  if (!g) return null;
  reset(g);
  g.clearRect(0, 0, w, h);
  g.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, w, h);
  return c;
}

function paint(ctx: Ctx, w: number, h: number, style: string | CanvasGradient, comp: GlobalCompositeOperation, alpha: number): void {
  if (alpha <= 0.002) return;
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = comp;
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = style;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Linear gradient across the frame at an angle in degrees: 0 = left to right, 90 = top to bottom. */
function grad(ctx: Ctx, w: number, h: number, deg: number, stops: [number, string][]): CanvasGradient {
  const rad = (deg * Math.PI) / 180;
  const cx = w / 2;
  const cy = h / 2;
  const half = (Math.abs(Math.cos(rad)) * w + Math.abs(Math.sin(rad)) * h) / 2;
  const g = ctx.createLinearGradient(cx - Math.cos(rad) * half, cy - Math.sin(rad) * half, cx + Math.cos(rad) * half, cy + Math.sin(rad) * half);
  for (const [at, color] of stops) g.addColorStop(clamp01(at), color);
  return g;
}

/** Draws a soft radial glow with its centre at x, y and a radius in pixels. */
function orb(ctx: Ctx, w: number, h: number, x: number, y: number, r: number, c: RGB, alpha: number, comp: GlobalCompositeOperation = "screen"): void {
  if (r <= 0.5 || alpha <= 0.002) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(c, alpha));
  g.addColorStop(0.5, rgba(c, alpha * 0.45));
  g.addColorStop(1, rgba(c, 0));
  paint(ctx, w, h, g, comp, 1);
}

/** Draws part of a source picture onto the frame. */
function put(
  ctx: Ctx,
  src: CanvasImageSource,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  alpha = 1,
  comp: GlobalCompositeOperation = "source-over",
  filter = ""
): void {
  if (alpha <= 0.002 || sw <= 0 || sh <= 0 || dw <= 0 || dh <= 0) return;
  ctx.save();
  reset(ctx);
  ctx.globalAlpha = clamp01(alpha);
  ctx.globalCompositeOperation = comp;
  if (filter) ctx.filter = filter;
  ctx.drawImage(src, sx, sy, sw, sh, dx, dy, dw, dh);
  ctx.restore();
}

type FrameCopy = {
  x?: number;
  y?: number;
  scale?: number;
  scaleX?: number;
  scaleY?: number;
  rot?: number;
  alpha?: number;
  comp?: GlobalCompositeOperation;
  filter?: string;
  px?: number;
  py?: number;
};

/** Draws a moved, turned or scaled copy of the whole frame over the current picture. */
function putFrame(ctx: Ctx, src: CanvasImageSource, w: number, h: number, o: FrameCopy = {}): void {
  const alpha = o.alpha ?? 1;
  if (alpha <= 0.002) return;
  const px = o.px ?? w / 2;
  const py = o.py ?? h / 2;
  const sx = o.scaleX ?? 1;
  const sy = o.scaleY ?? 1;
  const sc = o.scale ?? 1;
  ctx.save();
  reset(ctx);
  ctx.globalAlpha = clamp01(alpha);
  ctx.globalCompositeOperation = o.comp ?? "source-over";
  if (o.filter) ctx.filter = o.filter;
  ctx.translate(px + (o.x ?? 0), py + (o.y ?? 0));
  ctx.rotate(o.rot ?? 0);
  ctx.scale(sc * sx, sc * sy);
  ctx.drawImage(src, -px, -py, w, h);
  ctx.restore();
}

/** Blurs the whole frame by a number of pixels. */
function blurFrame(ctx: Ctx, w: number, h: number, px: number): void {
  if (px < 0.3) return;
  const src = snapshot(ctx, w, h, 1);
  if (src) put(ctx, src, 0, 0, w, h, -px * 2, -px * 2, w + px * 4, h + px * 4, 1, "source-over", `blur(${px}px)`);
}

/** Turns the frame into big square pixels with the given cell size in pixels. */
function pixelate(ctx: Ctx, w: number, h: number, cell: number): void {
  if (typeof document === "undefined") return;
  const cw = Math.max(1, Math.round(w / Math.max(2, cell)));
  const ch = Math.max(1, Math.round(h / Math.max(2, cell)));
  const store = isThumbSize(w, h) ? thumbPool : pool;
  let c = store[2];
  if (!c) {
    c = document.createElement("canvas");
    store[2] = c;
  }
  if (c.width !== cw || c.height !== ch) {
    c.width = cw;
    c.height = ch;
  }
  const g = c.getContext("2d");
  if (!g) return;
  reset(g);
  g.clearRect(0, 0, cw, ch);
  g.imageSmoothingEnabled = true;
  g.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, cw, ch);
  ctx.save();
  reset(ctx);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(c, 0, 0, cw, ch, 0, 0, w, h);
  ctx.restore();
}

/** Redraws the frame in horizontal strips that shift sideways. fn returns the shift as a fraction of the width. */
function warpRows(ctx: Ctx, w: number, h: number, fn: (v: number, row: number) => number, rows = 36): void {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  const bh = h / rows;
  for (let i = 0; i < rows; i += 1) {
    const y = i * bh;
    const dx = ((fn((i + 0.5) / rows, i) * w) % w + w) % w;
    if (dx < 0.5) {
      put(ctx, src, 0, y, w, bh, 0, y, w, bh);
      continue;
    }
    put(ctx, src, 0, y, w, bh, dx, y, w, bh);
    put(ctx, src, 0, y, w, bh, dx - w, y, w, bh);
  }
}

/** Redraws the frame in vertical strips that shift up or down. fn returns the shift as a fraction of the height. */
function warpCols(ctx: Ctx, w: number, h: number, fn: (u: number, col: number) => number, cols = 32): void {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  const bw = w / cols;
  for (let i = 0; i < cols; i += 1) {
    const x = i * bw;
    const dy = ((fn((i + 0.5) / cols, i) * h) % h + h) % h;
    if (dy < 0.5) {
      put(ctx, src, x, 0, bw, h, x, 0, bw, h);
      continue;
    }
    put(ctx, src, x, 0, bw, h, x, dy, bw, h);
    put(ctx, src, x, 0, bw, h, x, dy - h, bw, h);
  }
}

/** Moves the whole picture sideways or up and down, with wrap-around. */
function roll(ctx: Ctx, w: number, h: number, dxFrac: number, dyFrac: number): void {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  const dx = ((dxFrac % 1) + 1) % 1;
  const dy = ((dyFrac % 1) + 1) % 1;
  const ox = Math.round(dx * w);
  const oy = Math.round(dy * h);
  put(ctx, src, 0, 0, w, h, ox, oy, w, h);
  if (ox > 0) put(ctx, src, 0, 0, w, h, ox - w, oy, w, h);
  if (oy > 0) {
    put(ctx, src, 0, 0, w, h, ox, oy - h, w, h);
    if (ox > 0) put(ctx, src, 0, 0, w, h, ox - w, oy - h, w, h);
  }
}

/* ------------------------------------------------------------------ */
/* Shape helpers                                                       */
/* ------------------------------------------------------------------ */

function roundRectPath(ctx: Ctx, x: number, y: number, w: number, h: number, radius: number): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function heart(ctx: Ctx, x: number, y: number, s: number, rot: number, fill: string | CanvasGradient): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.38);
  ctx.bezierCurveTo(s * 1.15, -s * 0.35, s * 0.55, -s * 1.08, 0, -s * 0.42);
  ctx.bezierCurveTo(-s * 0.55, -s * 1.08, -s * 1.15, -s * 0.35, 0, s * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function star(ctx: Ctx, x: number, y: number, outer: number, inner: number, points: number, rot: number, fill: string, stroke = ""): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 ? inner : outer;
    const ang = (i / (points * 2)) * TAU - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
    else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
  }
  ctx.closePath();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1, outer * 0.16);
    ctx.lineJoin = "round";
    ctx.stroke();
  }
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

/** Four-point twinkle. */
function twinkle(ctx: Ctx, x: number, y: number, r: number, rot: number, fill: string, glow = ""): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = r * 1.6;
  }
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const rr = i % 2 ? r * 0.2 : r;
    const ang = (i / 8) * TAU;
    if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Draws one emoji character centred at x, y. */
function glyph(ctx: Ctx, ch: string, x: number, y: number, size: number, rot: number, alpha = 1, glow = ""): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  ctx.font = `${Math.max(4, size)}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = size * 0.4;
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillText(ch, 0, 0);
  ctx.restore();
}

/** A rotating wedge of light, used by ray and spotlight effects. */
function wedge(ctx: Ctx, cx: number, cy: number, radius: number, angle: number, spread: number, c: RGB, alpha: number): void {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  g.addColorStop(0, rgba(c, alpha));
  g.addColorStop(1, rgba(c, 0));
  ctx.save();
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, radius, angle - spread / 2, angle + spread / 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** A line with a soft glowing stroke across the start and end points. */
function beam(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, c: RGB, alpha: number, width: number): void {
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, rgba(c, 0));
  g.addColorStop(0.5, rgba(c, alpha));
  g.addColorStop(1, rgba(c, 0));
  ctx.save();
  ctx.strokeStyle = g;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

/** Jagged lightning path from x1,y1 to x2,y2. */
function bolt(ctx: Ctx, seed: number, x1: number, y1: number, x2: number, y2: number, wobble: number, steps: number): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i < steps; i += 1) {
    const p = i / steps;
    const off = (rnd(seed + i * 7.3) - 0.5) * wobble * (1 - Math.abs(p - 0.5) * 1.2);
    ctx.lineTo(x1 + (x2 - x1) * p + off, y1 + (y2 - y1) * p + off * 0.35);
  }
  ctx.lineTo(x2, y2);
}

/* ------------------------------------------------------------------ */
/* Effect drawings: Light                                              */
/* ------------------------------------------------------------------ */

const lightFall: Render = (ctx, w, h, a, t) => {
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 5; i += 1) {
    const baseX = w * (0.12 + i * 0.2) + Math.sin(t * 0.35 + i * 1.7) * w * 0.05;
    const topW = w * (0.03 + rnd(i + 2) * 0.03);
    const botW = topW + h * 0.16;
    const reach = h * (0.55 + rnd(i + 9) * 0.4);
    const g = ctx.createLinearGradient(0, 0, 0, reach);
    g.addColorStop(0, `rgba(255,244,214,${0.34 * a})`);
    g.addColorStop(0.6, `rgba(255,236,190,${0.14 * a})`);
    g.addColorStop(1, "rgba(255,236,190,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(baseX - topW, 0);
    ctx.lineTo(baseX + topW, 0);
    ctx.lineTo(baseX + botW, reach);
    ctx.lineTo(baseX - botW, reach);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
};

const nightTarget: Render = (ctx, w, h, a, t) => {
  paint(ctx, w, h, "rgba(2,10,18,1)", "multiply", 0.55 * a);
  const m = Math.min(w, h);
  const cx = w / 2;
  const cy = h / 2;
  const pulse = 0.85 + 0.15 * Math.sin(t * 3.2);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  ctx.strokeStyle = `rgba(70,224,232,${0.75 * a})`;
  ctx.lineWidth = Math.max(1, m * 0.006);
  for (const r of [m * 0.14 * pulse, m * 0.3 * pulse, m * 0.42]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - m * 0.5, cy);
  ctx.lineTo(cx - m * 0.38, cy);
  ctx.moveTo(cx + m * 0.38, cy);
  ctx.lineTo(cx + m * 0.5, cy);
  ctx.moveTo(cx, cy - m * 0.5);
  ctx.lineTo(cx, cy - m * 0.38);
  ctx.moveTo(cx, cy + m * 0.38);
  ctx.lineTo(cx, cy + m * 0.5);
  ctx.stroke();
  const corner = m * 0.09;
  const pad = m * 0.07;
  ctx.strokeStyle = `rgba(70,224,232,${0.6 * a})`;
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = sx > 0 ? pad : w - pad;
    const y = sy > 0 ? pad : h - pad;
    ctx.beginPath();
    ctx.moveTo(x + sx * corner, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * corner);
    ctx.stroke();
  }
  orb(ctx, w, h, cx, cy, m * 0.12 * pulse, [80, 230, 240], 0.3 * a);
  ctx.restore();
};

const dazzlingBurn: Render = (ctx, w, h, a, t) => {
  const flick = 0.72 + 0.28 * Math.sin(t * 7.1) * Math.sin(t * 2.3 + 1);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  orb(ctx, w, h, w * 0.02, h * 0.1, w * 0.75, [255, 170, 60], 0.5 * a * flick);
  orb(ctx, w, h, w * 0.98, h * 0.9, w * 0.7, [255, 90, 60], 0.42 * a * flick);
  orb(ctx, w, h, w * 0.7, h * 0.04, w * 0.5, [255, 220, 150], 0.35 * a * flick);
  ctx.restore();
};

const shutterFlash: Render = (ctx, w, h, a, t) => {
  const cycle = 1.3;
  const p = frac(t / cycle);
  const flash = Math.max(0, 1 - p * 9);
  paint(ctx, w, h, "#ffffff", "source-over", flash * 0.9 * a);
  const sweep = frac(t / cycle + 0.18);
  const y = sweep * (h + 40) - 20;
  ctx.save();
  reset(ctx);
  ctx.fillStyle = `rgba(0,0,0,${0.55 * a})`;
  ctx.fillRect(0, 0, w, Math.max(0, y - 4));
  ctx.fillStyle = `rgba(255,255,255,${0.5 * a})`;
  ctx.fillRect(0, Math.max(0, y - 4), w, 8);
  ctx.restore();
};

const reelBurn: Render = (ctx, w, h, a, t) => {
  const flick = 0.65 + 0.35 * Math.sin(t * 13.7) * Math.cos(t * 5.1);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  orb(ctx, w, h, w * (0.06 + 0.04 * Math.sin(t * 1.3)), h * 0.5, h * 0.85, [255, 120, 30], 0.55 * a * flick);
  orb(ctx, w, h, w * 0.5, h * 0.98, w * 0.6, [255, 60, 30], 0.3 * a * flick);
  orb(ctx, w, h, w * 0.95, h * 0.12, w * 0.4, [255, 210, 120], 0.26 * a * flick);
  ctx.strokeStyle = `rgba(255,240,220,${0.3 * a})`;
  ctx.lineWidth = Math.max(1, w * 0.0015);
  for (let i = 0; i < 4; i += 1) {
    const x = w * (0.1 + rnd(i + Math.floor(t * 3)) * 0.8);
    if (rnd(i + 5 + Math.floor(t * 2)) > 0.45) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + (rnd(i + 2) - 0.5) * w * 0.05, h);
      ctx.stroke();
    }
  }
  ctx.restore();
};

const opticalGlare: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const cx = w * (0.36 + 0.1 * Math.sin(t * 0.6));
  const cy = h * (0.34 + 0.08 * Math.cos(t * 0.5));
  const rot = 0.35 + 0.15 * Math.sin(t * 0.4);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  orb(ctx, w, h, cx, cy, m * 0.32, [255, 240, 210], 0.5 * a);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  const len = m * 0.72;
  const g1 = ctx.createLinearGradient(-len, 0, len, 0);
  g1.addColorStop(0, "rgba(140,200,255,0)");
  g1.addColorStop(0.5, `rgba(210,235,255,${0.6 * a})`);
  g1.addColorStop(1, "rgba(140,200,255,0)");
  ctx.fillStyle = g1;
  ctx.fillRect(-len, -m * 0.008, len * 2, m * 0.016);
  ctx.fillStyle = g1;
  ctx.rotate(Math.PI / 2.6);
  ctx.fillRect(-len * 0.55, -m * 0.006, len * 1.1, m * 0.012);
  ctx.restore();
  for (let i = 0; i < 4; i += 1) {
    const p = 0.35 + i * 0.18;
    orb(ctx, w, h, cx + (w * 0.62 - cx) * p, cy + (h * 0.62 - cy) * p, m * (0.05 + i * 0.02), i % 2 ? [140, 220, 255] : [255, 200, 150], 0.18 * a);
  }
  ctx.restore();
};

const radialGlow: Render = (ctx, w, h, a, t) => {
  const pulse = 0.7 + 0.3 * Math.sin(t * 2.4);
  orb(ctx, w, h, w / 2, h / 2, Math.max(w, h) * (0.5 + 0.08 * pulse), [255, 232, 190], 0.42 * a * pulse);
  orb(ctx, w, h, w / 2, h / 2, Math.min(w, h) * 0.28, [255, 255, 255], 0.35 * a * pulse);
};

const backdropShine: Render = (ctx, w, h, a, t) => {
  const p = frac(t / 2.4);
  const x = -w * 0.5 + p * w * 2.1;
  const bandW = w * 0.16;
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  ctx.transform(1, 0, -0.35, 1, 0, 0);
  const g = ctx.createLinearGradient(x, 0, x + bandW * 2, 0);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.5, `rgba(255,255,255,${0.4 * a})`);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(x, -h * 0.2, bandW * 2, h * 1.4);
  ctx.restore();
};

const fireworkOpen: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const cols: RGB[] = [[255, 130, 96], [120, 204, 255], [255, 224, 130], [255, 126, 224], [140, 255, 176], [255, 255, 255]];
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "lighter";
  for (let k = 0; k < 5; k += 1) {
    const p = frac((t + k * 0.47) / 2.3);
    if (p > 0.82) continue;
    const life = p / 0.82;
    const cx = w * (0.14 + 0.72 * rnd(k + 3));
    const cy = h * (0.14 + 0.52 * rnd(k + 11));
    const c = cols[k % cols.length];
    const dist = (0.04 + 0.42 * (1 - (1 - life) * (1 - life))) * m;
    const fade = (1 - life) * a;
    for (let i = 0; i < 20; i += 1) {
      const ang = (i / 20) * TAU + k;
      const d = dist * (0.65 + 0.5 * rnd(i * 3 + k));
      const px = cx + Math.cos(ang) * d;
      const py = cy + Math.sin(ang) * d + life * life * m * 0.18;
      ctx.fillStyle = rgba(c, fade * 0.95);
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1, m * 0.007 * (1 - life * 0.5)), 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = rgba(c, fade * 0.4);
    ctx.lineWidth = Math.max(1, m * 0.004);
    ctx.beginPath();
    ctx.arc(cx, cy, dist * 0.85, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
};

const fireworkZoom: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const cols: RGB[] = [[255, 210, 130], [255, 140, 200], [140, 220, 255], [255, 255, 255]];
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 26; i += 1) {
    const ang = (i / 26) * TAU + i * 0.37;
    const p = frac(t * 0.55 + rnd(i + 4));
    const r1 = p * m * 0.85;
    const r2 = r1 + m * (0.06 + 0.09 * (1 - p));
    const c = cols[i % cols.length];
    beam(ctx, w / 2 + Math.cos(ang) * r1, h / 2 + Math.sin(ang) * r1, w / 2 + Math.cos(ang) * r2, h / 2 + Math.sin(ang) * r2, c, (1 - p) * 0.85 * a, Math.max(1, m * 0.008));
  }
  orb(ctx, w, h, w / 2, h / 2, m * 0.22, [255, 240, 210], 0.25 * a);
  ctx.restore();
};

const shootingRays: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const cx = w / 2;
  const cy = h / 2;
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 12; i += 1) {
    const ang = (i / 12) * TAU + t * 0.35;
    wedge(ctx, cx, cy, Math.hypot(w, h) * 0.72, ang, 0.09 + 0.03 * Math.sin(t * 2 + i), [255, 236, 190], 0.34 * a);
  }
  orb(ctx, w, h, cx, cy, m * 0.26, [255, 244, 220], 0.4 * a);
  ctx.restore();
};

const projectorZoom: Render = (ctx, w, h, a, t) => {
  paint(ctx, w, h, "rgba(0,0,0,1)", "multiply", 0.5 * a);
  const sweep = Math.sin(t * 0.9) * 0.55;
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  wedge(ctx, w * 0.1, h * 1.02, Math.hypot(w, h) * 0.95, -0.85 + sweep, 0.32, [255, 240, 205], 0.55 * a);
  wedge(ctx, w * 0.1, h * 1.02, Math.hypot(w, h) * 0.8, -0.85 + sweep, 0.14, [255, 255, 240], 0.4 * a);
  orb(ctx, w, h, w * 0.1, h * 1.02, Math.min(w, h) * 0.1, [255, 250, 230], 0.8 * a);
  ctx.restore();
};

const glowRingSwirl: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 4; i += 1) {
    const p = frac(t * 0.4 + i * 0.25);
    const r = m * (0.08 + p * 0.62);
    ctx.strokeStyle = `rgba(${i % 2 ? "120,225,255" : "255,190,120"},${(1 - p) * 0.75 * a})`;
    ctx.lineWidth = Math.max(1.5, m * 0.016 * (1 - p * 0.6));
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r, t * 1.4 + i, t * 1.4 + i + Math.PI * 1.45);
    ctx.stroke();
  }
  orb(ctx, w, h, w / 2, h / 2, m * 0.2, [255, 226, 180], 0.28 * a);
  ctx.restore();
};

const candleGlow: Render = (ctx, w, h, a, t) => {
  const flick = 0.78 + 0.14 * Math.sin(t * 11.3) + 0.08 * Math.sin(t * 23.7);
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  orb(ctx, w, h, w / 2, h * 0.62, m * 0.9, [255, 160, 70], 0.42 * a * flick);
  orb(ctx, w, h, w / 2, h * 0.6, m * 0.3, [255, 225, 170], 0.32 * a * flick);
  ctx.restore();
  heart(ctx, w / 2, h * 0.74, m * 0.03 * (0.9 + 0.1 * flick), 0, `rgba(255,236,170,${0.9 * a})`);
};

const lightSensation: Render = (ctx, w, h, a, t) => {
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  orb(ctx, w, h, w * (0.25 + 0.12 * Math.sin(t * 0.5)), h * 0.3, w * 0.55, [255, 170, 200], 0.34 * a);
  orb(ctx, w, h, w * (0.75 + 0.1 * Math.cos(t * 0.4)), h * 0.62, w * 0.5, [140, 230, 245], 0.32 * a);
  orb(ctx, w, h, w * (0.5 + 0.16 * Math.sin(t * 0.3 + 2)), h * 0.9, w * 0.5, [255, 230, 170], 0.3 * a);
  ctx.restore();
};

const flash3: Render = (ctx, w, h, a, t) => {
  const p = frac(t / 2.6);
  let flash = 0;
  for (const at of [0.02, 0.2, 0.38]) {
    const d = p - at;
    if (d >= 0 && d < 0.1) flash = Math.max(flash, 1 - d * 10);
  }
  paint(ctx, w, h, "#ffffff", "source-over", flash * 0.9 * a);
};

const goldRays: Render = (ctx, w, h, a, t) => {
  const cx = w / 2;
  const cy = h * 1.04;
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 9; i += 1) {
    const ang = -Math.PI / 2 + (i - 4) * 0.2 + Math.sin(t * 0.6 + i) * 0.06;
    wedge(ctx, cx, cy, Math.hypot(w, h) * 1.05, ang, 0.07 + 0.02 * Math.sin(t * 2 + i * 2), [255, 206, 100], 0.34 * a);
  }
  orb(ctx, w, h, cx, cy, Math.max(w, h) * 0.6, [255, 200, 110], 0.34 * a);
  ctx.restore();
};

const centerBurn: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const p = frac(t / 2.2);
  const r = m * (0.12 + 0.26 * p);
  const g = ctx.createRadialGradient(w / 2, h / 2, r * 0.2, w / 2, h / 2, r);
  g.addColorStop(0, `rgba(255,250,220,${(1 - p) * 0.85 * a})`);
  g.addColorStop(0.45, `rgba(255,150,40,${(1 - p) * 0.7 * a})`);
  g.addColorStop(0.8, `rgba(120,20,0,${(1 - p) * 0.35 * a})`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, r, 0, TAU);
  ctx.fill();
  ctx.restore();
};

const iceBreaker: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(140,210,255,1)"], [1, "rgba(190,240,255,1)"]]), "color", 0.5 * a);
  orb(ctx, w, h, w / 2, h / 2, m * 0.7, [170, 230, 255], 0.3 * a);
  const cx = w / 2;
  const cy = h / 2;
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  ctx.strokeStyle = `rgba(235,250,255,${0.7 * a})`;
  ctx.lineCap = "round";
  for (let i = 0; i < 10; i += 1) {
    const ang = (i / 10) * TAU + 0.3;
    const len = m * (0.3 + 0.25 * rnd(i + 3)) * (0.75 + 0.25 * Math.sin(t * 3 + i));
    ctx.lineWidth = Math.max(1, m * 0.005);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
    for (const side of [-0.7, 0.7]) {
      const bx = cx + Math.cos(ang) * len * 0.6;
      const by = cy + Math.sin(ang) * len * 0.6;
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(ang + side) * len * 0.28, by + Math.sin(ang + side) * len * 0.28);
    }
    ctx.stroke();
  }
  orb(ctx, w, h, cx, cy, m * 0.22, [255, 255, 255], 0.45 * a);
  ctx.restore();
};

const ghostBlast: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const p = frac(t / 1.8);
  const r = m * (0.05 + 0.75 * p);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  for (const k of [1, 0.72, 0.45]) {
    ctx.strokeStyle = `rgba(235,240,255,${(1 - p) * 0.6 * a * k})`;
    ctx.lineWidth = Math.max(1, m * 0.02 * k * (1 - p * 0.5));
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r * k, 0, TAU);
    ctx.stroke();
  }
  orb(ctx, w, h, w / 2, h / 2, r * 0.9, [220, 230, 255], (1 - p) * 0.5 * a);
  ctx.restore();
};

const heartbeatEcho: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const beat = frac(t / 0.85);
  const thump = Math.exp(-beat * 9);
  const cx = w / 2;
  const cy = h / 2;
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  orb(ctx, w, h, cx, cy, m * (0.24 + 0.08 * thump), [255, 70, 110], (0.25 + 0.35 * thump) * a);
  for (let i = 0; i < 3; i += 1) {
    const p = frac(beat + i * 0.33);
    ctx.strokeStyle = `rgba(255,110,140,${(1 - p) * 0.7 * a})`;
    ctx.lineWidth = Math.max(1, m * 0.012 * (1 - p * 0.6));
    ctx.beginPath();
    ctx.arc(cx, cy, m * (0.1 + p * 0.42), 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
  heart(ctx, cx, cy, m * (0.07 + 0.025 * thump), 0, `rgba(255,90,130,${0.85 * a})`);
};

const playPendulum: Render = (ctx, w, h, a, t) => {
  const ang = Math.sin(t * 2.1) * 0.85;
  const len = h * 0.92;
  const px = w / 2 + Math.sin(ang) * len;
  const py = Math.cos(ang) * len;
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "multiply";
  const shade = ctx.createLinearGradient(w / 2, 0, px, py);
  shade.addColorStop(0, "rgba(0,0,0,0)");
  shade.addColorStop(1, `rgba(0,0,0,${0.45 * a})`);
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  orb(ctx, w, h, px, py, Math.min(w, h) * 0.3, [255, 230, 180], 0.7 * a);
  beam(ctx, w / 2, 0, px, py, [255, 240, 210], 0.35 * a, Math.max(1, w * 0.004));
  ctx.restore();
};

const windmillPulse: Render = (ctx, w, h, a, t) => {
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  const pulse = 0.7 + 0.3 * Math.sin(t * 4);
  for (let i = 0; i < 4; i += 1) {
    const ang = (i / 4) * TAU + t * 1.4;
    wedge(ctx, w / 2, h / 2, Math.hypot(w, h) * 0.62, ang, 0.6, [255, 225, 150], 0.36 * a * pulse);
  }
  orb(ctx, w, h, w / 2, h / 2, Math.min(w, h) * 0.2, [255, 240, 200], 0.4 * a * pulse);
  ctx.restore();
};

const clockWipe: Render = (ctx, w, h, a, t) => {
  const ang = (t * 1.7) % TAU;
  const rad = Math.hypot(w, h);
  paint(ctx, w, h, "rgba(0,0,0,1)", "multiply", 0.32 * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  wedge(ctx, w / 2, h / 2, rad * 0.62, ang, 0.5, [255, 250, 235], 0.55 * a);
  wedge(ctx, w / 2, h / 2, rad * 0.62, ang - 0.16, 0.12, [255, 255, 255], 0.6 * a);
  ctx.restore();
};

const cometCrossfire: Render = (ctx, w, h, a, t) => {
  const cols: RGB[] = [[255, 230, 180], [130, 215, 255], [255, 140, 190]];
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 6; i += 1) {
    const p = frac(t * 0.5 + i * 0.17);
    const dir = i % 2 ? 1 : -1;
    const x1 = dir > 0 ? -w * 0.2 : w * 1.2;
    const x2 = dir > 0 ? w * 1.2 : -w * 0.2;
    const y1 = h * (0.1 + 0.16 * i);
    const y2 = h * (0.9 - 0.11 * i);
    const head = p;
    const tail = Math.max(0, p - 0.18);
    const mx = (v: number) => x1 + (x2 - x1) * v;
    const my = (v: number) => y1 + (y2 - y1) * v;
    beam(ctx, mx(tail), my(tail), mx(head), my(head), cols[i % cols.length], (1 - Math.abs(p - 0.5) * 1.6) * 0.95 * a, Math.max(2, Math.min(w, h) * 0.016));
    orb(ctx, w, h, mx(head), my(head), Math.min(w, h) * 0.08, cols[i % cols.length], 0.8 * a);
  }
  ctx.restore();
};

const lightningBase = (ctx: Ctx, w: number, h: number, a: number, t: number, strength: number): void => {
  const slot = Math.floor(t * 7);
  const flick = rnd(slot + 3) > 0.35 ? 1 : 0.25;
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let k = 0; k < 2; k += 1) {
    const x1 = w * (0.15 + 0.7 * rnd(slot + k * 5 + 1));
    const x2 = x1 + (rnd(slot + k * 9 + 2) - 0.5) * w * 0.5;
    ctx.shadowColor = "rgba(140,200,255,0.9)";
    ctx.shadowBlur = Math.min(w, h) * 0.04;
    ctx.strokeStyle = `rgba(190,225,255,${0.85 * a * strength * flick})`;
    ctx.lineWidth = Math.max(1.5, Math.min(w, h) * 0.008);
    bolt(ctx, slot * 13 + k * 7, x1, -10, x2, h + 10, w * 0.16, 9);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.9 * a * strength * flick})`;
    ctx.lineWidth = Math.max(1, Math.min(w, h) * 0.003);
    bolt(ctx, slot * 13 + k * 7, x1, -10, x2, h + 10, w * 0.16, 9);
    ctx.stroke();
  }
  ctx.restore();
  paint(ctx, w, h, "rgba(180,215,255,1)", "screen", 0.2 * a * strength * flick);
};

const lightning: Render = (ctx, w, h, a, t) => lightningBase(ctx, w, h, a, t, 0.8);
const lightningSurge: Render = (ctx, w, h, a, t) => {
  paint(ctx, w, h, "rgba(60,120,255,1)", "soft-light", 0.45 * a);
  lightningBase(ctx, w, h, a, t, 1.15);
};

const chasingLights: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const n = 34;
  const pad = m * 0.035;
  const per = 2 * (w - pad * 2) + 2 * (h - pad * 2);
  const head = frac(t * 0.22) * n;
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < n; i += 1) {
    let d = ((i / n) * per + pad) % per;
    let x = 0;
    let y = 0;
    const top = w - pad * 2;
    const side = h - pad * 2;
    if (d < top) {
      x = pad + d;
      y = pad;
    } else if (d < top + side) {
      x = w - pad;
      y = pad + (d - top);
    } else if (d < top * 2 + side) {
      x = w - pad - (d - top - side);
      y = h - pad;
    } else {
      x = pad;
      y = h - pad - (d - top * 2 - side);
    }
    const dist = Math.min(Math.abs(i - head), n - Math.abs(i - head));
    const lit = Math.max(0, 1 - dist / 4);
    const alpha = 0.1 + 0.9 * lit;
    orb(ctx, w, h, x, y, m * (0.02 + 0.02 * lit), [255, 226, 150], alpha * a);
    ctx.fillStyle = `rgba(255,250,225,${alpha * a})`;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, m * 0.008), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
};

const razorFlash: Render = (ctx, w, h, a, t) => {
  const slot = Math.floor(t * 6);
  const p = frac(t * 6);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 3; i += 1) {
    const x = w * (0.1 + 0.8 * rnd(slot + i * 3 + 1));
    const wdt = Math.max(2, w * (0.004 + 0.004 * rnd(slot + i)));
    const alpha = Math.sin(p * Math.PI) * 0.85 * a;
    const g = ctx.createLinearGradient(x - w * 0.3, 0, x + w * 0.3, h);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.strokeStyle = g;
    ctx.lineWidth = wdt * 2;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.35, -10);
    ctx.lineTo(x + w * 0.35, h + 10);
    ctx.stroke();
  }
  ctx.restore();
};

const discoFlash: Render = (ctx, w, h, a, t) => {
  const cols: RGB[] = [[255, 90, 190], [90, 220, 255], [255, 220, 100], [160, 120, 255]];
  const slot = Math.floor(t * 6);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 4; i += 1) {
    const c = cols[(slot + i) % cols.length];
    const ang = (i / 4) * Math.PI + Math.sin(t * 1.7 + i * 2) * 0.5;
    wedge(ctx, w / 2, -h * 0.1, Math.hypot(w, h), ang + Math.PI / 2, 0.42, c, 0.3 * a);
  }
  const strobe = frac(t * 4) < 0.14 ? 0.4 : 0;
  orb(ctx, w, h, w / 2, h / 2, Math.max(w, h) * 0.7, [255, 255, 255], strobe * a);
  ctx.restore();
};

const discoRays: Render = (ctx, w, h, a, t) => {
  const cols: RGB[] = [[255, 80, 170], [255, 200, 90], [110, 235, 160], [90, 210, 255], [160, 120, 255], [255, 120, 90], [255, 255, 255]];
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 14; i += 1) {
    const ang = (i / 14) * TAU + t * 0.6;
    wedge(ctx, w / 2, h / 2, Math.hypot(w, h) * 0.65, ang, 0.2, cols[i % cols.length], 0.26 * a);
  }
  ctx.restore();
};

const neonBPulse: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const pulse = 0.55 + 0.45 * Math.sin(t * 3.4);
  paint(ctx, w, h, "rgba(0,190,210,1)", "soft-light", (0.3 + 0.25 * pulse) * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  ctx.strokeStyle = `rgba(70,235,245,${0.5 * pulse * a + 0.2 * a})`;
  ctx.lineWidth = Math.max(1.5, m * 0.01);
  ctx.shadowColor = "rgba(70,235,245,0.9)";
  ctx.shadowBlur = m * 0.05;
  const inset = m * 0.04;
  ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  ctx.restore();
};

const filmLeak: Render = (ctx, w, h, a, t) => {
  const flick = 0.8 + 0.2 * Math.sin(t * 4.3);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  orb(ctx, w, h, w * 0.02, h * (0.35 + 0.1 * Math.sin(t * 0.5)), w * 0.7, [255, 150, 40], 0.55 * a * flick);
  orb(ctx, w, h, w * 0.03, h * 0.9, w * 0.55, [255, 60, 60], 0.4 * a);
  orb(ctx, w, h, w * 0.98, h * 0.1, w * 0.4, [255, 200, 120], 0.22 * a);
  ctx.restore();
  paint(ctx, w, h, "#000000", "source-over", 0.04 * a);
};

const floating: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const cols: RGB[] = [[255, 210, 140], [170, 225, 255], [255, 170, 210], [190, 255, 210]];
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 14; i += 1) {
    const p = frac(t * (0.05 + rnd(i + 2) * 0.05) + rnd(i + 9));
    const x = w * (0.06 + 0.88 * rnd(i + 21)) + Math.sin(t * 0.7 + i) * w * 0.03;
    const y = h * (1.1 - p * 1.2);
    const r = m * (0.03 + 0.06 * rnd(i + 33));
    orb(ctx, w, h, x, y, r, cols[i % cols.length], 0.4 * a);
  }
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* Effect drawings: Colour                                             */
/* ------------------------------------------------------------------ */

const coldShadows: Render = (ctx, w, h, a) => {
  paint(ctx, w, h, grad(ctx, w, h, 160, [[0, "rgba(60,110,210,0.25)"], [0.55, "rgba(40,80,190,0.12)"], [1, "rgba(25,50,140,0.7)"]]), "soft-light", a);
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(30,60,160,0.0)"], [1, "rgba(20,40,130,0.45)"]]), "multiply", a);
  paint(ctx, w, h, grad(ctx, w, h, 20, [[0, "rgba(90,150,240,0.35)"], [0.4, "rgba(90,150,240,0)"]]), "screen", a);
};

const deepFade: Render = (ctx, w, h, a, t) => {
  const shift = 0.1 * Math.sin(t * 0.7);
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(10,24,60,0)"], [0.55 + shift, "rgba(10,24,60,0.35)"], [1, "rgba(6,14,40,0.9)"]]), "multiply", a);
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(20,40,90,0)"], [1, "rgba(20,40,90,0.4)"]]), "screen", a);
};

const blueVelvet: Render = (ctx, w, h, a, t) => {
  paint(ctx, w, h, "rgba(28,56,170,1)", "color", 0.8 * a);
  paint(ctx, w, h, "rgba(20,40,130,1)", "multiply", 0.25 * a);
  orb(ctx, w, h, w * (0.5 + 0.08 * Math.sin(t * 0.6)), h * 0.45, Math.max(w, h) * 0.55, [90, 130, 255], 0.28 * a);
};

const indigoYellow: Render = (ctx, w, h, a, t) => {
  const split = 0.5 + 0.04 * Math.sin(t * 1.1);
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(50,40,200,0.85)"], [split, "rgba(50,40,200,0.55)"], [split, "rgba(255,215,70,0)"], [1, "rgba(255,215,70,0)"]]), "color", a);
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(255,215,70,0)"], [split, "rgba(255,215,70,0)"], [1, "rgba(255,215,70,0.9)"]]), "color", a);
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(60,50,230,0.45)"], [1, "rgba(255,210,60,0.4)"]]), "soft-light", 0.7 * a);
};

const dualToneError: Render = (ctx, w, h, a, t) => {
  paint(ctx, w, h, grad(ctx, w, h, 150, [[0, "rgba(255,140,70,0.8)"], [0.5, "rgba(255,180,90,0.35)"], [1, "rgba(40,190,210,0.85)"]]), "color", a);
  const src = snapshot(ctx, w, h, 1);
  if (src) {
    const off = (0.008 + 0.006 * Math.sin(t * 4)) * w;
    put(ctx, src, 0, 0, w, h, off, 0, w, h, 0.35 * a, "screen");
    put(ctx, src, 0, 0, w, h, -off, 0, w, h, 0.35 * a, "screen");
  }
  const slot = Math.floor(t * 7);
  ctx.save();
  reset(ctx);
  ctx.fillStyle = `rgba(255,255,255,${0.25 * a})`;
  for (let i = 0; i < 3; i += 1) {
    if (rnd(slot + i * 3) > 0.6) ctx.fillRect(0, h * rnd(slot + i * 7), w, Math.max(1, h * 0.008));
  }
  ctx.restore();
};

const duotoneSwap: Render = (ctx, w, h, a, t) => {
  const mix = 0.5 + 0.5 * Math.sin(t * 3.4);
  const r = Math.round(40 + 215 * mix);
  const g = Math.round(70 + 100 * mix);
  const b = Math.round(210 - 130 * mix);
  paint(ctx, w, h, `rgba(${r},${g},${b},1)`, "color", 0.85 * a);
  paint(ctx, w, h, grad(ctx, w, h, 135, [[0, `rgba(${255 - r},${255 - g},${255 - b},0.5)`], [1, `rgba(${r},${g},${b},0.5)`]]), "soft-light", a);
};

const neonSweep: Render = (ctx, w, h, a, t) => {
  paint(ctx, w, h, "rgba(0,180,200,1)", "soft-light", 0.25 * a);
  const p = frac(t / 1.6);
  const pos = -0.25 + p * 1.5;
  paint(ctx, w, h, grad(ctx, w, h, 25, [[0, "rgba(255,60,210,0)"], [clamp01(pos - 0.1), "rgba(255,60,210,0)"], [clamp01(pos), `rgba(255,80,220,${0.75 * a})`], [clamp01(pos + 0.07), `rgba(80,230,255,${0.7 * a})`], [clamp01(pos + 0.2), "rgba(80,230,255,0)"], [1, "rgba(80,230,255,0)"]]), "screen", 1);
};

const neonKWave: Render = (ctx, w, h, a, t) => {
  paint(ctx, w, h, "rgba(20,20,50,1)", "multiply", 0.35 * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  const bands = 9;
  for (let i = 0; i < bands; i += 1) {
    const y = h * ((i + 0.5) / bands) + Math.sin(t * 2 + i * 0.9) * h * 0.04;
    const g = ctx.createLinearGradient(0, y - h * 0.05, 0, y + h * 0.05);
    const cyan = i % 2 === 0;
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.5, cyan ? `rgba(60,230,255,${0.5 * a})` : `rgba(255,70,200,${0.5 * a})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, y - h * 0.05, w, h * 0.1);
  }
  ctx.restore();
};

const neonWipe: Render = (ctx, w, h, a, t) => {
  const p = frac(t / 1.7);
  const x = -0.15 + p * 1.3;
  paint(ctx, w, h, grad(ctx, w, h, 0, [[0, "rgba(255,60,200,0)"], [clamp01(x - 0.14), "rgba(255,60,200,0)"], [clamp01(x - 0.02), `rgba(255,70,215,${0.6 * a})`], [clamp01(x), `rgba(255,255,255,${0.85 * a})`], [clamp01(x + 0.015), `rgba(80,235,255,${0.7 * a})`], [clamp01(x + 0.16), "rgba(80,235,255,0)"], [1, "rgba(80,235,255,0)"]]), "screen", 1);
};

const neonWarp: Render = (ctx, w, h, a, t) => {
  paint(ctx, w, h, "rgba(30,10,50,1)", "multiply", 0.35 * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 6; i += 1) {
    ctx.strokeStyle = i % 2 ? `rgba(255,70,210,${0.5 * a})` : `rgba(70,230,255,${0.5 * a})`;
    ctx.lineWidth = Math.max(2, h * 0.012);
    ctx.beginPath();
    for (let x = 0; x <= w; x += w / 48) {
      const y = h * ((i + 0.5) / 6) + Math.sin((x / w) * 9 + t * 3 + i * 1.3) * h * 0.05;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
};

const strayNeon: Render = (ctx, w, h, a, t) => {
  const slot = Math.floor(t * 5);
  const cols: RGB[] = [[255, 70, 210], [70, 230, 255], [180, 255, 120]];
  paint(ctx, w, h, "rgba(8,8,24,1)", "multiply", 0.45 * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  ctx.lineCap = "round";
  for (let i = 0; i < 4; i += 1) {
    if (rnd(slot + i * 5 + 1) < 0.3) continue;
    const c = cols[(slot + i) % cols.length];
    const horizontal = rnd(slot + i * 3) > 0.5;
    const pos = (0.1 + 0.8 * rnd(slot + i * 11)) * (horizontal ? h : w);
    const len = (0.25 + 0.6 * rnd(slot + i * 17)) * (horizontal ? w : h);
    const start = rnd(slot + i * 19) * (horizontal ? w - len : h - len);
    ctx.strokeStyle = rgba(c, 0.85 * a);
    ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.012);
    ctx.shadowColor = rgba(c, 0.9);
    ctx.shadowBlur = Math.min(w, h) * 0.04;
    ctx.beginPath();
    if (horizontal) {
      ctx.moveTo(start, pos);
      ctx.lineTo(start + len, pos);
    } else {
      ctx.moveTo(pos, start);
      ctx.lineTo(pos, start + len);
    }
    ctx.stroke();
  }
  ctx.restore();
};

const pinkBand: Render = (ctx, w, h, a, t) => {
  const y = frac(t * 0.33) * 1.2 - 0.1;
  paint(ctx, w, h, grad(ctx, w, h, 90, [[0, "rgba(255,90,190,0)"], [clamp01(y - 0.16), "rgba(255,90,190,0)"], [clamp01(y), `rgba(255,110,200,${0.55 * a})`], [clamp01(y + 0.05), `rgba(255,180,230,${0.35 * a})`], [clamp01(y + 0.22), "rgba(255,90,190,0)"], [1, "rgba(255,90,190,0)"]]), "screen", 1);
  paint(ctx, w, h, "rgba(255,120,200,1)", "soft-light", 0.22 * a);
};

const pinkBlur: Render = (ctx, w, h, a, t) => {
  blurFrame(ctx, w, h, Math.min(w, h) * 0.018 * (0.7 + 0.3 * Math.sin(t * 1.6)));
  paint(ctx, w, h, "rgba(255,130,190,1)", "color", 0.5 * a);
  paint(ctx, w, h, "rgba(255,200,225,1)", "screen", 0.16 * a);
  orb(ctx, w, h, w / 2, h / 2, Math.max(w, h) * 0.5, [255, 190, 220], 0.25 * a);
};

const cmykPump: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  const rot = Math.floor(t * 60) % 360;
  paint(ctx, w, h, `hsl(${rot}, 90%, 55%)`, "hue", 0.75 * a);
  if (src) {
    const off = Math.min(w, h) * 0.012;
    put(ctx, src, 0, 0, w, h, off, 0, w, h, 0.22 * a, "screen");
    put(ctx, src, 0, 0, w, h, 0, off, w, h, 0.22 * a, "screen");
    put(ctx, src, 0, 0, w, h, -off, -off, w, h, 0.22 * a, "screen");
  }
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.1);
  paint(ctx, w, h, "rgba(255,255,255,1)", "overlay", 0.12 * pulse * a);
};

const shimmer: Render = (ctx, w, h, a, t) => {
  const p = frac(t / 1.4);
  const x = -0.3 + p * 1.6;
  paint(ctx, w, h, grad(ctx, w, h, 65, [[0, "rgba(255,255,255,0)"], [clamp01(x - 0.18), "rgba(255,255,255,0)"], [clamp01(x), `rgba(255,245,220,${0.42 * a})`], [clamp01(x + 0.06), `rgba(200,235,255,${0.3 * a})`], [clamp01(x + 0.2), "rgba(255,255,255,0)"], [1, "rgba(255,255,255,0)"]]), "overlay", 1);
  paint(ctx, w, h, "rgba(255,200,150,1)", "soft-light", 0.2 * a);
};

const goldenReflection: Render = (ctx, w, h, a, t) => {
  const pulse = 0.6 + 0.4 * Math.sin(t * 1.8);
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(255,190,80,0)"], [0.6, "rgba(255,180,70,0.25)"], [1, `rgba(255,200,90,${0.55 * pulse})`]]), "screen", a);
  paint(ctx, w, h, "rgba(255,190,80,1)", "soft-light", 0.3 * a);
  const p = frac(t / 2.1);
  paint(ctx, w, h, grad(ctx, w, h, 35, [[0, "rgba(255,235,180,0)"], [clamp01(p - 0.12), "rgba(255,235,180,0)"], [clamp01(p), `rgba(255,240,190,${0.35 * a})`], [clamp01(p + 0.12), "rgba(255,235,180,0)"], [1, "rgba(255,235,180,0)"]]), "screen", 1);
};

const peachSparkle: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  paint(ctx, w, h, grad(ctx, w, h, 160, [[0, "rgba(255,190,150,0.85)"], [0.6, "rgba(255,170,140,0.5)"], [1, "rgba(255,140,120,0.7)"]]), "soft-light", a);
  paint(ctx, w, h, "rgba(255,170,130,1)", "color", 0.25 * a);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 16; i += 1) {
    const p = frac(t * 0.6 + rnd(i + 5));
    const x = w * rnd(i + 11);
    const y = h * rnd(i + 17) - p * h * 0.08;
    const tw = Math.max(0, Math.sin(p * Math.PI));
    twinkle(ctx, x, y, m * 0.018 * (0.5 + tw), t * 1.5 + i, `rgba(255,245,225,${0.9 * tw * a})`, "rgba(255,220,190,0.9)");
  }
  ctx.restore();
};

const emeraldSpike: Render = (ctx, w, h, a, t) => {
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.3);
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(20,180,120,0.25)"], [1, `rgba(10,150,100,${0.5 + 0.3 * pulse})`]]), "soft-light", a);
  paint(ctx, w, h, "rgba(20,170,110,1)", "color", 0.3 * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = `rgba(70,255,170,${0.45 * a * (0.5 + 0.5 * pulse)})`;
  const m = Math.min(w, h);
  for (let i = 0; i < 8; i += 1) {
    const x = w * ((i + 0.5) / 8);
    const len = m * (0.12 + 0.1 * Math.sin(t * 4 + i * 1.7));
    ctx.beginPath();
    ctx.moveTo(x - m * 0.03, 0);
    ctx.lineTo(x + m * 0.03, 0);
    ctx.lineTo(x, len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
};

const cyberpunkCyan: Render = (ctx, w, h, a, t) => {
  const flick = rnd(Math.floor(t * 10) + 2) > 0.12 ? 1 : 0.6;
  paint(ctx, w, h, grad(ctx, w, h, 90, [[0, "rgba(0,225,235,0.75)"], [0.5, "rgba(0,120,150,0.25)"], [1, "rgba(255,40,170,0.7)"]]), "color", 0.8 * a);
  paint(ctx, w, h, grad(ctx, w, h, 0, [[0, `rgba(255,40,170,${0.5 * flick})`], [0.25, "rgba(255,40,170,0)"], [0.75, "rgba(0,230,240,0)"], [1, `rgba(0,230,240,${0.5 * flick})`]]), "screen", a);
  ctx.save();
  reset(ctx);
  ctx.fillStyle = `rgba(0,0,0,${0.16 * a})`;
  for (let y = 0; y < h; y += Math.max(3, h / 140)) ctx.fillRect(0, y, w, 1);
  ctx.restore();
};

const electricMagenta: Render = (ctx, w, h, a, t) => {
  const pulse = 0.55 + 0.45 * Math.sin(t * 5.2) * Math.sin(t * 1.3 + 1);
  paint(ctx, w, h, grad(ctx, w, h, 135, [[0, "rgba(255,40,190,0.85)"], [0.5, "rgba(170,40,255,0.4)"], [1, "rgba(255,80,120,0.75)"]]), "color", a);
  paint(ctx, w, h, "rgba(255,50,200,1)", "screen", 0.22 * pulse * a);
  orb(ctx, w, h, w * (0.3 + 0.4 * rnd(Math.floor(t * 3) + 1)), h * (0.3 + 0.4 * rnd(Math.floor(t * 3) + 6)), Math.min(w, h) * 0.5, [255, 90, 220], 0.35 * pulse * a);
};

const electric: Render = (ctx, w, h, a, t) => {
  paint(ctx, w, h, "rgba(20,60,200,1)", "soft-light", 0.45 * a);
  lightningBase(ctx, w, h, a, t, 0.6);
  orb(ctx, w, h, w / 2, h / 2, Math.min(w, h) * 0.6, [80, 140, 255], 0.22 * a);
};

const invertedSense: Render = (ctx, w, h, a, t) => {
  const pulse = 0.6 + 0.4 * Math.sin(t * 2.2);
  paint(ctx, w, h, "#ffffff", "difference", clamp01((0.35 + 0.65 * pulse) * a));
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(80,80,255,0.4)"], [1, "rgba(255,60,200,0.4)"]]), "color", 0.4 * a);
};

const quantumFigure: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  const step = Math.floor(t * 5) % 3;
  paint(ctx, w, h, "rgba(16,10,40,1)", "multiply", 0.5 * a);
  if (src) {
    for (let k = 1; k <= 3; k += 1) {
      putFrame(ctx, src, w, h, { scale: 1 + k * 0.02 * a, x: (k - step) * w * 0.012 * a, alpha: 0.3 * a, comp: "screen" });
    }
  }
  paint(ctx, w, h, "rgba(90,80,255,1)", "color", 0.35 * a);
  if (src) pixelate(ctx, w, h, Math.min(w, h) / (120 - 26 * a));
};

const bloodCells: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  paint(ctx, w, h, "rgba(150,20,30,1)", "soft-light", 0.45 * a);
  paint(ctx, w, h, "rgba(120,10,20,1)", "multiply", 0.3 * a);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 12; i += 1) {
    const speed = 0.05 + rnd(i + 4) * 0.06;
    const p = frac(t * speed + rnd(i + 9));
    const x = w * rnd(i + 15) + Math.sin(t * 0.8 + i) * w * 0.04;
    const y = h * (1.15 - p * 1.3);
    const r = m * (0.035 + 0.045 * rnd(i + 22));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 0.5 * (rnd(i + 3) - 0.5) + i);
    ctx.fillStyle = `rgba(200,35,45,${0.6 * a})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.78, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = `rgba(90,10,18,${0.55 * a})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.52, r * 0.4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = `rgba(255,150,150,${0.3 * a})`;
    ctx.beginPath();
    ctx.ellipse(-r * 0.35, -r * 0.3, r * 0.2, r * 0.12, -0.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
};

const fluidGrain: Render = (ctx, w, h, a, t) => {
  paint(ctx, w, h, grad(ctx, w, h, 120 + Math.sin(t * 0.6) * 40, [[0, "rgba(60,160,220,0.4)"], [0.5, "rgba(160,90,230,0.35)"], [1, "rgba(255,150,110,0.45)"]]), "soft-light", a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "overlay";
  for (let i = 0; i < 90; i += 1) {
    const baseX = rnd(i + 2) * w;
    const baseY = rnd(i + 31) * h;
    const x = baseX + Math.sin(t * 0.9 + i + baseY / h * 4) * w * 0.03;
    const y = baseY + Math.cos(t * 0.7 + i * 1.3 + baseX / w * 5) * h * 0.03;
    ctx.fillStyle = i % 2 ? `rgba(255,255,255,${0.35 * a})` : `rgba(0,0,0,${0.3 * a})`;
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.02, h * 0.006, t * 0.2 + i, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
};

const retroTwinkles: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(255,170,110,0.3)"], [1, "rgba(120,70,200,0.4)"]]), "soft-light", a);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 18; i += 1) {
    const p = frac(t * 0.45 + rnd(i + 7));
    const x = w * rnd(i + 13);
    const y = h * rnd(i + 29) - p * h * 0.06;
    const tw = Math.pow(Math.sin(p * Math.PI), 2);
    twinkle(ctx, x, y, m * 0.022 * (0.4 + 0.8 * tw), i * 0.4 + t * 0.5, `rgba(255,238,200,${0.9 * tw * a})`, "rgba(255,210,150,0.9)");
  }
  ctx.restore();
};

const rainbowAurora: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  paint(ctx, w, h, "rgba(4,8,30,1)", "multiply", 0.5 * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  const cols: RGB[] = [[255, 80, 140], [255, 170, 60], [90, 240, 140], [70, 200, 255], [150, 110, 255]];
  for (let c = 0; c < 5; c += 1) {
    const base = h * (0.4 - c * 0.05);
    for (let x = 0; x <= w; x += w / 26) {
      const y = base + Math.sin((x / w) * 6.5 + t * 0.8 + c * 0.5) * h * 0.1 + Math.cos((x / w) * 3 - t * 0.5 + c) * h * 0.05;
      orb(ctx, w, h, x, y, m * 0.2, cols[c], 0.2 * a);
    }
  }
  ctx.restore();
};

const holoSpin: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  const angle = (t * 50) % 180;
  paint(ctx, w, h, grad(ctx, w, h, angle, [[0, "rgba(255,90,180,0.8)"], [0.2, "rgba(255,220,90,0.6)"], [0.4, "rgba(90,240,170,0.6)"], [0.6, "rgba(80,200,255,0.7)"], [0.8, "rgba(170,110,255,0.7)"], [1, "rgba(255,90,180,0.8)"]]), "color", 0.75 * a);
  paint(ctx, w, h, grad(ctx, w, h, angle + 80, [[0, "rgba(255,255,255,0.0)"], [0.5, `rgba(255,255,255,${0.35 * a})`], [1, "rgba(255,255,255,0.0)"]]), "overlay", 1);
  if (src) {
    const off = Math.sin(t * 2.4) * w * 0.01;
    put(ctx, src, 0, 0, w, h, off, 0, w, h, 0.3 * a, "screen");
  }
};

const prismWave: Render = (ctx, w, h, a, t) => {
  const p = frac(t / 1.9);
  const pos = -0.3 + p * 1.6;
  const stops: [number, string][] = [];
  const cols = ["rgba(255,70,120,0)", "rgba(255,80,100,0.7)", "rgba(255,200,70,0.7)", "rgba(90,240,140,0.7)", "rgba(70,200,255,0.7)", "rgba(160,110,255,0.7)", "rgba(160,110,255,0)"];
  for (let i = 0; i < 7; i += 1) stops.push([clamp01(pos + i * 0.035), cols[i]]);
  paint(ctx, w, h, grad(ctx, w, h, 60, stops), "screen", a);
  paint(ctx, w, h, grad(ctx, w, h, 60, stops), "overlay", 0.5 * a);
};

const glassTexture: Render = (ctx, w, h, a, t) => {
  paint(ctx, w, h, "rgba(200,230,255,1)", "soft-light", 0.35 * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 7; i += 1) {
    const x = w * rnd(i + 3) + Math.sin(t * 0.4 + i) * w * 0.03;
    ctx.strokeStyle = `rgba(235,245,255,${0.22 * a})`;
    ctx.lineWidth = Math.max(1, w * (0.004 + 0.01 * rnd(i + 9)));
    ctx.beginPath();
    ctx.moveTo(x - w * 0.2, 0);
    ctx.lineTo(x + w * 0.35, h);
    ctx.stroke();
  }
  ctx.restore();
  blurFrame(ctx, w, h, Math.min(w, h) * 0.0015);
};

/* ------------------------------------------------------------------ */
/* Effect drawings: Particles                                          */
/* ------------------------------------------------------------------ */

function rain(ctx: Ctx, w: number, h: number, t: number, count: number, slant: number, alpha: number): void {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  ctx.lineCap = "round";
  for (let i = 0; i < count; i += 1) {
    const speed = 1.1 + rnd(i + 3) * 1.3;
    const p = frac(t * speed * 0.7 + rnd(i + 11));
    const x = w * rnd(i + 23) + p * slant * w;
    const y = p * (h + 80) - 40;
    const len = m * (0.04 + 0.05 * rnd(i + 5));
    ctx.strokeStyle = `rgba(200,225,255,${(0.25 + 0.4 * rnd(i + 7)) * alpha})`;
    ctx.lineWidth = Math.max(1, m * 0.003);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + slant * w * 0.08, y + len);
    ctx.stroke();
  }
  ctx.restore();
}

/** A stream of one emoji across the frame, with optional wing flap or sway. */
function flyers(ctx: Ctx, w: number, h: number, a: number, t: number, ch: string, count: number, seed: number, size: number, dir = 1, flap = false, glow = "", speed = 0.14): void {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < count; i += 1) {
    const p = frac(t * speed * (0.7 + 0.6 * rnd(i + seed)) + rnd(i + seed + 5));
    const x = (dir > 0 ? -0.15 + p * 1.3 : 1.15 - p * 1.3) * w;
    const y = h * (0.12 + 0.76 * rnd(i + seed + 9)) + Math.sin(t * 2 + i) * h * 0.04;
    const rot = Math.sin(t * 2.2 + i * 2) * 0.25 * dir;
    const wing = flap ? 0.72 + 0.28 * Math.cos(t * 9 + i) : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(dir * wing, 1);
    glyph(ctx, ch, 0, 0, m * size * (0.7 + 0.5 * rnd(i + seed + 13)), 0, a, glow);
    ctx.restore();
  }
  ctx.restore();
}

const wipeSnowIn: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const p = frac(t / 2.8);
  const pile = h * 0.05 * Math.min(1, p * 1.6);
  ctx.save();
  reset(ctx);
  ctx.fillStyle = `rgba(255,255,255,${0.8 * a})`;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h - pile);
  for (let x = 0; x <= w; x += w / 12) ctx.lineTo(x, h - pile + Math.sin(x * 0.02 + t) * pile * 0.25);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 70; i += 1) {
    const sy = frac(t * (0.12 + rnd(i + 2) * 0.16) + rnd(i + 9));
    const x = w * rnd(i + 17) + Math.sin(t * 1.2 + i) * w * 0.02;
    const y = sy * Math.max(0, h - pile);
    ctx.fillStyle = `rgba(255,255,255,${(0.5 + 0.4 * rnd(i + 5)) * a})`;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, m * (0.004 + 0.007 * rnd(i + 31))), 0, TAU);
    ctx.fill();
  }
  const wx = -0.1 + p * 1.25;
  const g = ctx.createLinearGradient(w * (wx - 0.12), 0, w * (wx + 0.12), 0);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.5, `rgba(240,250,255,${0.5 * a})`);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(w * (wx - 0.12), 0, w * 0.24, h);
  ctx.restore();
};

const tricklingRain: Render = (ctx, w, h, a, t) => {
  rain(ctx, w, h, t, 90, 0.22, 0.85 * a);
  orb(ctx, w, h, w / 2, h * 0.08, Math.max(w, h) * 0.6, [120, 160, 220], 0.14 * a);
};

const nightRainfall: Render = (ctx, w, h, a, t) => {
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(8,16,60,0.75)"], [1, "rgba(4,8,40,0.9)"]]), "multiply", 0.75 * a);
  rain(ctx, w, h, t, 110, 0.12, 0.9 * a);
};

const flyingPetals: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const cols = ["255,150,190", "255,190,210", "255,110,150", "255,225,235"];
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 26; i += 1) {
    const p = frac(t * (0.08 + rnd(i + 2) * 0.1) + rnd(i + 7));
    const x = w * rnd(i + 13) + Math.sin(t * 1.1 + i * 1.7) * w * 0.09;
    const y = h * (-0.1 + p * 1.2);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * (1 + rnd(i + 3)) + i);
    ctx.fillStyle = `rgba(${cols[i % 4]},${0.75 * a})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, m * 0.028 * (0.6 + rnd(i + 5)), m * 0.014, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
};

const flakyButterfly: Render = (ctx, w, h, a, t) => {
  paint(ctx, w, h, "rgba(255,200,140,1)", "soft-light", 0.25 * a);
  flyers(ctx, w, h, a, t, "\u{1F98B}", 7, 4, 0.09, 1, true, "rgba(255,200,240,0.9)", 0.16);
};

const butterflySoul: Render = (ctx, w, h, a, t) => {
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(0,150,255,0.4)"], [1, "rgba(0,80,220,0.6)"]]), "soft-light", a);
  orb(ctx, w, h, w / 2, h * 0.5, Math.max(w, h) * 0.6, [60, 190, 255], 0.22 * a);
  flyers(ctx, w, h, a, t, "\u{1F98B}", 6, 11, 0.1, 1, true, "rgba(90,230,255,0.95)", 0.12);
};

const heartbreak: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 14; i += 1) {
    const p = frac(t * 0.16 + rnd(i + 3));
    const x = w * rnd(i + 9) + Math.sin(t * 1.3 + i) * w * 0.03;
    const y = h * (1.1 - p * 1.2);
    const s = m * (0.022 + 0.022 * rnd(i + 5));
    if (p < 0.5) {
      heart(ctx, x, y, s * (0.6 + p * 0.8), 0, `rgba(255,90,130,${0.85 * a})`);
    } else {
      const q = (p - 0.5) / 0.5;
      const gap = q * w * 0.05;
      const fade = 0.85 * (1 - q) * a;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - s * 3, y - s * 3, s * 3, s * 6);
      ctx.clip();
      heart(ctx, x - gap, y, s, -q * 0.4, `rgba(255,90,130,${fade})`);
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y - s * 3, s * 3, s * 6);
      ctx.clip();
      heart(ctx, x + gap, y, s, q * 0.4, `rgba(255,90,130,${fade})`);
      ctx.restore();
    }
  }
  ctx.restore();
};

const arrowHearts: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 9; i += 1) {
    const p = frac(t * 0.18 + rnd(i + 3));
    const x = w * (0.08 + 0.84 * rnd(i + 9));
    const y = h * (1.05 - p * 1.1);
    const s = m * 0.034;
    heart(ctx, x, y, s, Math.sin(t + i) * 0.2, `rgba(255,85,125,${0.85 * a})`);
    ctx.strokeStyle = `rgba(255,228,236,${0.8 * a})`;
    ctx.lineWidth = Math.max(1, m * 0.005);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - m * 0.1, y + m * 0.06);
    ctx.lineTo(x + m * 0.05, y - m * 0.03);
    ctx.moveTo(x + m * 0.05, y - m * 0.03);
    ctx.lineTo(x + m * 0.012, y - m * 0.038);
    ctx.moveTo(x + m * 0.05, y - m * 0.03);
    ctx.lineTo(x + m * 0.03, y + m * 0.008);
    ctx.stroke();
  }
  ctx.restore();
};

const heartSpit: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 18; i += 1) {
    const p = frac(t * 0.55 + rnd(i + 4));
    const ang = -Math.PI / 2 + (rnd(i + 8) - 0.5) * 1.4;
    const speed = m * (0.5 + 0.4 * rnd(i + 12));
    const x = w / 2 + Math.cos(ang) * speed * p * 1.1;
    const y = h * 0.92 + Math.sin(ang) * speed * p + m * 0.35 * p * p;
    heart(ctx, x, y, m * 0.03 * (1 - p * 0.5), Math.sin(i + t * 3) * 0.3, `rgba(255,90,130,${(1 - p) * 0.9 * a})`);
  }
  orb(ctx, w, h, w / 2, h * 0.92, m * 0.25, [255, 90, 130], 0.3 * a);
  ctx.restore();
};

const bubbleBurst: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 16; i += 1) {
    const p = frac(t * 0.2 + rnd(i + 3));
    const x = w * rnd(i + 7) + Math.sin(t * 1.6 + i) * w * 0.02;
    const y = h * (1.1 - p * 1.2);
    const r = m * (0.02 + 0.035 * rnd(i + 11));
    if (p > 0.82) {
      const q = (p - 0.82) / 0.18;
      ctx.strokeStyle = `rgba(220,240,255,${(1 - q) * 0.8 * a})`;
      ctx.lineWidth = Math.max(1, m * 0.005);
      ctx.beginPath();
      ctx.arc(x, y, r * (1 + q * 1.3), 0, TAU);
      ctx.stroke();
      for (let k = 0; k < 5; k += 1) {
        const ang = (k / 5) * TAU + i;
        ctx.fillStyle = `rgba(230,245,255,${(1 - q) * 0.8 * a})`;
        ctx.beginPath();
        ctx.arc(x + Math.cos(ang) * r * (1.3 + q), y + Math.sin(ang) * r * (1.3 + q), Math.max(1, m * 0.004), 0, TAU);
        ctx.fill();
      }
    } else {
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${0.35 * a})`);
      g.addColorStop(0.6, `rgba(170,220,255,${0.1 * a})`);
      g.addColorStop(1, `rgba(200,235,255,${0.3 * a})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = `rgba(225,242,255,${0.65 * a})`;
      ctx.lineWidth = Math.max(1, m * 0.003);
      ctx.stroke();
    }
  }
  ctx.restore();
};

const pinkGlitter: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  paint(ctx, w, h, "rgba(255,140,200,1)", "soft-light", 0.28 * a);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 42; i += 1) {
    const p = frac(t * (0.5 + 0.8 * rnd(i + 3)) + rnd(i + 9));
    const tw = Math.sin(p * Math.PI);
    twinkle(ctx, w * rnd(i + 13), h * rnd(i + 19), m * (0.012 + 0.012 * rnd(i + 5)) * (0.4 + tw), t * 2 + i, `rgba(255,150,210,${0.9 * tw * a})`, "rgba(255,120,200,0.9)");
  }
  ctx.restore();
};

const crystalGlints: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 16; i += 1) {
    const p = frac(t * (0.35 + 0.4 * rnd(i + 2)) + rnd(i + 7));
    const tw = Math.sin(p * Math.PI);
    const r = m * (0.02 + 0.03 * rnd(i + 5)) * (0.3 + tw);
    twinkle(ctx, w * rnd(i + 15), h * rnd(i + 23), r, t * 0.6 + i, `rgba(220,245,255,${0.9 * tw * a})`, "rgba(140,220,255,0.95)");
    twinkle(ctx, w * rnd(i + 15), h * rnd(i + 23), r * 0.45, -t * 0.8 + i, `rgba(255,255,255,${0.9 * tw * a})`);
  }
  ctx.restore();
};

const sparklyAnimation: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const cols = ["255,236,150", "255,150,220", "140,230,255", "180,255,190", "255,255,255"];
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 26; i += 1) {
    const p = frac(t * (0.4 + 0.6 * rnd(i + 4)) + rnd(i + 12));
    const tw = Math.sin(p * Math.PI);
    const c = cols[i % cols.length];
    twinkle(ctx, w * rnd(i + 17), h * rnd(i + 29), m * (0.012 + 0.016 * rnd(i + 6)) * (0.3 + tw), t * 1.4 + i, `rgba(${c},${0.95 * tw * a})`, `rgba(${c},0.9)`);
  }
  ctx.restore();
};

const paperStarfall: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const cols = ["#ffe9a8", "#ffd0e4", "#c9e8ff", "#d6ffd9", "#ffffff"];
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 20; i += 1) {
    const p = frac(t * (0.08 + rnd(i + 2) * 0.07) + rnd(i + 7));
    const x = w * rnd(i + 11) + Math.sin(t + i) * w * 0.05;
    const y = h * (-0.1 + p * 1.2);
    ctx.globalAlpha = clamp01(0.9 * a);
    star(ctx, x, y, m * (0.02 + 0.02 * rnd(i + 5)), m * 0.009, 5, t * (0.5 + rnd(i + 3)) + i, cols[i % cols.length]);
  }
  ctx.restore();
};

const starFlip: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 8; i += 1) {
    const x = w * (0.1 + 0.8 * rnd(i + 3));
    const y = h * (0.15 + 0.7 * rnd(i + 9));
    const sx = Math.cos(t * 2.2 + i * 1.3);
    const r = m * (0.05 + 0.04 * rnd(i + 5));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx, 1);
    ctx.globalAlpha = clamp01(0.85 * a);
    star(ctx, 0, 0, r, r * 0.45, 5, t * 0.4 + i, i % 2 ? "#ffd66e" : "#ffffff");
    ctx.restore();
  }
  ctx.restore();
  twinkle(ctx, w / 2, h / 2, m * 0.07, t * 0.7, `rgba(255,245,210,${0.7 * a})`, "rgba(255,220,140,0.9)");
};

const strawberryStar: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 16; i += 1) {
    const p = frac(t * (0.09 + rnd(i + 2) * 0.07) + rnd(i + 6));
    const x = w * rnd(i + 12) + Math.sin(t * 1.2 + i) * w * 0.04;
    const y = h * (-0.1 + p * 1.2);
    const r = m * (0.028 + 0.02 * rnd(i + 5));
    const rot = t * 0.6 + i;
    star(ctx, x, y, r, r * 0.48, 5, rot, `rgba(255,${90 + (i % 3) * 30},140,${0.9 * a})`, `rgba(255,220,230,${0.8 * a})`);
    ctx.fillStyle = `rgba(255,240,190,${0.9 * a})`;
    for (let k = 0; k < 3; k += 1) {
      ctx.beginPath();
      ctx.arc(x + Math.cos(rot + k * 2.1) * r * 0.3, y + Math.sin(rot + k * 2.1) * r * 0.3, Math.max(0.8, r * 0.07), 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
};

const starsOrbit: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  const cx = w / 2;
  const cy = h / 2;
  ctx.strokeStyle = `rgba(255,235,180,${0.25 * a})`;
  ctx.lineWidth = Math.max(1, m * 0.003);
  for (const f of [0.3, 0.44]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * f, h * f * 0.7, -0.3, 0, TAU);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i += 1) {
    const ang = t * (0.8 + 0.3 * (i % 3)) + (i / 12) * TAU;
    const rx = w * (0.26 + 0.14 * (i % 3));
    const ry = rx * 0.7;
    const x = cx + Math.cos(ang) * rx;
    const y = cy + Math.sin(ang) * ry;
    const r = m * (0.02 + 0.014 * rnd(i + 4));
    twinkle(ctx, x, y, r, ang, `rgba(255,240,190,${0.9 * a})`, "rgba(255,210,120,0.9)");
  }
  orb(ctx, w, h, cx, cy, m * 0.35, [255, 220, 140], 0.25 * a);
  ctx.restore();
};

const gummies: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const cols = ["#ff6b8b", "#ffb347", "#ffe45e", "#5fd08a", "#5bb8ff", "#c48bff"];
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 18; i += 1) {
    const p = frac(t * (0.1 + rnd(i + 2) * 0.08) + rnd(i + 8));
    const x = w * rnd(i + 14) + Math.sin(t * 2 + i) * w * 0.02;
    const y = h * (-0.1 + p * 1.2);
    const r = m * (0.03 + 0.02 * rnd(i + 5));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 2.4 + i) * 0.5);
    ctx.globalAlpha = clamp01(0.92 * a);
    ctx.fillStyle = cols[i % cols.length];
    ctx.shadowColor = cols[i % cols.length];
    ctx.shadowBlur = r * 0.5;
    ctx.beginPath();
    roundRectPath(ctx, -r, -r * 0.72, r * 2, r * 1.44, r * 0.55);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.ellipse(-r * 0.35, -r * 0.32, r * 0.3, r * 0.14, -0.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
};

const pastelDoodles: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const cols = ["#ffb3c7", "#ffd9a0", "#b8e6c8", "#a8d8ff", "#d4b8ff", "#fff3a8"];
  ctx.save();
  reset(ctx);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let i = 0; i < 16; i += 1) {
    const p = frac(t * 0.07 + rnd(i + 3));
    const x = w * (-0.1 + p * 1.2);
    const y = h * (0.1 + 0.8 * rnd(i + 9)) + Math.sin(t * 1.4 + i) * h * 0.05;
    const s = m * (0.03 + 0.03 * rnd(i + 5));
    const c = cols[i % cols.length];
    ctx.strokeStyle = c;
    ctx.fillStyle = c;
    ctx.globalAlpha = clamp01(0.85 * a);
    ctx.lineWidth = Math.max(1.5, m * 0.007);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t + i) * 0.6);
    if (i % 3 === 0) {
      ctx.beginPath();
      ctx.arc(0, 0, s, 0, TAU);
      ctx.stroke();
    } else if (i % 3 === 1) {
      ctx.beginPath();
      ctx.moveTo(-s, 0);
      ctx.quadraticCurveTo(-s * 0.5, -s, 0, 0);
      ctx.quadraticCurveTo(s * 0.5, s, s, 0);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-s, s * 0.7);
      ctx.lineTo(0, -s * 0.7);
      ctx.lineTo(s, s * 0.7);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
};

const paperPlanes: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 8; i += 1) {
    const p = frac(t * (0.14 + 0.06 * rnd(i + 2)) + rnd(i + 6));
    const yBase = h * (0.12 + 0.72 * rnd(i + 9));
    const x = -w * 0.15 + p * w * 1.3;
    const y = yBase - p * h * 0.18 + Math.sin(t * 2 + i) * h * 0.03;
    const s = m * (0.045 + 0.02 * rnd(i + 4));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.25 + Math.sin(t * 2 + i) * 0.12);
    ctx.fillStyle = `rgba(255,255,255,${0.92 * a})`;
    ctx.beginPath();
    ctx.moveTo(s, 0);
    ctx.lineTo(-s * 0.8, -s * 0.45);
    ctx.lineTo(-s * 0.45, 0);
    ctx.lineTo(-s * 0.8, s * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = `rgba(160,200,255,${0.85 * a})`;
    ctx.beginPath();
    ctx.moveTo(s, 0);
    ctx.lineTo(-s * 0.45, 0);
    ctx.lineTo(-s * 0.8, s * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    beam(ctx, x - s * 4, y + s * 0.5, x - s * 0.6, y, [255, 255, 255], 0.3 * a, Math.max(1, m * 0.004));
  }
  ctx.restore();
};

const paperPop: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const cols = ["#ff8a8a", "#ffd166", "#7ee2a8", "#7cc8ff", "#c9a0ff", "#ffffff", "#ff9ad5"];
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 34; i += 1) {
    const p = frac(t * (0.5 + 0.4 * rnd(i + 2)) + rnd(i + 8));
    const x = w * rnd(i + 12) + (rnd(i + 20) - 0.5) * w * 0.2 * p;
    const y = h * 1.05 - p * h * 1.1 * (0.55 + 0.5 * rnd(i + 5));
    const s = m * (0.012 + 0.016 * rnd(i + 4));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * (2 + rnd(i + 6) * 3) + i);
    ctx.globalAlpha = clamp01((1 - p * 0.6) * 0.92 * a);
    ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(-s, -s * 0.6, s * 2, s * 1.2);
    ctx.restore();
  }
  ctx.restore();
};

const rainbowSticker: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const cols = ["#ff5f6d", "#ffb85f", "#ffe45e", "#6fe08a", "#5bc8ff", "#8f8bff", "#d48bff"];
  ctx.save();
  reset(ctx);
  for (let k = 0; k < 2; k += 1) {
    const p = frac(t * 0.12 + k * 0.5);
    const cx = w * (-0.25 + p * 1.5);
    const cy = h * (k === 0 ? 0.92 : 0.18) + (k === 0 ? 1 : -1) * h * 0.05;
    const r = m * 0.34;
    ctx.lineCap = "round";
    for (let i = 0; i < 7; i += 1) {
      ctx.strokeStyle = cols[i];
      ctx.globalAlpha = clamp01(0.85 * a);
      ctx.lineWidth = Math.max(2, m * 0.028);
      ctx.beginPath();
      ctx.arc(cx, cy, r - i * m * 0.03, k === 0 ? Math.PI : 0, k === 0 ? TAU : Math.PI);
      ctx.stroke();
    }
    ctx.globalAlpha = clamp01(0.9 * a);
    ctx.fillStyle = "#ffffff";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + side * r * 0.85, cy, m * 0.045, 0, TAU);
      ctx.arc(cx + side * r * 0.98, cy + m * 0.012, m * 0.035, 0, TAU);
      ctx.arc(cx + side * r * 0.72, cy + m * 0.018, m * 0.032, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
};

const bats: Render = (ctx, w, h, a, t) => {
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(40,10,70,0.6)"], [1, "rgba(10,4,30,0.7)"]]), "soft-light", a);
  orb(ctx, w, h, w * 0.78, h * 0.2, Math.min(w, h) * 0.22, [230, 235, 255], 0.35 * a);
  flyers(ctx, w, h, a, t, "\u{1F987}", 8, 7, 0.085, 1, true, "rgba(160,110,255,0.8)", 0.18);
  flyers(ctx, w, h, a, t, "\u{1F987}", 5, 21, 0.06, -1, true, "rgba(160,110,255,0.8)", 0.13);
};

const blackSpider: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const bob = Math.sin(t * 1.4) * 0.06;
  const y = h * (0.42 + bob);
  const x = w * 0.5;
  ctx.save();
  reset(ctx);
  ctx.strokeStyle = `rgba(235,235,240,${0.8 * a})`;
  ctx.lineWidth = Math.max(1, m * 0.004);
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.strokeStyle = `rgba(220,220,230,${0.35 * a})`;
  for (let i = 1; i <= 3; i += 1) {
    const r = m * 0.14 * i;
    ctx.beginPath();
    ctx.arc(x, y - m * 0.02, r, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }
  ctx.restore();
  glyph(ctx, "\u{1F577}", x, y, m * 0.17, Math.sin(t * 1.2) * 0.08, a);
};

const pinkySpider: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  paint(ctx, w, h, "rgba(255,120,190,1)", "soft-light", 0.35 * a);
  const spots: [number, number][] = [
    [0.3, 0.38],
    [0.68, 0.3],
    [0.5, 0.68],
    [0.18, 0.72],
  ];
  spots.forEach(([fx, fy], i) => {
    const x = w * fx + Math.sin(t * (0.9 + i * 0.2) + i) * w * 0.09;
    const y = h * fy + Math.cos(t * (1.1 + i * 0.15) + i) * h * 0.08;
    orb(ctx, w, h, x, y, m * 0.12, [255, 110, 190], 0.45 * a);
    glyph(ctx, "\u{1F577}", x, y, m * (0.11 + 0.03 * (i % 2)), Math.sin(t * 2 + i) * 0.4, a, "rgba(255,90,180,0.95)");
  });
};

const flyingLion: Render = (ctx, w, h, a, t) => {
  paint(ctx, w, h, "rgba(255,190,90,1)", "soft-light", 0.28 * a);
  flyers(ctx, w, h, a, t, "\u{1F981}", 4, 12, 0.14, 1, false, "rgba(255,180,70,0.9)", 0.11);
  orb(ctx, w, h, w * 0.5, h * 0.5, Math.max(w, h) * 0.6, [255, 190, 90], 0.2 * a);
};

const chromeFish: Render = (ctx, w, h, a, t) => {
  paint(ctx, w, h, grad(ctx, w, h, (t * 40) % 180, [[0, "rgba(120,200,255,0.5)"], [0.5, "rgba(230,240,255,0.5)"], [1, "rgba(140,120,255,0.5)"]]), "overlay", 0.6 * a);
  ctx.save();
  reset(ctx);
  ctx.strokeStyle = `rgba(225,240,255,${0.35 * a})`;
  ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.008);
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += w / 40) {
      const y = h * ((i + 0.5) / 5) + Math.sin((x / w) * 7 + t * 2.4 + i * 1.1) * h * 0.035;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  flyers(ctx, w, h, a, t, "\u{1F41F}", 6, 17, 0.08, 1, false, "rgba(180,230,255,0.9)", 0.16);
};

const soccerFiesta: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  paint(ctx, w, h, "rgba(70,190,110,1)", "soft-light", 0.25 * a);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 12; i += 1) {
    const p = frac(t * 0.35 + rnd(i + 5));
    const x = w * rnd(i + 11);
    const hop = Math.abs(Math.sin(p * Math.PI * 2));
    const y = h * (0.95 - hop * 0.75);
    glyph(ctx, "\u26BD", x, y, m * (0.07 + 0.03 * rnd(i + 3)), t * 2 + i, (0.9 - p * 0.4) * a);
  }
  ctx.restore();
  paperPop(ctx, w, h, a * 0.8, t);
};

const dandelionDisco: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const cols: RGB[] = [[255, 90, 190], [90, 220, 255], [255, 225, 110], [160, 120, 255]];
  const c = cols[Math.floor(t * 5) % cols.length];
  orb(ctx, w, h, w * 0.5, h * 0.5, m * 0.5, c, 0.25 * a);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 14; i += 1) {
    const p = frac(t * (0.1 + rnd(i + 2) * 0.07) + rnd(i + 8));
    const x = w * rnd(i + 14) + Math.sin(t * 0.9 + i) * w * 0.06 + p * w * 0.1;
    const y = h * (1.05 - p * 1.15);
    const s = m * (0.03 + 0.015 * rnd(i + 5));
    ctx.strokeStyle = `rgba(245,245,255,${0.7 * a})`;
    ctx.lineWidth = Math.max(1, m * 0.003);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + s * 1.6);
    ctx.stroke();
    for (let k = 0; k < 7; k += 1) {
      const ang = (k / 7) * TAU + t + i;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * s * 0.9, y - Math.abs(Math.sin(ang)) * s * 0.9 - s * 0.1);
      ctx.stroke();
    }
    ctx.fillStyle = rgba(c, 0.9 * a);
    ctx.beginPath();
    ctx.arc(x, y - s * 0.1, Math.max(1, s * 0.12), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
};

const flakesJitter: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const slot = Math.floor(t * 14);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 60; i += 1) {
    const p = frac(t * (0.14 + rnd(i + 2) * 0.12) + rnd(i + 9));
    const x = w * rnd(i + 17) + (rnd(slot + i * 3) - 0.5) * w * 0.015;
    const y = p * h + (rnd(slot + i * 7 + 1) - 0.5) * h * 0.012;
    ctx.fillStyle = `rgba(235,245,255,${(0.45 + 0.45 * rnd(i + 5)) * a})`;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, m * (0.004 + 0.007 * rnd(i + 31))), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
};

const shadowSmoke: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 12; i += 1) {
    const p = frac(t * (0.05 + rnd(i + 2) * 0.04) + rnd(i + 8));
    const x = w * rnd(i + 13) + Math.sin(t * 0.5 + i) * w * 0.1;
    const y = h * (1.05 - p * 1.1);
    const r = m * (0.16 + 0.14 * rnd(i + 5));
    const dark = i % 3 !== 0;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    if (dark) {
      g.addColorStop(0, `rgba(15,15,20,${0.32 * a})`);
      g.addColorStop(1, "rgba(15,15,20,0)");
      ctx.globalCompositeOperation = "multiply";
    } else {
      g.addColorStop(0, `rgba(200,200,215,${0.2 * a})`);
      g.addColorStop(1, "rgba(200,200,215,0)");
      ctx.globalCompositeOperation = "screen";
    }
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();
};

const inTheClouds: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  paint(ctx, w, h, "rgba(150,200,255,1)", "soft-light", 0.3 * a);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 10; i += 1) {
    const p = frac(t * (0.03 + rnd(i + 2) * 0.025) + rnd(i + 7));
    const x = w * (-0.2 + p * 1.4);
    const y = h * (0.15 + 0.7 * rnd(i + 9));
    const r = m * (0.2 + 0.16 * rnd(i + 4));
    for (let k = 0; k < 3; k += 1) {
      orb(ctx, w, h, x + (k - 1) * r * 0.55, y + Math.sin(k * 2 + i) * r * 0.15, r * 0.75, [245, 248, 255], 0.4 * a);
    }
  }
  ctx.restore();
};

const pixelSpread: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  const cols = ["#ff7d9c", "#ffd166", "#7ee2a8", "#7cc8ff", "#c9a0ff"];
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 40; i += 1) {
    const p = frac(t * 0.5 + rnd(i + 4));
    const ang = (i / 40) * TAU + rnd(i + 8);
    const d = (0.05 + 0.5 * p) * m;
    const s = m * (0.012 + 0.02 * rnd(i + 2)) * (1 - p * 0.5);
    ctx.globalAlpha = clamp01((1 - p) * 0.9 * a);
    ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(w / 2 + Math.cos(ang) * d - s / 2, h / 2 + Math.sin(ang) * d - s / 2, s, s);
  }
  ctx.restore();
  pixelate(ctx, w, h, m * (0.004 + 0.014 * pulse * a));
};

const dustSpill: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 46; i += 1) {
    const p = frac(t * (0.12 + rnd(i + 2) * 0.12) + rnd(i + 8));
    const x = w * rnd(i + 13) + p * w * 0.3;
    const y = h * (-0.1 + p * 1.15) + Math.sin(t * 1.3 + i) * h * 0.05;
    const r = m * (0.004 + 0.008 * rnd(i + 5));
    ctx.fillStyle = `rgba(255,214,140,${(0.4 + 0.5 * rnd(i + 9)) * (1 - p * 0.5) * a})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  orb(ctx, w, h, w * 0.2, h * 0.15, m * 0.6, [255, 190, 110], 0.25 * a);
  ctx.restore();
};

const blueSorcery: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  paint(ctx, w, h, "rgba(30,90,230,1)", "soft-light", 0.45 * a);
  paint(ctx, w, h, "rgba(20,60,190,1)", "multiply", 0.3 * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 16; i += 1) {
    const p = frac(t * (0.14 + rnd(i + 2) * 0.1) + rnd(i + 8));
    const x = w * rnd(i + 13) + Math.sin(t * 1.2 + i) * w * 0.06;
    const y = h * (1.05 - p * 1.1);
    orb(ctx, w, h, x, y, m * (0.04 + 0.05 * rnd(i + 4)), [90, 180, 255], (1 - p * 0.6) * 0.55 * a);
    twinkle(ctx, x, y, m * 0.02, t + i, `rgba(200,235,255,${(1 - p) * 0.9 * a})`, "rgba(90,180,255,0.95)");
  }
  ctx.restore();
};

const pileTogether: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const cols = ["#ff8f8f", "#ffd166", "#7ee2a8", "#7cc8ff", "#c9a0ff", "#ff9ad5", "#ffffff"];
  const cw = w * 0.125;
  const chh = h * 0.075;
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 16; i += 1) {
    const p = frac(t * 0.22 + rnd(i + 3) * 0.3);
    const col = Math.floor(rnd(i + 9) * 5);
    const row = Math.floor(rnd(i + 15) * 3);
    const fall = Math.max(0, 1 - p * 3.5);
    const x = w * 0.1 + col * w * 0.17 + (rnd(i + 21) - 0.5) * w * 0.04;
    const y = h * (0.95 - row * 0.085) - fall * h * 0.6;
    ctx.save();
    ctx.translate(x + cw / 2, y);
    ctx.rotate((rnd(i + 5) - 0.5) * 0.5);
    ctx.globalAlpha = clamp01(0.9 * a);
    ctx.fillStyle = cols[i % cols.length];
    ctx.shadowColor = "rgba(0,0,0,0.4)";
    ctx.shadowBlur = m * 0.02;
    ctx.beginPath();
    roundRectPath(ctx, -cw / 2, -chh, cw, chh, Math.min(cw, chh) * 0.2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(-cw / 2 + cw * 0.1, -chh * 0.75, cw * 0.35, chh * 0.12);
    ctx.restore();
  }
  ctx.restore();
};

const popupFlow: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const cols = ["#ff7d9c", "#ffd166", "#7ee2a8", "#7cc8ff", "#c9a0ff", "#ff9ad5"];
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 18; i += 1) {
    const p = frac(t * (0.16 + rnd(i + 2) * 0.1) + rnd(i + 8));
    const x = w * rnd(i + 14) + Math.sin(t * 1.4 + i) * w * 0.03;
    const y = h * (1.05 - p * 1.15);
    const s = m * (0.05 + 0.05 * rnd(i + 4)) * (0.5 + 0.5 * Math.sin(Math.min(1, p * 4) * Math.PI * 0.5));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rnd(i + 6) - 0.5) * 0.6);
    ctx.globalAlpha = clamp01((1 - p * 0.5) * 0.9 * a);
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath();
    roundRectPath(ctx, -s, -s, s * 2, s * 2, s * 0.35);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
};

const brownBurst: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  paint(ctx, w, h, "rgba(140,90,40,1)", "soft-light", 0.55 * a);
  paint(ctx, w, h, "rgba(90,55,20,1)", "multiply", 0.35 * a);
  ctx.save();
  reset(ctx);
  const cols: RGB[] = [[200, 150, 90], [160, 110, 60], [235, 200, 140], [120, 80, 40]];
  for (let i = 0; i < 34; i += 1) {
    const p = frac(t * 0.45 + rnd(i + 4));
    const ang = (i / 34) * TAU + rnd(i + 8);
    const d = (0.04 + 0.55 * p) * m;
    const s = m * (0.01 + 0.025 * rnd(i + 2)) * (1 - p * 0.5);
    ctx.fillStyle = rgba(cols[i % 4], (1 - p) * 0.85 * a);
    ctx.beginPath();
    ctx.arc(w / 2 + Math.cos(ang) * d, h / 2 + Math.sin(ang) * d, s, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
};

const star3: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const spots: [number, number, number][] = [[0.26, 0.32, 0.075], [0.72, 0.4, 0.055], [0.5, 0.74, 0.065]];
  ctx.save();
  reset(ctx);
  spots.forEach(([fx, fy, fr], i) => {
    const tw = 0.75 + 0.25 * Math.sin(t * 3 + i * 2);
    twinkle(ctx, w * fx, h * fy, m * fr * tw, t * (0.6 + i * 0.25), `rgba(255,238,180,${0.9 * a})`, "rgba(255,200,90,0.95)");
    twinkle(ctx, w * fx, h * fy, m * fr * 0.42 * tw, -t * (0.8 + i * 0.2), `rgba(255,255,255,${0.9 * a})`);
  });
  orb(ctx, w, h, w * 0.5, h * 0.5, m * 0.5, [255, 210, 120], 0.2 * a);
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* Effect drawings: Patterns                                           */
/* ------------------------------------------------------------------ */

const neonGridScan: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  paint(ctx, w, h, "rgba(6,4,20,1)", "multiply", 0.55 * a);
  const horizon = h * 0.42;
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  orb(ctx, w, h, w / 2, horizon, w * 0.7, [255, 60, 210], 0.35 * a);
  ctx.lineWidth = Math.max(1, m * 0.003);
  for (let i = -10; i <= 10; i += 1) {
    ctx.strokeStyle = `rgba(70,230,255,${0.5 * a})`;
    ctx.beginPath();
    ctx.moveTo(w / 2 + i * w * 0.012, horizon);
    ctx.lineTo(w / 2 + i * w * 0.16, h);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i += 1) {
    const p = (i + frac(t * 0.6)) / 12;
    const y = horizon + (h - horizon) * p * p;
    ctx.strokeStyle = `rgba(255,70,210,${(0.15 + 0.55 * p) * a})`;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();
};

const pinkGridRave: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const beat = 0.55 + 0.45 * Math.abs(Math.sin(t * 4.2));
  paint(ctx, w, h, "rgba(30,4,24,1)", "multiply", 0.45 * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  const cols = 7;
  const rows = Math.round((cols * h) / w);
  ctx.lineWidth = Math.max(1.5, m * (0.004 + 0.006 * beat));
  ctx.shadowColor = "rgba(255,60,190,0.9)";
  ctx.shadowBlur = m * 0.03 * beat;
  ctx.strokeStyle = `rgba(255,80,200,${(0.3 + 0.6 * beat) * a})`;
  for (let i = 1; i < cols; i += 1) {
    ctx.beginPath();
    ctx.moveTo((w * i) / cols, 0);
    ctx.lineTo((w * i) / cols, h);
    ctx.stroke();
  }
  for (let i = 1; i < rows; i += 1) {
    ctx.beginPath();
    ctx.moveTo(0, (h * i) / rows);
    ctx.lineTo(w, (h * i) / rows);
    ctx.stroke();
  }
  ctx.restore();
  orb(ctx, w, h, w * 0.5, h * 0.5, m * 0.6, [255, 70, 200], 0.3 * beat * a);
};

const walkway: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  paint(ctx, w, h, "rgba(0,0,0,1)", "multiply", 0.25 * a);
  const horizon = h * 0.5;
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  orb(ctx, w, h, w / 2, horizon, w * 0.55, [150, 220, 255], 0.25 * a);
  ctx.lineWidth = Math.max(1, m * 0.003);
  for (let i = -8; i <= 8; i += 1) {
    ctx.strokeStyle = `rgba(220,240,255,${0.42 * a})`;
    ctx.beginPath();
    ctx.moveTo(w / 2 + i * w * 0.02, horizon);
    ctx.lineTo(w / 2 + i * w * 0.2, h);
    ctx.stroke();
  }
  for (let i = 0; i < 10; i += 1) {
    const p = (i + frac(t * 0.5)) / 10;
    const y = horizon + (h - horizon) * p * p;
    ctx.strokeStyle = `rgba(220,240,255,${(0.15 + 0.45 * p) * a})`;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();
};

const tapeScroll: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  const bands = 3;
  const bh = h / bands;
  for (let b = 0; b < bands; b += 1) {
    const dir = b % 2 ? -1 : 1;
    const off = (frac(t * 0.25 * dir + b * 0.3) * w * 0.5);
    const y = b * bh;
    ctx.fillStyle = `rgba(0,0,0,${0.32 * a})`;
    ctx.fillRect(0, y, w, bh);
    ctx.fillStyle = `rgba(255,255,255,${0.18 * a})`;
    ctx.fillRect(0, y, w, Math.max(1, bh * 0.05));
    ctx.fillRect(0, y + bh * 0.95, w, Math.max(1, bh * 0.05));
    ctx.fillStyle = `rgba(255,255,255,${0.55 * a})`;
    const hole = m * 0.025;
    const step = w * 0.11;
    for (let x = -step + (dir > 0 ? off : step - off); x < w + step; x += step) {
      ctx.beginPath();
      roundRectPath(ctx, x, y + bh * 0.12, hole * 1.6, hole * 0.9, hole * 0.25);
      ctx.fill();
      ctx.beginPath();
      roundRectPath(ctx, x, y + bh * 0.78, hole * 1.6, hole * 0.9, hole * 0.25);
      ctx.fill();
    }
  }
  ctx.restore();
};

const blindsShift: Render = (ctx, w, h, a, t) => {
  const slats = 10;
  const bh = h / slats;
  ctx.save();
  reset(ctx);
  for (let i = 0; i < slats; i += 1) {
    const open = 0.5 + 0.5 * Math.sin(t * 1.3 + i * 0.45);
    const cover = bh * (0.25 + 0.75 * (1 - open));
    ctx.fillStyle = `rgba(8,8,12,${0.78 * a})`;
    ctx.fillRect(0, i * bh, w, cover);
    ctx.fillStyle = `rgba(255,255,255,${0.16 * a})`;
    ctx.fillRect(0, i * bh + cover, w, Math.max(1, bh * 0.05));
  }
  ctx.restore();
  orb(ctx, w, h, w * 0.5, h * 0.3, Math.max(w, h) * 0.5, [255, 235, 200], 0.16 * a);
};

const panelGridHop: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const cols = 3;
  const rows = 3;
  const pulse = Math.sin(t * 3.2) * 0.5 + 0.5;
  ctx.save();
  reset(ctx);
  for (let i = 0; i < cols * rows; i += 1) {
    const hover = i % 2 === 0 ? pulse : 1 - pulse;
    const x = (w * (i % cols)) / cols;
    const y = (h * Math.floor(i / cols)) / rows;
    const cw = w / cols;
    const chh = h / rows;
    const inset = Math.min(cw, chh) * (0.06 + 0.1 * hover);
    ctx.strokeStyle = `rgba(${i % 2 ? "255,205,110" : "70,225,235"},${(0.25 + 0.65 * hover) * a})`;
    ctx.lineWidth = Math.max(1, m * (0.004 + 0.006 * hover));
    ctx.beginPath();
    roundRectPath(ctx, x + inset, y + inset, cw - inset * 2, chh - inset * 2, m * 0.02);
    ctx.stroke();
    ctx.strokeStyle = `rgba(0,0,0,${0.35 * a})`;
    ctx.lineWidth = Math.max(1, m * 0.0025);
    ctx.beginPath();
    ctx.moveTo(x + cw, y);
    ctx.lineTo(x + cw, y + chh);
    ctx.moveTo(x, y + chh);
    ctx.lineTo(x + cw, y + chh);
    ctx.stroke();
  }
  ctx.restore();
};

const gridStrobe: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const slot = Math.floor(t * 9);
  const on = slot % 2 === 0 ? 1 : 0.25;
  paint(ctx, w, h, "rgba(0,0,0,1)", "multiply", 0.22 * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  ctx.strokeStyle = `rgba(235,245,255,${0.7 * on * a})`;
  ctx.lineWidth = Math.max(1, m * 0.004);
  const step = Math.max(w, h) / 9;
  for (let x = step; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = step; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();
  if (slot % 2 === 0) paint(ctx, w, h, "#ffffff", "source-over", 0.12 * a);
};

const trippyLoom: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  paint(ctx, w, h, grad(ctx, w, h, 140, [[0, "rgba(120,40,220,0.5)"], [0.5, "rgba(20,160,180,0.4)"], [1, "rgba(255,120,80,0.5)"]]), "color", 0.45 * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  ctx.lineWidth = Math.max(1.5, m * 0.006);
  const n = 9;
  for (let i = 0; i < n; i += 1) {
    ctx.strokeStyle = `rgba(${i % 2 ? "255,120,210" : "110,230,255"},${0.55 * a})`;
    ctx.beginPath();
    for (let x = 0; x <= w; x += w / 30) {
      const y = h * ((i + 0.5) / n) + Math.sin((x / w) * 8 + t * 2 + i * 1.4) * h * 0.06;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.beginPath();
    for (let y = 0; y <= h; y += h / 30) {
      const x = w * ((i + 0.5) / n) + Math.cos((y / h) * 8 + t * 1.7 + i * 1.1) * w * 0.06;
      if (y === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
};

const hypnoEntrance: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  paint(ctx, w, h, "rgba(20,6,40,1)", "multiply", 0.55 * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  const cx = w / 2;
  const cy = h / 2;
  const rings = 9;
  for (let i = 0; i < rings; i += 1) {
    const p = frac(t * 0.22 + i / rings);
    const r = p * m * 0.7;
    ctx.strokeStyle = i % 2 ? `rgba(190,110,255,${(1 - p) * 0.75 * a})` : `rgba(120,235,255,${(1 - p) * 0.6 * a})`;
    ctx.lineWidth = Math.max(1.5, m * 0.022 * (1 - p * 0.5));
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.stroke();
  }
  for (let i = 0; i < 6; i += 1) {
    const ang = (i / 6) * TAU + t * 0.9;
    ctx.strokeStyle = `rgba(200,150,255,${0.25 * a})`;
    ctx.lineWidth = Math.max(1, m * 0.004);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * m, cy + Math.sin(ang) * m);
    ctx.stroke();
  }
  orb(ctx, w, h, cx, cy, m * 0.2, [200, 150, 255], 0.35 * a);
  ctx.restore();
};

const spiderSense: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const pulse = 0.6 + 0.4 * Math.sin(t * 4.5);
  paint(ctx, w, h, "rgba(60,0,10,1)", "multiply", 0.35 * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  const cx = w / 2;
  const cy = h / 2;
  ctx.strokeStyle = `rgba(255,90,110,${(0.35 + 0.5 * pulse) * a})`;
  ctx.lineWidth = Math.max(1, m * 0.004);
  for (let i = 0; i < 12; i += 1) {
    const ang = (i / 12) * TAU + 0.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * m * 0.75, cy + Math.sin(ang) * m * 0.75);
    ctx.stroke();
  }
  for (let i = 1; i <= 5; i += 1) {
    const r = m * 0.13 * i * (0.9 + 0.1 * pulse);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
};

const charcoalCircle: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  const cx = w / 2;
  const cy = h / 2;
  const r = m * 0.32;
  for (let i = 0; i < 90; i += 1) {
    const ang = (i / 90) * TAU + t * 0.5 + rnd(i + 3) * 0.08;
    const len = m * (0.05 + 0.08 * rnd(i + 5));
    const rr = r + (rnd(i + 9) - 0.5) * m * 0.05;
    ctx.strokeStyle = `rgba(235,235,235,${(0.25 + 0.55 * rnd(i + 7)) * a})`;
    ctx.lineWidth = Math.max(1, m * (0.004 + 0.01 * rnd(i + 11)));
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr);
    ctx.lineTo(cx + Math.cos(ang + 0.12) * (rr + len), cy + Math.sin(ang + 0.12) * (rr + len));
    ctx.stroke();
  }
  ctx.restore();
};

const photoAway: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const bob = Math.sin(t * 1.6) * h * 0.012;
  const border = m * 0.035;
  ctx.save();
  reset(ctx);
  orb(ctx, w, h, w / 2, h * 0.55, Math.max(w, h) * 0.8, [0, 0, 0], 0.5 * a, "multiply");
  ctx.fillStyle = `rgba(250,250,248,${0.95 * a})`;
  ctx.fillRect(0, bob, w, border);
  ctx.fillRect(0, h - border * 3 + bob, w, border * 3);
  ctx.fillRect(0, bob, border, h);
  ctx.fillRect(w - border, bob, border, h);
  ctx.restore();
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, `rgba(255,255,255,${0.5 * a})`);
  g.addColorStop(0.5, "rgba(255,255,255,0)");
  g.addColorStop(1, `rgba(0,0,0,${0.3 * a})`);
  paint(ctx, w, h, g, "overlay", 1);
};

const polaroidHover: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const bob = Math.sin(t * 1.1) * h * 0.02;
  const border = m * 0.045;
  ctx.save();
  reset(ctx);
  ctx.fillStyle = `rgba(0,0,0,${0.35 * a})`;
  ctx.fillRect(0, h - border * 0.4, w, border * 0.4 * 0 + h * 0.01);
  ctx.fillStyle = `rgba(252,252,250,${0.96 * a})`;
  ctx.fillRect(0, bob, w, border);
  ctx.fillRect(0, h - border * 3.4 + bob, w, border * 3.4);
  ctx.fillRect(0, bob, border, h);
  ctx.fillRect(w - border, bob, border, h);
  ctx.restore();
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(255,255,255,0.25)"], [0.5, "rgba(255,255,255,0)"], [1, "rgba(0,0,0,0.22)"]]), "overlay", a);
};

const loveBorder: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const n = 22;
  const per = 2 * (w + h);
  const beat = 0.8 + 0.2 * Math.sin(t * 4);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < n; i += 1) {
    const d = (i / n) * per;
    let x = 0;
    let y = 0;
    if (d < w) {
      x = d;
      y = 0;
    } else if (d < w + h) {
      x = w;
      y = d - w;
    } else if (d < 2 * w + h) {
      x = 2 * w + h - d;
      y = h;
    } else {
      x = 0;
      y = per - d;
    }
    heart(ctx, x, y, m * 0.03 * beat * (0.7 + 0.5 * rnd(i + 2)), Math.sin(t * 2 + i) * 0.3, `rgba(255,90,140,${0.9 * a})`);
  }
  ctx.restore();
};

const warningSignal: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const on = Math.floor(t * 3) % 2 === 0 ? 1 : 0.35;
  const band = m * 0.07;
  ctx.save();
  reset(ctx);
  ctx.lineWidth = band;
  ctx.setLineDash([m * 0.08, m * 0.06]);
  ctx.lineDashOffset = -t * m * 0.25;
  ctx.strokeStyle = `rgba(255,205,40,${0.85 * on * a})`;
  ctx.strokeRect(band / 2, band / 2, w - band, h - band);
  ctx.lineDashOffset = -t * m * 0.25 + m * 0.07;
  ctx.strokeStyle = `rgba(15,15,15,${0.85 * on * a})`;
  ctx.strokeRect(band / 2, band / 2, w - band, h - band);
  ctx.restore();
  orb(ctx, w, h, w * 0.5, h * 0.5, m * 0.5, [255, 190, 40], 0.16 * on * a);
};

const xglassArray: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  const cols = 4;
  const rows = 4;
  for (let i = 0; i < cols * rows; i += 1) {
    const cx = (i % cols + 0.5) * (w / cols);
    const cy = (Math.floor(i / cols) + 0.5) * (h / rows);
    const cw = w / cols;
    const chh = h / rows;
    ctx.fillStyle = `rgba(220,240,255,${(0.05 + 0.05 * Math.sin(t * 2 + i)) * a})`;
    ctx.beginPath();
    roundRectPath(ctx, cx - cw * 0.42, cy - chh * 0.42, cw * 0.84, chh * 0.84, m * 0.02);
    ctx.fill();
    ctx.strokeStyle = `rgba(240,250,255,${0.3 * a})`;
    ctx.lineWidth = Math.max(1, m * 0.0025);
    ctx.stroke();
    const p = frac(t * 0.3 + i * 0.13);
    const sx = cx - cw * 0.42 + p * cw * 0.84;
    ctx.strokeStyle = `rgba(255,255,255,${(1 - Math.abs(p - 0.5) * 2) * 0.5 * a})`;
    ctx.lineWidth = Math.max(1.5, m * 0.006);
    ctx.beginPath();
    ctx.moveTo(sx - cw * 0.12, cy + chh * 0.38);
    ctx.lineTo(sx + cw * 0.12, cy - chh * 0.38);
    ctx.stroke();
  }
  ctx.restore();
};

const quirkyVr: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const src = snapshot(ctx, w, h, 1);
  if (src) {
    const off = Math.sin(t * 3.5) * 0.012 * w;
    put(ctx, src, 0, 0, w, h, off, 0, w, h, 0.4 * a, "screen");
    put(ctx, src, 0, 0, w, h, -off, 0, w, h, 0.4 * a, "screen");
  }
  paint(ctx, w, h, "rgba(140,255,120,1)", "color", 0.3 * a);
  const cell = m * 0.1;
  ctx.save();
  reset(ctx);
  ctx.lineWidth = Math.max(1, m * 0.0025);
  for (let i = 0; i * cell < w; i += 1) {
    for (let j = 0; j * cell < h; j += 1) {
      const border = i === 0 || j === 0 || (i + 1) * cell >= w || (j + 1) * cell >= h;
      if (border) {
        ctx.fillStyle = (i + j) % 2 ? `rgba(240,255,240,${0.75 * a})` : `rgba(15,15,20,${0.75 * a})`;
        ctx.fillRect(i * cell, j * cell, cell, cell);
      }
    }
  }
  ctx.restore();
};

const selectNext: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const cols = 3;
  const rows = 3;
  const step = Math.floor(t * 2.2);
  const p = frac(t * 2.2);
  const cellIdx = step % (cols * rows);
  const cx = (cellIdx % cols + 0.5) * (w / cols);
  const cy = (Math.floor(cellIdx / cols) + 0.5) * (h / rows);
  const bw = w / cols;
  const bh = h / rows;
  const grow = 0.55 + 0.25 * Math.min(1, p * 3);
  paint(ctx, w, h, "rgba(10,40,20,1)", "color", 0.3 * a);
  ctx.save();
  reset(ctx);
  ctx.strokeStyle = `rgba(110,255,150,${0.5 * a})`;
  ctx.lineWidth = Math.max(1, m * 0.0025);
  for (let i = 1; i < cols; i += 1) {
    ctx.beginPath();
    ctx.moveTo((w * i) / cols, 0);
    ctx.lineTo((w * i) / cols, h);
    ctx.stroke();
  }
  for (let i = 1; i < rows; i += 1) {
    ctx.beginPath();
    ctx.moveTo(0, (h * i) / rows);
    ctx.lineTo(w, (h * i) / rows);
    ctx.stroke();
  }
  const x0 = cx - bw * grow * 0.5;
  const y0 = cy - bh * grow * 0.5;
  const x1 = cx + bw * grow * 0.5;
  const y1 = cy + bh * grow * 0.5;
  const arm = Math.min(bw, bh) * 0.22;
  ctx.strokeStyle = `rgba(180,255,190,${0.95 * a})`;
  ctx.lineWidth = Math.max(2, m * 0.008);
  ctx.shadowColor = "rgba(110,255,150,0.9)";
  ctx.shadowBlur = m * 0.03;
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = sx > 0 ? x1 : x0;
    const y = sy > 0 ? y1 : y0;
    ctx.beginPath();
    ctx.moveTo(x - sx * arm, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y - sy * arm);
    ctx.stroke();
  }
  ctx.restore();
};

const frozenCrystal: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(120,200,255,0.5)"], [1, "rgba(190,235,255,0.6)"]]), "soft-light", a);
  paint(ctx, w, h, grad(ctx, w, h, 0, [[0, "rgba(230,248,255,0.45)"], [0.25, "rgba(230,248,255,0)"], [0.75, "rgba(230,248,255,0)"], [1, "rgba(230,248,255,0.45)"]]), "screen", a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  const spots: [number, number, number][] = [[0.22, 0.28, 0.09], [0.76, 0.36, 0.07], [0.52, 0.74, 0.1], [0.86, 0.8, 0.05]];
  spots.forEach(([fx, fy, fr], k) => {
    const cx = w * fx;
    const cy = h * fy;
    const r = m * fr * (0.8 + 0.2 * Math.sin(t * 2 + k));
    ctx.strokeStyle = `rgba(235,250,255,${0.7 * a})`;
    ctx.lineCap = "round";
    for (let i = 0; i < 6; i += 1) {
      const ang = (i / 6) * TAU + k * 0.3 + t * 0.15;
      ctx.lineWidth = Math.max(1, m * 0.004);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
      for (const side of [-0.8, 0.8]) {
        const bx = cx + Math.cos(ang) * r * 0.55;
        const by = cy + Math.sin(ang) * r * 0.55;
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(ang + side) * r * 0.34, by + Math.sin(ang + side) * r * 0.34);
      }
      ctx.stroke();
    }
  });
  ctx.restore();
  twinkle(ctx, w * 0.3, h * 0.6, m * 0.03, t, `rgba(240,250,255,${0.7 * a})`, "rgba(160,220,255,0.9)");
};

const goldRings: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 9; i += 1) {
    const p = frac(t * 0.16 + rnd(i + 3));
    const x = w * rnd(i + 9) + Math.sin(t + i) * w * 0.03;
    const y = h * (1.1 - p * 1.2);
    const r = m * (0.025 + 0.025 * rnd(i + 5));
    ctx.save();
    ctx.shadowColor = "rgba(255,200,90,0.9)";
    ctx.shadowBlur = r * 0.9;
    ctx.strokeStyle = `rgba(255,205,100,${(1 - p * 0.4) * 0.9 * a})`;
    ctx.lineWidth = Math.max(1.5, r * 0.35);
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.72, Math.sin(t + i) * 0.5, 0, TAU);
    ctx.stroke();
    ctx.restore();
    if (i % 2 === 0) heart(ctx, x, y, r * 0.5, 0, `rgba(255,190,90,${(1 - p * 0.4) * 0.85 * a})`);
  }
  ctx.restore();
};

const peelSlime: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 6; i += 1) {
    const cx = w * ((i + 0.5) / 6);
    const bw = w * 0.07;
    const len = h * (0.16 + 0.1 * rnd(i + 3)) * (0.65 + 0.35 * Math.sin(t * 1.3 + i * 1.2));
    const g = ctx.createLinearGradient(cx - bw, 0, cx + bw, 0);
    g.addColorStop(0, `rgba(60,180,60,${0.85 * a})`);
    g.addColorStop(0.35, `rgba(150,255,110,${0.9 * a})`);
    g.addColorStop(1, `rgba(40,140,50,${0.85 * a})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    roundRectPath(ctx, cx - bw, -bw, bw * 2, len + bw, bw);
    ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${0.45 * a})`;
    ctx.beginPath();
    ctx.ellipse(cx - bw * 0.4, len * 0.45, bw * 0.18, len * 0.22, 0.1, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
};

const hurricaneGlow: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  paint(ctx, w, h, "rgba(8,14,40,1)", "multiply", 0.4 * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 6; i += 1) {
    const p = frac(t * 0.3 + i / 6);
    const r = m * (0.1 + p * 0.65);
    ctx.strokeStyle = `rgba(255,${140 + i * 15},80,${(1 - p) * 0.65 * a})`;
    ctx.lineWidth = Math.max(2, m * 0.02 * (1 - p * 0.5));
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r, t * 2 + i * 1.2, t * 2 + i * 1.2 + Math.PI * (1.1 + 0.2 * i));
    ctx.stroke();
  }
  orb(ctx, w, h, w / 2, h / 2, m * 0.3, [255, 190, 100], 0.4 * a);
  ctx.restore();
};

const glassShutter: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  paint(ctx, w, h, "#000000", "multiply", 0.55 * a);
  const cols = 6;
  const bw = w / cols;
  for (let i = 0; i < cols; i += 1) {
    const sx = Math.abs(Math.cos(t * 1.5 + i * 0.55));
    const gap = bw * (1 - sx) * 0.5;
    const x = i * bw + gap;
    put(ctx, src, i * bw, 0, bw, h, x, 0, bw * sx, h);
    ctx.save();
    reset(ctx);
    ctx.fillStyle = `rgba(220,240,255,${0.28 * a})`;
    ctx.fillRect(x, 0, Math.max(1, bw * sx * 0.06), h);
    ctx.restore();
  }
  orb(ctx, w, h, w * 0.5, h * 0.2, m * 0.5, [200, 230, 255], 0.2 * a);
};

/* ------------------------------------------------------------------ */
/* Effect drawings: Distortion and motion                              */
/* ------------------------------------------------------------------ */

const backgroundFit: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  put(ctx, src, 0, 0, w, h, -w * 0.05, -h * 0.05, w * 1.1, h * 1.1, 1, "source-over", `blur(${m * 0.025}px) brightness(${Math.round(100 - 50 * a)}%)`);
  const sc = 0.7 + 0.01 * Math.sin(t * 1.5);
  const cw = w * sc;
  const chh = h * sc;
  const x = (w - cw) / 2;
  const y = (h - chh) / 2;
  const r = m * 0.035;
  ctx.save();
  reset(ctx);
  ctx.beginPath();
  roundRectPath(ctx, x, y, cw, chh, r);
  ctx.clip();
  ctx.drawImage(src, 0, 0, w, h, x, y, cw, chh);
  ctx.restore();
  ctx.save();
  reset(ctx);
  ctx.strokeStyle = `rgba(255,255,255,${0.8 * a})`;
  ctx.lineWidth = Math.max(2, m * 0.006);
  ctx.beginPath();
  roundRectPath(ctx, x, y, cw, chh, r);
  ctx.stroke();
  ctx.restore();
};

const fourPointPan: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  putFrame(ctx, src, w, h, { scale: 1.17, x: Math.sin(t * 1.3) * w * 0.05, y: Math.sin(t * 1.7 + 1) * h * 0.05 });
};

const push3d: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  const p = frac(t / 2.6);
  putFrame(ctx, src, w, h, { scale: 1 + 0.18 * p });
  paint(ctx, w, h, grad(ctx, w, h, 90, [[0, "rgba(0,0,0,0.55)"], [0.2, "rgba(0,0,0,0)"], [0.8, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.55)"]]), "multiply", a);
};

const parallaxPop: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  const beat = frac(t / 1.1);
  const thump = Math.exp(-beat * 7);
  putFrame(ctx, src, w, h, { scale: 1 + 0.1 * thump });
  putFrame(ctx, src, w, h, { scale: 1.02 + 0.06 * thump, x: w * 0.02 * thump, y: h * 0.015 * thump, alpha: 0.3 * a, comp: "screen" });
};

const elasticZoom: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  const p = frac(t / 2.8);
  const wobble = Math.sin(p * Math.PI * 4) * Math.exp(-p * 3);
  putFrame(ctx, src, w, h, { scale: 1.06 + 0.16 * wobble, scaleX: 1 + 0.02 * Math.sin(t * 3.1), scaleY: 1 + 0.02 * Math.cos(t * 2.7) });
};

const wigglyZoom: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  putFrame(ctx, src, w, h, { scale: 1.07 + 0.055 * Math.sin(t * 8.5) + 0.03 * Math.sin(t * 13.1), rot: 0.025 * Math.sin(t * 7.3) });
};

const randomZoom: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  const slot = Math.floor(t * 4.5);
  const sc = 1 + 0.24 * rnd(slot + 3) * a;
  putFrame(ctx, src, w, h, { scale: sc, x: (rnd(slot + 7) - 0.5) * w * 0.05, y: (rnd(slot + 11) - 0.5) * h * 0.05 });
};

const zoomControl: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  const p = frac(t / 3);
  const eased = p < 0.8 ? p / 0.8 : 1 - (p - 0.8) / 0.2;
  putFrame(ctx, src, w, h, { scale: 1 + 0.3 * eased * a, x: Math.sin(t * 1.2) * w * 0.02 * eased });
  const inset = m * (0.06 + 0.08 * (1 - eased));
  const pad = m * 0.04;
  const arm = m * 0.06;
  ctx.save();
  reset(ctx);
  ctx.strokeStyle = `rgba(255,255,255,${0.8 * a})`;
  ctx.lineWidth = Math.max(2, m * 0.007);
  ctx.lineCap = "round";
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = sx > 0 ? pad : w - pad;
    const y = sy > 0 ? pad : h - pad;
    ctx.beginPath();
    ctx.moveTo(x + sx * arm, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * arm);
    ctx.stroke();
    const x2 = sx > 0 ? pad + inset : w - pad - inset;
    const y2 = sy > 0 ? pad + inset : h - pad - inset;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - sx * arm * 0.6, y2);
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2, y2 - sy * arm * 0.6);
    ctx.stroke();
  }
  ctx.restore();
};

const pullVibration: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  const slot = Math.floor(t * 18);
  putFrame(ctx, src, w, h, { scale: 1.06, x: (rnd(slot * 3 + 1) - 0.5) * w * 0.022 * a, y: (rnd(slot * 5 + 2) - 0.5) * h * 0.022 * a });
};

const countShake: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  const slot = Math.floor(t);
  const beat = frac(t);
  const hit = Math.exp(-beat * 6);
  putFrame(ctx, src, w, h, { scale: 1.08, x: (rnd(slot * 3 + 1) - 0.5) * w * 0.04 * hit * a, y: (rnd(slot * 5 + 2) - 0.5) * h * 0.04 * hit * a });
  paint(ctx, w, h, "#ffffff", "source-over", hit * 0.2 * a);
  ctx.save();
  reset(ctx);
  ctx.globalAlpha = clamp01((1 - beat * 1.5) * 0.85 * a);
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 ${m * 0.36}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = m * 0.03;
  ctx.fillText(String(3 - (slot % 3)), w / 2, h / 2);
  ctx.restore();
};

const unsteadySpam: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  const slot = Math.floor(t * 20);
  const dx = (rnd(slot * 3 + 1) - 0.5) * w * 0.05 * a;
  const dy = (rnd(slot * 7 + 2) - 0.5) * h * 0.04 * a;
  putFrame(ctx, src, w, h, { scale: 1.1, x: dx, y: dy });
  putFrame(ctx, src, w, h, { scale: 1.1, x: dx + w * 0.012, y: dy, alpha: 0.35 * a, comp: "screen" });
  putFrame(ctx, src, w, h, { scale: 1.1, x: dx - w * 0.012, y: dy, alpha: 0.35 * a, comp: "screen" });
};

const rapidShuffle: Render = (ctx, w, h, a, t) => {
  const slot = Math.floor(t * 11);
  warpRows(ctx, w, h, (_v, row) => (rnd(slot * 17 + row * 3.3) - 0.5) * 0.5 * a, 14);
};

const slotMatch: Render = (ctx, w, h, a, t) => {
  warpCols(ctx, w, h, (_u, col) => frac(t * 1.6 + col * 0.37), 9);
  orb(ctx, w, h, w / 2, h / 2, Math.max(w, h) * 0.5, [255, 220, 160], 0.12 * a);
};

const scrollPaste: Render = (ctx, w, h, a, t) => {
  roll(ctx, w, h, 0, -frac(t * 0.55));
  paint(ctx, w, h, "rgba(255,255,255,1)", "overlay", 0);
};

const waveDistortion: Render = (ctx, w, h, a, t) => {
  warpRows(ctx, w, h, (v) => Math.sin(v * Math.PI * 5 + t * 4.2) * 0.05 * a, 44);
};

const waveOfLove: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  warpRows(ctx, w, h, (v) => Math.sin(v * Math.PI * 4 + t * 3.4) * 0.035 * a, 40);
  paint(ctx, w, h, "rgba(255,120,170,1)", "soft-light", 0.25 * a);
  ctx.save();
  reset(ctx);
  for (let i = 0; i < 10; i += 1) {
    const p = frac(t * 0.2 + rnd(i + 3));
    heart(ctx, w * rnd(i + 9) + Math.sin(t * 1.4 + i) * w * 0.05, h * (1.05 - p * 1.1), m * 0.03, Math.sin(t + i) * 0.3, `rgba(255,100,150,${(1 - p * 0.5) * 0.8 * a})`);
  }
  ctx.restore();
};

const mutantWarp: Render = (ctx, w, h, a, t) => {
  warpRows(ctx, w, h, (v) => (Math.sin(v * Math.PI * 3 + t * 2.2) * 0.05 + Math.sin(v * Math.PI * 7 - t * 3.1) * 0.03) * a, 40);
  warpCols(ctx, w, h, (u) => Math.sin(u * Math.PI * 4 + t * 2.6) * 0.03 * a, 32);
};

const glassWarp: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  warpRows(ctx, w, h, (v, row) => (Math.floor(v * 6 + t * 0.8) % 2 === 0 ? 1 : -1) * (0.012 + 0.014 * Math.sin(t * 2 + row)) * a, 30);
  paint(ctx, w, h, grad(ctx, w, h, 60, [[0, "rgba(255,255,255,0)"], [0.45, "rgba(230,245,255,0.4)"], [0.55, "rgba(230,245,255,0.05)"], [1, "rgba(255,255,255,0)"]]), "screen", a);
  orb(ctx, w, h, w * 0.5, h * 0.25, m * 0.45, [200, 230, 255], 0.18 * a);
};

const swirlWarp: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  warpRows(ctx, w, h, (v) => Math.sin(v * Math.PI * 6 + t * 1.6) * 0.055 * a, 44);
  warpCols(ctx, w, h, (u) => Math.cos(u * Math.PI * 6 + t * 1.4) * 0.04 * a, 36);
  paint(ctx, w, h, grad(ctx, w, h, 140, [[0, "rgba(60,60,220,0.5)"], [1, "rgba(200,80,240,0.5)"]]), "soft-light", 0.4 * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  ctx.strokeStyle = `rgba(190,200,255,${0.35 * a})`;
  ctx.lineWidth = Math.max(1.5, m * 0.008);
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, m * (0.16 + i * 0.09), t * 1.5 + i, t * 1.5 + i + Math.PI * 1.3);
    ctx.stroke();
  }
  ctx.restore();
};

const fisheyeGraffiti: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  put(ctx, src, 0, 0, w, h, 0, 0, w, h);
  const cx = w / 2;
  const cy = h / 2;
  for (const [rr, sc] of [[m * 0.46, 1.5], [m * 0.28, 1.26], [m * 0.12, 1.1]] as [number, number][]) {
    ctx.save();
    reset(ctx);
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, TAU);
    ctx.clip();
    putFrame(ctx, src, w, h, { scale: sc });
    ctx.restore();
  }
  ctx.save();
  reset(ctx);
  const cols = ["#ff4b8b", "#ffd23f", "#3fc8ff", "#8cff5a", "#c07bff"];
  for (let i = 0; i < 9; i += 1) {
    const ang = (i / 9) * TAU + t * 0.3;
    ctx.fillStyle = cols[i % cols.length];
    ctx.globalAlpha = clamp01(0.7 * a);
    const bx = cx + Math.cos(ang) * m * (0.34 + 0.1 * rnd(i + 3));
    const by = cy + Math.sin(ang) * m * (0.34 + 0.1 * rnd(i + 5));
    for (let k = 0; k < 5; k += 1) {
      ctx.beginPath();
      ctx.arc(bx + (rnd(i * 5 + k) - 0.5) * m * 0.1, by + (rnd(i * 7 + k + 2) - 0.5) * m * 0.1, m * (0.008 + 0.016 * rnd(i + k)), 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
};

const phantomZoom: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  const p = frac(t / 1.6);
  for (let k = 3; k >= 1; k -= 1) {
    putFrame(ctx, src, w, h, { scale: 1 + 0.04 * k + 0.03 * p, alpha: (0.32 - k * 0.06) * a, comp: "screen" });
  }
  putFrame(ctx, src, w, h, { scale: 1 + 0.05 * p });
};

const cloneZoom: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  const p = 0.5 + 0.5 * Math.sin(t * 2.2);
  putFrame(ctx, src, w, h, { scale: 1.03 + 0.05 * p, x: w * 0.05 * (1 - p), alpha: 0.5 * a, comp: "screen" });
  putFrame(ctx, src, w, h, { scale: 1.02 + 0.05 * p });
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(0,0,0,0.35)"], [0.35, "rgba(0,0,0,0)"], [0.7, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.4)"]]), "multiply", a);
};

const colorGhosting: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  const off = (0.012 + 0.006 * Math.sin(t * 3.4)) * w * a;
  put(ctx, src, 0, 0, w, h, off, 0, w, h, 0.5 * a, "screen");
  put(ctx, src, 0, 0, w, h, -off, 0, w, h, 0.5 * a, "screen");
  put(ctx, src, 0, 0, w, h, 0, -off, w, h, 0.35 * a, "screen");
  paint(ctx, w, h, grad(ctx, w, h, 0, [[0, "rgba(255,40,90,0.4)"], [0.5, "rgba(0,0,0,0)"], [1, "rgba(40,150,255,0.4)"]]), "soft-light", a);
};

const delusion: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  paint(ctx, w, h, "rgba(10,6,30,1)", "multiply", 0.4 * a);
  putFrame(ctx, src, w, h, { scaleX: -1.06, scaleY: 1.06, rot: 0.05 * Math.sin(t * 1.2), alpha: 0.4 * a, comp: "screen" });
  putFrame(ctx, src, w, h, { scale: 1.04, rot: -0.04 * Math.sin(t * 1.2), alpha: 0.4 * a, comp: "screen" });
  putFrame(ctx, src, w, h, { scale: 1 + 0.03 * Math.sin(t * 1.7) });
  paint(ctx, w, h, grad(ctx, w, h, 130, [[0, "rgba(150,80,255,0.45)"], [1, "rgba(60,200,255,0.45)"]]), "soft-light", 0.5 * a);
};

const revolvePhone: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  const sx = Math.cos(t * 2.1);
  paint(ctx, w, h, "rgba(4,5,10,1)", "source-over", 0.8 * a);
  putFrame(ctx, src, w, h, { scaleX: Math.max(0.07, Math.abs(sx)) * 0.92, scaleY: 0.92, filter: `brightness(${Math.round(55 + 45 * Math.abs(sx))}%)` });
  if (Math.abs(sx) < 0.2) orb(ctx, w, h, w / 2, h / 2, Math.min(w, h) * 0.35, [255, 255, 255], (0.2 - Math.abs(sx)) * 2 * a);
};

const swingIn: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  const rot = Math.sin(t * 2.3) * 0.22 * a;
  paint(ctx, w, h, "rgba(3,4,8,1)", "source-over", 0.65 * a);
  putFrame(ctx, src, w, h, { rot, scale: 1.14, y: Math.abs(rot) * h * 0.16 });
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(0,0,0,0.5)"], [0.3, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0)"]]), "multiply", a);
};

const stampCollage: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  paint(ctx, w, h, "rgba(14,12,10,1)", "source-over", 0.85 * a);
  const cols = 3;
  const rows = 2;
  const pad = m * 0.025;
  const cw = (w - pad * (cols + 1)) / cols;
  const chh = (h - pad * (rows + 1)) / rows;
  for (let i = 0; i < cols * rows; i += 1) {
    const x = pad + (i % cols) * (cw + pad) + cw / 2;
    const y = pad + Math.floor(i / cols) * (chh + pad) + chh / 2;
    const tilt = (rnd(i + 3) - 0.5) * 0.14;
    ctx.save();
    reset(ctx);
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.fillStyle = "#f4f0e6";
    ctx.fillRect(-cw / 2 - pad * 0.5, -chh / 2 - pad * 0.5, cw + pad, chh + pad);
    ctx.beginPath();
    ctx.rect(-cw / 2, -chh / 2, cw, chh);
    ctx.clip();
    ctx.drawImage(src, 0, 0, w, h, -cw / 2, -chh / 2, cw, chh);
    ctx.restore();
  }
  orb(ctx, w, h, w / 2, h / 2, Math.max(w, h) * 0.4, [255, 230, 190], 0.14 * Math.sin(t * 1.6 + 1) * a + 0.1 * a);
};

const multiScreens: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  paint(ctx, w, h, "rgba(4,5,8,1)", "source-over", 0.9 * a);
  const gap = m * 0.035;
  const cw = (w - gap * 3) / 2;
  const chh = (h - gap * 3) / 2;
  for (let i = 0; i < 4; i += 1) {
    const x = gap + (i % 2) * (cw + gap);
    const y = gap + Math.floor(i / 2) * (chh + gap);
    ctx.save();
    reset(ctx);
    ctx.beginPath();
    roundRectPath(ctx, x, y, cw, chh, m * 0.025);
    ctx.clip();
    const pulse = 1 + 0.02 * Math.sin(t * 2 + i);
    ctx.translate(x + cw / 2, y + chh / 2);
    ctx.scale(pulse, pulse);
    ctx.drawImage(src, 0, 0, w, h, -cw / 2, -chh / 2, cw, chh);
    ctx.restore();
  }
};

const dynamicPanes: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  paint(ctx, w, h, "rgba(4,5,8,1)", "source-over", 0.85 * a);
  const panes = 3;
  const pw = w / panes;
  const gap = Math.min(w, h) * 0.012;
  for (let i = 0; i < panes; i += 1) {
    const x = i * pw;
    const shift = Math.sin(t * 1.5 + i * 2.1) * pw * 0.45 * a;
    ctx.save();
    reset(ctx);
    ctx.beginPath();
    ctx.rect(x + gap, 0, pw - gap * 2, h);
    ctx.clip();
    ctx.drawImage(src, 0, 0, w, h, shift, 0, w, h);
    ctx.restore();
  }
};

const parallaxBars: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  paint(ctx, w, h, "rgba(4,5,8,1)", "source-over", 0.8 * a);
  const bars = 6;
  const bh = h / bars;
  const gap = m * 0.012;
  for (let i = 0; i < bars; i += 1) {
    const shift = Math.sin(t * 1.7 + i * 1.1) * w * 0.12 * a;
    ctx.save();
    reset(ctx);
    ctx.beginPath();
    roundRectPath(ctx, 0, i * bh + gap, w, bh - gap * 2, gap);
    ctx.clip();
    ctx.drawImage(src, 0, 0, w, h, shift, 0, w, h);
    ctx.restore();
  }
};

const panelOscillation: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  paint(ctx, w, h, "rgba(6,6,10,1)", "source-over", 0.88 * a);
  const cols = 3;
  const rows = 4;
  const cw = w / cols;
  const chh = h / rows;
  for (let i = 0; i < cols * rows; i += 1) {
    const x = (i % cols) * cw;
    const y = Math.floor(i / cols) * chh;
    const sy = Math.cos(t * 2.2 + i * 0.6);
    if (Math.abs(sy) < 0.08) continue;
    ctx.save();
    reset(ctx);
    ctx.translate(x + cw / 2, y + chh / 2);
    ctx.scale(0.94, 0.94 * Math.abs(sy));
    ctx.drawImage(src, i * cw, y, cw, chh, -cw / 2, -chh / 2, cw, chh);
    ctx.restore();
  }
};

const tileWave: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  paint(ctx, w, h, "rgba(4,5,8,1)", "source-over", 0.8 * a);
  const cols = 4;
  const rows = 4;
  const cw = w / cols;
  const chh = h / rows;
  const gap = Math.min(w, h) * 0.007;
  for (let i = 0; i < cols * rows; i += 1) {
    const cx = i % cols;
    const cy = Math.floor(i / cols);
    const x = cx * cw;
    const y = cy * chh;
    const dy = Math.sin(t * 2.4 + cx * 0.9 + cy * 0.6) * chh * 0.09 * a;
    ctx.save();
    reset(ctx);
    ctx.beginPath();
    roundRectPath(ctx, x + gap, y + gap + dy, cw - gap * 2, chh - gap * 2, gap);
    ctx.clip();
    ctx.drawImage(src, x, y, cw, chh, x, y + dy, cw, chh);
    ctx.restore();
  }
};

const gridShuffle: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  paint(ctx, w, h, "rgba(4,5,8,1)", "source-over", 0.85 * a);
  const cols = 3;
  const rows = 3;
  const cw = w / cols;
  const chh = h / rows;
  const slot = Math.floor(t * 4);
  const gap = m * 0.008;
  for (let i = 0; i < cols * rows; i += 1) {
    const dest = (i * 5 + slot * 4) % (cols * rows);
    const sx = (i % cols) * cw;
    const sy = Math.floor(i / cols) * chh;
    const dx = (dest % cols) * cw;
    const dy = Math.floor(dest / cols) * chh;
    ctx.save();
    reset(ctx);
    ctx.beginPath();
    roundRectPath(ctx, dx + gap, dy + gap, cw - gap * 2, chh - gap * 2, gap);
    ctx.clip();
    ctx.drawImage(src, sx, sy, cw, chh, dx, dy, cw, chh);
    ctx.restore();
  }
};

const unfoldEffect: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  if (!src) return;
  paint(ctx, w, h, "rgba(4,5,8,1)", "source-over", 0.88 * a);
  const rows = 12;
  const bh = h / rows;
  const opening = frac(t / 2.6);
  for (let i = 0; i < rows; i += 1) {
    const dist = Math.abs(i - (rows - 1) / 2) / (rows / 2);
    const local = clamp01(opening * 1.7 - dist * 0.7);
    if (local <= 0.02) continue;
    const sh = bh * local;
    const y = i * bh + (bh - sh) / 2;
    put(ctx, src, 0, y, w, sh, 0, y, w, sh);
  }
  orb(ctx, w, h, w / 2, h / 2, Math.min(w, h) * 0.4, [255, 255, 255], (1 - opening) * 0.3 * a);
};

const thermalSplit: Render = (ctx, w, h, a, t) => {
  const split = 0.5 + 0.26 * Math.sin(t * 1.3);
  const m = Math.min(w, h);
  ctx.save();
  reset(ctx);
  ctx.beginPath();
  ctx.rect(0, 0, w * split, h);
  ctx.clip();
  const g = ctx.createLinearGradient(0, h, w * split, 0);
  g.addColorStop(0, "rgba(20,20,120,0.9)");
  g.addColorStop(0.35, "rgba(200,40,180,0.85)");
  g.addColorStop(0.7, "rgba(255,120,40,0.85)");
  g.addColorStop(1, "rgba(255,235,120,0.85)");
  paint(ctx, w, h, g, "color", a);
  paint(ctx, w, h, g, "overlay", 0.35 * a);
  ctx.restore();
  const x = w * split;
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = `rgba(255,255,255,${0.85 * a})`;
  ctx.fillRect(x - Math.max(1, m * 0.004), 0, Math.max(2, m * 0.008), h);
  ctx.fillStyle = `rgba(0,230,240,${0.5 * a})`;
  ctx.fillRect(x - m * 0.02, 0, m * 0.01, h);
  ctx.fillRect(x + m * 0.01, 0, m * 0.01, h);
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* Effect drawings: Retro and glitch                                   */
/* ------------------------------------------------------------------ */

const scanlineGlitch: Render = (ctx, w, h, a, t) => {
  const src = snapshot(ctx, w, h, 1);
  const slot = Math.floor(t * 10);
  if (src) {
    for (let k = 0; k < 4; k += 1) {
      const y = h * rnd(slot + k * 3.1 + 1);
      const bh = h * (0.02 + 0.05 * rnd(slot + k * 7.3 + 2));
      const dx = (rnd(slot + k * 11.7 + 3) - 0.5) * w * 0.1 * a;
      put(ctx, src, 0, y, w, bh, dx, y, w, bh);
      put(ctx, src, 0, y, w, bh, dx - Math.sign(dx || 1) * w, y, w, bh);
    }
    put(ctx, src, 0, 0, w, h, w * 0.006, 0, w, h, 0.3 * a, "screen");
    put(ctx, src, 0, 0, w, h, -w * 0.006, 0, w, h, 0.3 * a, "screen");
  }
  ctx.save();
  reset(ctx);
  ctx.fillStyle = `rgba(0,0,0,${0.24 * a})`;
  for (let y = 0; y < h; y += Math.max(3, h / 150)) ctx.fillRect(0, y, w, 1.2);
  ctx.restore();
};

const obviousStatic: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const slot = Math.floor(t * 20);
  paint(ctx, w, h, "rgba(0,0,0,1)", "multiply", 0.15 * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "overlay";
  const s = Math.max(2, m * 0.014);
  for (let i = 0; i < 420; i += 1) {
    const v = rnd(slot * 31 + i * 3.7);
    ctx.fillStyle = v > 0.5 ? `rgba(255,255,255,${(v - 0.5) * 1.2 * a})` : `rgba(0,0,0,${(0.5 - v) * 1.2 * a})`;
    ctx.fillRect(rnd(slot * 7 + i * 13.1) * w, rnd(slot * 11 + i * 17.3) * h, s, s);
  }
  ctx.restore();
  const y = frac(t * 0.4) * h;
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  const g = ctx.createLinearGradient(0, y, 0, y + h * 0.08);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.5, `rgba(255,255,255,${0.25 * a})`);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, y, w, h * 0.08);
  ctx.restore();
};

const retroNoise: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const slot = Math.floor(t * 16);
  paint(ctx, w, h, "rgba(255,170,90,1)", "soft-light", 0.32 * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "overlay";
  const s = Math.max(2, m * 0.012);
  for (let i = 0; i < 200; i += 1) {
    const v = rnd(slot * 23 + i * 2.9);
    ctx.fillStyle = v > 0.5 ? `rgba(255,255,255,${(v - 0.5) * 1.1 * a})` : `rgba(0,0,0,${(0.5 - v) * 1.1 * a})`;
    ctx.fillRect(rnd(slot * 5 + i * 9.7) * w, rnd(slot * 13 + i * 15.1) * h, s, s);
  }
  ctx.restore();
  const y = frac(t * 0.22) * 1.2 * h - h * 0.1;
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  const g = ctx.createLinearGradient(0, y, 0, y + h * 0.07);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.5, `rgba(255,240,220,${0.3 * a})`);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, y, w, h * 0.07);
  ctx.restore();
  ctx.save();
  reset(ctx);
  ctx.fillStyle = `rgba(0,0,0,${0.16 * a})`;
  for (let yy = 0; yy < h; yy += Math.max(3, h / 130)) ctx.fillRect(0, yy, w, 1.1);
  ctx.restore();
};

const blurryRecorder: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  blurFrame(ctx, w, h, m * 0.0035);
  ctx.save();
  reset(ctx);
  const pad = m * 0.045;
  const arm = m * 0.07;
  ctx.strokeStyle = `rgba(255,255,255,${0.8 * a})`;
  ctx.lineWidth = Math.max(1.5, m * 0.006);
  ctx.lineCap = "round";
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = sx > 0 ? pad : w - pad;
    const y = sy > 0 ? pad : h - pad;
    ctx.beginPath();
    ctx.moveTo(x + sx * arm, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * arm);
    ctx.stroke();
  }
  const blink = frac(t * 1.1) < 0.6;
  ctx.font = `700 ${Math.round(m * 0.05)}px ui-monospace, Consolas, monospace`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const ty = pad + m * 0.07;
  if (blink) {
    ctx.fillStyle = `rgba(255,70,70,${0.95 * a})`;
    ctx.beginPath();
    ctx.arc(pad + m * 0.03, ty, m * 0.017, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = `rgba(255,255,255,${0.88 * a})`;
  ctx.fillText("REC", pad + m * 0.06, ty);
  ctx.textAlign = "right";
  const mm = String(Math.floor(t / 60)).padStart(2, "0");
  const ss = String(Math.floor(t % 60)).padStart(2, "0");
  ctx.fillText(`${mm}:${ss}`, w - pad, ty);
  ctx.restore();
  const by = frac(t * 0.35) * h;
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = `rgba(255,255,255,${0.16 * a})`;
  ctx.fillRect(0, by, w, h * 0.02);
  ctx.restore();
};

const dystoGrunge: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const slot = Math.floor(t * 12);
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(90,70,40,0.6)"], [1, "rgba(25,18,10,0.9)"]]), "soft-light", a);
  paint(ctx, w, h, "rgba(70,52,28,1)", "multiply", 0.4 * a);
  ctx.save();
  reset(ctx);
  ctx.globalCompositeOperation = "overlay";
  const s = Math.max(2, m * 0.01);
  for (let i = 0; i < 320; i += 1) {
    const v = rnd(slot * 19 + i * 3.1);
    ctx.fillStyle = v > 0.55 ? `rgba(255,245,225,${(v - 0.55) * 1.3 * a})` : `rgba(0,0,0,${(0.55 - v) * 1.5 * a})`;
    ctx.fillRect(rnd(slot * 3 + i * 7.3) * w, rnd(slot * 9 + i * 11.9) * h, s * (1 + rnd(i + 2) * 2), s);
  }
  ctx.globalCompositeOperation = "screen";
  ctx.strokeStyle = `rgba(235,225,205,${0.22 * a})`;
  ctx.lineWidth = Math.max(1, m * 0.002);
  for (let k = 0; k < 5; k += 1) {
    const x = w * rnd(slot * 5 + k * 7.7 + 1);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rnd(slot + k) - 0.5) * w * 0.04, h);
    ctx.stroke();
  }
  ctx.restore();
  paint(ctx, w, h, grad(ctx, w, h, 180, [[0, "rgba(0,0,0,0)"], [0.6, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.55)"]]), "multiply", a);
};

const pixelDrift: Render = (ctx, w, h, a, t) => {
  const m = Math.min(w, h);
  const slot = Math.floor(t * 8);
  pixelate(ctx, w, h, Math.max(4, m / (26 - 8 * a)));
  roll(ctx, w, h, (rnd(slot + 3) - 0.5) * 0.05 * a, (rnd(slot + 7) - 0.5) * 0.03 * a);
  if (rnd(slot + 11) > 0.5) paint(ctx, w, h, "rgba(120,220,255,1)", "soft-light", 0.2 * a);
};

type FxDef = { id: string; label: string; group: ClipFxGroupId; draw: Render | null };

const DEFS: FxDef[] = [
  // The four original effects draw in clipwright-preview.ts.
  { id: "grain", label: "Film grain", group: "retro", draw: null },
  { id: "vhs", label: "VHS", group: "retro", draw: null },
  { id: "glitch", label: "Glitch", group: "retro", draw: null },
  { id: "leak", label: "Light leak", group: "light", draw: null },

  // Light
  { id: "light-fall", label: "Light Fall", group: "light", draw: lightFall },
  { id: "night-target", label: "Night Target", group: "light", draw: nightTarget },
  { id: "dazzling-burn", label: "Dazzling Burn", group: "light", draw: dazzlingBurn },
  { id: "shutter-flash", label: "Shutter Flash", group: "light", draw: shutterFlash },
  { id: "reel-burn", label: "Reel Burn", group: "light", draw: reelBurn },
  { id: "optical-glare", label: "Optical Glare", group: "light", draw: opticalGlare },
  { id: "radial-glow", label: "Radial Glow", group: "light", draw: radialGlow },
  { id: "backdrop-shine", label: "Backdrop Shine", group: "light", draw: backdropShine },
  { id: "firework-open", label: "Firework Open", group: "light", draw: fireworkOpen },
  { id: "firework-zoom", label: "Firework Zoom", group: "light", draw: fireworkZoom },
  { id: "shooting-rays", label: "Shooting Rays", group: "light", draw: shootingRays },
  { id: "projector-zoom", label: "Projector Zoom", group: "light", draw: projectorZoom },
  { id: "glow-ring-swirl", label: "Glow Ring Swirl", group: "light", draw: glowRingSwirl },
  { id: "candle-glow", label: "Candle Glow", group: "light", draw: candleGlow },
  { id: "light-sensation", label: "Light Sensation", group: "light", draw: lightSensation },
  { id: "flash-3", label: "Flash 3", group: "light", draw: flash3 },
  { id: "gold-rays", label: "Gold Rays", group: "light", draw: goldRays },
  { id: "center-burn", label: "Center Burn", group: "light", draw: centerBurn },
  { id: "ice-breaker", label: "Ice Breaker", group: "light", draw: iceBreaker },
  { id: "ghost-blast", label: "Ghost Blast", group: "light", draw: ghostBlast },
  { id: "heartbeat-echo", label: "Heartbeat Echo", group: "light", draw: heartbeatEcho },
  { id: "play-pendulum", label: "Play Pendulum", group: "light", draw: playPendulum },
  { id: "windmill-pulse", label: "Windmill Pulse", group: "light", draw: windmillPulse },
  { id: "clock-wipe", label: "Clock Wipe", group: "light", draw: clockWipe },
  { id: "comet-crossfire", label: "Comet Crossfire", group: "light", draw: cometCrossfire },
  { id: "lightning", label: "Lightning", group: "light", draw: lightning },
  { id: "lightning-surge", label: "Lightning Surge", group: "light", draw: lightningSurge },
  { id: "chasing-lights", label: "Chasing Lights", group: "light", draw: chasingLights },
  { id: "razor-flash", label: "Razor Flash", group: "light", draw: razorFlash },
  { id: "disco-flash", label: "Disco Flash", group: "light", draw: discoFlash },
  { id: "disco-rays", label: "Disco Rays", group: "light", draw: discoRays },
  { id: "neon-bpulse", label: "Neon B-Pulse", group: "light", draw: neonBPulse },
  { id: "film-leak", label: "Film Light Leak", group: "light", draw: filmLeak },
  { id: "floating", label: "Floating", group: "light", draw: floating },

  // Colour
  { id: "cold-shadows", label: "Cold Shadows", group: "color", draw: coldShadows },
  { id: "deep-fade", label: "Deep Fade", group: "color", draw: deepFade },
  { id: "blue-velvet", label: "Blue Velvet", group: "color", draw: blueVelvet },
  { id: "indigo-yellow", label: "Indigo Yellow", group: "color", draw: indigoYellow },
  { id: "dual-tone-error", label: "Dual-Tone Error", group: "color", draw: dualToneError },
  { id: "duotone-swap", label: "Duotone Swap", group: "color", draw: duotoneSwap },
  { id: "neon-sweep", label: "Neon Sweep", group: "color", draw: neonSweep },
  { id: "neon-kwave", label: "Neon K-Wave", group: "color", draw: neonKWave },
  { id: "neon-wipe", label: "Neon Wipe", group: "color", draw: neonWipe },
  { id: "neon-warp", label: "Neon Warp", group: "color", draw: neonWarp },
  { id: "stray-neon", label: "Stray Neon", group: "color", draw: strayNeon },
  { id: "pink-band", label: "Pink Band", group: "color", draw: pinkBand },
  { id: "pink-blur", label: "Pink Blur", group: "color", draw: pinkBlur },
  { id: "cmyk-pump", label: "CMYK Pump", group: "color", draw: cmykPump },
  { id: "shimmer", label: "Shimmer", group: "color", draw: shimmer },
  { id: "golden-reflection", label: "Golden Reflection", group: "color", draw: goldenReflection },
  { id: "peach-sparkle", label: "Peach Sparkle", group: "color", draw: peachSparkle },
  { id: "emerald-spike", label: "Emerald Spike", group: "color", draw: emeraldSpike },
  { id: "cyberpunk-cyan", label: "Cyberpunk Cyan", group: "color", draw: cyberpunkCyan },
  { id: "electric-magenta", label: "Electric Magenta", group: "color", draw: electricMagenta },
  { id: "electric", label: "Electric", group: "color", draw: electric },
  { id: "inverted-sense", label: "Inverted Sense", group: "color", draw: invertedSense },
  { id: "quantum-figure", label: "Quantum Figure", group: "color", draw: quantumFigure },
  { id: "blood-cells", label: "Blood Cells", group: "color", draw: bloodCells },
  { id: "fluid-grain", label: "Fluid Grain", group: "color", draw: fluidGrain },
  { id: "retro-twinkles", label: "Retro Twinkles", group: "color", draw: retroTwinkles },
  { id: "rainbow-aurora", label: "Rainbow Aurora", group: "color", draw: rainbowAurora },
  { id: "holo-spin", label: "Holo Spin", group: "color", draw: holoSpin },
  { id: "prism-wave", label: "Prism Wave", group: "color", draw: prismWave },
  { id: "glass-texture", label: "Glass Texture", group: "color", draw: glassTexture },

  // Particles
  { id: "dust-spill", label: "Dust Spill", group: "particles", draw: dustSpill },
  { id: "wipe-snow-in", label: "Wipe Snow-In", group: "particles", draw: wipeSnowIn },
  { id: "trickling-rain", label: "Trickling Rain", group: "particles", draw: tricklingRain },
  { id: "night-rainfall", label: "Night Rainfall", group: "particles", draw: nightRainfall },
  { id: "flying-petals", label: "Flying Petals", group: "particles", draw: flyingPetals },
  { id: "flaky-butterfly", label: "Flaky Butterfly", group: "particles", draw: flakyButterfly },
  { id: "butterfly-soul", label: "Butterfly Soul", group: "particles", draw: butterflySoul },
  { id: "heartbreak", label: "Heartbreak", group: "particles", draw: heartbreak },
  { id: "arrow-hearts", label: "Arrow Hearts", group: "particles", draw: arrowHearts },
  { id: "heart-spit", label: "Heart Spit", group: "particles", draw: heartSpit },
  { id: "bubble-burst", label: "Bubble Burst", group: "particles", draw: bubbleBurst },
  { id: "pink-glitter", label: "Pink Glitter", group: "particles", draw: pinkGlitter },
  { id: "crystal-glints", label: "Crystal Glints", group: "particles", draw: crystalGlints },
  { id: "sparkly-animation", label: "Sparkly Animation", group: "particles", draw: sparklyAnimation },
  { id: "paper-starfall", label: "Paper Starfall", group: "particles", draw: paperStarfall },
  { id: "star-flip", label: "Star Flip", group: "particles", draw: starFlip },
  { id: "strawberry-star", label: "Strawberry Star", group: "particles", draw: strawberryStar },
  { id: "stars-orbit", label: "Stars Orbit", group: "particles", draw: starsOrbit },
  { id: "gummies", label: "Gummies", group: "particles", draw: gummies },
  { id: "pastel-doodles", label: "Pastel Doodles", group: "particles", draw: pastelDoodles },
  { id: "paper-planes", label: "Paper Planes", group: "particles", draw: paperPlanes },
  { id: "paper-pop", label: "Paper Pop", group: "particles", draw: paperPop },
  { id: "rainbow-sticker", label: "Rainbow Sticker", group: "particles", draw: rainbowSticker },
  { id: "bats", label: "Bats", group: "particles", draw: bats },
  { id: "black-spider", label: "Black Spider", group: "particles", draw: blackSpider },
  { id: "pinky-spider", label: "Pinky Spider", group: "particles", draw: pinkySpider },
  { id: "flying-lion", label: "Flying Lion", group: "particles", draw: flyingLion },
  { id: "chrome-fish", label: "Chrome Fish", group: "particles", draw: chromeFish },
  { id: "soccer-fiesta", label: "Soccer Fiesta", group: "particles", draw: soccerFiesta },
  { id: "dandelion-disco", label: "Dandelion Disco", group: "particles", draw: dandelionDisco },
  { id: "flakes-jitter", label: "Flakes Jitter", group: "particles", draw: flakesJitter },
  { id: "shadow-smoke", label: "Shadow Smoke", group: "particles", draw: shadowSmoke },
  { id: "in-the-clouds", label: "In the Clouds", group: "particles", draw: inTheClouds },
  { id: "pixel-spread", label: "Pixel Spread", group: "particles", draw: pixelSpread },
  { id: "blue-sorcery", label: "Blue Sorcery", group: "particles", draw: blueSorcery },
  { id: "pile-together", label: "Pile Together", group: "particles", draw: pileTogether },
  { id: "popup-flow", label: "Popup Flow", group: "particles", draw: popupFlow },
  { id: "brown-burst", label: "Brown Burst", group: "particles", draw: brownBurst },
  { id: "star-3", label: "Star 3", group: "particles", draw: star3 },
  { id: "gold-rings", label: "Gold Rings", group: "particles", draw: goldRings },

  // Patterns
  { id: "neon-grid-scan", label: "Neon Grid Scan", group: "pattern", draw: neonGridScan },
  { id: "pink-grid-rave", label: "Pink Grid Rave", group: "pattern", draw: pinkGridRave },
  { id: "walkway", label: "Walkway", group: "pattern", draw: walkway },
  { id: "tape-scroll", label: "Tape Scroll", group: "pattern", draw: tapeScroll },
  { id: "blinds-shift", label: "Blinds Shift", group: "pattern", draw: blindsShift },
  { id: "panel-grid-hop", label: "Panel Grid Hop", group: "pattern", draw: panelGridHop },
  { id: "grid-strobe", label: "Grid Strobe", group: "pattern", draw: gridStrobe },
  { id: "trippy-loom", label: "Trippy Loom", group: "pattern", draw: trippyLoom },
  { id: "hypno-entrance", label: "Hypno Entrance", group: "pattern", draw: hypnoEntrance },
  { id: "spider-sense", label: "Spider Sense", group: "pattern", draw: spiderSense },
  { id: "charcoal-circle", label: "Charcoal Circle", group: "pattern", draw: charcoalCircle },
  { id: "photo-away", label: "Photo Away", group: "pattern", draw: photoAway },
  { id: "polaroid-hover", label: "Polaroid Hover", group: "pattern", draw: polaroidHover },
  { id: "love-border", label: "Love Border", group: "pattern", draw: loveBorder },
  { id: "warning-signal", label: "Warning Signal", group: "pattern", draw: warningSignal },
  { id: "xglass-array", label: "X Glass Array", group: "pattern", draw: xglassArray },
  { id: "quirky-vr", label: "Quirky VR", group: "pattern", draw: quirkyVr },
  { id: "select-next", label: "Select Next", group: "pattern", draw: selectNext },
  { id: "frozen-crystal", label: "Frozen Crystal", group: "pattern", draw: frozenCrystal },
  { id: "peel-slime", label: "Peel Slime", group: "pattern", draw: peelSlime },
  { id: "hurricane-glow", label: "Hurricane Glow", group: "pattern", draw: hurricaneGlow },
  { id: "glass-shutter", label: "Glass Shutter", group: "pattern", draw: glassShutter },

  // Distortion and motion
  { id: "background-fit", label: "Background Fit", group: "distort", draw: backgroundFit },
  { id: "four-point-pan", label: "4-Point Pan", group: "distort", draw: fourPointPan },
  { id: "3d-push-in", label: "3D Push In", group: "distort", draw: push3d },
  { id: "parallax-pop", label: "Parallax Pop", group: "distort", draw: parallaxPop },
  { id: "elastic-zoom", label: "Elastic Zoom", group: "distort", draw: elasticZoom },
  { id: "wiggly-zoom", label: "Wiggly Zoom", group: "distort", draw: wigglyZoom },
  { id: "random-zoom", label: "Random Zoom", group: "distort", draw: randomZoom },
  { id: "zoom-control", label: "Zoom Control", group: "distort", draw: zoomControl },
  { id: "pull-vibration", label: "Pull Vibration", group: "distort", draw: pullVibration },
  { id: "count-shake", label: "Count Shake", group: "distort", draw: countShake },
  { id: "unsteady-spam", label: "Unsteady Spam", group: "distort", draw: unsteadySpam },
  { id: "rapid-shuffle", label: "Rapid Shuffle", group: "distort", draw: rapidShuffle },
  { id: "slot-match", label: "Slot Match", group: "distort", draw: slotMatch },
  { id: "scroll-paste", label: "Scroll & Paste", group: "distort", draw: scrollPaste },
  { id: "wave-distortion", label: "Wave Distortion", group: "distort", draw: waveDistortion },
  { id: "wave-of-love", label: "Wave of Love", group: "distort", draw: waveOfLove },
  { id: "mutant-warp", label: "Mutant Warp", group: "distort", draw: mutantWarp },
  { id: "glass-warp", label: "Glass Warp", group: "distort", draw: glassWarp },
  { id: "swirl-warp", label: "Swirl Warp", group: "distort", draw: swirlWarp },
  { id: "fisheye-graffiti", label: "Fisheye Graffiti", group: "distort", draw: fisheyeGraffiti },
  { id: "phantom-zoom", label: "Phantom Zoom", group: "distort", draw: phantomZoom },
  { id: "clone-zoom", label: "Clone Zoom", group: "distort", draw: cloneZoom },
  { id: "color-ghosting", label: "Color Ghosting", group: "distort", draw: colorGhosting },
  { id: "delusion", label: "Delusion", group: "distort", draw: delusion },
  { id: "revolve-phone", label: "Revolve Phone", group: "distort", draw: revolvePhone },
  { id: "swing-in", label: "Swing In", group: "distort", draw: swingIn },
  { id: "stamp-collage", label: "Stamp Collage", group: "distort", draw: stampCollage },
  { id: "multi-screens", label: "Multi Screens", group: "distort", draw: multiScreens },
  { id: "dynamic-panes", label: "Dynamic Panes", group: "distort", draw: dynamicPanes },
  { id: "parallax-bars", label: "Parallax Bars", group: "distort", draw: parallaxBars },
  { id: "panel-oscillation", label: "Panel Oscillation", group: "distort", draw: panelOscillation },
  { id: "tile-wave", label: "Tile Wave", group: "distort", draw: tileWave },
  { id: "grid-shuffle", label: "Grid Shuffle", group: "distort", draw: gridShuffle },
  { id: "unfold-effect", label: "Unfold Effect", group: "distort", draw: unfoldEffect },
  { id: "thermal-split", label: "Thermal Split", group: "distort", draw: thermalSplit },

  // Retro and glitch
  { id: "scanline-glitch", label: "Scanline Glitch", group: "retro", draw: scanlineGlitch },
  { id: "obvious-static", label: "Obvious Static", group: "retro", draw: obviousStatic },
  { id: "retro-noise", label: "Retro Noise", group: "retro", draw: retroNoise },
  { id: "blurry-recorder", label: "Blurry Recorder", group: "retro", draw: blurryRecorder },
  { id: "dysto-grunge", label: "Dysto-Grunge", group: "retro", draw: dystoGrunge },
  { id: "pixel-drift", label: "Pixel Drift", group: "retro", draw: pixelDrift },

  // Extra motion and overlay effects
  {
    id: "dizzy-defocus",
    label: "Dizzy Defocus",
    group: "distort",
    draw: (ctx, w, h, a, t) => {
      const src = snapshot(ctx, w, h, 1);
      if (!src) return;
      const px = Math.min(w, h) * (0.012 + 0.014 * (0.5 + 0.5 * Math.sin(t * 2.2))) * a;
      putFrame(ctx, src, w, h, { rot: Math.sin(t * 1.3) * 0.05 * a, scale: 1.08, filter: `blur(${px}px)` });
    },
  },
  {
    id: "offset-blur",
    label: "Offset Blur",
    group: "distort",
    draw: (ctx, w, h, a, t) => {
      const src = snapshot(ctx, w, h, 1);
      if (!src) return;
      const ang = t * 1.4;
      const off = Math.min(w, h) * 0.03 * a;
      putFrame(ctx, src, w, h, { x: Math.cos(ang) * off, y: Math.sin(ang) * off, scale: 1.04, filter: `blur(${Math.min(w, h) * 0.014}px)`, comp: "screen", alpha: 0.6 });
      putFrame(ctx, src, w, h, { x: -Math.cos(ang) * off, y: -Math.sin(ang) * off, scale: 1.04, filter: `blur(${Math.min(w, h) * 0.01}px)`, alpha: 0.6 });
    },
  },
  {
    id: "glow-flip",
    label: "Glow Flip",
    group: "distort",
    draw: (ctx, w, h, a, t) => {
      const src = snapshot(ctx, w, h, 1);
      if (!src) return;
      const flip = Math.cos(t * 1.7);
      paint(ctx, w, h, "rgba(4,5,10,1)", "source-over", 0.75 * a);
      putFrame(ctx, src, w, h, { scaleY: Math.max(0.06, Math.abs(flip)) * 0.94, scaleX: 0.94, filter: `blur(${Math.min(w, h) * 0.012 * (1 - Math.abs(flip))}px)` });
      orb(ctx, w, h, w / 2, h / 2, Math.min(w, h) * 0.45, [140, 225, 255], (1 - Math.abs(flip)) * 0.55 * a);
    },
  },
  {
    id: "shadow-bounce",
    label: "Shadow Bounce",
    group: "distort",
    draw: (ctx, w, h, a, t) => {
      const src = snapshot(ctx, w, h, 1);
      if (!src) return;
      const bob = Math.abs(Math.sin(t * 2.2));
      paint(ctx, w, h, "rgba(6,6,10,1)", "source-over", 0.5 * a);
      ctx.save();
      reset(ctx);
      ctx.fillStyle = `rgba(0,0,0,${0.5 * a})`;
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.93, w * (0.3 - bob * 0.08), h * 0.035, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
      putFrame(ctx, src, w, h, { scale: 0.86 + 0.03 * bob, y: -h * 0.1 * bob });
    },
  },
  {
    id: "warp-dance",
    label: "Warp Dance",
    group: "distort",
    draw: (ctx, w, h, a, t) => {
      warpRows(ctx, w, h, (v, row) => (Math.sin(v * Math.PI * 4 + t * 5.2) * 0.05 + Math.sin(v * Math.PI * 9 - t * 3.4 + row * 0.4) * 0.025) * a, 40);
      paint(ctx, w, h, grad(ctx, w, h, (t * 50) % 140 + 20, [[0, "rgba(255,120,190,0.4)"], [0.5, "rgba(110,230,255,0.4)"], [1, "rgba(255,215,100,0.4)"]]), "soft-light", 0.5 * a);
    },
  },
  {
    id: "cardiac-pulse",
    label: "Cardiac Pulse",
    group: "light",
    draw: (ctx, w, h, a, t) => {
      const m = Math.min(w, h);
      const beat = frac(t / 0.8);
      const hit = Math.exp(-beat * 8);
      paint(ctx, w, h, "rgba(20,4,10,1)", "multiply", 0.4 * a);
      orb(ctx, w, h, w * 0.2, h * 0.5, m * (0.3 + 0.1 * hit), [255, 70, 100], (0.25 + 0.3 * hit) * a);
      const x0 = 0;
      const x1 = w * frac(t * 0.5) * 1.6 - w * 0.1;
      ctx.save();
      reset(ctx);
      ctx.globalCompositeOperation = "screen";
      ctx.strokeStyle = `rgba(255,120,140,${0.85 * a})`;
      ctx.lineWidth = Math.max(1.5, m * 0.006);
      ctx.lineJoin = "round";
      ctx.shadowColor = "rgba(255,80,110,0.9)";
      ctx.shadowBlur = m * 0.02;
      ctx.beginPath();
      ctx.moveTo(x0, h * 0.55);
      const seg = w / 6;
      for (let i = 0; i < 6; i += 1) {
        const bx = i * seg;
        if (bx > x1) break;
        ctx.lineTo(bx + seg * 0.35, h * 0.55);
        ctx.lineTo(bx + seg * 0.45, h * 0.47);
        ctx.lineTo(bx + seg * 0.55, h * 0.62);
        ctx.lineTo(bx + seg * 0.65, h * 0.4);
        ctx.lineTo(bx + seg * 0.75, h * 0.58);
        ctx.lineTo(bx + seg * 0.85, h * 0.55);
        ctx.lineTo(bx + seg, h * 0.55);
      }
      ctx.stroke();
      ctx.restore();
    },
  },
  {
    id: "video-player",
    label: "Video Player",
    group: "pattern",
    draw: (ctx, w, h, a, t) => {
      const m = Math.min(w, h);
      const pad = m * 0.05;
      ctx.save();
      reset(ctx);
      const shade = ctx.createLinearGradient(0, h - h * 0.22, 0, h);
      shade.addColorStop(0, "rgba(0,0,0,0)");
      shade.addColorStop(1, `rgba(0,0,0,${0.7 * a})`);
      ctx.fillStyle = shade;
      ctx.fillRect(0, h - h * 0.22, w, h * 0.22);
      const barY = h - pad;
      ctx.fillStyle = `rgba(255,255,255,${0.3 * a})`;
      ctx.fillRect(pad, barY, w - pad * 2, Math.max(2, m * 0.008));
      const p = frac(t / 4);
      ctx.fillStyle = `rgba(44,224,230,${0.95 * a})`;
      ctx.fillRect(pad, barY, (w - pad * 2) * p, Math.max(2, m * 0.008));
      ctx.beginPath();
      ctx.arc(pad + (w - pad * 2) * p, barY + Math.max(1, m * 0.004), m * 0.016, 0, TAU);
      ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${0.86 * a})`;
      ctx.font = `600 ${Math.round(m * 0.042)}px ui-monospace, Consolas, monospace`;
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillText(`${String(Math.floor(t / 60)).padStart(2, "0")}:${String(Math.floor(t % 60)).padStart(2, "0")} / 00:${String(Math.max(1, Math.round(t + 6)) % 60).padStart(2, "0")}`, pad, barY - m * 0.06);
      ctx.translate(w / 2, h * 0.46);
      const tr = m * (0.075 + 0.01 * Math.sin(t * 3));
      ctx.fillStyle = `rgba(0,0,0,${0.35 * a})`;
      ctx.beginPath();
      ctx.arc(0, 0, tr, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${0.8 * a})`;
      ctx.lineWidth = Math.max(1.5, m * 0.005);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${0.9 * a})`;
      ctx.beginPath();
      ctx.moveTo(-tr * 0.25, -tr * 0.36);
      ctx.lineTo(tr * 0.42, 0);
      ctx.lineTo(-tr * 0.25, tr * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },
  },
  {
    id: "watercolor-drop",
    label: "Watercolor Drop",
    group: "color",
    draw: (ctx, w, h, a, t) => {
      const m = Math.min(w, h);
      const cols: RGB[] = [[255, 120, 170], [110, 200, 255], [255, 210, 110], [150, 240, 170], [180, 140, 255]];
      paint(ctx, w, h, "rgba(250,244,235,1)", "soft-light", 0.25 * a);
      ctx.save();
      reset(ctx);
      for (let i = 0; i < 7; i += 1) {
        const p = frac(t * 0.18 + rnd(i + 3));
        const c = cols[i % cols.length];
        const cx = w * rnd(i + 11);
        const cy = h * rnd(i + 17);
        const r = m * (0.03 + 0.22 * (1 - (1 - p) * (1 - p)));
        orb(ctx, w, h, cx, cy, r, c, (1 - p) * 0.5 * a, "source-over");
        ctx.strokeStyle = rgba(c, (1 - p) * 0.5 * a);
        ctx.lineWidth = Math.max(1, m * 0.004);
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.86, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    },
  },
  {
    id: "indigo-connect",
    label: "Indigo Connect",
    group: "color",
    draw: (ctx, w, h, a, t) => {
      const m = Math.min(w, h);
      paint(ctx, w, h, "rgba(40,30,150,1)", "color", 0.75 * a);
      paint(ctx, w, h, "rgba(20,14,80,1)", "multiply", 0.35 * a);
      ctx.save();
      reset(ctx);
      ctx.globalCompositeOperation = "screen";
      const pts: [number, number][] = [];
      for (let i = 0; i < 12; i += 1) {
        pts.push([w * (0.1 + 0.8 * rnd(i + 3)) + Math.sin(t * 0.8 + i) * w * 0.02, h * (0.1 + 0.8 * rnd(i + 9)) + Math.cos(t * 0.9 + i) * h * 0.02]);
      }
      ctx.strokeStyle = `rgba(150,170,255,${0.45 * a})`;
      ctx.lineWidth = Math.max(1, m * 0.003);
      for (let i = 0; i < pts.length; i += 1) {
        for (let j = i + 1; j < pts.length; j += 1) {
          if (rnd(i * 17 + j * 5) < 0.72) continue;
          ctx.beginPath();
          ctx.moveTo(pts[i][0], pts[i][1]);
          ctx.lineTo(pts[j][0], pts[j][1]);
          ctx.stroke();
        }
        orb(ctx, w, h, pts[i][0], pts[i][1], m * 0.05, [170, 190, 255], 0.7 * a);
      }
      ctx.restore();
    },
  },
  {
    id: "laser-segments",
    label: "Laser Segments",
    group: "light",
    draw: (ctx, w, h, a, t) => {
      const m = Math.min(w, h);
      const cols: RGB[] = [[255, 70, 90], [70, 225, 255], [180, 120, 255], [255, 210, 80], [120, 255, 150]];
      paint(ctx, w, h, "rgba(4,4,12,1)", "multiply", 0.5 * a);
      ctx.save();
      reset(ctx);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (let i = 0; i < 9; i += 1) {
        const c = cols[i % cols.length];
        const ang = (i / 9) * TAU + t * 0.8;
        const r1 = m * (0.06 + 0.1 * (0.5 + 0.5 * Math.sin(t * 2 + i)));
        const r2 = r1 + m * (0.16 + 0.2 * rnd(i + 3));
        ctx.shadowColor = rgba(c, 0.9);
        ctx.shadowBlur = m * 0.025;
        ctx.strokeStyle = rgba(c, 0.85 * a);
        ctx.lineWidth = Math.max(1.5, m * 0.008);
        ctx.beginPath();
        ctx.moveTo(w / 2 + Math.cos(ang) * r1, h / 2 + Math.sin(ang) * r1);
        ctx.lineTo(w / 2 + Math.cos(ang) * r2, h / 2 + Math.sin(ang) * r2);
        ctx.stroke();
      }
      ctx.restore();
    },
  },
  {
    id: "star-brush-wipe",
    label: "Star Brush Wipe",
    group: "light",
    draw: (ctx, w, h, a, t) => {
      const m = Math.min(w, h);
      const p = frac(t / 2.2);
      const x = -w * 0.15 + p * w * 1.3;
      const g = ctx.createLinearGradient(x - w * 0.15, 0, x + w * 0.15, 0);
      g.addColorStop(0, "rgba(255,220,150,0)");
      g.addColorStop(0.5, `rgba(255,235,180,${0.6 * a})`);
      g.addColorStop(1, "rgba(255,220,150,0)");
      ctx.save();
      reset(ctx);
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = g;
      ctx.fillRect(x - w * 0.15, 0, w * 0.3, h);
      for (let i = 0; i < 16; i += 1) {
        const sy = frac(rnd(i + 4) + p) * h;
        const sx = x + (rnd(i + 9) - 0.5) * w * 0.12;
        twinkle(ctx, sx, sy, m * (0.02 + 0.025 * rnd(i + 2)), t * 2 + i, `rgba(255,245,210,${Math.sin(p * Math.PI) * 0.95 * a})`, "rgba(255,200,100,0.95)");
      }
      ctx.restore();
    },
  },
  {
    id: "crayon-cam",
    label: "Crayon Cam",
    group: "pattern",
    draw: (ctx, w, h, a, t) => {
      const m = Math.min(w, h);
      const cols = ["#ff6b6b", "#ffb347", "#ffe45e", "#5fd08a", "#5bb8ff", "#c48bff"];
      ctx.save();
      reset(ctx);
      ctx.globalCompositeOperation = "source-over";
      ctx.lineCap = "round";
      const pad = m * 0.035;
      const step = w / 22;
      for (let pass = 0; pass < 2; pass += 1) {
        cols.forEach((c, k) => {
          if (k % 3 !== pass) return;
          ctx.strokeStyle = c;
          ctx.globalAlpha = clamp01(0.8 * a);
          ctx.lineWidth = Math.max(2, m * 0.012);
          for (const [edge, hor] of [[pad, true], [h - pad, true], [pad, false], [w - pad, false]] as [number, boolean][]) {
            ctx.beginPath();
            const len = hor ? w : h;
            for (let d = 0; d <= len; d += step) {
              const jx = (rnd(d * 0.07 + k * 3 + pass) - 0.5) * m * 0.02;
              const jy = (rnd(d * 0.09 + k * 7 + pass) - 0.5) * m * 0.02;
              if (hor) {
                const fx = d;
                const fy = edge + jy;
                if (d === 0) ctx.moveTo(fx, fy);
                else ctx.lineTo(fx, fy + (rnd(d + k) - 0.5) * m * 0.012);
              } else {
                const fx = edge + jx;
                const fy = d;
                if (d === 0) ctx.moveTo(fx, fy);
                else ctx.lineTo(fx + (rnd(d + k + 2) - 0.5) * m * 0.012, fy);
              }
            }
            ctx.stroke();
          }
        });
      }
      ctx.restore();
      paint(ctx, w, h, "rgba(255,250,235,1)", "soft-light", 0.16 * a);
    },
  },
];

export const CLIP_FX: { id: string; label: string; group: ClipFxGroupId }[] = [
  { id: "", label: "None", group: "light" },
  ...DEFS.map((entry) => ({ id: entry.id, label: entry.label, group: entry.group })),
];

const FX_RENDER = new Map<string, Render | null>(DEFS.map((entry) => [entry.id, entry.draw]));

/** True for an empty value or any effect id in the catalogue. */
export function isClipFxId(value: unknown): value is string {
  return typeof value === "string" && (value === "" || FX_RENDER.has(value));
}

/** Draws one picture effect over the frame that is already on the canvas. */
export function drawClipFx(ctx: Ctx, id: string, w: number, h: number, amount: number, time: number): void {
  const draw = FX_RENDER.get(id);
  if (!draw || amount <= 0.001 || w <= 0 || h <= 0) return;
  ctx.save();
  reset(ctx);
  try {
    draw(ctx, w, h, clamp01(amount), time);
  } finally {
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/* Library thumbnails                                                   */
/* ------------------------------------------------------------------ */

/**
 * Draws the small demo picture that sits behind each effect thumbnail in
 * the asset library. The bright sky, sun, dark hills and figure give every
 * effect colours and shapes to work on.
 */
export function drawFxThumbBase(ctx: Ctx, w: number, h: number): void {
  ctx.save();
  reset(ctx);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#12235c");
  sky.addColorStop(0.42, "#7b2f86");
  sky.addColorStop(0.74, "#ff6f4a");
  sky.addColorStop(1, "#ffd27a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const sx = w * 0.66;
  const sy = h * 0.46;
  const sr = Math.min(w, h) * 0.17;
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 3.2);
  glow.addColorStop(0, "rgba(255,236,170,0.95)");
  glow.addColorStop(0.35, "rgba(255,180,90,0.45)");
  glow.addColorStop(1, "rgba(255,150,80,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(sx - sr * 3.2, sy - sr * 3.2, sr * 6.4, sr * 6.4);
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, TAU);
  ctx.fillStyle = "#fff2c0";
  ctx.fill();

  const cloud = (cx: number, cy: number, s: number) => {
    ctx.fillStyle = "rgba(255,214,214,0.55)";
    ctx.beginPath();
    ctx.ellipse(cx, cy, s * 1.5, s * 0.5, 0, 0, TAU);
    ctx.ellipse(cx - s * 0.6, cy - s * 0.28, s * 0.7, s * 0.42, 0, 0, TAU);
    ctx.ellipse(cx + s * 0.55, cy - s * 0.2, s * 0.6, s * 0.36, 0, 0, TAU);
    ctx.fill();
  };
  cloud(w * 0.22, h * 0.26, h * 0.11);
  cloud(w * 0.46, h * 0.16, h * 0.08);

  const hill = (baseY: number, amp: number, phase: number, fill: string) => {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i <= 40; i += 1) {
      const x = (i / 40) * w;
      ctx.lineTo(x, baseY + Math.sin(i * 0.32 + phase) * amp + Math.sin(i * 0.11 + phase * 2) * amp * 0.6);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  hill(h * 0.74, h * 0.06, 0.4, "#3a1f63");
  hill(h * 0.84, h * 0.05, 2.1, "#1c1040");

  // A figure on the hill, looking at the sun.
  const fx = w * 0.26;
  const fy = h * 0.8;
  const fs = h * 0.3;
  ctx.fillStyle = "#0d0820";
  ctx.beginPath();
  ctx.arc(fx, fy - fs * 0.62, fs * 0.15, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(fx - fs * 0.2, fy + fs * 0.25);
  ctx.quadraticCurveTo(fx - fs * 0.2, fy - fs * 0.42, fx, fy - fs * 0.44);
  ctx.quadraticCurveTo(fx + fs * 0.2, fy - fs * 0.42, fx + fs * 0.2, fy + fs * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Lightweight versions of the four effects that the preview draws itself, for the library thumbnails. */
function legacyThumb(ctx: Ctx, id: string, w: number, h: number, a: number, t: number): void {
  if (id === "grain") {
    const slot = Math.floor(t * 12);
    const s = Math.max(1, Math.min(w, h) * 0.018);
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = clamp01(0.75 * a);
    for (let i = 0; i < 700; i += 1) {
      const x = rnd(i * 3.17 + slot * 17.3) * w;
      const y = rnd(i * 5.31 + slot * 9.7) * h;
      const v = rnd(i * 7.91 + slot * 3.1) > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, s, s);
    }
    return;
  }
  if (id === "vhs") {
    ctx.fillStyle = `rgba(0,0,0,${0.26 * a})`;
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.4);
    const bandY = ((t * 0.3) % 1.3) * h - h * 0.1;
    const band = ctx.createLinearGradient(0, bandY, 0, bandY + h * 0.12);
    band.addColorStop(0, "rgba(255,255,255,0)");
    band.addColorStop(0.5, `rgba(255,255,255,${0.32 * a})`);
    band.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = band;
    ctx.fillRect(0, bandY, w, h * 0.12);
    ctx.fillStyle = `rgba(70,225,255,${0.45 * a})`;
    ctx.fillRect(w * 0.04, h * 0.86, w * 0.22, Math.max(1.5, h * 0.035));
    ctx.fillStyle = `rgba(255,70,150,${0.45 * a})`;
    ctx.fillRect(w * 0.72, h * 0.86, w * 0.24, Math.max(1.5, h * 0.035));
    return;
  }
  if (id === "leak") {
    const cx = w * (0.18 + 0.12 * Math.sin(t * 0.8));
    const cy = h * 0.14;
    const radius = Math.max(w, h) * 0.9;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    g.addColorStop(0, `rgba(255,170,70,${0.7 * a})`);
    g.addColorStop(0.45, `rgba(255,96,90,${0.3 * a})`);
    g.addColorStop(1, "rgba(255,96,90,0)");
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  if (id === "glitch") {
    const slot = Math.floor(t * 9);
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 5; i += 1) {
      const r = rnd((slot + 1) * (i + 2) * 12.9898);
      const y = h * rnd((slot + i + 1) * 7.233);
      const bh = Math.max(2, h * (0.03 + r * 0.07));
      ctx.fillStyle = i % 2 ? `rgba(0,240,255,${0.55 * a})` : `rgba(255,40,160,${0.55 * a})`;
      ctx.fillRect(w * (r * 0.5), y, w * (0.35 + r * 0.6), bh);
    }
  }
}

const LEGACY_THUMB = new Set(["grain", "vhs", "leak", "glitch"]);

/**
 * Draws one picture effect onto a library thumbnail. Unknown ids and "" draw
 * nothing. The four legacy effects use a small stand-in that matches what the
 * preview draws.
 */
export function drawFxThumb(ctx: Ctx, id: string, w: number, h: number, amount: number, time: number): void {
  if (!id || w <= 0 || h <= 0) return;
  if (FX_RENDER.get(id)) {
    drawClipFx(ctx, id, w, h, amount, time);
    return;
  }
  if (!LEGACY_THUMB.has(id)) return;
  ctx.save();
  reset(ctx);
  try {
    legacyThumb(ctx, id, w, h, clamp01(amount), time);
  } finally {
    ctx.restore();
  }
}
