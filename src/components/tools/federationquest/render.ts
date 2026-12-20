/**
 * Federation Quest — canvas renderer. Draws the 12 level skies, terrain,
 * Nova, enemies, pickups, timed beams, hostile orbs, the level bosses with
 * their health bar, the galaxy commanders and the goal beacon from the run
 * state. Logical canvas: 832 x 544.
 */

import {
  BEAM_STYLE,
  BOSSES,
  LEVELS_PER_WORLD,
  PHYS,
  PICKUPS,
  T,
  TILE,
  VIEW_H,
  VIEW_W,
  WEAPONS,
  type BossKind,
  type PickupKind,
  type ThemeDef,
} from "@/lib/federationquest/content";
import { tileAtLevel, themeForLevelData } from "@/lib/federationquest/levels";
import { beamLit, bossBox, bossCenterY, visibleRange, type EnemyState, type PlayerState, type RunState } from "@/lib/federationquest/engine";

const SCALE = 2;
const TAU = Math.PI * 2;

export type DrawOptions = {
  /** Turn off screen shake and loose weather motion. */
  calm?: boolean;
};

/* --------------------------------- helpers -------------------------------- */

const rgbCache = new Map<string, string | null>();

function hexA(hex: string, alpha: number): string {
  let rgb = rgbCache.get(hex);
  if (rgb === undefined) {
    const clean = hex.replace("#", "");
    const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
    const num = parseInt(full, 16);
    rgb = Number.isFinite(num) ? `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}` : null;
    rgbCache.set(hex, rgb);
  }
  return rgb ? `rgba(${rgb}, ${alpha})` : `rgba(255,255,255,${alpha})`;
}

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, TAU);
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU);
}

function ellipseRot(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot: number): void {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU);
}

function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - ry);
  ctx.lineTo(x + rx, y);
  ctx.lineTo(x, y + ry);
  ctx.lineTo(x - rx, y);
  ctx.closePath();
}

function starPath(ctx: CanvasRenderingContext2D, x: number, y: number, spikes: number, outer: number, inner: number, rot = 0): void {
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rot + (i * Math.PI) / spikes - Math.PI / 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

const glowSprites = new Map<string, HTMLCanvasElement>();

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, alpha = 0.5): void {
  if (radius <= 0 || alpha <= 0) return;
  if (typeof document !== "undefined") {
    let sprite = glowSprites.get(color);
    if (!sprite) {
      sprite = document.createElement("canvas");
      sprite.width = 128;
      sprite.height = 128;
      const g2 = sprite.getContext("2d");
      if (g2) {
        const grad = g2.createRadialGradient(64, 64, 0, 64, 64, 64);
        grad.addColorStop(0, hexA(color, 1));
        grad.addColorStop(0.4, hexA(color, 0.5));
        grad.addColorStop(1, hexA(color, 0));
        g2.fillStyle = grad;
        g2.fillRect(0, 0, 128, 128);
      }
      glowSprites.set(color, sprite);
    }
    if (sprite) {
      const prev = ctx.globalAlpha;
      ctx.globalAlpha = prev * clamp(alpha, 0, 1);
      ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
      ctx.globalAlpha = prev;
      return;
    }
  }
  const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
  grad.addColorStop(0, hexA(color, alpha));
  grad.addColorStop(1, hexA(color, 0));
  ctx.fillStyle = grad;
  circle(ctx, x, y, radius);
  ctx.fill();
}

/* ------------------------------- backgrounds ------------------------------- */

