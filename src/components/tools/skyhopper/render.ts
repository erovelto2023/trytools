/**
 * Skyhopper 2030 — canvas renderer. Draws the sky, parallax hills, tiles,
 * characters, enemies, particles and the in-canvas HUD from the run state.
 * Everything is vector shapes drawn on an 832 x 544 logical canvas.
 */

import {
  ENEMIES,
  GEMS,
  PLAYER_BIG,
  PLAYER_SMALL,
  SCORE,
  SKINS_BY_ID,
  STARTER_SKIN,
  T,
  TILE,
  VIEW_H,
  VIEW_W,
  WORLDS,
  type SkinPalette,
  type WorldDef,
} from "@/lib/skyhopper/content";
import { bumpOffset, INTRO_TIME, WORLD_CLEAR_TIME, type EnemyState, type PlayerState, type RunState } from "@/lib/skyhopper/engine";
import { tileAtLevel, type PickupKind } from "@/lib/skyhopper/levels";

const SCALE = 2;
const TAU = Math.PI * 2;

export type DrawOptions = {
  /** Cosmetic hero skin id from the player profile. */
  skin?: string;
  /** Turn off screen shake and loose weather motion. */
  calm?: boolean;
  /** Add shapes to coins, spikes, berries and gates for color-blind play. */
  cues?: boolean;
  /** Best daily run, drawn as a see-through ghost. */
  ghost?: { x: number; y: number; big: boolean; facing: 1 | -1; onGround: boolean } | null;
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

/* ------------------------------ tile sprites ------------------------------ */

// Static tile art is drawn once per world into small offscreen canvases, so
// each frame only needs cheap drawImage calls for most of the map.
const tileSprites = new Map<string, HTMLCanvasElement>();

function getSprite(
  key: string,
  w: WorldDef,
  cw: number,
  ch: number,
  make: (c: CanvasRenderingContext2D) => void
): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const full = `${w.id}:${key}`;
  const hit = tileSprites.get(full);
  if (hit) return hit;
  const cvs = document.createElement("canvas");
  cvs.width = Math.ceil(cw * SCALE);
  cvs.height = Math.ceil(ch * SCALE);
  const c = cvs.getContext("2d");
  if (!c) return null;
  c.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  make(c);
  tileSprites.set(full, cvs);
  return cvs;
}

/* ------------------------------- background -------------------------------- */

function cloudShape(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string, alpha: number): void {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ellipse(ctx, x, y, 34 * s, 16 * s);
  ctx.fill();
  circle(ctx, x - 20 * s, y - 8 * s, 14 * s);
  ctx.fill();
  circle(ctx, x + 4 * s, y - 16 * s, 20 * s);
  ctx.fill();
  circle(ctx, x + 24 * s, y - 6 * s, 13 * s);
  ctx.fill();
  rr(ctx, x - 46 * s, y - 4 * s, 92 * s, 18 * s, 9 * s);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  w: WorldDef,
  camX: number,
  time: number,
  calm: boolean
): void {
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, w.skyTop);
  sky.addColorStop(0.56, w.skyMid);
  sky.addColorStop(1, w.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Night stars.
  if (w.id === 3) {
    for (let i = 0; i < 70; i++) {
      const sx = hash(i * 3.1) * VIEW_W;
      const sy = hash(i * 7.7 + 4) * 330;
      const tw = calm ? 0.75 : 0.45 + 0.4 * Math.sin(time * 1.8 + i * 1.7);
      const size = 0.8 + hash(i * 2.3) * 1.4;
      ctx.fillStyle = `rgba(226,232,240,${clamp(tw * (0.35 + hash(i) * 0.65), 0, 1)})`;
      circle(ctx, sx, sy, size);
      ctx.fill();
    }
  }

  // Sun or moon.
  const sunX = VIEW_W * 0.79 - camX * 0.02;
  const sunY = 118;
  glow(ctx, sunX, sunY, 150, w.sunGlow, w.id === 3 ? 0.34 : 0.5);
  if (w.id === 3) {
    // Full moon with soft craters.
    ctx.fillStyle = w.sun;
    circle(ctx, sunX, sunY, 40);
    ctx.fill();
    ctx.fillStyle = "rgba(124, 96, 200, 0.28)";
    circle(ctx, sunX - 12, sunY - 10, 9);
    ctx.fill();
    circle(ctx, sunX + 14, sunY + 8, 12);
    ctx.fill();
    circle(ctx, sunX - 4, sunY + 18, 6);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    circle(ctx, sunX - 14, sunY - 16, 9);
    ctx.fill();
  } else {
    ctx.fillStyle = hexA(w.sun, 0.35);
    circle(ctx, sunX, sunY, 58);
    ctx.fill();
    ctx.fillStyle = w.sun;
    circle(ctx, sunX, sunY, 42);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    circle(ctx, sunX - 12, sunY - 12, 20);
    ctx.fill();
  }

  // Clouds (slow drift).
  const cloudCount = 6;
  for (let i = 0; i < cloudCount; i++) {
    const drift = calm ? 0 : (time * (5 + hash(i) * 4)) % 1240;
    const base = hash(i * 5.3 + 1) * 1240;
    const x = ((base - camX * 0.1 - drift) % 1240 + 1240) % 1240 - 140;
    const y = 46 + hash(i * 2.9 + 2) * 150;
    const s = 0.58 + hash(i * 4.1 + 3) * 0.5;
    cloudShape(ctx, x, y, s, w.cloud, w.id === 3 ? 0.32 : w.id === 1 ? 0.5 : 0.78);
  }

  const groundY = 480;

  // Far hills / mountains / towers.
  const farPeriod = 240;
  for (let k = 0; k < 9; k++) {
    const idx = k + 3;
    const bx = k * farPeriod - ((camX * 0.2) % farPeriod) - 160;
    const r = 110 + hash(idx * 1.3) * 105;
    const top = groundY + 24 - (150 + hash(idx * 2.7) * 80);
    if (w.hills === "round") {
      const cy = top + r;
      ctx.fillStyle = w.far;
      circle(ctx, bx, cy, r);
      ctx.fill();
      ctx.fillStyle = hexA(w.farLight, 0.55);
      ctx.beginPath();
      ctx.arc(bx, cy, r - 12, Math.PI * 1.12, Math.PI * 1.62);
      ctx.arc(bx, cy, r * 0.35, Math.PI * 1.62, Math.PI * 1.12, true);
      ctx.closePath();
      ctx.fill();
    } else if (w.hills === "mesa") {
      const mw = 170 + hash(idx * 1.9) * 110;
      const mh = 90 + hash(idx * 2.4) * 95;
      const mx = bx - mw / 2;
      const my = groundY + 30 - mh;
      ctx.fillStyle = w.far;
      ctx.beginPath();
      ctx.moveTo(mx - 22, groundY + 30);
      ctx.lineTo(mx + 14, my);
      ctx.lineTo(mx + mw - 14, my);
      ctx.lineTo(mx + mw + 22, groundY + 30);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = hexA(w.farLight, 0.6);
      rr(ctx, mx + 14, my, mw - 28, 14, 5);
      ctx.fill();
      ctx.fillStyle = hexA(w.farLight, 0.25);
      rr(ctx, mx + 34, my + 36, mw - 68, 7, 3.5);
      ctx.fill();
      rr(ctx, mx + 22, my + 70, mw - 44, 6, 3);
      ctx.fill();
    } else if (w.hills === "peak") {
      const mw = 210 + hash(idx * 1.7) * 120;
      const mh = 150 + hash(idx * 2.9) * 110;
      const mx = bx;
      const baseY = groundY + 24;
      ctx.fillStyle = w.far;
      ctx.beginPath();
      ctx.moveTo(mx - mw / 2, baseY);
      ctx.lineTo(mx, baseY - mh);
      ctx.lineTo(mx + mw / 2, baseY);
      ctx.closePath();
      ctx.fill();
      const capH = mh * 0.34;
      const capW = (mw / 2) * 0.42;
      ctx.fillStyle = hexA(w.farLight, 0.9);
      ctx.beginPath();
      ctx.moveTo(mx, baseY - mh);
      ctx.lineTo(mx + capW, baseY - mh + capH);
      ctx.lineTo(mx + capW * 0.42, baseY - mh + capH * 0.76);
      ctx.lineTo(mx, baseY - mh + capH);
      ctx.lineTo(mx - capW * 0.4, baseY - mh + capH * 0.8);
      ctx.lineTo(mx - capW, baseY - mh + capH);
      ctx.closePath();
      ctx.fill();
    } else {
      // Neon city skyline.
      for (let j = 0; j < 3; j++) {
        const h2 = 120 + hash(idx * 3.3 + j * 7.1) * 190;
        const bw = 54 + hash(idx * 4.9 + j * 2.2) * 56;
        const tx = bx - 70 + j * 62;
        const ty = groundY + 30 - h2;
        ctx.fillStyle = j === 1 ? w.far : hexA(w.far, 0.86);
        rr(ctx, tx, ty, bw, h2 + 30, 6);
        ctx.fill();
        // Roof light.
        ctx.fillStyle = j === 1 ? w.farLight : hexA(w.farLight, 0.65);
        rr(ctx, tx + bw * 0.32, ty - 6, bw * 0.36, 7, 2.5);
        ctx.fill();
        // Windows.
        for (let ry = 0; ry < Math.floor(h2 / 30); ry++) {
          for (let rx = 0; rx < Math.floor(bw / 22); rx++) {
            const lit = hash(idx * 9.1 + j * 5.3 + ry * 3.7 + rx * 1.9) > 0.42;
            if (!lit) continue;
            ctx.fillStyle = hexA(w.farLight, 0.35 + hash(idx + ry + rx) * 0.35);
            rr(ctx, tx + 10 + rx * 20, ty + 16 + ry * 30, 8, 12, 2);
            ctx.fill();
          }
        }
      }
    }
  }

  // Near hills / dunes / pines / lower towers.
  const nearPeriod = 200;
  for (let k = 0; k < 10; k++) {
    const idx = k + 21;
    const bx = k * nearPeriod - ((camX * 0.42) % nearPeriod) - 140;
    if (w.hills === "round" || w.hills === "peak") {
      const r = 90 + hash(idx * 2.1) * 70;
      const cy = groundY + 70 - (30 + hash(idx * 3.4) * 44) + r * 0.32;
      ctx.fillStyle = w.near;
      circle(ctx, bx, cy, r);
      ctx.fill();
      if (w.hills === "peak") {
        ctx.fillStyle = hexA(w.grass, 0.92);
        ctx.beginPath();
        ctx.arc(bx, cy, r - 4, Math.PI * 1.18, Math.PI * 1.82);
        ctx.arc(bx, cy, r * 0.66, Math.PI * 1.82, Math.PI * 1.18, true);
        ctx.closePath();
        ctx.fill();
        // Small pine trees along the ridge.
        for (let t = 0; t < 3; t++) {
          const px = bx - r * 0.55 + t * r * 0.55 + hash(idx + t) * 20;
          const base = cy - Math.sqrt(Math.max(0, r * r - (px - bx) * (px - bx))) + 6;
          const th = 30 + hash(idx * 1.7 + t) * 18;
          ctx.fillStyle = w.nearDark;
          ctx.beginPath();
          ctx.moveTo(px, base - th);
          ctx.lineTo(px + th * 0.38, base);
          ctx.lineTo(px - th * 0.38, base);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = hexA(w.grass, 0.9);
          ctx.beginPath();
          ctx.moveTo(px, base - th);
          ctx.lineTo(px + th * 0.2, base - th * 0.45);
          ctx.lineTo(px - th * 0.2, base - th * 0.45);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        // Small round trees on the meadow hills.
        for (let t = 0; t < 2; t++) {
          const px = bx - r * 0.35 + t * r * 0.6;
          const base = cy - Math.sqrt(Math.max(0, r * r - (px - bx) * (px - bx))) + 8;
          ctx.fillStyle = w.nearDark;
          rr(ctx, px - 3, base - 16, 6, 24, 3);
          ctx.fill();
          ctx.fillStyle = w.grassDark;
          circle(ctx, px, base - 26, 15);
          ctx.fill();
          ctx.fillStyle = hexA(w.grass, 0.75);
          circle(ctx, px - 5, base - 31, 7);
          ctx.fill();
        }
      }
    } else if (w.hills === "mesa") {
      const r = 95 + hash(idx * 1.4) * 60;
      const cy = groundY + 62 + r * 0.3 - hash(idx * 2.8) * 26;
      ctx.fillStyle = w.near;
      ellipse(ctx, bx, cy, r * 1.3, r * 0.62);
      ctx.fill();
      ctx.fillStyle = hexA(w.nearDark, 0.55);
      ellipse(ctx, bx + r * 0.2, cy + 12, r * 0.95, r * 0.36);
      ctx.fill();
      // Simple cacti on some dunes.
      if (hash(idx * 5.1) > 0.45) {
        const px = bx + 20;
        const base = cy - r * 0.42;
        ctx.fillStyle = w.nearDark;
        rr(ctx, px - 5, base - 34, 10, 38, 5);
        ctx.fill();
        rr(ctx, px - 18, base - 24, 9, 9, 4.5);
        ctx.fill();
        rr(ctx, px - 18, base - 32, 8, 16, 4);
        ctx.fill();
        rr(ctx, px + 9, base - 18, 9, 9, 4.5);
        ctx.fill();
        rr(ctx, px + 10, base - 26, 8, 16, 4);
        ctx.fill();
      }
    } else {
      // Near towers in the neon night.
      const th = 110 + hash(idx * 2.2) * 130;
      const tw = 70 + hash(idx * 1.1) * 46;
      const ty = groundY + 30 - th;
      ctx.fillStyle = w.near;
      rr(ctx, bx, ty, tw, th + 30, 7);
      ctx.fill();
      ctx.fillStyle = hexA(w.accent, 0.75);
      rr(ctx, bx + 8, ty, tw - 16, 4, 2);
      ctx.fill();
      ctx.fillStyle = hexA(w.accent2, 0.4);
      const rows = Math.floor(th / 26);
      for (let ry = 0; ry < rows; ry++) {
        if (hash(idx * 7.3 + ry * 2.9) > 0.38) {
          rr(ctx, bx + 12, ty + 14 + ry * 26, tw - 24, 5, 2.5);
          ctx.fill();
        }
      }
    }
  }

  // Soft haze above the ground line.
  const haze = ctx.createLinearGradient(0, groundY - 110, 0, groundY + 10);
  haze.addColorStop(0, hexA(w.skyBottom, 0));
  haze.addColorStop(1, hexA(w.skyBottom, w.id === 3 ? 0.14 : 0.34));
  ctx.fillStyle = haze;
  ctx.fillRect(0, groundY - 110, VIEW_W, 122);
}

/* --------------------------------- tiles ---------------------------------- */

function drawGroundTile(ctx: CanvasRenderingContext2D, x: number, y: number, tx: number, ty: number, w: WorldDef, topExposed: boolean): void {
  ctx.fillStyle = w.earth;
  ctx.fillRect(x, y, TILE, TILE);
  // Bottom shade.
  ctx.fillStyle = w.earthDark;
  ctx.fillRect(x, y + TILE - 6, TILE, 6);
  // Speckles.
  for (let i = 0; i < 2; i++) {
    const hx = hash(tx * 13.1 + ty * 7.7 + i * 3.3);
    const hy = hash(tx * 5.3 + ty * 17.1 + i * 9.1);
    ctx.fillStyle = hexA(w.earthDark, 0.7);
    if (hy > 0.28) {
      rr(ctx, x + 5 + hx * 19, y + 18 + hy * 7, 4, 2.6, 1.3);
      ctx.fill();
    } else {
      ctx.fillStyle = hexA(w.earthLine, 0.75);
      rr(ctx, x + 6 + hx * 16, y + 20, 3, 2.4, 1.2);
      ctx.fill();
    }
  }
  // Side seams.
  ctx.fillStyle = hexA(w.earthDark, 0.35);
  ctx.fillRect(x, y + 12, 1.5, TILE - 12);
  if (topExposed) {
    // Rounded cap: grass, sand, snow or neon edge.
    ctx.fillStyle = w.grass;
    rr(ctx, x - 0.5, y - 2, TILE + 1, 15, 6);
    ctx.fill();
    ctx.fillStyle = w.grassDark;
    rr(ctx, x - 0.5, y + 9, TILE + 1, 4, 2);
    ctx.fill();
    ctx.fillStyle = hexA("#ffffff", w.id === 3 ? 0.28 : 0.35);
    rr(ctx, x + 4, y + 1, TILE - 8, 3, 1.5);
    ctx.fill();
    // Hanging tuft detail.
    ctx.fillStyle = hexA(w.grassDark, 0.85);
    rr(ctx, x + 7 + hash(tx * 2.2) * 12, y + 12, 4, 3, 1.5);
    ctx.fill();
  }
}

function drawBrick(ctx: CanvasRenderingContext2D, x: number, y: number, w: WorldDef): void {
  ctx.fillStyle = w.brick;
  rr(ctx, x + 1, y + 1, TILE - 2, TILE - 2, 4);
  ctx.fill();
  // Top light edge and bottom shade.
  ctx.fillStyle = hexA(w.brickLight, 0.9);
  rr(ctx, x + 2.5, y + 2.5, TILE - 5, 3, 1.5);
  ctx.fill();
  ctx.fillStyle = hexA(w.brickDark, 0.85);
  ctx.fillRect(x + 2, y + TILE - 5, TILE - 4, 3);
  // Mortar lines: two rows, offset joints.
  ctx.strokeStyle = hexA(w.brickDark, 0.9);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 16);
  ctx.lineTo(x + TILE - 2, y + 16);
  ctx.moveTo(x + 16, y + 2);
  ctx.lineTo(x + 16, y + 16);
  ctx.moveTo(x + 8, y + 16);
  ctx.lineTo(x + 8, y + TILE - 2);
  ctx.moveTo(x + 24, y + 16);
  ctx.lineTo(x + 24, y + TILE - 2);
  ctx.stroke();
}

