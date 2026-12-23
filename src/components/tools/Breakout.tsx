"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { COLS, LEVEL_COUNT, generateLevelCells, type BrickKind } from "@/lib/breakout/levels";
import {
  accuracyPercent,
  boardLink,
  dailySeed,
  emptyStats,
  formatDuration,
  shareResultText,
  type GameMode,
  type RunStats,
} from "@/lib/breakout/meta";
import { utcDayKey } from "@/lib/daily-date";
import { markDailyResult } from "@/lib/daily-status";
import ResetCountdown from "@/components/daily/ResetCountdown";
import { useGamepad } from "@/lib/use-gamepad";

const W = 880;
const H = 620;
const TAU = Math.PI * 2;
const SIDE = 16;
const TOP = 12;
const BOTTOM_RAIL = 12;
const BRICK_LEFT = 42;
const BRICK_GAP = 6;
const BRICK_W = (W - BRICK_LEFT * 2 - BRICK_GAP * (COLS - 1)) / COLS;
const BRICK_H = 26;
const BRICK_TOP = 82;
const PADDLE_Y = H - 54;
const PADDLE_H = 16;
const BEST_CLASSIC_KEY = "tt-breakout-best-v1";
const BEST_ENDLESS_KEY = "tt-breakout-endless-best-v1";
const BEST_DAILY_KEY = "tt-breakout-daily-best-v1";
const SAVE_KEY = "tt-breakout-save-v1";
const SOUND_KEY = "tt-breakout-sound-v1";
const MOTION_KEY = "tt-breakout-motion-v1";
const SCENE_KEY = "tt-breakout-scene-v1";

type BallSkin = "comet" | "nova" | "prism" | "quasar";
type PaddleSkin = "aurora" | "titan" | "vector" | "prism";
type DropKind = "multi" | "wide" | "slow" | "fire" | "life" | "catch";
type Status = "ready" | "playing" | "paused" | "level-clear" | "game-over" | "victory";
type SceneId = "neon" | "space" | "aqua" | "ember" | "aurora" | "grid";
type AmbientKind = "streaks" | "stars" | "bubbles" | "embers" | "snow" | "sparks";

type SceneDef = {
  name: string;
  blurb: string;
  image: string;
  /** Border and glow colors. */
  accent: string;
  accent2: string;
  glow: string;
  ambient: AmbientKind;
};

const SCENES: Record<SceneId, SceneDef> = {
  neon: {
    name: "Neon Skyline",
    blurb: "magenta and cyan city",
    image: "/breakout/backgrounds/neon.jpg",
    accent: "#f472b6",
    accent2: "#22d3ee",
    glow: "#c026d3",
    ambient: "streaks",
  },
  space: {
    name: "Deep Space",
    blurb: "violet nebula and ringed planet",
    image: "/breakout/backgrounds/space.jpg",
    accent: "#818cf8",
    accent2: "#f472b6",
    glow: "#6366f1",
    ambient: "stars",
  },
  aqua: {
    name: "Aqua Ruins",
    blurb: "sunken temple and coral",
    image: "/breakout/backgrounds/aqua.jpg",
    accent: "#2dd4bf",
    accent2: "#38bdf8",
    glow: "#0d9488",
    ambient: "bubbles",
  },
  ember: {
    name: "Ember Forge",
    blurb: "lava cavern and floating sparks",
    image: "/breakout/backgrounds/ember.jpg",
    accent: "#fb923c",
    accent2: "#f43f5e",
    glow: "#ea580c",
    ambient: "embers",
  },
  aurora: {
    name: "Aurora Peaks",
    blurb: "ice mountains under green lights",
    image: "/breakout/backgrounds/aurora.jpg",
    accent: "#34d399",
    accent2: "#a78bfa",
    glow: "#0ea5e9",
    ambient: "snow",
  },
  grid: {
    name: "Cyber Grid",
    blurb: "laser arena in cyan and pink",
    image: "/breakout/backgrounds/grid.jpg",
    accent: "#22d3ee",
    accent2: "#e879f9",
    glow: "#0891b2",
    ambient: "sparks",
  },
};

/** True for a known scene name; guards stored settings and saved runs. */
function isSceneId(value: unknown): value is SceneId {
  return typeof value === "string" && Object.hasOwn(SCENES, value);
}

const BALL_STYLES: Record<
  BallSkin,
  { name: string; blurb: string; core: string; glow: string; trail: string }
> = {
  comet: {
    name: "Comet",
    blurb: "gold spark tail",
    core: "#fff4c2",
    glow: "#fb923c",
    trail: "#f97316",
  },
  nova: {
    name: "Nova",
    blurb: "blue star pulse",
    core: "#e0f2fe",
    glow: "#38bdf8",
    trail: "#0ea5e9",
  },
  prism: {
    name: "Prism",
    blurb: "always shifting rainbow",
    core: "#ffffff",
    glow: "#a855f7",
    trail: "#ec4899",
  },
  quasar: {
    name: "Quasar",
    blurb: "violet orbit ring",
    core: "#fae8ff",
    glow: "#d946ef",
    trail: "#8b5cf6",
  },
};

const PADDLE_STYLES: Record<
  PaddleSkin,
  { name: string; blurb: string; width: number; speed: number; bounce: number }
> = {
  aurora: {
    name: "Aurora",
    blurb: "balanced glide",
    width: 122,
    speed: 1,
    bounce: 1,
  },
  titan: {
    name: "Titan",
    blurb: "wide and steady",
    width: 164,
    speed: 0.82,
    bounce: 0.85,
  },
  vector: {
    name: "Vector",
    blurb: "narrow and fast",
    width: 90,
    speed: 1.32,
    bounce: 1.18,
  },
  prism: {
    name: "Prism",
    blurb: "sharp rainbow angles",
    width: 116,
    speed: 1,
    bounce: 1.3,
  },
};

const BRICK_HP: Record<BrickKind, number> = {
  glass: 1,
  crystal: 2,
  ember: 1,
  mystery: 1,
  obsidian: 3,
  float: 2,
  splitter: 2,
  frost: 1,
  spring: 1,
  solar: 1,
  steel: 1,
  mover: 2,
  boss: 10,
};

const BRICK_SCORE: Record<BrickKind, number> = {
  glass: 10,
  crystal: 25,
  ember: 15,
  mystery: 20,
  obsidian: 40,
  float: 30,
  splitter: 25,
  frost: 25,
  spring: 30,
  solar: 50,
  steel: 0,
  mover: 35,
  boss: 150,
};

const BRICK_COLOR: Record<BrickKind, string> = {
  glass: "#38bdf8",
  crystal: "#a5b4fc",
  ember: "#fb923c",
  mystery: "#e879f9",
  obsidian: "#818cf8",
  float: "#2dd4bf",
  splitter: "#a3e635",
  frost: "#7dd3fc",
  spring: "#fde047",
  solar: "#fbbf24",
  steel: "#94a3b8",
  mover: "#fb7185",
  boss: "#ef4444",
};

const GLASS_PALETTES: [string, string][] = [
  ["#22d3ee", "#6366f1"],
  ["#34d399", "#0ea5e9"],
  ["#818cf8", "#c084fc"],
  ["#38bdf8", "#3b82f6"],
];

const BRICK_GRADIENTS: Record<Exclude<BrickKind, "glass">, [string, string]> = {
  crystal: ["#e0f2fe", "#818cf8"],
  ember: ["#fb7185", "#f97316"],
  mystery: ["#a855f7", "#ec4899"],
  obsidian: ["#3b3f63", "#17153b"],
  float: ["#5eead4", "#3b82f6"],
  splitter: ["#bef264", "#22d3ee"],
  frost: ["#f0f9ff", "#38bdf8"],
  spring: ["#fef08a", "#f97316"],
  solar: ["#fde047", "#f59e0b"],
  steel: ["#cbd5e1", "#475569"],
  mover: ["#fda4af", "#be123c"],
  boss: ["#fb7185", "#7f1d1d"],
};

const BRICK_GUIDE: { name: string; text: string }[] = [
  { name: "Glass", text: "10 · one hit" },
  { name: "Crystal", text: "25 · two hits" },
  { name: "Obsidian", text: "40 · three hits" },
  { name: "Ember", text: "15 · bursts nearby bricks" },
  { name: "Mystery", text: "20 · always drops a power-up" },
  { name: "Float", text: "30 · two hits, floats around" },
  { name: "Splitter", text: "25 · two hits, splits in two" },
  { name: "Frost", text: "25 · slows the ball for 3s" },
  { name: "Spring", text: "30 · speeds the ball up" },
  { name: "Gold", text: "50 · bonus points" },
  { name: "Steel", text: "never breaks · bounces the ball" },
  { name: "Mover", text: "35 · two hits, slides sideways" },
  { name: "Boss", text: "150 · ten hits" },
];

const POWER_GUIDE: { key: string; text: string }[] = [
  { key: "M", text: "Multiball: two new balls" },
  { key: "W", text: "Wide paddle for 14 seconds" },
  { key: "S", text: "Slow ball for 10 seconds" },
  { key: "F", text: "Fireball burns through bricks for 9 seconds" },
  { key: "+", text: "Extra life" },
  { key: "C", text: "Catch: the paddle holds the ball for 12 seconds" },
];

const TIMER_KEYS = ["wide", "slow", "fire", "catch"] as const;

const TIMER_STYLES: Record<(typeof TIMER_KEYS)[number], { label: string; color: string }> = {
  wide: { label: "WIDE", color: "#34d399" },
  fire: { label: "FIRE", color: "#fb923c" },
  slow: { label: "SLOW", color: "#a78bfa" },
  catch: { label: "CATCH", color: "#facc15" },
};

const DROP_POOL: DropKind[] = [
  "multi",
  "multi",
  "wide",
  "wide",
  "slow",
  "fire",
  "fire",
  "catch",
  "life",
];

const DROP_STYLES: Record<DropKind, { letter: string; color: string }> = {
  multi: { letter: "M", color: "#38bdf8" },
  wide: { letter: "W", color: "#34d399" },
  slow: { letter: "S", color: "#a78bfa" },
  fire: { letter: "F", color: "#fb923c" },
  life: { letter: "+", color: "#f472b6" },
  catch: { letter: "C", color: "#facc15" },
};

type Brick = {
  x: number;
  y: number;
  w: number;
  h: number;
  baseX: number;
  baseY: number;
  kind: BrickKind;
  hp: number;
  maxHp: number;
  alive: boolean;
  flash: number;
  seed: number;
  col: number;
};

type Ball = {
  x: number;
  y: number;
  r: number;
  dx: number;
  dy: number;
  speed: number;
  stuck: boolean;
  stickOffset: number;
  trail: { x: number; y: number }[];
  pierce: Set<number>;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
};

type Drop = {
  x: number;
  y: number;
  vy: number;
  kind: DropKind;
};

type Keys = { left: boolean; right: boolean; padLeft: boolean; padRight: boolean };

type Game = {
  status: Status;
  mode: GameMode;
  seed: number;
  dailyDate: string | null;
  score: number;
  best: number;
  lives: number;
  level: number;
  bricks: Brick[];
  balls: Ball[];
  particles: Particle[];
  drops: Drop[];
  paddle: { x: number; y: number };
  ballSkin: BallSkin;
  paddleSkin: PaddleSkin;
  scene: SceneId;
  timers: { wide: number; slow: number; fire: number; catch: number };
  time: number;
  shake: number;
  message: string;
  keys: Keys;
  stats: RunStats;
  soundOn: boolean;
  reducedMotion: boolean;
  notify: () => void;
};

type Ui = {
  status: Status;
  mode: GameMode;
  dailyDate: string | null;
  score: number;
  lives: number;
  level: number;
  best: number;
  message: string;
  stats: RunStats;
};

type SavedBall = Omit<Ball, "pierce"> & { pierce: number[] };

type SavedRun = {
  v: 1;
  mode: GameMode;
  seed: number;
  dailyDate: string | null;
  level: number;
  score: number;
  lives: number;
  status: Status;
  bricks: Brick[];
  balls: SavedBall[];
  drops: Drop[];
  timers: Game["timers"];
  paddleX: number;
  stats: RunStats;
  ballSkin: BallSkin;
  paddleSkin: PaddleSkin;
  scene?: SceneId;
  message: string;
};

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

