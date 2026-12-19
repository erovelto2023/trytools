/**
 * Maze Runner X 2030 — canvas renderer.
 * Draws the maze (cached per maze/state), items, enemies, beams, guardians,
 * the robot, particles and the in-canvas HUD from the run state.
 */

import {
  CAMPAIGN_LEVELS,
  ENEMIES,
  comboMultiplier,
  PLAY_H,
  PLAY_W,
  PLAY_X,
  PLAY_Y,
  POWERS_BY_ID,
  SKINS_BY_ID,
  VIEW_H,
  VIEW_W,
  WORLDS,
  type Beam,
  type EnemyState,
  type RunState,
  type SkinDef,
} from "@/lib/mazerunnerx/content";
import { fireTrapState, timerText } from "@/lib/mazerunnerx/engine";
import { DIRS, T, cellCenterX, cellCenterY, type Maze } from "@/lib/mazerunnerx/maze";

const SCALE = 2;

export type DrawOptions = {
  /** Cosmetic robot skin id from the player profile. */
  skin?: string;
  /** Show the full maze map overlay. */
  showMap?: boolean;
  /** Active touch joystick, in view coordinates. */
  joystick?: { active: boolean; ox: number; oy: number; x: number; y: number } | null;
};

// Colours repeat on every frame, so each hex is parsed once.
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
const glowSprites = new Map<string, HTMLCanvasElement>();

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, alpha = 0.5): void {
  if (radius <= 0) return;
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
        grad.addColorStop(0.45, hexA(color, 0.45));
        grad.addColorStop(1, hexA(color, 0));
        g2.fillStyle = grad;
        g2.fillRect(0, 0, 128, 128);
      }
      glowSprites.set(color, sprite);
    }
    if (sprite) {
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

/* ---------------------------- maze layer cache ----------------------------- */

type FeatureCells = {
  fires: number[];
  portals: number[];
  crumbles: number[];
  exits: number[];
};

let layerMaze: Maze | null = null;
let layerKey = "";
let layerCanvas: HTMLCanvasElement | null = null;
let layerFeatures: FeatureCells = { fires: [], portals: [], crumbles: [], exits: [] };

function buildKey(g: RunState): string {
  const crumbleKeys = Array.from(g.crumbleTimers.keys()).sort((a, b) => a - b);
  return [
    g.revealed.size,
    g.shiftPhase,
    g.exitOpen ? 1 : 0,
    g.switchesOn,
    crumbleKeys.join(","),
  ].join("|");
}

function getLayer(g: RunState): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const key = buildKey(g);
  if (layerMaze === g.maze && layerKey === key && layerCanvas) return layerCanvas;
  layerMaze = g.maze;
  layerKey = key;
  if (!layerCanvas) {
    layerCanvas = document.createElement("canvas");
    layerCanvas.width = VIEW_W * SCALE;
    layerCanvas.height = VIEW_H * SCALE;
  }
  const lctx = layerCanvas.getContext("2d");
  if (!lctx) return null;
  lctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  layerFeatures = paintMazeLayer(lctx, g);
  return layerCanvas;
}

function drawWallCell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  fill: string,
  edge: string,
  accent: string,
  seed: number
): void {
  const inset = 1.2;
  roundRect(ctx, x + inset, y + inset, w - inset * 2, w - inset * 2, 3.5);
  ctx.fillStyle = fill;
  ctx.fill();
  // Top-left light edge and bottom shadow give the block depth.
  ctx.strokeStyle = hexA(edge, 0.55);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + inset + 3, y + inset + 0.5);
  ctx.lineTo(x + w - inset - 3, y + inset + 0.5);
  ctx.stroke();
  ctx.strokeStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.moveTo(x + inset + 3, y + w - inset - 0.5);
  ctx.lineTo(x + w - inset - 3, y + w - inset - 0.5);
  ctx.stroke();
  // Circuit dots for a neon tech feel.
  const kind = seed % 4;
  ctx.fillStyle = hexA(accent, 0.28);
  if (kind === 0) {
    ctx.fillRect(x + w * 0.3, y + w * 0.45, w * 0.4, 1.4);
  } else if (kind === 1) {
    ctx.beginPath();
    ctx.arc(x + w * 0.5, y + w * 0.52, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 2) {
    ctx.fillRect(x + w * 0.28, y + w * 0.34, 1.4, w * 0.34);
    ctx.fillRect(x + w * 0.28, y + w * 0.66, w * 0.3, 1.4);
  }
}

