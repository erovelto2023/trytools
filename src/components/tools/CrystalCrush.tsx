"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Crown, Maximize2, Minimize2, Pause, Sparkles, X } from "lucide-react";
import { useGamepad, type PadAction } from "@/lib/use-gamepad";
import {
  BOOSTERS,
  BOOSTER_INFO,
  CAMPAIGN_LEVELS,
  COLS,
  EVENT_INFO,
  ROWS,
  crystalDef,
  worldBackground,
  type BoosterId,
} from "@/lib/crystalcrush/content";
import {
  adjacent,
  createGame,
  drainFx,
  hintMove,
  isSwappable,
  objectiveSummary,
  tickTime,
  trySwap,
  useBooster,
} from "@/lib/crystalcrush/engine";
import {
  buildCampaignLevel,
  buildDailyLevel,
  buildEndlessLevel,
  worldForLevel,
} from "@/lib/crystalcrush/levels";
import { utcDayKey } from "@/lib/daily-date";
import { markDailyResult } from "@/lib/daily-status";
import ResetCountdown from "@/components/daily/ResetCountdown";
import {
  applyProgress,
  countClearedLevels,
  countDiscovered,
  countStars,
  defaultProgress,
  keeperLevelFor,
  readProgress,
  writeProgress,
} from "@/lib/crystalcrush/progress";
import {
  clearResume,
  readResume,
  restoreGame,
  serializeGame,
  writeResume,
  type ResumeSave,
} from "@/lib/crystalcrush/snapshot";
import type {
  CrystalCrushProgress,
  FxEvent,
  GameState,
  ProgressUpdate,
} from "@/lib/crystalcrush/types";
import { BoardRenderer } from "./crystalcrush/render";
import { ensureAudio, playSfx, setMasterVolume, setMusic, type SfxName } from "./crystalcrush/audio";
import MapScreen from "./crystalcrush/MapScreen";
import BookScreen from "./crystalcrush/BookScreen";
import SettingsScreen, { type CcSettings } from "./crystalcrush/SettingsScreen";
import MenuScreen, { type ResumeInfo } from "./crystalcrush/MenuScreen";
import { PauseOverlay, ResultOverlay, type ResultInfo } from "./crystalcrush/PlayOverlays";
import { BOOSTER_ICONS, BOOSTER_SHORT, cursorText, describeBoard, fmt } from "./crystalcrush/ui";

/* ------------------------------------------------------------------ */
/* Constants and small helpers                                         */
/* ------------------------------------------------------------------ */

type Screen = "menu" | "map" | "play" | "collection" | "settings";
type PlayKind = "campaign" | "endless" | "daily";

const SETTINGS_KEY = "tt-crystal-crush-settings-v1";
const DEFAULT_SETTINGS: CcSettings = {
  sound: true,
  music: false,
  volume: 0.7,
  reduceMotion: false,
  colorBlind: false,
};