function readStoredNumber(key: string): number {
  try {
    const value = Number(localStorage.getItem(key) ?? 0);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

function readBest(mode: GameMode, dailyDate: string | null): number {
  if (mode === "classic") return readStoredNumber(BEST_CLASSIC_KEY);
  if (mode === "endless") return readStoredNumber(BEST_ENDLESS_KEY);
  try {
    const raw = localStorage.getItem(BEST_DAILY_KEY);
    if (!raw || !dailyDate) return 0;
    const data = JSON.parse(raw) as { date?: unknown; best?: unknown };
    if (data.date !== dailyDate) return 0;
    const value = Number(data.best);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

function writeBest(mode: GameMode, dailyDate: string | null, value: number): void {
  try {
    if (mode === "classic") localStorage.setItem(BEST_CLASSIC_KEY, String(value));
    else if (mode === "endless") localStorage.setItem(BEST_ENDLESS_KEY, String(value));
    else if (dailyDate) {
      localStorage.setItem(BEST_DAILY_KEY, JSON.stringify({ date: dailyDate, best: value }));
    }
  } catch {
    // A full or blocked storage must not stop the game.
  }
}

function snapshot(g: Game): Ui {
  return {
    status: g.status,
    mode: g.mode,
    dailyDate: g.dailyDate,
    score: g.score,
    lives: g.lives,
    level: g.level,
    best: g.best,
    message: g.message,
    stats: g.stats,
  };
}

function hasProgress(g: Game): boolean {
  return (
    g.score > 0 ||
    g.level > 1 ||
    g.lives < 3 ||
    g.stats.bricksBroken > 0 ||
    g.status === "playing" ||
    g.status === "paused" ||
    g.status === "level-clear" ||
    g.status === "victory"
  );
}

function clearSavedRun(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore blocked storage.
  }
}

function saveRun(g: Game): void {
  try {
    if (g.status === "game-over") {
      localStorage.removeItem(SAVE_KEY);
      return;
    }
    if (!hasProgress(g)) return;
    const data: SavedRun = {
      v: 1,
      mode: g.mode,
      seed: g.seed,
      dailyDate: g.dailyDate,
      level: g.level,
      score: g.score,
      lives: g.lives,
      status: g.status,
      bricks: g.bricks,
      balls: g.balls.map((ball) => ({ ...ball, pierce: [...ball.pierce] })),
      drops: g.drops,
      timers: g.timers,
      paddleX: g.paddle.x,
      stats: g.stats,
      ballSkin: g.ballSkin,
      paddleSkin: g.paddleSkin,
      scene: g.scene,
      message: g.message,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore blocked storage.
  }
}

function readSavedRun(): SavedRun | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<SavedRun>;
    const valid =
      data.v === 1 &&
      (data.mode === "classic" || data.mode === "endless" || data.mode === "daily") &&
      (data.mode !== "daily" || data.dailyDate === utcDayKey()) &&
      (data.status === "ready" ||
        data.status === "playing" ||
        data.status === "paused" ||
        data.status === "level-clear" ||
        data.status === "victory") &&
      Number.isFinite(data.seed) &&
      Number.isFinite(data.level) &&
      Number.isFinite(data.score) &&
      Number.isFinite(data.lives) &&
      Number.isFinite(data.paddleX) &&
      Array.isArray(data.bricks) &&
      Array.isArray(data.balls) &&
      Array.isArray(data.drops) &&
      !!data.timers &&
      !!data.stats;
    if (!valid) {
      if (data.mode === "daily" && data.dailyDate !== utcDayKey()) localStorage.removeItem(SAVE_KEY);
      return null;
    }
    return data as SavedRun;
  } catch {
    return null;
  }
}

function restoreRun(g: Game, saved: SavedRun): void {
  g.mode = saved.mode;
  g.seed = saved.seed >>> 0;
  g.dailyDate = saved.mode === "daily" ? saved.dailyDate : null;
  g.level = saved.level;
  g.score = saved.score;
  g.lives = saved.lives;
  g.best = readBest(g.mode, g.dailyDate);
  if (g.score > g.best) {
    g.best = g.score;
    writeBest(g.mode, g.dailyDate, g.best);
  }
  g.bricks = saved.bricks;
  g.balls = saved.balls.map((ball) => ({ ...ball, pierce: new Set(ball.pierce ?? []) }));
  g.drops = saved.drops;
  g.timers = { ...emptyTimers(), ...saved.timers };
  g.paddle.x = clamp(saved.paddleX, SIDE, W - SIDE);
  g.stats = { ...emptyStats(), ...saved.stats, rally: 0 };
  if (saved.ballSkin && saved.ballSkin in BALL_STYLES) g.ballSkin = saved.ballSkin;
  if (saved.paddleSkin && saved.paddleSkin in PADDLE_STYLES) g.paddleSkin = saved.paddleSkin;
  if (isSceneId(saved.scene)) g.scene = saved.scene;
  g.particles = [];
  g.shake = 0;
  g.message = saved.message || "Run restored.";
  g.status = saved.status === "playing" ? "paused" : saved.status;
  if (saved.status === "playing") {
    g.message = "Your run was saved. Press Resume or Space to continue.";
  }
  g.notify();
}

/* ---------- Sound ---------- */

type SfxName =
  | "launch"
  | "paddle"
  | "hit"
  | "break"
  | "clank"
  | "power"
  | "lost"
  | "level"
  | "victory"
  | "over";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!audioCtx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      audioCtx = new Ctor();
    }
    if (audioCtx.state === "suspended") void audioCtx.resume().catch(() => {});
    return audioCtx;
  } catch {
    return null;
  }
}

function tone(
  ctx: AudioContext,
  from: number,
  to: number,
  start: number,
  duration: number,
  type: OscillatorType,
  volume: number
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t0 = ctx.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + duration);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

function playSfx(g: Game, name: SfxName): void {
  if (!g.soundOn) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  switch (name) {
    case "launch":
      tone(ctx, 440, 720, 0, 0.09, "sine", 0.06);
      break;
    case "paddle":
      tone(ctx, 190, 250, 0, 0.05, "triangle", 0.07);
      break;
    case "hit":
      tone(ctx, 420, 380, 0, 0.04, "square", 0.03);
      break;
    case "break":
      tone(ctx, 560, 300, 0, 0.08, "triangle", 0.055);
      break;
    case "clank":
      tone(ctx, 170, 120, 0, 0.07, "square", 0.045);
      break;
    case "power":
      tone(ctx, 520, 520, 0, 0.08, "sine", 0.06);
      tone(ctx, 660, 660, 0.07, 0.08, "sine", 0.06);
      tone(ctx, 880, 880, 0.14, 0.12, "sine", 0.06);
      break;
    case "lost":
      tone(ctx, 300, 110, 0, 0.28, "sawtooth", 0.05);
      break;
    case "level":
      [523, 659, 784, 1046].forEach((f, i) => tone(ctx, f, f, i * 0.09, 0.16, "sine", 0.06));
      break;
    case "victory":
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone(ctx, f, f, i * 0.1, 0.22, "sine", 0.06));
      break;
    case "over":
      tone(ctx, 360, 260, 0, 0.18, "triangle", 0.06);
      tone(ctx, 260, 130, 0.17, 0.32, "triangle", 0.06);
      break;
  }
}

function parseSeed(value: string | null): number | null {
  if (!value) return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) return null;
  return Math.floor(number) >>> 0;
}

function randomSeed(): number {
  return Math.floor(Math.random() * 0xffffffff);
}

function emptyTimers(): Game["timers"] {
  return { wide: 0, slow: 0, fire: 0, catch: 0 };
}

function paddleWidth(g: Game): number {
  const base = PADDLE_STYLES[g.paddleSkin].width;
  return g.timers.wide > 0 ? base * 1.45 : base;
}

function baseSpeed(level: number): number {
  const cap = level > LEVEL_COUNT ? 720 : 650;
  return Math.min(cap, 370 + (level - 1) * 28);
}

function buildBricks(level: number, seed: number): Brick[] {
  return generateLevelCells(level, seed).map(({ kind, col, row }) => {
    const x = BRICK_LEFT + col * (BRICK_W + BRICK_GAP);
    const y = BRICK_TOP + row * (BRICK_H + BRICK_GAP);
    return {
      x,
      y,
      baseX: x,
      baseY: y,
      w: BRICK_W,
      h: BRICK_H,
      kind,
      hp: BRICK_HP[kind],
      maxHp: BRICK_HP[kind],
      alive: true,
      flash: 0,
      seed: row * COLS + col,
      col,
    };
  });
}

function spawnBallOnPaddle(g: Game): void {
  g.balls = [
    {
      x: g.paddle.x,
      y: g.paddle.y - 9,
      r: 8,
      dx: 0,
      dy: -1,
      speed: baseSpeed(g.level),
      stuck: true,
      stickOffset: 0,
      trail: [],
      pierce: new Set(),
    },
  ];
}

function loadLevel(g: Game, level: number): void {
  g.level = level;
  g.bricks = buildBricks(level, g.seed);
  g.drops = [];
  g.particles = [];
  g.timers = emptyTimers();
  g.shake = 0;
  g.paddle.x = W / 2;
  g.stats.rally = 0;
  spawnBallOnPaddle(g);
  g.status = "ready";
}

function createGame(
  ballSkin: BallSkin,
  paddleSkin: PaddleSkin,
  soundOn: boolean,
  reducedMotion: boolean,
  notify: () => void
): Game {
  const g: Game = {
    status: "ready",
    mode: "classic",
    seed: randomSeed(),
    dailyDate: null,
    score: 0,
    best: 0,
    lives: 3,
    level: 1,
    bricks: [],
    balls: [],
    particles: [],
    drops: [],
    paddle: { x: W / 2, y: PADDLE_Y },
    ballSkin,
    paddleSkin,
    scene: "neon",
    timers: emptyTimers(),
    time: 0,
    shake: 0,
    message: "Move the paddle with the mouse, a finger or the arrow keys.",
    keys: { left: false, right: false, padLeft: false, padRight: false },
    stats: emptyStats(),
    soundOn,
    reducedMotion,
    notify,
  };
  g.best = readBest("classic", null);
  loadLevel(g, 1);
  return g;
}

function startRun(
  g: Game,
  mode: GameMode,
  seed: number,
  dailyDate: string | null = null,
  startLevel = 1
): void {
  g.mode = mode;
  g.seed = seed >>> 0;
  g.dailyDate = mode === "daily" ? (dailyDate ?? utcDayKey()) : null;
  g.best = readBest(mode, g.dailyDate);
  g.score = 0;
  g.lives = 3;
  g.stats = emptyStats();
  g.message =
    mode === "daily"
      ? `Daily board for ${g.dailyDate}. Same bricks for everyone today.`
      : mode === "endless"
        ? "Endless mode. Every level brings a new random board. How far can you go?"
        : "Move the paddle with the mouse, a finger or the arrow keys.";
  loadLevel(g, startLevel);
  g.notify();
}

function restartCurrent(g: Game): void {
  clearSavedRun();
  if (g.mode === "daily") {
    const date = utcDayKey();
    startRun(g, "daily", dailySeed(date), date, 1);
  } else {
    startRun(g, g.mode, randomSeed(), null, 1);
  }
}

function launch(g: Game): void {
  if (g.status !== "ready" && g.status !== "playing") return;
  let launched = false;
  if (g.status === "ready") g.status = "playing";
  for (const ball of g.balls) {
    if (!ball.stuck) continue;
    ball.stuck = false;
    const angle = (Math.random() - 0.5) * 0.9;
    ball.dx = Math.sin(angle);
    ball.dy = -Math.cos(angle);
    launched = true;
  }
  if (launched) {
    if (g.status === "playing") g.message = "Ball in play.";
    playSfx(g, "launch");
    g.notify();
  }
}

function togglePause(g: Game): void {
  if (g.status === "playing") {
    g.status = "paused";
    g.message = "Paused.";
    saveRun(g);
    g.notify();
  } else if (g.status === "paused") {
    g.status = "playing";
    g.message = "Back in play.";
    g.notify();
  }
}

