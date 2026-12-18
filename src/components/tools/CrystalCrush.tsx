"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bomb,
  BookOpen,
  CalendarDays,
  Crown,
  Flame,
  Hammer,
  Infinity as InfinityIcon,
  MoveHorizontal,
  MoveVertical,
  Music,
  Pause,
  Play,
  PlusCircle,
  RotateCcw,
  Settings as SettingsIcon,
  Shuffle,
  Sparkles,
  Star,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  BOOSTERS,
  BOOSTER_INFO,
  CAMPAIGN_LEVELS,
  COLLECTION,
  CRYSTALS,
  EVENTS,
  EVENT_INFO,
  crystalDef,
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
  todayKey,
  worldForLevel,
} from "@/lib/crystalcrush/levels";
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
import type {
  CrystalCrushProgress,
  FxEvent,
  GameState,
  LevelDef,
  ProgressUpdate,
} from "@/lib/crystalcrush/types";
import { BoardRenderer } from "./crystalcrush/render";
import { ensureAudio, playSfx, setMasterVolume, setMusic, type SfxName } from "./crystalcrush/audio";
import MapScreen from "./crystalcrush/MapScreen";
import BookScreen from "./crystalcrush/BookScreen";
import SettingsScreen, { type CcSettings } from "./crystalcrush/SettingsScreen";

/* ------------------------------------------------------------------ */
/* Constants and small helpers                                         */
/* ------------------------------------------------------------------ */

type Screen = "menu" | "map" | "play" | "collection" | "settings";
type PlayKind = "campaign" | "endless" | "daily";

type ResultInfo = {
  kind: PlayKind;
  won: boolean;
  def: LevelDef;
  score: number;
  stars: number;
  update: ProgressUpdate;
  clearedDepth: number;
  timedOut: boolean;
  collected: Record<number, number>;
};

type EndlessRun = {
  seed: number;
  depth: number;
  baseScore: number;
  baseCollected: Record<number, number>;
};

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

const BOOSTER_ICONS: Record<BoosterId, LucideIcon> = {
  hammer: Hammer,
  row: MoveHorizontal,
  column: MoveVertical,
  bomb: Bomb,
  rainbow: Wand2,
  collector: Sparkles,
  shuffle: Shuffle,
  moves: PlusCircle,
  time: Timer,
};

const BOOSTER_SHORT: Record<BoosterId, string> = {
  hammer: "Hammer",
  row: "Row",
  column: "Column",
  bomb: "Bomb",
  rainbow: "Rainbow",
  collector: "Collector",
  shuffle: "Shuffle",
  moves: "+5 Moves",
  time: "Freeze",
};

