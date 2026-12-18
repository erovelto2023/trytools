/**
 * Canvas drawing for Neon Shift. Everything here is visual only.
 * Game state comes from the engine in src/lib/neonshift/engine.ts.
 */

import {
  COLS,
  ROWS,
  TILE,
  VIEW_W,
  VIEW_H,
  WORLDS,
  POWER_INFO,
  FRUIT_INFO,
  makeRng,
  skinById,
  type Dir,
  type Enemy,
  type FruitKind,
  type RunState,
  type World,
} from "@/lib/neonshift/engine";

export const RENDER_SCALE = 2;

export type StaticCache = { key: string; layer: HTMLCanvasElement | null };
export type TouchView = { x: number; y: number; dx: number; dy: number } | null;

const DIR_ANGLE: Record<Dir, number> = {
  right: 0,
  down: Math.PI / 2,
  left: Math.PI,
  up: -Math.PI / 2,
};

const px = (x: number): number => (x + 0.5) * TILE;
const py = (y: number): number => (y + 0.5) * TILE;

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

function buildStaticLayer(
  g: RunState,
  theme: World,
  background: HTMLImageElement | null = null
): HTMLCanvasElement {
  const layer = document.createElement("canvas");
  layer.width = VIEW_W * RENDER_SCALE;
  layer.height = VIEW_H * RENDER_SCALE;
  const ctx = layer.getContext("2d");
  if (!ctx) return layer;
  ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);

  const grad = ctx.createLinearGradient(0, 0, VIEW_W, VIEW_H);
  grad.addColorStop(0, theme.bg);
  grad.addColorStop(0.55, theme.bg2);
  grad.addColorStop(1, theme.bg);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const halo = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 20, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.65);
  halo.addColorStop(0, `${theme.wall}14`);
  halo.addColorStop(1, "transparent");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Optional picture background, covered and dimmed so the neon stays clear.
  if (background && background.complete && background.naturalWidth > 0) {
    const scale = Math.max(VIEW_W / background.naturalWidth, VIEW_H / background.naturalHeight);
    const drawW = background.naturalWidth * scale;
    const drawH = background.naturalHeight * scale;
    ctx.save();
    ctx.globalAlpha = 0.62;
    ctx.drawImage(background, (VIEW_W - drawW) / 2, (VIEW_H - drawH) / 2, drawW, drawH);
    ctx.restore();
    ctx.fillStyle = "rgba(3,6,20,0.46)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // Soft fluid blobs instead of a square grid.
  const rng = makeRng((g.seed ^ (g.level * 7919)) >>> 0);
  for (let i = 0; i < 6; i++) {
    const bx = rng() * VIEW_W;
    const by = rng() * VIEW_H;
    const br = 90 + rng() * 130;
    const blob = ctx.createRadialGradient(bx, by, 0, bx, by, br);
    blob.addColorStop(0, `${i % 2 === 0 ? theme.wall : theme.accent}14`);
    blob.addColorStop(1, "transparent");
    ctx.fillStyle = blob;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(226,232,240,0.2)";
  for (let i = 0; i < 70; i++) {
    const starX = rng() * VIEW_W;
    const starY = rng() * VIEW_H;
    const r = 0.5 + rng() * 1.1;
    ctx.beginPath();
    ctx.arc(starX, starY, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fluid wall tubes: trace the outline of wall masses with rounded strokes.
  const isWallAt = (c: number, r: number): boolean =>
    c >= 0 && c < COLS && r >= 0 && r < ROWS && g.maze.walls[r * COLS + c] === 1;
  const isSolid = (c: number, r: number): boolean =>
    c < 0 || c >= COLS || r < 0 || r >= ROWS || g.maze.walls[r * COLS + c] === 1;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (g.maze.walls[r * COLS + c] === 0) continue;
      // Deep inside a filled wall mass: skip it so big blocks stay clean shapes.
      if (isSolid(c - 1, r) && isSolid(c + 1, r) && isSolid(c, r - 1) && isSolid(c, r + 1)) continue;
      const x = px(c);
      const y = py(r);
      ctx.moveTo(x, y);
      ctx.lineTo(x + 0.01, y);
      if (c + 1 < COLS && g.maze.walls[r * COLS + c + 1] === 1) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + TILE, y);
      }
      if (r + 1 < ROWS && g.maze.walls[(r + 1) * COLS + c] === 1) {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + TILE);
      }
      // Join diagonal wall steps so curved rings read as one smooth line.
      if (g.maze.pattern === "circle") {
        if (isWallAt(c + 1, r + 1) && !(isWallAt(c + 1, r) && isWallAt(c, r + 1))) {
          ctx.moveTo(x, y);
          ctx.lineTo(x + TILE, y + TILE);
        }
        if (isWallAt(c - 1, r + 1) && !(isWallAt(c - 1, r) && isWallAt(c, r + 1))) {
          ctx.moveTo(x, y);
          ctx.lineTo(x - TILE, y + TILE);
        }
      }
    }
  }
  ctx.strokeStyle = theme.wall;
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 30;
  ctx.shadowColor = theme.wall;
  ctx.shadowBlur = 20;
  ctx.stroke();
  ctx.globalAlpha = 0.86;
  ctx.lineWidth = 19;
  ctx.shadowBlur = 0;
  ctx.stroke();
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = theme.wallCore;
  ctx.stroke();
  ctx.restore();
  return layer;
}