function paintMazeLayer(ctx: CanvasRenderingContext2D, g: RunState): FeatureCells {
  const m = g.maze;
  const wd = WORLDS[g.world] ?? WORLDS[0];
  const col = wd.colors;
  const c = m.cell;
  const features: FeatureCells = { fires: [], portals: [], crumbles: [], exits: [] };

  // Playfield base.
  ctx.fillStyle = col.bg[0];
  ctx.fillRect(PLAY_X, PLAY_Y, PLAY_W, PLAY_H);

  for (let cy = 0; cy < m.rows; cy++) {
    for (let cx = 0; cx < m.cols; cx++) {
      const idx = cy * m.cols + cx;
      const t = m.tiles[idx];
      const x = m.ox + cx * c;
      const y = m.oy + cy * c;
      const seed = (cx * 7 + cy * 13 + cx * cy) % 11;

      // Every non-wall tile starts as a floor tile.
      if (t !== T.WALL) {
        ctx.fillStyle = (cx + cy) % 2 === 0 ? col.floor : col.floorAlt;
        ctx.fillRect(x, y, c, c);
        ctx.strokeStyle = "rgba(0,0,0,0.22)";
        ctx.lineWidth = 0.5;
        ctx.strokeRect(x + 0.25, y + 0.25, c - 0.5, c - 0.5);
      }

      switch (t) {
        case T.WALL: {
          drawWallCell(ctx, x, y, c, col.wall, col.wallEdge, col.accent, seed);
          break;
        }
        case T.HIDDEN: {
          if (g.revealed.has(idx)) {
            // Revealed secret passage: open floor with a golden dashed frame.
            ctx.fillStyle = hexA("#fde047", 0.1);
            ctx.fillRect(x, y, c, c);
            ctx.strokeStyle = hexA("#fde047", 0.75);
            ctx.lineWidth = 1.2;
            ctx.setLineDash([3, 2.5]);
            ctx.strokeRect(x + 2, y + 2, c - 4, c - 4);
            ctx.setLineDash([]);
            ctx.fillStyle = hexA("#fde047", 0.55);
            ctx.beginPath();
            ctx.moveTo(x + c * 0.5, y + c * 0.34);
            ctx.lineTo(x + c * 0.66, y + c * 0.5);
            ctx.lineTo(x + c * 0.5, y + c * 0.66);
            ctx.lineTo(x + c * 0.34, y + c * 0.5);
            ctx.closePath();
            ctx.fill();
          } else {
            drawWallCell(ctx, x, y, c, col.wall, col.wallEdge, col.accent, seed + 2);
          }
          break;
        }
        case T.PHASE: {
          ctx.fillStyle = hexA("#22d3ee", 0.12);
          ctx.fillRect(x, y, c, c);
          ctx.strokeStyle = hexA("#22d3ee", 0.55);
          ctx.lineWidth = 1;
          for (let k = 1; k <= 3; k++) {
            ctx.beginPath();
            ctx.moveTo(x + (c * k) / 4, y + 2);
            ctx.lineTo(x + (c * k) / 4, y + c - 2);
            ctx.stroke();
          }
          ctx.strokeStyle = hexA("#67e8f9", 0.85);
          ctx.setLineDash([3, 2]);
          ctx.strokeRect(x + 1.5, y + 1.5, c - 3, c - 3);
          ctx.setLineDash([]);
          break;
        }
        case T.SHIFT_A:
        case T.SHIFT_B: {
          const openNow = t === T.SHIFT_A ? g.shiftPhase === 0 : g.shiftPhase === 1;
          if (openNow) {
            // Open slot: marked floor with a violet/cyan guide line.
            ctx.strokeStyle = hexA("#c084fc", 0.5);
            ctx.lineWidth = 1.2;
            ctx.setLineDash([3, 3]);
            ctx.strokeRect(x + 2.5, y + 2.5, c - 5, c - 5);
            ctx.setLineDash([]);
          } else {
            // Closed shifting wall: dark block with an energy frame.
            roundRect(ctx, x + 1.2, y + 1.2, c - 2.4, c - 2.4, 3);
            ctx.fillStyle = "#2a1240";
            ctx.fill();
            ctx.strokeStyle = hexA("#e879f9", 0.8);
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.strokeStyle = hexA("#22d3ee", 0.6);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x + 4, y + c * 0.32);
            ctx.lineTo(x + c - 4, y + c * 0.32);
            ctx.moveTo(x + 4, y + c * 0.68);
            ctx.lineTo(x + c - 4, y + c * 0.68);
            ctx.stroke();
          }
          break;
        }
        case T.ICE: {
          const grad = ctx.createLinearGradient(x, y, x + c, y + c);
          grad.addColorStop(0, "#0e4a66");
          grad.addColorStop(1, "#0a3148");
          ctx.fillStyle = grad;
          ctx.fillRect(x + 0.5, y + 0.5, c - 1, c - 1);
          ctx.strokeStyle = "rgba(224, 242, 254, 0.35)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + c * 0.2, y + c * 0.78);
          ctx.lineTo(x + c * 0.78, y + c * 0.2);
          ctx.moveTo(x + c * 0.55, y + c * 0.88);
          ctx.lineTo(x + c * 0.88, y + c * 0.55);
          ctx.stroke();
          ctx.strokeStyle = hexA("#7dd3fc", 0.55);
          ctx.strokeRect(x + 1.2, y + 1.2, c - 2.4, c - 2.4);
          break;
        }
        case T.FIRE: {
          features.fires.push(idx);
          ctx.fillStyle = "#2a0a05";
          ctx.beginPath();
          ctx.arc(x + c / 2, y + c / 2, c * 0.33, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = hexA("#fb923c", 0.45);
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.strokeStyle = "rgba(0,0,0,0.6)";
          ctx.lineWidth = 1.4;
          for (let k = -1; k <= 1; k++) {
            ctx.beginPath();
            ctx.moveTo(x + c * 0.3, y + c / 2 + k * c * 0.14);
            ctx.lineTo(x + c * 0.7, y + c / 2 + k * c * 0.14);
            ctx.stroke();
          }
          break;
        }
        case T.CRUMBLE: {
          if (g.crumbleTimers.has(idx)) {
            // Collapsed tile: dark pit with a hot rim.
            ctx.fillStyle = "#020617";
            ctx.fillRect(x + 0.5, y + 0.5, c - 1, c - 1);
            ctx.strokeStyle = hexA("#fb923c", 0.55);
            ctx.lineWidth = 1.4;
            ctx.setLineDash([4, 3]);
            ctx.strokeRect(x + 1.5, y + 1.5, c - 3, c - 3);
            ctx.setLineDash([]);
          } else {
            features.crumbles.push(idx);
            ctx.fillStyle = "#2a1a0a";
            ctx.fillRect(x + 0.5, y + 0.5, c - 1, c - 1);
            ctx.strokeStyle = hexA("#f59e0b", 0.7);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x + c * 0.2, y + c * 0.3);
            ctx.lineTo(x + c * 0.45, y + c * 0.5);
            ctx.lineTo(x + c * 0.32, y + c * 0.72);
            ctx.moveTo(x + c * 0.45, y + c * 0.5);
            ctx.lineTo(x + c * 0.78, y + c * 0.42);
            ctx.lineTo(x + c * 0.82, y + c * 0.7);
            ctx.moveTo(x + c * 0.45, y + c * 0.5);
            ctx.lineTo(x + c * 0.62, y + c * 0.8);
            ctx.stroke();
            ctx.strokeStyle = hexA("#f59e0b", 0.35);
            ctx.strokeRect(x + 1.2, y + 1.2, c - 2.4, c - 2.4);
          }
          break;
        }
        case T.CONVEYOR: {
          ctx.fillStyle = "#111a24";
          ctx.fillRect(x, y, c, c);
          const d = m.conveyorDir[idx] ?? 0;
          const dx = DIRS[d][0];
          const dy = DIRS[d][1];
          ctx.strokeStyle = hexA(col.accent, 0.75);
          ctx.lineWidth = 1.8;
          ctx.lineCap = "round";
          // Three chevrons pointing along the belt direction.
          const pxv = dy !== 0 ? 1 : 0;
          const pyv = dx !== 0 ? 1 : 0;
          for (let k = -1; k <= 1; k++) {
            const bx = x + c / 2 + pxv * k * c * 0.24;
            const by = y + c / 2 + pyv * k * c * 0.24;
            ctx.beginPath();
            ctx.moveTo(bx - dx * 3 - dy * 4, by - dy * 3 - dx * 4);
            ctx.lineTo(bx + dx * 4, by + dy * 4);
            ctx.lineTo(bx - dx * 3 + dy * 4, by - dy * 3 + dx * 4);
            ctx.stroke();
          }
          ctx.lineCap = "butt";
          break;
        }
        case T.PORTAL: {
          features.portals.push(idx);
          ctx.strokeStyle = hexA("#22d3ee", 0.55);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(x + c / 2, y + c / 2, c * 0.34, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = hexA("#a78bfa", 0.85);
          ctx.lineWidth = 1.4;
          for (let k = 0; k < 3; k++) {
            ctx.beginPath();
            ctx.arc(x + c / 2, y + c / 2, c * (0.1 + k * 0.08), k * 2.1, k * 2.1 + 2.6);
            ctx.stroke();
          }
          break;
        }
        case T.SWITCH: {
          const si = g.switchCells.indexOf(idx);
          const done = si >= 0 && g.switchDone[si];
          roundRect(ctx, x + c * 0.2, y + c * 0.2, c * 0.6, c * 0.6, 3);
          ctx.fillStyle = done ? hexA("#fbbf24", 0.75) : hexA("#fbbf24", 0.12);
          ctx.fill();
          ctx.strokeStyle = hexA("#fbbf24", done ? 0.95 : 0.6);
          ctx.lineWidth = 1.4;
          ctx.stroke();
          if (done) {
            ctx.strokeStyle = "#1f1300";
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(x + c * 0.36, y + c * 0.52);
            ctx.lineTo(x + c * 0.47, y + c * 0.63);
            ctx.lineTo(x + c * 0.66, y + c * 0.38);
            ctx.stroke();
          }
          break;
        }
        case T.EXIT: {
          features.exits.push(idx);
          if (g.exitOpen) {
            const grad = ctx.createRadialGradient(x + c / 2, y + c / 2, 2, x + c / 2, y + c / 2, c * 0.75);
            grad.addColorStop(0, "#bbf7d0");
            grad.addColorStop(0.45, "#22c55e");
            grad.addColorStop(1, hexA("#22c55e", 0.2));
            ctx.fillStyle = grad;
            ctx.fillRect(x + 1, y + 1, c - 2, c - 2);
            ctx.strokeStyle = "#dcfce7";
            ctx.lineWidth = 1.8;
            ctx.strokeRect(x + 2.2, y + 2.2, c - 4.4, c - 4.4);
          } else {
            ctx.fillStyle = "#3b0a12";
            ctx.fillRect(x + 1, y + 1, c - 2, c - 2);
            ctx.strokeStyle = hexA("#fb7185", 0.85);
            ctx.lineWidth = 1.6;
            ctx.strokeRect(x + 2.2, y + 2.2, c - 4.4, c - 4.4);
            ctx.strokeStyle = hexA("#fb7185", 0.6);
            ctx.lineWidth = 1.4;
            for (let k = 1; k <= 3; k++) {
              ctx.beginPath();
              ctx.moveTo(x + (c * k) / 4, y + 4);
              ctx.lineTo(x + (c * k) / 4, y + c - 4);
              ctx.stroke();
            }
          }
          break;
        }
        default:
          break;
      }
    }
  }

  // Start marker.
  const sx = cellCenterX(m, m.start % m.cols);
  const sy = cellCenterY(m, Math.floor(m.start / m.cols));
  ctx.strokeStyle = hexA(col.accent, 0.55);
  ctx.lineWidth = 1.4;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.arc(sx, sy, c * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Playfield frame.
  roundRect(ctx, PLAY_X - 1, PLAY_Y - 1, PLAY_W + 2, PLAY_H + 2, 10);
  ctx.strokeStyle = hexA(col.accent, 0.55);
  ctx.lineWidth = 2;
  ctx.stroke();

  return features;
}

/* --------------------------------- background ------------------------------ */

function paintBackground(ctx: CanvasRenderingContext2D, g: RunState, time: number): void {
  const wd = WORLDS[g.world] ?? WORLDS[0];
  const col = wd.colors;
  const bg = ctx.createLinearGradient(0, 0, VIEW_W, VIEW_H);
  bg.addColorStop(0, col.bg[0]);
  bg.addColorStop(0.55, col.bg[1]);
  bg.addColorStop(1, col.bg[2]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Drifting nebula glows.
  const phase = g.status === "playing" ? time : 0;
  glow(ctx, 70 + Math.sin(phase * 0.3) * 14, 80, 220, col.accent, 0.16);
  glow(ctx, 420 + Math.cos(phase * 0.25) * 14, 670, 230, col.wallEdge, 0.14);
  glow(ctx, PLAY_X + PLAY_W / 2, PLAY_Y + PLAY_H / 2, 320, col.wall, 0.12);

  // Faint grid.
  ctx.strokeStyle = hexA(col.accent, 0.05);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 24; x < VIEW_W; x += 36) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, VIEW_H);
  }
  for (let y = 12; y < VIEW_H; y += 36) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(VIEW_W, y + 0.5);
  }
  ctx.stroke();

  // Top and bottom bars.
  const topGrad = ctx.createLinearGradient(0, 0, 0, PLAY_Y - 4);
  topGrad.addColorStop(0, "rgba(2,6,23,0.82)");
  topGrad.addColorStop(1, "rgba(2,6,23,0.25)");
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, VIEW_W, PLAY_Y - 4);
  const botGrad = ctx.createLinearGradient(0, PLAY_Y + PLAY_H + 4, 0, VIEW_H);
  botGrad.addColorStop(0, "rgba(2,6,23,0.25)");
  botGrad.addColorStop(1, "rgba(2,6,23,0.86)");
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, PLAY_Y + PLAY_H + 4, VIEW_W, VIEW_H - PLAY_Y - PLAY_H - 4);

  const sep = ctx.createLinearGradient(PLAY_X, 0, PLAY_X + PLAY_W, 0);
  sep.addColorStop(0, hexA(col.accent, 0.05));
  sep.addColorStop(0.5, hexA(col.accent, 0.65));
  sep.addColorStop(1, hexA(col.accent, 0.05));
  ctx.fillStyle = sep;
  ctx.fillRect(PLAY_X, PLAY_Y - 4, PLAY_W, 1.5);
  ctx.fillRect(PLAY_X, PLAY_Y + PLAY_H + 2.5, PLAY_W, 1.5);
}

