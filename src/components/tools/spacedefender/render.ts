/**
 * Space Defender 2030 — canvas renderer.
 * Draws space, ships, bosses, hazards, bullets and effects from the run state.
 */

import {
  BOSSES,
  ENEMIES,
  GALAXIES,
  POWERS_BY_ID,
  SHIPS,
  VIEW_H,
  VIEW_W,
  type BossState,
  type EnemyState,
  type RunState,
} from "@/lib/spacedefender/content";
import { galaxyForRun } from "@/lib/spacedefender/engine";

const SCALE = 2;

function hash(n: number): number {
  let x = Math.imul(n ^ (n >>> 15), 2246822507);
  x = Math.imul(x ^ (x >>> 13), 3266489909);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

const SHIP_BY_ID = new Map(SHIPS.map((ship) => [ship.id, ship]));

// Fixed star field: 72 stars in three parallax bands. Positions never change.
const STARS = Array.from({ length: 72 }, (_, i) => {
  const band = i % 3;
  return {
    band,
    speed: 12 + band * 24,
    x: hash(i * 3 + 11) * VIEW_W,
    baseY: hash(i * 3 + 23) * VIEW_H,
    size: 0.7 + band * 0.55,
    gold: i % 11 === 0,
  };
});

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, w / 2, h / 2);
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