function drawDots(ctx: CanvasRenderingContext2D, g: RunState, time: number, reduceMotion: boolean, theme: World): void {
  if (g.shardsLeft.size === 0) return;
  const pulse = reduceMotion ? 1 : 0.78 + 0.22 * Math.sin(time * 4);
  ctx.save();
  ctx.beginPath();
  for (const key of g.shardsLeft) {
    const c = key % COLS;
    const r = Math.floor(key / COLS);
    ctx.moveTo(px(c) + 2.7, py(r));
    ctx.arc(px(c), py(r), 2.7, 0, Math.PI * 2);
  }
  ctx.fillStyle = theme.dot;
  ctx.globalAlpha = 0.92;
  ctx.shadowColor = theme.dot;
  ctx.shadowBlur = 6;
  ctx.fill();
  ctx.restore();

  // Larger soft dots at intersections for visual texture.
  ctx.save();
  ctx.fillStyle = theme.wallCore;
  ctx.globalAlpha = 0.25 * pulse;
  for (const key of g.shardsLeft) {
    const c = key % COLS;
    const r = Math.floor(key / COLS);
    if (c % 2 === 1 && r % 2 === 1) {
      ctx.beginPath();
      ctx.arc(px(c), py(r), 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, spin: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size, 0);
  ctx.lineTo(0, size);
  ctx.lineTo(-size, 0);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawFruit(
  ctx: CanvasRenderingContext2D,
  kind: FruitKind,
  x: number,
  y: number,
  scale: number
): void {
  const info = FRUIT_INFO[kind];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.shadowColor = info.color;
  ctx.shadowBlur = 12;
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = "rgba(255,255,255,0.8)";

  if (kind === "cherry") {
    ctx.strokeStyle = "#4ade80";
    ctx.beginPath();
    ctx.moveTo(-4, -1);
    ctx.quadraticCurveTo(-2, -10, 3, -12);
    ctx.moveTo(5, 2);
    ctx.quadraticCurveTo(4, -8, 3, -12);
    ctx.stroke();
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(-4.5, 3, 5, 0, Math.PI * 2);
    ctx.arc(4.5, 4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.beginPath();
    ctx.arc(-6, 1, 1.4, 0, Math.PI * 2);
    ctx.arc(3, 2, 1.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "strawberry") {
    ctx.fillStyle = "#fb7185";
    ctx.beginPath();
    ctx.moveTo(0, 11);
    ctx.quadraticCurveTo(-11, 3, -8, -5);
    ctx.quadraticCurveTo(0, -9, 8, -5);
    ctx.quadraticCurveTo(11, 3, 0, 11);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.ellipse(0, -7, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fde68a";
    for (const [sx, sy] of [[-4, 0], [3, -1], [0, 4], [-2, 6], [4, 5]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === "orange") {
    ctx.fillStyle = "#fb923c";
    ctx.beginPath();
    ctx.arc(0, 1, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.arc(0, 1, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.ellipse(3, -8, 5, 2.4, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#7c2d12";
    ctx.beginPath();
    ctx.arc(0, -8, 1.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "apple") {
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(-4, 1, 6.2, 0, Math.PI * 2);
    ctx.arc(4, 1, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#92400e";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.quadraticCurveTo(1, -9, 3, -10);
    ctx.stroke();
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.ellipse(-4, -7, 4, 2, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.ellipse(-4, -1, 1.6, 2.6, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "melon") {
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.arc(0, 4, 10, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#fda4af";
    ctx.beginPath();
    ctx.arc(0, 4, 7.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#166534";
    for (const [sx, sy] of [[-3, 1], [2, 0], [0, -2], [-4.5, -1], [4.5, 0]]) {
      ctx.beginPath();
      ctx.ellipse(sx, sy - 1, 0.9, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "#14532d";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, 4);
    ctx.lineTo(10, 4);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#8b5cf6";
    const grapes: [number, number][] = [
      [0, -4],
      [-4.5, -1],
      [4.5, -1],
      [-2, 3],
      [2.5, 3],
      [0, 7],
    ];
    for (const [gx, gy] of grapes) {
      ctx.beginPath();
      ctx.arc(gx, gy, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.quadraticCurveTo(2, -10, 5, -11);
    ctx.stroke();
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.ellipse(-3, -10, 3.5, 1.8, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPickups(ctx: CanvasRenderingContext2D, g: RunState, time: number, reduceMotion: boolean, theme: World): void {
  const bob = reduceMotion ? 0 : Math.sin(time * 3) * 2;

  // Power pellets (overcharge).
  g.maze.powerCores.forEach((pos, i) => {
    if (g.coresEaten[i]) return;
    const s = 1 + (reduceMotion ? 0 : Math.sin(time * 5 + i) * 0.12);
    const x = px(pos.x);
    const y = py(pos.y);
    ctx.save();
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 22);
    glow.addColorStop(0, "rgba(96,165,250,0.62)");
    glow.addColorStop(1, "rgba(96,165,250,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, 12.5 + (reduceMotion ? 0 : Math.sin(time * 4 + i) * 1.2), 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(147,197,253,0.65)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 9.5 * s, 0, Math.PI * 2);
    ctx.fillStyle = "#3b82f6";
    ctx.shadowColor = "#60a5fa";
    ctx.shadowBlur = 20;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#dbeafe";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 4.2 * s, 0, Math.PI * 2);
    ctx.fillStyle = "#f0f9ff";
    ctx.fill();
    ctx.restore();
  });

  // Fruit bonus item.
  if (g.fruit) {
    const info = FRUIT_INFO[g.fruit.kind];
    const x = px(g.fruit.x);
    const y = py(g.fruit.y) + bob * 1.1;
    const remain = Math.max(0, g.fruit.until - g.elapsed);
    ctx.save();
    ctx.globalAlpha = remain < 2 ? 0.55 + 0.45 * Math.abs(Math.sin(time * 12)) : 1;
    ctx.strokeStyle = info.color;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha *= 0.55;
    ctx.beginPath();
    ctx.arc(x, y, 15 + (reduceMotion ? 0 : Math.sin(time * 4) * 1.2), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = remain < 2 ? 0.55 + 0.45 * Math.abs(Math.sin(time * 12)) : 1;
    drawFruit(ctx, g.fruit.kind, x, y, 1 + (reduceMotion ? 0 : Math.sin(time * 5) * 0.05));
    ctx.restore();
  }

  // Data cores.
  g.maze.dataCores.forEach((pos, i) => {
    if (g.dataEaten[i]) return;
    const x = px(pos.x);
    const y = py(pos.y) + bob * 0.6;
    drawDiamond(ctx, x, y, 8, "#f0abfc", reduceMotion ? Math.PI / 4 : time * 1.6 + i);
    ctx.save();
    ctx.strokeStyle = "rgba(240,171,252,0.5)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });

  // Boss disruption cores.
  g.maze.bossCores.forEach((pos, i) => {
    if (g.bossCoresEaten[i]) return;
    const x = px(pos.x);
    const y = py(pos.y) + bob * 0.8;
    ctx.save();
    ctx.strokeStyle = "#f87171";
    ctx.lineWidth = 2;
    ctx.shadowColor = "#ef4444";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();
    drawDiamond(ctx, x, y, 7, "#ef4444", reduceMotion ? Math.PI / 4 : -time * 2 + i);
    ctx.save();
    ctx.fillStyle = "#fecaca";
    ctx.font = "bold 8px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("C", x, y + 0.5);
    ctx.restore();
  });

  // Power-up tokens.
  g.maze.powerUps.forEach((item, i) => {
    if (g.pickupsTaken[i]) return;
    const info = POWER_INFO[item.id];
    const x = px(item.pos.x);
    const y = py(item.pos.y) + bob;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const angle = (Math.PI / 3) * k - Math.PI / 6;
      const hx = Math.cos(angle) * 11;
      const hy = Math.sin(angle) * 11;
      if (k === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fillStyle = "rgba(2,6,23,0.92)";
    ctx.strokeStyle = info.color;
    ctx.lineWidth = 2;
    ctx.shadowColor = info.color;
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = info.color;
    ctx.font = "bold 8px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(info.glyph, 0, 0.5);
    ctx.restore();
  });

  // Portals.
  for (const pair of g.maze.portals) {
    for (const point of [pair.a, pair.b]) {
      const x = px(point.x);
      const y = py(point.y);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(reduceMotion ? 0 : time * 2.2);
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = theme.accent;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0.2, 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0.2 + Math.PI, 1.9 + Math.PI);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Terminal.
  {
    const t = g.maze.terminal;
    const x = px(t.x);
    const y = py(t.y);
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 11.5, 0, Math.PI * 2);
    ctx.fillStyle = g.terminalUsed ? "rgba(15,23,42,0.75)" : "rgba(8,47,73,0.92)";
    ctx.strokeStyle = g.terminalUsed ? "#475569" : g.onTerminal ? "#fde047" : "#22d3ee";
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
    if (!g.terminalUsed) {
      ctx.fillStyle = g.onTerminal ? "#fde047" : "#67e8f9";
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("E", x, y + 0.5);
      if (g.onTerminal) {
        ctx.strokeStyle = "#fde047";
        ctx.globalAlpha = reduceMotion ? 0.8 : 0.5 + 0.4 * Math.sin(time * 8);
        ctx.beginPath();
        ctx.arc(x, y, 16, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Artifact.
  if (g.artifact === "active") {
    const pos = g.maze.artifactPos;
    const x = px(pos.x);
    const y = py(pos.y) + (reduceMotion ? 0 : Math.sin(time * 4) * 2.5);
    ctx.save();
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = reduceMotion ? 0.85 : 0.55 + 0.35 * Math.sin(time * 6);
    ctx.beginPath();
    ctx.arc(x, y, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    drawDiamond(ctx, x, y, 9, "#fde047", reduceMotion ? Math.PI / 4 : time * 2);
  }
}

function drawCorruption(ctx: CanvasRenderingContext2D, g: RunState, time: number, reduceMotion: boolean): void {
  for (const zone of g.corruption) {
    const x = px(zone.x);
    const y = py(zone.y);
    const alpha = Math.min(1, zone.ttl / 2) * 0.85;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(132,204,22,0.24)";
    ctx.strokeStyle = "#84cc16";
    ctx.lineWidth = 1.5;
    ctx.shadowColor = "#84cc16";
    ctx.shadowBlur = 10;
    const r = 11 + (reduceMotion ? 0 : Math.sin(time * 5 + zone.x + zone.y) * 1.5);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#bef264";
    ctx.beginPath();
    ctx.arc(x - 3, y - 2, 2, 0, Math.PI * 2);
    ctx.arc(x + 4, y + 3, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawFrightened(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, flashing: boolean): void {
  ctx.save();
  const flash = flashing && Math.sin(time * 18) > 0;
  ctx.fillStyle = flash ? "#e0f2fe" : "#3b82f6";
  ctx.strokeStyle = flash ? "#ffffff" : "#bfdbfe";
  ctx.shadowColor = "#60a5fa";
  ctx.shadowBlur = 16;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(x, y - 1, 11, Math.PI, 0);
  ctx.lineTo(x + 11, y + 9);
  ctx.lineTo(x + 6, y + 5);
  ctx.lineTo(x + 1, y + 10);
  ctx.lineTo(x - 4, y + 5);
  ctx.lineTo(x - 9, y + 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = flash ? "#1e293b" : "#ffffff";
  ctx.beginPath();
  ctx.arc(x - 4, y - 2, 2.6, 0, Math.PI * 2);
  ctx.arc(x + 4, y - 2, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1d4ed8";
  ctx.beginPath();
  ctx.arc(x - 3.4, y - 2, 1.2, 0, Math.PI * 2);
  ctx.arc(x + 4.6, y - 2, 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnemy(ctx: CanvasRenderingContext2D, enemy: Enemy, g: RunState, time: number, reduceMotion: boolean): void {
  const x = px(enemy.x);
  const y = py(enemy.y);
  const frightened = g.overcharge > 0 && enemy.kind !== "overlord";
  const stunned = enemy.stunUntil > g.elapsed;
  const idle = enemy.releaseAt > g.levelTime;
  const idleBob = idle && !reduceMotion ? Math.sin(time * 5 + enemy.id) * 2 : 0;
  let alpha = 1;
  if (idle) alpha = 0.62;
  if (enemy.kind === "phantom" && g.levelTime < enemy.cloakUntil) alpha = Math.min(alpha, 0.24);
  if (enemy.kind === "overlord" && g.bossShield <= 0) alpha = 0.4;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y + idleBob);

  if (enemy.kind === "hunter" || enemy.kind === "roller" || enemy.kind === "phantom") {
    ctx.rotate(DIR_ANGLE[enemy.dir]);
  }

  if (stunned) {
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#64748b";
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("z", 0, 0.5);
    ctx.restore();
    return;
  }

  if (frightened && enemy.kind !== "overlord") {
    ctx.rotate(0);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = alpha;
    drawFrightened(ctx, x, y + idleBob, time, g.overcharge < 2);
    ctx.restore();
    return;
  }

  if (enemy.kind === "hunter") {
    ctx.shadowColor = "#fb7185";
    ctx.shadowBlur = 14;
    const grad = ctx.createLinearGradient(-10, -8, 12, 8);
    grad.addColorStop(0, "#fda4af");
    grad.addColorStop(1, "#e11d48");
    ctx.fillStyle = grad;
    ctx.strokeStyle = "#fecdd3";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-8, -10);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#fff1f2";
    ctx.beginPath();
    ctx.arc(3, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#9f1239";
    ctx.beginPath();
    ctx.arc(4, 0, 1.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.kind === "scanner") {
    ctx.rotate(reduceMotion ? 0 : Math.sin(time * 1.6) * 0.25);
    ctx.shadowColor = "#f472b6";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#f472b6";
    ctx.strokeStyle = "#fce7f3";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(11, 0);
    ctx.lineTo(0, 11);
    ctx.lineTo(-11, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#67e8f9";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-6, reduceMotion ? 0 : Math.sin(time * 6) * 4);
    ctx.lineTo(6, reduceMotion ? 0 : Math.sin(time * 6) * 4);
    ctx.stroke();
    ctx.fillStyle = "#67e8f9";
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.kind === "infector") {
    ctx.rotate(reduceMotion ? 0 : time * 0.7);
    ctx.shadowColor = "#a3e635";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#65a30d";
    ctx.strokeStyle = "#ecfccb";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const angle = (Math.PI / 3) * k;
      const rad = k % 2 === 0 ? 12 : 9;
      const hx = Math.cos(angle) * rad;
      const hy = Math.sin(angle) * rad;
      if (k === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#1a2e05";
    ctx.beginPath();
    ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#bef264";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-2.6, -2.6);
    ctx.lineTo(2.6, 2.6);
    ctx.moveTo(2.6, -2.6);
    ctx.lineTo(-2.6, 2.6);
    ctx.stroke();
  } else if (enemy.kind === "phantom") {
    ctx.shadowColor = "#a78bfa";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#8b5cf6";
    ctx.strokeStyle = "#ede9fe";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    for (let k = 0; k < 3; k++) {
      ctx.globalAlpha = alpha * (0.55 - k * 0.15);
      ctx.fillStyle = "#c4b5fd";
      ctx.beginPath();
      ctx.arc(-13 - k * 6, (reduceMotion ? 0 : Math.sin(time * 7 + k) * 2), 4 - k, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#f5f3ff";
    ctx.beginPath();
    ctx.arc(3, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.kind === "roller") {
    ctx.shadowColor = "#fb923c";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#f97316";
    ctx.strokeStyle = "#ffedd5";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-6, -9);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-6, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,237,213,0.75)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-11, -2);
    ctx.lineTo(-14, -2);
    ctx.moveTo(-11, 0);
    ctx.lineTo(-15, 0);
    ctx.moveTo(-11, 2);
    ctx.lineTo(-14, 2);
    ctx.stroke();
    ctx.fillStyle = "#fff7ed";
    ctx.beginPath();
    ctx.arc(4, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Overlord boss.
    const pulse = reduceMotion ? 0 : Math.sin(time * 4) * 1.2;
    ctx.lineWidth = 1.8;
    // Shield arcs show the remaining cores.
    for (let i = 0; i < g.bossShield; i++) {
      ctx.save();
      ctx.rotate((reduceMotion ? 0 : time * (0.8 + i * 0.2)) + (i * Math.PI * 2) / Math.max(1, g.bossShield));
      ctx.strokeStyle = "#fbbf24";
      ctx.shadowColor = "#f59e0b";
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 20 + i * 2.5, 0, 1.5);
      ctx.stroke();
      ctx.restore();
    }
    ctx.shadowColor = "#ef4444";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#b91c1c";
    ctx.strokeStyle = "#fecaca";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const angle = (Math.PI / 4) * k + Math.PI / 8;
      const rad = 15 + pulse * 0.4;
      const hx = Math.cos(angle) * rad;
      const hy = Math.sin(angle) * rad;
      if (k === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Crown.
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.moveTo(-8, -17);
    ctx.lineTo(-5, -23);
    ctx.lineTo(-1, -18);
    ctx.lineTo(3, -24);
    ctx.lineTo(6, -18);
    ctx.lineTo(9, -22);
    ctx.lineTo(8, -16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#1f2937";
    ctx.beginPath();
    ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fca5a5";
    ctx.beginPath();
    ctx.arc(-2, -1, 1.5, 0, Math.PI * 2);
    ctx.arc(2, -1, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlayer(ctx: CanvasRenderingContext2D, g: RunState, time: number, reduceMotion: boolean): void {
  const skin = skinById(g.skin);
  const x = px(g.player.x);
  const y = py(g.player.y);
  const dir: Dir = g.player.dir ?? g.player.desiredDir ?? "right";
  const angle = DIR_ANGLE[dir];

  // Trail from recent history.
  if (!reduceMotion && g.status === "playing" && g.history.length > 1) {
    ctx.save();
    const recent = g.history.slice(-8);
    recent.forEach((snap, index) => {
      const alpha = ((index + 1) / recent.length) * 0.28;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = skin.trail;
      ctx.beginPath();
      ctx.arc(px(snap.x), py(snap.y), 3 + index * 0.9, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  ctx.save();
  let alpha = 1;
  if (g.cloak > 0) alpha = 0.36;
  if (g.invuln > 0 && g.status === "playing" && !reduceMotion) alpha *= 0.65 + 0.35 * Math.cos(time * 24);
  ctx.globalAlpha = alpha;

  const glow = ctx.createRadialGradient(x, y, 2, x, y, 30);
  glow.addColorStop(0, `${skin.glow}88`);
  glow.addColorStop(1, `${skin.glow}00`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 30, 0, Math.PI * 2);
  ctx.fill();

  if (g.phase > 0 || g.phaseExit) {
    ctx.strokeStyle = "#22d3ee";
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(x, y, 19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (g.overdrive > 0) {
    ctx.strokeStyle = "#fb923c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 19, 0, Math.PI * 2);
    ctx.stroke();
  }

  const moving = g.status === "playing";
  const mouth = moving && !reduceMotion ? 0.14 + 0.34 * Math.abs(Math.sin(time * 12)) : 0.42;
  ctx.shadowColor = skin.glow;
  ctx.shadowBlur = 18;
  const body = ctx.createLinearGradient(x - 12, y - 12, x + 12, y + 12);
  body.addColorStop(0, "#ffffff");
  body.addColorStop(0.22, skin.body);
  body.addColorStop(1, skin.glow);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, 13, angle + mouth, angle + Math.PI * 2 - mouth);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Eye glint.
  const eyeX = x + Math.cos(angle - 0.55) * 7;
  const eyeY = y + Math.sin(angle - 0.55) * 7;
  ctx.fillStyle = "rgba(15,23,42,0.8)";
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDecoy(ctx: CanvasRenderingContext2D, g: RunState, time: number, reduceMotion: boolean): void {
  if (!g.decoy) return;
  const x = px(g.decoy.x);
  const y = py(g.decoy.y);
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = "#34d399";
  ctx.shadowColor = "#34d399";
  ctx.shadowBlur = 14;
  const angle = DIR_ANGLE[g.decoy.dir];
  const mouth = reduceMotion ? 0.35 : 0.2 + 0.3 * Math.abs(Math.sin(time * 12));
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, 11, angle + mouth, angle + Math.PI * 2 - mouth);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRingsAndFx(ctx: CanvasRenderingContext2D, g: RunState, reduceMotion: boolean): void {
  if (reduceMotion) return;
  for (const ring of g.rings) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ring.ttl / ring.life) * 0.8;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = ring.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(px(ring.x), py(ring.y), ring.r * TILE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (const p of g.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.ttl / p.life);
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(px(p.x), py(p.y), p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const f of g.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, f.ttl / (f.life * 0.6)));
    ctx.fillStyle = f.color;
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(2,6,23,0.9)";
    ctx.shadowBlur = 4;
    ctx.fillText(f.text, px(f.x), py(f.y) - 10);
    ctx.restore();
  }
}

export function drawGame(
  canvas: HTMLCanvasElement | null,
  g: RunState,
  time: number,
  reduceMotion: boolean,
  cache: StaticCache,
  touch: TouchView,
  background: HTMLImageElement | null = null,
  backgroundKey = ""
): void {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const theme = WORLDS[g.maze.worldIndex];
  const key = `${g.seed}:${g.level}:${g.mode}:${g.maze.roster.length}:${g.maze.boardSlug ?? ""}:${g.maze.pattern}:${backgroundKey}`;
  if (cache.key !== key || !cache.layer) {
    cache.key = key;
    cache.layer = buildStaticLayer(g, theme, background);
  }

  ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  let ox = 0;
  let oy = 0;
  if (g.shake > 0 && !reduceMotion) {
    const amp = Math.min(6, g.shake * 0.35);
    ox = Math.sin(time * 73) * amp;
    oy = Math.cos(time * 57) * amp;
  }
  ctx.save();
  ctx.translate(ox, oy);
  if (cache.layer) ctx.drawImage(cache.layer, 0, 0, VIEW_W, VIEW_H);

  drawDots(ctx, g, time, reduceMotion, theme);
  drawPickups(ctx, g, time, reduceMotion, theme);
  drawCorruption(ctx, g, time, reduceMotion);

  const shadowWorld = g.maze.worldIndex === 4;
  const drawEnemies = () => {
    for (const enemy of g.enemies) {
      if (enemy.respawnAt > 0 && g.elapsed < enemy.respawnAt) continue;
      drawEnemy(ctx, enemy, g, time, reduceMotion);
    }
  };

  if (shadowWorld) drawEnemies();

  // Fog in Shadow Network.
  if (shadowWorld) {
    const centerX = px(g.player.x);
    const centerY = py(g.player.y);
    const fog = ctx.createRadialGradient(centerX, centerY, 70, centerX, centerY, 300);
    fog.addColorStop(0, "rgba(4,3,18,0)");
    fog.addColorStop(0.55, "rgba(4,3,18,0.72)");
    fog.addColorStop(1, "rgba(4,3,18,0.94)");
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  drawDecoy(ctx, g, time, reduceMotion);
  if (!shadowWorld) drawEnemies();
  drawPlayer(ctx, g, time, reduceMotion);
  drawRingsAndFx(ctx, g, reduceMotion);

  // Touch joystick ring.
  if (touch) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(touch.x, touch.y, 30, 0, Math.PI * 2);
    ctx.stroke();
    const len = Math.hypot(touch.dx, touch.dy);
    const scale = len > 26 ? 26 / len : 1;
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.arc(touch.x + touch.dx * scale, touch.y + touch.dy * scale, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();

  // Screen flash.
  if (g.flash > 0.01) {
    ctx.save();
    ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
    ctx.fillStyle = `rgba(248,113,113,${Math.min(0.55, g.flash * 0.7)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
  }

  // Vignette.
  ctx.save();
  ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
  const vignette = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.72);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.36)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.restore();
}