function drawHills(
  ctx: CanvasRenderingContext2D,
  offset: number,
  baseY: number,
  amp: number,
  freq: number,
  color: string,
  alpha = 1
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-10, VIEW_H);
  for (let x = -10; x <= VIEW_W + 10; x += 8) {
    const y = baseY + Math.sin((x + offset) * freq) * amp + Math.sin((x + offset) * freq * 2.3 + 1.7) * amp * 0.45;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW_W + 10, VIEW_H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawStars(ctx: CanvasRenderingContext2D, w: ThemeDef, cam: number, time: number, calm: boolean): void {
  const span = VIEW_W + 140;
  for (let i = 0; i < 96; i++) {
    const depth = 0.35 + hash(i * 2.7) * 0.65;
    let x = (hash(i * 3.1 + 1) * span - cam * 0.07 * depth) % span;
    if (x < 0) x += span;
    x -= 70;
    const y = hash(i * 7.7 + 2) * VIEW_H * 0.72;
    const tw = calm ? 1 : 0.72 + 0.28 * Math.sin(time * (1.2 + hash(i) * 2) + i);
    const a = clamp(w.starAlpha * (0.35 + 0.65 * hash(i * 11 + 3)) * tw, 0, 1);
    const r = 0.7 + hash(i * 5.3) * 1.5;
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
    circle(ctx, x, y, r);
    ctx.fill();
    if (hash(i * 9.1) > 0.9) {
      ctx.strokeStyle = `rgba(255,255,255,${(a * 0.7).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - r * 3, y);
      ctx.lineTo(x + r * 3, y);
      ctx.moveTo(x, y - r * 3);
      ctx.lineTo(x, y + r * 3);
      ctx.stroke();
    }
  }
}

function drawSkyBody(ctx: CanvasRenderingContext2D, w: ThemeDef, cam: number, time: number, calm: boolean): void {
  const x = VIEW_W * 0.77 - cam * 0.02;
  const y = 118 + (calm ? 0 : Math.sin(time * 0.25) * 3);
  const r = 58;
  glow(ctx, x, y, r * 3.4, w.sunGlow, 0.3);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.closePath();
  ctx.fillStyle = w.sun;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = hexA(w.sunGlow, 0.45);
  ellipse(ctx, x - r * 0.35, y - r * 0.3, r * 0.9, r * 0.42);
  ctx.fill();
  ctx.fillStyle = hexA(w.accent2, 0.22);
  ellipse(ctx, x + r * 0.4, y + r * 0.35, r * 0.8, r * 0.3);
  ctx.fill();
  ctx.strokeStyle = hexA(w.sunGlow, 0.4);
  ctx.lineWidth = 5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(x, y + (i - 1) * 18, r * 1.05, r * 0.24, -0.22, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
  // Soft planetary ring.
  ctx.save();
  ctx.strokeStyle = hexA(w.sunGlow, 0.32);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 1.55, r * 0.36, -0.24, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** Jagged alien crystal spires along the horizon. */
function drawSpires(
  ctx: CanvasRenderingContext2D,
  offset: number,
  baseY: number,
  height: number,
  color: string,
  alpha: number,
  seed: number
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  const spacing = 104;
  const base = Math.floor(offset / spacing);
  const count = Math.ceil(VIEW_W / spacing) + 2;
  for (let i = -1; i < count; i++) {
    const k = base + i;
    const x = k * spacing - offset + (hash(k * 2.3 + seed) - 0.5) * 46;
    const h = height * (0.4 + hash(k * 7.3 + seed) * 0.8);
    const w = 24 + hash(k * 3.1 + seed) * 34;
    const lean = (hash(k * 5.7 + seed) - 0.5) * 26;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, baseY + 90);
    ctx.lineTo(x - w * 0.24, baseY);
    ctx.lineTo(x + lean, baseY - h);
    ctx.lineTo(x + w * 0.3, baseY - h * 0.32);
    ctx.lineTo(x + w / 2, baseY + 90);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * The alien sky shared by every world: a second moon, the broken arc of a
 * dead planet and drifting floating rock islands with glowing crystals.
 */
function drawAlienSky(ctx: CanvasRenderingContext2D, w: ThemeDef, cam: number, time: number, calm: boolean): void {
  // Small moon.
  const mx = VIEW_W * 0.16 - cam * 0.025;
  const my = 148 + (calm ? 0 : Math.sin(time * 0.3) * 2);
  glow(ctx, mx, my, 58, w.accent2, 0.22);
  circle(ctx, mx, my, 22);
  ctx.fillStyle = hexA(w.sun, 0.55);
  ctx.fill();
  ctx.fillStyle = hexA(w.far, 0.35);
  circle(ctx, mx - 7, my - 6, 5);
  ctx.fill();
  circle(ctx, mx + 8, my + 5, 4);
  ctx.fill();
  circle(ctx, mx + 2, my - 11, 2.5);
  ctx.fill();

  // Broken planet arc low on the horizon.
  const bx = VIEW_W * 0.3 - cam * 0.04;
  const by = 430;
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.beginPath();
  ctx.arc(bx, by, 132, Math.PI * 1.08, Math.PI * 1.92);
  ctx.closePath();
  ctx.fillStyle = w.far;
  ctx.fill();
  ctx.restore();

  // Floating rock islands in two drifting parallax layers.
  for (let layer = 0; layer < 2; layer++) {
    const speed = layer === 0 ? 0.07 : 0.15;
    const color = layer === 0 ? w.far2 : w.near;
    const spacing = 190 + layer * 44;
    const offset = cam * speed + layer * 110;
    const base = Math.floor(offset / spacing);
    const count = Math.ceil(VIEW_W / spacing) + 2;
    for (let i = -1; i < count; i++) {
      const k = base + i;
      const seed = k * 17.3 + layer * 53.1 + 9;
      if (hash(seed) < 0.25) continue;
      const x = k * spacing - offset + hash(seed + 0.3) * 60;
      const bob = calm ? 0 : Math.sin(time * (0.25 + hash(seed + 2) * 0.35) + k + layer) * 6;
      const y = 112 + hash(seed + 1) * 244 + bob;
      const rw = 22 + hash(seed + 3) * 46;
      const rh = 11 + hash(seed + 4) * 18;
      // Rock body.
      ctx.fillStyle = hexA(color, layer === 0 ? 0.72 : 0.9);
      ctx.beginPath();
      ctx.moveTo(x - rw, y);
      ctx.lineTo(x - rw * 0.72, y - rh * 0.75);
      ctx.lineTo(x - rw * 0.15, y - rh);
      ctx.lineTo(x + rw * 0.5, y - rh * 0.8);
      ctx.lineTo(x + rw, y - rh * 0.1);
      ctx.lineTo(x + rw * 0.55, y + rh * 0.65);
      ctx.lineTo(x - rw * 0.1, y + rh);
      ctx.lineTo(x - rw * 0.7, y + rh * 0.5);
      ctx.closePath();
      ctx.fill();
      // Lit top rim.
      ctx.fillStyle = hexA(w.glow, layer === 0 ? 0.25 : 0.42);
      ctx.beginPath();
      ctx.moveTo(x - rw * 0.72, y - rh * 0.75);
      ctx.lineTo(x - rw * 0.15, y - rh);
      ctx.lineTo(x + rw * 0.5, y - rh * 0.8);
      ctx.lineTo(x + rw * 0.2, y - rh * 0.52);
      ctx.lineTo(x - rw * 0.4, y - rh * 0.58);
      ctx.closePath();
      ctx.fill();
      // Glowing crystal.
      if (hash(seed + 5) > 0.4) {
        glow(ctx, x + rw * 0.1, y - rh - 7, 14, w.accent, 0.4);
        diamond(ctx, x + rw * 0.1, y - rh - 8, 3.5, 8);
        ctx.fillStyle = hexA(w.accent, 0.82);
        ctx.fill();
      }
    }
  }
}

function drawBackground(ctx: CanvasRenderingContext2D, g: RunState, w: ThemeDef, time: number, calm: boolean): void {
  const cam = g.cameraX;
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, w.skyTop);
  sky.addColorStop(0.56, w.skyMid);
  sky.addColorStop(1, w.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  drawStars(ctx, w, cam, time, calm);
  drawSkyBody(ctx, w, cam, time, calm);
  drawAlienSky(ctx, w, cam, time, calm);

  drawHills(ctx, cam * 0.12, 372, 56, 0.0052, w.far, 0.92);
  drawHills(ctx, cam * 0.22 + 220, 418, 44, 0.0074, w.far2, 0.95);
  drawSpires(ctx, cam * 0.28 + 30, 494, 116, w.near, 0.55, 4);
  drawHills(ctx, cam * 0.36 + 80, 472, 32, 0.0112, w.near, 1);
  drawSpires(ctx, cam * 0.42 + 90, 522, 88, w.near2, 0.85, 11);

  // Soft horizon haze behind the play field.
  const haze = ctx.createLinearGradient(0, 330, 0, VIEW_H);
  haze.addColorStop(0, hexA(w.skyBottom, 0));
  haze.addColorStop(1, hexA(w.skyTop, 0.5));
  ctx.fillStyle = haze;
  ctx.fillRect(0, 330, VIEW_W, VIEW_H - 330);
}

/* ---------------------------------- tiles ---------------------------------- */

function drawTiles(ctx: CanvasRenderingContext2D, g: RunState, w: ThemeDef): void {
  const { x0, x1 } = visibleRange(g);
  const lv = g.level;
  for (let ty = 0; ty < lv.rows; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const t = tileAtLevel(lv, tx, ty);
      if (t === T.EMPTY) continue;
      const x = tx * TILE;
      const y = ty * TILE;
      if (t === T.GROUND) {
        ctx.fillStyle = w.ground;
        ctx.fillRect(x, y, TILE, TILE);
        const above = tileAtLevel(lv, tx, ty - 1);
        const open = above !== T.GROUND && above !== T.BLOCK;
        ctx.fillStyle = hexA(w.groundDark, 0.42);
        const h1 = hash(tx * 3.1 + ty * 7.7);
        ctx.fillRect(x + 4 + h1 * 16, y + 13 + hash(tx + ty * 5.3) * 12, 5, 3);
        if (h1 > 0.62) ctx.fillRect(x + 20 - h1 * 8, y + 22, 3, 2);
        if (open) {
          ctx.fillStyle = w.groundDark;
          ctx.fillRect(x, y + 7, TILE, 2);
          ctx.fillStyle = w.groundTop;
          ctx.fillRect(x, y, TILE, 7);
          ctx.fillStyle = w.groundEdge;
          ctx.fillRect(x, y, TILE, 2);
          // Small glowing pebbles on the surface.
          const peb = hash(tx * 9.3 + 2);
          if (peb > 0.55) {
            ctx.fillStyle = hexA(w.groundEdge, 0.6);
            ctx.fillRect(x + 5 + peb * 12, y - 2, 4, 3);
            ctx.fillRect(x + 15 + peb * 6, y - 1, 3, 2);
          }
        }
      } else if (t === T.BLOCK) {
        rr(ctx, x + 1, y + 1, TILE - 2, TILE - 2, 5);
        ctx.fillStyle = w.block;
        ctx.fill();
        rr(ctx, x + 1, y + 1, TILE - 2, 9, 4);
        ctx.fillStyle = w.blockTop;
        ctx.fill();
        ctx.fillStyle = hexA(w.blockDark, 0.9);
        ctx.fillRect(x + 3, y + TILE - 7, TILE - 6, 4);
        ctx.strokeStyle = hexA(w.blockTop, 0.35);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + 7, y + 14);
        ctx.lineTo(x + TILE - 7, y + 14);
        ctx.stroke();
        ctx.fillStyle = hexA(w.blockTop, 0.75);
        circle(ctx, x + 8, y + 20, 1.6);
        ctx.fill();
        circle(ctx, x + TILE - 8, y + 20, 1.6);
        ctx.fill();
      } else if (t === T.PLATFORM) {
        rr(ctx, x, y + 2, TILE, 10, 5);
        ctx.fillStyle = w.plat;
        ctx.fill();
        rr(ctx, x + 1, y + 2, TILE - 2, 4, 2);
        ctx.fillStyle = w.platTop;
        ctx.fill();
        ctx.fillStyle = hexA(w.platTop, 0.9);
        circle(ctx, x + TILE / 2, y + 9, 1.6);
        ctx.fill();
        if (hash(tx * 5.7) > 0.35) glow(ctx, x + TILE / 2, y + 8, 12, w.glow, 0.22);
      } else if (t === T.ROCK) {
        // Alien floating rock: dark stone with a lit crust and glowing crystals.
        const below = tileAtLevel(lv, tx, ty + 1);
        const above = tileAtLevel(lv, tx, ty - 1);
        const left = tileAtLevel(lv, tx - 1, ty);
        const right = tileAtLevel(lv, tx + 1, ty);
        const openTop = above !== T.ROCK;
        const openLeft = left !== T.ROCK;
        const openRight = right !== T.ROCK;
        const openBottom = below !== T.ROCK;
        const inset = 1.5 + hash(tx * 7.1 + ty * 3.3) * 2.5;
        const grad = ctx.createLinearGradient(0, y, 0, y + TILE);
        grad.addColorStop(0, w.block);
        grad.addColorStop(1, w.blockDark);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x + (openLeft ? inset + 1 : 0), y + (openTop ? 1 : 0));
        ctx.lineTo(x + TILE - (openRight ? inset + 1 : 0), y + (openTop ? 1 : 0));
        ctx.lineTo(x + TILE - (openRight ? inset * 1.6 : 0), y + TILE - (openBottom ? 8 : 0));
        ctx.lineTo(x + TILE * 0.5, y + TILE - (openBottom ? 1 : 0));
        ctx.lineTo(x + (openLeft ? inset * 1.6 : 0), y + TILE - (openBottom ? 8 : 0));
        ctx.closePath();
        ctx.fill();
        if (openBottom) {
          ctx.fillStyle = hexA(w.groundDark, 0.5);
          ctx.beginPath();
          ctx.moveTo(x + inset * 1.6, y + TILE - 9);
          ctx.lineTo(x + TILE * 0.5, y + TILE - 2);
          ctx.lineTo(x + TILE - inset * 1.6, y + TILE - 9);
          ctx.lineTo(x + TILE * 0.5, y + TILE - 6);
          ctx.closePath();
          ctx.fill();
        }
        if (openTop) {
          ctx.fillStyle = w.blockTop;
          ctx.fillRect(x + 2, y + 1, TILE - 4, 4);
          ctx.fillStyle = w.glow;
          ctx.fillRect(x + 2, y, TILE - 4, 1.5);
        }
        const crack = hash(tx * 3.7 + ty * 9.1);
        if (crack > 0.4) {
          glow(ctx, x + 16, y + 17, 14, w.plat, 0.22);
          ctx.strokeStyle = hexA(w.platTop, 0.7);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(x + 8 + crack * 8, y + 11);
          ctx.lineTo(x + 16, y + 18);
          ctx.lineTo(x + 11 + crack * 10, y + 25);
          ctx.stroke();
        }
        if (openTop && hash(tx * 5.3 + 1.7) > 0.62) {
          const cx = x + 8 + hash(tx * 2.9) * 16;
          glow(ctx, cx, y - 3, 12, w.plat, 0.4);
          diamond(ctx, cx, y - 3, 3, 5.5);
          ctx.fillStyle = w.plat;
          ctx.fill();
        }
      } else if (t === T.SPIKE) {
        ctx.fillStyle = hexA(w.groundDark, 0.9);
        ctx.fillRect(x, y + TILE - 5, TILE, 5);
        for (let i = 0; i < 3; i++) {
          const bx = x + i * (TILE / 3);
          const cx = bx + TILE / 6;
          ctx.beginPath();
          ctx.moveTo(bx + 1, y + TILE - 3);
          ctx.lineTo(cx, y + 8);
          ctx.lineTo(bx + TILE / 3 - 1, y + TILE - 3);
          ctx.closePath();
          ctx.fillStyle = w.danger;
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(cx - 2.5, y + TILE - 6);
          ctx.lineTo(cx, y + 8);
          ctx.lineTo(cx + 2.5, y + TILE - 6);
          ctx.closePath();
          ctx.fillStyle = "rgba(255,255,255,0.45)";
          ctx.fill();
        }
      }
    }
  }
}

/* -------------------------------- goal props ------------------------------- */

function drawBeacon(ctx: CanvasRenderingContext2D, x: number, base: number, w: ThemeDef, time: number, calm: boolean, lit: number): void {
  // Base plate.
  rr(ctx, x - 24, base - 10, 48, 10, 4);
  ctx.fillStyle = "#334155";
  ctx.fill();
  rr(ctx, x - 24, base - 10, 48, 4, 2);
  ctx.fillStyle = "#94a3b8";
  ctx.fill();
  // Pole.
  rr(ctx, x - 5, base - 112, 10, 104, 4);
  ctx.fillStyle = "#475569";
  ctx.fill();
  ctx.fillStyle = hexA(w.accent, 0.75);
  ctx.fillRect(x - 2, base - 106, 4, 92);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = hexA(w.glow, 0.55);
    ctx.fillRect(x - 12, base - 92 + i * 22, 24, 4);
  }
  // Beacon lamp.
  const pulse = calm ? 0.85 : 0.72 + 0.28 * Math.sin(time * 4);
  glow(ctx, x, base - 122, 54 + lit * 46, w.accent, 0.55 + lit * 0.3);
  circle(ctx, x, base - 122, 15);
  ctx.fillStyle = w.accent;
  ctx.fill();
  circle(ctx, x - 4, base - 127, 5);
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.fill();
  ctx.strokeStyle = hexA("#ffffff", 0.75 * pulse);
  ctx.lineWidth = 2;
  ellipseRot(ctx, x, base - 122, 25, 8, 0);
  ctx.stroke();
  // Light beam up.
  const beam = ctx.createLinearGradient(0, base - 140, 0, base - 290);
  beam.addColorStop(0, hexA(w.accent, 0.38 + lit * 0.2));
  beam.addColorStop(1, hexA(w.accent, 0));
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x - 10, base - 128);
  ctx.lineTo(x - 38, base - 300);
  ctx.lineTo(x + 38, base - 300);
  ctx.lineTo(x + 10, base - 128);
  ctx.closePath();
  ctx.fill();
  // Lit burst when the player arrives.
  if (lit > 0) {
    for (let i = 0; i < 3; i++) {
      const ph = ((1 - lit) * 1.8 + i * 0.3) % 1;
      ctx.save();
      ctx.globalAlpha = (1 - ph) * 0.8;
      ctx.strokeStyle = i % 2 === 0 ? w.accent : "#ffffff";
      ctx.lineWidth = 3;
      circle(ctx, x, base - 122, 18 + ph * 86);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawLeader(ctx: CanvasRenderingContext2D, x: number, base: number, w: ThemeDef, time: number, calm: boolean): void {
  const bob = calm ? 0 : Math.sin(time * 2) * 1.5;
  glow(ctx, x, base - 44 + bob, 60, w.accent, 0.32);
  // Robe.
  ctx.beginPath();
  ctx.moveTo(x - 13, base - 44 + bob);
  ctx.lineTo(x + 13, base - 44 + bob);
  ctx.lineTo(x + 21, base);
  ctx.lineTo(x - 21, base);
  ctx.closePath();
  ctx.fillStyle = w.accent2;
  ctx.fill();
  ctx.fillStyle = hexA(w.skyTop, 0.45);
  ctx.beginPath();
  ctx.moveTo(x, base - 44 + bob);
  ctx.lineTo(x + 9, base);
  ctx.lineTo(x - 9, base);
  ctx.closePath();
  ctx.fill();
  rr(ctx, x - 14, base - 10, 28, 5, 2.5);
  ctx.fillStyle = w.accent;
  ctx.fill();
  rr(ctx, x - 12, base - 36 + bob, 24, 5, 2.5);
  ctx.fillStyle = w.accent;
  ctx.fill();
  // Shoulders and arms.
  rr(ctx, x - 17, base - 42 + bob, 34, 9, 4.5);
  ctx.fillStyle = w.glow;
  ctx.fill();
  // Staff with a glowing crystal.
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 22, base + bob);
  ctx.lineTo(x + 24, base - 62 + bob);
  ctx.stroke();
  glow(ctx, x + 24, base - 68 + bob, 22, w.accent, 0.75);
  diamond(ctx, x + 24, base - 68 + bob, 6, 9);
  ctx.fillStyle = w.accent;
  ctx.fill();
  // Head.
  circle(ctx, x, base - 56 + bob, 11);
  ctx.fillStyle = "#f1dcc2";
  ctx.fill();
  // Eyes.
  ctx.fillStyle = "#0f172a";
  circle(ctx, x - 4, base - 57 + bob, 1.6);
  ctx.fill();
  circle(ctx, x + 4, base - 57 + bob, 1.6);
  ctx.fill();
  ctx.strokeStyle = "#7c4a2d";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, base - 53 + bob, 3.2, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // Crown / crest in the planet's colours.
  ctx.beginPath();
  ctx.moveTo(x - 13, base - 64 + bob);
  ctx.lineTo(x - 14, base - 80 + bob);
  ctx.lineTo(x - 7, base - 71 + bob);
  ctx.lineTo(x - 2, base - 86 + bob);
  ctx.lineTo(x + 3, base - 71 + bob);
  ctx.lineTo(x + 10, base - 83 + bob);
  ctx.lineTo(x + 13, base - 64 + bob);
  ctx.closePath();
  ctx.fillStyle = w.accent;
  ctx.fill();
  ctx.strokeStyle = hexA(w.glow, 0.8);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Halo of welcome.
  const pulse = calm ? 0.7 : 0.55 + 0.3 * Math.sin(time * 3);
  ctx.strokeStyle = hexA(w.accent, pulse);
  ctx.lineWidth = 2;
  ellipseRot(ctx, x, base - 92 + bob, 20, 6, 0);
  ctx.stroke();
  // Speech bubble hint.
  rr(ctx, x + 26, base - 112 + bob, 30, 22, 8);
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 32, base - 91 + bob);
  ctx.lineTo(x + 30, base - 84 + bob);
  ctx.lineTo(x + 40, base - 91 + bob);
  ctx.closePath();
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    circle(ctx, x + 34 + i * 7, base - 101 + bob, 2);
    ctx.fillStyle = w.accent2;
    ctx.fill();
  }
}

/** A swirling space warp. Touch an open one to enter its rift sub-level. */
function drawWarp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: ThemeDef,
  time: number,
  calm: boolean,
  active: boolean,
  label: string
): void {
  const pulse = calm ? 0.82 : 0.65 + 0.35 * Math.sin(time * 3.2 + x * 0.01);
  glow(ctx, x, y, active ? 46 : 26, active ? w.plat : w.accent, active ? 0.5 : 0.22);
  ctx.save();
  ctx.translate(x, y);
  if (active) {
    // Dark rift core with a bright rim.
    const core = ctx.createRadialGradient(0, 0, 1, 0, 0, 16);
    core.addColorStop(0, "rgba(2,6,23,0.92)");
    core.addColorStop(0.62, hexA(w.plat, 0.55));
    core.addColorStop(1, hexA(w.plat, 0));
    ctx.fillStyle = core;
    circle(ctx, 0, 0, 16);
    ctx.fill();
  }
  for (let i = 0; i < 3; i++) {
    const r = 23 - i * 6;
    ctx.strokeStyle = hexA(i === 0 ? "#ffffff" : w.platTop, (active ? 0.78 : 0.34) * pulse);
    ctx.lineWidth = 2.4 - i * 0.5;
    ctx.beginPath();
    const spin = calm ? i * 1.1 : time * (active ? 1.3 : 0.45) * (i % 2 === 0 ? 1 : -1) + i * 1.1;
    ctx.ellipse(0, 0, r, r * (0.7 + 0.08 * Math.sin(time * 2 + i)), spin, 0, Math.PI * 1.4);
    ctx.stroke();
  }
  if (active && !calm) {
    for (let i = 0; i < 4; i++) {
      const a = time * 2.3 + (i * Math.PI) / 2;
      circle(ctx, Math.cos(a) * 19, Math.sin(a) * 12, 2);
      ctx.fillStyle = hexA("#ffffff", 0.85);
      ctx.fill();
    }
  }
  ctx.restore();
  if (label) {
    ctx.save();
    ctx.font = "800 9px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(2,6,23,0.85)";
    ctx.strokeText(label, x, y - 33);
    ctx.fillStyle = active ? w.platTop : "rgba(203,213,225,0.65)";
    ctx.fillText(label, x, y - 33);
    ctx.restore();
  }
}

/** Falling asteroids with a warning arrow at the top edge and a hot trail. */
function drawAsteroids(ctx: CanvasRenderingContext2D, g: RunState, time: number, calm: boolean): void {
  for (const a of g.asteroids) {
    if (a.x < g.cameraX - 70 || a.x > g.cameraX + VIEW_W + 70) continue;
    if (a.y < 34) {
      const pulse = calm ? 0.8 : 0.55 + 0.45 * Math.sin(time * 12 + a.id);
      glow(ctx, a.x, 20, 30, "#fb923c", 0.4 * pulse);
      ctx.beginPath();
      ctx.moveTo(a.x - 9, 8);
      ctx.lineTo(a.x + 9, 8);
      ctx.lineTo(a.x, 25);
      ctx.closePath();
      ctx.fillStyle = hexA("#fb923c", 0.2 + 0.75 * pulse);
      ctx.fill();
    }
    // Hot entry trail above the rock.
    const trail = ctx.createLinearGradient(0, a.y - a.r * 3.4, 0, a.y - a.r * 0.5);
    trail.addColorStop(0, "rgba(251,146,60,0)");
    trail.addColorStop(1, "rgba(251,146,60,0.38)");
    ctx.fillStyle = trail;
    ctx.beginPath();
    ctx.moveTo(a.x - a.r * 0.5, a.y - a.r * 0.5);
    ctx.lineTo(a.x + a.r * 0.5, a.y - a.r * 0.5);
    ctx.lineTo(a.x + 2, a.y - a.r * 3.4);
    ctx.lineTo(a.x - 2, a.y - a.r * 3.4);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    const r = a.r;
    const n = 9;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * TAU;
      const rr = r * (0.78 + hash(a.id * 7.3 + i * 3.1) * 0.34);
      const px = Math.cos(ang) * rr;
      const py = Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 1, 0, 0, r * 1.25);
    grad.addColorStop(0, "#a8a29e");
    grad.addColorStop(0.55, "#57534e");
    grad.addColorStop(1, "#1c1917");
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = hexA("#fb923c", 0.7);
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const cx = (hash(a.id * 3.1 + i * 5.7) - 0.5) * r * 0.9;
      const cy = (hash(a.id * 5.3 + i * 2.9) - 0.5) * r * 0.9;
      circle(ctx, cx, cy, r * (0.12 + hash(a.id + i) * 0.12));
      ctx.fillStyle = "rgba(12,10,9,0.45)";
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawGoal(ctx: CanvasRenderingContext2D, g: RunState, w: ThemeDef, time: number, calm: boolean): void {
  const x = g.level.goalX;
  const base = g.level.goalBaseY;
  if (x < g.cameraX - 120 || x > g.cameraX + VIEW_W + 120) return;
  if (g.sub) {
    // Rift exit warp: the way back to the main level.
    drawWarp(ctx, x, base - 58, w, time, calm, true, "EXIT");
    return;
  }
  const lit = g.status === "clear" || g.status === "victory" ? clamp(g.exitTimer / (g.level.finale ? 1.8 : 0.95), 0, 1) : 0;
  if (g.level.leader) {
    // The last level of each galaxy ends with the galaxy commander beside the beacon.
    drawBeacon(ctx, x - 42, base, w, time, calm, lit);
    drawLeader(ctx, x, base, w, time, calm);
  } else {
    drawBeacon(ctx, x, base, w, time, calm, lit);
  }
}

/* ------------------------------- collectables ------------------------------ */

function drawShard(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, color: string): void {
  const bob = Math.sin(time * 3 + x * 0.06) * 2;
  const spin = 0.75 + 0.25 * Math.sin(time * 4 + y * 0.04);
  glow(ctx, x, y + bob, 15, color, 0.42);
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(spin, 1);
  diamond(ctx, 0, 0, 5.5, 8.5);
  ctx.fillStyle = color;
  ctx.fill();
  diamond(ctx, -1, -1.5, 2, 4);
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.fill();
  ctx.restore();
}

function drawCore(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  const bob = Math.sin(time * 2.4 + x * 0.03) * 3.5;
  const cy = y + bob;
  glow(ctx, x, cy, 32, "#f0abfc", 0.62);
  ctx.save();
  ctx.translate(x, cy);
  ctx.rotate(time * 0.9);
  starPath(ctx, 0, 0, 4, 14, 5);
  ctx.fillStyle = "#f5d0fe";
  ctx.fill();
  ctx.restore();
  circle(ctx, x, cy, 7);
  ctx.fillStyle = "#c026d3";
  ctx.fill();
  circle(ctx, x - 2, cy - 2.5, 2.8);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fill();
  ctx.strokeStyle = "rgba(240,171,252,0.6)";
  ctx.lineWidth = 1.5;
  ellipseRot(ctx, x, cy, 17, 6, 0);
  ctx.stroke();
}

function drawShieldPickup(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  const bob = Math.sin(time * 3.1 + x * 0.05) * 2.5;
  const pulse = 0.72 + 0.28 * Math.sin(time * 5 + x * 0.04);
  glow(ctx, x, y + bob, 26, "#7dd3fc", 0.62);
  circle(ctx, x, y + bob, 12);
  ctx.fillStyle = "rgba(14,116,144,0.85)";
  ctx.fill();
  ctx.strokeStyle = hexA("#bae6fd", pulse);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y + bob - 7);
  ctx.lineTo(x + 6, y + bob - 4.5);
  ctx.lineTo(x + 5, y + bob + 2);
  ctx.quadraticCurveTo(x, y + bob + 8, x, y + bob + 8);
  ctx.quadraticCurveTo(x, y + bob + 8, x - 5, y + bob + 2);
  ctx.lineTo(x - 6, y + bob - 4.5);
  ctx.closePath();
  ctx.fillStyle = "#e0f2fe";
  ctx.fill();
  ctx.strokeStyle = "#0ea5e9";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - 2.5, y + bob);
  ctx.lineTo(x, y + bob + 2.6);
  ctx.lineTo(x + 3, y + bob - 2);
  ctx.stroke();
}

function drawCheckpoint(ctx: CanvasRenderingContext2D, x: number, base: number, active: boolean, time: number, w: ThemeDef): void {
  rr(ctx, x - 14, base - 6, 28, 6, 3);
  ctx.fillStyle = "#334155";
  ctx.fill();
  rr(ctx, x - 2, base - 58, 4, 54, 2);
  ctx.fillStyle = active ? "#e2e8f0" : "#64748b";
  ctx.fill();
  const wave = active ? Math.sin(time * 4) * 1.5 : 0;
  ctx.beginPath();
  ctx.moveTo(x + 2, base - 56);
  ctx.lineTo(x + 24 + wave, base - 49);
  ctx.lineTo(x + 2, base - 38);
  ctx.closePath();
  ctx.fillStyle = active ? "#38bdf8" : "#94a3b8";
  ctx.fill();
  ctx.strokeStyle = active ? "#e0f2fe" : "rgba(255,255,255,0.25)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (active) {
    glow(ctx, x, base - 50, 30, w.glow, 0.5);
    circle(ctx, x - 4, base - 58, 4);
    ctx.fillStyle = "#e0f2fe";
    ctx.fill();
  }
}

/* --------------------------------- enemies --------------------------------- */

function drawCrawler(ctx: CanvasRenderingContext2D, e: EnemyState, time: number): void {
  const x = e.x;
  const y = e.y - e.h;
  const w = e.w;
  const h = e.h;
  ctx.save();
  if (e.state === "squashed") {
    ctx.globalAlpha = clamp(e.timer / 0.45, 0, 1);
    rr(ctx, x - w / 2, e.y - 8, w, 8, 4);
    ctx.fillStyle = "#475569";
    ctx.fill();
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 6, e.y - 6);
    ctx.lineTo(x - 1, e.y - 2);
    ctx.moveTo(x - 1, e.y - 6);
    ctx.lineTo(x - 6, e.y - 2);
    ctx.moveTo(x + 2, e.y - 6);
    ctx.lineTo(x + 7, e.y - 2);
    ctx.moveTo(x + 7, e.y - 6);
    ctx.lineTo(x + 2, e.y - 2);
    ctx.stroke();
    ctx.restore();
    return;
  }
  // Legs.
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const lx = x - w * 0.32 + i * w * 0.32;
    const kick = Math.sin(time * 11 + i * 1.7 + e.phase) * 3.5;
    ctx.beginPath();
    ctx.moveTo(lx, y + h - 4);
    ctx.lineTo(lx + kick - 2, e.y);
    ctx.moveTo(lx + 2, y + h - 4);
    ctx.lineTo(lx + kick + 5, e.y);
    ctx.stroke();
  }
  // Shell.
  rr(ctx, x - w / 2, y, w, h, 10);
  const body = ctx.createLinearGradient(0, y, 0, y + h);
  body.addColorStop(0, "#64748b");
  body.addColorStop(1, "#1e293b");
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;
  ctx.stroke();
  rr(ctx, x - w / 2 + 3, y + 3, w - 6, 5, 2.5);
  ctx.fillStyle = "rgba(148,163,184,0.6)";
  ctx.fill();
  // Glowing eyes face the walk direction.
  const look = e.dir >= 0 ? 1 : -1;
  glow(ctx, x + look * 4, y + h * 0.52, 12, "#fb7185", 0.5);
  circle(ctx, x + look * 1, y + h * 0.5, 3.2);
  ctx.fillStyle = "#f87171";
  ctx.fill();
  circle(ctx, x + look * 8, y + h * 0.5, 3.2);
  ctx.fillStyle = "#f87171";
  ctx.fill();
  circle(ctx, x + look * 1 + 1, y + h * 0.5 - 1, 1.1);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  circle(ctx, x + look * 8 + 1, y + h * 0.5 - 1, 1.1);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  // Antenna.
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y + 2);
  ctx.lineTo(x + Math.sin(time * 5 + e.phase) * 3, y - 8);
  ctx.stroke();
  circle(ctx, x + Math.sin(time * 5 + e.phase) * 3, y - 9, 2);
  ctx.fillStyle = "#fde047";
  ctx.fill();
  ctx.restore();
}

function drawHopper(ctx: CanvasRenderingContext2D, e: EnemyState, time: number): void {
  const x = e.x;
  const y = e.y - e.h;
  const w = e.w;
  const h = e.h;
  ctx.save();
  if (e.state === "squashed") {
    ctx.globalAlpha = clamp(e.timer / 0.45, 0, 1);
    rr(ctx, x - w / 2, e.y - 8, w, 8, 4);
    ctx.fillStyle = "#7c2d12";
    ctx.fill();
    ctx.restore();
    return;
  }
  const air = !e.onGround;
  const stretch = air ? clamp(-e.vy / 1400, -0.1, 0.16) : clamp(Math.sin(time * 7 + e.phase) * 0.04, -0.04, 0.04);
  // Feet springs.
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 2.4;
  for (const dx of [-7, 7]) {
    ctx.beginPath();
    ctx.moveTo(x + dx, y + h - 6);
    ctx.lineTo(x + dx - 2, e.y - 2);
    ctx.lineTo(x + dx + 2, e.y);
    ctx.stroke();
  }
  ctx.translate(x, e.y);
  ctx.scale(1 - stretch * 0.5, 1 + stretch);
  ctx.translate(-x, -e.y);
  // Round body.
  const body = ctx.createLinearGradient(0, y, 0, e.y);
  body.addColorStop(0, "#fb923c");
  body.addColorStop(1, "#b91c1c");
  rr(ctx, x - w / 2, y + 2, w, h - 4, 11);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "#7f1d1d";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Belly stripe.
  rr(ctx, x - w / 2 + 5, y + h - 12, w - 10, 5, 2.5);
  ctx.fillStyle = "rgba(254,240,138,0.75)";
  ctx.fill();
  // Angry eyes.
  const look = e.dir >= 0 ? 1 : -1;
  circle(ctx, x - 5, y + 10, 3.4);
  ctx.fillStyle = "#fef9c3";
  ctx.fill();
  circle(ctx, x + 5, y + 10, 3.4);
  ctx.fillStyle = "#fef9c3";
  ctx.fill();
  circle(ctx, x - 5 + look * 1.2, y + 10.6, 1.6);
  ctx.fillStyle = "#111827";
  ctx.fill();
  circle(ctx, x + 5 + look * 1.2, y + 10.6, 1.6);
  ctx.fillStyle = "#111827";
  ctx.fill();
  ctx.strokeStyle = "#7f1d1d";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 10, y + 4);
  ctx.lineTo(x - 2, y + 7);
  ctx.moveTo(x + 10, y + 4);
  ctx.lineTo(x + 2, y + 7);
  ctx.stroke();
  // Ear crests.
  ctx.beginPath();
  ctx.moveTo(x - 8, y + 3);
  ctx.lineTo(x - 11, y - 6);
  ctx.lineTo(x - 2, y + 1);
  ctx.closePath();
  ctx.fillStyle = "#f97316";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 3);
  ctx.lineTo(x + 11, y - 6);
  ctx.lineTo(x + 2, y + 1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFlyer(ctx: CanvasRenderingContext2D, e: EnemyState, time: number): void {
  const x = e.x;
  const y = e.y;
  glow(ctx, x, y, 28, "#a78bfa", 0.45);
  // Hover ring.
  ctx.save();
  ctx.strokeStyle = "rgba(196,181,253,0.65)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y + 14 + Math.sin(time * 5 + e.phase) * 1.5, 14, 4.5, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
  // Fins.
  const flap = Math.sin(time * 12 + e.phase) * 4;
  ctx.beginPath();
  ctx.moveTo(x - 10, y);
  ctx.lineTo(x - 22, y - 6 + flap);
  ctx.lineTo(x - 12, y + 8);
  ctx.closePath();
  ctx.fillStyle = "#6d28d9";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 10, y);
  ctx.lineTo(x + 22, y - 6 + flap);
  ctx.lineTo(x + 12, y + 8);
  ctx.closePath();
  ctx.fill();
  // Body.
  const body = ctx.createLinearGradient(0, y - 12, 0, y + 12);
  body.addColorStop(0, "#c4b5fd");
  body.addColorStop(1, "#4c1d95");
  ellipse(ctx, x, y, 12, 11);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "#2e1065";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Eye.
  circle(ctx, x + (e.dir >= 0 ? 2 : -2), y - 1, 4.2);
  ctx.fillStyle = "#f0abfc";
  ctx.fill();
  circle(ctx, x + (e.dir >= 0 ? 3 : -1), y - 1, 1.8);
  ctx.fillStyle = "#1e1b4b";
  ctx.fill();
  // Antenna glow.
  circle(ctx, x, y - 14, 2.4);
  ctx.fillStyle = "#fde047";
  ctx.fill();
}

function drawSpiky(ctx: CanvasRenderingContext2D, e: EnemyState, time: number): void {
  const x = e.x;
  const y = e.y - e.h / 2;
  if (e.state === "squashed") return;
  const r = 12;
  glow(ctx, x, y, 28, "#f43f5e", 0.3);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.6);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.24) * r, Math.sin(a - 0.24) * r);
    ctx.lineTo(Math.cos(a) * (r + 9), Math.sin(a) * (r + 9));
    ctx.lineTo(Math.cos(a + 0.24) * r, Math.sin(a + 0.24) * r);
    ctx.closePath();
    ctx.fillStyle = "#fb7185";
    ctx.fill();
    ctx.strokeStyle = "#881337";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
  const body = ctx.createRadialGradient(x - 3, y - 4, 2, x, y, r);
  body.addColorStop(0, "#64748b");
  body.addColorStop(1, "#0f172a");
  circle(ctx, x, y, r);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "#fb7185";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Red core eye.
  const look = e.dir >= 0 ? 1 : -1;
  glow(ctx, x, y, 12, "#f43f5e", 0.6);
  circle(ctx, x + look * 2, y, 4.6);
  ctx.fillStyle = "#fee2e2";
  ctx.fill();
  circle(ctx, x + look * 3, y, 2.4);
  ctx.fillStyle = "#dc2626";
  ctx.fill();
  circle(ctx, x + look * 3.4, y - 0.8, 0.9);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
}

/* ---------------------------------- player --------------------------------- */

function drawPlayer(ctx: CanvasRenderingContext2D, g: RunState, time: number, calm: boolean): void {
  const p: PlayerState = g.player;
  const cx = p.x + p.w / 2;
  const feet = p.y + p.h;
  if (p.dead) {
    ctx.save();
    ctx.translate(cx, p.y + p.h / 2);
    ctx.rotate((calm ? 0.6 : 1) * Math.min(3, p.deadTimer * 5));
    ctx.globalAlpha = 0.85;
    drawNovaBody(ctx, time, calm, true);
    ctx.restore();
    return;
  }
  if (p.invuln > 0 && !calm && Math.floor(time * 18) % 2 === 0 && p.shield === false) {
    ctx.globalAlpha = 0.45;
  }
  // Shield bubble.
  if (p.shield) {
    const pulse = calm ? 0.75 : 0.62 + 0.25 * Math.sin(time * 6);
    glow(ctx, cx, p.y + p.h / 2, 38, "#7dd3fc", 0.4);
    ctx.save();
    ctx.strokeStyle = hexA("#bae6fd", pulse);
    ctx.lineWidth = 2.2;
    circle(ctx, cx, p.y + p.h / 2, 25);
    ctx.stroke();
    ctx.fillStyle = hexA("#38bdf8", 0.14);
    ctx.fill();
    ctx.strokeStyle = hexA("#e0f2fe", pulse * 0.7);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, p.y + p.h / 2, 20, -1.2, -0.2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(cx, feet);
  // Land squash.
  const sq = 1 - p.landSquash * 0.12;
  ctx.scale(p.facing * (1 + p.landSquash * 0.1), sq);
  // Jet flame when airborne. It burns long and bright while the suit jets fire.
  if (!p.onGround) {
    const burning = p.jetActive;
    const flick = calm ? 0.8 : 0.65 + 0.35 * Math.sin(time * 40);
    const flame = (burning ? 22 : 12) * flick + 5;
    glow(ctx, -10, -12, burning ? 27 : 16, burning ? "#fde047" : "#38bdf8", burning ? 0.72 : 0.5);
    ctx.beginPath();
    ctx.moveTo(-13, -10);
    ctx.lineTo(-10, -10 + flame);
    ctx.lineTo(-7, -10);
    ctx.closePath();
    ctx.fillStyle = burning ? "#fb923c" : "#fde047";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-12, -10);
    ctx.lineTo(-10, -10 + flame * 0.6);
    ctx.lineTo(-8, -10);
    ctx.closePath();
    ctx.fillStyle = "#ffffff";
    ctx.fill();
  }
  // Shadow.
  if (p.onGround) {
    ctx.fillStyle = "rgba(2,6,23,0.25)";
    ellipse(ctx, 0, 0, 13, 3.5);
    ctx.fill();
  }
  // Legs and boots.
  const running = p.onGround && Math.abs(p.vx) > 24;
  const swing = running ? Math.sin(p.walkPhase) * 5 : 0;
  const lift = !p.onGround ? 2.5 : 0;
  ctx.fillStyle = "#e2e8f0";
  rr(ctx, -8 + swing * 0.5, -13, 7, 10, 3);
  ctx.fill();
  rr(ctx, 1 - swing * 0.5, -13, 7, 10, 3);
  ctx.fill();
  ctx.fillStyle = "#0f172a";
  rr(ctx, -9 + swing, -5 - lift * 0.2, 10, 5, 2.5);
  ctx.fill();
  rr(ctx, 0 - swing, -5 - lift * 0.2, 10, 5, 2.5);
  ctx.fill();
  // Backpack.
  rr(ctx, -16, -27, 9, 15, 3.5);
  ctx.fillStyle = "#475569";
  ctx.fill();
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(-14, -23, 5, 3);
  ctx.fillStyle = "#fde047";
  ctx.fillRect(-14, -18, 5, 2);
  // Torso.
  rr(ctx, -9, -27, 18, 16, 6);
  const suit = ctx.createLinearGradient(0, -27, 0, -11);
  suit.addColorStop(0, "#f8fafc");
  suit.addColorStop(1, "#cbd5e1");
  ctx.fillStyle = suit;
  ctx.fill();
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Chest light and belt.
  circle(ctx, 3, -20, 3);
  ctx.fillStyle = "#38bdf8";
  ctx.fill();
  glow(ctx, 3, -20, 9, "#38bdf8", 0.6);
  rr(ctx, -9, -15, 18, 4, 2);
  ctx.fillStyle = "#f59e0b";
  ctx.fill();
  // Helmet and visor.
  circle(ctx, 1, -35, 10.5);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  rr(ctx, 0, -40, 12, 9, 4.5);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  rr(ctx, 2, -38.5, 8, 3, 1.5);
  ctx.fillStyle = "#22d3ee";
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  circle(ctx, 4.5, -36.5, 1.4);
  ctx.fill();
  circle(ctx, 8, -36.2, 1.2);
  ctx.fill();
  // Antenna.
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-4, -44);
  ctx.lineTo(-7, -52);
  ctx.stroke();
  circle(ctx, -7, -53, 2.4);
  ctx.fillStyle = "#fde047";
  ctx.fill();
  // Blaster arm.
  rr(ctx, 4, -23, 13, 5, 2.5);
  ctx.fillStyle = "#334155";
  ctx.fill();
  rr(ctx, 12, -25, 9, 8, 3);
  ctx.fillStyle = "#475569";
  ctx.fill();
  rr(ctx, 19, -23.5, 5, 5, 2);
  ctx.fillStyle = "#22d3ee";
  ctx.fill();
  // Muzzle flash.
  if (p.shootFlash > 0) {
    glow(ctx, 29, -21, 18, "#67e8f9", 0.85);
    starPath(ctx, 29, -21, 4, 8 + p.shootFlash * 20, 2.6, time * 6);
    ctx.fillStyle = "#fef9c3";
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawNovaBody(ctx: CanvasRenderingContext2D, time: number, calm: boolean, dead: boolean): void {
  // A compact Nova for the knockout tumble, drawn around the player's centre.
  const wob = calm ? 0 : Math.sin(time * 12) * 1.5;
  ctx.fillStyle = "#e2e8f0";
  rr(ctx, -9, -12 + wob, 18, 16, 6);
  ctx.fill();
  circle(ctx, 1, -19 + wob, 10);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();
  rr(ctx, 0, -24 + wob, 12, 9, 4.5);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  rr(ctx, 2, -22.5 + wob, 8, 3, 1.5);
  ctx.fillStyle = "#22d3ee";
  ctx.fill();
  ctx.fillStyle = "#475569";
  rr(ctx, -16, -11 + wob, 8, 14, 3.5);
  ctx.fill();
  ctx.fillStyle = "#fde047";
  ctx.fillRect(-14, -3 + wob, 5, 2);
  if (dead) {
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.fillText("!", 0, -32 + wob);
  }
}

/* --------------------------------- effects --------------------------------- */

function drawParticles(ctx: CanvasRenderingContext2D, g: RunState): void {
  for (const p of g.particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    if (p.kind === "ring") {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.4;
      circle(ctx, p.x, p.y, p.size + (1 - a) * 34);
      ctx.stroke();
    } else if (p.kind === "dust") {
      ctx.fillStyle = p.color;
      circle(ctx, p.x, p.y, p.size * (0.6 + a * 0.6));
      ctx.fill();
    } else if (p.kind === "spark") {
      glow(ctx, p.x, p.y, p.size * 3.5, p.color, 0.7);
      ctx.fillStyle = p.color;
      circle(ctx, p.x, p.y, p.size * a + 0.6);
      ctx.fill();
    } else if (p.kind === "shard") {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      diamond(ctx, 0, 0, p.size, p.size * 1.5);
      ctx.fillStyle = p.color;
      ctx.fill();
    } else {
      starPath(ctx, p.x, p.y, 4, p.size * (0.7 + a * 0.7), p.size * 0.38, p.spin);
      ctx.fillStyle = p.color;
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawTexts(ctx: CanvasRenderingContext2D, g: RunState): void {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "800 11px system-ui, -apple-system, sans-serif";
  ctx.lineJoin = "round";
  for (const t of g.texts) {
    const a = clamp(t.life / t.maxLife, 0, 1);
    ctx.globalAlpha = Math.min(1, a * 1.6);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "rgba(2,6,23,0.85)";
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.restore();
}

/* --------------------------------- ambient --------------------------------- */

const AMBIENT_COLORS: Record<string, string[]> = {
  leaf: ["#86efac", "#fde047", "#4ade80", "#fda4af"],
  snow: ["#ffffff", "#e0f2fe", "#bae6fd"],
  ember: ["#fb923c", "#fde047", "#f87171"],
  rain: ["#7dd3fc", "#bae6fd"],
  spark: ["#fde047", "#fb923c", "#fef08a"],
  bubble: ["#67e8f9", "#a5f3fc", "#bae6fd"],
  mote: ["#c4b5fd", "#a78bfa", "#e9d5ff"],
  ray: ["#fde047", "#fef08a"],
  spore: ["#86efac", "#f0abfc", "#bef264"],
  prism: ["#f0abfc", "#67e8f9", "#fde047", "#fda4af", "#86efac"],
  star: ["#ffffff", "#bae6fd", "#fde68a"],
};

function drawAmbient(ctx: CanvasRenderingContext2D, w: ThemeDef, time: number, calm: boolean): void {
  if (calm) return;
  const colors = AMBIENT_COLORS[w.ambient] ?? ["#ffffff"];
  const n = 24;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const seed = i * 13.7 + 4;
    const baseX = hash(seed) * VIEW_W;
    const speed = 10 + hash(seed + 1) * 26;
    const y = (hash(seed + 2) * (VIEW_H + 80) + time * speed * (w.ambient === "ember" || w.ambient === "bubble" || w.ambient === "spark" ? -1 : 1)) % (VIEW_H + 80);
    const yy = y < 0 ? y + VIEW_H + 80 : y;
    const x = (baseX + Math.sin(time * (0.6 + hash(seed + 3)) + i) * 22 + (w.ambient === "rain" ? time * 20 : 0)) % VIEW_W;
    const color = colors[i % colors.length];
    const a = 0.22 + hash(seed + 4) * 0.35;
    if (w.ambient === "rain") {
      ctx.strokeStyle = hexA(color, a);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, yy);
      ctx.lineTo(x - 3, yy + 11);
      ctx.stroke();
    } else if (w.ambient === "ray") {
      ctx.strokeStyle = hexA(color, a * 0.55);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, yy);
      ctx.lineTo(x + 40, yy + 70);
      ctx.stroke();
    } else if (w.ambient === "leaf" || w.ambient === "prism") {
      ctx.save();
      ctx.translate(x, yy);
      ctx.rotate(time * (0.8 + hash(seed + 5)) + i);
      ctx.fillStyle = hexA(color, a);
      if (w.ambient === "prism") {
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.lineTo(4.5, 3);
        ctx.lineTo(-4.5, 3);
        ctx.closePath();
        ctx.fill();
      } else {
        ellipse(ctx, 0, 0, 4.5, 2.2);
        ctx.fill();
      }
      ctx.restore();
    } else if (w.ambient === "bubble" || w.ambient === "spore") {
      ctx.strokeStyle = hexA(color, a);
      ctx.lineWidth = 1.4;
      circle(ctx, x, yy, 2.5 + hash(seed + 6) * 3.5);
      ctx.stroke();
      ctx.fillStyle = hexA(color, a * 0.25);
      ctx.fill();
    } else {
      ctx.fillStyle = hexA(color, a);
      circle(ctx, x, yy, 1 + hash(seed + 7) * 1.8);
      ctx.fill();
    }
  }
  ctx.restore();
}

/* ----------------------------------- HUD ----------------------------------- */

/** Turret: a fixed gun that glows before it fires a plasma orb. */
function drawTurret(ctx: CanvasRenderingContext2D, e: EnemyState, time: number): void {
  const x = e.x;
  const base = e.y;
  const charge = clamp(1 - e.timer / 1.9, 0, 1);
  glow(ctx, x, base - 16, charge > 0.6 ? 30 : 18, "#fb7185", charge > 0.6 ? 0.4 + 0.2 * Math.sin(time * 24) : 0.25);
  rr(ctx, x - 17, base - 14, 34, 14, 4);
  ctx.fillStyle = "#334155";
  ctx.fill();
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Tread slits.
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(x - 12, base - 7, 5, 4);
  ctx.fillRect(x - 4, base - 7, 5, 4);
  ctx.fillRect(x + 4, base - 7, 5, 4);
  circle(ctx, x, base - 18, 11);
  ctx.fillStyle = "#475569";
  ctx.fill();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Barrel points left, toward Nova.
  rr(ctx, x - 26, base - 22, 18, 8, 3);
  ctx.fillStyle = "#1e293b";
  ctx.fill();
  rr(ctx, x - 29, base - 23, 5, 10, 2);
  ctx.fillStyle = "#fda4af";
  ctx.fill();
  circle(ctx, x + 2, base - 18, 3.5);
  ctx.fillStyle = "#fecdd3";
  ctx.fill();
}

/** Kamikaze ship: an arrowhead that bursts with flame when it rushes Nova. */
function drawCharger(ctx: CanvasRenderingContext2D, e: EnemyState, time: number): void {
  const x = e.x;
  const base = e.y;
  const rush = Math.abs(e.vx) > 150;
  const dir = e.dir || -1;
  glow(ctx, x, base - 13, rush ? 30 : 18, "#fb923c", rush ? 0.6 : 0.35);
  ctx.save();
  ctx.translate(x, base - 12);
  ctx.scale(dir, 1);
  // Exhaust flame.
  const fl = 6 + (rush ? 10 : 3) + Math.sin(time * 30 + x) * 2;
  ctx.beginPath();
  ctx.moveTo(5, -5);
  ctx.lineTo(5 + fl, 0);
  ctx.lineTo(5, 5);
  ctx.closePath();
  ctx.fillStyle = rush ? "#fde047" : "#fdba74";
  ctx.fill();
  // Arrowhead body.
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(10, -12);
  ctx.lineTo(5, 0);
  ctx.lineTo(10, 12);
  ctx.closePath();
  ctx.fillStyle = rush ? "#ef4444" : "#b91c1c";
  ctx.fill();
  ctx.strokeStyle = "#fecaca";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Eye.
  circle(ctx, 1, -1, 4);
  ctx.fillStyle = "#fde047";
  ctx.fill();
  circle(ctx, 2.2, -1, 1.8);
  ctx.fillStyle = "#7f1d1d";
  ctx.fill();
  ctx.restore();
}

/** Draws a pickup by kind. Shield keeps its own routine. */
function drawPickup(ctx: CanvasRenderingContext2D, kind: PickupKind, x: number, y: number, time: number): void {
  if (kind === "shield") {
    drawShieldPickup(ctx, x, y, time);
    return;
  }
  const bob = Math.sin(time * 3.1 + x * 0.05) * 2.5;
  const cy = y + bob;
  if (kind === "spread") {
    glow(ctx, x, cy, 24, "#fde047", 0.6);
    for (const a of [-0.34, 0, 0.34]) {
      ctx.save();
      ctx.translate(x - 6, cy);
      ctx.rotate(a);
      rr(ctx, 0, -3, 18, 6, 3);
      ctx.fillStyle = a === 0 ? "#fff7d6" : "#fde047";
      ctx.fill();
      ctx.restore();
    }
    circle(ctx, x - 6, cy, 5);
    ctx.fillStyle = "#f59e0b";
    ctx.fill();
  } else if (kind === "plasma") {
    glow(ctx, x, cy, 26, "#fb923c", 0.65);
    circle(ctx, x, cy, 12);
    ctx.fillStyle = "#c2410c";
    ctx.fill();
    circle(ctx, x, cy, 8.5);
    ctx.fillStyle = "#fb923c";
    ctx.fill();
    circle(ctx, x - 2.5, cy - 2.5, 3);
    ctx.fillStyle = "#fff7ed";
    ctx.fill();
  } else if (kind === "life") {
    glow(ctx, x, cy, 24, "#fb7185", 0.6);
    circle(ctx, x, cy, 12);
    ctx.fillStyle = "rgba(136,19,55,0.9)";
    ctx.fill();
    ctx.strokeStyle = "#fecdd3";
    ctx.lineWidth = 2;
    circle(ctx, x, cy, 12);
    ctx.stroke();
    rr(ctx, x - 2.5, cy - 7, 5, 14, 2);
    ctx.fillStyle = "#fff1f2";
    ctx.fill();
    rr(ctx, x - 7, cy - 2.5, 14, 5, 2);
    ctx.fillStyle = "#fff1f2";
    ctx.fill();
  } else {
    // Nova Bomb: a spinning star with a hot core.
    glow(ctx, x, cy, 28, "#fde047", 0.7);
    ctx.save();
    ctx.translate(x, cy);
    ctx.rotate(time * 1.4);
    starPath(ctx, 0, 0, 6, 13, 6);
    ctx.fillStyle = "#fde047";
    ctx.fill();
    ctx.restore();
    circle(ctx, x, cy, 5.5);
    ctx.fillStyle = "#f97316";
    ctx.fill();
    circle(ctx, x - 1.5, cy - 1.5, 2);
    ctx.fillStyle = "#fff7ed";
    ctx.fill();
  }
  // Small name tag under the pickup, so its use is clear.
  ctx.save();
  ctx.font = "800 8px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const label = PICKUPS[kind].name.toUpperCase();
  const tw = ctx.measureText(label).width;
  rr(ctx, x - tw / 2 - 6, cy + 17, tw + 12, 14, 7);
  ctx.fillStyle = "rgba(2,6,23,0.62)";
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.fillText(label, x, cy + 24.5);
  ctx.restore();
}

/* --------------------------- beams, orbs and bosses -------------------------- */

const BOSS_LOOK: Record<BossKind, { hull: string; plate: string; eye: string; glow: string }> = {
  command: { hull: "#475569", plate: "#94a3b8", eye: "#fde047", glow: "#f97316" },
  drill: { hull: "#57534e", plate: "#a8a29e", eye: "#fbbf24", glow: "#fb923c" },
  guardian: { hull: "#334155", plate: "#94a3b8", eye: "#22d3ee", glow: "#38bdf8" },
  inferno: { hull: "#7f1d1d", plate: "#f97316", eye: "#fde047", glow: "#fb923c" },
  magma: { hull: "#7c2d12", plate: "#fb923c", eye: "#fde047", glow: "#fdba74" },
  reactor: { hull: "#713f12", plate: "#fbbf24", eye: "#22d3ee", glow: "#f59e0b" },
  hive: { hull: "#7c2d12", plate: "#d97706", eye: "#a3e635", glow: "#84cc16" },
  crystal: { hull: "#5b21b6", plate: "#c4b5fd", eye: "#f0abfc", glow: "#e879f9" },
  commander: { hull: "#4c1d95", plate: "#a78bfa", eye: "#f43f5e", glow: "#c084fc" },
  armada: { hull: "#1e3a8a", plate: "#7dd3fc", eye: "#fbbf24", glow: "#38bdf8" },
  fortress: { hull: "#44191f", plate: "#f87171", eye: "#fef08a", glow: "#ef4444" },
  overlord: { hull: "#3b0764", plate: "#c084fc", eye: "#fde047", glow: "#e879f9" },
};

/** Timed energy columns: emitters, an idle marker line and the lit beam. */
function drawBeams(ctx: CanvasRenderingContext2D, g: RunState, time: number, calm: boolean): void {
  for (const bm of g.beams) {
    if (bm.x < g.cameraX - 48 || bm.x > g.cameraX + VIEW_W + 48) continue;
    const st = BEAM_STYLE[bm.kind];
    const lit = beamLit(bm, g.time);
    const m = bm.period > 0 ? (((g.time + bm.phase) % bm.period) + bm.period) % bm.period : 0;
    const warn = bm.period > 0 && bm.period - m < 0.45;
    const h = bm.bottom - bm.top;
    // Emitter caps: top nozzle and floor vent.
    rr(ctx, bm.x - 13, bm.top - 9, 26, 11, 4);
    ctx.fillStyle = "#1e293b";
    ctx.fill();
    rr(ctx, bm.x - 13, bm.bottom - 5, 26, 7, 3);
    ctx.fillStyle = "#1e293b";
    ctx.fill();
    circle(ctx, bm.x, bm.top - 3, 3.4);
    ctx.fillStyle = lit ? st.core : hexA(st.glow, warn ? 0.85 : 0.35);
    ctx.fill();
    if (!lit) {
      // Idle: a faint dashed line on the path. It flashes before the beam lights.
      const a = warn && !calm ? 0.35 + 0.35 * Math.sin(time * 26) : 0.14;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = st.glow;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 12]);
      ctx.beginPath();
      ctx.moveTo(bm.x, bm.top);
      ctx.lineTo(bm.x, bm.bottom);
      ctx.stroke();
      ctx.restore();
      continue;
    }
    const pulse = 0.86 + 0.14 * Math.sin(time * 32 + bm.x * 0.05);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const grd = ctx.createLinearGradient(bm.x - 18, 0, bm.x + 18, 0);
    grd.addColorStop(0, hexA(st.glow, 0));
    grd.addColorStop(0.5, hexA(st.glow, 0.6 * pulse));
    grd.addColorStop(1, hexA(st.glow, 0));
    ctx.fillStyle = grd;
    ctx.fillRect(bm.x - 18, bm.top, 36, h);
    ctx.restore();
    rr(ctx, bm.x - 4.5, bm.top, 9, h, 3);
    ctx.fillStyle = st.core;
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillRect(bm.x - 1.5, bm.top, 3, h);
    // Rising sparks inside the column.
    if (!calm) {
      for (let i = 0; i < 3; i++) {
        const yy = bm.bottom - (((time * 190 + i * 97 + bm.x) % h) + h) % h;
        circle(ctx, bm.x + Math.sin(time * 11 + i * 2 + bm.x) * 4, yy, 2);
        ctx.fillStyle = st.glow;
        ctx.fill();
      }
    }
  }
}

/** Hostile orbs from turrets and bosses. */
function drawFoes(ctx: CanvasRenderingContext2D, g: RunState, time: number, calm: boolean): void {
  for (const f of g.foes) {
    if (f.x < g.cameraX - 40 || f.x > g.cameraX + VIEW_W + 40) continue;
    const cx = f.x + f.w / 2;
    const cy = f.y + f.h / 2;
    const wob = calm ? 0 : Math.sin(time * 18 + f.id) * 1.2;
    const dir = Math.sign(f.vx) || -1;
    glow(ctx, cx, cy, 20, "#fb7185", 0.55);
    // Short trail behind the orb.
    ctx.globalAlpha = 0.4;
    rr(ctx, cx - dir * 14 - 4, cy - 3, 8, 6, 3);
    ctx.fillStyle = "#fb7185";
    ctx.fill();
    ctx.globalAlpha = 1;
    circle(ctx, cx, cy + wob, 8.6);
    ctx.fillStyle = "#e11d48";
    ctx.fill();
    circle(ctx, cx, cy + wob, 6);
    ctx.fillStyle = "#fb7185";
    ctx.fill();
    circle(ctx, cx - 1.5, cy + wob - 1.5, 2.6);
    ctx.fillStyle = "#fff1f2";
    ctx.fill();
    ctx.strokeStyle = "rgba(254,205,211,0.8)";
    ctx.lineWidth = 1.4;
    circle(ctx, cx, cy + wob, 9.6);
    ctx.stroke();
  }
}

/** The level boss: a common armoured hull with a reactor eye, plus a shape for each boss kind. */
function drawBoss(ctx: CanvasRenderingContext2D, g: RunState, time: number, calm: boolean): void {
  const b = g.boss;
  if (!b) return;
  if (b.x < g.cameraX - 280 || b.x > g.cameraX + VIEW_W + 280) return;
  const look = BOSS_LOOK[b.kind];
  const restY = bossCenterY({ baseY: b.baseY, h: b.h, t: 0 });

  // Dead: one short burst of fire, then nothing.
  if (b.state === "dead") {
    if (b.t < 1.1) {
      const k = b.t / 1.1;
      const cx = b.x + Math.sin(b.t * 41) * 6;
      const cy = restY;
      ctx.save();
      ctx.globalAlpha = 1 - k;
      glow(ctx, cx, cy, 90 * (0.5 + k), look.glow, 0.7);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + b.t * 2;
        const rad = 20 + k * 90;
        circle(ctx, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.7, 16 * (1 - k) + 3);
        ctx.fillStyle = i % 2 === 0 ? "#fde047" : look.glow;
        ctx.fill();
      }
      ctx.strokeStyle = hexA("#ffffff", 0.8 * (1 - k));
      ctx.lineWidth = 4 * (1 - k) + 1;
      circle(ctx, cx, cy, 30 + k * 130);
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  const box = bossBox(b);
  const cx = b.x;
  const cy = bossCenterY(b);
  const x0 = box.x;
  const y0 = box.y;
  const W = box.w;
  const H = box.h;
  const awake = b.state === "active";
  const bob = b.t;

  ctx.save();
  glow(ctx, cx, cy, W * 0.62, look.glow, awake ? 0.32 : 0.16);

  // Kind shapes behind the hull.
  if (b.kind === "magma") {
    // Horns on the top corners.
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * W * 0.34, y0 + 12);
      ctx.lineTo(cx + s * W * 0.48, y0 - 26);
      ctx.lineTo(cx + s * W * 0.2, y0 + 2);
      ctx.closePath();
      ctx.fillStyle = look.plate;
      ctx.fill();
    }
  } else if (b.kind === "crystal") {
    // Floating crystal shards around the hull.
    for (let i = 0; i < 5; i++) {
      const a = i * 1.256 + bob * 0.6;
      const rx = cx + Math.cos(a) * (W * 0.56);
      const ry = cy + Math.sin(a) * (H * 0.52);
      diamond(ctx, rx, ry, 10, 20);
      ctx.fillStyle = hexA(look.plate, 0.85);
      ctx.fill();
    }
  } else if (b.kind === "hive" || b.kind === "commander") {
    // Hanging tentacles that sway under the hull.
    ctx.strokeStyle = look.plate;
    ctx.lineWidth = 7;
    for (let i = 0; i < 4; i++) {
      const tx = x0 + 24 + i * ((W - 48) / 3);
      const sway = Math.sin(bob * 2.4 + i * 1.3) * 10;
      ctx.beginPath();
      ctx.moveTo(tx, y0 + H - 6);
      ctx.quadraticCurveTo(tx + sway, y0 + H + 16, tx + sway * 0.4, y0 + H + 30);
      ctx.stroke();
    }
  } else if (b.kind === "drill") {
    // A big drill cone on the front (left) edge.
    ctx.beginPath();
    ctx.moveTo(x0 + 6, cy - H * 0.3);
    ctx.lineTo(x0 - 46, cy);
    ctx.lineTo(x0 + 6, cy + H * 0.3);
    ctx.closePath();
    ctx.fillStyle = look.plate;
    ctx.fill();
    ctx.strokeStyle = hexA("#1c1917", 0.7);
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const px = x0 - 8 - i * 9;
      ctx.beginPath();
      ctx.moveTo(px, cy - H * 0.3 * (1 - (i + 1) / 6));
      ctx.lineTo(px, cy + H * 0.3 * (1 - (i + 1) / 6));
      ctx.stroke();
    }
  } else if (b.kind === "overlord" && b.phase >= 1) {
    // Mechanical arms unfold on phase 2 and 3.
    ctx.strokeStyle = look.plate;
    ctx.lineWidth = 12;
    for (const s of [-1, 1]) {
      const ang = Math.sin(bob * 1.8 + (s > 0 ? 0 : Math.PI)) * 0.4;
      const ex = cx + s * (W * 0.5 + 44);
      const ey = cy + 26 + Math.cos(ang) * 18;
      ctx.beginPath();
      ctx.moveTo(cx + s * W * 0.42, cy + 8);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      circle(ctx, ex, ey, 12);
      ctx.fillStyle = look.eye;
      ctx.fill();
    }
  } else if (b.kind === "guardian" || b.kind === "reactor" || b.kind === "fortress") {
    // Rotating cannon ring behind the hull.
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(bob * 0.9);
    ctx.strokeStyle = hexA(look.plate, 0.8);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, W * 0.6, H * 0.36, 0, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4;
      rr(ctx, Math.cos(a) * W * 0.6 - 7, Math.sin(a) * H * 0.36 - 5, 14, 10, 3);
      ctx.fillStyle = look.plate;
      ctx.fill();
    }
    ctx.restore();
  }

  // Overlord phase 3: legs of the battle suit under the hull.
  if (b.kind === "overlord" && b.phase >= 2) {
    for (const s of [-1, 1]) {
      rr(ctx, cx + s * 34 - 15, y0 + H - 8, 30, 30, 8);
      ctx.fillStyle = look.hull;
      ctx.fill();
      ctx.strokeStyle = look.plate;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  // Main hull.
  rr(ctx, x0, y0, W, H, 24);
  ctx.fillStyle = look.hull;
  ctx.fill();
  ctx.strokeStyle = hexA(look.plate, 0.9);
  ctx.lineWidth = 3;
  ctx.stroke();
  rr(ctx, x0 + 12, y0 + 12, W - 24, H * 0.3, 12);
  ctx.fillStyle = hexA(look.plate, 0.3);
  ctx.fill();
  rr(ctx, x0 + 12, y0 + H - H * 0.28 - 12, W - 24, H * 0.28, 12);
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.fill();

  // Front cannons on the ship-like bosses.
  if (b.kind === "command" || b.kind === "armada" || b.kind === "inferno") {
    for (let i = 0; i < 3; i++) {
      const cyy = y0 + 22 + i * ((H - 60) / 2);
      rr(ctx, x0 - 24, cyy, 34, 16, 5);
      ctx.fillStyle = look.plate;
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(x0 - 26, cyy + 4, 8, 8);
    }
  }

  // Side shield arcs on the fortress and crystal bosses.
  if (b.kind === "fortress" || b.kind === "crystal" || b.kind === "guardian") {
    ctx.strokeStyle = hexA(look.glow, 0.55 + 0.25 * Math.sin(time * 4));
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy, W * 0.62, H * 0.56, 0, 0, TAU);
    ctx.stroke();
  }

  // Central reactor eye: the weak point.
  const eyeX = cx;
  const eyeY = cy + 2;
  const pulse = 0.8 + 0.2 * Math.sin(time * (awake ? 7 : 2.4));
  glow(ctx, eyeX, eyeY, 42, look.glow, 0.6 * pulse);
  circle(ctx, eyeX, eyeY, 21);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  ctx.strokeStyle = look.plate;
  ctx.lineWidth = 3;
  ctx.stroke();
  circle(ctx, eyeX, eyeY, 12 * pulse + 3);
  ctx.fillStyle = look.eye;
  ctx.fill();
  circle(ctx, eyeX - 4, eyeY - 4, 4);
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.fill();

  // Hit flash.
  if (b.hurt > 0) {
    ctx.globalAlpha = 0.3;
    rr(ctx, x0, y0, W, H, 24);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // One pip per phase, lit while that phase is still ahead.
  if (!calm) {
    const phases = BOSSES[b.kind].intervals.length;
    for (let i = 0; i < phases; i++) {
      circle(ctx, cx - (phases - 1) * 8 + i * 16, y0 - 12, 4.5);
      ctx.fillStyle = i >= b.phase ? look.eye : "rgba(15,23,42,0.75)";
      ctx.fill();
      ctx.strokeStyle = look.plate;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHud(ctx: CanvasRenderingContext2D, g: RunState, w: ThemeDef, time: number, calm: boolean): void {
  const meta = g.level;
  ctx.save();
  ctx.textBaseline = "middle";

  // Level tag, top left.
  const label = g.sub
    ? `${w.name.toUpperCase()} · ${meta.name.toUpperCase()} · SUB-LEVEL`
    : meta.finale
      ? `${w.name.toUpperCase()} · FINAL SHOWDOWN`
      : `${w.name.toUpperCase()} · LEVEL ${meta.index}/${LEVELS_PER_WORLD}`;
  ctx.font = "800 10px system-ui, -apple-system, sans-serif";
  const tw = ctx.measureText(label).width;
  rr(ctx, 12, 12, tw + 26, 24, 12);
  ctx.fillStyle = "rgba(2,6,23,0.62)";
  ctx.fill();
  ctx.strokeStyle = hexA(w.accent, 0.5);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  circle(ctx, 24, 24, 4);
  ctx.fillStyle = w.accent;
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "left";
  ctx.fillText(label, 33, 24.5);

  // Progress bar, top centre.
  const bw = 200;
  const bx = VIEW_W / 2 - bw / 2;
  const by = 20;
  const pct = clamp((g.player.x + g.player.w / 2) / Math.max(1, meta.goalX), 0, 1);
  rr(ctx, bx, by, bw, 8, 4);
  ctx.fillStyle = "rgba(2,6,23,0.62)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  rr(ctx, bx + 1, by + 1, Math.max(6, (bw - 2) * pct), 6, 3);
  ctx.fillStyle = hexA(w.accent, 0.92);
  ctx.fill();
  // Beacon mark at the right end.
  starPath(ctx, bx + bw + 10, by + 4, 5, 7, 3.2, calm ? 0 : time * 0.8);
  ctx.fillStyle = w.accent;
  ctx.fill();
  // Nova dot.
  circle(ctx, bx + Math.max(4, Math.min(bw - 4, bw * pct)), by + 4, 5.5);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();
  ctx.strokeStyle = w.accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Shard counter, top right.
  const shardLabel = `${g.shards}/${meta.shardTotal}`;
  ctx.font = "800 11px system-ui, -apple-system, sans-serif";
  const sw = ctx.measureText(shardLabel).width;
  rr(ctx, VIEW_W - 12 - sw - 38, 12, sw + 38, 24, 12);
  ctx.fillStyle = "rgba(2,6,23,0.62)";
  ctx.fill();
  ctx.strokeStyle = "rgba(253,224,71,0.45)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  diamond(ctx, VIEW_W - 12 - sw - 24, 24, 4.5, 7);
  ctx.fillStyle = "#fde047";
  ctx.fill();
  ctx.fillStyle = "#fef9c3";
  ctx.textAlign = "left";
  ctx.fillText(shardLabel, VIEW_W - 12 - sw - 12, 24.5);

  // Open warp counter under the planet tag (main level only).
  if (!g.sub) {
    const openWarps = g.warpsState.filter((wp) => !wp.used).length;
    const warpLabel = openWarps > 0 ? `RIFTS OPEN: ${openWarps}` : "RIFTS CLOSED";
    ctx.font = "800 9px system-ui, -apple-system, sans-serif";
    const ww = ctx.measureText(warpLabel).width;
    rr(ctx, 12, 42, ww + 32, 20, 10);
    ctx.fillStyle = "rgba(2,6,23,0.55)";
    ctx.fill();
    ctx.strokeStyle = "rgba(196,181,253,0.5)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.save();
    ctx.translate(23, 52);
    ctx.rotate(0.45);
    ctx.strokeStyle = openWarps > 0 ? "#e9d5ff" : "rgba(148,163,184,0.7)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6, 3.4, 0, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 2.2, 5.6, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
    ctx.textAlign = "left";
    ctx.fillStyle = openWarps > 0 ? "#ede9fe" : "rgba(203,213,225,0.7)";
    ctx.fillText(warpLabel, 34, 52.5);
  }

  // Suit jet fuel bar, bottom left.
  const fuel = clamp(g.player.jetFuel / PHYS.jetFuelMax, 0, 1);
  const fx = 14;
  const fy = VIEW_H - 30;
  rr(ctx, fx, fy, 134, 20, 10);
  ctx.fillStyle = "rgba(2,6,23,0.62)";
  ctx.fill();
  ctx.strokeStyle = g.player.jetActive ? "rgba(253,224,71,0.85)" : "rgba(103,232,249,0.45)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.font = "800 9px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = g.player.jetActive ? "#fde047" : "#a5f3fc";
  ctx.fillText(g.player.jetActive ? "JETS ON" : "SUIT JETS", fx + 9, fy + 10.5);
  rr(ctx, fx + 63, fy + 6.5, 62, 7, 3.5);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.fill();
  if (fuel > 0.01) {
    rr(ctx, fx + 63, fy + 6.5, Math.max(3, 62 * fuel), 7, 3.5);
    ctx.fillStyle = fuel > 0.3 ? "#67e8f9" : "#fbbf24";
    ctx.fill();
  }

  // Weapon badge above the suit jet bar.
  {
    const wpn = WEAPONS[g.player.weapon];
    const col = wpn.kind === "plasma" ? "#fb923c" : wpn.kind === "spread" ? "#fde047" : "#67e8f9";
    rr(ctx, fx, fy - 26, 134, 20, 10);
    ctx.fillStyle = "rgba(2,6,23,0.62)";
    ctx.fill();
    ctx.strokeStyle = hexA(col, 0.55);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    circle(ctx, fx + 12, fy - 16, 4);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.font = "800 9px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = col;
    ctx.fillText(wpn.name.toUpperCase(), fx + 22, fy - 15.5);
  }

  // Boss health bar, under the progress bar, once the boss wakes up.
  if (g.boss && !g.sub && g.boss.state !== "idle") {
    const b = g.boss;
    const look = BOSS_LOOK[b.kind];
    const phases = BOSSES[b.kind].intervals.length;
    const hbw = 280;
    const hbx = VIEW_W / 2 - hbw / 2;
    const hby = 38;
    const pct2 = clamp(b.hp / Math.max(1, b.maxHp), 0, 1);
    rr(ctx, hbx - 10, hby - 6, hbw + 20, 38, 14);
    ctx.fillStyle = "rgba(2,6,23,0.68)";
    ctx.fill();
    ctx.strokeStyle = hexA(look.glow, 0.6);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    rr(ctx, hbx, hby + 12, hbw, 10, 5);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fill();
    if (pct2 > 0) {
      rr(ctx, hbx, hby + 12, Math.max(6, hbw * pct2), 10, 5);
      ctx.fillStyle = look.glow;
      ctx.fill();
    }
    for (let i = 1; i < phases; i++) {
      ctx.fillStyle = "rgba(2,6,23,0.85)";
      ctx.fillRect(hbx + (hbw * i) / phases - 1, hby + 12, 2, 10);
    }
    ctx.font = "800 10px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fecdd3";
    const title = `${b.name.toUpperCase()}${phases > 1 ? ` · PHASE ${b.phase + 1}/${phases}` : ""}`;
    ctx.fillText(title, VIEW_W / 2, hby + 3.5);
  }

  // Off-screen goal pointer while playing.
  if (g.status === "playing" && !meta.finale) {
    const gx = meta.goalX - g.cameraX;
    if (gx > VIEW_W - 18) {
      const pulse = calm ? 0 : Math.sin(time * 5) * 4;
      const ax = VIEW_W - 24 + pulse;
      const ay = 86;
      glow(ctx, ax, ay, 26, w.accent, 0.5);
      ctx.beginPath();
      ctx.moveTo(ax + 10, ay);
      ctx.lineTo(ax - 6, ay - 10);
      ctx.lineTo(ax - 2, ay);
      ctx.lineTo(ax - 6, ay + 10);
      ctx.closePath();
      ctx.fillStyle = w.accent;
      ctx.fill();
    }
  }
  ctx.restore();
}

/* ---------------------------------- main ----------------------------------- */

/** Draws one frame of a Federation Quest run onto the canvas. */
export function drawGame(canvas: HTMLCanvasElement | null, g: RunState, time: number, opts: DrawOptions = {}): void {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const calm = opts.calm === true;
  if (canvas.width !== VIEW_W * SCALE) canvas.width = VIEW_W * SCALE;
  if (canvas.height !== VIEW_H * SCALE) canvas.height = VIEW_H * SCALE;
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const w = themeForLevelData(g.level);
  drawBackground(ctx, g, w, time, calm);

  ctx.save();
  // Screen shake.
  if (!calm && g.shake > 0.1) {
    const s = g.shake;
    ctx.translate(Math.sin(time * 79) * s, Math.cos(time * 67) * s * 0.7);
  }
  ctx.translate(-g.cameraX, 0);

  drawGoal(ctx, g, w, time, calm);
  drawTiles(ctx, g, w);
  // Timed energy columns in the level.
  drawBeams(ctx, g, time, calm);

  // Shards.
  for (const s of g.shardsState) {
    if (s.taken || s.x < g.cameraX - 24 || s.x > g.cameraX + VIEW_W + 24) continue;
    drawShard(ctx, s.x, s.y, time, w.accent);
  }
  // Stellar Cores.
  for (const c of g.coresState) {
    if (c.taken || c.x < g.cameraX - 40 || c.x > g.cameraX + VIEW_W + 40) continue;
    drawCore(ctx, c.x, c.y, time);
  }
  // Pickups: shields, weapons, extra lives and Nova Bombs.
  for (const pk of g.pickupsState) {
    if (pk.taken || pk.x < g.cameraX - 44 || pk.x > g.cameraX + VIEW_W + 44) continue;
    drawPickup(ctx, pk.kind, pk.x, pk.y, time);
  }
  // Checkpoints.
  for (const cp of g.checkpoints) {
    if (cp.x < g.cameraX - 40 || cp.x > g.cameraX + VIEW_W + 40) continue;
    drawCheckpoint(ctx, cp.x, cp.y, cp.taken, time, w);
  }
  // Space warps.
  for (const wp of g.warpsState) {
    if (wp.x < g.cameraX - 64 || wp.x > g.cameraX + VIEW_W + 64) continue;
    drawWarp(ctx, wp.x, wp.y, w, time, calm, !wp.used, wp.used ? "" : "WARP");
  }

  // The level boss in its arena.
  drawBoss(ctx, g, time, calm);

  // Enemies.
  for (const e of g.enemies) {
    if (e.state === "dead") continue;
    if (e.x < g.cameraX - 150 || e.x > g.cameraX + VIEW_W + 150) continue;
    if (e.kind === "crawler") drawCrawler(ctx, e, time);
    else if (e.kind === "hopper") drawHopper(ctx, e, time);
    else if (e.kind === "flyer") drawFlyer(ctx, e, time);
    else if (e.kind === "turret") drawTurret(ctx, e, time);
    else if (e.kind === "charger") drawCharger(ctx, e, time);
    else drawSpiky(ctx, e, time);
  }

  // Falling asteroids.
  drawAsteroids(ctx, g, time, calm);

  // Hostile orbs from turrets and bosses.
  drawFoes(ctx, g, time, calm);

  // Player bolts, drawn by weapon: laser (cyan), Spread Shot (gold), Plasma Cannon (orange).
  for (const s of g.shots) {
    if (s.kind === "plasma") {
      glow(ctx, s.x + s.w / 2, s.y + s.h / 2, 26, "#fb923c", 0.7);
      rr(ctx, s.x, s.y, s.w, s.h, 6);
      ctx.fillStyle = "#fb923c";
      ctx.fill();
      rr(ctx, s.x + 3, s.y + 2.5, s.w - 8, s.h - 5, 4);
      ctx.fillStyle = "#fff7ed";
      ctx.fill();
    } else if (s.kind === "spread") {
      glow(ctx, s.x + s.w / 2, s.y + s.h / 2, 14, "#fde047", 0.6);
      rr(ctx, s.x, s.y, s.w, s.h, 3);
      ctx.fillStyle = "#fde047";
      ctx.fill();
      rr(ctx, s.x + 2, s.y + 1.5, s.w - 5, s.h - 3, 2);
      ctx.fillStyle = "#fffbeb";
      ctx.fill();
    } else {
      glow(ctx, s.x + s.w / 2, s.y + s.h / 2, 18, "#67e8f9", 0.65);
      rr(ctx, s.x, s.y, s.w, s.h, 3);
      ctx.fillStyle = "#67e8f9";
      ctx.fill();
      rr(ctx, s.x + 2, s.y + 1.5, s.w - 5, s.h - 3, 2);
      ctx.fillStyle = "#f0fdff";
      ctx.fill();
    }
  }

  // Nova.
  drawPlayer(ctx, g, time, calm);

  drawParticles(ctx, g);
  drawTexts(ctx, g);
  ctx.restore();

  // Weather in screen space.
  drawAmbient(ctx, w, time, calm);

  // Bottom vignette.
  const vig = ctx.createLinearGradient(0, VIEW_H - 90, 0, VIEW_H);
  vig.addColorStop(0, "rgba(2,6,23,0)");
  vig.addColorStop(1, "rgba(2,6,23,0.28)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, VIEW_H - 90, VIEW_W, 90);

  drawHud(ctx, g, w, time, calm);

  // Warp jump flash.
  if (g.warpFlash > 0) {
    ctx.fillStyle = hexA("#c4b5fd", Math.min(0.55, g.warpFlash * 0.5));
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