const fmt = (n: number): string => Math.max(0, Math.floor(n)).toLocaleString("en-US");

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
  const [, setHudTick] = useState(0);
  const [, setBoardSize] = useState(0);

  const progressRef = useRef<CrystalCrushProgress>(progress);
  const settingsRef = useRef<CcSettings>(settings);
  const gameRef = useRef<GameState | null>(null);
  const rendererRef = useRef<BoardRenderer | null>(null);
  const screenRef = useRef<Screen>("menu");
  const playKindRef = useRef<PlayKind>("campaign");
  const dailyDateRef = useRef<string | null>(null);
  const endlessRef = useRef<EndlessRun | null>(null);
  const endedRef = useRef<GameState | null>(null);
  const selectedRef = useRef<number | null>(null);
  const hintRef = useRef<[number, number] | null>(null);
  const armedRef = useRef<BoosterId | null>(null);
  const pausedRef = useRef(false);
  const idleRef = useRef(0);
  const boardSizeRef = useRef(0);
  const endRef = useRef<(g: GameState) => void>(() => {});
  const pointerRef = useRef<{ idx: number; x: number; y: number; id: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardWrapRef = useRef<HTMLDivElement | null>(null);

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
    const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
    const px = Math.max(1, Math.round(cssSize * dpr));
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px;
      canvas.height = px;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderer.draw(ctx, cssSize, {
      selected: selectedRef.current,
      hint: hintRef.current,
      armed: armedRef.current !== null,
      paused: pausedRef.current,
      now: performance.now(),
    });
  }, []);

  const commitProgress = useCallback((next: CrystalCrushProgress) => {
    const safe = writeProgress(next);
    progressRef.current = safe;
    setProgress(safe);
  }, []);

  /* -------------------- game start and end -------------------- */

  const launch = useCallback((g: GameState, kind: PlayKind, dailyDate: string | null = null) => {
    gameRef.current = g;
    playKindRef.current = kind;
    dailyDateRef.current = dailyDate;
    endedRef.current = null;
    if (!rendererRef.current) rendererRef.current = new BoardRenderer();
    rendererRef.current.settings = {
      reducedMotion: settingsRef.current.reduceMotion,
      colorBlind: settingsRef.current.colorBlind,
    };
    rendererRef.current.reset(g);
    selectedRef.current = null;
    armedRef.current = null;
    hintRef.current = null;
    pausedRef.current = false;
    idleRef.current = 0;
    setSelected(null);
    setArmedBooster(null);
    setHint(null);
    setPaused(false);
    setResult(null);
    setNotice(null);
    setMusicWorld(g.def.world);
    screenRef.current = "play";
    setScreen("play");
    bump();
  }, [bump]);

  const handleGameEnd = useCallback((g: GameState) => {
    if (endedRef.current === g) return;
    endedRef.current = g;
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
        date: dailyDateRef.current ?? todayKey(),
        level: 1,
        stars: g.stars,
        score: g.score,
        collected,
        specialsMade,
      });
    }
    commitProgress(update.progress);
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
  }, [bump, commitProgress, sfx]);

  useEffect(() => {
    endRef.current = handleGameEnd;
  }, [handleGameEnd]);

  const afterAction = useCallback((g: GameState) => {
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
  }, [bump, sfx]);

  const startCampaign = useCallback((level: number) => {
    ensureAudio();
    const def = buildCampaignLevel(level);
    const g = createGame(def, { evolved: progressRef.current.evolved });
    setSelectedWorld(def.world);
    launch(g, "campaign");
  }, [launch]);

  const startDaily = useCallback(() => {
    ensureAudio();
    const date = todayKey();
    setToday(date);
    const def = buildDailyLevel(date);
    const g = createGame(def, { evolved: progressRef.current.evolved });
    launch(g, "daily", date);
  }, [launch]);

  const startEndless = useCallback((depth: number, seed: number, baseScore = 0, baseCollected: Record<number, number> = {}) => {
    ensureAudio();
    endlessRef.current = { seed, depth, baseScore, baseCollected };
    const def = buildEndlessLevel(depth, seed);
    const g = createGame(def, {
      evolved: progressRef.current.evolved,
      score: baseScore,
      collected: baseCollected,
    });
    launch(g, "endless");
  }, [launch]);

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
    setPaused(false);
    setResult(null);
    setArmedBooster(null);
    setSelected(null);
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

  const onCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== undefined && e.button !== 0) return;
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
    const dist = Math.hypot(x - start.x, y - start.y);
    const g = gameRef.current;
    if (
      dist > Math.max(14, size * 0.035) &&
      start.idx >= 0 &&
      idx >= 0 &&
      adjacent(start.idx, idx) &&
      g &&
      g.status === "playing" &&
      !armedRef.current
    ) {
      selectedRef.current = start.idx;
      interactCell(idx);
      return;
    }
    interactCell(idx);
  };

  const onCanvasPointerCancel = () => {
    pointerRef.current = null;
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

  const resetProgress = () => {
    commitProgress(defaultProgress());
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
    sfx("click");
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
    rendererRef.current.settings = {
      reducedMotion: loadedSettings.reduceMotion,
      colorBlind: loadedSettings.colorBlind,
    };
    setToday(todayKey());
    setSelectedWorld(worldForLevel(loadedProgress.unlocked));
    setMounted(true);
  }, []);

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
    setMusic(true, musicWorld);
    return () => setMusic(false);
  }, [settings.music, musicWorld]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2600);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screenRef.current !== "play") return;
      if (e.key === "Escape" || e.key === "p" || e.key === "P") {
        const g = gameRef.current;
        if (!g || g.status !== "playing" || endedRef.current === g) return;
        e.preventDefault();
        const next = !pausedRef.current;
        pausedRef.current = next;
        setPaused(next);
      }
    };
    const onVisibility = () => {
      if (document.hidden && screenRef.current === "play" && gameRef.current?.status === "playing") {
        pausedRef.current = true;
        setPaused(true);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVisibility);
    };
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
        if (selectedRef.current === null && armedRef.current === null && hintRef.current === null && idleRef.current >= 0) {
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
      }
      if (!isPaused) renderer.update(dt);
      drawNow();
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
  }, [screen, bump, drawNow]);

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
  const modeTitle = g
    ? g.def.mode === "campaign"
      ? `Level ${g.def.number}`
      : g.def.mode === "endless"
        ? `Depth ${g.def.number}`
        : "Daily Challenge"
    : "";


  return (
    <div className={`cc-root ${settings.reduceMotion ? "cc-reduced" : ""}`}>
      {!mounted ? (
        <div className="grid min-h-[560px] place-items-center text-sm text-slate-400">Loading Crystal Crush…</div>
      ) : screen === "menu" ? (
        <div className="cc-screen">
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {CRYSTALS.map((crystal, i) => (
              <span
                key={crystal.id}
                className="cc-float absolute opacity-25"
                style={{
                  left: `${[6, 88, 14, 82, 26, 72][i]}%`,
                  top: `${[16, 12, 74, 68, 46, 24][i]}%`,
                  animationDelay: `${i * 0.9}s`,
                  filter: `drop-shadow(0 0 18px ${crystal.hex})`,
                }}
              >
                <span
                  className="block h-9 w-9 sm:h-14 sm:w-14"
                  style={{
                    background: `linear-gradient(140deg, #ffffffcc, ${crystal.hex} 45%, ${crystal.hex})`,
                    clipPath: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
                  }}
                />
              </span>
            ))}
          </div>

          <div className="relative">
            <div className="flex items-center justify-between gap-2">
              <span className="cc-pill">
                <Sparkles size={12} className="text-amber-300" /> Match-3 adventure
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="cc-icon-btn"
                  aria-label={settings.sound ? "Turn sound off" : "Turn sound on"}
                  onClick={() => updateSettings({ sound: !settings.sound })}
                >
                  {settings.sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
                </button>
                <button
                  type="button"
                  className="cc-icon-btn"
                  aria-label={settings.music ? "Turn music off" : "Turn music on"}
                  onClick={() => updateSettings({ music: !settings.music })}
                  style={settings.music ? { borderColor: "#a78bfa", color: "#c4b5fd" } : undefined}
                >
                  <Music size={18} />
                </button>
              </div>
            </div>

            <header className="mt-6 text-center sm:mt-8">
              <h1 className="cc-title text-[clamp(2.7rem,11vw,5.4rem)]">
                CRYSTAL
                <br />
                CRUSH <span className="align-top text-[0.42em] tracking-[0.12em] text-white/90">2030</span>
              </h1>
              <p className="mt-4 text-sm font-black tracking-[0.34em] text-amber-200 sm:text-base">
                MATCH. EXPLODE. EVOLVE.
              </p>
              <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-300 sm:text-sm">
                The Void has broken the crystal network. Travel through 10 worlds as a Crystal Keeper. Restore the
                light, one match at a time.
              </p>
            </header>

            <section className="cc-panel mt-6 flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:gap-4 sm:p-4">
              <div className="flex items-center gap-3">
                <div
                  className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-lg font-black text-slate-900"
                  style={{ background: "linear-gradient(135deg, #ffe08a, #ff7ab6 55%, #b28cff)" }}
                >
                  {keeper.level}
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-violet-300">Crystal Keeper</p>
                  <p className="text-sm font-extrabold text-white">
                    {keeper.title} <span className="text-slate-400">· Level {keeper.level}</span>
                  </p>
                  <div className="mt-1.5 h-1.5 w-40 max-w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(3, Math.round(keeper.progress * 100))}%`,
                        background: "linear-gradient(90deg, #7c5cff, #ff7ab6)",
                      }}
                    />
                  </div>
                  <p className="mt-1 text-[10px] text-slate-400">
                    {keeper.current} / {keeper.next} XP to level {keeper.level + 1}
                  </p>
                </div>
              </div>
              <div className="flex flex-1 flex-wrap items-center gap-2 sm:justify-end">
                <span className="cc-pill">
                  <Star size={12} className="text-amber-300" fill="currentColor" /> {totalStars} stars
                </span>
                <span className="cc-pill">
                  <Trophy size={12} className="text-emerald-300" /> {clearedLevels}/{CAMPAIGN_LEVELS} cleared
                </span>
                <span className="cc-pill">
                  <Flame size={12} className="text-orange-300" /> {progress.dailyStreak} day streak
                </span>
                <span className="cc-pill">
                  <BookOpen size={12} className="text-sky-300" /> {discoveredCount}/{COLLECTION.length} crystals
                </span>
              </div>
            </section>

            <section className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={openCampaignMap}
                className="cc-btn cc-btn-primary cc-pulse group col-span-1 flex-col items-stretch gap-1 !rounded-3xl !p-5 text-left sm:col-span-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="flex items-center gap-3">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-black/20">
                    <Play size={24} />
                  </span>
                  <span>
                    <span className="block text-lg font-black tracking-wide">PLAY CAMPAIGN</span>
                    <span className="block text-xs font-semibold text-white/80">
                      250 levels · 10 worlds · 10 boss fights
                    </span>
                  </span>
                </span>
                <span className="cc-pill !border-white/25 !bg-black/20 !text-xs !text-white">
                  {clearedLevels > 0 ? `Continue · Level ${nextCampaignLevel}` : "Start your journey"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  ensureAudio();
                  sfx("click");
                  startEndlessRun();
                }}
                className="cc-panel flex items-center gap-3 p-4 text-left transition hover:-translate-y-0.5 hover:bg-white/[0.07]"
              >
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-500/25 text-violet-200">
                  <InfinityIcon size={24} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-extrabold text-white">INFINITE CRUSH</span>
                  <span className="mt-0.5 block text-xs text-slate-300">
                    Endless random puzzles. Keep your score and crystals from depth to depth.
                  </span>
                  <span className="mt-2 flex flex-wrap gap-1.5">
                    <span className="cc-pill">Best depth {progress.bestEndless}</span>
                    <span className="cc-pill">Best score {fmt(progress.bestEndlessScore)}</span>
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  ensureAudio();
                  sfx("click");
                  startDaily();
                }}
                className="cc-panel flex items-center gap-3 p-4 text-left transition hover:-translate-y-0.5 hover:bg-white/[0.07]"
              >
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sky-500/25 text-sky-200">
                  <CalendarDays size={24} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-extrabold text-white">DAILY CHALLENGE</span>
                  <span className="mt-0.5 block text-xs text-slate-300">
                    One shared puzzle for every Keeper. Play today, keep your streak alive.
                  </span>
                  <span className="mt-2 flex flex-wrap gap-1.5">
                    <span className="cc-pill">{today || "Today"}</span>
                    <span className="cc-pill">
                      Best today {today ? fmt(progress.dailyBest[today] ?? 0) : "—"}
                    </span>
                    <span className="cc-pill">
                      <Flame size={11} className="text-orange-300" />
                      {progress.dailyStreak} day streak
                    </span>
                    {today && progress.lastDaily === today ? (
                      <span className="cc-pill !border-emerald-400/40 !text-emerald-200">Played today</span>
                    ) : null}
                  </span>
                </span>
              </button>
            </section>

            <section className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button type="button" className="cc-btn" onClick={() => openScreen("collection")}>
                <BookOpen size={16} /> Crystal Collection
              </button>
              <button type="button" className="cc-btn" onClick={() => openScreen("settings")}>
                <SettingsIcon size={16} /> Settings
              </button>
            </section>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-center text-[11px] text-slate-400">
              {EVENTS.slice(0, 4).map((event) => (
                <span key={event.id} className="cc-pill !text-[10px] !font-semibold">
                  {event.name}
                </span>
              ))}
              <span>+ more events on the board</span>
            </div>
            <p className="mt-3 text-center text-[11px] text-slate-500">
              Progress saves on this device. No account needed.
            </p>
          </div>
        </div>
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
        <SettingsScreen settings={settings} onChange={updateSettings} onBack={goMenu} onReset={resetProgress} />
      ) : (
        g && summary ? (
          <div className="cc-screen max-w-[700px] !px-3 !py-4 sm:!px-5 sm:!py-5">
            <div className="flex items-center gap-2">
              <button type="button" className="cc-icon-btn" onClick={exitPlay} aria-label="Leave the board">
                <ArrowLeft size={18} />
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[10px] font-bold uppercase tracking-[0.2em] text-violet-300">
                  {g.def.mode === "campaign"
                    ? `World ${g.def.world + 1} · ${g.def.worldName}`
                    : g.def.mode === "endless"
                      ? "Infinite Crush"
                      : `Daily Challenge · ${dailyDateRef.current ?? today}`}
                </p>
                <h1 className="truncate text-base font-extrabold text-white sm:text-lg">{modeTitle}</h1>
              </div>
              <div className="text-right">
                <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-400">Score</p>
                <p className="text-base font-black tabular-nums text-white sm:text-lg">{fmt(g.score)}</p>
              </div>
              <div
                className={`rounded-xl border px-2.5 py-1 text-right ${
                  g.movesLeft >= 0
                    ? g.movesLeft <= 3
                      ? "border-rose-400/60 bg-rose-500/15"
                      : "border-white/15 bg-white/[0.05]"
                    : g.timeLeft <= 10
                      ? "border-rose-400/60 bg-rose-500/15"
                      : "border-white/15 bg-white/[0.05]"
                }`}
              >
                <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-400">
                  {g.movesLeft >= 0 ? "Moves" : "Time"}
                </p>
                <p className="text-base font-black tabular-nums text-white sm:text-lg">
                  {g.movesLeft >= 0 ? g.movesLeft : `${Math.ceil(Math.max(0, g.timeLeft))}s`}
                </p>
              </div>
              <button type="button" className="cc-icon-btn" onClick={togglePause} aria-label="Pause game">
                <Pause size={18} />
              </button>
            </div>

            {g.timeFrozen > 0 ? (
              <p className="mt-2 rounded-xl border border-sky-300/40 bg-sky-400/10 px-3 py-1.5 text-center text-[11px] font-bold text-sky-100">
                Time is frozen for {Math.ceil(g.timeFrozen)} more seconds
              </p>
            ) : null}

            <div className="mt-2.5 flex flex-col gap-2">
              <div className="cc-panel flex flex-wrap items-center justify-between gap-2 px-3 py-2 !rounded-2xl">
                <div className="min-w-0">
                  <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-violet-300">
                    Goal · {summary.title}
                  </p>
                  <p className="text-[11px] text-slate-300">{summary.detail}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {summary.items.map((item, i) => {
                    const done = item.have >= item.need;
                    const crystal = item.color !== null ? crystalDef(item.color) : null;
                    return (
                      <span
                        key={i}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-extrabold tabular-nums ${
                          done
                            ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                            : "border-white/15 bg-white/[0.05] text-white"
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
                aria-label={`Crystal Crush board. ${modeTitle}. ${summary.title}. ${summary.detail}`}
                onPointerDown={onCanvasPointerDown}
                onPointerUp={onCanvasPointerUp}
                onPointerCancel={onCanvasPointerCancel}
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
                <div className="cc-overlay" role="dialog" aria-modal="true" aria-label="Game paused">
                  <div className="cc-result cc-pop">
                    <p className="text-[10px] font-black uppercase tracking-[0.24em] text-violet-300">Paused</p>
                    <h2 className="mt-1 text-2xl font-black text-white">{modeTitle}</h2>
                    <p className="mx-auto mt-2 max-w-[290px] text-xs leading-relaxed text-slate-300">
                      Swap two adjacent crystals. Match three or more. Tap a booster when you need help. Press Escape or
                      P to pause.
                    </p>
                    <div className="mt-4 flex flex-col gap-2">
                      <button type="button" className="cc-btn cc-btn-primary" onClick={togglePause}>
                        <Play size={16} /> Resume
                      </button>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="cc-btn flex-1"
                          onClick={() => {
                            ensureAudio();
                            sfx("click");
                            retryCurrent();
                          }}
                        >
                          <RotateCcw size={15} /> {g.def.mode === "endless" ? "Restart depth" : "Restart"}
                        </button>
                        <button
                          type="button"
                          className="cc-btn flex-1"
                          onClick={() => {
                            sfx("click");
                            exitPlay();
                          }}
                        >
                          <ArrowLeft size={15} /> Leave
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {result
                ? (() => {
                    const r = result;
                    const u = r.update;
                    const isEndless = r.kind === "endless";
                    const isDaily = r.kind === "daily";
                    const dateKey = dailyDateRef.current ?? today;
                    const kicker =
                      r.kind === "campaign"
                        ? `Level ${String(r.def.number).padStart(3, "0")} · ${r.def.worldName}`
                        : isEndless
                          ? `Infinite Crush · Depth ${r.def.number}`
                          : `Daily Challenge · ${dateKey}`;
                    const headline = r.won
                      ? r.kind === "campaign"
                        ? r.def.boss
                          ? "BOSS DEFEATED"
                          : "LEVEL CLEAR"
                        : isEndless
                          ? `DEPTH ${r.def.number} CLEAR`
                          : "DAILY COMPLETE"
                      : r.kind === "campaign"
                        ? r.timedOut
                          ? "TIME'S UP"
                          : "OUT OF MOVES"
                        : isEndless
                          ? "RUN OVER"
                          : r.timedOut
                            ? "TIME'S UP"
                            : "DAILY RUN ENDED";
                    const rewards = BOOSTERS.filter((b) => (u.rewards[b.id] ?? 0) > 0).map((b) => ({
                      id: b.id,
                      name: b.name,
                      count: u.rewards[b.id] ?? 0,
                    }));
                    const discoveries = u.discovered
                      .map((id) => COLLECTION.find((entry) => entry.id === id)?.name)
                      .filter((name): name is string => Boolean(name));
                    const evolvedNames = u.evolvedNow.map((id) => {
                      const crystal = CRYSTALS.find((c) => c.id === id);
                      return crystal ? crystal.evolvedName : id;
                    });
                    return (
                      <div className="cc-overlay" role="dialog" aria-modal="true" aria-label="Result">
                        <div className="cc-result cc-pop">
                          <p className="text-[10px] font-black uppercase tracking-[0.22em] text-violet-300">{kicker}</p>
                          <h2 className="mt-1 text-2xl font-black leading-tight text-white sm:text-3xl">{headline}</h2>
                          {r.won ? (
                            <div className="mt-3 flex items-end justify-center gap-2">
                              {[0, 1, 2].map((i) => (
                                <Star
                                  key={i}
                                  size={i === 1 ? 42 : 32}
                                  className={`cc-star-in ${i < r.stars ? "text-amber-300" : "text-slate-600"}`}
                                  style={{ animationDelay: `${0.15 + i * 0.18}s` }}
                                  fill={i < r.stars ? "currentColor" : "none"}
                                />
                              ))}
                            </div>
                          ) : (
                            <p className="mx-auto mt-2 max-w-[290px] text-xs leading-relaxed text-slate-300">
                              {r.def.mode === "campaign"
                                ? "No worries. Look for special crystals and bigger combos. You can try again."
                                : r.def.mode === "endless"
                                  ? "Your run is saved. Start a new run and go deeper."
                                  : "Come back tomorrow for a new daily puzzle."}
                            </p>
                          )}

                          <p className="mt-3 text-3xl font-black tabular-nums text-white">{fmt(r.score)}</p>
                          <p className="text-[9px] font-bold uppercase tracking-[0.24em] text-slate-400">Final score</p>

                          <div className="mt-3 flex flex-wrap justify-center gap-1.5 text-[11px]">
                            {isEndless && r.won ? <span className="cc-pill">Depth {r.def.number} cleared</span> : null}
                            {isEndless && !r.won ? (
                              <span className="cc-pill">Depths cleared {r.clearedDepth}</span>
                            ) : null}
                            {isEndless ? <span className="cc-pill">Best depth {u.progress.bestEndless}</span> : null}
                            {isEndless ? (
                              <span className="cc-pill">Best score {fmt(u.progress.bestEndlessScore)}</span>
                            ) : null}
                            {isDaily ? (
                              <span className="cc-pill">Best today {fmt(u.progress.dailyBest[dateKey] ?? 0)}</span>
                            ) : null}
                            {isDaily ? (
                              <span className="cc-pill">
                                <Flame size={11} className="text-orange-300" /> {u.progress.dailyStreak} day streak
                              </span>
                            ) : null}
                            {u.newBest ? (
                              <span className="cc-pill !border-amber-300/50 !text-amber-200">New best!</span>
                            ) : null}
                            {r.won || u.xpGained > 0 ? <span className="cc-pill">+{u.xpGained} XP</span> : null}
                            {u.keeperLevelAfter > u.keeperLevelBefore ? (
                              <span className="cc-pill !border-violet-300/60 !text-violet-100">
                                Keeper level {u.keeperLevelAfter}!
                              </span>
                            ) : null}
                          </div>

                          {rewards.length > 0 ? (
                            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                              {rewards.map((reward) => {
                                const Icon = BOOSTER_ICONS[reward.id];
                                return (
                                  <span
                                    key={reward.id}
                                    className="cc-pill !border-emerald-400/40 !text-emerald-100"
                                  >
                                    <Icon size={12} /> {reward.name} ×{reward.count}
                                  </span>
                                );
                              })}
                            </div>
                          ) : null}

                          {discoveries.length > 0 ? (
                            <p className="mt-2 text-[11px] text-slate-300">
                              <Sparkles size={11} className="mr-1 inline text-amber-300" />
                              New in your collection: {discoveries.slice(0, 5).join(", ")}
                              {discoveries.length > 5 ? ` +${discoveries.length - 5} more` : ""}
                            </p>
                          ) : null}
                          {evolvedNames.length > 0 ? (
                            <p className="mt-1 text-[11px] font-bold text-violet-200">
                              Crystal evolved: {evolvedNames.join(", ")}!
                            </p>
                          ) : null}

                          <div className="mt-4 flex flex-col gap-2">
                            {r.kind === "campaign" && r.won ? (
                              <>
                                {r.def.number < CAMPAIGN_LEVELS ? (
                                  <button
                                    type="button"
                                    className="cc-btn cc-btn-primary"
                                    onClick={() => {
                                      sfx("click");
                                      startCampaign(r.def.number + 1);
                                    }}
                                  >
                                    <Play size={16} /> Next level
                                  </button>
                                ) : (
                                  <p className="text-xs font-bold text-amber-200">
                                    You cleared all {CAMPAIGN_LEVELS} levels. You are a true Crystal Legend!
                                  </p>
                                )}
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    className="cc-btn flex-1"
                                    onClick={() => {
                                      sfx("click");
                                      startCampaign(r.def.number);
                                    }}
                                  >
                                    <RotateCcw size={15} /> Replay
                                  </button>
                                  <button
                                    type="button"
                                    className="cc-btn flex-1"
                                    onClick={() => {
                                      sfx("click");
                                      exitPlay();
                                    }}
                                  >
                                    Map
                                  </button>
                                </div>
                              </>
                            ) : null}

                            {r.kind === "campaign" && !r.won ? (
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  className="cc-btn cc-btn-primary flex-1"
                                  onClick={() => {
                                    sfx("click");
                                    retryCurrent();
                                  }}
                                >
                                  <RotateCcw size={15} /> Retry
                                </button>
                                <button
                                  type="button"
                                  className="cc-btn flex-1"
                                  onClick={() => {
                                    sfx("click");
                                    exitPlay();
                                  }}
                                >
                                  Map
                                </button>
                              </div>
                            ) : null}

                            {isEndless && r.won ? (
                              <>
                                <button
                                  type="button"
                                  className="cc-btn cc-btn-primary"
                                  onClick={() => {
                                    sfx("click");
                                    nextDepth();
                                  }}
                                >
                                  <Play size={16} /> Next depth
                                </button>
                                <button
                                  type="button"
                                  className="cc-btn"
                                  onClick={() => {
                                    sfx("click");
                                    exitPlay();
                                  }}
                                >
                                  End run
                                </button>
                              </>
                            ) : null}

                            {isEndless && !r.won ? (
                              <div className="flex flex-col gap-2">
                                <button
                                  type="button"
                                  className="cc-btn cc-btn-primary"
                                  onClick={() => {
                                    sfx("click");
                                    startEndlessRun();
                                  }}
                                >
                                  <Play size={16} /> New run
                                </button>
                                <button
                                  type="button"
                                  className="cc-btn"
                                  onClick={() => {
                                    sfx("click");
                                    exitPlay();
                                  }}
                                >
                                  Back to menu
                                </button>
                              </div>
                            ) : null}

                            {isDaily ? (
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  className="cc-btn cc-btn-primary flex-1"
                                  onClick={() => {
                                    sfx("click");
                                    retryCurrent();
                                  }}
                                >
                                  <RotateCcw size={15} /> Try again
                                </button>
                                <button
                                  type="button"
                                  className="cc-btn flex-1"
                                  onClick={() => {
                                    sfx("click");
                                    exitPlay();
                                  }}
                                >
                                  Menu
                                </button>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    );
                  })()
                : null}
            </div>

            <div className="mt-3">
              <div className="flex items-center justify-between gap-2 px-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                <span>Boosters</span>
                <span className="truncate normal-case tracking-normal text-slate-500">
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
                          : "border-white/10 bg-white/[0.05] text-slate-200 hover:bg-white/[0.1]"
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
              {g.def.boss ? (
                <p className="mt-2 text-center text-[11px] text-slate-400">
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
        )
      )}
      {notice ? (
        <div className="cc-toast" role="status">
          {notice}
        </div>
      ) : null}
    </div>
  );
}