function nextLevel(g: Game): void {
  if (g.mode !== "endless" && g.level >= LEVEL_COUNT) return;
  loadLevel(g, g.level + 1);
  g.message =
    g.mode === "endless"
      ? `Endless level ${g.level}. Balls are faster and the boards are new.`
      : `Level ${g.level}. Balls are faster.`;
  g.notify();
}

function continueEndless(g: Game): void {
  g.mode = "endless";
  g.dailyDate = null;
  g.best = readBest("endless", null);
  if (g.score > g.best) {
    g.best = g.score;
    writeBest("endless", null, g.best);
  }
  loadLevel(g, g.level + 1);
  g.message = `Endless mode! Level ${g.level} brings a new board. Keep your score going.`;
  g.notify();
}

function primaryAction(g: Game): void {
  if (g.status === "ready") launch(g);
  else if (g.status === "playing") {
    if (g.balls.some((ball) => ball.stuck)) launch(g);
  } else if (g.status === "paused") togglePause(g);
  else if (g.status === "level-clear") nextLevel(g);
  else if (g.status === "victory") continueEndless(g);
  else if (g.status === "game-over") restartCurrent(g);
}

function addBest(g: Game, points: number): void {
  g.score += points;
  if (g.score > g.best) {
    g.best = g.score;
    writeBest(g.mode, g.dailyDate, g.best);
  }
}

function burst(g: Game, x: number, y: number, color: string, count: number, speed: number): void {
  if (g.reducedMotion) return;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * TAU;
    const v = speed * (0.35 + Math.random() * 0.8);
    const life = 0.35 + Math.random() * 0.35;
    g.particles.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 40,
      life,
      maxLife: life,
      color,
      size: 1.6 + Math.random() * 2.6,
    });
  }
  if (g.particles.length > 450) g.particles.splice(0, g.particles.length - 450);
}

function spawnDrop(g: Game, x: number, y: number): void {
  if (g.drops.length >= 8) return;
  const kind = DROP_POOL[Math.floor(Math.random() * DROP_POOL.length)];
  g.drops.push({ x, y, vy: 115, kind });
}

function applyDrop(g: Game, kind: DropKind): void {
  addBest(g, 25);
  switch (kind) {
    case "multi": {
      const source = g.balls.find((ball) => !ball.stuck) ?? g.balls[0];
      for (const delta of [-0.42, 0.42]) {
        if (g.balls.length >= 8 || !source) break;
        const cos = Math.cos(delta);
        const sin = Math.sin(delta);
        const stuck = source.stuck;
        g.balls.push({
          ...source,
          dx: stuck ? sin : source.dx * cos - source.dy * sin,
          dy: stuck ? -Math.abs(cos) : source.dx * sin + source.dy * cos,
          stuck: false,
          stickOffset: 0,
          trail: [],
          pierce: new Set(),
        });
      }
      g.message = "Multiball! Two new balls joined.";
      break;
    }
    case "wide":
      g.timers.wide = Math.max(g.timers.wide, 14);
      g.message = "Wide paddle for 14 seconds.";
      break;
    case "slow":
      g.timers.slow = Math.max(g.timers.slow, 10);
      g.message = "Slow ball for 10 seconds.";
      break;
    case "fire":
      g.timers.fire = Math.max(g.timers.fire, 9);
      g.message = "Fireball: bricks burn through for 9 seconds.";
      break;
    case "life":
      g.lives = Math.min(6, g.lives + 1);
      g.message = "Extra life!";
      break;
    case "catch":
      g.timers.catch = Math.max(g.timers.catch, 12);
      g.message = "Catch power: the paddle holds the ball.";
      break;
  }
  g.stats.powerUpsCaught += 1;
  playSfx(g, "power");
  burst(g, g.paddle.x, g.paddle.y, DROP_STYLES[kind].color, 12, 190);
  g.notify();
}

function addShard(g: Game, x: number, y: number, w: number, h: number): void {
  const sx = clamp(x, SIDE + 4, W - SIDE - 4 - w);
  g.bricks.push({
    x: sx,
    y,
    baseX: sx,
    baseY: y,
    w,
    h,
    kind: "glass",
    hp: 1,
    maxHp: 1,
    alive: true,
    flash: 0.8,
    seed: g.bricks.length,
    col: 2,
  });
}

function damageBrick(
  g: Game,
  index: number,
  hitX: number,
  hitY: number,
  chain: Set<number>,
  ball?: Ball
): void {
  const brick = g.bricks[index];
  if (!brick || !brick.alive) return;
  if (brick.kind === "steel") {
    brick.flash = 0.8;
    playSfx(g, "clank");
    return;
  }
  brick.flash = 1;
  g.stats.rally += 1;
  if (g.stats.rally > g.stats.longestRally) g.stats.longestRally = g.stats.rally;
  brick.hp -= 1;

  if (brick.hp > 0) {
    burst(g, hitX, hitY, BRICK_COLOR[brick.kind], 5, 120);
    playSfx(g, "hit");
    return;
  }

  brick.alive = false;
  g.stats.bricksBroken += 1;
  addBest(g, BRICK_SCORE[brick.kind]);
  playSfx(g, "break");
  const cx = brick.x + brick.w / 2;
  const cy = brick.y + brick.h / 2;
  burst(g, cx, cy, BRICK_COLOR[brick.kind], brick.kind === "solar" ? 20 : 14, 240);

  if (brick.kind === "mystery" || Math.random() < 0.13) {
    spawnDrop(g, cx, cy);
  }

  if (ball && brick.kind === "spring") {
    ball.speed = Math.min(700, ball.speed * 1.12);
    g.message = "Spring brick! The ball speeds up.";
  }

  if (brick.kind === "frost") {
    g.timers.slow = Math.max(g.timers.slow, 3);
    burst(g, cx, cy, "#bae6fd", 12, 190);
    g.message = "Frost brick! The ball slows for 3 seconds.";
  }

  if (brick.kind === "splitter") {
    const shardW = Math.max(18, brick.w / 2 - 2);
    const shardH = brick.h - 4;
    const shardY = brick.y + 2;
    addShard(g, brick.x, shardY, shardW, shardH);
    addShard(g, brick.x + brick.w / 2, shardY, shardW, shardH);
    burst(g, cx, cy, "#bef264", 10, 200);
  }

  if (brick.kind === "ember" && !chain.has(index)) {
    chain.add(index);
    if (!g.reducedMotion) g.shake = Math.min(14, g.shake + 8);
    const radius = BRICK_W * 1.75;
    const count = g.bricks.length;
    for (let j = 0; j < count; j++) {
      if (j === index) continue;
      const other = g.bricks[j];
      if (!other.alive) continue;
      const dx = other.x + other.w / 2 - cx;
      const dy = other.y + other.h / 2 - cy;
      if (dx * dx + dy * dy <= radius * radius) {
        damageBrick(g, j, other.x + other.w / 2, other.y + other.h / 2, chain);
      }
    }
  }

  if (g.status === "playing" && !g.bricks.some((item) => item.alive && item.kind !== "steel")) {
    const bonus = 100 * g.level;
    addBest(g, bonus);
    g.drops = [];
    if (g.mode !== "endless" && g.level >= LEVEL_COUNT) {
      g.status = "victory";
      g.message = `All ${LEVEL_COUNT} levels cleared! Score ${g.score}.`;
      if (g.mode === "daily") markDailyResult("breakout", { won: true, score: g.score });
      playSfx(g, "victory");
    } else {
      g.status = "level-clear";
      g.message =
        g.mode === "endless"
          ? `Endless level ${g.level} cleared! +${bonus} bonus.`
          : `Level ${g.level} cleared! +${bonus} bonus.`;
      playSfx(g, "level");
    }
    saveRun(g);
  }
  g.notify();
}

function loseLife(g: Game): void {
  g.lives -= 1;
  g.timers = emptyTimers();
  g.drops = [];
  g.stats.rally = 0;
  if (g.lives <= 0) {
    g.lives = 0;
    g.status = "game-over";
    g.message = `Game over. Score ${g.score}.`;
    if (g.mode === "daily") markDailyResult("breakout", { score: g.score });
    clearSavedRun();
    playSfx(g, "over");
    g.notify();
    return;
  }
  g.status = "ready";
  spawnBallOnPaddle(g);
  playSfx(g, "lost");
  g.message = `Ball lost. ${g.lives} ${g.lives === 1 ? "life" : "lives"} left. Click or press Space to launch.`;
  g.notify();
}

function circleHitsRect(
  x: number,
  y: number,
  r: number,
  rect: { x: number; y: number; w: number; h: number }
): boolean {
  const nx = clamp(x, rect.x, rect.x + rect.w);
  const ny = clamp(y, rect.y, rect.y + rect.h);
  const dx = x - nx;
  const dy = y - ny;
  return dx * dx + dy * dy <= r * r;
}

function updateDrops(g: Game, dt: number): void {
  const width = paddleWidth(g);
  const px = g.paddle.x;
  const py = g.paddle.y;
  for (let i = g.drops.length - 1; i >= 0; i--) {
    const drop = g.drops[i];
    drop.y += drop.vy * dt;
    if (drop.y > H + 24) {
      g.drops.splice(i, 1);
      continue;
    }
    const caught =
      drop.y + 13 >= py &&
      drop.y - 13 <= py + PADDLE_H &&
      drop.x >= px - width / 2 - 12 &&
      drop.x <= px + width / 2 + 12;
    if (caught) {
      g.drops.splice(i, 1);
      applyDrop(g, drop.kind);
    }
  }
}

function updateBalls(g: Game, dt: number): void {
  const fire = g.timers.fire > 0;
  const slowMul = g.timers.slow > 0 ? 0.68 : 1;

  for (const ball of g.balls) {
    if (g.status !== "playing") break;
    if (ball.stuck) continue;

    const speed = ball.speed * slowMul;
    ball.x += ball.dx * speed * dt;
    ball.y += ball.dy * speed * dt;

    if (ball.x - ball.r < SIDE) {
      ball.x = SIDE + ball.r;
      ball.dx = Math.abs(ball.dx);
      ball.pierce.clear();
    } else if (ball.x + ball.r > W - SIDE) {
      ball.x = W - SIDE - ball.r;
      ball.dx = -Math.abs(ball.dx);
      ball.pierce.clear();
    }
    if (ball.y - ball.r < TOP) {
      ball.y = TOP + ball.r;
      ball.dy = Math.abs(ball.dy);
      ball.pierce.clear();
    }

    if (ball.dy > 0) {
      const pw = paddleWidth(g);
      const px = g.paddle.x;
      const py = g.paddle.y;
      const paddleRect = { x: px - pw / 2, y: py, w: pw, h: PADDLE_H };
      if (circleHitsRect(ball.x, ball.y, ball.r, paddleRect)) {
        ball.y = py - ball.r;
        ball.pierce.clear();
        playSfx(g, "paddle");
        g.stats.paddleHits += 1;
        g.stats.rally = 0;
        if (g.timers.catch > 0) {
          ball.stuck = true;
          ball.stickOffset = clamp(ball.x - px, -pw / 2, pw / 2);
          ball.dx = 0;
          ball.dy = -1;
          ball.trail = [];
        } else {
          const def = PADDLE_STYLES[g.paddleSkin];
          const hit = clamp((ball.x - px) / (pw / 2), -1, 1);
          const maxAngle = (72 * Math.PI) / 180;
          const angle = clamp(hit * (Math.PI / 3) * def.bounce, -maxAngle, maxAngle);
          ball.dx = Math.sin(angle);
          ball.dy = -Math.cos(angle);
        }
      }
    }

    for (let i = 0; i < g.bricks.length; i++) {
      const brick = g.bricks[i];
      if (!brick.alive) continue;
      if (!circleHitsRect(ball.x, ball.y, ball.r, brick)) continue;

      if (fire && brick.kind !== "steel") {
        if (!ball.pierce.has(i)) {
          ball.pierce.add(i);
          damageBrick(g, i, ball.x, ball.y, new Set(), ball);
        }
        continue;
      }

      const cx = brick.x + brick.w / 2;
      const cy = brick.y + brick.h / 2;
      const overX = brick.w / 2 + ball.r - Math.abs(ball.x - cx);
      const overY = brick.h / 2 + ball.r - Math.abs(ball.y - cy);
      if (overX < overY) {
        if (ball.x < cx) {
          ball.x = brick.x - ball.r;
          ball.dx = -Math.abs(ball.dx);
        } else {
          ball.x = brick.x + brick.w + ball.r;
          ball.dx = Math.abs(ball.dx);
        }
      } else if (ball.y < cy) {
        ball.y = brick.y - ball.r;
        ball.dy = -Math.abs(ball.dy);
      } else {
        ball.y = brick.y + brick.h + ball.r;
        ball.dy = Math.abs(ball.dy);
      }
      damageBrick(g, i, ball.x, ball.y, new Set(), ball);
      break;
    }

    if (!ball.stuck && !g.reducedMotion) {
      ball.trail.unshift({ x: ball.x, y: ball.y });
      if (ball.trail.length > 12) ball.trail.length = 12;
    }
  }

  if (g.status === "playing") {
    const total = g.balls.length;
    g.balls = g.balls.filter((ball) => ball.y - ball.r <= H + 20);
    const lost = total - g.balls.length;
    if (lost > 0) g.stats.ballsLost += lost;
    if (total > 0 && g.balls.length === 0) {
      g.stats.rally = 0;
      loseLife(g);
    }
  }
}