function drawQuestion(ctx: CanvasRenderingContext2D, x: number, y: number, w: WorldDef, time: number, power: boolean): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.2 + x * 0.03);
  glow(ctx, x + TILE / 2, y + TILE / 2, 26, power ? w.accent2 : w.accent, 0.22 + pulse * 0.12);
  const grad = ctx.createLinearGradient(x, y, x, y + TILE);
  grad.addColorStop(0, power ? "#fda4af" : "#fcd34d");
  grad.addColorStop(0.55, power ? "#fb7185" : "#fbbf24");
  grad.addColorStop(1, power ? "#e11d48" : "#d97706");
  ctx.fillStyle = grad;
  rr(ctx, x + 1.5, y + 1.5, TILE - 3, TILE - 3, 7);
  ctx.fill();
  ctx.strokeStyle = "rgba(120,53,15,0.5)";
  ctx.lineWidth = 2;
  rr(ctx, x + 2.5, y + 2.5, TILE - 5, TILE - 5, 6);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.32)";
  rr(ctx, x + 4.5, y + 4, TILE - 9, 4, 2);
  ctx.fill();
  // Corner rivets.
  ctx.fillStyle = "rgba(120,53,15,0.45)";
  for (const [dx, dy] of [
    [6.5, 6.5],
    [25.5, 6.5],
    [6.5, 25.5],
    [25.5, 25.5],
  ]) {
    circle(ctx, x + dx, y + dy, 1.6);
    ctx.fill();
  }
  // Glossy sweep.
  ctx.fillStyle = `rgba(255,255,255,${0.08 + pulse * 0.1})`;
  rr(ctx, x + 4, y + 3, TILE - 8, 10, 4);
  ctx.fill();
  // ? mark.
  ctx.fillStyle = "#fffdf5";
  ctx.font = '900 19px ui-sans-serif, system-ui, "Segoe UI", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(120,53,15,0.45)";
  ctx.shadowOffsetY = 1.5;
  ctx.shadowBlur = 0;
  ctx.fillText("?", x + TILE / 2, y + TILE / 2 + 1.5);
  ctx.shadowColor = "transparent";
  ctx.shadowOffsetY = 0;
}

function drawUsed(ctx: CanvasRenderingContext2D, x: number, y: number, w: WorldDef): void {
  ctx.fillStyle = w.brickDark;
  rr(ctx, x + 1.5, y + 1.5, TILE - 3, TILE - 3, 7);
  ctx.fill();
  ctx.fillStyle = hexA(w.brickLight, 0.28);
  rr(ctx, x + 4.5, y + 4, TILE - 9, 4, 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.22)";
  ctx.lineWidth = 2;
  rr(ctx, x + 3, y + 3, TILE - 6, TILE - 6, 6);
  ctx.stroke();
  ctx.fillStyle = "rgba(0,0,0,0.2)";
  for (const [dx, dy] of [
    [6.5, 6.5],
    [25.5, 6.5],
    [6.5, 25.5],
    [25.5, 25.5],
  ]) {
    circle(ctx, x + dx, y + dy, 1.5);
    ctx.fill();
  }
}

function drawStone(ctx: CanvasRenderingContext2D, x: number, y: number, w: WorldDef): void {
  const grad = ctx.createLinearGradient(x, y, x, y + TILE);
  grad.addColorStop(0, w.stoneLight);
  grad.addColorStop(0.35, w.stone);
  grad.addColorStop(1, w.stoneDark);
  ctx.fillStyle = grad;
  rr(ctx, x + 1, y + 1, TILE - 2, TILE - 2, 6);
  ctx.fill();
  ctx.strokeStyle = hexA(w.stoneDark, 0.9);
  ctx.lineWidth = 2;
  rr(ctx, x + 2, y + 2, TILE - 4, TILE - 4, 5);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  rr(ctx, x + 5, y + 4.5, TILE - 10, 3.5, 1.75);
  ctx.fill();
}