// Soft glow sprites are drawn once per colour, then stamped with drawImage.
// This is much cheaper than building a radial gradient on every frame.
const glowSprites = new Map<string, HTMLCanvasElement>();

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, alpha = 0.5): void {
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
        grad.addColorStop(1, hexA(color, 0));
        g2.fillStyle = grad;
        g2.fillRect(0, 0, 128, 128);
        glowSprites.set(color, sprite);
      }
    }
    if (sprite && sprite.width > 0) {
      const prev = ctx.globalAlpha;
      ctx.globalAlpha = prev * Math.max(0, Math.min(1, alpha));
      ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
      ctx.globalAlpha = prev;
      return;
    }
  }
  const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
  grad.addColorStop(0, hexA(color, alpha));
  grad.addColorStop(1, hexA(color, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function hexA(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

type Galaxy = (typeof GALAXIES)[number];

/** Draws the fixed part of a galaxy backdrop: gradient, nebula clouds and planet. */
function paintStaticBackground(ctx: CanvasRenderingContext2D, galaxy: Galaxy): void {
  const bg = ctx.createLinearGradient(0, 0, VIEW_W, VIEW_H);
  bg.addColorStop(0, galaxy.bg[0]);
  bg.addColorStop(0.55, galaxy.bg[1]);
  bg.addColorStop(1, galaxy.bg[2]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Soft nebula clouds.
  glow(ctx, 130, 190, 240, galaxy.accent, 0.09);
  glow(ctx, 360, 470, 220, galaxy.bg[2], 0.32);

  // Distant planet for some galaxies.
  if (galaxy.index === 0 || galaxy.index === 3 || galaxy.index === 6) {
    const px = galaxy.index === 3 ? 390 : 90;
    const py = galaxy.index === 3 ? 120 : 560;
    const pr = galaxy.index === 3 ? 70 : 58;
    ctx.save();
    ctx.globalAlpha = 0.35;
    const planet = ctx.createRadialGradient(px - pr * 0.35, py - pr * 0.35, pr * 0.1, px, py, pr);
    planet.addColorStop(0, hexA(galaxy.accent, 0.9));
    planet.addColorStop(0.55, hexA(galaxy.bg[2], 0.9));
    planet.addColorStop(1, "rgba(0,0,0,0.85)");
    ctx.fillStyle = planet;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    if (galaxy.index === 0) {
      ctx.strokeStyle = hexA(galaxy.accent, 0.5);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.6, pr * 0.35, -0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

let bgCache: { index: number; layer: HTMLCanvasElement } | null = null;

/** One offscreen canvas, kept for the current galaxy and reused on every frame. */
function backgroundLayer(galaxy: Galaxy): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (bgCache?.index === galaxy.index) return bgCache.layer;
  const layer = document.createElement("canvas");
  layer.width = VIEW_W * SCALE;
  layer.height = VIEW_H * SCALE;
  const c = layer.getContext("2d");
  if (!c) return null;
  c.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  paintStaticBackground(c, galaxy);
  bgCache = { index: galaxy.index, layer };
  return layer;
}

function drawBackground(ctx: CanvasRenderingContext2D, g: RunState, time: number, reduceMotion: boolean): void {
  const galaxy = GALAXIES[Math.max(0, Math.min(GALAXIES.length - 1, galaxyForRun(g)))];
  const layer = backgroundLayer(galaxy);
  if (layer) ctx.drawImage(layer, 0, 0, VIEW_W, VIEW_H);
  else paintStaticBackground(ctx, galaxy);

  // Star field with three parallax layers.
  for (const star of STARS) {
    const y = (star.baseY + time * (reduceMotion ? 0 : star.speed)) % VIEW_H;
    ctx.fillStyle = star.gold ? hexA(galaxy.accent, 0.85) : `rgba(226, 232, 240, ${0.28 + star.band * 0.2})`;
    ctx.fillRect(star.x, y, star.size, star.size);
  }
}

function drawStation(ctx: CanvasRenderingContext2D, g: RunState, time: number): void {
  const cx = VIEW_W / 2;
  const y = VIEW_H - 20;
  const obj = g.objective;
  const pct = obj.maxStationHp > 0 ? obj.stationHp / obj.maxStationHp : 1;
  ctx.save();
  ctx.translate(cx, y);
  glow(ctx, 0, -8, 70, "#38bdf8", 0.22);
  ctx.fillStyle = "#1e293b";
  roundRect(ctx, -78, -6, 156, 18, 6);
  ctx.fill();
  ctx.fillStyle = "#334155";
  roundRect(ctx, -40, -26, 80, 24, 8);
  ctx.fill();
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Solar panels
  ctx.fillStyle = "#0ea5e9";
  ctx.globalAlpha = 0.75;
  ctx.fillRect(-74, -22, 28, 10);
  ctx.fillRect(46, -22, 28, 10);
  ctx.globalAlpha = 1;
  // Dome
  const dome = ctx.createRadialGradient(-4, -30, 2, 0, -28, 16);
  dome.addColorStop(0, "#e0f2fe");
  dome.addColorStop(0.5, "#38bdf8");
  dome.addColorStop(1, "#0c4a6e");
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.arc(0, -26, 13, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = "#f87171";
  ctx.beginPath();
  ctx.arc(0, -40, 3 + (Math.sin(time * 4) * 0.6 + 0.6), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Station hull bar sits at the top left so it never covers your ship.
  ctx.save();
  ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
  roundRect(ctx, 10, 10, 162, 32, 9);
  ctx.fill();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textBaseline = "middle";
  ctx.font = "700 9px ui-monospace, monospace";
  ctx.textAlign = "left";
  ctx.fillStyle = "#bae6fd";
  ctx.fillText("EARTH STATION", 18, 20);
  ctx.textAlign = "right";
  ctx.fillStyle = "#e2e8f0";
  ctx.fillText(`${Math.ceil(obj.stationHp)}/${obj.maxStationHp}`, 164, 20);
  ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
  roundRect(ctx, 18, 28, 146, 7, 3.5);
  ctx.fill();
  ctx.fillStyle = pct > 0.5 ? "#4ade80" : pct > 0.25 ? "#fbbf24" : "#f87171";
  roundRect(ctx, 18, 28, 146 * Math.max(0, pct), 7, 3.5);
  ctx.fill();
  ctx.restore();
}

function drawHazards(ctx: CanvasRenderingContext2D, g: RunState, time: number): void {
  for (const h of g.hazards) {
    if (h.kind === "asteroid" || h.kind === "mine") {
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.rot);
      if (h.kind === "mine") {
        ctx.fillStyle = "#334155";
        ctx.beginPath();
        ctx.arc(0, 0, h.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 2;
        ctx.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * h.r, Math.sin(a) * h.r);
          ctx.lineTo(Math.cos(a) * (h.r + 6), Math.sin(a) * (h.r + 6));
          ctx.stroke();
        }
        ctx.fillStyle = `rgba(248, 113, 113, ${0.55 + Math.sin(time * 8) * 0.35})`;
        ctx.beginPath();
        ctx.arc(0, 0, h.r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const fill = h.state === 1 ? "#f97316" : "#64748b";
        ctx.fillStyle = fill;
        ctx.beginPath();
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2;
          const rad = h.r * (0.78 + hash(i * 7 + Math.round(h.r)) * 0.32);
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = h.state === 1 ? "#fdba74" : "#475569";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
        ctx.beginPath();
        ctx.arc(-h.r * 0.25, -h.r * 0.15, h.r * 0.28, 0, Math.PI * 2);
        ctx.arc(h.r * 0.3, h.r * 0.2, h.r * 0.18, 0, Math.PI * 2);
        ctx.fill();
        if (h.state === 1) {
          glow(ctx, 0, 0, h.r * 2.2, "#fb923c", 0.45);
        }
      }
      ctx.restore();
    } else if (h.kind === "blackhole") {
      ctx.save();
      ctx.translate(h.x, h.y);
      glow(ctx, 0, 0, h.r * 4.2, "#8b5cf6", 0.32);
      ctx.fillStyle = "#020617";
      ctx.beginPath();
      ctx.arc(0, 0, h.r, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = i % 2 === 0 ? "rgba(196, 181, 253, 0.75)" : "rgba(251, 146, 60, 0.65)";
        ctx.lineWidth = 2.4 - i * 0.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, h.r * (1.35 + i * 0.35), h.r * (0.5 + i * 0.18), h.rot + i * 1.1, 0, Math.PI * 1.5);
        ctx.stroke();
      }
      ctx.restore();
    } else if (h.kind === "flare") {
      const active = h.state === 1;
      const pulse = 0.35 + Math.sin(time * 22) * 0.2;
      ctx.save();
      ctx.fillStyle = active ? "rgba(254, 240, 138, 0.85)" : `rgba(251, 113, 133, ${Math.max(0.1, pulse * 0.5)})`;
      ctx.fillRect(h.x - h.r, 0, h.r * 2, VIEW_H);
      if (active) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        ctx.fillRect(h.x - h.r * 0.35, 0, h.r * 0.7, VIEW_H);
      }
      ctx.strokeStyle = active ? "#fef08a" : "#fb7185";
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(h.x - h.r, 0);
      ctx.lineTo(h.x - h.r, VIEW_H);
      ctx.moveTo(h.x + h.r, 0);
      ctx.lineTo(h.x + h.r, VIEW_H);
      ctx.stroke();
      ctx.restore();
    } else if (h.kind === "electric") {
      const active = h.state === 1;
      ctx.save();
      ctx.translate(h.x, h.y);
      if (active) {
        glow(ctx, 0, 0, h.r * 1.6, "#22d3ee", 0.5);
        ctx.fillStyle = "rgba(34, 211, 238, 0.28)";
        ctx.beginPath();
        ctx.arc(0, 0, h.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(207, 250, 254, 0.9)";
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const a = hash(i * 13 + Math.floor(time * 20)) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * h.r * 0.2, Math.sin(a) * h.r * 0.2);
          ctx.lineTo(Math.cos(a + 0.5) * h.r * 0.7, Math.sin(a + 0.5) * h.r * 0.7);
          ctx.lineTo(Math.cos(a) * h.r, Math.sin(a) * h.r);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = `rgba(34, 211, 238, ${0.4 + Math.sin(time * 18) * 0.25})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, h.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(34, 211, 238, 0.12)";
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

function drawPickups(ctx: CanvasRenderingContext2D, g: RunState, time: number): void {
  for (const pk of g.pickups) {
    const bob = Math.sin(time * 5 + pk.x * 0.1) * 2;
    ctx.save();
    ctx.translate(pk.x, pk.y + bob);
    if (pk.kind === "power") {
      const def = pk.power ? POWERS_BY_ID[pk.power] : POWERS_BY_ID.double;
      glow(ctx, 0, 0, 26, def.color, 0.4);
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = def.color;
      ctx.font = "800 9px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(def.glyph, 0, 0.5);
    } else if (pk.kind === "core") {
      glow(ctx, 0, 0, 22, "#67e8f9", 0.45);
      ctx.rotate(time * 1.6);
      ctx.fillStyle = "#67e8f9";
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(7, 0);
      ctx.lineTo(0, 10);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ecfeff";
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(3.5, 0);
      ctx.lineTo(0, 5);
      ctx.lineTo(-3.5, 0);
      ctx.closePath();
      ctx.fill();
    } else if (pk.kind === "rare") {
      glow(ctx, 0, 0, 26, "#fbbf24", 0.5);
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + time;
        const rad = i % 2 === 0 ? 11 : 5;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fef3c7";
      ctx.beginPath();
      ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // astronaut
      glow(ctx, 0, 0, 24, "#86efac", 0.4);
      ctx.fillStyle = "#e2e8f0";
      roundRect(ctx, -7, -4, 14, 15, 5);
      ctx.fill();
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.arc(0, -7, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#38bdf8";
      roundRect(ctx, -5, -10, 10, 6, 3);
      ctx.fill();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-8, 2);
      ctx.lineTo(-13, 6);
      ctx.moveTo(8, 2);
      ctx.lineTo(13, 6);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawBoss(ctx: CanvasRenderingContext2D, boss: BossState, time: number): void {
  const def = BOSSES[boss.index];
  ctx.save();
  ctx.translate(boss.x, boss.y);
  const pulse = 0.5 + Math.sin(time * 4) * 0.5;

  // Wide energy aura.
  glow(ctx, 0, 0, 170, def.color, 0.18);

  // Outer rotating spines differ by boss.
  ctx.save();
  ctx.rotate(Math.sin(time * 0.6 + boss.index) * 0.08);
  ctx.fillStyle = def.color;
  ctx.strokeStyle = hexA(def.accent, 0.7);
  ctx.lineWidth = 2;
  const wide = 112 + (boss.index % 3) * 10;
  ctx.beginPath();
  if (boss.index % 2 === 0) {
    ctx.moveTo(-wide, 6);
    ctx.lineTo(-wide * 0.55, -34);
    ctx.lineTo(wide * 0.55, -34);
    ctx.lineTo(wide, 6);
    ctx.lineTo(wide * 0.6, 40);
    ctx.lineTo(-wide * 0.6, 40);
  } else {
    ctx.moveTo(0, -46);
    ctx.lineTo(wide, -8);
    ctx.lineTo(wide * 0.62, 42);
    ctx.lineTo(-wide * 0.62, 42);
    ctx.lineTo(-wide, -8);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hull panel lines.
  ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-wide * 0.6, -10);
  ctx.lineTo(wide * 0.6, -10);
  ctx.moveTo(-wide * 0.45, 20);
  ctx.lineTo(wide * 0.45, 20);
  ctx.stroke();

  // Bridge tower.
  ctx.fillStyle = "#0f172a";
  roundRect(ctx, -34, -54, 68, 24, 8);
  ctx.fill();
  ctx.fillStyle = def.accent;
  for (let i = -2; i <= 2; i++) {
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 4 + i);
    ctx.fillRect(i * 12 - 3, -47, 6, 6);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Armor pods.
  for (const side of [-1, 1]) {
    const idx = side < 0 ? 0 : 1;
    const px = side * 86;
    const py = 8;
    const alive = boss.armor[idx] > 0;
    ctx.save();
    ctx.translate(px, py);
    if (alive) {
      glow(ctx, 0, 0, 44, def.accent, 0.3);
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 4;
      ctx.stroke();
      const pct = boss.armor[idx] / Math.max(1, boss.maxArmor);
      ctx.strokeStyle = def.accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-10, -8);
      ctx.lineTo(8, 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Core.
  const open = boss.coreOpen || boss.armor[0] <= 0 || boss.armor[1] <= 0;
  glow(ctx, 0, 14, open ? 56 : 28, def.accent, open ? 0.6 + pulse * 0.25 : 0.18);
  const core = ctx.createRadialGradient(-4, 8, 2, 0, 14, 24);
  core.addColorStop(0, "#ffffff");
  core.addColorStop(0.45, open ? def.accent : hexA(def.accent, 0.45));
  core.addColorStop(1, open ? "#f43f5e" : "#1e293b");
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 14, open ? 22 : 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = open ? "#fff7ed" : hexA(def.color, 0.8);
  ctx.lineWidth = 2.4;
  ctx.stroke();
  if (boss.invuln > 0) {
    ctx.strokeStyle = `rgba(255,255,255,${0.4 + pulse * 0.4})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 128, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (boss.stunned > 0) {
    ctx.fillStyle = "rgba(147, 197, 253, 0.3)";
    ctx.beginPath();
    ctx.arc(0, 0, 120, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyState, time: number): void {
  const def = ENEMIES[e.kind];
  const r = e.r;
  const color = e.golden ? "#fde047" : def.color;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.globalAlpha *= e.alpha;
  // Every enemy has a red glow and a red rim so it never reads as friendly.
  glow(ctx, 0, 0, r * 2.3, e.golden ? "#fde047" : "#ff4d5a", e.golden ? 0.5 : 0.34);
  if (e.kind === "phantom") ctx.globalAlpha *= 0.55 + Math.sin(time * 3 + e.seed) * 0.2;

  ctx.fillStyle = color;
  ctx.strokeStyle = "#ffb3bd";
  ctx.lineWidth = 2;

  switch (e.kind) {
    case "scout": {
      ctx.beginPath();
      ctx.moveTo(0, r);
      ctx.lineTo(-r * 0.95, -r * 0.6);
      ctx.lineTo(0, -r * 0.2);
      ctx.lineTo(r * 0.95, -r * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.arc(0, r * 0.15, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "interceptor": {
      ctx.beginPath();
      ctx.moveTo(0, r * 1.1);
      ctx.lineTo(-r * 0.4, r * 0.15);
      ctx.lineTo(-r * 1.05, -r * 0.55);
      ctx.lineTo(-r * 0.38, -r * 0.3);
      ctx.lineTo(0, -r * 0.9);
      ctx.lineTo(r * 0.38, -r * 0.3);
      ctx.lineTo(r * 1.05, -r * 0.55);
      ctx.lineTo(r * 0.4, r * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fdf2f8";
      ctx.fillRect(-2, -r * 0.15, 4, r * 0.6);
      break;
    }
    case "bomber": {
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.05, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#431407";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.arc(-r * 0.86, r * 0.1, r * 0.24, 0, Math.PI * 2);
      ctx.arc(r * 0.86, r * 0.1, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "sniper": {
      ctx.beginPath();
      ctx.moveTo(0, r * 1.15);
      ctx.lineTo(-r * 0.72, 0);
      ctx.lineTo(0, -r * 0.85);
      ctx.lineTo(r * 0.72, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = e.healTimer > 0 ? `rgba(254, 240, 138, ${0.5 + Math.sin(time * 30) * 0.5})` : "#f5f3ff";
      ctx.beginPath();
      ctx.arc(0, r * 0.35, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(167, 139, 250, 0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.1);
      ctx.lineTo(0, r * 2.4);
      ctx.stroke();
      break;
    }
    case "shield": {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(232, 121, 249, 0.5)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "swarmer": {
      ctx.beginPath();
      ctx.moveTo(0, r);
      ctx.lineTo(-r * 0.8, -r * 0.7);
      ctx.lineTo(r * 0.8, -r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "mothership": {
      if (e.isInstallation) {
        ctx.save();
        ctx.rotate(time * 0.5);
        ctx.strokeStyle = hexA(color, 0.55);
        ctx.lineWidth = 3;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.25, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(0, -r * 0.25, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = e.isInstallation ? "#fde047" : "#fecdd3";
      roundRect(ctx, -r * 0.55, r * 0.05, r * 1.1, r * 0.3, r * 0.15);
      ctx.fill();
      ctx.fillStyle = "#fb7185";
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(i * r * 0.6, r * 0.5, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "phantom": {
      ctx.fillStyle = hexA(color, 0.85);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.95);
      ctx.lineTo(r * 0.8, 0);
      ctx.lineTo(r * 0.35, r * 0.55);
      ctx.lineTo(0, r * 0.85);
      ctx.lineTo(-r * 0.35, r * 0.55);
      ctx.lineTo(-r * 0.8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f5f3ff";
      ctx.beginPath();
      ctx.arc(-r * 0.25, 0, r * 0.16, 0, Math.PI * 2);
      ctx.arc(r * 0.25, 0, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "hunter": {
      ctx.beginPath();
      ctx.moveTo(0, r * 1.1);
      ctx.lineTo(-r * 0.9, -r * 0.2);
      ctx.lineTo(-r * 0.4, -r * 0.85);
      ctx.lineTo(0, -r * 0.45);
      ctx.lineTo(r * 0.4, -r * 0.85);
      ctx.lineTo(r * 0.9, -r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fee2e2";
      ctx.beginPath();
      ctx.arc(0, r * 0.2, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "destroyer": {
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, -r * 0.8);
      ctx.lineTo(r * 0.8, -r * 0.8);
      ctx.lineTo(r, r * 0.3);
      ctx.lineTo(r * 0.55, r * 0.85);
      ctx.lineTo(-r * 0.55, r * 0.85);
      ctx.lineTo(-r, r * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      for (let i = -1; i <= 1; i++) {
        ctx.fillRect(i * r * 0.5 - 2.4, r * 0.3, 4.8, r * 0.7);
      }
      ctx.fillStyle = "#e2e8f0";
      roundRect(ctx, -r * 0.4, -r * 0.55, r * 0.8, r * 0.32, 3);
      ctx.fill();
      break;
    }
    case "repair": {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(45, 212, 191, 0.5)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.5, time * 2, time * 2 + Math.PI * 1.2);
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(-r * 0.18, -r * 0.55, r * 0.36, r * 1.1);
      ctx.fillRect(-r * 0.55, -r * 0.18, r * 1.1, r * 0.36);
      break;
    }
    default: {
      // kamikaze
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.moveTo(0, r * 1.15);
      ctx.lineTo(-r * 0.9, -r * 0.7);
      ctx.lineTo(0, -r * 0.3);
      ctx.lineTo(r * 0.9, -r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fef2f2";
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  // Stun sparks.
  if (e.stun > 0) {
    ctx.strokeStyle = "rgba(147, 197, 253, 0.8)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Red ▼ marker above every enemy ship.
  {
    const keepAlpha = ctx.globalAlpha;
    ctx.globalAlpha = Math.max(keepAlpha, 0.85);
    const tipY = -r - 9 + Math.sin(time * 5 + e.seed) * 1.4;
    ctx.fillStyle = "rgba(2, 6, 23, 0.8)";
    ctx.beginPath();
    ctx.moveTo(-7.5, tipY - 9);
    ctx.lineTo(7.5, tipY - 9);
    ctx.lineTo(0, tipY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ff4d5a";
    ctx.beginPath();
    ctx.moveTo(-5, tipY - 7);
    ctx.lineTo(5, tipY - 7);
    ctx.lineTo(0, tipY);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = keepAlpha;
  }
  // Health bar for heavy ships.
  if (!e.isInstallation && e.maxHp > 55 && e.hp < e.maxHp) {
    const w = Math.max(24, r * 2);
    ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
    ctx.fillRect(-w / 2, -r - 25, w, 3.4);
    ctx.fillStyle = "#fde047";
    ctx.fillRect(-w / 2, -r - 25, w * Math.max(0, e.hp / e.maxHp), 3.4);
  }
  if (e.golden) {
    ctx.strokeStyle = "#fef9c3";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlayer(ctx: CanvasRenderingContext2D, g: RunState, time: number, reduceMotion: boolean): void {
  const p = g.player;
  const ship = SHIP_BY_ID.get(g.shipId) ?? SHIPS[0];
  ctx.save();
  ctx.translate(p.x, p.y);
  if (g.effects.cloak > 0) ctx.globalAlpha = 0.35;
  else if (p.invuln > 0 && !reduceMotion) ctx.globalAlpha = 0.55 + Math.sin(time * 26) * 0.3;

  // Friendly cyan glow under your ship.
  glow(ctx, 0, 0, 36, "#7dd3fc", 0.32);

  // Thruster flame.
  const flame = 12 + (reduceMotion ? 0 : Math.sin(time * 40) * 4);
  const thr = ctx.createLinearGradient(0, 8, 0, 14 + flame);
  thr.addColorStop(0, g.effects.overdrive > 0 ? "#86efac" : ship.accent);
  thr.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = thr;
  ctx.beginPath();
  ctx.moveTo(-5, 8);
  ctx.lineTo(0, 14 + flame);
  ctx.lineTo(5, 8);
  ctx.closePath();
  ctx.fill();

  if (p.hp / p.maxHp < 0.34) glow(ctx, 0, 0, 34, "#f87171", 0.35);

  ctx.fillStyle = ship.color;
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 1.8;

  switch (g.shipId) {
    case "viper":
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.lineTo(9, 4);
      ctx.lineTo(3, 9);
      ctx.lineTo(-3, 9);
      ctx.lineTo(-9, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case "titan":
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(15, -4);
      ctx.lineTo(17, 8);
      ctx.lineTo(7, 11);
      ctx.lineTo(-7, 11);
      ctx.lineTo(-17, 8);
      ctx.lineTo(-15, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case "phantom":
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.lineTo(13, 7);
      ctx.lineTo(0, 3);
      ctx.lineTo(-13, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case "nova":
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
        const rad = i % 2 === 0 ? 15 : 7;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case "hunter":
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(8, -3);
      ctx.lineTo(15, 2);
      ctx.lineTo(15, 9);
      ctx.lineTo(4, 8);
      ctx.lineTo(0, 11);
      ctx.lineTo(-4, 8);
      ctx.lineTo(-15, 9);
      ctx.lineTo(-15, 2);
      ctx.lineTo(-8, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case "tempest":
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.lineTo(6, -5);
      ctx.lineTo(16, -2);
      ctx.lineTo(7, 4);
      ctx.lineTo(10, 11);
      ctx.lineTo(0, 7);
      ctx.lineTo(-10, 11);
      ctx.lineTo(-7, 4);
      ctx.lineTo(-16, -2);
      ctx.lineTo(-6, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case "destroyer":
      ctx.beginPath();
      roundRect(ctx, -14, -14, 28, 24, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(-12, 9, 5, 8);
      ctx.fillRect(7, 9, 5, 8);
      break;
    case "phoenix":
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.lineTo(7, -6);
      ctx.lineTo(18, -10);
      ctx.lineTo(11, 4);
      ctx.lineTo(5, 10);
      ctx.lineTo(-5, 10);
      ctx.lineTo(-11, 4);
      ctx.lineTo(-18, -10);
      ctx.lineTo(-7, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case "quantum":
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(12, 0);
      ctx.lineTo(0, 12);
      ctx.lineTo(-12, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    default:
      // falcon
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(6, -4);
      ctx.lineTo(16, 5);
      ctx.lineTo(15, 10);
      ctx.lineTo(4, 7);
      ctx.lineTo(0, 10);
      ctx.lineTo(-4, 7);
      ctx.lineTo(-15, 10);
      ctx.lineTo(-16, 5);
      ctx.lineTo(-6, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
  }

  // Cockpit.
  ctx.fillStyle = ship.accent;
  ctx.beginPath();
  ctx.ellipse(0, -3, 3.2, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Shield rings.
  if (p.shield > 0) {
    const count = Math.min(3, p.shield);
    for (let i = 0; i < count; i++) {
      ctx.strokeStyle = `rgba(34, 211, 238, ${0.75 - i * 0.2})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 22 + i * 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (g.effects.invincible > 0) {
    ctx.strokeStyle = `rgba(253, 224, 71, ${0.6 + Math.sin(time * 12) * 0.3})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 27, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (p.hitFlash > 0) {
    ctx.globalAlpha = Math.min(1, p.hitFlash * 2.2);
    ctx.fillStyle = "#fecaca";
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  // Name tag at the start of a run: shows which ship is yours.
  if (g.status === "playing" && g.time < 6) {
    ctx.globalAlpha = 1;
    ctx.font = "800 9px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(2, 6, 23, 0.9)";
    ctx.strokeText("YOU", 0, -31);
    ctx.fillStyle = "#e0f2fe";
    ctx.fillText("YOU", 0, -31);
  }
  ctx.restore();

  // Allies.
  for (const ally of g.allies) {
    ctx.save();
    ctx.translate(ally.x, ally.y);
    ctx.fillStyle = "#67e8f9";
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(7, 7);
    ctx.lineTo(0, 3);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(15, 23, 42, 0.8)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }
}

function drawBullets(ctx: CanvasRenderingContext2D, g: RunState): void {
  // Player shots.
  for (const b of g.playerBullets) {
    if (b.kind === "rail") {
      ctx.strokeStyle = hexA(b.color, 0.4);
      ctx.lineWidth = b.r * 2.4;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = b.r;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03);
      ctx.stroke();
      continue;
    }
    if (b.kind === "missile") {
      const angle = Math.atan2(b.vy, b.vx) + Math.PI / 2;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(angle);
      ctx.fillStyle = "#fecdd3";
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(4.5, 5);
      ctx.lineTo(-4.5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fb7185";
      ctx.beginPath();
      ctx.arc(0, 6, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }
    if (b.kind === "plasma") {
      glow(ctx, b.x, b.y, b.r * 2.4, b.color, 0.55);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fdf4ff";
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    // laser, spread, seeker: bright streaks pointing up with a white core.
    ctx.strokeStyle = hexA(b.color, 0.55);
    ctx.lineWidth = b.r * 2.6;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.028, b.y - b.vy * 0.028);
    ctx.stroke();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = b.r * 1.1;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.024, b.y - b.vy * 0.024);
    ctx.stroke();
  }

  // Enemy shots always look hostile: red orbs with a dark rim and a hot core.
  for (const b of g.enemyBullets) {
    if (b.kind === "beam") {
      ctx.strokeStyle = "rgba(255, 77, 90, 0.55)";
      ctx.lineWidth = b.r * 2;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - b.vx * 0.045, b.y - b.vy * 0.045);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = b.r * 0.8;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03);
      ctx.stroke();
      continue;
    }
    const hostile = b.kind === "bomb" ? "#ff8a1f" : "#ff3b4e";
    glow(ctx, b.x, b.y, b.r * 3, hostile, 0.55);
    ctx.fillStyle = hostile;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r + 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#450a0a";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = "#fff1f2";
    ctx.beginPath();
    ctx.arc(b.x - b.r * 0.15, b.y - b.r * 0.15, Math.max(1.6, b.r * 0.42), 0, Math.PI * 2);
    ctx.fill();
    if (b.kind === "bomb") {
      ctx.strokeStyle = "rgba(254, 215, 170, 0.85)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawEffects(ctx: CanvasRenderingContext2D, g: RunState): void {
  for (const pt of g.particles) {
    const alpha = Math.max(0, Math.min(1, pt.life / pt.max));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = "800 12px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const t of g.texts) {
    const alpha = Math.max(0, Math.min(1, t.life / t.max));
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = "rgba(2, 6, 23, 0.85)";
    ctx.lineWidth = 3;
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

function drawAnnounce(ctx: CanvasRenderingContext2D, g: RunState): void {
  const a = g.announce;
  if (!a) return;
  const left = a.until - g.time;
  const alpha = Math.max(0, Math.min(1, left / 0.4));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(2, 6, 23, 0.62)";
  roundRect(ctx, 46, 44, VIEW_W - 92, 58, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  ctx.font = "900 19px ui-monospace, monospace";
  ctx.fillText(a.title, VIEW_W / 2, 64);
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "600 10.5px ui-monospace, monospace";
  ctx.fillText(a.sub.length > 78 ? `${a.sub.slice(0, 76)}…` : a.sub, VIEW_W / 2, 86);
  ctx.restore();
}

export function drawGame(canvas: HTMLCanvasElement | null, g: RunState, time: number, reduceMotion: boolean): void {
  if (!canvas) return;
  const targetW = VIEW_W * SCALE;
  const targetH = VIEW_H * SCALE;
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.globalAlpha = 1;

  drawBackground(ctx, g, time, reduceMotion);

  const shakeX = reduceMotion ? 0 : Math.sin(time * 67) * g.shake * 0.5;
  const shakeY = reduceMotion ? 0 : Math.cos(time * 53) * g.shake * 0.5;
  ctx.save();
  ctx.translate(shakeX, shakeY);

  if (g.mode === "defense" || (g.mode === "campaign" && g.objective.kind === "defense")) drawStation(ctx, g, time);
  drawHazards(ctx, g, time);
  drawPickups(ctx, g, time);
  if (g.boss) drawBoss(ctx, g.boss, time);
  for (const e of g.enemies) drawEnemy(ctx, e, time);
  drawPlayer(ctx, g, time, reduceMotion);
  drawBullets(ctx, g);
  drawEffects(ctx, g);
  drawAnnounce(ctx, g);
  ctx.restore();

  // Low health vignette.
  if (g.status === "playing" && g.player.hp / g.player.maxHp < 0.34) {
    const v = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.3, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.72);
    v.addColorStop(0, "rgba(248, 113, 113, 0)");
    v.addColorStop(1, `rgba(248, 113, 113, ${0.22 + Math.sin(time * 5) * 0.06})`);
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (g.player.hitFlash > 0 && g.status === "playing") {
    ctx.fillStyle = `rgba(248, 113, 113, ${Math.min(0.25, g.player.hitFlash * 0.6)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