function updateGame(g: Game, dt: number): void {
  g.time += dt;
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 30);
  for (const brick of g.bricks) {
    if (brick.flash > 0) brick.flash = Math.max(0, brick.flash - dt * 5);
    if (brick.alive && g.reducedMotion) {
      brick.x = brick.baseX;
      brick.y = brick.baseY;
    } else if (brick.alive && brick.kind === "float") {
      brick.x = brick.baseX + Math.sin(g.time * 1.5 + brick.seed) * 16;
      brick.y = brick.baseY + Math.sin(g.time * 2.3 + brick.seed * 0.7) * 2.5;
    } else if (brick.alive && brick.kind === "mover") {
      brick.x = brick.baseX + Math.sin(g.time * 2.1 + brick.seed) * 26;
    }
  }

  for (let i = g.particles.length - 1; i >= 0; i--) {
    const p = g.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      g.particles.splice(i, 1);
      continue;
    }
    p.vy += 320 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  if (g.status !== "playing" && g.status !== "ready") return;

  if (g.status === "playing") {
    g.stats.playTime += dt;
    for (const key of TIMER_KEYS) g.timers[key] = Math.max(0, g.timers[key] - dt);
    if (g.timers.fire <= 0) {
      for (const ball of g.balls) ball.pierce.clear();
    }
  }

  const def = PADDLE_STYLES[g.paddleSkin];
  const half = paddleWidth(g) / 2;
  const keySpeed = 640 * def.speed;
  if (g.keys.left || g.keys.padLeft) g.paddle.x -= keySpeed * dt;
  if (g.keys.right || g.keys.padRight) g.paddle.x += keySpeed * dt;
  g.paddle.x = clamp(g.paddle.x, SIDE + half, W - SIDE - half);

  for (const ball of g.balls) {
    if (!ball.stuck) continue;
    ball.x = clamp(g.paddle.x + ball.stickOffset, SIDE + ball.r, W - SIDE - ball.r);
    ball.y = g.paddle.y - ball.r - 1;
  }

  if (g.status === "playing") {
    updateDrops(g, dt);
    updateBalls(g, dt);
  }
}

/* ---------- Drawing ---------- */

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function sparklePath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  rotation: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = rotation + (i * Math.PI) / 4;
    const radius = i % 2 === 0 ? r : r * 0.32;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

const sceneImages = new Map<SceneId, HTMLImageElement | "loading" | "failed">();

/** Returns the loaded scene image, or starts loading it and returns null. */
function getSceneImage(id: SceneId): HTMLImageElement | null {
  const cached = sceneImages.get(id);
  if (cached === "loading" || cached === "failed") return null;
  if (cached) return cached;
  if (typeof Image === "undefined") return null;
  sceneImages.set(id, "loading");
  const img = new Image();
  img.decoding = "async";
  img.onload = () => sceneImages.set(id, img);
  img.onerror = () => sceneImages.set(id, "failed");
  img.src = SCENES[id].image;
  return null;
}

function hexAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function scatter(index: number, salt: number): number {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Moving lights that match the scene: streaks, stars, bubbles, embers, snow or sparks. */
function drawAmbient(ctx: CanvasRenderingContext2D, scene: SceneDef, time: number): void {
  ctx.save();
  for (let i = 0; i < 34; i += 1) {
    const sx = scatter(i, 3);
    const sy = scatter(i, 11);
    const speed = 0.4 + scatter(i, 7);
    if (scene.ambient === "streaks") {
      const x = ((sx * W + time * (90 + speed * 140)) % (W + 180)) - 90;
      const y = 40 + sy * (H - 80);
      const len = 40 + scatter(i, 5) * 90;
      ctx.strokeStyle = hexAlpha(i % 2 === 0 ? scene.accent : scene.accent2, 0.1 + 0.12 * speed);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len, y);
      ctx.stroke();
    } else if (scene.ambient === "stars") {
      const twinkle = 0.3 + 0.45 * (0.5 + 0.5 * Math.sin(time * (1.2 + speed) + i * 1.7));
      ctx.fillStyle = `rgba(255, 255, 255, ${twinkle.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx * W, 20 + sy * (H - 40), 0.8 + scatter(i, 13) * 1.3, 0, TAU);
      ctx.fill();
    } else if (scene.ambient === "bubbles") {
      const y = H - ((sy * H + time * (26 + speed * 46)) % (H + 30));
      const x = sx * W + Math.sin(time * 1.2 + i) * 9;
      ctx.strokeStyle = hexAlpha(scene.accent2, 0.3);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, 2 + scatter(i, 13) * 5, 0, TAU);
      ctx.stroke();
    } else if (scene.ambient === "embers") {
      const y = H + 10 - ((sy * H + time * (38 + speed * 58)) % (H + 30));
      const x = sx * W + Math.sin(time * 1.6 + i * 0.8) * 14;
      ctx.fillStyle = hexAlpha(i % 3 === 0 ? "#fde047" : scene.accent, 0.35 + 0.45 * scatter(i, 13));
      ctx.beginPath();
      ctx.arc(x, y, 1 + scatter(i, 17) * 1.8, 0, TAU);
      ctx.fill();
    } else if (scene.ambient === "snow") {
      const y = (sy * (H + 20) + time * (30 + speed * 44)) % (H + 20);
      const x = (sx * W + Math.sin(time * 0.9 + i) * 22 + W) % W;
      ctx.fillStyle = `rgba(240, 249, 255, ${(0.3 + 0.4 * scatter(i, 13)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, 1 + scatter(i, 17) * 1.5, 0, TAU);
      ctx.fill();
    } else {
      const y = H + 12 - ((sy * H + time * (70 + speed * 110)) % (H + 40));
      const x = sx * W;
      ctx.strokeStyle = hexAlpha(i % 2 === 0 ? scene.accent2 : scene.accent, 0.4);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 2, y + 14 + scatter(i, 5) * 18);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Painted border around the playfield. The rails line up with the ball walls. */
function drawSceneFrame(ctx: CanvasRenderingContext2D, scene: SceneDef, time: number): void {
  ctx.save();
  const sideL = ctx.createLinearGradient(0, 0, SIDE, 0);
  sideL.addColorStop(0, "#05070f");
  sideL.addColorStop(0.45, hexAlpha(scene.accent, 0.78));
  sideL.addColorStop(0.82, "#0b1024");
  sideL.addColorStop(1, scene.accent2);
  ctx.fillStyle = sideL;
  ctx.fillRect(0, TOP, SIDE, H - TOP);

  const sideR = ctx.createLinearGradient(W - SIDE, 0, W, 0);
  sideR.addColorStop(0, scene.accent2);
  sideR.addColorStop(0.18, "#0b1024");
  sideR.addColorStop(0.55, hexAlpha(scene.accent, 0.78));
  sideR.addColorStop(1, "#05070f");
  ctx.fillStyle = sideR;
  ctx.fillRect(W - SIDE, TOP, SIDE, H - TOP);

  const topRail = ctx.createLinearGradient(0, 0, 0, TOP);
  topRail.addColorStop(0, "#05070f");
  topRail.addColorStop(0.45, hexAlpha(scene.accent, 0.82));
  topRail.addColorStop(0.82, "#0b1024");
  topRail.addColorStop(1, scene.accent2);
  ctx.fillStyle = topRail;
  ctx.fillRect(0, 0, W, TOP);

  const botRail = ctx.createLinearGradient(0, H - BOTTOM_RAIL, 0, H);
  botRail.addColorStop(0, scene.accent2);
  botRail.addColorStop(0.3, "#0b1024");
  botRail.addColorStop(0.62, hexAlpha(scene.accent, 0.62));
  botRail.addColorStop(1, "#05070f");
  ctx.fillStyle = botRail;
  ctx.fillRect(0, H - BOTTOM_RAIL, W, BOTTOM_RAIL);

  // Glowing inner lip along the playfield walls.
  ctx.strokeStyle = hexAlpha(scene.accent2, 0.9);
  ctx.shadowColor = scene.accent2;
  ctx.shadowBlur = 10;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(SIDE, TOP);
  ctx.lineTo(SIDE, H - BOTTOM_RAIL);
  ctx.moveTo(W - SIDE, TOP);
  ctx.lineTo(W - SIDE, H - BOTTOM_RAIL);
  ctx.moveTo(SIDE, TOP);
  ctx.lineTo(W - SIDE, TOP);
  ctx.moveTo(SIDE, H - BOTTOM_RAIL);
  ctx.lineTo(W - SIDE, H - BOTTOM_RAIL);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Soft inner shadow so the playfield sits below the rail.
  const shadow = ctx.createLinearGradient(SIDE, 0, SIDE + 20, 0);
  shadow.addColorStop(0, "rgba(0, 0, 0, 0.38)");
  shadow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = shadow;
  ctx.fillRect(SIDE, TOP, 20, H - TOP - BOTTOM_RAIL);
  const shadowR = ctx.createLinearGradient(W - SIDE - 20, 0, W - SIDE, 0);
  shadowR.addColorStop(0, "rgba(0, 0, 0, 0)");
  shadowR.addColorStop(1, "rgba(0, 0, 0, 0.38)");
  ctx.fillStyle = shadowR;
  ctx.fillRect(W - SIDE - 20, TOP, 20, H - TOP - BOTTOM_RAIL);

  // Small rivets along the side rails.
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  for (let y = 78; y < H - 36; y += 96) {
    for (const x of [SIDE / 2, W - SIDE / 2]) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, TAU);
      ctx.fill();
    }
  }

  // Diamond corner studs.
  for (const [cx, cy] of [
    [SIDE, TOP],
    [W - SIDE, TOP],
    [SIDE, H - BOTTOM_RAIL],
    [W - SIDE, H - BOTTOM_RAIL],
  ] as const) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    const size = 7;
    const g = ctx.createLinearGradient(-size, -size, size, size);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.45, scene.accent);
    g.addColorStop(1, "#0b1024");
    ctx.fillStyle = g;
    ctx.shadowColor = scene.accent2;
    ctx.shadowBlur = 12;
    ctx.fillRect(-size, -size, size * 2, size * 2);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(8, 12, 24, 0.75)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-size, -size, size * 2, size * 2);
    ctx.restore();
  }

  // Pulsing star emblem at the top center.
  ctx.save();
  ctx.translate(W / 2, 7);
  const pulse = 0.75 + 0.25 * Math.sin(time * 2.4);
  ctx.shadowColor = scene.accent2;
  ctx.shadowBlur = 12 * pulse;
  ctx.fillStyle = "#ffffff";
  sparklePath(ctx, 0, 0, 8, 0);
  ctx.fill();
  ctx.fillStyle = scene.accent;
  sparklePath(ctx, 0, 0, 4.5, Math.PI / 4);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