function drawPipe(ctx: CanvasRenderingContext2D, t: number, x: number, y: number, w: WorldDef, warp: "in" | "out" | null = null, time = 0): void {
  // Each pair is drawn once by its left column tile.
  const pairLeft = t === T.PIPE_TL || t === T.PIPE_BL ? x : x - TILE;
  const grad = ctx.createLinearGradient(pairLeft, 0, pairLeft + TILE * 2, 0);
  grad.addColorStop(0, w.pipeDark);
  grad.addColorStop(0.18, w.pipe);
  grad.addColorStop(0.34, w.pipeLight);
  grad.addColorStop(0.52, w.pipe);
  grad.addColorStop(0.86, w.pipeDark);
  grad.addColorStop(1, hexA(w.pipeDark, 0.92));
  if (t === T.PIPE_TL) {
    // Top lip.
    ctx.fillStyle = grad;
    rr(ctx, pairLeft - 4, y, TILE * 2 + 8, 19, 7);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    rr(ctx, pairLeft + 6, y + 3.5, 22, 4, 2);
    ctx.fill();
    ctx.fillStyle = hexA(w.pipeDark, 0.6);
    rr(ctx, pairLeft - 3, y + 15, TILE * 2 + 6, 4, 2);
    ctx.fill();
  } else if (t === T.PIPE_BL) {
    ctx.fillStyle = grad;
    ctx.fillRect(pairLeft + 3, y, TILE * 2 - 6, TILE + 1);
    ctx.fillStyle = "rgba(255,255,255,0.2)";
    ctx.fillRect(pairLeft + 6, y, 5, TILE + 1);
    ctx.fillStyle = hexA(w.pipeDark, 0.45);
    ctx.fillRect(pairLeft + TILE * 2 - 10, y, 4, TILE + 1);
  }
  // Warp pipes get a glowing rim and a moving arrow: down for entry, up for exit.
  if (t === T.PIPE_TL && warp) {
    const id = warp === "in";
    const pulse = 0.65 + 0.35 * Math.sin(time * 3.6);
    glow(ctx, pairLeft + TILE, y + 10, 46, id ? w.accent : w.accent2, 0.25 + pulse * 0.22);
    ctx.strokeStyle = hexA(id ? w.accent : w.accent2, 0.85);
    ctx.lineWidth = 2.6;
    rr(ctx, pairLeft - 4, y, TILE * 2 + 8, 19, 7);
    ctx.stroke();
    const cx = pairLeft + TILE;
    const cy = y + 9.5;
    const drift = Math.sin(time * 5) * 1.6;
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 2; i++) {
      const off = (id ? 1 : -1) * (i * 5.5 - 2.8 + drift);
      const tip = id ? cy + off + 3.6 : cy + off - 3.6;
      const base = id ? cy + off - 2.6 : cy + off + 2.6;
      ctx.beginPath();
      ctx.moveTo(cx - 7.5, base);
      ctx.lineTo(cx, tip);
      ctx.lineTo(cx + 7.5, base);
      ctx.lineTo(cx + 4.2, base);
      ctx.lineTo(cx, id ? tip - 3 : tip + 3);
      ctx.lineTo(cx - 4.2, base);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawPlatform(ctx: CanvasRenderingContext2D, x: number, y: number, w: WorldDef, stud = true): void {
  // Soft shadow under the slab.
  ctx.fillStyle = "rgba(15,23,42,0.16)";
  rr(ctx, x + 3, y + 13, TILE - 6, 5, 2.5);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x, y + 14);
  grad.addColorStop(0, w.stoneLight);
  grad.addColorStop(0.45, w.stone);
  grad.addColorStop(1, w.stoneDark);
  ctx.fillStyle = grad;
  rr(ctx, x + 1, y, TILE - 2, 14, 6);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  rr(ctx, x + 4, y + 2, TILE - 8, 2.6, 1.3);
  ctx.fill();
  // Accent glowing stud.
  if (stud) {
    ctx.fillStyle = hexA(w.accent, 0.8);
    circle(ctx, x + TILE / 2, y + 8.5, 2.4);
    ctx.fill();
  }
}

function drawSpikes(ctx: CanvasRenderingContext2D, x: number, y: number, w: WorldDef, cues = false): void {
  ctx.fillStyle = hexA(w.stoneDark, 0.95);
  rr(ctx, x + 1, y + 25, TILE - 2, 7, 3);
  ctx.fill();
  if (cues) {
    // High-contrast hazard stripes so spikes stand out without colour.
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#111827";
      ctx.fillRect(x + 2 + i * 7, y + 27, 7, 4);
    }
  }
  const tint = ctx.createLinearGradient(x, y + 5, x, y + 27);
  tint.addColorStop(0, "#ffffff");
  tint.addColorStop(1, w.stone);
  for (let i = 0; i < 3; i++) {
    const cx = x + 5.6 + i * 10.4;
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(cx - 5.6, y + 27);
    ctx.lineTo(cx, y + 5);
    ctx.lineTo(cx + 5.6, y + 27);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = hexA(w.stoneDark, 0.55);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.6)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - 2.2, y + 23);
    ctx.lineTo(cx - 0.4, y + 11);
    ctx.stroke();
  }
}

function drawTiles(ctx: CanvasRenderingContext2D, g: RunState, w: WorldDef, time: number, x0: number, x1: number, cues: boolean): void {
  const level = g.level;
  for (let ty = 0; ty < level.rows; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const t = tileAtLevel(level, tx, ty);
      if (t === T.EMPTY) continue;
      const x = tx * TILE;
      const y = ty * TILE;
      switch (t) {
        case T.GROUND: {
          const top = tileAtLevel(level, tx, ty - 1) !== T.GROUND;
          if (top) {
            const v = tx % 4;
            const spr = getSprite(`gt${v}`, w, TILE + 2, TILE + 4, (c) => drawGroundTile(c, 1, 4, v * 7 + 1, 5, w, true));
            if (spr) ctx.drawImage(spr, x - 1, y - 4, TILE + 2, TILE + 4);
            else drawGroundTile(ctx, x, y, tx, ty, w, true);
          } else {
            const v = (tx + ty) % 3;
            const spr = getSprite(`gp${v}`, w, TILE, TILE, (c) => drawGroundTile(c, 0, 0, v * 5 + 2, v + 2, w, false));
            if (spr) ctx.drawImage(spr, x, y, TILE, TILE);
            else drawGroundTile(ctx, x, y, tx, ty, w, false);
          }
          break;
        }
        case T.BRICK: {
          const spr = getSprite("brick", w, TILE, TILE, (c) => drawBrick(c, 0, 0, w));
          if (spr) ctx.drawImage(spr, x, y, TILE, TILE);
          else drawBrick(ctx, x, y, w);
          break;
        }
        case T.QCOIN:
          drawQuestion(ctx, x, y + bumpOffset(g, tx, ty), w, time, false);
          break;
        case T.QPOWER:
          drawQuestion(ctx, x, y + bumpOffset(g, tx, ty), w, time, true);
          break;
        case T.USED: {
          const by = y + bumpOffset(g, tx, ty);
          const spr = getSprite("used", w, TILE, TILE, (c) => drawUsed(c, 0, 0, w));
          if (spr) ctx.drawImage(spr, x, by, TILE, TILE);
          else drawUsed(ctx, x, by, w);
          break;
        }
        case T.STONE: {
          const spr = getSprite("stone", w, TILE, TILE, (c) => drawStone(c, 0, 0, w));
          if (spr) ctx.drawImage(spr, x, y, TILE, TILE);
          else drawStone(ctx, x, y, w);
          break;
        }
        case T.PIPE_TL:
        case T.PIPE_TR:
        case T.PIPE_BL:
        case T.PIPE_BR: {
          let warp: "in" | "out" | null = null;
          if (t === T.PIPE_TL) {
            for (const wp of level.warps) {
              if (wp.fromTx === tx && wp.fromTy === ty) {
                warp = "in";
                break;
              }
              if ((wp.toLevel === undefined || wp.toLevel === 0) && wp.toTx === tx && wp.toTy === ty) {
                warp = "out";
                break;
              }
            }
            if (!warp && level.warpExits.some((e) => e.tx === tx && e.ty === ty)) warp = "out";
          }
          drawPipe(ctx, t, x, y, w, warp, time);
          break;
        }
        case T.PLATFORM: {
          const spr = getSprite("platform", w, 40, 26, (c) => drawPlatform(c, 4, 4, w, false));
          if (spr) ctx.drawImage(spr, x - 4, y - 4, 40, 26);
          else drawPlatform(ctx, x, y, w, false);
          // The glowing stud keeps its slow pulse.
          const pulse = 0.65 + 0.35 * Math.sin(time * 2.6 + x * 0.05);
          ctx.fillStyle = hexA(w.accent, 0.55 + pulse * 0.35);
          circle(ctx, x + TILE / 2, y + 8.5, 2.4);
          ctx.fill();
          break;
        }
        case T.SPIKES: {
          const spr = getSprite(`spikes${cues ? 1 : 0}`, w, TILE, TILE, (c) => drawSpikes(c, 0, 0, w, cues));
          if (spr) ctx.drawImage(spr, x, y, TILE, TILE);
          else drawSpikes(ctx, x, y, w, cues);
          break;
        }
        default:
          break;
      }
    }
  }
}

/* ------------------------------- world items ------------------------------- */

function drawCoinShape(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, phase: number): void {
  const spin = Math.abs(Math.cos(time * 4.4 + phase));
  const rx = 3.5 + spin * 7.5;
  const ry = 10.5;
  glow(ctx, x, y, 22, "#fbbf24", 0.24);
  const grad = ctx.createLinearGradient(x - rx, y - ry, x + rx, y + ry);
  grad.addColorStop(0, "#fef3c7");
  grad.addColorStop(0.45, "#fbbf24");
  grad.addColorStop(1, "#d97706");
  ctx.fillStyle = grad;
  ellipse(ctx, x, y, rx, ry);
  ctx.fill();
  ctx.strokeStyle = "#b45309";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  if (rx > 5.5) {
    ctx.strokeStyle = "rgba(255,251,235,0.75)";
    ctx.lineWidth = 1.5;
    ellipse(ctx, x, y, rx * 0.52, ry * 0.58);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ellipse(ctx, x - rx * 0.34, y - ry * 0.34, rx * 0.16, ry * 0.22);
    ctx.fill();
  }
}

function drawFlag(ctx: CanvasRenderingContext2D, g: RunState, w: WorldDef, time: number, cues: boolean): void {
  const level = g.level;
  const gx = level.goalX;
  const base = level.goalBaseY;
  const top = base - 10 * TILE;
  // Pedestal.
  ctx.fillStyle = hexA(w.stoneDark, 0.9);
  rr(ctx, gx - 17, base - 10, 34, 10, 4);
  ctx.fill();
  ctx.fillStyle = w.stoneLight;
  rr(ctx, gx - 14, base - 14, 28, 7, 3);
  ctx.fill();
  // Pole.
  const pole = ctx.createLinearGradient(gx - 3, 0, gx + 3, 0);
  pole.addColorStop(0, "#e2e8f0");
  pole.addColorStop(0.5, "#f8fafc");
  pole.addColorStop(1, "#94a3b8");
  ctx.fillStyle = pole;
  rr(ctx, gx - 2.6, top + 8, 5.2, base - top - 18, 2.6);
  ctx.fill();
  // Top ball.
  glow(ctx, gx, top + 5, 22, w.accent, 0.5);
  ctx.fillStyle = w.accent;
  circle(ctx, gx, top + 5, 7);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  circle(ctx, gx - 2, top + 3, 2.4);
  ctx.fill();
  // Waving flag. It slides down the pole when Pip catches it, then rises again.
  const wave = Math.sin(time * 4) * 4;
  const wave2 = Math.sin(time * 4 + 1.2) * 4;
  const fl = top + 16 + Math.max(0, Math.min(1, g.flagDrop)) * (base - 50 - (top + 16));
  const flag = ctx.createLinearGradient(gx, fl, gx + 64, fl + 36);
  flag.addColorStop(0, w.accent2);
  flag.addColorStop(1, hexA(w.accent2, 0.82));
  ctx.fillStyle = flag;
  ctx.beginPath();
  ctx.moveTo(gx + 2.5, fl);
  ctx.quadraticCurveTo(gx + 30, fl + wave, gx + 62, fl + 14 + wave2);
  ctx.quadraticCurveTo(gx + 30, fl + 24 - wave, gx + 2.5, fl + 36);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.moveTo(gx + 2.5, fl + 4);
  ctx.lineTo(gx + 20, fl + 7 + wave * 0.5);
  ctx.lineTo(gx + 2.5, fl + 12);
  ctx.closePath();
  ctx.fill();
  // Small star mark on the flag.
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  circle(ctx, gx + 24, fl + 18 + wave2 * 0.5, 4.6);
  ctx.fill();
  ctx.fillStyle = w.accent2;
  circle(ctx, gx + 24, fl + 18 + wave2 * 0.5, 2);
  ctx.fill();

  // Boss gate: an energy curtain over the flag until the boss is beaten.
  if (level.boss && !g.bossDefeated) {
    const gy = top + 6;
    const gh = base - gy - 14;
    const pulse = 0.5 + 0.5 * Math.sin(time * 5);
    ctx.fillStyle = hexA(w.accent2, 0.16 + pulse * 0.08);
    rr(ctx, gx - 26, gy, 54, gh, 12);
    ctx.fill();
    ctx.strokeStyle = hexA(w.accent2, 0.85);
    ctx.lineWidth = 3;
    rr(ctx, gx - 26, gy, 54, gh, 12);
    ctx.stroke();
    ctx.strokeStyle = hexA(w.accent, 0.5 + pulse * 0.3);
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const ly = gy + 22 + ((i * 44 + time * 40) % (gh - 30));
      ctx.beginPath();
      ctx.moveTo(gx - 20, ly);
      ctx.lineTo(gx + 22, ly + 8);
      ctx.stroke();
    }
    if (cues) {
      // Padlock shape so the closed gate reads without colour.
      const ly = gy + gh / 2;
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(gx - 2, ly - 12, 9, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = "#fde047";
      rr(ctx, gx - 14, ly - 12, 24, 20, 4);
      ctx.fill();
      ctx.fillStyle = "#1e1b4b";
      circle(ctx, gx - 2, ly - 4, 3.2);
      ctx.fill();
      ctx.fillRect(gx - 3.6, ly - 3, 3.2, 8);
    }
  }
}