function readSettings(): CcSettings {
  if (typeof window === "undefined") return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const src = JSON.parse(raw) as Partial<CcSettings>;
    return {
      sound: typeof src.sound === "boolean" ? src.sound : DEFAULT_SETTINGS.sound,
      music: typeof src.music === "boolean" ? src.music : DEFAULT_SETTINGS.music,
      volume:
        typeof src.volume === "number" && Number.isFinite(src.volume)
          ? Math.max(0, Math.min(1, src.volume))
          : DEFAULT_SETTINGS.volume,
      reduceMotion: typeof src.reduceMotion === "boolean" ? src.reduceMotion : DEFAULT_SETTINGS.reduceMotion,
      colorBlind: typeof src.colorBlind === "boolean" ? src.colorBlind : DEFAULT_SETTINGS.colorBlind,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function writeSettings(settings: CcSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* Storage may be blocked. Settings still apply for this visit. */
  }
}

function soundForEvents(events: FxEvent[], sfx: (name: SfxName, step?: number) => void): void {
  let matches = 0;
  let special = 0;
  let bombs = 0;
  let novas = 0;
  let chaos = 0;
  let combos = 0;
  let treasure = 0;
  let boss = 0;
  let shuffle = 0;
  let cascade = 1;
  for (const event of events) {
    if (event.type === "score") cascade = Math.max(cascade, event.cascade);
    else if (event.type === "detonate") {
      if (event.kind === "bomb") bombs += 1;
      else if (event.kind === "nova") novas += 1;
      else if (event.kind === "chaos") chaos += 1;
      else special += 1;
    } else if (event.type === "spawn") special += 1;
    else if (event.type === "combo") combos += 1;
    else if (event.type === "clear") matches += 1;
    else if (event.type === "treasure") treasure += 1;
    else if (event.type === "boss") boss += 1;
    else if (event.type === "message" && /shuffl/i.test(event.text)) shuffle += 1;
  }
  if (matches > 0) sfx("match", cascade);
  if (special > 0) sfx("special", cascade);
  if (combos > 0) sfx("special", cascade + 1);
  if (bombs > 0) sfx("bomb");
  if (novas > 0) sfx("nova");
  if (chaos > 0) sfx("chaos");
  if (treasure > 0) sfx("treasure");
  if (boss > 0) sfx("boss");
  if (shuffle > 0) sfx("shuffle");
}

/** The cell closest to the center that holds a crystal the player can move. */
function centerCursor(g: GameState): number {
  let best = 27;
  let bestDist = Infinity;
  for (let i = 0; i < g.board.length; i += 1) {
    if (!isSwappable(g.board[i])) continue;
    const d = Math.abs((i % COLS) - 3.5) + Math.abs(Math.floor(i / COLS) - 3.5);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export default function CrystalCrush() {
  const [mounted, setMounted] = useState(false);
  const [screen, setScreen] = useState<Screen>("menu");
  const [progress, setProgress] = useState<CrystalCrushProgress>(() => defaultProgress());
  const [settings, setSettings] = useState<CcSettings>(() => ({ ...DEFAULT_SETTINGS }));
  const [selectedWorld, setSelectedWorld] = useState(0);
  const [today, setToday] = useState("");
  const [musicWorld, setMusicWorld] = useState(0);

  const [, setSelected] = useState<number | null>(null);
  const [, setHint] = useState<[number, number] | null>(null);
  const [armedBooster, setArmedBooster] = useState<BoosterId | null>(null);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<ResultInfo | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [resumeSave, setResumeSave] = useState<ResumeSave | null>(null);
  const [, setHudTick] = useState(0);
  const [, setBoardSize] = useState(0);

  const progressRef = useRef<CrystalCrushProgress>(progress);
  const settingsRef = useRef<CcSettings>(settings);
  const gameRef = useRef<GameState | null>(null);
  const rendererRef = useRef<BoardRenderer | null>(null);
  const screenRef = useRef<Screen>("menu");
  const playKindRef = useRef<PlayKind>("campaign");
  const dailyDateRef = useRef<string | null>(null);
  const endlessRef = useRef<{ seed: number; depth: number; baseScore: number; baseCollected: Record<number, number> } | null>(
    null
  );
  const endedRef = useRef<GameState | null>(null);
  const selectedRef = useRef<number | null>(null);
  const hintRef = useRef<[number, number] | null>(null);
  const armedRef = useRef<BoosterId | null>(null);
  const pausedRef = useRef(false);
  const dailyLinkRef = useRef(false);
  const cursorRef = useRef<number | null>(null);
  const idleRef = useRef(0);
  const boardSizeRef = useRef(0);
  const endRef = useRef<(g: GameState) => void>(() => {});
  const pointerRef = useRef<{ idx: number; x: number; y: number; id: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardWrapRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const interactRef = useRef<(idx: number) => void>(() => {});
  const togglePauseRef = useRef<() => void>(() => {});

  const sfx = useCallback((name: SfxName, step = 1) => {
    if (settingsRef.current.sound) playSfx(name, step);
  }, []);

  const bump = useCallback(() => setHudTick((v) => v + 1), []);

  /** Draws one frame right now. Keeps the board current between animation frames. */
  const drawNow = useCallback(() => {
    const game = gameRef.current;
    const renderer = rendererRef.current;
    const canvas = canvasRef.current;
    if (!game || !renderer || !canvas) return;
    const cssSize = boardSizeRef.current;
    if (cssSize <= 0) return;
    renderer.settings = {
      reducedMotion: settingsRef.current.reduceMotion,
      colorBlind: settingsRef.current.colorBlind,
    };
    const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
    const px = Math.max(1, Math.round(cssSize * dpr));
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px;
      canvas.height = px;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pausedNow = pausedRef.current || endedRef.current === game;
    const ambient =
      !pausedNow &&
      (renderer.hasAnimation() ||
        selectedRef.current !== null ||
        hintRef.current !== null ||
        armedRef.current !== null ||
        cursorRef.current !== null);
    renderer.draw(ctx, cssSize, {
      selected: selectedRef.current,
      hint: hintRef.current,
      armed: armedRef.current !== null,
      paused: pausedNow,
      now: performance.now(),
      cursor: cursorRef.current,
      ambient,
    });
  }, []);

  const commitProgress = useCallback((next: CrystalCrushProgress) => {
    const safe = writeProgress(next);
    progressRef.current = safe;
    setProgress(safe);
  }, []);

  /** Saves the current run, so a reload can restore it. */
  const persistResume = useCallback(() => {
    const g = gameRef.current;
    if (!g || !rendererRef.current) return;
    if (screenRef.current !== "play" || g.status !== "playing" || endedRef.current === g) return;
    try {
      writeResume({
        v: 1,
        kind: playKindRef.current,
        dailyDate: playKindRef.current === "daily" ? dailyDateRef.current : null,
        endless: playKindRef.current === "endless" ? endlessRef.current : null,
        savedAt: Date.now(),
        game: serializeGame(g),
      });
    } catch {
      /* A save that fails must not stop the game. */
    }
  }, []);

  /* -------------------- game start and end -------------------- */

  const launch = useCallback(
    (g: GameState, kind: PlayKind, dailyDate: string | null = null) => {
      gameRef.current = g;
      playKindRef.current = kind;
      dailyDateRef.current = dailyDate;
      endedRef.current = null;
      if (!rendererRef.current) rendererRef.current = new BoardRenderer();
      rendererRef.current.onInvalidate = drawNow;
      rendererRef.current.settings = {
        reducedMotion: settingsRef.current.reduceMotion,
        colorBlind: settingsRef.current.colorBlind,
      };
      rendererRef.current.reset(g);
      selectedRef.current = null;
      armedRef.current = null;
      hintRef.current = null;
      cursorRef.current = null;
      pausedRef.current = false;
      idleRef.current = 0;
      setSelected(null);
      setArmedBooster(null);
      setHint(null);
      setCursor(null);
      setPaused(false);
      setResult(null);
      setNotice(null);
      setMusicWorld(g.def.world);
      screenRef.current = "play";
      setScreen("play");
      bump();
      persistResume();
    },
    [bump, drawNow, persistResume]
  );

  const handleGameEnd = useCallback(
    (g: GameState) => {
      if (endedRef.current === g) return;
      endedRef.current = g;
      clearResume();
      const kind = playKindRef.current;
      const won = g.status === "won";
      const depth = endlessRef.current?.depth ?? 1;
      const collected = { ...g.stats.collected };
      const specialsMade = { ...g.stats.specialsMade };
      let update: ProgressUpdate;
      if (kind === "campaign") {
        update = applyProgress(progressRef.current, {
          mode: "campaign",
          won,
          level: g.def.number,
          stars: g.stars,
          score: g.score,
          collected,
          specialsMade,
          bossDefeated: g.boss && g.boss.hp <= 0 ? g.boss.id : null,
        });
      } else if (kind === "endless") {
        update = applyProgress(progressRef.current, {
          mode: "endless",
          won,
          level: won ? depth : Math.max(0, depth - 1),
          score: g.score,
          collected,
          specialsMade,
        });
      } else {
        update = applyProgress(progressRef.current, {
          mode: "daily",
          won,
          date: dailyDateRef.current ?? utcDayKey(),
          level: 1,
          stars: g.stars,
          score: g.score,
          collected,
          specialsMade,
        });
      }
      commitProgress(update.progress);
      if (kind === "daily" && (dailyDateRef.current ?? utcDayKey()) === utcDayKey()) {
        markDailyResult("crystal-crush", { ...(won ? { won: true } : {}), score: g.score });
      }
      sfx(won ? "win" : "lose");
      setResult({
        kind,
        won,
        def: g.def,
        score: g.score,
        stars: g.stars,
        update,
        clearedDepth: kind === "endless" && !won ? Math.max(0, depth - 1) : depth,
        timedOut: !won && g.timeLeft === 0,
        collected,
      });
      bump();
    },
    [bump, commitProgress, sfx]
  );

  useEffect(() => {
    endRef.current = handleGameEnd;
  }, [handleGameEnd]);

  const afterAction = useCallback(
    (g: GameState) => {
      const renderer = rendererRef.current;
      if (!renderer) return;
      const events = drainFx(g);
      renderer.sync(g);
      renderer.pushFx(events, g);
      soundForEvents(events, sfx);
      idleRef.current = 0;
      if (hintRef.current) {
        hintRef.current = null;
        setHint(null);
      }
      bump();
      if (g.status !== "playing") endRef.current(g);
      else persistResume();
    },
    [bump, persistResume, sfx]
  );

  const startCampaign = useCallback(
    (level: number) => {
      ensureAudio();
      const def = buildCampaignLevel(level);
      const g = createGame(def, { evolved: progressRef.current.evolved });
      setSelectedWorld(def.world);
      launch(g, "campaign");
    },
    [launch]
  );

  const startDaily = useCallback(() => {
    ensureAudio();
    const date = utcDayKey();
    setToday(date);
    const def = buildDailyLevel(date);
    const g = createGame(def, { evolved: progressRef.current.evolved });
    launch(g, "daily", date);
  }, [launch]);

  const startEndless = useCallback(
    (depth: number, seed: number, baseScore = 0, baseCollected: Record<number, number> = {}) => {
      ensureAudio();
      endlessRef.current = { seed, depth, baseScore, baseCollected };
      const def = buildEndlessLevel(depth, seed);
      const g = createGame(def, {
        evolved: progressRef.current.evolved,
        score: baseScore,
        collected: baseCollected,
      });
      launch(g, "endless");
    },
    [launch]
  );

  const startEndlessRun = useCallback(() => {
    const seed = (Math.floor(Math.random() * 0x7fffffff) + 1) >>> 0;
    startEndless(1, seed, 0, {});
  }, [startEndless]);

  const nextDepth = useCallback(() => {
    const g = gameRef.current;
    const run = endlessRef.current;
    if (!g || !run) return;
    ensureAudio();
    startEndless(run.depth + 1, run.seed, g.score, { ...g.stats.collected });
  }, [startEndless]);

  const retryCurrent = useCallback(() => {
    const kind = playKindRef.current;
    const g = gameRef.current;
    if (kind === "campaign") {
      startCampaign(g?.def.number ?? 1);
    } else if (kind === "daily") {
      startDaily();
    } else {
      const run = endlessRef.current;
      if (run) startEndless(run.depth, run.seed, run.baseScore, { ...run.baseCollected });
      else startEndlessRun();
    }
  }, [startCampaign, startDaily, startEndless, startEndlessRun]);

  const exitPlay = useCallback(() => {
    pausedRef.current = false;
    endedRef.current = null;
    cursorRef.current = null;
    setCursor(null);
    setPaused(false);
    setResult(null);
    setArmedBooster(null);
    setSelected(null);
    armedRef.current = null;
    selectedRef.current = null;
    clearResume();
    if (playKindRef.current === "campaign") {
      screenRef.current = "map";
      setScreen("map");
    } else {
      screenRef.current = "menu";
      setScreen("menu");
    }
  }, []);

  /* -------------------- boosters and board input -------------------- */

  const spendBooster = (id: BoosterId, target?: number): boolean => {
    const g = gameRef.current;
    if (!g || g.status !== "playing" || pausedRef.current) return false;
    const stock = progressRef.current.boosters[id] ?? 0;
    if (stock <= 0) {
      setNotice(`No ${BOOSTER_INFO[id].name} left. Clear levels to earn more.`);
      sfx("invalid");
      return false;
    }
    if (!useBooster(g, id, target)) {
      sfx("invalid");
      setNotice("That booster cannot be used there.");
      return false;
    }
    const next: CrystalCrushProgress = {
      ...progressRef.current,
      boosters: { ...progressRef.current.boosters, [id]: Math.max(0, stock - 1) },
    };
    commitProgress(next);
    sfx(id === "shuffle" ? "shuffle" : "booster");
    afterAction(g);
    return true;
  };

  const onBoosterClick = (id: BoosterId) => {
    ensureAudio();
    const g = gameRef.current;
    if (!g || g.status !== "playing" || pausedRef.current) return;
    const stock = progressRef.current.boosters[id] ?? 0;
    if (stock <= 0) {
      setNotice(`${BOOSTER_INFO[id].name}: none left. Clear levels to earn more.`);
      sfx("invalid");
      return;
    }
    if (BOOSTER_INFO[id].needsTarget) {
      const next = armedRef.current === id ? null : id;
      armedRef.current = next;
      setArmedBooster(next);
      selectedRef.current = null;
      setSelected(null);
      idleRef.current = 0;
      hintRef.current = null;
      setHint(null);
      sfx("click");
      return;
    }
    sfx("click");
    spendBooster(id);
  };

  const interactCell = (idx: number) => {
    const g = gameRef.current;
    const renderer = rendererRef.current;
    if (!g || !renderer || g.status !== "playing" || pausedRef.current) return;
    ensureAudio();
    idleRef.current = 0;
    if (hintRef.current) {
      hintRef.current = null;
      setHint(null);
    }
    if (idx < 0 || idx >= g.board.length) return;

    const armed = armedRef.current;
    if (armed) {
      if (spendBooster(armed, idx)) {
        armedRef.current = null;
        setArmedBooster(null);
      }
      return;
    }

    const board = g.board;
    const sel = selectedRef.current;
    if (sel === null) {
      if (isSwappable(board[idx])) {
        selectedRef.current = idx;
        setSelected(idx);
        sfx("click");
      }
      return;
    }
    if (sel === idx) {
      selectedRef.current = null;
      setSelected(null);
      sfx("click");
      return;
    }
    if (adjacent(sel, idx)) {
      if (!isSwappable(board[idx])) {
        sfx("invalid");
        renderer.addShake(2.5);
        return;
      }
      const res = trySwap(g, sel, idx);
      if (res.ok) {
        selectedRef.current = null;
        setSelected(null);
        sfx("swap");
        afterAction(g);
      } else {
        sfx("invalid");
        renderer.addShake(2.5);
        if (isSwappable(board[idx])) {
          selectedRef.current = idx;
          setSelected(idx);
        } else {
          selectedRef.current = null;
          setSelected(null);
        }
      }
      return;
    }
    if (isSwappable(board[idx])) {
      selectedRef.current = idx;
      setSelected(idx);
      sfx("click");
    } else {
      selectedRef.current = null;
      setSelected(null);
    }
  };
  interactRef.current = interactCell;

  const onCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (cursorRef.current !== null) {
      cursorRef.current = null;
      setCursor(null);
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const size = rect.width || boardSizeRef.current;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const idx = rendererRef.current?.cellAt(x, y, size) ?? -1;
    pointerRef.current = { idx, x, y, id: e.pointerId };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* Some browsers do not allow capture here. */
    }
  };

  const onCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const start = pointerRef.current;
    pointerRef.current = null;
    if (!start || start.id !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const size = rect.width || boardSizeRef.current;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const idx = rendererRef.current?.cellAt(x, y, size) ?? -1;
    const dx = x - start.x;
    const dy = y - start.y;
    const dist = Math.hypot(dx, dy);
    const g = gameRef.current;
    if (dist > Math.max(12, size * 0.035) && start.idx >= 0 && g && g.status === "playing" && !armedRef.current) {
      // Snap the drag to the side the finger moved toward, even on a diagonal drag.
      const row = Math.floor(start.idx / COLS);
      const col = start.idx % COLS;
      let target = -1;
      if (Math.abs(dx) >= Math.abs(dy)) {
        const nextCol = col + (dx > 0 ? 1 : -1);
        if (nextCol >= 0 && nextCol < COLS) target = row * COLS + nextCol;
      } else {
        const nextRow = row + (dy > 0 ? 1 : -1);
        if (nextRow >= 0 && nextRow < ROWS) target = nextRow * COLS + col;
      }
      if (target >= 0 && adjacent(start.idx, target)) {
        selectedRef.current = start.idx;
        interactCell(target);
        return;
      }
    }
    interactCell(idx);
  };

  const onCanvasPointerCancel = () => {
    pointerRef.current = null;
  };

  const onCanvasFocus = (e: React.FocusEvent<HTMLCanvasElement>) => {
    if (cursorRef.current !== null) return;
    let visible = true;
    try {
      visible = e.currentTarget.matches(":focus-visible");
    } catch {
      /* Older browsers do not know :focus-visible. */
    }
    const g = gameRef.current;
    if (!visible || !g || g.status !== "playing") return;
    const idx = centerCursor(g);
    cursorRef.current = idx;
    setCursor(idx);
  };

  const onCanvasBlur = () => {
    if (cursorRef.current === null) return;
    cursorRef.current = null;
    setCursor(null);
  };

  /* -------------------- resume -------------------- */

  const resumeRun = () => {
    const save = resumeSave;
    if (!save) return;
    const g = restoreGame(save.game);
    if (!g) {
      clearResume();
      setResumeSave(null);
      setNotice("That saved run is no longer valid.");
      return;
    }
    ensureAudio();
    endlessRef.current = save.kind === "endless" ? save.endless : null;
    launch(g, save.kind, save.dailyDate);
    setResumeSave(null);
    setNotice("Your run is restored.");
  };

  const discardResume = () => {
    clearResume();
    setResumeSave(null);
    sfx("click");
  };

  /* -------------------- menu actions and settings -------------------- */

  const openCampaignMap = () => {
    ensureAudio();
    sfx("click");
    setSelectedWorld(worldForLevel(progressRef.current.unlocked));
    screenRef.current = "map";
    setScreen("map");
  };

  const goMenu = () => {
    sfx("click");
    screenRef.current = "menu";
    setScreen("menu");
  };

  const openScreen = (next: Screen) => {
    ensureAudio();
    sfx("click");
    if (next === "map") {
      setSelectedWorld(worldForLevel(progressRef.current.unlocked));
    }
    screenRef.current = next;
    setScreen(next);
  };

  const updateSettings = (patch: Partial<CcSettings>) => {
    const next = { ...settingsRef.current, ...patch };
    settingsRef.current = next;
    setSettings(next);
    writeSettings(next);
    setMasterVolume(next.volume);
    if (patch.sound === true) {
      ensureAudio();
      playSfx("click");
    }
    if (patch.music === true) ensureAudio();
  };

  const testSound = () => {
    ensureAudio();
    setMasterVolume(settingsRef.current.volume);
    playSfx("match");
  };

  const resetProgress = () => {
    commitProgress(defaultProgress());
    clearResume();
    setResumeSave(null);
    setNotice("Progress reset. Your journey starts again.");
    ensureAudio();
    sfx("click");
  };

  const togglePause = () => {
    const g = gameRef.current;
    if (!g || g.status !== "playing" || endedRef.current === g) return;
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
    persistResume();
    sfx("click");
  };
  togglePauseRef.current = togglePause;

  /* -------------------------- gamepad controls -------------------------- */

  // D-pad or left stick moves the cursor tile by tile. A selects or swaps
  // (and presses the main button on the pause and result cards). B cancels
  // the booster, the selection or the cursor. Start pauses and resumes.
  const { padConnected } = useGamepad((action: PadAction) => {
    if (screenRef.current !== "play") return;
    const g = gameRef.current;
    if (!g) return;
    if (result) {
      if (action !== "confirm") return;
      ensureAudio();
      sfx("click");
      if (result.kind === "campaign") {
        if (!result.won) retryCurrent();
        else if (result.def.number < CAMPAIGN_LEVELS) startCampaign(result.def.number + 1);
      } else if (result.kind === "endless") {
        if (result.won) nextDepth();
        else startEndlessRun();
      } else {
        retryCurrent();
      }
      return;
    }
    const active = g.status === "playing" && endedRef.current !== g;
    if (action === "start") {
      if (active) togglePauseRef.current();
      return;
    }
    if (pausedRef.current) {
      if (active && action === "confirm") togglePauseRef.current();
      return;
    }
    if (!active) return;
    if (action === "left" || action === "right" || action === "up" || action === "down") {
      const cur = cursorRef.current ?? centerCursor(g);
      const col = cur % COLS;
      const row = Math.floor(cur / COLS);
      let next = cur;
      if (cursorRef.current !== null) {
        if (action === "left" && col > 0) next = cur - 1;
        else if (action === "right" && col < COLS - 1) next = cur + 1;
        else if (action === "up" && row > 0) next = cur - COLS;
        else if (action === "down" && row < ROWS - 1) next = cur + COLS;
      }
      cursorRef.current = next;
      setCursor(next);
      idleRef.current = 0;
      sfx("click");
      return;
    }
    if (action === "confirm") {
      if (cursorRef.current === null) {
        const next = centerCursor(g);
        cursorRef.current = next;
        setCursor(next);
        idleRef.current = 0;
        sfx("click");
        return;
      }
      interactRef.current(cursorRef.current);
      return;
    }
    if (action === "back") {
      if (armedRef.current !== null) {
        armedRef.current = null;
        setArmedBooster(null);
        sfx("click");
      } else if (selectedRef.current !== null) {
        selectedRef.current = null;
        setSelected(null);
        sfx("click");
      } else if (cursorRef.current !== null) {
        cursorRef.current = null;
        setCursor(null);
        sfx("click");
      }
    }
  });

  const toggleFullscreen = () => {
    const el = rootRef.current;
    if (!el) return;
    sfx("click");
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    } else if (el.requestFullscreen) {
      void el.requestFullscreen().catch(() => setNotice("Fullscreen is not available in this browser."));
    } else {
      setNotice("Fullscreen is not available in this browser.");
    }
  };

  /* -------------------- effects -------------------- */

  useEffect(() => {
    const loadedProgress = readProgress();
    progressRef.current = loadedProgress;
    setProgress(loadedProgress);
    const loadedSettings = readSettings();
    settingsRef.current = loadedSettings;
    setSettings(loadedSettings);
    setMasterVolume(loadedSettings.volume);
    if (!rendererRef.current) rendererRef.current = new BoardRenderer();
    rendererRef.current.onInvalidate = drawNow;
    rendererRef.current.settings = {
      reducedMotion: loadedSettings.reduceMotion,
      colorBlind: loadedSettings.colorBlind,
    };
    const savedResume = readResume();
    setResumeSave(savedResume);
    setToday(utcDayKey());
    setSelectedWorld(worldForLevel(loadedProgress.unlocked));
    setMounted(true);
  }, [drawNow]);

  /* A link with ?mode=daily starts today's daily challenge at once. */
  useEffect(() => {
    if (dailyLinkRef.current || !mounted) return;
    if (new URLSearchParams(window.location.search).get("mode") !== "daily") return;
    dailyLinkRef.current = true;
    startDaily();
  }, [mounted, startDaily]);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    if (!rendererRef.current) return;
    rendererRef.current.settings = {
      reducedMotion: settings.reduceMotion,
      colorBlind: settings.colorBlind,
    };
  }, [settings.reduceMotion, settings.colorBlind]);

  useEffect(() => {
    if (!settings.music) {
      setMusic(false);
      return;
    }
    ensureAudio();
    const apply = () => {
      if (document.hidden) setMusic(false);
      else {
        ensureAudio();
        setMusic(true, musicWorld);
      }
    };
    apply();
    document.addEventListener("visibilitychange", apply);
    return () => {
      document.removeEventListener("visibilitychange", apply);
      setMusic(false);
    };
  }, [settings.music, musicWorld]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2600);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screenRef.current !== "play") return;
      const g = gameRef.current;
      const active = Boolean(g && g.status === "playing" && endedRef.current !== g);
      if (e.key === "Escape" || e.key === "p" || e.key === "P") {
        if (!active) return;
        e.preventDefault();
        togglePauseRef.current();
        return;
      }
      if (!active || pausedRef.current) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
      const limits: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS };
      if (e.key in limits) {
        e.preventDefault();
        const cur = cursorRef.current ?? centerCursor(g!);
        const col = cur % COLS;
        const row = Math.floor(cur / COLS);
        let next = cur;
        if (cursorRef.current !== null) {
          if ((e.key === "ArrowLeft" && col > 0) || (e.key === "ArrowRight" && col < COLS - 1)) next = cur + limits[e.key];
          else if ((e.key === "ArrowUp" && row > 0) || (e.key === "ArrowDown" && row < ROWS - 1)) next = cur + limits[e.key];
        }
        cursorRef.current = next;
        setCursor(next);
        sfx("click");
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        if (tag === "BUTTON" || tag === "A" || cursorRef.current === null) return;
        e.preventDefault();
        interactRef.current(cursorRef.current);
      }
    };
    const onVisibility = () => {
      if (!document.hidden) return;
      persistResume();
      if (screenRef.current === "play" && gameRef.current?.status === "playing") {
        pausedRef.current = true;
        setPaused(true);
      }
    };
    const onPageHide = () => persistResume();
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [persistResume, sfx]);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    onChange();
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    if (screen !== "play") return;
    const el = boardWrapRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const size = Math.max(180, Math.floor(Math.min(rect.width, rect.height)));
      boardSizeRef.current = size;
      setBoardSize(size);
      drawNow();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [screen, drawNow]);

  useEffect(() => {
    if (screen !== "play") return;
    let raf = 0;
    let last = performance.now();
    let hudClock = 0;
    let saveClock = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const g = gameRef.current;
      const renderer = rendererRef.current;
      const canvas = canvasRef.current;
      if (!g || !renderer || !canvas) return;
      const isPaused = pausedRef.current || endedRef.current === g;

      if (g.status === "playing" && !isPaused) {
        if (g.timeLeft >= 0) {
          tickTime(g, dt);
          if (g.status !== "playing") endRef.current(g);
        }
        if (
          selectedRef.current === null &&
          armedRef.current === null &&
          hintRef.current === null &&
          cursorRef.current === null &&
          idleRef.current >= 0
        ) {
          idleRef.current += dt;
          if (idleRef.current > 6) {
            const move = hintMove(g);
            idleRef.current = -1;
            if (move) {
              hintRef.current = move;
              setHint(move);
            }
          }
        }
        saveClock += dt;
        if (saveClock > 3) {
          saveClock = 0;
          persistResume();
        }
      }
      if (!isPaused) renderer.update(dt);
      // Draw only while something moves. A calm board costs almost nothing.
      const ambient =
        !isPaused &&
        (renderer.hasAnimation() ||
          selectedRef.current !== null ||
          hintRef.current !== null ||
          armedRef.current !== null ||
          cursorRef.current !== null);
      if (ambient) drawNow();
      if (g.timeLeft >= 0 || g.timeFrozen > 0) {
        hudClock += dt;
        if (hudClock > 0.15) {
          hudClock = 0;
          bump();
        }
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [screen, bump, drawNow, persistResume]);

  useEffect(() => {
    drawNow();
  });

  /* -------------------- derived view data -------------------- */

  const g = screen === "play" ? gameRef.current : null;
  const summary = g ? objectiveSummary(g) : null;
  const keeper = useMemo(() => keeperLevelFor(progress.xp), [progress.xp]);
  const totalStars = useMemo(() => countStars(progress), [progress]);
  const clearedLevels = useMemo(() => countClearedLevels(progress), [progress]);
  const discoveredCount = useMemo(() => countDiscovered(progress), [progress]);
  const nextCampaignLevel = Math.min(CAMPAIGN_LEVELS, Math.max(1, progress.unlocked));
  const resumeInfo: ResumeInfo | null = useMemo(() => {
    if (!resumeSave) return null;
    const saved = restoreGame(resumeSave.game);
    if (!saved) return null;
    const title =
      resumeSave.kind === "campaign"
        ? `Level ${saved.def.number} · ${saved.def.worldName}`
        : resumeSave.kind === "endless"
          ? `Infinite Crush · Depth ${saved.def.number}`
          : `Daily Challenge · ${resumeSave.dailyDate ?? ""}`;
    const limit =
      saved.movesLeft >= 0
        ? `${saved.movesLeft} moves left`
        : `${Math.ceil(Math.max(0, saved.timeLeft))} seconds left`;
    return { kind: resumeSave.kind, title, detail: `Score ${fmt(saved.score)} · ${limit}` };
  }, [resumeSave]);
  const modeTitle = g
    ? g.def.mode === "campaign"
      ? `Level ${g.def.number}`
      : g.def.mode === "endless"
        ? `Depth ${g.def.number}`
        : "Daily Challenge"
    : "";
  const goalItems = summary?.items ?? [];
  const goalHave = goalItems.reduce((sum, item) => sum + Math.min(item.have, item.need), 0);
  const goalNeed = goalItems.reduce((sum, item) => sum + item.need, 0);
  const goalPct = goalNeed > 0 ? Math.min(100, Math.round((goalHave / goalNeed) * 100)) : 0;
  const statusText = g
    ? cursor !== null
      ? cursorText(g, cursor, selectedRef.current)
      : selectedRef.current !== null
        ? `Selected. ${cursorText(g, selectedRef.current, null)}`
        : ""
    : "";
  const boardLabel = g && summary
    ? `Crystal Crush board. ${modeTitle}. ${summary.title}. ${summary.detail}${
        cursor !== null ? ` Cursor ${cursorText(g, cursor, null)}` : ""
      }`
    : "Crystal Crush board";
  const playingWorld = g ? g.def.world : null;

  return (
    <div
      ref={rootRef}
      className={`cc-root ${settings.reduceMotion ? "cc-reduced" : ""}${playingWorld !== null ? " cc-in-play" : ""}`}
      style={
        playingWorld !== null
          ? {
              backgroundImage: `linear-gradient(180deg, rgba(6, 9, 22, 0.8), rgba(5, 8, 18, 0.92)), url(${worldBackground(
                playingWorld
              )})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : undefined
      }
    >
      {!mounted ? (
        <div className="grid min-h-[560px] place-items-center text-sm text-slate-400">Loading Crystal Crush…</div>
      ) : screen === "menu" ? (
        <MenuScreen
          progress={progress}
          settings={settings}
          today={today}
          keeperLevel={keeper.level}
          keeperTitle={keeper.title}
          keeperCurrent={keeper.current}
          keeperNext={keeper.next}
          keeperProgress={keeper.progress}
          totalStars={totalStars}
          clearedLevels={clearedLevels}
          discoveredCount={discoveredCount}
          nextCampaignLevel={nextCampaignLevel}
          resume={resumeInfo}
          onOpenCampaignMap={openCampaignMap}
          onOpenScreen={openScreen}
          onToggleSound={() => updateSettings({ sound: !settings.sound })}
          onToggleMusic={() => updateSettings({ music: !settings.music })}
          onStartEndless={() => {
            ensureAudio();
            sfx("click");
            startEndlessRun();
          }}
          onStartDaily={() => {
            ensureAudio();
            sfx("click");
            startDaily();
          }}
          onResume={resumeRun}
          onDiscardResume={discardResume}
        />
      ) : screen === "map" ? (
        <MapScreen
          progress={progress}
          world={selectedWorld}
          onWorld={(world) => {
            sfx("click");
            setSelectedWorld(world);
          }}
          onPlay={(level) => {
            sfx("click");
            startCampaign(level);
          }}
          onBack={goMenu}
          onNotice={setNotice}
        />
      ) : screen === "collection" ? (
        <BookScreen progress={progress} onBack={goMenu} />
      ) : screen === "settings" ? (
        <SettingsScreen
          settings={settings}
          onChange={updateSettings}
          onBack={goMenu}
          onReset={resetProgress}
          onTestSound={testSound}
        />
      ) : g && summary ? (
        <div className="cc-screen max-w-[700px] !px-3 !py-4 sm:!px-5 sm:!py-5">
          <p id="cc-board-help" className="sr-only">
            Use the arrow keys to move the cursor. Press Enter to select a crystal or swap two crystals. Swipe or tap
            with touch or mouse. On a gamepad, the D-pad or left stick moves the cursor, A selects or swaps, B cancels
            and Start pauses.
          </p>
          <p id="cc-board-desc" className="sr-only">
            {describeBoard(g)}
          </p>
          <p id="cc-board-status" className="sr-only" role="status" aria-live="polite">
            {statusText}
          </p>

          <div className="flex items-center gap-2 sm:gap-3">
            <button type="button" className="cc-icon-btn" onClick={exitPlay} aria-label="Leave the board">
              <ArrowLeft size={18} />
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[10px] font-bold uppercase tracking-[0.2em] text-violet-200">
                {g.def.mode === "campaign"
                  ? `World ${g.def.world + 1} · ${g.def.worldName}`
                  : g.def.mode === "endless"
                    ? "Infinite Crush"
                    : (
                      <>
                        Daily Challenge · {dailyDateRef.current ?? today} ·{" "}
                        <ResetCountdown label="Next in" />
                      </>
                    )}
              </p>
              <h1 className="truncate text-base font-extrabold text-white sm:text-lg">{modeTitle}</h1>
            </div>
            <div className="shrink-0 text-right sm:min-w-[72px]">
              <p className="whitespace-nowrap text-[9px] font-bold uppercase tracking-[0.2em] text-slate-300">Score</p>
              <p className="text-base font-black leading-tight tabular-nums text-white sm:text-lg">{fmt(g.score)}</p>
            </div>
            <div
              className={`shrink-0 whitespace-nowrap rounded-xl border px-2.5 py-1 text-right sm:min-w-[62px] ${
                g.movesLeft >= 0
                  ? g.movesLeft <= 3
                    ? "border-rose-400/60 bg-rose-500/25"
                    : "border-white/20 bg-slate-950/55"
                  : g.timeLeft <= 10
                    ? "border-rose-400/60 bg-rose-500/25"
                    : "border-white/20 bg-slate-950/55"
              }`}
            >
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-300">
                {g.movesLeft >= 0 ? "Moves" : "Time"}
              </p>
              <p className="text-base font-black tabular-nums text-white sm:text-lg">
                {g.movesLeft >= 0 ? g.movesLeft : `${Math.ceil(Math.max(0, g.timeLeft))}s`}
              </p>
            </div>
            <button
              type="button"
              className="cc-icon-btn"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            >
              {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </button>
            <button type="button" className="cc-icon-btn" onClick={togglePause} aria-label="Pause game">
              <Pause size={18} />
            </button>
          </div>

          {g.timeFrozen > 0 ? (
            <p className="mt-2 rounded-xl border border-sky-300/40 bg-sky-400/15 px-3 py-1.5 text-center text-[11px] font-bold text-sky-50">
              Time is frozen for {Math.ceil(g.timeFrozen)} more seconds
            </p>
          ) : null}

          <div className="mt-2.5 flex flex-col gap-2">
            <div className="cc-panel flex flex-col gap-2 px-3 py-2 !rounded-2xl sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-3 sm:px-4 sm:py-2.5">
              <div className="min-w-0 sm:min-w-[200px] sm:flex-1">
                <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-violet-200 sm:text-[10px]">
                  Goal · {summary.title}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-200 sm:text-xs">{summary.detail}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0 sm:justify-end">
                {summary.items.map((item, i) => {
                  const done = item.have >= item.need;
                  const crystal = item.color !== null ? crystalDef(item.color) : null;
                  return (
                    <span
                      key={i}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-extrabold tabular-nums ${
                        done
                          ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-100"
                          : "border-white/20 bg-slate-950/45 text-white"
                      }`}
                    >
                      {crystal ? (
                        <span
                          className="h-3.5 w-3.5 shrink-0"
                          style={{
                            background: crystal.hex,
                            clipPath: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
                          }}
                        />
                      ) : null}
                      {item.label} {fmt(item.have)} / {fmt(item.need)}
                    </span>
                  );
                })}
              </div>
              <div className="w-full sm:basis-full">
                <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-[0.18em] text-amber-200">
                  <span>
                    {g.objective.type === "score" ? `Target: ${fmt(g.objective.scoreTarget)}` : "Goal progress"}
                  </span>
                  <span>{goalPct}%</span>
                </div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full border border-white/15 bg-black/45">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${goalPct}%`,
                      background: "linear-gradient(90deg, #fbbf24, #fb7185 55%, #c084fc)",
                    }}
                  />
                </div>
              </div>
            </div>

            {g.boss ? (
              <div className="cc-panel px-3 py-2 !rounded-2xl">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1.5 font-black uppercase tracking-wider text-rose-200">
                    <Crown size={14} /> {g.boss.name}
                  </span>
                  <span className="font-bold tabular-nums text-slate-300">
                    {fmt(Math.max(0, g.boss.hp))} / {fmt(g.boss.maxHp)} HP
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(0, Math.min(100, (g.boss.hp / g.boss.maxHp) * 100))}%`,
                      background: "linear-gradient(90deg, #fb7185, #f59e0b)",
                    }}
                  />
                </div>
                <p className="mt-1 text-[10px] text-slate-400">{g.boss.mechanic}</p>
              </div>
            ) : null}

            {g.def.event ? (
              <div className="flex items-center gap-2 rounded-2xl border border-amber-300/30 bg-amber-400/10 px-3 py-1.5 text-[11px] text-amber-100">
                <Sparkles size={13} className="shrink-0 text-amber-300" />
                <span>
                  <strong className="font-black tracking-wide">{EVENT_INFO[g.def.event].name}</strong> ·{" "}
                  {EVENT_INFO[g.def.event].desc}
                </span>
              </div>
            ) : null}
          </div>

          <div className="cc-board-wrap mt-3" ref={boardWrapRef}>
            <canvas
              ref={canvasRef}
              className="cc-canvas"
              role="img"
              tabIndex={0}
              aria-label={boardLabel}
              aria-describedby="cc-board-help cc-board-desc"
              onPointerDown={onCanvasPointerDown}
              onPointerUp={onCanvasPointerUp}
              onPointerCancel={onCanvasPointerCancel}
              onFocus={onCanvasFocus}
              onBlur={onCanvasBlur}
              onContextMenu={(e) => e.preventDefault()}
            />

            {armedBooster && !result && !paused ? (
              <div className="pointer-events-none absolute left-1/2 top-3 z-10 w-max max-w-[92%] -translate-x-1/2">
                <div className="flex items-center gap-2 rounded-full border border-violet-300/50 bg-slate-950/85 px-3 py-1.5 text-[11px] font-bold text-violet-100 shadow-lg backdrop-blur">
                  {(() => {
                    const Icon = BOOSTER_ICONS[armedBooster];
                    return <Icon size={14} />;
                  })()}
                  <span className="truncate">Tap a cell: {BOOSTER_INFO[armedBooster].name}</span>
                  <button
                    type="button"
                    className="pointer-events-auto ml-1 rounded-full p-0.5 text-slate-300 hover:text-white"
                    aria-label="Cancel booster"
                    onClick={() => {
                      armedRef.current = null;
                      setArmedBooster(null);
                      sfx("click");
                    }}
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            ) : null}

            {paused && !result ? (
              <PauseOverlay
                modeTitle={modeTitle}
                endless={g.def.mode === "endless"}
                onResume={togglePause}
                onRestart={() => {
                  ensureAudio();
                  sfx("click");
                  retryCurrent();
                }}
                onLeave={() => {
                  sfx("click");
                  exitPlay();
                }}
              />
            ) : null}

            {result ? (
              <ResultOverlay
                result={result}
                dateKey={dailyDateRef.current ?? today}
                onNextLevel={() => {
                  sfx("click");
                  startCampaign(result.def.number + 1);
                }}
                onReplay={() => {
                  sfx("click");
                  startCampaign(result.def.number);
                }}
                onRetry={() => {
                  sfx("click");
                  retryCurrent();
                }}
                onExit={() => {
                  sfx("click");
                  exitPlay();
                }}
                onNextDepth={() => {
                  sfx("click");
                  nextDepth();
                }}
                onNewRun={() => {
                  sfx("click");
                  startEndlessRun();
                }}
              />
            ) : null}
          </div>

          <div className="mt-3">
            <div className="flex items-center justify-between gap-2 px-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-300">
              <span>Boosters</span>
              <span className="truncate normal-case tracking-normal text-slate-300">
                {armedBooster
                  ? `${BOOSTER_INFO[armedBooster].name}: tap a cell`
                  : "Boosters do not cost moves."}
              </span>
            </div>
            <div className="mt-1.5 grid grid-cols-5 gap-1.5 sm:grid-cols-9">
              {BOOSTERS.map((booster) => {
                const Icon = BOOSTER_ICONS[booster.id];
                const count = progress.boosters[booster.id] ?? 0;
                const armed = armedBooster === booster.id;
                const disabled = count <= 0 || g.status !== "playing" || result !== null;
                return (
                  <button
                    key={booster.id}
                    type="button"
                    title={`${booster.name}: ${booster.desc}`}
                    aria-label={`${booster.name}, ${count} left. ${booster.desc}`}
                    aria-pressed={armed}
                    disabled={disabled}
                    onClick={() => onBoosterClick(booster.id)}
                    className={`relative flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[9px] font-bold leading-none transition ${
                      armed
                        ? "border-violet-300 bg-violet-500/30 text-white shadow-[0_0_18px_-4px_#a78bfa]"
                        : "border-white/15 bg-slate-950/55 text-slate-100 hover:bg-slate-800/70"
                    } ${disabled ? "cursor-not-allowed opacity-40" : "cursor-pointer"}`}
                  >
                    <Icon size={17} />
                    <span className="whitespace-nowrap">{BOOSTER_SHORT[booster.id]}</span>
                    <span
                      className={`absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[9px] font-black ${
                        armed ? "bg-violet-400 text-slate-900" : "bg-slate-950/90 text-white ring-1 ring-white/20"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
            {padConnected ? (
              <p className="mt-2 text-center text-[10px] leading-snug text-slate-300">
                Gamepad: D-pad or left stick moves the cursor. A selects or swaps. B cancels. Start pauses.
              </p>
            ) : null}
            {g.def.boss ? (
              <p className="mt-2 text-center text-[11px] text-slate-200">
                Match crystals next to {g.def.boss.name} or use specials to deal more damage.
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="grid min-h-[560px] place-items-center text-sm text-slate-400">
          <button type="button" className="cc-btn" onClick={goMenu}>
            Back to menu
          </button>
        </div>
      )}
      {notice ? (
        <div className="cc-toast" role="status">
          {notice}
        </div>
      ) : null}
    </div>
  );
}