/** Paints the scene picture behind the bricks, with a dark veil for contrast. */
function drawBackground(ctx: CanvasRenderingContext2D, id: SceneId, time: number): void {
  const scene = SCENES[id];
  const img = getSceneImage(id);
  if (img) {
    const scale = Math.max(W / img.width, H / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    const shade = ctx.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, "rgba(4, 7, 18, 0.34)");
    shade.addColorStop(0.32, "rgba(4, 7, 18, 0.34)");
    shade.addColorStop(0.62, "rgba(4, 7, 18, 0.22)");
    shade.addColorStop(1, "rgba(4, 7, 18, 0.5)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);
    const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, W * 0.62);
    vig.addColorStop(0, "rgba(0, 0, 0, 0)");
    vig.addColorStop(1, "rgba(0, 0, 0, 0.4)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  } else {
    // Fallback while the picture loads, or when the file is missing.
    const base = ctx.createLinearGradient(0, 0, 0, H);
    base.addColorStop(0, "#070b1f");
    base.addColorStop(0.55, "#0a0e22");
    base.addColorStop(1, "#120b26");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W / 2, H * 0.24, 10, W / 2, H * 0.5, W * 0.62);
    glow.addColorStop(0, hexAlpha(scene.glow, 0.3));
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }
  drawAmbient(ctx, scene, time);
  drawSceneFrame(ctx, scene, time);
}

function drawKindBadge(
  ctx: CanvasRenderingContext2D,
  kind: BrickKind,
  cx: number,
  cy: number
): void {
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = "rgba(2, 6, 23, 0.5)";
  ctx.beginPath();
  ctx.arc(cx, cy, 6.2, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.88)";
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.lineWidth = 1.1;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  switch (kind) {
    case "glass":
      ctx.beginPath();
      ctx.arc(cx, cy, 2.6, 0, TAU);
      ctx.stroke();
      break;
    case "crystal":
      ctx.beginPath();
      ctx.moveTo(cx, cy - 3.4);
      ctx.lineTo(cx + 3, cy);
      ctx.lineTo(cx, cy + 3.4);
      ctx.lineTo(cx - 3, cy);
      ctx.closePath();
      ctx.stroke();
      break;
    case "ember":
      ctx.beginPath();
      ctx.moveTo(cx, cy - 3.4);
      ctx.lineTo(cx + 3.2, cy + 2.6);
      ctx.lineTo(cx - 3.2, cy + 2.6);
      ctx.closePath();
      ctx.stroke();
      break;
    case "mystery":
      ctx.beginPath();
      ctx.moveTo(cx, cy - 3.6);
      ctx.lineTo(cx + 1.1, cy - 1.1);
      ctx.lineTo(cx + 3.6, cy);
      ctx.lineTo(cx + 1.1, cy + 1.1);
      ctx.lineTo(cx, cy + 3.6);
      ctx.lineTo(cx - 1.1, cy + 1.1);
      ctx.lineTo(cx - 3.6, cy);
      ctx.lineTo(cx - 1.1, cy - 1.1);
      ctx.closePath();
      ctx.fill();
      break;
    case "obsidian":
      ctx.beginPath();
      ctx.rect(cx - 2.8, cy - 2.8, 5.6, 5.6);
      ctx.stroke();
      break;
    case "float":
      ctx.beginPath();
      ctx.moveTo(cx - 3.4, cy + 1.2);
      ctx.quadraticCurveTo(cx - 1.7, cy - 2.6, cx, cy);
      ctx.quadraticCurveTo(cx + 1.7, cy + 2.6, cx + 3.4, cy - 1.2);
      ctx.stroke();
      break;
    case "splitter":
      ctx.beginPath();
      ctx.moveTo(cx - 1.8, cy - 3);
      ctx.lineTo(cx - 1.8, cy + 3);
      ctx.moveTo(cx + 1.8, cy - 3);
      ctx.lineTo(cx + 1.8, cy + 3);
      ctx.stroke();
      break;
    case "frost":
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3;
        ctx.moveTo(cx - Math.cos(a) * 3.2, cy - Math.sin(a) * 3.2);
        ctx.lineTo(cx + Math.cos(a) * 3.2, cy + Math.sin(a) * 3.2);
      }
      ctx.stroke();
      break;
    case "spring":
      ctx.beginPath();
      ctx.moveTo(cx - 3.2, cy + 2);
      ctx.lineTo(cx - 1.1, cy - 2);
      ctx.lineTo(cx + 1.1, cy + 2);
      ctx.lineTo(cx + 3.2, cy - 2);
      ctx.stroke();
      break;
    case "solar":
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 1.1, 0, TAU);
      ctx.fill();
      break;
    case "steel":
      ctx.beginPath();
      ctx.rect(cx - 2.8, cy - 2.8, 5.6, 5.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 2.8, cy + 2.8);
      ctx.lineTo(cx + 2.8, cy - 2.8);
      ctx.stroke();
      break;
    case "mover":
      ctx.beginPath();
      ctx.moveTo(cx - 1.2, cy - 2.6);
      ctx.lineTo(cx - 3.6, cy);
      ctx.lineTo(cx - 1.2, cy + 2.6);
      ctx.moveTo(cx + 1.2, cy - 2.6);
      ctx.lineTo(cx + 3.6, cy);
      ctx.lineTo(cx + 1.2, cy + 2.6);
      ctx.stroke();
      break;
    case "boss":
      ctx.beginPath();
      ctx.moveTo(cx - 3.2, cy + 2.2);
      ctx.lineTo(cx - 3.6, cy - 2);
      ctx.lineTo(cx - 1.3, cy - 0.2);
      ctx.lineTo(cx, cy - 3.2);
      ctx.lineTo(cx + 1.3, cy - 0.2);
      ctx.lineTo(cx + 3.6, cy - 2);
      ctx.lineTo(cx + 3.2, cy + 2.2);
      ctx.closePath();
      ctx.fill();
      break;
  }
  ctx.restore();
}