function drawCheckpoint(ctx: CanvasRenderingContext2D, x: number, feet: number, taken: boolean, w: WorldDef, time: number): void {
  ctx.fillStyle = hexA(w.stoneDark, 0.9);
  rr(ctx, x - 13, feet - 6, 26, 6, 3);
  ctx.fill();
  ctx.fillStyle = "#cbd5e1";
  rr(ctx, x - 2, feet - 78, 4, 74, 2);
  ctx.fill();
  if (taken) glow(ctx, x, feet - 78, 22, w.accent, 0.4 + 0.15 * Math.sin(time * 3));
  ctx.fillStyle = taken ? w.accent : hexA(w.stoneLight, 0.85);
  const wave = taken ? Math.sin(time * 5) * 2.5 : 0;
  ctx.beginPath();
  ctx.moveTo(x + 2, feet - 78);
  ctx.lineTo(x + 28, feet - 70 + wave);
  ctx.lineTo(x + 2, feet - 62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = taken ? w.accent2 : hexA(w.stoneDark, 0.5);
  circle(ctx, x, feet - 80, 4);
  ctx.fill();
}

/* ---------------------------------- hero ----------------------------------- */

/** Diamond mark on coins for color-blind play. */
function drawCoinCue(ctx: CanvasRenderingContext2D, x: number, y: number, s = 1): void {
  ctx.fillStyle = "rgba(30, 27, 75, 0.9)";
  ctx.beginPath();
  ctx.moveTo(x, y - 4.6 * s);
  ctx.lineTo(x + 3.6 * s, y);
  ctx.lineTo(x, y + 4.6 * s);
  ctx.lineTo(x - 3.6 * s, y);
  ctx.closePath();
  ctx.fill();
}

/** A big golden Star Coin. */
function drawBigCoin(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  const bob = Math.sin(time * 2.4 + x * 0.02) * 3;
  const cy = y + bob;
  const spin = Math.abs(Math.cos(time * 2.2 + x * 0.01));
  const rx = 9.5 + spin * 7.5;
  glow(ctx, x, cy, 36, "#fbbf24", 0.5);
  const outer = ctx.createRadialGradient(x - 4, cy - 5, 2, x, cy, 18);
  outer.addColorStop(0, "#fef9c3");
  outer.addColorStop(0.45, "#fbbf24");
  outer.addColorStop(1, "#b45309");
  ctx.fillStyle = outer;
  ellipse(ctx, x, cy, rx, 16);
  ctx.fill();
  ctx.strokeStyle = "#fff7ed";
  ctx.lineWidth = 2.2;
  ellipse(ctx, x, cy, rx, 16);
  ctx.stroke();
  // Five-point star in the middle.
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = time * 1.2 + (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? 1 : 0.44;
    const px = x + Math.cos(ang) * rx * 0.68 * r;
    const py = cy + Math.sin(ang) * 16 * 0.68 * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = "#fffbeb";
  ctx.fill();
  ctx.strokeStyle = "rgba(146, 64, 14, 0.7)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Sparkle.
  const tw = 0.5 + 0.5 * Math.sin(time * 5 + 1);
  ctx.fillStyle = `rgba(255,255,255,${0.45 + tw * 0.45})`;
  circle(ctx, x - rx * 0.5, cy - 9, 2.6);
  ctx.fill();
}

function drawPlayer(ctx: CanvasRenderingContext2D, g: RunState, palette: SkinPalette, time: number): void {
  const p = g.player;
  const big = p.big;
  const cx = p.x + p.w / 2;
  const feet = p.y + p.h;

  // Blink while invulnerable after a hit.
  let alpha = 1;
  if (p.invuln > 0 && !p.dead) alpha = 0.55 + 0.35 * Math.sin(time * 32);
  if (p.invuln > 2 && g.time < 0.5) alpha = 1;

  // Shadow on the ground below.
  if (!p.dead) {
    ctx.fillStyle = "rgba(15,23,42,0.18)";
    ellipse(ctx, cx, feet + 1.5, big ? 15 : 11, 3.6);
    ctx.fill();
  }

  ctx.save();
  ctx.globalAlpha = ctx.globalAlpha * alpha;
  ctx.translate(cx, feet);
  if (p.dead) {
    ctx.rotate((1.25 - p.deadTimer) * 9);
    ctx.scale(p.facing, 1);
  } else {
    // Landing squash and jump stretch.
    const stretch = p.onGround ? 1 - p.landSquash * 0.12 : 1 + clamp(-p.vy / 4000, -0.04, 0.08);
    ctx.scale(p.facing * (big ? 1.08 : 1) * (2 - stretch), (big ? 1.56 : 1) * stretch);
  }

  const moving = p.onGround && Math.abs(p.vx) > 25;
  const phase = p.walkPhase;
  const legSwing = moving ? Math.sin(phase) * 3.2 : 0;
  const armSwing = moving ? Math.sin(phase + Math.PI) * 3 : 0;
  const bob = moving ? -Math.abs(Math.sin(phase)) * 1.2 : 0;
  const air = !p.onGround && !p.dead;
  const rising = air && p.vy < 0;

  ctx.save();
  ctx.translate(0, bob);

  /* Back arm */
  ctx.save();
  ctx.translate(-5.5, -13.2);
  ctx.rotate(air ? (rising ? -2.1 : -1.2) : -0.25 + armSwing * 0.08);
  ctx.fillStyle = palette.shirtDark;
  rr(ctx, -2.4, 0, 4.8, 8.6, 2.4);
  ctx.fill();
  ctx.fillStyle = palette.skinDark;
  circle(ctx, 0, 8.8, 2.3);
  ctx.fill();
  ctx.restore();

  /* Back leg */
  ctx.fillStyle = palette.pantsDark;
  rr(ctx, -5.6 - legSwing * 0.5, -7.5 + (air ? -1.2 : 0), 5.2, 8, 2.4);
  ctx.fill();
  ctx.fillStyle = palette.shoe;
  rr(ctx, -6.6 - legSwing * 0.5, -3.6 + (air ? -1.6 : 0), 8.2, 4.2, 2.1);
  ctx.fill();

  /* Body */
  const torso = ctx.createLinearGradient(0, -15, 0, -5);
  torso.addColorStop(0, palette.shirt);
  torso.addColorStop(1, palette.shirtDark);
  ctx.fillStyle = torso;
  rr(ctx, -6.8, -15.2, 13.6, 10.2, 4.2);
  ctx.fill();
  // Trousers band and bib.
  ctx.fillStyle = palette.pants;
  rr(ctx, -6.4, -9.2, 12.8, 4.6, 2.2);
  ctx.fill();
  rr(ctx, -2.6, -13.4, 5.2, 6.2, 1.8);
  ctx.fill();
  ctx.fillStyle = palette.accentDot;
  circle(ctx, 0, -11.4, 1.25);
  ctx.fill();

  /* Front leg */
  ctx.fillStyle = palette.pants;
  rr(ctx, 0.4 + legSwing * 0.5, -7.5 + (air ? -2.2 : 0), 5.4, 8.2, 2.4);
  ctx.fill();
  ctx.fillStyle = palette.shoe;
  rr(ctx, 0.2 + legSwing * 0.5, -3.8 + (air ? -2.6 : 0), 8.6, 4.3, 2.15);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  rr(ctx, 1.6 + legSwing * 0.5, -3.2 + (air ? -2.6 : 0), 4.6, 1.4, 0.7);
  ctx.fill();

  /* Head */
  const headOff = air ? -0.6 : 0;
  ctx.save();
  ctx.translate(0.6, headOff);
  // Ear.
  ctx.fillStyle = palette.skinDark;
  circle(ctx, -4.6, -21.2, 2.5);
  ctx.fill();
  // Face.
  const face = ctx.createLinearGradient(0, -29, 0, -14);
  face.addColorStop(0, palette.skin);
  face.addColorStop(1, palette.skinDark);
  ctx.fillStyle = face;
  circle(ctx, 0.4, -21.6, 7.8);
  ctx.fill();
  // Hair at the back.
  ctx.fillStyle = "#4b2e1e";
  ctx.beginPath();
  ctx.moveTo(-6.8, -23.5);
  ctx.quadraticCurveTo(-5.2, -17.2, -3.2, -15.6);
  ctx.lineTo(-2.6, -20.4);
  ctx.closePath();
  ctx.fill();
  // Eye.
  if (p.dead) {
    ctx.strokeStyle = "#3b2317";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(1.6, -24);
    ctx.lineTo(5, -20.8);
    ctx.moveTo(5, -24);
    ctx.lineTo(1.6, -20.8);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#ffffff";
    ellipse(ctx, 3.4, -22.8, 2.3, 2.9);
    ctx.fill();
    ctx.fillStyle = "#1f2937";
    ellipse(ctx, 4.1, -22.6, 1.25, 1.7);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    circle(ctx, 4.5, -23.3, 0.55);
    ctx.fill();
    // Brow.
    ctx.strokeStyle = "#4b2e1e";
    ctx.lineWidth = 1.3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(1.2, -26.2);
    ctx.lineTo(5.8, -25.3);
    ctx.stroke();
  }
  // Nose.
  ctx.fillStyle = palette.skin;
  circle(ctx, 7.6, -20.2, 2.4);
  ctx.fill();
  ctx.fillStyle = hexA(palette.skinDark, 0.7);
  circle(ctx, 8, -19.8, 0.9);
  ctx.fill();
  // Smile.
  if (!p.dead) {
    ctx.strokeStyle = "#7c4a2d";
    ctx.lineWidth = 1.15;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(4.2, -19.2, 2.3, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  // Cap dome.
  const cap = ctx.createLinearGradient(0, -32, 0, -24);
  cap.addColorStop(0, palette.cap);
  cap.addColorStop(1, palette.capDark);
  ctx.fillStyle = cap;
  ctx.beginPath();
  ctx.arc(0.4, -24.4, 8.3, Math.PI, TAU);
  ctx.closePath();
  ctx.fill();
  // Cap brim.
  ctx.fillStyle = palette.capDark;
  rr(ctx, 1.2, -25.6, 12.4, 3.8, 1.9);
  ctx.fill();
  ctx.fillStyle = hexA("#ffffff", 0.25);
  rr(ctx, 2.8, -25.1, 7, 1.3, 0.65);
  ctx.fill();
  // Cap button and emblem.
  ctx.fillStyle = palette.capDark;
  circle(ctx, 0.4, -33, 1.7);
  ctx.fill();
  ctx.fillStyle = palette.accentDot;
  circle(ctx, 0.2, -28.4, 2.1);
  ctx.fill();
  ctx.restore();

  /* Scarf */
  const flutter = moving || air ? Math.sin(time * 14) * 1.8 : Math.sin(time * 2.4) * 0.8;
  ctx.fillStyle = palette.scarf;
  rr(ctx, -6.6, -16.8, 14, 4.2, 2.1);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-5.6, -15.6);
  ctx.quadraticCurveTo(-11.5, -15.2 + flutter * 0.5, -15.5 - (moving ? 1.6 : 0), -12.6 - flutter);
  ctx.lineTo(-14.6 - (moving ? 1.6 : 0), -9.4 - flutter);
  ctx.quadraticCurveTo(-10.2, -12.2 - flutter * 0.4, -5, -12.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = hexA("#ffffff", 0.22);
  rr(ctx, -6, -16.2, 12.6, 1.4, 0.7);
  ctx.fill();

  /* Front arm */
  ctx.save();
  ctx.translate(5.2, -13.4);
  ctx.rotate(air ? (rising ? -2.3 : -1.5) : 0.2 + armSwing * 0.09);
  ctx.fillStyle = palette.shirt;
  rr(ctx, -2.3, 0, 4.8, 8.4, 2.4);
  ctx.fill();
  ctx.fillStyle = palette.skin;
  circle(ctx, 0.2, 8.9, 2.5);
  ctx.fill();
  ctx.restore();

  ctx.restore(); // bob
  ctx.restore();
}

/* --------------------------------- enemies --------------------------------- */

function drawEnemyShadow(ctx: CanvasRenderingContext2D, x: number, feet: number, rx: number): void {
  ctx.fillStyle = "rgba(15,23,42,0.16)";
  ellipse(ctx, x, feet + 1.5, rx, rx * 0.3);
  ctx.fill();
}

function drawWalker(ctx: CanvasRenderingContext2D, e: EnemyState, time: number): void {
  const b = ENEMIES.walker;
  const x = e.x;
  const feet = e.y;
  if (e.state === "squashed") {
    const k = clamp(e.timer / 0.45, 0, 1);
    ctx.globalAlpha = k * 0.9;
    ctx.fillStyle = b.color;
    ellipse(ctx, x, feet - 5, e.w / 2 + 2, 7 * k + 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    return;
  }
  drawEnemyShadow(ctx, x, feet, e.w / 2);
  const step = Math.sin(time * 9 + e.id) * 2.4 * e.dir;
  // Feet.
  ctx.fillStyle = "#4c1d95";
  rr(ctx, x - 11 - step, feet - 6, 9, 6, 3);
  ctx.fill();
  rr(ctx, x + 2 + step, feet - 6, 9, 6, 3);
  ctx.fill();
  // Angry eyebrows.
  ctx.strokeStyle = "#3b0764";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 9, feet - 20);
  ctx.lineTo(x - 3, feet - 17.5);
  ctx.moveTo(x + 9, feet - 20);
  ctx.lineTo(x + 3, feet - 17.5);
  ctx.stroke();
  // Body: purple squircle.
  const grad = ctx.createLinearGradient(0, feet - e.h, 0, feet - 4);
  grad.addColorStop(0, "#b39cfb");
  grad.addColorStop(0.55, b.color);
  grad.addColorStop(1, "#6d28d9");
  ctx.fillStyle = grad;
  rr(ctx, x - e.w / 2, feet - e.h, e.w, e.h - 2, 10);
  ctx.fill();
  // Belly shine.
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  rr(ctx, x - 8, feet - e.h + 3, 8, 4, 2);
  ctx.fill();
  // Eyes.
  const look = e.dir * 1.6;
  ctx.fillStyle = "#ffffff";
  ellipse(ctx, x - 5.2 + look, feet - 13, 3.4, 4.2);
  ctx.fill();
  ellipse(ctx, x + 5.2 + look, feet - 13, 3.4, 4.2);
  ctx.fill();
  ctx.fillStyle = "#1e1b4b";
  ellipse(ctx, x - 4.6 + look * 1.5, feet - 12.8, 1.7, 2.2);
  ctx.fill();
  ellipse(ctx, x + 5.8 + look * 1.5, feet - 12.8, 1.7, 2.2);
  ctx.fill();
  // Mouth.
  ctx.strokeStyle = "#3b0764";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x + look * 0.5, feet - 7.5, 2.8, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();
}

function drawHopper(ctx: CanvasRenderingContext2D, e: EnemyState, time: number): void {
  const b = ENEMIES.hopper;
  const x = e.x;
  const feet = e.y;
  if (e.state === "squashed") {
    const k = clamp(e.timer / 0.45, 0, 1);
    ctx.globalAlpha = k * 0.9;
    ctx.fillStyle = b.color;
    ellipse(ctx, x, feet - 5, e.w / 2 + 2, 7 * k + 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    return;
  }
  drawEnemyShadow(ctx, x, feet, e.w / 2);
  const air = !e.onGround;
  const bounce = air ? 0 : Math.sin(time * 10 + e.id) * 0.8;
  ctx.save();
  ctx.translate(x, feet);
  if (air) ctx.scale(0.94, 1.08);
  // Ears.
  ctx.fillStyle = b.color;
  rr(ctx, -8, -e.h - 8, 6, 11, 3);
  ctx.fill();
  rr(ctx, 2, -e.h - 8, 6, 11, 3);
  ctx.fill();
  ctx.fillStyle = b.accent;
  rr(ctx, -6.6, -e.h - 6, 3, 6, 1.5);
  ctx.fill();
  rr(ctx, 3.4, -e.h - 6, 3, 6, 1.5);
  ctx.fill();
  // Feet.
  ctx.fillStyle = "#9a3412";
  rr(ctx, -11, -5 + bounce, 9, 5, 2.5);
  ctx.fill();
  rr(ctx, 2, -5 - bounce, 9, 5, 2.5);
  ctx.fill();
  // Body.
  const grad = ctx.createLinearGradient(0, -e.h, 0, -3);
  grad.addColorStop(0, "#fdba74");
  grad.addColorStop(0.5, b.color);
  grad.addColorStop(1, "#c2410c");
  ctx.fillStyle = grad;
  rr(ctx, -e.w / 2, -e.h, e.w, e.h - 2, 11);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.24)";
  rr(ctx, -8, -e.h + 3, 8, 4, 2);
  ctx.fill();
  // Eyes look toward travel direction.
  const look = e.dir * 1.8;
  ctx.fillStyle = "#ffffff";
  ellipse(ctx, -4.6 + look, -15, 3.4, 4.1);
  ctx.fill();
  ellipse(ctx, 5.2 + look, -15, 3.4, 4.1);
  ctx.fill();
  ctx.fillStyle = "#431407";
  ellipse(ctx, -4 + look * 1.4, -14.8, 1.7, 2.2);
  ctx.fill();
  ellipse(ctx, 5.8 + look * 1.4, -14.8, 1.7, 2.2);
  ctx.fill();
  // Small front teeth.
  ctx.fillStyle = "#fff7ed";
  rr(ctx, -2.6 + look * 0.4, -8.4, 2.6, 3, 1);
  ctx.fill();
  rr(ctx, 0.4 + look * 0.4, -8.4, 2.6, 3, 1);
  ctx.fill();
  ctx.restore();
}

function drawFlyer(ctx: CanvasRenderingContext2D, e: EnemyState, time: number): void {
  const b = ENEMIES.flyer;
  const x = e.x;
  const cy = e.y - e.h / 2;
  if (e.state === "squashed") {
    const k = clamp(e.timer / 0.45, 0, 1);
    ctx.globalAlpha = k * 0.85;
    ctx.fillStyle = b.color;
    ellipse(ctx, x, cy, e.w / 2 + 2, 6 * k + 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    return;
  }
  const flap = Math.sin(time * 15 + e.phase) * 0.65;
  // Wings.
  ctx.fillStyle = hexA("#bae6fd", 0.95);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(x + side * 9, cy - 3);
    ctx.rotate(side * (0.35 + flap));
    ellipse(ctx, side * 10, -3, 12, 5.5);
    ctx.fill();
    ctx.restore();
  }
  // Body.
  const grad = ctx.createLinearGradient(0, cy - 12, 0, cy + 11);
  grad.addColorStop(0, "#7dd3fc");
  grad.addColorStop(0.5, b.color);
  grad.addColorStop(1, "#0369a1");
  ctx.fillStyle = grad;
  rr(ctx, x - 14, cy - 11, 28, 22, 10);
  ctx.fill();
  // Belly.
  ctx.fillStyle = "rgba(255,255,255,0.3)";
  ellipse(ctx, x, cy + 5, 8, 4);
  ctx.fill();
  // Eyes.
  const look = e.dir * 1.5;
  ctx.fillStyle = "#ffffff";
  ellipse(ctx, x - 4.6 + look, cy - 3, 3.3, 4);
  ctx.fill();
  ellipse(ctx, x + 5 + look, cy - 3, 3.3, 4);
  ctx.fill();
  ctx.fillStyle = "#0c4a6e";
  ellipse(ctx, x - 4 + look * 1.4, cy - 3, 1.6, 2.1);
  ctx.fill();
  ellipse(ctx, x + 5.6 + look * 1.4, cy - 3, 1.6, 2.1);
  ctx.fill();
  // Beak.
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.moveTo(x + look - 3, cy + 4.5);
  ctx.lineTo(x + look + 3, cy + 4.5);
  ctx.lineTo(x + look, cy + 9);
  ctx.closePath();
  ctx.fill();
}

function drawSpiky(ctx: CanvasRenderingContext2D, e: EnemyState, time: number): void {
  const b = ENEMIES.spiky;
  const x = e.x;
  const feet = e.y;
  if (e.state === "squashed") {
    const k = clamp(e.timer / 0.45, 0, 1);
    ctx.globalAlpha = k * 0.85;
    ctx.fillStyle = b.color;
    ellipse(ctx, x, feet - 5, e.w / 2 + 2, 7 * k + 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    return;
  }
  drawEnemyShadow(ctx, x, feet, e.w / 2);
  const step = Math.sin(time * 9 + e.id) * 2 * e.dir;
  ctx.fillStyle = "#7f1d1d";
  rr(ctx, x - 12 - step, feet - 6, 9, 6, 3);
  ctx.fill();
  rr(ctx, x + 3 + step, feet - 6, 9, 6, 3);
  ctx.fill();
  // Spikes around the top.
  const spikeGrad = ctx.createLinearGradient(0, feet - e.h - 9, 0, feet - 4);
  spikeGrad.addColorStop(0, "#fff1f2");
  spikeGrad.addColorStop(0.5, "#fca5a5");
  spikeGrad.addColorStop(1, "#b91c1c");
  ctx.fillStyle = spikeGrad;
  const spikes: [number, number, number, number][] = [
    [-11, -14, -15, -24],
    [-5, -20, -6, -31],
    [2, -21, 3, -32],
    [9, -16, 14, -25],
    [-13, -7, -22, -8],
    [13, -7, 22, -8],
  ];
  for (const [bx, by, tipX, tipY] of spikes) {
    ctx.beginPath();
    ctx.moveTo(x + bx - 4, feet + by + 3);
    ctx.lineTo(x + tipX, feet + tipY);
    ctx.lineTo(x + bx + 4, feet + by + 3);
    ctx.closePath();
    ctx.fill();
  }
  // Round body.
  const grad = ctx.createLinearGradient(0, feet - e.h, 0, feet - 3);
  grad.addColorStop(0, "#f87171");
  grad.addColorStop(0.55, b.color);
  grad.addColorStop(1, "#991b1b");
  ctx.fillStyle = grad;
  rr(ctx, x - e.w / 2, feet - e.h, e.w, e.h - 2, 11);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  rr(ctx, x - 8, feet - e.h + 3, 8, 4, 2);
  ctx.fill();
  // Angry eyes.
  const look = e.dir * 1.4;
  ctx.fillStyle = "#ffffff";
  ellipse(ctx, x - 5 + look, feet - 13, 3.3, 3.9);
  ctx.fill();
  ellipse(ctx, x + 5.5 + look, feet - 13, 3.3, 3.9);
  ctx.fill();
  ctx.fillStyle = "#450a0a";
  ellipse(ctx, x - 4.4 + look * 1.5, feet - 12.8, 1.6, 2);
  ctx.fill();
  ellipse(ctx, x + 6.1 + look * 1.5, feet - 12.8, 1.6, 2);
  ctx.fill();
  ctx.strokeStyle = "#7f1d1d";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 8.6 + look, feet - 18.4);
  ctx.lineTo(x - 2.4 + look, feet - 16.6);
  ctx.moveTo(x + 9 + look, feet - 18.4);
  ctx.lineTo(x + 2.8 + look, feet - 16.6);
  ctx.stroke();
}

function drawBoss(ctx: CanvasRenderingContext2D, e: EnemyState, w: WorldDef, time: number, playerX: number): void {
  if (e.state === "dead") return;
  const x = e.x;
  const feet = e.y;
  const bw = e.w;
  const bh = e.h;
  const top = feet - bh;
  drawEnemyShadow(ctx, x, feet, bw * 0.46);
  const faceDir = playerX >= x ? 1 : -1;
  const phase = 1 - e.hp / Math.max(1, e.maxHp);
  const bounce = e.onGround ? Math.sin(time * 5) * 1.5 : 0;
  const flash = e.hurt > 0 ? Math.max(0, Math.sin(e.hurt * 34)) : 0;

  ctx.save();
  ctx.translate(x, feet + bounce);

  // Fists.
  const fistRaise = e.onGround ? 0 : -10;
  ctx.fillStyle = "#334155";
  circle(ctx, -bw / 2 - 2, -22 + fistRaise, 13);
  ctx.fill();
  circle(ctx, bw / 2 + 2, -22 + fistRaise, 13);
  ctx.fill();
  ctx.fillStyle = "#475569";
  circle(ctx, -bw / 2 - 4, -25 + fistRaise, 7);
  ctx.fill();
  circle(ctx, bw / 2, -25 + fistRaise, 7);
  ctx.fill();

  // Feet.
  ctx.fillStyle = "#0f172a";
  rr(ctx, -bw * 0.42, -12, 26, 12, 6);
  ctx.fill();
  rr(ctx, bw * 0.42 - 26, -12, 26, 12, 6);
  ctx.fill();

  // Horns.
  ctx.fillStyle = w.accent2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * (bw * 0.28), -bh + 12);
    ctx.lineTo(side * (bw * 0.44), -bh - 10);
    ctx.lineTo(side * (bw * 0.42), -bh + 26);
    ctx.closePath();
    ctx.fill();
  }

  // Body.
  const body = ctx.createLinearGradient(0, -bh, 0, 0);
  body.addColorStop(0, w.id === 3 ? "#6d28d9" : "#64748b");
  body.addColorStop(0.5, w.id === 3 ? "#4c1d95" : "#3f3f5f");
  body.addColorStop(1, w.id === 3 ? "#2e1065" : "#1e1b3a");
  ctx.fillStyle = body;
  rr(ctx, -bw / 2, -bh, bw, bh - 4, 20);
  ctx.fill();
  // Belly.
  ctx.fillStyle = hexA(w.accent, 0.32 + phase * 0.2);
  ellipse(ctx, 0, -bh * 0.3, bw * 0.27, bh * 0.22);
  ctx.fill();
  // Top shine.
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  rr(ctx, -bw * 0.36, -bh + 8, bw * 0.34, 7, 3.5);
  ctx.fill();

  // Eyes.
  const eyeY = -bh * 0.66;
  const look = faceDir * 4;
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#ffffff";
    ellipse(ctx, side * 15 + look, eyeY, 10.5, 11.5);
    ctx.fill();
    ctx.fillStyle = phase >= 0.66 ? "#dc2626" : "#1e1b4b";
    ellipse(ctx, side * 15 + look * 1.5 + faceDir * 2, eyeY + 1, 5.2, 6.4);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    circle(ctx, side * 15 + look * 1.5 + faceDir * 2 - 1.8, eyeY - 2, 1.8);
    ctx.fill();
  }
  // Angry brows.
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-28 + look, eyeY - 15);
  ctx.lineTo(-7 + look, eyeY - 8);
  ctx.moveTo(28 + look, eyeY - 15);
  ctx.lineTo(7 + look, eyeY - 8);
  ctx.stroke();
  // Mouth with teeth.
  ctx.fillStyle = "#0f172a";
  rr(ctx, -18 + look * 0.4, -bh * 0.36, 36, 13, 6);
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  for (let i = 0; i < 4; i++) {
    const tx = -14 + i * 8 + look * 0.4;
    ctx.beginPath();
    ctx.moveTo(tx, -bh * 0.36 + 1);
    ctx.lineTo(tx + 6, -bh * 0.36 + 1);
    ctx.lineTo(tx + 3, -bh * 0.36 + 8);
    ctx.closePath();
    ctx.fill();
  }
  // Crown.
  ctx.fillStyle = "#fbbf24";
  ctx.strokeStyle = "#b45309";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-20, -bh + 4);
  ctx.lineTo(-22, -bh - 14);
  ctx.lineTo(-10, -bh - 5);
  ctx.lineTo(0, -bh - 18);
  ctx.lineTo(10, -bh - 5);
  ctx.lineTo(22, -bh - 14);
  ctx.lineTo(20, -bh + 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = w.accent2;
  circle(ctx, 0, -bh - 3, 3.4);
  ctx.fill();

  // Hit flash.
  if (flash > 0.05) {
    ctx.fillStyle = `rgba(255,255,255,${flash * 0.5})`;
    rr(ctx, -bw / 2 - 8, -bh - 16, bw + 16, bh + 14, 22);
    ctx.fill();
  }
  ctx.restore();
}