/* ------------------------------- live features ----------------------------- */

function drawLiveFeatures(ctx: CanvasRenderingContext2D, g: RunState, time: number, reduceMotion: boolean): void {
  const m = g.maze;
  const c = m.cell;
  const pulse = reduceMotion ? 0.5 : 0.5 + 0.5 * Math.sin(time * 5);

  // Flaring floor vents.
  for (const idx of layerFeatures.fires) {
    const x = m.ox + (idx % m.cols) * c + c / 2;
    const y = m.oy + Math.floor(idx / m.cols) * c + c / 2;
    const state = fireTrapState(g.time, idx);
    if (state === 1) {
      glow(ctx, x, y, c * 0.55, "#fb923c", 0.35 + pulse * 0.25);
      ctx.strokeStyle = hexA("#fdba74", 0.85);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, c * 0.3 + pulse * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (state === 2) {
      glow(ctx, x, y, c * 0.9, "#f97316", 0.75);
      glow(ctx, x, y, c * 0.45, "#fde047", 0.85);
      const h = c * (0.34 + 0.08 * Math.sin(time * 22 + idx));
      ctx.fillStyle = "#fb923c";
      ctx.beginPath();
      ctx.moveTo(x - h * 0.7, y + h * 0.35);
      ctx.quadraticCurveTo(x - h * 0.2, y - h * 0.5, x, y - h);
      ctx.quadraticCurveTo(x + h * 0.2, y - h * 0.5, x + h * 0.7, y + h * 0.35);
      ctx.quadraticCurveTo(x, y + h * 0.55, x - h * 0.7, y + h * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.ellipse(x, y + h * 0.12, h * 0.24, h * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Exit beacon.
  if (layerFeatures.exits.length > 0) {
    const idx = layerFeatures.exits[0];
    const x = m.ox + (idx % m.cols) * c + c / 2;
    const y = m.oy + Math.floor(idx / m.cols) * c + c / 2;
    if (g.exitOpen) {
      glow(ctx, x, y, c * (1.1 + pulse * 0.3), "#22c55e", 0.45);
      ctx.strokeStyle = hexA("#bbf7d0", 0.9);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, c * (0.34 + ((time * 0.8) % 1) * 0.35), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      glow(ctx, x, y, c * 0.5, "#fb7185", 0.22 + pulse * 0.16);
    }
  }

  // Unpressed plates call the player.
  for (let i = 0; i < g.switchCells.length; i++) {
    if (g.switchDone[i]) continue;
    const cellIdx = g.switchCells[i];
    const x = m.ox + (cellIdx % m.cols) * c + c / 2;
    const y = m.oy + Math.floor(cellIdx / m.cols) * c + c / 2;
    glow(ctx, x, y, c * 0.55, "#fbbf24", 0.28 + pulse * 0.3);
  }

  // Portals swirl.
  for (const idx of layerFeatures.portals) {
    const x = m.ox + (idx % m.cols) * c + c / 2;
    const y = m.oy + Math.floor(idx / m.cols) * c + c / 2;
    glow(ctx, x, y, c * 0.6, "#22d3ee", 0.3);
    if (!reduceMotion) {
      ctx.strokeStyle = hexA("#67e8f9", 0.85);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, c * 0.24, time * 3 + idx, time * 3 + idx + 1.9);
      ctx.stroke();
    }
  }

  // Nearly falling cracked tiles pulse faintly.
  for (const idx of layerFeatures.crumbles) {
    glow(ctx, m.ox + (idx % m.cols) * c + c / 2, m.oy + Math.floor(idx / m.cols) * c + c / 2, c * 0.45, "#f59e0b", 0.1);
  }
}

/* ----------------------------------- items --------------------------------- */

function drawItems(ctx: CanvasRenderingContext2D, g: RunState, time: number, reduceMotion: boolean): void {
  const c = g.maze.cell;
  const bobAmp = reduceMotion ? 0 : 2;

  for (const it of g.items) {
    if (it.taken) continue;
    if (it.kind === "relic" && it.hidden) continue;
    const by = Math.sin(time * 3 + it.bob) * bobAmp;
    const x = it.x;
    const y = it.y + by;

    switch (it.kind) {
      case "orb": {
        glow(ctx, x, y, c * 0.5, "#22d3ee", 0.45);
        ctx.fillStyle = "#0891b2";
        ctx.beginPath();
        ctx.arc(x, y, c * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#a5f3fc";
        ctx.beginPath();
        ctx.arc(x, y, c * 0.13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(x - c * 0.04, y - c * 0.04, c * 0.045, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "coin": {
        glow(ctx, x, y, c * 0.42, "#fde047", 0.4);
        ctx.fillStyle = "#eab308";
        ctx.beginPath();
        ctx.arc(x, y, c * 0.19, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.arc(x, y, c * 0.13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#a16207";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(x, y, c * 0.13, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case "key": {
        glow(ctx, x, y, c * 0.5, "#fbbf24", 0.5);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(reduceMotion ? 0 : Math.sin(time * 2 + it.bob) * 0.25);
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-c * 0.08, 0, c * 0.11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(c * 0.03, 0);
        ctx.lineTo(c * 0.26, 0);
        ctx.moveTo(c * 0.2, 0);
        ctx.lineTo(c * 0.2, c * 0.1);
        ctx.moveTo(c * 0.12, 0);
        ctx.lineTo(c * 0.12, c * 0.08);
        ctx.stroke();
        ctx.restore();
        break;
      }
      case "chip": {
        glow(ctx, x, y, c * 0.42, "#22d3ee", 0.35);
        roundRect(ctx, x - c * 0.15, y - c * 0.15, c * 0.3, c * 0.3, 2);
        ctx.fillStyle = "#0e7490";
        ctx.fill();
        ctx.strokeStyle = "#a5f3fc";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = "#ecfeff";
        ctx.fillRect(x - c * 0.05, y - c * 0.05, c * 0.1, c * 0.1);
        break;
      }
      case "relic": {
        glow(ctx, x, y, c * 0.85, "#fde047", 0.6);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(reduceMotion ? 0 : time * 0.8);
        const r = c * 0.24;
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          const a2 = a + Math.PI / 4;
          ctx.lineTo(Math.cos(a2) * r * 0.42, Math.sin(a2) * r * 0.42);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#fef9c3";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = "#fffbeb";
        ctx.beginPath();
        ctx.arc(x, y, c * 0.06, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "pylon": {
        const pulse = reduceMotion ? 0.5 : 0.5 + 0.5 * Math.sin(time * 6 + it.bob);
        glow(ctx, x, y, c * (0.7 + pulse * 0.2), "#f0abfc", 0.6);
        if (g.boss) {
          ctx.strokeStyle = hexA("#f0abfc", 0.28);
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(g.boss.x, g.boss.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.fillStyle = "#a21caf";
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + time * 1.4;
          ctx.lineTo(x + Math.cos(a) * c * 0.23, y + Math.sin(a) * c * 0.23);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#fae8ff";
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(x, y, c * 0.07, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "power": {
        const def = it.power ? POWERS_BY_ID[it.power] : null;
        const color = def?.color ?? "#f0abfc";
        glow(ctx, x, y, c * 0.6, color, 0.5);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        const s = c * 0.21;
        roundRect(ctx, -s, -s, s * 2, s * 2, 3);
        ctx.fillStyle = hexA(color, 0.26);
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = "#ffffff";
        ctx.font = `bold ${Math.round(c * 0.34)}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(def?.glyph ?? "?", x, y + 0.5);
        break;
      }
      case "mystery": {
        glow(ctx, x, y, c * 0.6, "#e879f9", 0.5);
        roundRect(ctx, x - c * 0.2, y - c * 0.2, c * 0.4, c * 0.4, 3);
        ctx.fillStyle = "#581c87";
        ctx.fill();
        ctx.strokeStyle = "#f0abfc";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = "#fdf4ff";
        ctx.font = `bold ${Math.round(c * 0.32)}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("?", x, y + 0.5);
        break;
      }
      default:
        break;
    }
  }
}

/* ----------------------------------- beams --------------------------------- */

function drawBeamLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  core: string,
  time: number
): void {
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = hexA(color, 0.35);
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = hexA(color, 0.85);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = core;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  // Hot sparks at both ends.
  const flick = 0.6 + 0.4 * Math.sin(time * 40);
  for (const [px, py] of [
    [x1, y1],
    [x2, y2],
  ]) {
    ctx.fillStyle = hexA(color, 0.6 * flick);
    ctx.beginPath();
    ctx.arc(px, py, 5 + flick * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWarnLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  time: number
): void {
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = hexA(color, 0.25);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = hexA(color, 0.9);
  ctx.lineWidth = 1.8;
  ctx.setLineDash([7, 6]);
  ctx.lineDashOffset = -time * 46;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawBeams(ctx: CanvasRenderingContext2D, g: RunState, time: number): void {
  for (const b of g.beams) {
    drawOneBeam(ctx, b, time);
  }
}

function drawOneBeam(ctx: CanvasRenderingContext2D, b: Beam, time: number): void {
  // Emitter nodes at both ends.
  for (const [px, py] of [
    [b.x1, b.y1],
    [b.x2, b.y2],
  ]) {
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hexA("#f43f5e", 0.8);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  if (b.stage === "warn") {
    drawWarnLine(ctx, b.x1, b.y1, b.x2, b.y2, "#fbbf24", time);
  } else if (b.stage === "active") {
    drawBeamLine(ctx, b.x1, b.y1, b.x2, b.y2, "#f43f5e", "#fff1f2", time);
  }
}

/* ---------------------------------- enemies -------------------------------- */

function drawEnemy(ctx: CanvasRenderingContext2D, g: RunState, e: EnemyState, time: number, reduceMotion: boolean): void {
  const c = g.maze.cell;
  const def = ENEMIES[e.kind];
  const col = def.color;
  const acc = def.accent;

  // Spawn telegraph ring.
  if (e.spawnIn > 0) {
    ctx.save();
    ctx.strokeStyle = hexA("#fb7185", 0.85);
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(e.x, e.y, c * 0.3, time * 4, time * 4 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  const stunned = e.stun > 0;
  const vanish = e.kind === "shadow" && (e.state === "fade" || e.state === "warp");
  const alpha = Math.max(0, Math.min(1, vanish ? e.alpha * 0.75 : e.alpha));
  if (alpha <= 0.02) return;

  if (!vanish) glow(ctx, e.x, e.y, c * (stunned ? 0.55 : 0.62), stunned ? "#7dd3fc" : col, 0.42 * alpha);

  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.globalAlpha = alpha;
  const r = c * 0.29;

  if (e.kind === "patrol") {
    // Round drone with two side fins.
    ctx.fillStyle = "#1e293b";
    roundRect(ctx, -r * 1.25, -r * 0.45, r * 0.5, r * 0.9, 2);
    ctx.fill();
    roundRect(ctx, r * 0.75, -r * 0.45, r * 0.5, r * 0.9, 2);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = acc;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
    ctx.fill();
    const [dx, dy] = DIRS[e.dir] ?? [0, 1];
    ctx.fillStyle = "#fef3c7";
    ctx.beginPath();
    ctx.arc(dx * r * 0.22, dy * r * 0.22, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === "hunter") {
    // Sharp diamond hunter.
    ctx.rotate(Math.PI / 4);
    const s = r * 0.92;
    ctx.fillStyle = "#450a0a";
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.strokeRect(-s, -s, s * 2, s * 2);
    ctx.fillStyle = hexA(col, 0.55);
    ctx.fillRect(-s * 0.55, -s * 0.55, s * 1.1, s * 1.1);
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = "#fff1f2";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#7f1d1d";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === "stalker") {
    // Arrow that points where it is heading.
    const [dx, dy] = DIRS[e.dir] ?? [1, 0];
    const ang = Math.atan2(dy, dx);
    ctx.rotate(ang);
    ctx.fillStyle = "#4a044e";
    ctx.beginPath();
    ctx.moveTo(r * 1.2, 0);
    ctx.lineTo(-r * 0.9, r * 0.9);
    ctx.lineTo(-r * 0.35, 0);
    ctx.lineTo(-r * 0.9, -r * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = acc;
    ctx.beginPath();
    ctx.arc(r * 0.2, 0, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === "shadow") {
    // Wavy ghost that fades in and out.
    if (vanish) ctx.setLineDash([3, 3]);
    ctx.fillStyle = hexA(col, 0.85);
    ctx.beginPath();
    ctx.arc(0, -r * 0.15, r * 0.92, Math.PI, 0);
    const wave = reduceMotion ? 0 : Math.sin(time * 8 + e.seed) * r * 0.16;
    ctx.lineTo(r * 0.92, r * 0.72 + wave);
    ctx.lineTo(r * 0.45, r * 0.4 - wave);
    ctx.lineTo(0, r * 0.78 + wave);
    ctx.lineTo(-r * 0.45, r * 0.4 - wave);
    ctx.lineTo(-r * 0.92, r * 0.72 - wave);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = acc;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#2e1065";
    ctx.beginPath();
    ctx.arc(-r * 0.34, -r * 0.2, r * 0.2, 0, Math.PI * 2);
    ctx.moveTo(r * 0.54, -r * 0.2);
    ctx.arc(r * 0.34, -r * 0.2, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f5f3ff";
    ctx.beginPath();
    ctx.arc(-r * 0.34, -r * 0.2, r * 0.08, 0, Math.PI * 2);
    ctx.moveTo(r * 0.42, -r * 0.2);
    ctx.arc(r * 0.34, -r * 0.2, r * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Laser guard turret with a barrel.
    const [dx, dy] = DIRS[e.laserDir] ?? [1, 0];
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = r * 0.55;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(dx * r * 1.25, dy * r * 1.25);
    ctx.stroke();
    ctx.lineCap = "butt";
    ctx.fillStyle = "#422006";
    roundRect(ctx, -r * 0.95, -r * 0.95, r * 1.9, r * 1.9, 4);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = e.laserStage === 1 ? "#fde047" : e.laserStage === 2 ? "#ffffff" : hexA(col, 0.85);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }

  if (stunned) {
    // Frozen overlay.
    ctx.fillStyle = hexA("#7dd3fc", 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#bae6fd";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.moveTo(-r * 0.7, -r * 0.7);
    ctx.lineTo(r * 0.7, r * 0.7);
    ctx.moveTo(r * 0.7, -r * 0.7);
    ctx.lineTo(-r * 0.7, r * 0.7);
    ctx.stroke();
  }
  ctx.restore();

  // Hostile marker: red triangle above every enemy. Alert "!" when it has seen you.
  const my = e.y - r - 9 + (reduceMotion ? 0 : Math.sin(time * 6 + e.seed) * 1.5);
  ctx.fillStyle = "#fb7185";
  ctx.beginPath();
  ctx.moveTo(e.x, my + 5);
  ctx.lineTo(e.x - 4.5, my - 3.5);
  ctx.lineTo(e.x + 4.5, my - 3.5);
  ctx.closePath();
  ctx.fill();
  if ((e.alert > 0.05 || e.state === "alert" || e.state === "chase" || e.state === "search") && !stunned) {
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = "rgba(2,6,23,0.9)";
    ctx.lineWidth = 3;
    ctx.strokeText("!", e.x, my - 12);
    ctx.fillText("!", e.x, my - 12);
  }
}

/** Laser guard telegraphs and beams. */
function drawEnemyLasers(ctx: CanvasRenderingContext2D, g: RunState, time: number): void {
  const c = g.maze.cell;
  for (const e of g.enemies) {
    if (e.kind !== "laserguard" || e.spawnIn > 0 || e.stun > 0) continue;
    const [dx, dy] = DIRS[e.laserDir] ?? [1, 0];
    const ex = e.x + dx * e.laserLen * c;
    const ey = e.y + dy * e.laserLen * c;
    if (e.laserStage === 1) drawWarnLine(ctx, e.x, e.y, ex, ey, "#fbbf24", time);
    else if (e.laserStage === 2) drawBeamLine(ctx, e.x, e.y, ex, ey, "#f43f5e", "#fff1f2", time);
  }
}

/* ----------------------------------- boss ---------------------------------- */

function drawBoss(ctx: CanvasRenderingContext2D, g: RunState, time: number, reduceMotion: boolean): void {
  const b = g.boss;
  if (!b) return;
  const wd = WORLDS[b.world] ?? WORLDS[0];
  const color = wd.boss.color;
  const accent = wd.boss.accent;
  const bob = reduceMotion ? 0 : Math.sin(time * 2.2 + b.floatSeed) * 2.2;
  const x = b.x;
  const y = b.y + bob;
  const R = b.radius;
  const dyingFade = b.dying > 0 ? Math.max(0, Math.min(1, b.dying / 0.9)) : 1;

  ctx.save();
  ctx.globalAlpha = dyingFade;

  // Aura.
  glow(ctx, x, y, R * 2.6, color, 0.5 + (b.dying > 0 ? 0.3 : 0));
  glow(ctx, x, y, R * 1.3, accent, 0.35);

  // Rotating orbit rings.
  const spin = reduceMotion ? 0 : time;
  ctx.strokeStyle = hexA(color, 0.6);
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.arc(x, y, R * 1.34, spin * 0.9, spin * 0.9 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = hexA(accent, 0.5);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, R * 1.5, -spin * 0.6, -spin * 0.6 + Math.PI * 1.4);
  ctx.stroke();

  // Armoured body: octagon with gradient.
  const grad = ctx.createRadialGradient(x - R * 0.3, y - R * 0.35, R * 0.15, x, y, R);
  grad.addColorStop(0, hexA(color, 0.95));
  grad.addColorStop(0.6, "#1e1b4b");
  grad.addColorStop(1, "#020617");
  ctx.fillStyle = grad;
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = b.hurtFlash > 0 ? "#ffffff" : color;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Core: closed when the shield is up, open and bright when down.
  const coreR = R * (b.shieldUp ? 0.3 : 0.42);
  if (!b.shieldUp) glow(ctx, x, y, R * (0.9 + 0.15 * Math.sin(time * 9)), accent, 0.85);
  ctx.fillStyle = b.shieldUp ? hexA(accent, 0.45) : accent;
  ctx.beginPath();
  ctx.arc(x, y, coreR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.stroke();
  if (b.shieldUp) {
    // Cross bars over the closed core.
    ctx.strokeStyle = hexA(color, 0.9);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - coreR, y);
    ctx.lineTo(x + coreR, y);
    ctx.moveTo(x, y - coreR);
    ctx.lineTo(x, y + coreR);
    ctx.stroke();
  } else {
    glow(ctx, x, y, R * 0.6, "#ffffff", 0.5);
  }

  // Eyes.
  const angry = b.hurtFlash > 0 || b.dying > 0 ? 0.6 : 1;
  ctx.fillStyle = hexA("#fff7ed", 0.95);
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(x + s * R * 0.38, y - R * 0.34);
    ctx.rotate(s * 0.35);
    ctx.fillRect(-R * 0.17, -R * 0.07 * angry, R * 0.34, R * 0.14 * angry);
    ctx.restore();
  }

  // Shield bubble.
  if (b.shieldUp && b.dying <= 0) {
    const pulse = reduceMotion ? 0.5 : 0.5 + 0.5 * Math.sin(time * 4);
    ctx.strokeStyle = hexA("#38bdf8", 0.55 + pulse * 0.3);
    ctx.lineWidth = 2.2;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    ctx.arc(x, y, R * 1.7, -spin, -spin + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = hexA("#38bdf8", 0.08);
    ctx.beginPath();
    ctx.arc(x, y, R * 1.7, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.dying <= 0) {
    // Open window ring counts down.
    ctx.strokeStyle = hexA("#fde047", 0.9);
    ctx.lineWidth = 2.6;
    const frac = Math.max(0, Math.min(1, b.shieldTimer / 7.5));
    ctx.beginPath();
    ctx.arc(x, y, R * 1.7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.stroke();
  }

  // Hurt flash overlay.
  if (b.hurtFlash > 0) {
    ctx.fillStyle = hexA("#ffffff", Math.min(0.55, b.hurtFlash * 2.2));
    ctx.beginPath();
    ctx.arc(x, y, R * 1.05, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Guardian marker.
  if (b.dying <= 0) {
    ctx.fillStyle = "#fb7185";
    ctx.beginPath();
    ctx.moveTo(x, y - R * 1.75 + 8);
    ctx.lineTo(x - 6.5, y - R * 1.75 - 4);
    ctx.lineTo(x + 6.5, y - R * 1.75 - 4);
    ctx.closePath();
    ctx.fill();
  }

  // Dying energy burst ring.
  if (b.dying > 0) {
    const t = 1 - dyingFade;
    ctx.strokeStyle = hexA("#ffffff", 1 - t);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, R * (1.2 + t * 2.6), 0, Math.PI * 2);
    ctx.stroke();
  }

}

/* ---------------------------------- player --------------------------------- */

function drawPlayer(ctx: CanvasRenderingContext2D, g: RunState, time: number, skin: SkinDef, reduceMotion: boolean): void {
  const p = g.player;
  const c = g.maze.cell;

  // Trail.
  for (const pt of p.trail) {
    const a = Math.max(0, pt.life / 0.24);
    glow(ctx, pt.x, pt.y, c * 0.32, skin.core, 0.35 * a);
    ctx.fillStyle = hexA(skin.core, 0.5 * a);
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, c * 0.08 * a + 1, 0, Math.PI * 2);
    ctx.fill();
  }

  const flash = p.hitFlash > 0;
  const blink = p.invuln > 0 && g.effects.phase <= 0 && !flash;
  const alpha = blink ? 0.55 + 0.35 * Math.sin(time * 28) : 1;
  const bob = p.moving || reduceMotion ? 0 : Math.sin(time * 4) * 1.4;
  const x = p.x;
  const y = p.y + bob;
  const r = c * 0.3;

  // Shield charges ring.
  for (let i = 0; i < g.shieldCharges; i++) {
    const a = reduceMotion ? 0 : time * 1.6 + (i * Math.PI * 2) / Math.max(1, g.shieldCharges);
    const rad = c * (0.48 + i * 0.05);
    glow(ctx, x, y, rad * 1.35, "#38bdf8", 0.25);
    ctx.strokeStyle = hexA("#38bdf8", 0.9);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, rad, a, a + Math.PI * 1.45);
    ctx.stroke();
  }
  if (g.effects.phase > 0) {
    ctx.strokeStyle = hexA("#22d3ee", 0.75);
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(x, y, c * 0.42, time * 3, time * 3 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    glow(ctx, x, y, c * 0.6, "#22d3ee", 0.35);
  }

  glow(ctx, x, y, c * (p.dashTimer > 0 ? 0.75 : 0.52), skin.core, 0.45);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  const [dx, dy] = DIRS[p.dir] ?? [0, 1];
  if (p.dashTimer > 0) {
    // Stretch along travel direction during a dash.
    ctx.rotate(Math.atan2(dy, dx));
    ctx.scale(1.28, 0.86);
    ctx.rotate(-Math.atan2(dy, dx));
  }

  // Feet / treads.
  ctx.fillStyle = "#0f172a";
  roundRect(ctx, -r * 1.02, r * 0.42, r * 0.52, r * 0.5, 2);
  ctx.fill();
  roundRect(ctx, r * 0.5, r * 0.42, r * 0.52, r * 0.5, 2);
  ctx.fill();

  // Body shell.
  roundRect(ctx, -r, -r * 0.95, r * 2, r * 1.8, r * 0.52);
  ctx.fillStyle = skin.body;
  ctx.fill();
  ctx.strokeStyle = skin.trim;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Visor with eyes looking the way the robot moves.
  const vx = dx * r * 0.16;
  const vy = dy * r * 0.1 - r * 0.22;
  roundRect(ctx, vx - r * 0.66, vy - r * 0.36, r * 1.32, r * 0.74, r * 0.3);
  ctx.fillStyle = "#0b1220";
  ctx.fill();
  ctx.strokeStyle = hexA(skin.trim, 0.7);
  ctx.lineWidth = 1;
  ctx.stroke();
  const ex = dx * r * 0.18;
  const ey = dy * r * 0.1;
  ctx.fillStyle = skin.eye;
  ctx.beginPath();
  ctx.arc(vx - r * 0.28 + ex, vy + ey, r * 0.13, 0, Math.PI * 2);
  ctx.moveTo(vx + r * 0.41 + ex, vy + ey);
  ctx.arc(vx + r * 0.28 + ex, vy + ey, r * 0.13, 0, Math.PI * 2);
  ctx.fill();
  glow(ctx, vx + ex, vy + ey, r * 0.55, skin.core, 0.3);

  // Antenna with a glowing tip.
  ctx.strokeStyle = skin.trim;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.95);
  ctx.lineTo(0, -r * 1.35);
  ctx.stroke();
  ctx.fillStyle = skin.core;
  ctx.beginPath();
  ctx.arc(0, -r * 1.42, r * 0.17, 0, Math.PI * 2);
  ctx.fill();

  // Chest core.
  glow(ctx, 0, r * 0.28, r * 0.6, skin.core, 0.6);
  ctx.fillStyle = skin.core;
  ctx.beginPath();
  ctx.arc(0, r * 0.28, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(-r * 0.06, r * 0.22, r * 0.08, 0, Math.PI * 2);
  ctx.fill();

  if (flash) {
    ctx.fillStyle = hexA("#fb7185", 0.6);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ------------------------------- screen extras ----------------------------- */

function drawFog(ctx: CanvasRenderingContext2D, g: RunState, time: number, reduceMotion: boolean): void {
  if (!g.cfg.dark) return;
  if (typeof document === "undefined") return;
  const fog = getFogCanvas();
  if (!fog) return;
  const fctx = fog.getContext("2d");
  if (!fctx) return;
  fctx.setTransform(1, 0, 0, 1, 0, 0);
  fctx.globalCompositeOperation = "source-over";
  fctx.clearRect(0, 0, fog.width, fog.height);
  fctx.fillStyle = "rgba(2, 4, 12, 0.93)";
  fctx.fillRect(0, 0, fog.width, fog.height);
  const p = g.player;
  const c = g.maze.cell;
  const radius = c * (4.1 + 0.55 * g.up.scanner) * (g.effects.scanner > 0 ? 1.7 : 1);
  const flicker = reduceMotion ? 1 : 1 + 0.03 * Math.sin(time * 7);
  // Cut a soft light circle around the robot.
  fctx.globalCompositeOperation = "destination-out";
  const hole = fctx.createRadialGradient(p.x, p.y, radius * 0.25, p.x, p.y, radius * flicker);
  hole.addColorStop(0, "rgba(0,0,0,1)");
  hole.addColorStop(0.6, "rgba(0,0,0,0.92)");
  hole.addColorStop(1, "rgba(0,0,0,0)");
  fctx.fillStyle = hole;
  fctx.beginPath();
  fctx.arc(p.x, p.y, radius * flicker, 0, Math.PI * 2);
  fctx.fill();
  fctx.globalCompositeOperation = "source-over";
  ctx.drawImage(fog, 0, 0, VIEW_W, VIEW_H);
}

let fogCanvas: HTMLCanvasElement | null = null;
function getFogCanvas(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (!fogCanvas) {
    fogCanvas = document.createElement("canvas");
    fogCanvas.width = VIEW_W;
    fogCanvas.height = VIEW_H;
  }
  return fogCanvas;
}

function drawExitIndicator(ctx: CanvasRenderingContext2D, g: RunState, time: number): void {
  if (!g.exitOpen || g.boss || g.status !== "playing") return;
  const m = g.maze;
  const p = g.player;
  const tx = cellCenterX(m, m.exit % m.cols);
  const ty = cellCenterY(m, Math.floor(m.exit / m.cols));
  let dx = tx - p.x;
  let dy = ty - p.y;
  const len = Math.hypot(dx, dy);
  if (len < m.cell * 1.5) return;
  dx /= len;
  dy /= len;
  const xmin = PLAY_X + 24;
  const xmax = PLAY_X + PLAY_W - 24;
  const ymin = PLAY_Y + 24;
  const ymax = PLAY_Y + PLAY_H - 24;
  // Distance along the ray to the inner playfield border.
  let t = Infinity;
  if (dx > 0) t = Math.min(t, (xmax - p.x) / dx);
  else if (dx < 0) t = Math.min(t, (xmin - p.x) / dx);
  if (dy > 0) t = Math.min(t, (ymax - p.y) / dy);
  else if (dy < 0) t = Math.min(t, (ymin - p.y) / dy);
  if (!Number.isFinite(t) || t <= 0) return;
  const ax = p.x + dx * t;
  const ay = p.y + dy * t;
  const pulse = 0.7 + 0.3 * Math.sin(time * 6);
  glow(ctx, ax, ay, 26, "#22c55e", 0.6 * pulse);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.fillStyle = "#86efac";
  ctx.beginPath();
  ctx.moveTo(11 + pulse * 2, 0);
  ctx.lineTo(-6, -8);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-6, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#bbf7d0";
  ctx.font = "bold 9px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("EXIT", ax - dx * 17, ay - dy * 17);
}

function drawParticles(ctx: CanvasRenderingContext2D, g: RunState): void {
  for (const pt of g.particles) {
    const a = Math.max(0, Math.min(1, pt.life / pt.max));
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, Math.max(0.6, pt.size * a), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const tx of g.texts) {
    const a = Math.max(0, Math.min(1, tx.life / tx.max));
    ctx.globalAlpha = a;
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.strokeStyle = "rgba(2,6,23,0.9)";
    ctx.lineWidth = 3;
    ctx.strokeText(tx.text, tx.x, tx.y);
    ctx.fillStyle = tx.color;
    ctx.fillText(tx.text, tx.x, tx.y);
  }
  ctx.globalAlpha = 1;
}

function drawAnnounce(ctx: CanvasRenderingContext2D, g: RunState): void {
  const an = g.announce;
  if (!an || g.time > an.until) return;
  const left = an.until - g.time;
  const w = Math.min(PLAY_W - 48, 360);
  const x = VIEW_W / 2 - w / 2;
  const y = PLAY_Y + 16;
  const h = 48;
  ctx.save();
  ctx.globalAlpha = Math.max(0.25, Math.min(1, left / 0.3));
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = "rgba(2,6,23,0.88)";
  ctx.fill();
  ctx.strokeStyle = "rgba(125,211,252,0.65)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#e0f2fe";
  ctx.font = "bold 15px system-ui, sans-serif";
  ctx.fillText(an.title, VIEW_W / 2, y + 18);
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.font = "11px system-ui, sans-serif";
  ctx.fillText(an.sub, VIEW_W / 2, y + 35);
  ctx.restore();
}

function drawHint(ctx: CanvasRenderingContext2D, g: RunState): void {
  if (!g.hint) return;
  const w = Math.min(PLAY_W - 40, Math.max(120, g.hint.length * 5.9 + 26));
  const x = VIEW_W / 2 - w / 2;
  const y = PLAY_Y + PLAY_H - 34;
  roundRect(ctx, x, y, w, 24, 12);
  ctx.fillStyle = "rgba(2,6,23,0.82)";
  ctx.fill();
  ctx.strokeStyle = "rgba(148,163,184,0.5)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#f1f5f9";
  ctx.font = "600 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(g.hint, VIEW_W / 2, y + 12.5);
}

/* ------------------------------- in-canvas HUD ------------------------------ */

function drawHud(ctx: CanvasRenderingContext2D, g: RunState): void {
  const wd = WORLDS[g.world] ?? WORLDS[0];
  const col = wd.colors;
  ctx.textBaseline = "middle";

  // Left: world + mode / level.
  ctx.textAlign = "left";
  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 13.5px system-ui, sans-serif";
  ctx.fillText(wd.name, PLAY_X + 2, 26);
  ctx.fillStyle = "rgba(255,255,255,0.66)";
  ctx.font = "600 10.5px system-ui, sans-serif";
  const modeLine =
    g.mode === "campaign"
      ? `Campaign · Level ${g.level}/${CAMPAIGN_LEVELS}${g.boss ? " · GUARDIAN" : ""}`
      : g.mode === "bossrush"
        ? `Boss Rush · Guardian ${g.bossRushIndex + 1}/${WORLDS.length}`
        : g.mode === "classic" || g.mode === "endless"
          ? `${g.mode === "classic" ? "Classic" : "Endless"} · Maze ${g.mazeIndex}`
          : g.challengeId
            ? `Challenge · ${g.cfg.boss ? "Guardian trial" : "Special maze"}`
            : g.mode === "daily"
              ? `Daily Maze · ${g.dailyDate ?? ""}`
              : g.mode === "survival"
                ? `Survival · Wave ${g.survivalWave}`
                : "Time Attack";
  ctx.fillText(modeLine, PLAY_X + 2, 45);
  // Lives as glowing hearts.
  for (let i = 0; i < g.maxLives; i++) {
    const hx = PLAY_X + 7 + i * 15;
    const hy = 64;
    ctx.fillStyle = i < g.lives ? "#fb7185" : "rgba(251,113,133,0.22)";
    ctx.beginPath();
    ctx.moveTo(hx, hy + 4.4);
    ctx.bezierCurveTo(hx - 7, hy - 1, hx - 4.5, hy - 6.5, hx, hy - 2.8);
    ctx.bezierCurveTo(hx + 4.5, hy - 6.5, hx + 7, hy - 1, hx, hy + 4.4);
    ctx.closePath();
    ctx.fill();
  }
  if (g.shieldCharges > 0) {
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.fillText(`SHIELD x${g.shieldCharges}`, PLAY_X + 12 + g.maxLives * 15, 64);
  }

  // Center: timer.
  ctx.textAlign = "center";
  const clock = timerText(g);
  const danger = !g.timerUp && g.mode !== "survival" && g.mode !== "bossrush" && g.mode !== "time" && g.timeLeft <= 10;
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = "bold 9px system-ui, sans-serif";
  ctx.fillText(g.timerUp ? "TIME" : g.mode === "survival" ? "SURVIVAL" : "TIME LEFT", VIEW_W / 2, 15);
  ctx.font = "bold 27px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillStyle = danger ? "#fb7185" : g.timerUp ? hexA(col.accent, 0.95) : "#f8fafc";
  ctx.fillText(clock, VIEW_W / 2, 38);
  // Combo line.
  if (g.combo > 0) {
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 10.5px system-ui, sans-serif";
    ctx.fillText(`Combo ${g.combo} · x${comboMultiplier(g.combo)}`, VIEW_W / 2, 62);
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.font = "600 10px system-ui, sans-serif";
    ctx.fillText(g.mode === "survival" ? "Stay alive" : `Target ${fmt(g.cfg.targetTime)}`, VIEW_W / 2, 62);
  }

  // Right: score + collectible count.
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = "bold 9px system-ui, sans-serif";
  ctx.fillText("SCORE", VIEW_W - PLAY_X - 2, 15);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 19px system-ui, sans-serif";
  ctx.fillText(g.score.toLocaleString(), VIEW_W - PLAY_X - 2, 35);
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = "600 10.5px system-ui, sans-serif";
  const bits: string[] = [];
  if (g.orbsNeed > 0) bits.push(`Orbs ${g.orbs}/${g.orbsNeed}`);
  if (g.keysNeed > 0) bits.push(`Keys ${g.keys}/${g.keysNeed}`);
  if (g.switchesNeed > 0) bits.push(`Plates ${g.switchesOn}/${g.switchesNeed}`);
  if (g.relicTotal > 0) bits.push(g.relicFound ? "Relic found" : "Relic hidden");
  let summary = bits.join(" · ");
  if (g.boss) summary = `Pylons ${g.pylonsOn}/${g.boss.pylonsNeed} · Core hits ${g.boss.hp}`;
  else if (!summary) summary = g.mode === "survival" ? `Wave ${g.survivalWave}` : "Reach the exit";
  ctx.fillText(summary, VIEW_W - PLAY_X - 2, 62);
}

function fmt(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "—";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

const ABILITIES = [
  { id: "dash", key: "Space", name: "Dash", color: "#38bdf8" },
  { id: "pulse", key: "E", name: "Pulse", color: "#a78bfa" },
  { id: "phase", key: "Shift", name: "Phase", color: "#22d3ee" },
] as const;

/** Bottom ability bar with cooldown meters. */
function drawAbilityBar(ctx: CanvasRenderingContext2D, g: RunState): void {
  const y = PLAY_Y + PLAY_H + 14;
  const w = (PLAY_W - 20) / 3;
  ABILITIES.forEach((it, i) => {
    const cd = g.cooldowns[it.id];
    const max = g.cooldownMax[it.id];
    const extra = it.id === "phase" && g.effects.phase > 0 ? `${g.effects.phase.toFixed(1)}s active` : "";
    const x = PLAY_X + i * (w + 10);
    const ready = cd <= 0;
    roundRect(ctx, x, y, w, 58, 10);
    ctx.fillStyle = ready ? hexA(it.color, 0.16) : "rgba(15,23,42,0.75)";
    ctx.fill();
    ctx.strokeStyle = hexA(it.color, ready ? 0.85 : 0.35);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = ready ? "#f8fafc" : "rgba(255,255,255,0.65)";
    ctx.font = "bold 12.5px system-ui, sans-serif";
    ctx.fillText(it.name, x + 10, y + 19);
    ctx.textAlign = "right";
    ctx.fillStyle = hexA(it.color, 0.95);
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.fillText(it.key, x + w - 10, y + 19);
    // Meter.
    const frac = ready ? 1 : Math.max(0, Math.min(1, 1 - cd / Math.max(0.01, max)));
    roundRect(ctx, x + 10, y + 36, w - 20, 7, 3.5);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fill();
    if (frac > 0.01) {
      roundRect(ctx, x + 10, y + 36, (w - 20) * frac, 7, 3.5);
      ctx.fillStyle = it.color;
      ctx.fill();
    }
    ctx.textAlign = "left";
    ctx.font = "600 9.5px system-ui, sans-serif";
    const status = ready ? (extra || "Ready") : `${cd.toFixed(1)}s`;
    ctx.fillStyle = ready ? "#a7f3d0" : "rgba(255,255,255,0.6)";
    ctx.fillText(status, x + 10, y + 52);
  });
}

/* -------------------------------- map overlay ------------------------------ */

function drawMap(ctx: CanvasRenderingContext2D, g: RunState): void {
  const m = g.maze;
  const pad = 16;
  const px = PLAY_X + pad;
  const py = PLAY_Y + pad;
  const pw = PLAY_W - pad * 2;
  const ph = PLAY_H - pad * 2;
  ctx.save();
  roundRect(ctx, px, py, pw, ph, 10);
  ctx.fillStyle = "rgba(2,6,23,0.9)";
  ctx.fill();
  ctx.strokeStyle = "rgba(125,211,252,0.7)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const s = Math.min(pw / m.cols, ph / m.rows);
  const ox = px + (pw - m.cols * s) / 2;
  const oy = py + (ph - m.rows * s) / 2;
  ctx.save();
  ctx.clip();
  for (let cy = 0; cy < m.rows; cy++) {
    for (let cx = 0; cx < m.cols; cx++) {
      const idx = cy * m.cols + cx;
      const t = m.tiles[idx];
      if (t === T.WALL) continue;
      let color = "#0f172a";
      if (t === T.EXIT) color = g.exitOpen ? "#22c55e" : "#fb7185";
      else if (t === T.HIDDEN) color = g.revealed.has(idx) ? "#fde047" : "#0f172a";
      else if (t === T.ICE) color = "#0e7490";
      else if (t === T.FIRE) color = "#9a3412";
      else if (t === T.CRUMBLE) color = g.crumbleTimers.has(idx) ? "#020617" : "#78350f";
      else if (t === T.CONVEYOR) color = "#334155";
      else if (t === T.PORTAL) color = "#7c3aed";
      else if (t === T.SWITCH) color = "#fbbf24";
      else if (t === T.PHASE) color = "#155e75";
      else if (t === T.SHIFT_A) color = g.shiftPhase === 0 ? "#1e1b4b" : "#c026d3";
      else if (t === T.SHIFT_B) color = g.shiftPhase === 1 ? "#1e1b4b" : "#0891b2";
      ctx.fillStyle = color;
      ctx.fillRect(ox + cx * s, oy + cy * s, s + 0.5, s + 0.5);
    }
  }
  ctx.strokeStyle = "rgba(148,163,184,0.2)";
  ctx.lineWidth = 0.5;
  for (let cx = 0; cx <= m.cols; cx++) {
    ctx.beginPath();
    ctx.moveTo(ox + cx * s, oy);
    ctx.lineTo(ox + cx * s, oy + m.rows * s);
    ctx.stroke();
  }
  for (let cy = 0; cy <= m.rows; cy++) {
    ctx.beginPath();
    ctx.moveTo(ox, oy + cy * s);
    ctx.lineTo(ox + m.cols * s, oy + cy * s);
    ctx.stroke();
  }
  // Items.
  for (const it of g.items) {
    if (it.taken) continue;
    if (it.kind === "relic" && it.hidden) continue;
    let color = "#67e8f9";
    if (it.kind === "coin") color = "#fde047";
    else if (it.kind === "key") color = "#fbbf24";
    else if (it.kind === "pylon") color = "#f0abfc";
    else if (it.kind === "power") color = "#ffffff";
    else if (it.kind === "relic") color = "#facc15";
    else if (it.kind === "mystery") color = "#e879f9";
    else if (it.kind === "chip") color = "#22d3ee";
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (it.cx + 0.5) * s, oy + (it.cy + 0.5) * s, Math.max(1.4, s * 0.2), 0, Math.PI * 2);
    ctx.fill();
  }
  // Enemies.
  for (const e of g.enemies) {
    ctx.fillStyle = "#fb7185";
    ctx.beginPath();
    ctx.arc(ox + (e.cx + 0.5) * s, oy + (e.cy + 0.5) * s, Math.max(1.8, s * 0.26), 0, Math.PI * 2);
    ctx.fill();
  }
  if (g.boss) {
    ctx.fillStyle = "#f43f5e";
    ctx.beginPath();
    ctx.arc(ox + (g.boss.cx + 0.5) * s, oy + (g.boss.cy + 0.5) * s, Math.max(3, s * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  // Player.
  const ppx = ox + (g.player.x - m.ox) * (s / m.cell);
  const ppy = oy + (g.player.y - m.oy) * (s / m.cell);
  glow(ctx, ppx, ppy, 14, "#38bdf8", 0.8);
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.arc(ppx, ppy, Math.max(2.4, s * 0.32), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#0ea5e9";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(186,230,253,0.9)";
  ctx.font = "bold 10px system-ui, sans-serif";
  ctx.fillText("MAP · press M to close", px + 10, py + 14);
  ctx.restore();
}

function drawJoystick(ctx: CanvasRenderingContext2D, j: { active: boolean; ox: number; oy: number; x: number; y: number }): void {
  if (!j.active) return;
  ctx.save();
  ctx.strokeStyle = "rgba(56,189,248,0.6)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(j.ox, j.oy, 40, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(2,6,23,0.35)";
  ctx.fill();
  const dx = j.x - j.ox;
  const dy = j.y - j.oy;
  const len = Math.hypot(dx, dy);
  const max = 40;
  const kx = len > max ? j.ox + (dx / len) * max : j.x;
  const ky = len > max ? j.oy + (dy / len) * max : j.y;
  ctx.fillStyle = "rgba(56,189,248,0.55)";
  ctx.beginPath();
  ctx.arc(kx, ky, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(224,242,254,0.9)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

/* ---------------------------------- main ----------------------------------- */

export function drawGame(
  canvas: HTMLCanvasElement | null,
  g: RunState,
  time: number,
  reduceMotion: boolean,
  options: DrawOptions = {}
): void {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  if (canvas.width !== VIEW_W * SCALE || canvas.height !== VIEW_H * SCALE) {
    canvas.width = VIEW_W * SCALE;
    canvas.height = VIEW_H * SCALE;
  }
  const skin = SKINS_BY_ID[options.skin ?? "rex"] ?? SKINS_BY_ID.rex;

  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.lineCap = "butt";
  ctx.lineJoin = "miter";
  paintBackground(ctx, g, time);

  const layer = getLayer(g);
  const shake = g.shake > 0 && !reduceMotion ? g.shake : 0;
  const shx = shake > 0 ? Math.sin(time * 70) * shake * 0.6 : 0;
  const shy = shake > 0 ? Math.cos(time * 63) * shake * 0.6 : 0;

  ctx.save();
  ctx.translate(shx, shy);

  if (layer) ctx.drawImage(layer, 0, 0, VIEW_W, VIEW_H);
  drawLiveFeatures(ctx, g, time, reduceMotion);
  drawBeams(ctx, g, time);
  drawItems(ctx, g, time, reduceMotion);
  drawEnemyLasers(ctx, g, time);
  for (const e of g.enemies) drawEnemy(ctx, g, e, time, reduceMotion);
  drawBoss(ctx, g, time, reduceMotion);

  // Dark zones hide everything outside the robot's light.
  drawFog(ctx, g, time, reduceMotion);

  drawPlayer(ctx, g, time, skin, reduceMotion);
  drawParticles(ctx, g);
  drawExitIndicator(ctx, g, time);
  drawAnnounce(ctx, g);
  drawHint(ctx, g);
  if (options.showMap) drawMap(ctx, g);
  if (options.joystick) drawJoystick(ctx, options.joystick);
  ctx.restore();

  drawHud(ctx, g);
  drawAbilityBar(ctx, g);

  // Border flash on damage.
  if (g.player.hitFlash > 0) {
    const a = Math.min(0.35, g.player.hitFlash);
    const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.32, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.62);
    grad.addColorStop(0, "rgba(244,63,94,0)");
    grad.addColorStop(1, `rgba(244,63,94,${a})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