function drawBrick(ctx: CanvasRenderingContext2D, brick: Brick, time: number): void {
  if (!brick.alive) return;
  const { x, y, w, h } = brick;
  ctx.save();

  ctx.shadowColor = BRICK_COLOR[brick.kind];
  ctx.shadowBlur = brick.kind === "mystery" || brick.kind === "ember" || brick.kind === "boss" ? 16 : 8;

  const [from, to] =
    brick.kind === "glass"
      ? GLASS_PALETTES[brick.col % GLASS_PALETTES.length]
      : BRICK_GRADIENTS[brick.kind];
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, from);
  grad.addColorStop(1, to);

  roundRectPath(ctx, x, y, w, h, 7);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.save();
  roundRectPath(ctx, x, y, w, h, 7);
  ctx.clip();

  switch (brick.kind) {
    case "glass": {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(x + w * 0.12, y);
      ctx.lineTo(x + w * 0.28, y);
      ctx.lineTo(x + w * 0.05, y + h);
      ctx.lineTo(x - w * 0.11, y + h);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.25;
      ctx.fillRect(x + 4, y + 2, w - 8, 2);
      break;
    }
    case "crystal": {
      ctx.globalAlpha = 0.3;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5, y);
      ctx.lineTo(x + w * 0.68, y + h * 0.55);
      ctx.lineTo(x + w * 0.5, y + h);
      ctx.lineTo(x + w * 0.32, y + h * 0.55);
      ctx.closePath();
      ctx.stroke();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w * 0.35, y);
      ctx.lineTo(x + w * 0.2, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fill();
      if (brick.hp < brick.maxHp) {
        ctx.globalAlpha = 0.65;
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.42, y + 2);
        ctx.lineTo(x + w * 0.5, y + h * 0.45);
        ctx.lineTo(x + w * 0.42, y + h * 0.7);
        ctx.lineTo(x + w * 0.55, y + h - 2);
        ctx.stroke();
      }
      break;
    }
    case "ember": {
      const pulse = 0.6 + 0.4 * Math.sin(time * 4 + brick.seed);
      const cx = x + w / 2;
      const cy = y + h / 2;
      const core = ctx.createRadialGradient(cx, cy, 1, cx, cy, w * 0.6);
      core.addColorStop(0, `rgba(255, 241, 180, ${0.85 * pulse})`);
      core.addColorStop(0.45, `rgba(251, 146, 60, ${0.55 * pulse})`);
      core.addColorStop(1, "rgba(220, 38, 38, 0)");
      ctx.fillStyle = core;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "rgba(127, 29, 29, 0.65)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.18, y + h * 0.5);
      ctx.lineTo(x + w * 0.32, y + h * 0.32);
      ctx.lineTo(x + w * 0.36, y + h * 0.7);
      ctx.moveTo(x + w * 0.68, y + h * 0.3);
      ctx.lineTo(x + w * 0.82, y + h * 0.55);
      ctx.stroke();
      break;
    }
    case "mystery": {
      const spin = time * 1.6 + brick.seed;
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = "#fef3c7";
      sparklePath(ctx, x + w / 2, y + h / 2, 6 + Math.sin(time * 3 + brick.seed), spin);
      ctx.fill();
      ctx.globalAlpha = 0.55;
      for (let k = 0; k < 3; k++) {
        const px = x + w * (0.15 + 0.32 * k);
        const py = y + h * (0.3 + 0.18 * Math.sin(spin + k));
        ctx.beginPath();
        ctx.arc(px, py, 1.4, 0, TAU);
        ctx.fill();
      }
      break;
    }
    case "obsidian": {
      const coreColors = ["", "#fb7185", "#fbbf24", "#67e8f9"];
      const color = coreColors[Math.max(1, Math.min(3, brick.hp))];
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = color;
      roundRectPath(ctx, x + w * 0.28, y + h * 0.38, w * 0.44, h * 0.24, 3);
      ctx.fill();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w * 0.5, y);
      ctx.lineTo(x + w * 0.22, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fill();
      if (brick.hp < brick.maxHp) {
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = "#a5b4fc";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.62, y);
        ctx.lineTo(x + w * 0.72, y + h * 0.5);
        ctx.lineTo(x + w * 0.64, y + h);
        ctx.stroke();
      }
      break;
    }
    case "float": {
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x + 4, y + 2, w - 8, 2);
      ctx.globalAlpha = 0.65;
      ctx.strokeStyle = "#ccfbf1";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h * 0.5, w * 0.26, h * 0.3, 0, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(x + w * 0.16, y + h * 0.33);
      ctx.lineTo(x + w * 0.03, y + h * 0.5);
      ctx.lineTo(x + w * 0.16, y + h * 0.67);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + w * 0.84, y + h * 0.33);
      ctx.lineTo(x + w * 0.97, y + h * 0.5);
      ctx.lineTo(x + w * 0.84, y + h * 0.67);
      ctx.closePath();
      ctx.fill();
      if (brick.hp < brick.maxHp) {
        ctx.globalAlpha = 0.6;
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.5, y + 3);
        ctx.lineTo(x + w * 0.56, y + h * 0.5);
        ctx.lineTo(x + w * 0.48, y + h - 3);
        ctx.stroke();
      }
      break;
    }
    case "splitter": {
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = "#064e3b";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + w / 2, y + 2);
      ctx.lineTo(x + w / 2, y + h - 2);
      ctx.stroke();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.36, y + h * 0.28);
      ctx.lineTo(x + w * 0.24, y + h * 0.5);
      ctx.lineTo(x + w * 0.36, y + h * 0.72);
      ctx.moveTo(x + w * 0.64, y + h * 0.28);
      ctx.lineTo(x + w * 0.76, y + h * 0.5);
      ctx.lineTo(x + w * 0.64, y + h * 0.72);
      ctx.stroke();
      if (brick.hp < brick.maxHp) {
        ctx.globalAlpha = 0.6;
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.28, y + 2);
        ctx.lineTo(x + w * 0.36, y + h * 0.5);
        ctx.lineTo(x + w * 0.3, y + h - 2);
        ctx.stroke();
      }
      break;
    }
    case "frost": {
      const fx = x + w / 2;
      const fy = y + h / 2;
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.3;
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3 + Math.PI / 6;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + Math.cos(a) * h * 0.34, fy + Math.sin(a) * h * 0.34);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2, 0, TAU);
      ctx.fill();
      break;
    }
    case "spring": {
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = "#7c2d12";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const px = x + w * (0.14 + (0.72 * i) / 8);
        const py = y + h * 0.5 + (i % 2 === 0 ? -h * 0.22 : h * 0.22);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      break;
    }
    case "solar": {
      const sx = x + w / 2;
      const sy = y + h / 2;
      const spin = time * 0.9 + brick.seed;
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = "#fff7ed";
      ctx.beginPath();
      ctx.arc(sx, sy, h * 0.24, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 1.3;
      ctx.globalAlpha = 0.85;
      for (let k = 0; k < 8; k++) {
        const a = spin + (k * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(sx + Math.cos(a) * h * 0.32, sy + Math.sin(a) * h * 0.32);
        ctx.lineTo(sx + Math.cos(a) * h * 0.47, sy + Math.sin(a) * h * 0.47);
        ctx.stroke();
      }
      break;
    }
    case "steel": {
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2;
      for (let offset = -h; offset < w; offset += 9) {
        ctx.beginPath();
        ctx.moveTo(x + offset, y + h);
        ctx.lineTo(x + offset + h, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = "#f8fafc";
      for (const rx of [x + 8, x + w - 8]) {
        for (const ry of [y + 6, y + h - 6]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 1.6, 0, TAU);
          ctx.fill();
        }
      }
      break;
    }
    case "mover": {
      const cx = x + w / 2;
      const cy = y + h / 2;
      ctx.globalAlpha = 0.3;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 18, cy);
      ctx.lineTo(x + w - 18, cy);
      ctx.stroke();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(cx, cy - 4.5);
      ctx.lineTo(cx + 4.5, cy);
      ctx.lineTo(cx, cy + 4.5);
      ctx.lineTo(cx - 4.5, cy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#be123c";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 15, cy - 3.5);
      ctx.lineTo(cx - 19, cy);
      ctx.lineTo(cx - 15, cy + 3.5);
      ctx.moveTo(cx + 15, cy - 3.5);
      ctx.lineTo(cx + 19, cy);
      ctx.lineTo(cx + 15, cy + 3.5);
      ctx.stroke();
      break;
    }
    case "boss": {
      const cx = x + w / 2;
      ctx.fillStyle = "#fde68a";
      ctx.beginPath();
      ctx.moveTo(cx - 14, y + h * 0.62);
      ctx.lineTo(cx - 16, y + h * 0.24);
      ctx.lineTo(cx - 8, y + h * 0.44);
      ctx.lineTo(cx, y + h * 0.18);
      ctx.lineTo(cx + 8, y + h * 0.44);
      ctx.lineTo(cx + 16, y + h * 0.24);
      ctx.lineTo(cx + 14, y + h * 0.62);
      ctx.closePath();
      ctx.fill();
      const ratio = Math.max(0, brick.hp) / brick.maxHp;
      ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
      roundRectPath(ctx, x + 10, y + h - 7, w - 20, 4, 2);
      ctx.fill();
      ctx.fillStyle = ratio > 0.34 ? "#fbbf24" : "#fb7185";
      roundRectPath(ctx, x + 10, y + h - 7, Math.max(2, (w - 20) * ratio), 4, 2);
      ctx.fill();
      if (brick.hp < brick.maxHp) {
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = "#fee2e2";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.7, y);
        ctx.lineTo(x + w * 0.62, y + h * 0.42);
        ctx.lineTo(x + w * 0.72, y + h * 0.7);
        ctx.stroke();
      }
      break;
    }
  }

  drawKindBadge(ctx, brick.kind, x + 11, y + 7);

  if (brick.flash > 0) {
    ctx.globalAlpha = brick.flash * 0.75;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();

  roundRectPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 7);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function drawPaddle(ctx: CanvasRenderingContext2D, g: Game, time: number): void {
  const w = paddleWidth(g);
  const h = PADDLE_H;
  const cx = g.paddle.x;
  const x = cx - w / 2;
  const y = g.paddle.y;
  ctx.save();

  if (g.timers.catch > 0) {
    ctx.save();
    ctx.strokeStyle = "rgba(250, 204, 21, 0.55)";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(cx, y + h / 2, w / 2 + 11, h / 2 + 11, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  if (g.timers.wide > 0) {
    ctx.shadowColor = "#34d399";
    ctx.shadowBlur = 24;
  }

  switch (g.paddleSkin) {
    case "aurora": {
      ctx.shadowColor = "rgba(56, 189, 248, 0.9)";
      ctx.shadowBlur = 18;
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, "#22d3ee");
      grad.addColorStop(0.5, "#818cf8");
      grad.addColorStop(1, "#e879f9");
      roundRectPath(ctx, x, y, w, h, h / 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.save();
      roundRectPath(ctx, x, y, w, h, h / 2);
      ctx.clip();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const px = x + (w * i) / 20;
        const py = y + h * 0.42 + Math.sin(time * 4 + i * 0.6) * 2.2;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
      sparklePath(ctx, cx, y + h / 2, 5, time * 0.8);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      break;
    }
    case "titan": {
      ctx.shadowColor = "rgba(245, 158, 11, 0.85)";
      ctx.shadowBlur = 16;
      const grad = ctx.createLinearGradient(0, y, 0, y + h);
      grad.addColorStop(0, "#fbbf24");
      grad.addColorStop(0.45, "#b45309");
      grad.addColorStop(1, "#78350f");
      roundRectPath(ctx, x, y, w, h, 5);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(254, 243, 199, 0.8)";
      ctx.lineWidth = 1;
      roundRectPath(ctx, x + 2, y + 2, w - 4, h - 4, 3);
      ctx.stroke();
      ctx.fillStyle = "#fef3c7";
      for (let rx = x + 12; rx < x + w - 8; rx += 26) {
        ctx.beginPath();
        ctx.arc(rx, y + h / 2, 2.2, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(30, 27, 75, 0.5)";
      roundRectPath(ctx, cx - 16, y + 4, 32, h - 8, 3);
      ctx.fill();
      ctx.fillStyle = "#fde68a";
      sparklePath(ctx, cx, y + h / 2, 4, 0);
      ctx.fill();
      break;
    }
    case "vector": {
      ctx.shadowColor = "rgba(74, 222, 128, 0.9)";
      ctx.shadowBlur = 18;
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, "#4ade80");
      grad.addColorStop(1, "#06b6d4");
      ctx.beginPath();
      ctx.moveTo(x, y + h);
      ctx.lineTo(x + w * 0.18, y);
      ctx.lineTo(x + w * 0.82, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w * 0.62, y + h * 0.72);
      ctx.lineTo(x + w * 0.38, y + h * 0.72);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(220, 252, 231, 0.85)";
      ctx.lineWidth = 1.6;
      for (let k = -1; k <= 1; k++) {
        const mx = cx + k * 14;
        ctx.beginPath();
        ctx.moveTo(mx - 5, y + h * 0.72);
        ctx.lineTo(mx, y + h * 0.34);
        ctx.lineTo(mx + 5, y + h * 0.72);
        ctx.stroke();
      }
      break;
    }
    case "prism": {
      ctx.shadowColor = "rgba(232, 121, 249, 0.9)";
      ctx.shadowBlur = 18;
      const colors = ["#f87171", "#fbbf24", "#4ade80", "#38bdf8", "#a78bfa", "#f472b6"];
      ctx.save();
      roundRectPath(ctx, x, y, w, h, h / 2);
      ctx.clip();
      const seg = w / colors.length;
      colors.forEach((color, i) => {
        ctx.fillStyle = color;
        ctx.fillRect(x + i * seg, y, seg + 1, h);
      });
      const sweep = ((time * 60) % (w + 60)) - 30;
      const shine = ctx.createLinearGradient(x + sweep, y, x + sweep + 26, y + h);
      shine.addColorStop(0, "rgba(255, 255, 255, 0)");
      shine.addColorStop(0.5, "rgba(255, 255, 255, 0.6)");
      shine.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = shine;
      ctx.fillRect(x, y, w, h);
      ctx.restore();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
      ctx.lineWidth = 1;
      roundRectPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, h / 2);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function ballColors(g: Game, ball: Ball, time: number) {
  if (g.timers.fire > 0) {
    return { fire: true, core: "#fff7ed", glow: "#f97316", rim: "#dc2626" };
  }
  if (g.ballSkin === "prism") {
    const hue = (time * 130 + ball.x * 0.2) % 360;
    return { fire: false, core: "#ffffff", glow: `hsl(${hue} 95% 60%)`, rim: `hsl(${hue} 95% 55%)` };
  }
  const style = BALL_STYLES[g.ballSkin];
  return { fire: false, core: style.core, glow: style.glow, rim: style.trail };
}

function drawBalls(ctx: CanvasRenderingContext2D, g: Game, time: number): void {
  const fire = g.timers.fire > 0;
  const style = BALL_STYLES[g.ballSkin];

  for (const ball of g.balls) {
    for (let i = ball.trail.length - 1; i >= 0; i--) {
      const point = ball.trail[i];
      const alpha = (1 - i / ball.trail.length) * 0.4;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = fire
        ? "#fb923c"
        : g.ballSkin === "prism"
          ? `hsl(${(time * 140 + i * 24) % 360} 90% 62%)`
          : style.trail;
      ctx.beginPath();
      ctx.arc(point.x, point.y, ball.r * (1 - i / (ball.trail.length + 2)), 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    const { fire: burning, core, glow, rim } = ballColors(g, ball, time);

    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r * 2.3, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.shadowColor = glow;
    ctx.shadowBlur = 18;
    const body = ctx.createRadialGradient(
      ball.x - 2.5,
      ball.y - 2.5,
      1,
      ball.x,
      ball.y,
      ball.r
    );
    body.addColorStop(0, core);
    body.addColorStop(1, rim);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;

    if (burning) {
      ctx.fillStyle = "rgba(254, 240, 138, 0.9)";
      ctx.beginPath();
      ctx.arc(
        ball.x - ball.dx * 4,
        ball.y - ball.dy * 4,
        ball.r * 0.6 + Math.sin(time * 22 + ball.x) * 0.8,
        0,
        TAU
      );
      ctx.fill();
    } else if (g.ballSkin === "nova") {
      const arm = ball.r + 4 + Math.sin(time * 6) * 1.5;
      ctx.strokeStyle = "rgba(224, 242, 254, 0.9)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(ball.x - arm, ball.y);
      ctx.lineTo(ball.x + arm, ball.y);
      ctx.moveTo(ball.x, ball.y - arm);
      ctx.lineTo(ball.x, ball.y + arm);
      ctx.stroke();
    } else if (g.ballSkin === "quasar") {
      ctx.strokeStyle = "rgba(250, 232, 255, 0.8)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(ball.x, ball.y, ball.r + 5, ball.r * 0.55, time * 2, 0, TAU);
      ctx.stroke();
    } else if (g.ballSkin === "prism") {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r - 3, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawDrops(ctx: CanvasRenderingContext2D, g: Game, time: number): void {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "700 13px system-ui, sans-serif";
  for (const drop of g.drops) {
    const style = DROP_STYLES[drop.kind];
    const pulse = 1 + Math.sin(time * 6 + drop.x * 0.05) * 0.08;
    ctx.save();
    ctx.shadowColor = style.color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = "rgba(9, 12, 32, 0.92)";
    ctx.beginPath();
    ctx.arc(drop.x, drop.y, 12 * pulse, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = style.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(drop.x, drop.y, 12 * pulse, 0, TAU);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = style.color;
    ctx.fillText(style.letter, drop.x, drop.y + 1);
    ctx.restore();
  }
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, g: Game): void {
  ctx.save();
  for (const p of g.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawTimers(ctx: CanvasRenderingContext2D, g: Game): void {
  const chips = TIMER_KEYS.filter((key) => g.timers[key] > 0).map((key) => ({
    label: `${TIMER_STYLES[key].label} ${Math.ceil(g.timers[key])}s`,
    color: TIMER_STYLES[key].color,
  }));
  if (chips.length === 0) return;

  ctx.save();
  ctx.font = "600 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const widths = chips.map((chip) => ctx.measureText(chip.label).width + 22);
  const total = widths.reduce((sum, value) => sum + value, 0) + (chips.length - 1) * 8;
  let x = W / 2 - total / 2;
  chips.forEach((chip, index) => {
    const width = widths[index];
    ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
    roundRectPath(ctx, x, 12, width, 22, 11);
    ctx.fill();
    ctx.strokeStyle = chip.color;
    ctx.lineWidth = 1;
    roundRectPath(ctx, x, 12, width, 22, 11);
    ctx.stroke();
    ctx.fillStyle = chip.color;
    ctx.fillText(chip.label, x + width / 2, 23.5);
    x += width + 8;
  });
  ctx.restore();
}

function drawGame(ctx: CanvasRenderingContext2D, g: Game): void {
  const time = g.reducedMotion ? 0 : g.time;
  drawBackground(ctx, isSceneId(g.scene) ? g.scene : "neon", time);
  ctx.save();
  if (g.shake > 0 && !g.reducedMotion) {
    ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  }
  for (const brick of g.bricks) drawBrick(ctx, brick, time);
  drawDrops(ctx, g, time);
  drawPaddle(ctx, g, time);
  drawBalls(ctx, g, time);
  drawParticles(ctx, g);
  ctx.restore();
  drawTimers(ctx, g);
}

/* ---------- Component ---------- */

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to the old copy command.
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

function GuideContent() {
  return (
    <div className="space-y-3 text-left">
      <div>
        <p className="font-semibold text-slate-100">Controls</p>
        <p>
          Move: mouse, finger drag or ← → / A D. Launch or drop the ball: click or Space. Pause or
          resume: P or Esc. On a touch screen, drag anywhere on the board; the paddle follows your
          finger. On a controller, the left stick or D-pad moves the paddle, A or X launches the ball
          and confirms, and Start pauses or resumes.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <p className="font-semibold text-slate-100">Bricks</p>
          <ul className="mt-1 space-y-0.5">
            {BRICK_GUIDE.map((brick) => (
              <li key={brick.name}>
                <span className="font-medium text-slate-200">{brick.name}</span> · {brick.text}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="font-semibold text-slate-100">Power-ups</p>
          <ul className="mt-1 space-y-0.5">
            {POWER_GUIDE.map((power) => (
              <li key={power.key}>
                <span className="font-semibold text-amber-200">{power.key}</span> · {power.text}
              </li>
            ))}
          </ul>
          <p className="mt-2 font-semibold text-slate-100">Modes</p>
          <p>
            Classic: 5 levels. Endless: keep going with new boards. Daily board: the same bricks for
            everyone today.
          </p>
        </div>
      </div>
    </div>
  );
}

function RunSummary({ stats }: { stats: RunStats }) {
  const items = [
    { label: "Bricks broken", value: String(stats.bricksBroken) },
    { label: "Power-ups", value: String(stats.powerUpsCaught) },
    { label: "Longest rally", value: String(stats.longestRally) },
    { label: "Save rate", value: `${accuracyPercent(stats)}%` },
    { label: "Time", value: formatDuration(stats.playTime) },
  ];
  return (
    <div className="mt-3 grid grid-cols-2 gap-1.5 text-left text-[11.5px] text-slate-200 sm:grid-cols-3">
      {items.map((item) => (
        <div key={item.label} className="rounded-lg bg-white/5 px-2.5 py-1.5 ring-1 ring-white/10">
          <p className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
            {item.label}
          </p>
          <p className="text-sm font-semibold text-white">{item.value}</p>
        </div>
      ))}
    </div>
  );
}

export function Breakout() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; paddleX: number } | null>(null);
  const [ballSkin, setBallSkin] = useState<BallSkin>("comet");
  const [paddleSkin, setPaddleSkin] = useState<PaddleSkin>("aurora");
  const [scene, setScene] = useState<SceneId>("neon");
  const skinsRef = useRef({ ballSkin, paddleSkin });
  skinsRef.current = { ballSkin, paddleSkin };
  const [soundOn, setSoundOn] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [savedPreview, setSavedPreview] = useState<{
    mode: GameMode;
    level: number;
    score: number;
  } | null>(null);
  const [copied, setCopied] = useState("");
  const wroteSettings = useRef(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [ui, setUi] = useState<Ui>({
    status: "ready",
    mode: "classic",
    dailyDate: null,
    score: 0,
    lives: 3,
    level: 1,
    best: 0,
    message: "Move the paddle with the mouse, a finger or the arrow keys.",
    stats: emptyStats(),
  });

  // Gamepad: the stick or D-pad moves the paddle (held state is read in the
  // frame loop), A or X launches and confirms, Start or Back pauses and resumes.
  const { padRef, padConnected } = useGamepad((action) => {
    const g = gameRef.current;
    if (!g) return;
    if (action === "start" || action === "back") {
      togglePause(g);
      return;
    }
    if (action === "confirm" || action === "fire") {
      if (g.status === "game-over") setSavedPreview(null);
      primaryAction(g);
      canvasRef.current?.focus({ preventScroll: true });
    }
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const drawCtx: CanvasRenderingContext2D = ctx;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    const notify = () => {
      const current = gameRef.current;
      if (current) setUi(snapshot(current));
    };
    const g = createGame(skinsRef.current.ballSkin, skinsRef.current.paddleSkin, true, false, notify);
    gameRef.current = g;

    const params = new URLSearchParams(window.location.search);
    const sharedSeed = parseSeed(params.get("seed"));
    if (params.get("mode") === "daily") {
      /* A ?mode=daily link loads today's daily board, ready to launch. */
      const date = utcDayKey();
      startRun(g, "daily", dailySeed(date), date, 1);
    } else if (sharedSeed !== null) {
      const sharedMode: GameMode = params.get("mode") === "endless" ? "endless" : "classic";
      const rawLevel = Number(params.get("level") ?? 1);
      const maxLevel = sharedMode === "endless" ? 999 : LEVEL_COUNT;
      const sharedLevel = clamp(Number.isFinite(rawLevel) ? Math.floor(rawLevel) : 1, 1, maxLevel);
      startRun(g, sharedMode, sharedSeed, null, sharedLevel);
    } else {
      g.best = readBest("classic", null);
    }
    const saved = readSavedRun();
    if (saved) setSavedPreview({ mode: saved.mode, level: saved.level, score: saved.score });
    setUi(snapshot(g));

    function onKeyDown(event: KeyboardEvent) {
      const current = gameRef.current;
      if (!current) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }
      const key = event.key;
      if (key === "ArrowLeft" || key === "a" || key === "A") {
        current.keys.left = true;
        event.preventDefault();
        return;
      }
      if (key === "ArrowRight" || key === "d" || key === "D") {
        current.keys.right = true;
        event.preventDefault();
        return;
      }
      if (key === " " || key === "Spacebar" || key === "Enter") {
        if (tag === "BUTTON") return;
        if (key === "Enter" && current.status === "playing") return;
        event.preventDefault();
        if (current.status === "game-over") setSavedPreview(null);
        primaryAction(current);
        return;
      }
      if (key === "p" || key === "P" || key === "Escape") {
        event.preventDefault();
        togglePause(current);
      }
    }

    function onKeyUp(event: KeyboardEvent) {
      const current = gameRef.current;
      if (!current) return;
      const key = event.key;
      if (key === "ArrowLeft" || key === "a" || key === "A") current.keys.left = false;
      if (key === "ArrowRight" || key === "d" || key === "D") current.keys.right = false;
    }

    function clearInput(current: Game) {
      current.keys.left = false;
      current.keys.right = false;
      current.keys.padLeft = false;
      current.keys.padRight = false;
      dragRef.current = null;
    }

    function pauseIfPlaying(current: Game) {
      clearInput(current);
      if (current.status === "playing") togglePause(current);
    }

    function onVisibility() {
      const current = gameRef.current;
      if (!current) return;
      if (document.hidden) {
        pauseIfPlaying(current);
        if (current.status !== "game-over" && hasProgress(current)) saveRun(current);
      }
    }

    function onBlur() {
      const current = gameRef.current;
      if (current) pauseIfPlaying(current);
    }

    function onLeave() {
      const current = gameRef.current;
      if (current && current.status !== "game-over" && hasProgress(current)) saveRun(current);
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onLeave);
    window.addEventListener("beforeunload", onLeave);

    const STEP = 1 / 120;
    let raf = 0;
    let last = performance.now();
    let lastSave = 0;
    let acc = 0;

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      const current = gameRef.current;
      if (!current) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const pad = padRef.current;
      if (current.status === "playing" || current.status === "ready") {
        current.keys.padLeft = pad.connected && pad.left;
        current.keys.padRight = pad.connected && pad.right;
      } else {
        current.keys.padLeft = false;
        current.keys.padRight = false;
      }
      if (current.status === "playing" || current.status === "ready") {
        acc += dt;
        while (acc >= STEP) {
          updateGame(current, STEP);
          acc -= STEP;
          if (current.status !== "playing" && current.status !== "ready") {
            acc = 0;
            break;
          }
        }
      } else {
        acc = 0;
      }
      if (now - lastSave > 400) {
        lastSave = now;
        if (current.status !== "game-over" && hasProgress(current)) saveRun(current);
      }
      drawCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawGame(drawCtx, current);
    }
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onLeave);
      window.removeEventListener("beforeunload", onLeave);
      gameRef.current = null;
    };
  }, []);

  useEffect(() => {
    try {
      if (localStorage.getItem(SOUND_KEY) === "0") setSoundOn(false);
      const storedMotion = localStorage.getItem(MOTION_KEY);
      if (storedMotion !== null) setReduceMotion(storedMotion === "1");
      else if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setReduceMotion(true);
      const storedScene = localStorage.getItem(SCENE_KEY);
      if (isSceneId(storedScene)) {
        setScene(storedScene);
        if (gameRef.current) gameRef.current.scene = storedScene;
      }
    } catch {
      // Ignore blocked storage.
    }
  }, []);

  useEffect(() => {
    const current = gameRef.current;
    if (current) {
      current.soundOn = soundOn;
      current.reducedMotion = reduceMotion;
      if (reduceMotion) {
        for (const ball of current.balls) ball.trail = [];
        current.shake = 0;
      }
    }
    if (!wroteSettings.current) {
      wroteSettings.current = true;
      return;
    }
    try {
      localStorage.setItem(SOUND_KEY, soundOn ? "1" : "0");
      localStorage.setItem(MOTION_KEY, reduceMotion ? "1" : "0");
    } catch {
      // Ignore blocked storage.
    }
  }, [soundOn, reduceMotion]);

  function pointToX(clientX: number): number {
    const canvas = canvasRef.current;
    if (!canvas) return W / 2;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return W / 2;
    return clamp(((clientX - rect.left) / rect.width) * W, 0, W);
  }

  function movePaddle(clientX: number): void {
    const g = gameRef.current;
    if (!g || (g.status !== "playing" && g.status !== "ready")) return;
    const half = paddleWidth(g) / 2;
    g.paddle.x = clamp(pointToX(clientX), SIDE + half, W - SIDE - half);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLCanvasElement>) {
    const drag = dragRef.current;
    const g = gameRef.current;
    const canvas = canvasRef.current;
    if (drag && g && canvas && drag.pointerId === event.pointerId) {
      if (g.status !== "playing" && g.status !== "ready") return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0) return;
      const half = paddleWidth(g) / 2;
      g.paddle.x = clamp(
        drag.paddleX + ((event.clientX - drag.startX) / rect.width) * W,
        SIDE + half,
        W - SIDE - half
      );
      return;
    }
    if (event.pointerType === "touch") return;
    movePaddle(event.clientX);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLCanvasElement>) {
    const g = gameRef.current;
    if (!g) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    if (event.pointerType === "touch") {
      const half = paddleWidth(g) / 2;
      g.paddle.x = clamp(g.paddle.x, SIDE + half, W - SIDE - half);
      dragRef.current = { pointerId: event.pointerId, startX: event.clientX, paddleX: g.paddle.x };
      if (g.status === "game-over") setSavedPreview(null);
      primaryAction(g);
      return;
    }
    movePaddle(event.clientX);
    if (g.status === "game-over") setSavedPreview(null);
    primaryAction(g);
  }

  function onPointerEnd(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleNewGame() {
    const g = gameRef.current;
    if (!g) return;
    restartCurrent(g);
    setSavedPreview(null);
    canvasRef.current?.focus({ preventScroll: true });
  }

  function handlePause() {
    const g = gameRef.current;
    if (g) togglePause(g);
  }

  function handlePrimary() {
    const g = gameRef.current;
    if (!g) return;
    if (g.status === "game-over") setSavedPreview(null);
    primaryAction(g);
    canvasRef.current?.focus({ preventScroll: true });
  }

  function handleContinue() {
    const g = gameRef.current;
    if (!g) return;
    const saved = readSavedRun();
    if (!saved) {
      setSavedPreview(null);
      return;
    }
    restoreRun(g, saved);
    setBallSkin(g.ballSkin);
    setPaddleSkin(g.paddleSkin);
    setScene(g.scene);
    setSavedPreview(null);
    canvasRef.current?.focus({ preventScroll: true });
  }

  function handleMode(mode: GameMode) {
    const g = gameRef.current;
    if (!g) return;
    clearSavedRun();
    setSavedPreview(null);
    if (mode === "daily") {
      const date = utcDayKey();
      startRun(g, "daily", dailySeed(date), date, 1);
    } else {
      startRun(g, mode, randomSeed(), null, 1);
    }
    canvasRef.current?.focus({ preventScroll: true });
  }

  async function copy(label: string, text: string) {
    const ok = await copyText(text);
    if (!ok) return;
    setCopied(label);
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(""), 1800);
  }

  function handleCopyLink() {
    const g = gameRef.current;
    if (!g) return;
    void copy("Link copied", boardLink(window.location.href, g.seed, g.level, g.mode));
  }

  function handleCopyResult() {
    const g = gameRef.current;
    if (!g) return;
    const url = boardLink(window.location.href, g.seed, g.level, g.mode);
    void copy(
      "Result copied",
      shareResultText({
        mode: g.mode,
        dailyDate: g.dailyDate,
        score: g.score,
        level: g.level,
        stats: g.stats,
        url,
      })
    );
  }

  function pickBallSkin(value: BallSkin) {
    setBallSkin(value);
    const g = gameRef.current;
    if (g) g.ballSkin = value;
  }

  function pickPaddleSkin(value: PaddleSkin) {
    setPaddleSkin(value);
    const g = gameRef.current;
    if (!g) return;
    g.paddleSkin = value;
    const half = paddleWidth(g) / 2;
    g.paddle.x = clamp(g.paddle.x, SIDE + half, W - SIDE - half);
  }

  function pickScene(value: SceneId) {
    setScene(value);
    const g = gameRef.current;
    if (g) g.scene = value;
    try {
      localStorage.setItem(SCENE_KEY, value);
    } catch {
      // Ignore blocked storage.
    }
  }

  const sceneDef = SCENES[scene];
  const freshStart = ui.score === 0 && ui.lives === 3 && ui.level === 1;
  const modeName = ui.mode === "daily" ? "Daily" : ui.mode === "endless" ? "Endless" : "Classic";
  let title = "";
  let text = "";
  let action = "";
  if (ui.status === "ready") {
    if (freshStart) {
      title =
        ui.mode === "daily" ? "Daily board" : ui.mode === "endless" ? "Endless mode" : "Prism Breakout";
      text =
        ui.mode === "daily"
          ? `Same bricks for everyone on ${ui.dailyDate}. Launch when you are ready.`
          : ui.mode === "endless"
            ? "Every level brings a new random board. How far can you go?"
            : "Move the paddle with the mouse, a finger or the arrow keys. Click or press Space to launch the ball.";
    } else {
      title = `Level ${ui.level}`;
      text = ui.message;
    }
    action = "Launch ball";
  } else if (ui.status === "paused") {
    title = "Paused";
    text = "The game waits for you. Controls, bricks and power-ups are below.";
    action = "Resume";
  } else if (ui.status === "level-clear") {
    title = `Level ${ui.level} cleared!`;
    text = `Score ${ui.score}. The next level brings faster balls and new bricks.`;
    action = "Next level";
  } else if (ui.status === "game-over") {
    title = "Game over";
    text = `${modeName} · Score ${ui.score} · Best ${ui.best} · Reached level ${ui.level}`;
    action = "Play again";
  } else if (ui.status === "victory") {
    title = `All ${LEVEL_COUNT} levels cleared!`;
    text = `Score ${ui.score} · Best ${ui.best}. Endless mode is open: keep your score and play random boards with no end.`;
    action = "Continue endless";
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
        <button type="button" onClick={handleNewGame} className="btn-primary">
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> New game
        </button>
        <button
          type="button"
          onClick={handlePause}
          className="btn-secondary"
          disabled={ui.status !== "playing" && ui.status !== "paused"}
        >
          {ui.status === "paused" ? (
            <Play className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Pause className="h-4 w-4" aria-hidden="true" />
          )}
          {ui.status === "paused" ? "Resume" : "Pause"}
        </button>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {[
            { label: "Mode", value: modeName },
            { label: "Score", value: String(ui.score) },
            { label: "Best", value: String(ui.best) },
            { label: "Lives", value: String(ui.lives) },
            {
              label: "Level",
              value: ui.mode === "endless" ? String(ui.level) : `${ui.level}/${LEVEL_COUNT}`,
            },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-center">
              <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                {stat.label}
              </p>
              <p className="text-sm font-semibold text-slate-900">{stat.value}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="p-3 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Game mode">
            <span className="mr-1 text-xs font-semibold tracking-wider text-slate-500 uppercase">Mode</span>
            {(["classic", "endless", "daily"] as GameMode[]).map((mode) => {
              const label = mode === "daily" ? "Daily board" : mode === "endless" ? "Endless" : "Classic";
              const active = ui.mode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleMode(mode)}
                  aria-pressed={active}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-indigo-500 bg-indigo-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                  }`}
                >
                  {label}
                </button>
              );
            })}
            {ui.mode === "daily" && ui.dailyDate && (
              <span className="ml-1 text-[11px] text-slate-500">
                {ui.dailyDate} · <ResetCountdown label="Next in" />
              </span>
            )}
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSoundOn((value) => !value)}
              aria-pressed={soundOn}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                soundOn
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              Sound: {soundOn ? "On" : "Off"}
            </button>
            <button
              type="button"
              onClick={() => setReduceMotion((value) => !value)}
              aria-pressed={reduceMotion}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                reduceMotion
                  ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              Reduce motion: {reduceMotion ? "On" : "Off"}
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
            >
              {copied === "Link copied" ? "Link copied!" : "Copy board link"}
            </button>
          </div>
        </div>

        <div
          className="relative mx-auto max-w-[880px] rounded-[24px] p-[7px]"
          style={{
            background: `linear-gradient(135deg, ${sceneDef.accent} 0%, #0b1024 34%, #05070f 62%, ${sceneDef.accent2} 100%)`,
            boxShadow: `0 0 0 1px rgba(255,255,255,0.22) inset, 0 16px 44px -16px ${sceneDef.glow}, 0 0 38px -10px ${sceneDef.glow}`,
          }}
        >
          <div className="relative overflow-hidden rounded-[18px] bg-slate-950 ring-1 ring-black/60">
            <canvas
              ref={canvasRef}
              width={W}
              height={H}
              tabIndex={-1}
              onPointerMove={onPointerMove}
              onPointerDown={onPointerDown}
              onPointerUp={onPointerEnd}
              onPointerCancel={onPointerEnd}
              onLostPointerCapture={onPointerEnd}
              aria-label="Breakout game board. Move the paddle with the pointer, a finger drag, the arrow keys or a gamepad. Press Space to launch and P to pause."
              className="block h-auto w-full touch-none outline-none select-none"
            />
            {ui.status !== "playing" && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-2 sm:p-4">
                <div
                  className={`pointer-events-auto max-h-full w-full overflow-y-auto rounded-2xl bg-slate-950/85 px-4 py-4 text-center text-white shadow-2xl ring-1 ring-white/15 backdrop-blur-sm sm:px-6 sm:py-5 ${
                    ui.status === "paused" ? "max-w-xl" : "max-w-md"
                  }`}
                >
                  <p className="text-xl font-semibold tracking-tight">{title}</p>
                  <p className="mt-1.5 text-[13px] leading-6 text-slate-300">{text}</p>
                  {(ui.status === "game-over" || ui.status === "victory") && (
                    <RunSummary stats={ui.stats} />
                  )}
                  {ui.status === "paused" && (
                    <div className="mt-3 max-h-56 overflow-y-auto rounded-xl bg-white/5 p-3 text-[11.5px] leading-5 text-slate-300 ring-1 ring-white/10">
                      <GuideContent />
                    </div>
                  )}
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <button type="button" onClick={handlePrimary} className="btn-primary">
                      {action}
                    </button>
                    {ui.status === "ready" && savedPreview && (
                      <button type="button" onClick={handleContinue} className="btn-secondary">
                        Continue · Level {savedPreview.level} · {savedPreview.score} pts
                      </button>
                    )}
                    {ui.status === "paused" && (
                      <button type="button" onClick={handleNewGame} className="btn-secondary">
                        New game
                      </button>
                    )}
                    {ui.status === "victory" && (
                      <button type="button" onClick={handleNewGame} className="btn-secondary">
                        Play again
                      </button>
                    )}
                    {(ui.status === "game-over" || ui.status === "victory") && (
                      <button type="button" onClick={handleCopyResult} className="btn-secondary">
                        {copied === "Result copied" ? "Result copied!" : "Copy result"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {ui.status === "paused" && (
          <p className="mt-2 text-center text-[11px] text-slate-500">
            {padConnected ? "Press P or Esc, or Start on the controller, to resume." : "Press P or Esc to resume."}
          </p>
        )}
        <p className="mt-2 text-center text-[11px] text-slate-500">
          {padConnected
            ? "Controller ready: stick or D-pad moves the paddle, A or X launches the ball, Start pauses."
            : "On a controller, the stick or D-pad moves the paddle, A or X launches the ball, Start pauses."}
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="label">Ball style</span>
            <select
              value={ballSkin}
              onChange={(event) => pickBallSkin(event.target.value as BallSkin)}
              className="field"
            >
              {(Object.keys(BALL_STYLES) as BallSkin[]).map((id) => (
                <option key={id} value={id}>
                  {BALL_STYLES[id].name} — {BALL_STYLES[id].blurb}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">Paddle style</span>
            <select
              value={paddleSkin}
              onChange={(event) => pickPaddleSkin(event.target.value as PaddleSkin)}
              className="field"
            >
              {(Object.keys(PADDLE_STYLES) as PaddleSkin[]).map((id) => (
                <option key={id} value={id}>
                  {PADDLE_STYLES[id].name} — {PADDLE_STYLES[id].blurb}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">Scene</span>
            <select
              value={scene}
              onChange={(event) => pickScene(event.target.value as SceneId)}
              className="field"
            >
              {(Object.keys(SCENES) as SceneId[]).map((id) => (
                <option key={id} value={id}>
                  {SCENES[id].name} — {SCENES[id].blurb}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-[11.5px] leading-5 text-slate-600 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="font-semibold text-slate-800">Bricks</p>
            <p>Glass 10 · one hit</p>
            <p>Crystal 25 · two hits</p>
            <p>Obsidian 40 · three hits</p>
            <p>Ember 15 · bursts nearby bricks</p>
            <p>Mystery 20 · drops a power-up</p>
          </div>
          <div>
            <p className="font-semibold text-slate-800">More bricks</p>
            <p>Float 30 · two hits, floats around</p>
            <p>Splitter 25 · two hits, splits in two</p>
            <p>Frost 25 · slows the ball for 3s</p>
            <p>Spring 30 · speeds the ball up</p>
            <p>Gold 50 · bonus points</p>
          </div>
          <div>
            <p className="font-semibold text-slate-800">Obstacle bricks</p>
            <p>Steel · never breaks</p>
            <p>Mover 35 · two hits, slides sideways</p>
            <p>Boss 150 · ten hits</p>
            <p className="mt-1 text-slate-500">Pause the game for the full guide.</p>
          </div>
          <div>
            <p className="font-semibold text-slate-800">Power-ups</p>
            <p>M · multiball — two new balls</p>
            <p>W · wide paddle for 14 seconds</p>
            <p>S · slow ball for 10 seconds</p>
            <p>F · fireball burns through bricks for 9 seconds</p>
            <p>+ · extra life &nbsp; C · catch ball for 12 seconds</p>
          </div>
        </div>

        <p
          role="status"
          aria-live="polite"
          className="mt-3 min-h-[1.25rem] text-[12px] text-slate-500"
        >
          {ui.message}
        </p>
      </div>
    </div>
  );
}

export default Breakout;