/* --------------------------------- items ----------------------------------- */

function drawBerry(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, time: number, cues = false): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  glow(ctx, cx, cy, 26, "#fb7185", 0.35);
  // Leaf.
  ctx.fillStyle = "#34d399";
  rr(ctx, cx - 2, y - 4, 9, 5, 2.5);
  ctx.fill();
  const grad = ctx.createRadialGradient(cx - 4, cy - 5, 1, cx, cy, 15);
  grad.addColorStop(0, "#fecdd3");
  grad.addColorStop(0.45, "#fb7185");
  grad.addColorStop(1, "#be123c");
  ctx.fillStyle = grad;
  circle(ctx, cx, cy + 1, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(136,19,55,0.55)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Seeds.
  ctx.fillStyle = "#fff1f2";
  for (const [dx, dy] of [
    [-4.5, -2],
    [3.5, -3.5],
    [0, 4],
    [4.5, 3],
    [-4, 4.5],
  ]) {
    circle(ctx, cx + dx, cy + 1 + dy, 1.2);
    ctx.fill();
  }
  if (cues) {
    // White diamond mark so a power berry reads without colour.
    ctx.save();
    ctx.translate(cx, cy + 1);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = "#ffffff";
    rr(ctx, -3.8, -3.8, 7.6, 7.6, 1.4);
    ctx.fill();
    ctx.strokeStyle = "#881337";
    ctx.lineWidth = 1.4;
    rr(ctx, -3.8, -3.8, 7.6, 7.6, 1.4);
    ctx.stroke();
    ctx.restore();
  }
  // Sparkle.
  const sp = 0.5 + 0.5 * Math.sin(time * 6);
  ctx.fillStyle = `rgba(255,255,255,${0.5 + sp * 0.4})`;
  circle(ctx, cx - 6, cy - 6, 2.2);
  ctx.fill();
}

