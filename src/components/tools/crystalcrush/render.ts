/**
 * Canvas renderer for Crystal Crush 2030.
 * Draws the board, crystals, obstacles, specials and all effects.
 * The engine stays in src/lib/crystalcrush; this file only draws.
 */

import {
  COLS,
  ROWS,
  SPECIAL_NAMES,
  WORLDS,
  crystalDef,
  worldArt,
  worldBackground,
  type BlockerKind,
  type BusyKind,
  type OverlayKind,
  type SpecialKind,
  type WorldDef,
} from "@/lib/crystalcrush/content";
import type { FxEvent, GameState } from "@/lib/crystalcrush/types";

const SPECIAL_COLOR: Record<SpecialKind, string> = {
  lightning: "#7dd3fc",
  bomb: "#fb923c",
  nova: "#f472b6",
  chaos: "#c084fc",
};

const OBSTACLE_COLOR: Record<BusyKind, string> = {
  ice: "#a5f3fc",
  stone: "#cbd5e1",
  chain: "#e2e8f0",
  cage: "#fbbf24",
  slime: "#86efac",
  darkMatter: "#a855f7",
  metal: "#94a3b8",
  frozenCore: "#67e8f9",
  voidBlock: "#f472b6",
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: "diamond" | "spark" | "dot";
};

type Floater = {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size: number;
};

type Ring = {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
  from: number;
  to: number;
  lineWidth: number;
};

type Visual = { x: number; y: number; tx: number; ty: number };

type Banner = { text: string; color: string; life: number; maxLife: number };

export type DrawOptions = {
  selected: number | null;
  hint: [number, number] | null;
  armed: boolean;
  paused: boolean;
  now: number;
  /** Keyboard cursor cell, or null when the player uses touch or mouse. */
  cursor: number | null;
  /** True while something on the board moves. Idle frames stay still. */
  ambient: boolean;
};

export type RenderSettings = { reducedMotion: boolean; colorBlind: boolean };

/** Share of the canvas that is the frame around the board. */
const BOARD_PAD = 0.085;

const worldImages = new Map<string, HTMLImageElement | "loading" | "failed">();

/** Returns the loaded background image, or starts loading it and returns null. */
function getWorldImage(url: string, onLoad: () => void): HTMLImageElement | null {
  const cached = worldImages.get(url);
  if (cached && cached !== "loading" && cached !== "failed") return cached;
  if (cached === "loading" || cached === "failed" || typeof Image === "undefined") return null;
  worldImages.set(url, "loading");
  const img = new Image();
  img.decoding = "async";
  img.onload = () => {
    worldImages.set(url, img);
    onLoad();
  };
  img.onerror = () => {
    worldImages.set(url, "failed");
    onLoad();
  };
  img.src = url;
  return null;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function shadeHex(hex: string, amount: number): string {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((ch) => ch + ch).join("") : clean;
  const num = parseInt(full, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + Math.round(255 * amount)));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + Math.round(255 * amount)));
  const b = Math.max(0, Math.min(255, (num & 255) + Math.round(255 * amount)));
  return `rgb(${r}, ${g}, ${b})`;
}

function rgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((ch) => ch + ch).join("") : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function seeded(index: number, salt: number): number {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export class BoardRenderer {
  settings: RenderSettings = { reducedMotion: false, colorBlind: false };
  private game: GameState | null = null;
  private visuals = new Map<number, Visual>();
  private particles: Particle[] = [];
  private floaters: Floater[] = [];
  private rings: Ring[] = [];
  private banner: Banner | null = null;
  private shake = 0;
  private flash = 0;
  private flashColor = "#ffffff";
  private time = 0;
  private bgCanvas: HTMLCanvasElement | null = null;
  private bgKey = "";
  /** Called when a background image finishes loading, so the board can redraw. */
  onInvalidate: (() => void) | null = null;

  reset(game: GameState): void {
    this.game = game;
    this.visuals.clear();
    this.particles = [];
    this.floaters = [];
    this.rings = [];
    this.banner = null;
    this.shake = 0;
    this.flash = 0;
    this.time = 0;
    for (let i = 0; i < game.board.length; i += 1) {
      const cell = game.board[i];
      if (cell.color < 0 || !cell.uid) continue;
      const x = i % COLS;
      const y = Math.floor(i / COLS);
      this.visuals.set(cell.uid, { x, y, tx: x, ty: y });
    }
  }

  /** Call after the engine changes the board. Crystals glide to their new cells. */
  sync(game: GameState): void {
    this.game = game;
    const seen = new Set<number>();
    for (let i = 0; i < game.board.length; i += 1) {
      const cell = game.board[i];
      if (cell.color < 0 || !cell.uid) continue;
      seen.add(cell.uid);
      const x = i % COLS;
      const y = Math.floor(i / COLS);
      const visual = this.visuals.get(cell.uid);
      if (visual) {
        visual.tx = x;
        visual.ty = y;
      } else {
        const fall = this.settings.reducedMotion ? 0 : 1.1 + (cell.uid % 5) * 0.3;
        this.visuals.set(cell.uid, { x, y: y - fall, tx: x, ty: y });
      }
    }
    for (const uid of Array.from(this.visuals.keys())) {
      if (!seen.has(uid)) this.visuals.delete(uid);
    }
  }

  addShake(amount: number): void {
    this.shake = Math.max(this.shake, amount);
  }

  /** True when crystals are moving or effects are alive and the canvas needs new frames. */
  hasAnimation(): boolean {
    if (this.particles.length > 0 || this.rings.length > 0 || this.floaters.length > 0) return true;
    if (this.banner || this.shake > 0.2 || this.flash > 0.01) return true;
    for (const visual of this.visuals.values()) {
      if (Math.abs(visual.x - visual.tx) > 0.01 || Math.abs(visual.y - visual.ty) > 0.01) return true;
    }
    return false;
  }

  /** Draws the world scene once into an offscreen canvas and reuses it. */
  private background(world: WorldDef, size: number, dpr: number): HTMLCanvasElement | null {
    if (typeof document === "undefined") return null;
    const px = Math.max(1, Math.round(size * dpr));
    const url = worldBackground(world.index);
    const img = getWorldImage(url, () => this.onInvalidate?.());
    const key = `${img ? url : `proc:${world.index}`}|${px}`;
    if (this.bgCanvas && this.bgKey === key) return this.bgCanvas;
    const off = document.createElement("canvas");
    off.width = px;
    off.height = px;
    const octx = off.getContext("2d");
    if (!octx) return null;
    octx.setTransform(px / size, 0, 0, px / size, 0, 0);
    if (img) {
      const scale = Math.max(size / img.width, size / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      octx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      const shade = octx.createLinearGradient(0, 0, 0, size);
      shade.addColorStop(0, "rgba(6, 9, 24, 0.36)");
      shade.addColorStop(0.5, "rgba(6, 9, 24, 0.22)");
      shade.addColorStop(1, "rgba(4, 6, 16, 0.55)");
      octx.fillStyle = shade;
      octx.fillRect(0, 0, size, size);
      const vig = octx.createRadialGradient(size / 2, size / 2, size * 0.36, size / 2, size / 2, size * 0.78);
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(1, "rgba(0, 0, 0, 0.5)");
      octx.fillStyle = vig;
      octx.fillRect(0, 0, size, size);
    } else {
      drawBackground(octx, size, world, 0, true);
    }
    this.bgCanvas = off;
    this.bgKey = key;
    return off;
  }

  pushFx(events: FxEvent[], game: GameState): void {
    this.game = game;
    const calm = this.settings.reducedMotion;
    for (const event of events) {
      if (event.type === "clear") {
        for (const item of event.cells) {
          const x = (item.idx % COLS) + 0.5;
          const y = Math.floor(item.idx / COLS) + 0.5;
          const def = crystalDef(item.color);
          const count = calm ? 2 : 9;
          for (let i = 0; i < count; i += 1) {
            const angle = Math.random() * Math.PI * 2;
            const speed = (calm ? 0.9 : 1.5) + Math.random() * (calm ? 1.3 : 3.6);
            const life = 0.45 + Math.random() * 0.35;
            this.particles.push({
              x,
              y,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 0.9,
              life,
              maxLife: life,
              size: 0.06 + Math.random() * 0.09,
              color: Math.random() < 0.3 ? def.glow : def.hex,
              shape: Math.random() < 0.55 ? "diamond" : "spark",
            });
          }
          if (!calm && item.special) {
            this.rings.push({ x, y, life: 0.4, maxLife: 0.4, color: "#ffffff", from: 0.3, to: 2, lineWidth: 0.07 });
          }
        }
        if (event.cells.length >= 6) this.shake = Math.max(this.shake, calm ? 0 : Math.min(9, event.cells.length * 0.28));
      } else if (event.type === "spawn") {
        const x = (event.idx % COLS) + 0.5;
        const y = Math.floor(event.idx / COLS) + 0.5;
        const color = SPECIAL_COLOR[event.kind];
        this.rings.push({ x, y, life: 0.55, maxLife: 0.55, color, from: 0.4, to: 2.1, lineWidth: 0.1 });
        this.floaters.push({
          x,
          y: Math.max(0.8, y - 0.3),
          text: `${SPECIAL_NAMES[event.kind].toUpperCase()}!`,
          color,
          life: 1,
          maxLife: 1,
          size: 0.27,
        });
      } else if (event.type === "detonate") {
        const x = (event.idx % COLS) + 0.5;
        const y = Math.floor(event.idx / COLS) + 0.5;
        const isCombo = event.kind === "combo";
        const color = event.kind === "combo" ? "#fbbf24" : SPECIAL_COLOR[event.kind];
        const big = isCombo || event.kind === "nova" || event.kind === "chaos";
        this.rings.push({
          x,
          y,
          life: big ? 0.62 : 0.45,
          maxLife: big ? 0.62 : 0.45,
          color,
          from: 0.3,
          to: big ? 5 : 2.6,
          lineWidth: big ? 0.16 : 0.1,
        });
        const label = event.label || (event.kind === "combo" ? "COMBO" : SPECIAL_NAMES[event.kind]);
        this.floaters.push({
          x: 4,
          y: 3.85,
          text: label,
          color,
          life: 1.05,
          maxLife: 1.05,
          size: big ? 0.46 : 0.34,
        });
        this.flash = Math.max(this.flash, big ? 0.3 : 0.15);
        this.flashColor = color;
        if (!calm) this.shake = Math.max(this.shake, big ? 9 : 5);
      } else if (event.type === "combo") {
        if (!calm) this.shake = Math.max(this.shake, 4);
      } else if (event.type === "score") {
        const x = Math.min(COLS - 1, Math.max(1, (event.idx % COLS) + 0.5));
        const y = Math.max(0.9, Math.floor(event.idx / COLS) + 0.3);
        const color = event.cascade >= 4 ? "#f472b6" : event.cascade >= 2 ? "#fbbf24" : "#f4f6fa";
        this.floaters.push({
          x,
          y,
          text: `+${event.value.toLocaleString("en-US")}`,
          color,
          life: 0.9,
          maxLife: 0.9,
          size: event.cascade >= 2 ? 0.38 : 0.3,
        });
        if (event.cascade >= 2) {
          this.banner = { text: `COMBO ×${event.cascade}`, color, life: 0.8, maxLife: 0.8 };
        }
      } else if (event.type === "boss") {
        this.flash = Math.max(this.flash, 0.2);
        this.flashColor = "#f87171";
        if (!calm) this.shake = Math.max(this.shake, 5);
      } else if (event.type === "obstacle") {
        if (event.broken) {
          const x = (event.idx % COLS) + 0.5;
          const y = Math.floor(event.idx / COLS) + 0.5;
          const color = OBSTACLE_COLOR[event.kind] ?? "#cbd5e1";
          const count = calm ? 2 : 6;
          for (let i = 0; i < count; i += 1) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 1 + Math.random() * 2.2;
            const life = 0.4 + Math.random() * 0.25;
            this.particles.push({
              x,
              y,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 0.6,
              life,
              maxLife: life,
              size: 0.06 + Math.random() * 0.06,
              color,
              shape: "dot",
            });
          }
        }
      } else if (event.type === "treasure") {
        const x = (event.idx % COLS) + 0.5;
        const y = Math.floor(event.idx / COLS) + 0.4;
        this.floaters.push({
          x,
          y: Math.max(0.9, y),
          text: "+1,000 TREASURE!",
          color: "#fbbf24",
          life: 1.15,
          maxLife: 1.15,
          size: 0.28,
        });
        this.rings.push({ x, y, life: 0.5, maxLife: 0.5, color: "#fbbf24", from: 0.4, to: 2.2, lineWidth: 0.08 });
      } else if (event.type === "message") {
        this.banner = { text: event.text, color: "#f4f6fa", life: 1.6, maxLife: 1.6 };
      }
    }
    if (this.particles.length > 700) this.particles.splice(0, this.particles.length - 700);
    if (this.floaters.length > 40) this.floaters.splice(0, this.floaters.length - 40);
    if (this.rings.length > 30) this.rings.splice(0, this.rings.length - 30);
  }

  update(dtSeconds: number): void {
    const dt = Math.min(0.05, Math.max(0, dtSeconds));
    this.time += dt;
    for (const visual of this.visuals.values()) {
      const k = Math.min(1, dt * (this.settings.reducedMotion ? 40 : 16));
      visual.x += (visual.tx - visual.x) * k;
      visual.y += (visual.ty - visual.y) * k;
      if (Math.abs(visual.tx - visual.x) < 0.002) visual.x = visual.tx;
      if (Math.abs(visual.ty - visual.y) < 0.002) visual.y = visual.ty;
    }
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 5.5 * dt;
      p.vx *= 1 - Math.min(0.9, dt * 1.4);
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) {
      f.life -= dt;
      f.y -= dt * 0.9;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (const r of this.rings) r.life -= dt;
    this.rings = this.rings.filter((r) => r.life > 0);
    if (this.banner) {
      this.banner.life -= dt;
      if (this.banner.life <= 0) this.banner = null;
    }
    this.shake = Math.max(0, this.shake - dt * 28);
    this.flash = Math.max(0, this.flash - dt * 1.8);
  }

  /** Maps a point in CSS pixels inside the canvas to a cell index, or -1. */
  cellAt(x: number, y: number, size: number): number {
    const pad = size * BOARD_PAD;
    const cellSize = (size - pad * 2) / COLS;
    const col = Math.floor((x - pad) / cellSize);
    const row = Math.floor((y - pad) / cellSize);
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return -1;
    return row * COLS + col;
  }

  draw(ctx: CanvasRenderingContext2D, size: number, opts: DrawOptions): void {
    if (!this.game) return;
    const game = this.game;
    const world = WORLDS[Math.max(0, Math.min(WORLDS.length - 1, game.def.world))];
    const calm = this.settings.reducedMotion;
    const t = opts.ambient ? this.time : 0;
    ctx.save();
    ctx.clearRect(0, 0, size, size);

    const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
    const bg = this.background(world, size, dpr);
    if (bg) ctx.drawImage(bg, 0, 0, size, size);
    else drawBackground(ctx, size, world, 0, true);

    const shakeX = this.shake > 0.2 ? Math.sin(this.time * 91) * this.shake : 0;
    const shakeY = this.shake > 0.2 ? Math.cos(this.time * 83) * this.shake : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);

    const pad = size * BOARD_PAD;
    const cellSize = (size - pad * 2) / COLS;
    const boardSize = cellSize * COLS;

    drawBoardFrame(ctx, size, boardSize, pad, world);

    // Cell tiles
    for (let idx = 0; idx < COLS * ROWS; idx += 1) {
      const col = idx % COLS;
      const row = Math.floor(idx / COLS);
      const x = pad + col * cellSize;
      const y = pad + row * cellSize;
      const pulse = opts.armed ? 0.1 + 0.05 * Math.sin(t * 5 + (row + col) * 0.4) : null;
      drawTile(ctx, x, y, cellSize, world, (row + col) % 2 === 0, pulse);
    }

    // Cell features under crystals: blockers, portals, treasure marks
    for (let idx = 0; idx < COLS * ROWS; idx += 1) {
      const cell = game.board[idx];
      if (!cell) continue;
      const cx = pad + ((idx % COLS) + 0.5) * cellSize;
      const cy = pad + (Math.floor(idx / COLS) + 0.5) * cellSize;
      if (cell.portal >= 0) drawPortal(ctx, cx, cy, cellSize, world.accent, t, idx);
      if (cell.blocker) drawBlocker(ctx, cx, cy, cellSize, cell.blocker, cell.blockerHp, t);
    }

    // Crystals (from visual positions so falls and swaps glide)
    const evolved = new Set(game.evolved);
    for (const visual of this.visuals.values()) {
      const targetCol = Math.round(visual.tx);
      const targetRow = Math.round(visual.ty);
      if (targetCol < 0 || targetCol >= COLS || targetRow < 0 || targetRow >= ROWS) continue;
      const cell = game.board[targetRow * COLS + targetCol];
      if (!cell || cell.color < 0) continue;
      const cx = pad + (visual.x + 0.5) * cellSize;
      const cy = pad + (visual.y + 0.5) * cellSize;
            const bob = calm || !opts.ambient ? 0 : Math.sin(t * 2.2 + (cell.uid % 17)) * cellSize * 0.012;

      const locked = cell.overlay === "ice" || cell.overlay === "chain" || cell.overlay === "cage";
      drawCrystalPlate(ctx, cx, cy + bob, cellSize, cell.color, evolved.has(cell.color), locked);
      drawCrystal(
        ctx,
        cx,
        cy + bob,
        cellSize,
        cell.color,
        evolved.has(cell.color),
        this.settings.colorBlind,
        locked,
        t
      );
      if (cell.special) {
        drawSpecial(ctx, cx, cy + bob, cellSize, cell.special, cell.dir, t);
      }
    }

    // Overlays sit above the crystal
    for (let idx = 0; idx < COLS * ROWS; idx += 1) {
      const cell = game.board[idx];
      if (!cell || cell.color < 0 || !cell.overlay) continue;
      const cx = pad + ((idx % COLS) + 0.5) * cellSize;
      const cy = pad + (Math.floor(idx / COLS) + 0.5) * cellSize;
      drawOverlay(ctx, cx, cy, cellSize, cell.overlay, cell.overlayHp, t);
    }

    // Treasure badges
    for (let idx = 0; idx < COLS * ROWS; idx += 1) {
      const cell = game.board[idx];
      if (!cell || !cell.treasure) continue;
      const cx = pad + ((idx % COLS) + 0.5) * cellSize;
      const cy = pad + (Math.floor(idx / COLS) + 0.5) * cellSize;
      drawTreasureBadge(ctx, cx, cy, cellSize, t);
    }

    // Selection and hint highlights
    if (opts.hint) {
      const pulse = 0.55 + 0.35 * Math.sin(t * 5);
      for (const idx of opts.hint) {
        const x = pad + (idx % COLS) * cellSize;
        const y = pad + Math.floor(idx / COLS) * cellSize;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 255, 255, ${pulse})`;
        ctx.lineWidth = Math.max(2, size * 0.005);
        ctx.setLineDash([cellSize * 0.16, cellSize * 0.1]);
        ctx.lineDashOffset = -t * cellSize * 0.4;
        roundRectPath(ctx, x + cellSize * 0.06, y + cellSize * 0.06, cellSize * 0.88, cellSize * 0.88, cellSize * 0.16);
        ctx.stroke();
        ctx.restore();
      }
    }
    if (opts.selected !== null) {
      const idx = opts.selected;
      const x = pad + (idx % COLS) * cellSize;
      const y = pad + Math.floor(idx / COLS) * cellSize;
      const pulse = 0.7 + 0.3 * Math.sin(t * 7);
      ctx.save();
      ctx.shadowColor = world.accent;
      ctx.shadowBlur = cellSize * 0.35;
      ctx.strokeStyle = rgba(world.accent, pulse);
      ctx.lineWidth = Math.max(2.5, size * 0.006);
      roundRectPath(ctx, x + cellSize * 0.045, y + cellSize * 0.045, cellSize * 0.91, cellSize * 0.91, cellSize * 0.17);
      ctx.stroke();
      ctx.restore();
    }
    if (opts.cursor !== null) {
      const col = opts.cursor % COLS;
      const row = Math.floor(opts.cursor / COLS);
      const x = pad + col * cellSize;
      const y = pad + row * cellSize;
      ctx.save();
      ctx.strokeStyle = "#fde047";
      ctx.shadowColor = "#fde047";
      ctx.shadowBlur = cellSize * 0.3;
      ctx.lineWidth = Math.max(2.5, size * 0.006);
      ctx.setLineDash([cellSize * 0.22, cellSize * 0.12]);
      ctx.lineDashOffset = -t * cellSize * 0.5;
      roundRectPath(ctx, x + cellSize * 0.035, y + cellSize * 0.035, cellSize * 0.93, cellSize * 0.93, cellSize * 0.18);
      ctx.stroke();
      ctx.restore();
    }

    // Effects
    drawParticles(ctx, this.particles, pad, cellSize);
    drawRings(ctx, this.rings, pad, cellSize);
    drawFloaters(ctx, this.floaters, pad, cellSize, size);

    ctx.restore();

    if (this.banner) drawBanner(ctx, size, this.banner);

    if (this.flash > 0.01) {
      ctx.fillStyle = rgba(this.flashColor, Math.min(0.45, this.flash));
      ctx.fillRect(0, 0, size, size);
    }
    if (opts.paused) {
      ctx.fillStyle = "rgba(3, 6, 14, 0.55)";
      ctx.fillRect(0, 0, size, size);
    }
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/* Drawing helpers                                                     */
/* ------------------------------------------------------------------ */

/** Ornate frame around the board that sits on top of the world scene. */
function drawBoardFrame(ctx: CanvasRenderingContext2D, size: number, boardSize: number, pad: number, world: WorldDef): void {
  ctx.save();
  const outer = pad * 0.5;
  const r = size * 0.055;
  const frame = ctx.createLinearGradient(0, 0, size, size);
  frame.addColorStop(0, shadeHex(world.bg2, 0.2));
  frame.addColorStop(0.5, shadeHex(world.bg2, -0.04));
  frame.addColorStop(1, shadeHex(world.bg, 0.04));
  ctx.fillStyle = frame;
  roundRectPath(ctx, outer, outer, size - outer * 2, size - outer * 2, r);
  ctx.fill();
  ctx.strokeStyle = rgba(world.accent, 0.8);
  ctx.lineWidth = Math.max(1.5, size * 0.008);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = Math.max(1, size * 0.003);
  const inset = outer + size * 0.013;
  roundRectPath(ctx, inset, inset, size - inset * 2, size - inset * 2, r * 0.8);
  ctx.stroke();

  const well = pad - size * 0.008;
  const wellSize = boardSize + size * 0.016;
  const wellGrad = ctx.createLinearGradient(0, well, 0, well + wellSize);
  wellGrad.addColorStop(0, "rgba(9, 13, 28, 0.86)");
  wellGrad.addColorStop(1, "rgba(4, 7, 16, 0.92)");
  ctx.fillStyle = wellGrad;
  roundRectPath(ctx, well, well, wellSize, wellSize, size * 0.04);
  ctx.fill();
  ctx.strokeStyle = rgba(world.accent, 0.6);
  ctx.lineWidth = Math.max(1.5, size * 0.005);
  ctx.stroke();

  const stud = outer + size * 0.02;
  const studR = size * 0.02;
  for (const [cx, cy] of [
    [stud, stud],
    [size - stud, stud],
    [stud, size - stud],
    [size - stud, size - stud],
  ] as const) {
    const g = ctx.createRadialGradient(cx - studR * 0.3, cy - studR * 0.3, 1, cx, cy, studR);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.4, world.accent);
    g.addColorStop(1, shadeHex(world.accent, -0.45));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, studR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(8, 12, 24, 0.7)";
    ctx.lineWidth = Math.max(1, size * 0.004);
    ctx.stroke();
  }
  ctx.restore();
}

/** One glossy candy-style cell well. */
function drawTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  world: WorldDef,
  even: boolean,
  armedPulse: number | null
): void {
  const g = ctx.createLinearGradient(x, y, x, y + s);
  g.addColorStop(0, even ? rgba(world.bg2, 0.95) : shadeHex(world.bg2, -0.14));
  g.addColorStop(1, even ? shadeHex(world.bg, -0.2) : shadeHex(world.bg, -0.38));
  ctx.fillStyle = g;
  roundRectPath(ctx, x + s * 0.035, y + s * 0.035, s * 0.93, s * 0.93, s * 0.19);
  ctx.fill();
  ctx.strokeStyle = even ? "rgba(255,255,255,0.2)" : "rgba(255,255,255,0.11)";
  ctx.lineWidth = Math.max(1, s * 0.028);
  ctx.stroke();
  if (armedPulse !== null) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${armedPulse})`;
    ctx.lineWidth = Math.max(1, s * 0.03);
    ctx.stroke();
  }
}

/** Colored glass plate that holds one crystal, like a candy tile. */
function drawCrystalPlate(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  color: number,
  evolved: boolean,
  locked: boolean
): void {
  const def = crystalDef(color);
  const half = s * 0.42;
  ctx.save();
  if (locked) ctx.globalAlpha = 0.72;
  const g = ctx.createLinearGradient(cx - half, cy - half, cx + half, cy + half);
  g.addColorStop(0, rgba(def.hex, evolved ? 0.5 : 0.36));
  g.addColorStop(0.5, rgba(def.hex, 0.14));
  g.addColorStop(1, "rgba(6, 9, 20, 0.5)");
  ctx.fillStyle = g;
  roundRectPath(ctx, cx - half, cy - half, half * 2, half * 2, s * 0.2);
  ctx.fill();
  ctx.strokeStyle = rgba(def.glow, evolved ? 0.95 : 0.5);
  ctx.lineWidth = Math.max(1.2, s * (evolved ? 0.05 : 0.035));
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.3)";
  ctx.lineWidth = Math.max(1, s * 0.022);
  ctx.beginPath();
  ctx.moveTo(cx - half * 0.72, cy - half * 0.6);
  ctx.lineTo(cx + half * 0.28, cy - half * 0.78);
  ctx.stroke();
  ctx.restore();
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  size: number,
  world: WorldDef,
  time: number,
  calm: boolean
): void {
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, world.bg2);
  grad.addColorStop(0.55, world.bg);
  grad.addColorStop(1, world.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const glow = ctx.createRadialGradient(size * 0.5, size * 0.38, size * 0.04, size * 0.5, size * 0.5, size * 0.78);
  glow.addColorStop(0, rgba(world.accent, 0.22));
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  const art = worldArt(world.index);
  ctx.save();
  if (!calm) {
    for (let i = 0; i < art.stars; i += 1) {
      const x = seeded(i, world.index + 1) * size;
      const y = seeded(i, world.index + 7) * size * 0.82;
      const alpha = 0.2 + 0.55 * (0.5 + 0.5 * Math.sin(time * 1.4 + i * 1.7));
      const r = size * (0.0012 + seeded(i, 3) * 0.0022);
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const pattern = art.pattern;
  if (pattern === "trees") {
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    for (let i = 0; i < 7; i += 1) {
      const bx = (i / 6) * size;
      const h = size * (0.12 + seeded(i, 21) * 0.1);
      ctx.beginPath();
      ctx.moveTo(bx - size * 0.07, size);
      ctx.lineTo(bx, size - h);
      ctx.lineTo(bx + size * 0.07, size);
      ctx.closePath();
      ctx.fill();
    }
  } else if (pattern === "shards") {
    ctx.fillStyle = rgba(world.accent, 0.14);
    for (let i = 0; i < 8; i += 1) {
      const bx = seeded(i, 31) * size;
      const h = size * (0.12 + seeded(i, 5) * 0.2);
      ctx.beginPath();
      ctx.moveTo(bx, size);
      ctx.lineTo(bx + size * 0.03, size - h);
      ctx.lineTo(bx + size * 0.06, size);
      ctx.closePath();
      ctx.fill();
    }
  } else if (pattern === "lava") {
    ctx.strokeStyle = rgba("#ff7a45", 0.25);
    ctx.lineWidth = size * 0.018;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      for (let x = 0; x <= size; x += size * 0.04) {
        const y = size * (0.86 + i * 0.045) + Math.sin(x * 0.02 + time * 0.9 + i) * size * 0.012;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (pattern === "bubbles") {
    ctx.strokeStyle = rgba(world.accent, 0.2);
    ctx.lineWidth = size * 0.003;
    for (let i = 0; i < 10; i += 1) {
      const x = seeded(i, 41) * size;
      const drift = calm ? 0 : (time * (8 + seeded(i, 3) * 16)) % (size * 1.1);
      const y = size - ((seeded(i, 11) * size + drift) % (size * 1.05));
      ctx.beginPath();
      ctx.arc(x, y, size * (0.006 + seeded(i, 2) * 0.018), 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (pattern === "peaks") {
    ctx.fillStyle = "rgba(0,0,0,0.38)";
    ctx.beginPath();
    ctx.moveTo(0, size);
    for (let i = 0; i <= 6; i += 1) {
      ctx.lineTo((i / 6) * size, size * (0.78 - seeded(i, 17) * 0.2));
    }
    ctx.lineTo(size, size);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === "shadows") {
    ctx.strokeStyle = "rgba(0,0,0,0.45)";
    ctx.lineWidth = size * 0.03;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.arc(size * (0.1 + i * 0.3), size * (0.9 + (i % 2) * 0.08), size * 0.26, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
  } else if (pattern === "dunes") {
    ctx.fillStyle = rgba(world.accent, 0.14);
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(0, size);
      ctx.quadraticCurveTo(size * (0.25 + i * 0.1), size * (0.76 + i * 0.06), size, size * (0.9 - i * 0.02));
      ctx.lineTo(size, size);
      ctx.closePath();
      ctx.fill();
    }
  } else if (pattern === "clouds") {
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    for (let i = 0; i < 4; i += 1) {
      const x = seeded(i, 53) * size;
      const y = size * (0.08 + seeded(i, 9) * 0.3);
      ctx.beginPath();
      ctx.ellipse(x, y, size * 0.18, size * 0.045, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === "grid") {
    ctx.strokeStyle = rgba(world.accent, 0.16);
    ctx.lineWidth = size * 0.002;
    const horizon = size * 0.72;
    for (let i = 0; i < 9; i += 1) {
      ctx.beginPath();
      ctx.moveTo(size * 0.5, horizon);
      ctx.lineTo((i / 8) * size, size);
      ctx.stroke();
    }
    for (let i = 0; i < 5; i += 1) {
      const y = horizon + ((i + (calm ? 0 : time * 0.7) % 1) / 5) * (size - horizon);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = rgba(world.accent, 0.2);
    ctx.lineWidth = size * 0.012;
    for (let i = 0; i < 4; i += 1) {
      const a = (calm ? 0 : time * 0.5) + i * 1.57;
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.5, size * (0.2 + i * 0.09), a, a + 1.4);
      ctx.stroke();
    }
  }
  ctx.restore();

  const vig = ctx.createRadialGradient(size / 2, size / 2, size * 0.32, size / 2, size / 2, size * 0.74);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, size, size);
}

function crystalPath(ctx: CanvasRenderingContext2D, color: number, cx: number, cy: number, r: number): void {
  const def = crystalDef(color);
  ctx.beginPath();
  if (def.shape === "circle") {
    ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
  } else if (def.shape === "rhombus") {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.78, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.78, cy);
    ctx.closePath();
  } else if (def.shape === "hex") {
    for (let i = 0; i < 6; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI) / 3;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (def.shape === "triangle") {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.92, cy + r * 0.72);
    ctx.lineTo(cx - r * 0.92, cy + r * 0.72);
    ctx.closePath();
  } else if (def.shape === "square") {
    ctx.moveTo(cx - r * 0.68, cy - r * 0.82);
    ctx.lineTo(cx + r * 0.82, cy - r * 0.68);
    ctx.lineTo(cx + r * 0.68, cy + r * 0.82);
    ctx.lineTo(cx - r * 0.82, cy + r * 0.68);
    ctx.closePath();
  } else {
    const points = 5;
    for (let i = 0; i < points * 2; i += 1) {
      const rad = i % 2 === 0 ? r : r * 0.46;
      const a = -Math.PI / 2 + (i * Math.PI) / points;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
}

function drawSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = r * 2;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.16, y - r * 0.16, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.16, y + r * 0.16, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.16, y + r * 0.16, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.16, y - r * 0.16, x, y - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHpPips(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, hp: number, color: string): void {
  const count = Math.min(5, Math.max(1, hp));
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = "rgba(0,0,0,0.5)";
  ctx.lineWidth = Math.max(1, s * 0.012);
  for (let i = 0; i < count; i += 1) {
    const x = cx + (i - (count - 1) / 2) * s * 0.09;
    ctx.beginPath();
    ctx.arc(x, cy, s * 0.032, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawCrystal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  color: number,
  evolved: boolean,
  colorBlind: boolean,
  locked: boolean,
  time: number
): void {
  const def = crystalDef(color);
  const r = s * (evolved ? 0.4 : 0.37);
  ctx.save();
  if (locked) ctx.globalAlpha = 0.78;
  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.86, r * 0.72, r * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = def.hex;
  ctx.shadowBlur = s * (evolved ? 0.42 : 0.22);
  const grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.08, cx, cy, r * 1.2);
  grad.addColorStop(0, def.glow);
  grad.addColorStop(0.45, def.hex);
  grad.addColorStop(1, shadeHex(def.hex, -0.34));
  ctx.fillStyle = grad;
  crystalPath(ctx, color, cx, cy, r);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = Math.max(1, s * 0.018);
  ctx.stroke();
  crystalPath(ctx, color, cx, cy, r * 0.58);
  ctx.strokeStyle = "rgba(255,255,255,0.26)";
  ctx.lineWidth = Math.max(1, s * 0.012);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.3, cy - r * 0.42, r * 0.26, r * 0.12, -0.6, 0, Math.PI * 2);
  ctx.fill();

  if (evolved) {
    ctx.strokeStyle = rgba(def.glow, 0.85);
    ctx.lineWidth = Math.max(1, s * 0.018);
    crystalPath(ctx, color, cx, cy, r * 1.18);
    ctx.stroke();
    for (let i = 0; i < 3; i += 1) {
      const a = time * 1.5 + i * ((Math.PI * 2) / 3);
      drawSparkle(ctx, cx + Math.cos(a) * r * 1.34, cy + Math.sin(a) * r * 1.34, r * 0.2, def.glow);
    }
  }
  if (colorBlind) {
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    ctx.lineWidth = 1;
    for (let i = 0; i < color + 1; i += 1) {
      const x = cx + (i - color / 2) * s * 0.075;
      ctx.beginPath();
      ctx.arc(x, cy + r * 0.62, s * 0.021, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSpecial(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  kind: SpecialKind,
  dir: "row" | "col" | null,
  time: number
): void {
  const r = s * 0.34;
  ctx.save();
  if (kind === "lightning") {
    ctx.strokeStyle = rgba(SPECIAL_COLOR.lightning, 0.9);
    ctx.lineWidth = s * 0.032;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.06, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#fef08a";
    ctx.shadowColor = "#7dd3fc";
    ctx.shadowBlur = s * 0.24;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.14, cy - r * 0.8);
    ctx.lineTo(cx - r * 0.36, cy + r * 0.05);
    ctx.lineTo(cx - r * 0.02, cy + r * 0.05);
    ctx.lineTo(cx - r * 0.16, cy + r * 0.82);
    ctx.lineTo(cx + r * 0.38, cy - r * 0.1);
    ctx.lineTo(cx + r * 0.04, cy - r * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(224, 242, 254, 0.85)";
    ctx.lineWidth = s * 0.022;
    if (dir === "col") {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 1.25);
      ctx.lineTo(cx, cy - r * 1.02);
      ctx.moveTo(cx, cy + r * 1.25);
      ctx.lineTo(cx, cy + r * 1.02);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(cx - r * 1.25, cy);
      ctx.lineTo(cx - r * 1.02, cy);
      ctx.moveTo(cx + r * 1.25, cy);
      ctx.lineTo(cx + r * 1.02, cy);
      ctx.stroke();
    }
  } else if (kind === "bomb") {
    ctx.shadowColor = "#fb923c";
    ctx.shadowBlur = s * 0.24;
    const bg = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.25, 2, cx, cy, r * 0.64);
    bg.addColorStop(0, "#fed7aa");
    bg.addColorStop(0.5, "#fb923c");
    bg.addColorStop(1, "#7c2d12");
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.08, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#fdba74";
    ctx.lineWidth = s * 0.03;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.28, cy - r * 0.38);
    ctx.quadraticCurveTo(cx + r * 0.55, cy - r * 0.7, cx + r * 0.68, cy - r * 0.5);
    ctx.stroke();
    const spark = 0.6 + 0.4 * Math.sin(time * 12);
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(cx + r * 0.68, cy - r * 0.52, r * (0.12 + 0.05 * spark), 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "nova") {
    const colors = ["#ff4d6d", "#ffc533", "#2dd48f", "#4d8dff", "#b06cff"];
    colors.forEach((c, i) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = s * 0.036;
      ctx.beginPath();
      const start = time * 0.9 + i * ((Math.PI * 2) / colors.length);
      ctx.arc(cx, cy, r * 1.06, start, start + ((Math.PI * 2) / colors.length) * 0.82);
      ctx.stroke();
    });
    drawSparkle(ctx, cx, cy, r * 0.62, "#ffffff");
  } else {
    ctx.strokeStyle = SPECIAL_COLOR.chaos;
    ctx.shadowColor = SPECIAL_COLOR.chaos;
    ctx.shadowBlur = s * 0.24;
    ctx.lineWidth = s * 0.04;
    for (let i = 0; i < 3; i += 1) {
      const start = time * 2 + i * ((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.arc(cx, cy, r * (0.55 + i * 0.18), start, start + 1.9);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#f5d0fe";
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawOverlay(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  kind: OverlayKind,
  hp: number,
  time: number
): void {
  ctx.save();
  const half = s * 0.43;
  if (kind === "ice") {
    ctx.fillStyle = "rgba(165, 243, 252, 0.26)";
    roundRectPath(ctx, cx - half, cy - half, half * 2, half * 2, s * 0.12);
    ctx.fill();
    ctx.strokeStyle = "rgba(224, 242, 254, 0.9)";
    ctx.lineWidth = s * 0.032;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = s * 0.02;
    ctx.beginPath();
    ctx.moveTo(cx - half * 0.55, cy - half * 0.15);
    ctx.lineTo(cx - half * 0.1, cy - half * 0.6);
    ctx.moveTo(cx - half * 0.2, cy + half * 0.55);
    ctx.lineTo(cx + half * 0.5, cy - half * 0.15);
    ctx.stroke();
  } else if (kind === "chain") {
    ctx.strokeStyle = "rgba(15, 23, 42, 0.9)";
    ctx.lineWidth = s * 0.11;
    ctx.beginPath();
    ctx.moveTo(cx - half, cy - half);
    ctx.lineTo(cx + half, cy + half);
    ctx.moveTo(cx + half, cy - half);
    ctx.lineTo(cx - half, cy + half);
    ctx.stroke();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = s * 0.052;
    ctx.beginPath();
    ctx.moveTo(cx - half, cy - half);
    ctx.lineTo(cx + half, cy + half);
    ctx.moveTo(cx + half, cy - half);
    ctx.lineTo(cx - half, cy + half);
    ctx.stroke();
    ctx.lineWidth = s * 0.034;
    for (const [dx, dy] of [[-0.45, -0.45], [0.45, 0.45], [0.45, -0.45], [-0.45, 0.45]] as const) {
      ctx.strokeStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.arc(cx + half * dx, cy + half * dy, s * 0.075, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (kind === "cage") {
    ctx.fillStyle = "rgba(15, 23, 42, 0.32)";
    roundRectPath(ctx, cx - half, cy - half, half * 2, half * 2, s * 0.12);
    ctx.fill();
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = s * 0.045;
    for (let i = -1; i <= 1; i += 1) {
      const o = i * half * 0.55;
      ctx.beginPath();
      ctx.moveTo(cx + o, cy - half);
      ctx.lineTo(cx + o, cy + half);
      ctx.moveTo(cx - half, cy + o);
      ctx.lineTo(cx + half, cy + o);
      ctx.stroke();
    }
    roundRectPath(ctx, cx - half, cy - half, half * 2, half * 2, s * 0.12);
    ctx.stroke();
  } else {
    ctx.fillStyle = "rgba(74, 222, 128, 0.3)";
    roundRectPath(ctx, cx - half, cy - half, half * 2, half * 2, s * 0.25);
    ctx.fill();
    ctx.strokeStyle = "rgba(134, 239, 172, 0.85)";
    ctx.lineWidth = s * 0.032;
    ctx.stroke();
    ctx.fillStyle = "rgba(220, 252, 231, 0.75)";
    const wobble = Math.sin(time * 3) * s * 0.012;
    ctx.beginPath();
    ctx.arc(cx - half * 0.45, cy - half * 0.35 + wobble, s * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + half * 0.35, cy + half * 0.25 - wobble, s * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
  if (hp > 1) drawHpPips(ctx, cx, cy + half - s * 0.08, s, hp, kind === "ice" ? "#e0f2fe" : "#fde68a");
  ctx.restore();
}

function drawBlocker(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  kind: BlockerKind,
  hp: number,
  time: number
): void {
  ctx.save();
  const half = s * 0.4;
  if (kind === "stone") {
    const grad = ctx.createLinearGradient(cx - half, cy - half, cx + half, cy + half);
    grad.addColorStop(0, "#94a3b8");
    grad.addColorStop(0.5, "#64748b");
    grad.addColorStop(1, "#334155");
    ctx.fillStyle = grad;
    roundRectPath(ctx, cx - half, cy - half, half * 2, half * 2, s * 0.16);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.3)";
    ctx.lineWidth = s * 0.026;
    ctx.stroke();
    ctx.strokeStyle = "rgba(15,23,42,0.55)";
    ctx.lineWidth = s * 0.026;
    ctx.beginPath();
    ctx.moveTo(cx - half * 0.5, cy - half * 0.2);
    ctx.lineTo(cx - half * 0.05, cy + half * 0.1);
    ctx.lineTo(cx + half * 0.15, cy - half * 0.4);
    ctx.moveTo(cx - half * 0.05, cy + half * 0.1);
    ctx.lineTo(cx + half * 0.1, cy + half * 0.55);
    ctx.stroke();
  } else if (kind === "metal") {
    const grad = ctx.createLinearGradient(cx - half, cy - half, cx + half, cy + half);
    grad.addColorStop(0, "#e2e8f0");
    grad.addColorStop(0.45, "#94a3b8");
    grad.addColorStop(1, "#475569");
    ctx.fillStyle = grad;
    roundRectPath(ctx, cx - half, cy - half, half * 2, half * 2, s * 0.1);
    ctx.fill();
    ctx.strokeStyle = "rgba(15,23,42,0.6)";
    ctx.lineWidth = s * 0.03;
    ctx.stroke();
    ctx.fillStyle = "#1e293b";
    for (const [dx, dy] of [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62]] as const) {
      ctx.beginPath();
      ctx.arc(cx + half * dx, cy + half * dy, s * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = s * 0.03;
    ctx.beginPath();
    ctx.moveTo(cx - half * 0.5, cy - half * 0.15);
    ctx.lineTo(cx + half * 0.1, cy - half * 0.65);
    ctx.stroke();
  } else if (kind === "darkMatter") {
    const grad = ctx.createRadialGradient(cx, cy, s * 0.04, cx, cy, half * 1.05);
    grad.addColorStop(0, "#1e1033");
    grad.addColorStop(0.6, "#3b1361");
    grad.addColorStop(1, "rgba(88,28,135,0.4)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, half, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#c084fc";
    ctx.shadowColor = "#a855f7";
    ctx.shadowBlur = s * 0.2;
    ctx.lineWidth = s * 0.035;
    for (let i = 0; i < 2; i += 1) {
      const a = time * 1.5 + i * Math.PI;
      ctx.beginPath();
      ctx.arc(cx, cy, half * 0.68, a, a + 2.1);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#f0abfc";
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.06, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "frozenCore") {
    const grad = ctx.createRadialGradient(cx - half * 0.3, cy - half * 0.3, s * 0.03, cx, cy, half);
    grad.addColorStop(0, "#ecfeff");
    grad.addColorStop(0.5, "#67e8f9");
    grad.addColorStop(1, "#0e7490");
    ctx.fillStyle = grad;
    crystalPath(ctx, 2, cx, cy, half * 0.95);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = s * 0.03;
    ctx.stroke();
  } else {
    ctx.fillStyle = "#0b0614";
    roundRectPath(ctx, cx - half, cy - half, half * 2, half * 2, s * 0.14);
    ctx.fill();
    ctx.strokeStyle = "#f472b6";
    ctx.shadowColor = "#f472b6";
    ctx.shadowBlur = s * 0.2;
    ctx.lineWidth = s * 0.035;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(244,114,182,0.75)";
    ctx.lineWidth = s * 0.028;
    for (let i = 0; i < 3; i += 1) {
      const a = time * 2.2 + i * 2.1;
      ctx.beginPath();
      ctx.arc(cx, cy, half * (0.3 + i * 0.16), a, a + 2.2);
      ctx.stroke();
    }
  }
  if (hp > 1) drawHpPips(ctx, cx, cy + half - s * 0.08, s, hp, "#e2e8f0");
  ctx.restore();
}

function drawPortal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  accent: string,
  time: number,
  idx: number
): void {
  ctx.save();
  const half = s * 0.42;
  ctx.strokeStyle = rgba(accent, 0.72);
  ctx.lineWidth = s * 0.035;
  ctx.setLineDash([s * 0.12, s * 0.1]);
  ctx.lineDashOffset = (idx % 2 ? -1 : 1) * time * s * 0.35;
  roundRectPath(ctx, cx - half, cy - half, half * 2, half * 2, s * 0.2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = rgba(accent, 0.85);
  ctx.lineWidth = s * 0.03;
  ctx.beginPath();
  ctx.arc(cx, cy, half * 0.34, time * 1.5, time * 1.5 + 2.4);
  ctx.stroke();
  ctx.restore();
}

function drawTreasureBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, time: number): void {
  ctx.save();
  const w = s * 0.25;
  const h = s * 0.19;
  const x = cx + s * 0.15;
  const y = cy + s * 0.17 + Math.sin(time * 3) * s * 0.015;
  ctx.shadowColor = "#fbbf24";
  ctx.shadowBlur = s * 0.2;
  ctx.fillStyle = "#b45309";
  roundRectPath(ctx, x, y, w, h, s * 0.03);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#fbbf24";
  roundRectPath(ctx, x, y, w, h * 0.42, s * 0.03);
  ctx.fill();
  ctx.fillStyle = "#fef3c7";
  ctx.fillRect(x + w * 0.42, y + h * 0.2, w * 0.16, h * 0.52);
  ctx.restore();
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  pad: number,
  cellSize: number
): void {
  for (const p of particles) {
    const alpha = clamp01(p.life / p.maxLife);
    const x = pad + p.x * cellSize;
    const y = pad + p.y * cellSize;
    const r = Math.max(1.5, p.size * cellSize * (0.6 + alpha * 0.5));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.shape === "dot") {
      ctx.beginPath();
      ctx.arc(x, y, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === "spark") {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1, r * 0.5);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - p.vx * cellSize * 0.025, y - p.vy * cellSize * 0.025);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r * 0.7, y);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r * 0.7, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawRings(
  ctx: CanvasRenderingContext2D,
  rings: Ring[],
  pad: number,
  cellSize: number
): void {
  for (const ring of rings) {
    const k = clamp01(ring.life / ring.maxLife);
    const radius = (ring.from + (ring.to - ring.from) * (1 - k)) * cellSize;
    const x = pad + ring.x * cellSize;
    const y = pad + ring.y * cellSize;
    ctx.save();
    ctx.globalAlpha = k * 0.85;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = Math.max(1.5, ring.lineWidth * cellSize * (0.4 + k * 0.6));
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawFloaters(
  ctx: CanvasRenderingContext2D,
  floaters: Floater[],
  pad: number,
  cellSize: number,
  size: number
): void {
  for (const f of floaters) {
    const k = f.life / f.maxLife;
    const alpha = Math.min(1, k / 0.35);
    const x = pad + f.x * cellSize;
    const y = pad + f.y * cellSize;
    const fontPx = Math.max(10, Math.min(size * 0.1, f.size * cellSize * 1.05));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `800 ${fontPx}px Inter, ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(0,0,0,0.75)";
    ctx.lineWidth = Math.max(2, fontPx * 0.2);
    ctx.strokeText(f.text, x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, x, y);
    ctx.restore();
  }
}

function drawBanner(ctx: CanvasRenderingContext2D, size: number, banner: Banner): void {
  const k = banner.life / banner.maxLife;
  const appear = Math.min(1, (1 - k) / 0.12);
  const alpha = Math.min(1, k / 0.25) * appear;
  let fontPx = size * 0.058;
  ctx.save();
  ctx.font = `800 ${fontPx}px Inter, ui-sans-serif, system-ui, sans-serif`;
  const textWidth = ctx.measureText(banner.text).width;
  if (textWidth > size * 0.86) fontPx *= (size * 0.86) / textWidth;
  ctx.font = `800 ${fontPx}px Inter, ui-sans-serif, system-ui, sans-serif`;
  const w = Math.min(size * 0.94, textWidth + fontPx * 1.4);
  const h = fontPx * 1.9;
  const x = (size - w) / 2;
  const y = size * 0.48 - h / 2;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "rgba(4, 8, 18, 0.78)";
  roundRectPath(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = rgba(banner.color, 0.6);
  ctx.lineWidth = Math.max(1.5, size * 0.003);
  ctx.stroke();
  ctx.fillStyle = banner.color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(banner.text, size / 2, size * 0.48 + fontPx * 0.04);
  ctx.restore();
}