/** Gems (diamond, ruby, emerald) and green extra life hearts. */
function drawPickup(
  ctx: CanvasRenderingContext2D,
  kind: PickupKind,
  x: number,
  y: number,
  time: number,
  cues = false
): void {
  const bob = Math.sin(time * 3 + x * 0.03) * 2;
  const cx = x;
  const cy = y + bob;
  const sparkle = 0.5 + 0.5 * Math.sin(time * 5 + x * 0.05);

  if (kind === "life") {
    glow(ctx, cx, cy, 22, "#22c55e", 0.4);
    const pulse = 1 + Math.sin(time * 6) * 0.05;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    // Heart shape.
    ctx.beginPath();
    ctx.moveTo(0, 9);
    ctx.bezierCurveTo(-15, -1, -11, -13, 0, -5);
    ctx.bezierCurveTo(11, -13, 15, -1, 0, 9);
    ctx.closePath();
    const grad = ctx.createRadialGradient(-4, -5, 1, 0, 0, 14);
    grad.addColorStop(0, "#bbf7d0");
    grad.addColorStop(0.45, "#22c55e");
    grad.addColorStop(1, "#15803d");
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = "rgba(20,83,45,0.7)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // White plus: reads as an extra life without colour.
    ctx.fillStyle = "#ffffff";
    rr(ctx, -4.2, -4.4, 8.4, 2.6, 1.2);
    ctx.fill();
    rr(ctx, -1.3, -7.2, 2.6, 8.2, 1.2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = `rgba(255,255,255,${0.35 + sparkle * 0.45})`;
    circle(ctx, cx - 7, cy - 8, 1.7);
    ctx.fill();
    return;
  }

  const gem = GEMS[kind];
  glow(ctx, cx, cy, 18, gem.color, 0.32);
  ctx.save();
  ctx.translate(cx, cy);
  if (kind === "diamond") {
    // Brilliant cut with a pointed top and bottom.
    const grad = ctx.createLinearGradient(0, -11, 0, 11);
    grad.addColorStop(0, "#e0f2fe");
    grad.addColorStop(0.45, "#67e8f9");
    grad.addColorStop(1, "#0891b2");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8.5, -3.5);
    ctx.lineTo(0, 11);
    ctx.lineTo(-8.5, -3.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(8,51,68,0.65)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-8.5, -3.5);
    ctx.lineTo(8.5, -3.5);
    ctx.moveTo(0, -11);
    ctx.lineTo(-3.5, -3.5);
    ctx.lineTo(0, 11);
    ctx.moveTo(0, -11);
    ctx.lineTo(3.5, -3.5);
    ctx.lineTo(0, 11);
    ctx.stroke();
    if (cues) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(8.5, -3.5);
      ctx.lineTo(0, 11);
      ctx.lineTo(-8.5, -3.5);
      ctx.closePath();
      ctx.stroke();
    }
  } else if (kind === "ruby") {
    const grad = ctx.createRadialGradient(-3, -4, 1, 0, 0, 13);
    grad.addColorStop(0, "#fecdd3");
    grad.addColorStop(0.45, "#fb7185");
    grad.addColorStop(1, "#be123c");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-8, -9);
    ctx.lineTo(8, -9);
    ctx.lineTo(11, 0);
    ctx.lineTo(8, 9);
    ctx.lineTo(-8, 9);
    ctx.lineTo(-11, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(136,19,55,0.6)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 1;
    ctx.strokeRect(-5, -5, 10, 10);
    if (cues) {
      // White ring inside the gem: a ruby reads without colour.
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.6;
      circle(ctx, 0, 0, 4.2);
      ctx.stroke();
    }
  } else {
    // Emerald: stepped rectangle with cut corners.
    const grad = ctx.createLinearGradient(0, -9, 0, 9);
    grad.addColorStop(0, "#bbf7d0");
    grad.addColorStop(0.45, "#4ade80");
    grad.addColorStop(1, "#15803d");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-7, -9);
    ctx.lineTo(7, -9);
    ctx.lineTo(10, -5);
    ctx.lineTo(10, 5);
    ctx.lineTo(7, 9);
    ctx.lineTo(-7, 9);
    ctx.lineTo(-10, 5);
    ctx.lineTo(-10, -5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(20,83,45,0.65)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-6, -3);
    ctx.lineTo(6, -3);
    ctx.moveTo(-6, 3);
    ctx.lineTo(6, 3);
    ctx.stroke();
    if (cues) {
      // White square inside the gem: an emerald reads without colour.
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-3.4, -3.4, 6.8, 6.8);
    }
  }
  ctx.restore();
  // Glint.
  ctx.fillStyle = `rgba(255,255,255,${0.45 + sparkle * 0.5})`;
  circle(ctx, cx - 3.5, cy - 6, 1.7);
  ctx.fill();
}

/* ---------------------------------- HUD ------------------------------------ */

function pill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string): void {
  ctx.fillStyle = fill;
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 1;
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, h / 2);
  ctx.stroke();
}

function timeText(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

function drawHud(ctx: CanvasRenderingContext2D, g: RunState, w: WorldDef, time: number, cues: boolean): void {
  const hud = (a: number) => `rgba(${w.hud}, ${a})`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  // Left: level chip.
  const title = `World ${w.id + 1} · ${g.level.name}`;
  ctx.font = '700 12px ui-sans-serif, system-ui, "Segoe UI", sans-serif';
  const titleW = ctx.measureText(title).width;
  pill(ctx, 16, 14, titleW + 44, 30, hud(0.72));
  ctx.fillStyle = w.accent;
  circle(ctx, 32, 29, 5);
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.fillText(title, 44, 29.5);

  // Right: coins and timer chips.
  const timeStr = timeText(g.timeLeft);
  const timeW = 94;
  const rx = VIEW_W - 16 - timeW;
  const low = g.timeLeft <= 30;
  pill(ctx, rx, 14, timeW, 30, low ? "rgba(127, 29, 29, 0.82)" : hud(0.72));
  // Clock icon.
  ctx.strokeStyle = low ? "#fecaca" : "#f8fafc";
  ctx.lineWidth = 1.8;
  circle(ctx, rx + 16, 29, 6.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(rx + 16, 29);
  ctx.lineTo(rx + 16, 25.4);
  ctx.moveTo(rx + 16, 29);
  ctx.lineTo(rx + 18.8, 30.4);
  ctx.stroke();
  ctx.fillStyle = low ? "#fee2e2" : "#f8fafc";
  ctx.font = '700 13px ui-sans-serif, system-ui, "Segoe UI", sans-serif';
  ctx.fillText(timeStr, rx + 29, 29.5);

  const coinStr = `x ${g.coins}`;
  const coinW = 78;
  const cx0 = rx - 8 - coinW;
  pill(ctx, cx0, 14, coinW, 30, hud(0.72));
  drawCoinShape(ctx, cx0 + 19, 27, time * 0.6, 0);
  if (cues) drawCoinCue(ctx, cx0 + 19, 27, 0.8);
  ctx.fillStyle = "#fde047";
  ctx.font = '800 13px ui-sans-serif, system-ui, "Segoe UI", sans-serif';
  ctx.fillText(coinStr, cx0 + 34, 27.5);
  // Green bar: how close Pip is to the next extra life at 100 coins.
  const prog = g.coins > 0 ? (g.coins % SCORE.extraLifeAt) / SCORE.extraLifeAt : 0;
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  rr(ctx, cx0 + 12, 38, 54, 3, 1.5);
  ctx.fill();
  if (prog > 0) {
    ctx.fillStyle = "#4ade80";
    rr(ctx, cx0 + 12, 38, Math.max(2, 54 * prog), 3, 1.5);
    ctx.fill();
  }

  // Gems chip, left of the coin chip.
  const gemTotal = g.pickupsState.filter((pk) => pk.kind !== "life").length;
  if (gemTotal > 0) {
    const gw = 58;
    const gx = cx0 - 6 - gw;
    pill(ctx, gx, 14, gw, 30, hud(0.72));
    drawPickup(ctx, "diamond", gx + 15, 29, time * 0.9, false);
    ctx.fillStyle = "#a5f3fc";
    ctx.font = '800 13px ui-sans-serif, system-ui, "Segoe UI", sans-serif';
    ctx.fillText(`x ${g.gems}`, gx + 28, 29.5);
  }

  // Boss bar.
  const boss = g.enemies.find((e) => e.kind === "boss");
  if (boss && boss.state === "alive") {
    const bw = 340;
    const bx = (VIEW_W - bw) / 2;
    const by = 60;
    pill(ctx, bx - 14, by - 20, bw + 28, 48, hud(0.72));
    ctx.fillStyle = "#fecaca";
    ctx.font = '800 11px ui-sans-serif, system-ui, "Segoe UI", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(`${g.level.bossName.toUpperCase()}`, VIEW_W / 2, by - 7);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    rr(ctx, bx, by + 4, bw, 12, 6);
    ctx.fill();
    const pct = clamp(boss.hp / Math.max(1, boss.maxHp), 0, 1);
    if (pct > 0) {
      const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      grad.addColorStop(0, w.accent2);
      grad.addColorStop(1, "#fbbf24");
      ctx.fillStyle = grad;
      rr(ctx, bx, by + 4, Math.max(12, bw * pct), 12, 6);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.3)";
      rr(ctx, bx + 3, by + 6, Math.max(6, bw * pct - 6), 3, 1.5);
      ctx.fill();
    }
    ctx.fillStyle = "#f8fafc";
    ctx.font = '800 10px ui-sans-serif, system-ui, "Segoe UI", sans-serif';
    ctx.fillText(`${boss.hp} / ${boss.maxHp} HITS`, VIEW_W / 2, by + 10);
    ctx.textAlign = "left";
  } else if (g.combo >= 2) {
    ctx.textAlign = "center";
    const label = `COMBO x${Math.min(4, g.combo)}`;
    ctx.font = '800 12px ui-sans-serif, system-ui, "Segoe UI", sans-serif';
    const tw = ctx.measureText(label).width;
    pill(ctx, VIEW_W / 2 - tw / 2 - 14, 56, tw + 28, 26, hud(0.7));
    ctx.fillStyle = "#fde047";
    ctx.fillText(label, VIEW_W / 2, 69.5);
    ctx.textAlign = "left";
  }
}

/* -------------------------------- particles -------------------------------- */

function drawParticles(ctx: CanvasRenderingContext2D, g: RunState): void {
  for (const p of g.particles) {
    const k = clamp(p.life / p.maxLife, 0, 1);
    if (p.kind === "dust") {
      ctx.globalAlpha = k * 0.65;
      ctx.fillStyle = p.color;
      circle(ctx, p.x, p.y, p.size * (1.2 - k * 0.5));
      ctx.fill();
    } else if (p.kind === "ring") {
      ctx.globalAlpha = k * 0.9;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3 * k + 1;
      circle(ctx, p.x, p.y, p.size + (1 - k) * 26);
      ctx.stroke();
    } else if (p.kind === "shard") {
      ctx.globalAlpha = Math.min(1, k * 2);
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      rr(ctx, -p.size / 2, -p.size / 2, p.size, p.size, 1.5);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.globalAlpha = Math.min(1, k * 1.6);
      ctx.fillStyle = p.color;
      circle(ctx, p.x, p.y, p.size * (0.5 + k * 0.6));
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawTexts(ctx: CanvasRenderingContext2D, g: RunState): void {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '800 14px ui-sans-serif, system-ui, "Segoe UI", sans-serif';
  for (const t of g.texts) {
    const k = clamp(t.life / t.maxLife, 0, 1);
    ctx.globalAlpha = Math.min(1, k * 2.4);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "rgba(15,23,42,0.72)";
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
}

/* --------------------------------- weather --------------------------------- */

function drawAmbient(ctx: CanvasRenderingContext2D, w: WorldDef, time: number, calm: boolean): void {
  const kind = w.ambient;
  const count = kind === "snow" ? 46 : kind === "star" ? 20 : kind === "petal" ? 16 : kind === "bubble" ? 16 : kind === "ember" ? 22 : 18;
  const rises = kind === "star" || kind === "bubble" || kind === "ember";
  for (let i = 0; i < count; i++) {
    const speed = kind === "snow" ? 26 + hash(i * 2.1) * 26 : kind === "star" ? 12 : kind === "bubble" ? 22 + hash(i * 2.7) * 18 : kind === "ember" ? 30 + hash(i * 2.1) * 24 : 18 + hash(i * 3.3) * 16;
    const t = calm ? 0 : time;
    const x = ((hash(i * 5.1) * (VIEW_W + 160) + t * (kind === "sand" ? 46 : kind === "snow" ? -14 : kind === "bubble" ? 8 : 12) + Math.sin(t * 0.9 + i) * 14) % (VIEW_W + 160) + VIEW_W + 160) % (VIEW_W + 160) - 80;
    const y = rises ? VIEW_H - ((hash(i * 7.3) * (VIEW_H + 100) + t * speed) % (VIEW_H + 100)) : ((hash(i * 7.3) * (VIEW_H + 60) + t * speed) % (VIEW_H + 60)) - 30;
    if (kind === "bubble") {
      ctx.strokeStyle = `rgba(220, 250, 255, ${0.35 + hash(i) * 0.35})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x + Math.sin(t * 1.3 + i) * 6, y, 2.6 + hash(i * 1.9) * 3.4, 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === "ember") {
      const glow = 0.45 + 0.45 * Math.abs(Math.sin(t * 3 + i));
      ctx.fillStyle = `rgba(255, 150, 70, ${glow})`;
      circle(ctx, x + Math.sin(t * 1.7 + i) * 8, y, 1.4 + hash(i * 2.3) * 1.8);
      ctx.fill();
    } else if (kind === "snow") {
      ctx.fillStyle = `rgba(255,255,255,${0.45 + hash(i) * 0.4})`;
      circle(ctx, x, y, 1.6 + hash(i * 1.3) * 2.2);
      ctx.fill();
    } else if (kind === "petal") {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 1.2 + i);
      ctx.fillStyle = `rgba(255, 196, 214, ${0.5 + hash(i) * 0.3})`;
      ellipse(ctx, 0, 0, 4.2, 2.2);
      ctx.fill();
      ctx.restore();
    } else if (kind === "sand") {
      ctx.strokeStyle = `rgba(255, 236, 200, ${0.18 + hash(i) * 0.2})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 22, y - 3);
      ctx.stroke();
    } else {
      const tw = 0.4 + 0.5 * Math.abs(Math.sin(t * 2 + i));
      ctx.fillStyle = hexA(w.accent, tw * 0.7);
      circle(ctx, x, y, 1.5 + hash(i * 2.7) * 1.6);
      ctx.fill();
    }
  }
}

/* --------------------------------- intro ----------------------------------- */

/** Draws text with a fixed gap between letters, centred on cx. */
function spacedText(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, gap: number): void {
  const chars = Array.from(text);
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  let x = cx - total / 2;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = "left";
  chars.forEach((c, i) => {
    ctx.fillText(c, x, y);
    x += widths[i] + gap;
  });
  ctx.textAlign = prevAlign;
}

/** Mario-style level card: the stage flashes in, then the card wipes away to show the level. */
function drawIntroCard(ctx: CanvasRenderingContext2D, g: RunState, w: WorldDef, calm: boolean): void {
  const worldMode = g.worldClearTimer > 0;
  if (!worldMode && g.introTimer <= 0) return;
  const total = worldMode ? WORLD_CLEAR_TIME : INTRO_TIME;
  const remain = worldMode ? g.worldClearTimer : g.introTimer;
  const t = clamp(total - remain, 0, total);
  const revealLen = 0.34;
  const reveal = clamp((t - (total - revealLen)) / revealLen, 0, 1);
  const cover = 1 - reveal;
  const level = g.level;
  const worldNo = w.id + 1;
  const stageNo = level.index;
  const modeLabel = g.mode === "time" ? "TIME ATTACK" : "ADVENTURE";
  const bigTitle = worldMode
    ? `WORLD ${w.id} CLEAR!`
    : level.castle
      ? "FINAL CASTLE"
      : level.warpZone
        ? "WARP ZONE"
        : level.bonus
          ? "BONUS ROOM"
          : `WORLD ${worldNo}-${stageNo}`;
  const subTitle = worldMode ? g.worldClear.toUpperCase() : level.name.toUpperCase();
  const subLine = worldMode
    ? `NEXT STOP  ·  WORLD ${w.id + 1}  ·  ${w.name.toUpperCase()}`
    : `PIP × ${g.lives} LIVES  ·  ${modeLabel}`;

  if (cover > 0) {
    ctx.save();
    ctx.globalAlpha = cover;
    const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    bg.addColorStop(0, "#020617");
    bg.addColorStop(0.5, "#0b1224");
    bg.addColorStop(1, "#020617");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Framed card band.
    const bandTop = 168;
    const bandH = 208;
    ctx.fillStyle = "rgba(255,255,255,0.035)";
    ctx.fillRect(0, bandTop, VIEW_W, bandH);
    const line = ctx.createLinearGradient(0, 0, VIEW_W, 0);
    line.addColorStop(0, hexA(w.accent2, 0));
    line.addColorStop(0.5, hexA(w.accent2, 0.95));
    line.addColorStop(1, hexA(w.accent2, 0));
    ctx.fillStyle = line;
    ctx.fillRect(0, bandTop, VIEW_W, 3);
    ctx.fillRect(0, bandTop + bandH - 3, VIEW_W, 3);

    const cx = VIEW_W / 2;
    // Text blinks in for the first moment, like an arcade title card.
    const blink = calm || t > 0.62 ? 1 : Math.floor(t * 12) % 2 === 0 ? 1 : 0.28;
    ctx.save();
    ctx.globalAlpha = cover * blink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.font = '800 11px ui-sans-serif, system-ui, "Segoe UI", sans-serif';
    ctx.fillStyle = "#fbbf24";
    spacedText(ctx, "SKYHOPPER 2030", cx, bandTop + 36, 5);

    ctx.font = '900 46px ui-sans-serif, system-ui, "Segoe UI", sans-serif';
    ctx.fillStyle = hexA(w.accent2, 0.9);
    ctx.fillText(bigTitle, cx, bandTop + 96);
    ctx.save();
    ctx.shadowColor = hexA(w.accent2, 0.65);
    ctx.shadowBlur = 22;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(bigTitle, cx, bandTop + 92);
    ctx.restore();

    ctx.font = '800 21px ui-sans-serif, system-ui, "Segoe UI", sans-serif';
    ctx.fillStyle = w.accent2;
    spacedText(ctx, subTitle, cx, bandTop + 140, 2);

    ctx.font = '700 12px ui-sans-serif, system-ui, "Segoe UI", sans-serif';
    ctx.fillStyle = "#cbd5e1";
    spacedText(ctx, subLine, cx, bandTop + 176, 1.5);
    ctx.restore();
    ctx.restore();
  }

  // White flash as the card cuts in, and again when the level appears.
  if (!calm) {
    const inFlash = clamp(1 - t / 0.16, 0, 1);
    const outFlash = reveal > 0 && reveal < 1 ? Math.sin(reveal * Math.PI) * 0.6 : 0;
    const flash = Math.max(inFlash, outFlash);
    if (flash > 0.01) {
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(255,255,255,${flash})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.restore();
    }
  }
}

/* ---------------------------------- main ----------------------------------- */

export function drawGame(canvas: HTMLCanvasElement | null, g: RunState, time: number, opts: DrawOptions = {}): void {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  if (canvas.width !== VIEW_W * SCALE) canvas.width = VIEW_W * SCALE;
  if (canvas.height !== VIEW_H * SCALE) canvas.height = VIEW_H * SCALE;

  const w = WORLDS[g.level.world] ?? WORLDS[0];
  const calm = opts.calm === true;
  const cues = opts.cues === true;
  const palette = SKINS_BY_ID[opts.skin ?? STARTER_SKIN]?.colors ?? SKINS_BY_ID[STARTER_SKIN].colors;

  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;

  drawBackground(ctx, w, g.cameraX, time, calm);

  const shake = calm || g.shake <= 0 ? 0 : g.shake;
  const shakeX = shake > 0 ? Math.sin(time * 71) * shake : 0;
  const shakeY = shake > 0 ? Math.cos(time * 67) * shake : 0;

  const camX = Math.round(g.cameraX);
  ctx.save();
  ctx.translate(-camX + shakeX, shakeY);

  const tx0 = Math.max(0, Math.floor(camX / TILE) - 1);
  const tx1 = Math.min(g.level.cols - 1, Math.ceil((camX + VIEW_W) / TILE) + 1);
  drawTiles(ctx, g, w, time, tx0, tx1, cues);

  // Checkpoints and flag.
  for (const cp of g.checkpoints) {
    if (cp.x < camX - 60 || cp.x > camX + VIEW_W + 60) continue;
    drawCheckpoint(ctx, cp.x, cp.y, cp.taken, w, time);
  }
  drawFlag(ctx, g, w, time, cues);

  // Coins.
  for (const c of g.coinsState) {
    if (c.taken || c.x < camX - 30 || c.x > camX + VIEW_W + 30) continue;
    const bob = Math.sin(time * 3 + c.x * 0.02) * 2.4;
    drawCoinShape(ctx, c.x, c.y + bob, time, c.x * 0.05 + c.y * 0.03);
    if (cues) drawCoinCue(ctx, c.x, c.y + bob);
  }

  // Hidden Star Coins.
  for (const c of g.bigCoinsState) {
    if (c.taken || c.x < camX - 40 || c.x > camX + VIEW_W + 40) continue;
    drawBigCoin(ctx, c.x, c.y, time);
  }

  // Gems and extra life hearts.
  for (const pk of g.pickupsState) {
    if (pk.taken || pk.x < camX - 30 || pk.x > camX + VIEW_W + 30) continue;
    drawPickup(ctx, pk.kind, pk.x, pk.y, time, cues);
  }

  // Popped coins.
  for (const c of g.pops) {
    drawCoinShape(ctx, c.x, c.y, time * 1.6, 0);
    if (cues) drawCoinCue(ctx, c.x, c.y, 1.1);
  }

  // Items.
  for (const it of g.items) {
    drawBerry(ctx, it.x, it.y, it.w, it.h, time, cues);
  }

  // Enemies.
  for (const e of g.enemies) {
    if (e.state === "dead") continue;
    if (e.x < camX - 140 || e.x > camX + VIEW_W + 140) continue;
    if (e.kind === "walker") drawWalker(ctx, e, time);
    else if (e.kind === "hopper") drawHopper(ctx, e, time);
    else if (e.kind === "flyer") drawFlyer(ctx, e, time);
    else if (e.kind === "spiky") drawSpiky(ctx, e, time);
    else drawBoss(ctx, e, w, time, g.player.x + g.player.w / 2);
  }

  // Daily ghost: a see-through copy of your best run today.
  if (opts.ghost) {
    const gh = opts.ghost;
    const pose: PlayerState = {
      x: gh.x,
      y: gh.y,
      w: gh.big ? PLAYER_BIG.w : PLAYER_SMALL.w,
      h: gh.big ? PLAYER_BIG.h : PLAYER_SMALL.h,
      vx: gh.onGround ? gh.facing * 200 : 0,
      vy: 0,
      facing: gh.facing,
      onGround: gh.onGround,
      coyote: 0,
      big: gh.big,
      invuln: 0,
      dead: false,
      deadTimer: 0,
      walkPhase: time * 17,
      landSquash: 0,
    };
    ctx.save();
    ctx.globalAlpha = 0.42;
    drawPlayer(ctx, { ...g, player: pose }, palette, time);
    ctx.restore();
  }

  // Hero.
  drawPlayer(ctx, g, palette, time);

  drawParticles(ctx, g);
  drawTexts(ctx, g);
  ctx.restore();

  // Weather in screen space (subtle, behind HUD).
  drawAmbient(ctx, w, time, calm);

  // Soft bottom vignette for depth.
  const vig = ctx.createLinearGradient(0, VIEW_H - 90, 0, VIEW_H);
  vig.addColorStop(0, "rgba(2,6,23,0)");
  vig.addColorStop(1, "rgba(2,6,23,0.2)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, VIEW_H - 90, VIEW_W, 90);

  drawHud(ctx, g, w, time, cues);
  drawIntroCard(ctx, g, w, calm);
}

/** Draws a small portrait of a hero skin for the skin picker. */
export function drawHeroCard(canvas: HTMLCanvasElement | null, skinId: string): void {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const size = 96;
  if (canvas.width !== size * SCALE) canvas.width = size * SCALE;
  if (canvas.height !== size * SCALE) canvas.height = size * SCALE;
  const w = WORLDS[0];
  const palette = SKINS_BY_ID[skinId]?.colors ?? SKINS_BY_ID[STARTER_SKIN].colors;
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.globalAlpha = 1;
  const sky = ctx.createLinearGradient(0, 0, 0, size);
  sky.addColorStop(0, w.skyTop);
  sky.addColorStop(0.7, w.skyMid);
  sky.addColorStop(1, w.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = hexA(w.far, 0.75);
  ellipse(ctx, 24, 76, 40, 20);
  ctx.fill();
  ellipse(ctx, 78, 80, 34, 16);
  ctx.fill();
  ctx.fillStyle = w.earth;
  ctx.fillRect(0, 80, size, 16);
  ctx.fillStyle = w.grass;
  rr(ctx, -1, 77, size + 2, 8, 4);
  ctx.fill();
  ctx.fillStyle = w.grassDark;
  rr(ctx, -1, 83, size + 2, 3, 1.5);
  ctx.fill();
  const pose: PlayerState = {
    x: 37,
    y: 80 - PLAYER_SMALL.h,
    w: PLAYER_SMALL.w,
    h: PLAYER_SMALL.h,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: true,
    coyote: 0,
    big: false,
    invuln: 0,
    dead: false,
    deadTimer: 0,
    walkPhase: 0,
    landSquash: 0,
  };
  drawPlayer(ctx, { player: pose, time: 0 } as RunState, palette, 0);
}
