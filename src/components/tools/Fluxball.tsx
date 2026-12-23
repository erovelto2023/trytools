"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  Award,
  Check,
  Copy,
  Eye,
  EyeOff,
  Link2,
  Lock,
  Music,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from "lucide-react";
import {
  BALL_TYPES,
  CUSTOM_OPTIONS,
  MASTERY_GOALS,
  MODES,
  SPECIAL_INFO,
  TABLES,
  VIEW_H,
  VIEW_W,
  activateFlux,
  beginRun,
  cancelPlunger,
  createRun,
  creditsEarned,
  customTableIssues,
  decodeCustomChoice,
  decodeRun,
  drainSounds,
  encodeCustomChoice,
  encodeRun,
  formatScore,
  masteryEarned,
  modeById,
  normalizeCustomChoice,
  nudge,
  pauseRun,
  pressFlipper,
  resumeRun,
  setPlunger,
  shareResultText,
  snapshotHud,
  updateRun,
  type BallTypeId,
  type CustomChoice,
  type HudState,
  type MasteryId,
  type ModeId,
  type RunState,
  type TableId,
} from "@/lib/fluxball/engine";
import { utcDayKey } from "@/lib/daily-date";
import { markDailyResult } from "@/lib/daily-status";
import ResetCountdown from "@/components/daily/ResetCountdown";
import { ensureAudio, playSfx, setMasterVolume, setMusic as setBackgroundMusic } from "./fluxball/audio";
import { drawGame } from "./fluxball/render";
import { PAD_HELP, type PadState } from "@/lib/gamepad";
import { useGamepad, type PadAction } from "@/lib/use-gamepad";

const PROFILE_KEY = "tt-fluxball-profile-v1";
const SETTINGS_KEY = "tt-fluxball-settings-v1";
const COACH_KEY = "tt-fluxball-coach-v1";
const SAVE_RUN_KEY = "tt-fluxball-endless-save-v1";

type Lifetime = {
  plays: number;
  jackpots: number;
  bosses: number;
  bestCombo: number;
  bestEndlessRound: number;
  credits: number;
};

type Profile = {
  credits: number;
  unlocked: BallTypeId[];
  best: Record<string, number>;
  dailyBest: { date: string; score: number } | null;
  mastery: Record<string, MasteryId[]>;
  lifetime: Lifetime;
};

type ActionId = "left" | "right" | "launch" | "flux" | "nudgeLeft" | "nudgeRight" | "pause";

type Settings = {
  sound: boolean;
  reduceMotion: boolean;
  tableId: TableId;
  mode: ModeId;
  ballTypeId: BallTypeId;
  volume: number;
  music: boolean;
  colorBlind: boolean;
  largeText: boolean;
  keys: Partial<Record<ActionId, string>>;
  custom: CustomChoice | null;
};

const EMPTY_LIFETIME: Lifetime = { plays: 0, jackpots: 0, bosses: 0, bestCombo: 0, bestEndlessRound: 0, credits: 0 };
const DEFAULT_SETTINGS: Settings = {
  sound: true,
  reduceMotion: false,
  tableId: "cyber-city",
  mode: "classic",
  ballTypeId: "chrome",
  volume: 0.7,
  music: false,
  colorBlind: false,
  largeText: false,
  keys: {},
  custom: null,
};
const ACTION_IDS: ActionId[] = ["left", "right", "launch", "flux", "nudgeLeft", "nudgeRight", "pause"];
const ACTION_LABELS: Record<ActionId, string> = {
  left: "Left flipper",
  right: "Right flipper",
  launch: "Plunger",
  flux: "Flux power",
  nudgeLeft: "Nudge left",
  nudgeRight: "Nudge right",
  pause: "Pause",
};
const DEFAULT_KEYS: Record<ActionId, string[]> = {
  left: ["ArrowLeft", "KeyZ"],
  right: ["ArrowRight", "Slash"],
  launch: ["Space"],
  flux: ["ShiftLeft", "ShiftRight"],
  nudgeLeft: ["KeyA"],
  nudgeRight: ["KeyD"],
  pause: ["KeyP", "Escape"],
};

function blankProfile(): Profile {
  return { credits: 0, unlocked: ["chrome"], best: {}, dailyBest: null, mastery: {}, lifetime: { ...EMPTY_LIFETIME } };
}

function defaultTableId(): TableId {
  return TABLES[0].id;
}

function bindingsFor(keys: Partial<Record<ActionId, string>>, action: ActionId): string[] {
  return keys[action] ? [keys[action] as string] : DEFAULT_KEYS[action];
}

function keyLabel(code: string): string {
  const names: Record<string, string> = {
    ArrowLeft: "←",
    ArrowRight: "→",
    ArrowUp: "↑",
    ArrowDown: "↓",
    Space: "Space",
    ShiftLeft: "Shift",
    ShiftRight: "Shift",
    Slash: "/",
    Escape: "Esc",
    Enter: "Enter",
    Comma: ",",
    Period: ".",
  };
  if (names[code]) return names[code];
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  return code;
}

function keyText(keys: Partial<Record<ActionId, string>>, action: ActionId): string {
  return Array.from(new Set(bindingsFor(keys, action).map(keyLabel))).join(" / ");
}

function actionForCode(code: string, keys: Partial<Record<ActionId, string>>): ActionId | null {
  for (const action of ACTION_IDS) {
    if (bindingsFor(keys, action).includes(code)) return action;
  }
  return null;
}

function shareQuery(g: RunState, customChoice: CustomChoice | null, includeFixed = false): string {
  if (g.mode === "endless") return `?mode=endless&seed=${g.endlessSeed}&round=${g.round}`;
  if (g.mode === "daily") return "?mode=daily";
  if (g.tableId === "custom" && customChoice) return `?custom=${encodeCustomChoice(customChoice)}`;
  return includeFixed ? `?table=${g.tableId}&mode=${g.mode}` : "";
}

function buzz(pattern: number | number[]): void {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
  } catch {
    /* Vibration is optional. */
  }
}

function loadProfile(): Profile {
  if (typeof window === "undefined") return blankProfile();
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return blankProfile();
    const parsed = JSON.parse(raw) as Partial<Profile> | null;
    const known = new Set(BALL_TYPES.map((ball) => ball.id));
    const unlocked = Array.isArray(parsed?.unlocked)
      ? parsed.unlocked.filter((id): id is BallTypeId => typeof id === "string" && known.has(id as BallTypeId))
      : [];
    const best: Record<string, number> = {};
    if (parsed?.best && typeof parsed.best === "object") {
      for (const id of [...TABLES.map((table) => table.id), "endless", "custom"]) {
        const value = (parsed.best as Record<string, unknown>)[id];
        if (typeof value === "number" && Number.isFinite(value) && value > 0) best[id] = Math.floor(value);
      }
    }
    const mastery: Record<string, MasteryId[]> = {};
    const validGoals = new Set(MASTERY_GOALS.map((goal) => goal.id));
    if (parsed?.mastery && typeof parsed.mastery === "object") {
      for (const table of TABLES) {
        const list = (parsed.mastery as Record<string, unknown>)[table.id];
        if (Array.isArray(list)) mastery[table.id] = list.filter((id): id is MasteryId => typeof id === "string" && validGoals.has(id as MasteryId));
      }
    }
    const rawLife = (parsed?.lifetime ?? {}) as Partial<Lifetime>;
    const num = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);
    return {
      credits: num(parsed?.credits),
      unlocked: Array.from(new Set<BallTypeId>(["chrome", ...unlocked])),
      best,
      dailyBest:
        parsed?.dailyBest &&
        typeof parsed.dailyBest === "object" &&
        typeof parsed.dailyBest.date === "string" &&
        typeof parsed.dailyBest.score === "number"
          ? { date: parsed.dailyBest.date, score: Math.max(0, Math.floor(parsed.dailyBest.score)) }
          : null,
      mastery,
      lifetime: {
        plays: num(rawLife.plays),
        jackpots: num(rawLife.jackpots),
        bosses: num(rawLife.bosses),
        bestCombo: num(rawLife.bestCombo),
        bestEndlessRound: num(rawLife.bestEndlessRound),
        credits: num(rawLife.credits),
      },
    };
  } catch {
    return blankProfile();
  }
}

function saveProfile(profile: Profile): void {
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    /* Storage may be full or blocked. */
  }
}

function loadSettings(): Settings {
  if (typeof window === "undefined") return { ...DEFAULT_SETTINGS, keys: {}, custom: null };
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<Settings> | null) : null;
    const tableId = TABLES.some((t) => t.id === parsed?.tableId) ? (parsed?.tableId as TableId) : defaultTableId();
    const mode = MODES.some((m) => m.id === parsed?.mode) ? (parsed?.mode as ModeId) : "classic";
    const ballTypeId = BALL_TYPES.some((b) => b.id === parsed?.ballTypeId) ? (parsed?.ballTypeId as BallTypeId) : "chrome";
    const keys: Partial<Record<ActionId, string>> = {};
    if (parsed?.keys && typeof parsed.keys === "object") {
      for (const action of ACTION_IDS) {
        const code = (parsed.keys as Record<string, unknown>)[action];
        if (typeof code === "string" && code.length <= 24) keys[action] = code;
      }
    }
    let custom: CustomChoice | null = null;
    if (parsed?.custom && typeof parsed.custom === "object" && typeof parsed.custom.name === "string") {
      custom = normalizeCustomChoice(parsed.custom);
    }
    return {
      sound: parsed?.sound !== false,
      reduceMotion: parsed?.reduceMotion === true,
      tableId,
      mode,
      ballTypeId,
      volume: typeof parsed?.volume === "number" && Number.isFinite(parsed.volume) ? Math.max(0, Math.min(1, parsed.volume)) : 0.7,
      music: parsed?.music === true,
      colorBlind: parsed?.colorBlind === true,
      largeText: parsed?.largeText === true,
      keys,
      custom,
    };
  } catch {
    return { ...DEFAULT_SETTINGS, keys: {}, custom: null };
  }
}

async function postOnlineScore(g: RunState): Promise<string> {
  if (g.mode !== "daily" && g.mode !== "endless") return "";
  try {
    const response = await fetch("/api/fluxball/scores", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        mode: g.mode,
        score: Math.floor(g.score),
        round: g.mode === "endless" ? g.round : 1,
        tableId: g.tableId,
      }),
    });
    const data = (await response.json().catch(() => ({}))) as { improved?: boolean; error?: string };
    if (response.status === 401) return "Sign in to post scores online.";
    if (!response.ok) return data.error || "Could not post the score online.";
    return data.improved ? "New best posted to the online board." : "Score sent. Your online best is higher.";
  } catch {
    return "Offline. This score is saved in this browser only.";
  }
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* Fall back to the textarea copy below. */
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

function isRunOver(g: RunState): boolean {
  return g.status === "over";
}

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function Fluxball() {
  const [hydrated, setHydrated] = useState(false);
  const [profile, setProfile] = useState<Profile>(() => blankProfile());
  const [soundOn, setSoundOn] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [music, setMusic] = useState(false);
  const [colorBlind, setColorBlind] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [keys, setKeys] = useState<Partial<Record<ActionId, string>>>({});
  const [captureAction, setCaptureAction] = useState<ActionId | null>(null);
  const [keyNotice, setKeyNotice] = useState("");
  const [customChoice, setCustomChoice] = useState<CustomChoice | null>(null);
  const [builder, setBuilder] = useState<CustomChoice>({ name: "My Table", bumper: 0, target: 0, spinner: 0, palette: 0 });
  const [customCode, setCustomCode] = useState("");
  const [coachSeen, setCoachSeen] = useState(false);
  const [coachReopen, setCoachReopen] = useState(false);
  const [savedRun, setSavedRun] = useState<RunState | null>(null);
  const [newMedals, setNewMedals] = useState<string[]>([]);
  const [linkCopied, setLinkCopied] = useState(false);
  const [boardMode, setBoardMode] = useState<"daily" | "endless">("daily");
  const [board, setBoard] = useState<{
    entries: { rank: number; name: string; score: number; round: number }[];
    signedIn: boolean;
    loading: boolean;
    error: string;
    me: { rank: number; score: number; round: number } | null;
  }>({ entries: [], signedIn: false, loading: false, error: "", me: null });
  const [boardNotice, setBoardNotice] = useState("");
  const [tableId, setTableId] = useState<TableId>(defaultTableId);
  const [mode, setMode] = useState<ModeId>("classic");
  const [ballTypeId, setBallTypeId] = useState<BallTypeId>("chrome");
  const [panelOpen, setPanelOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const [overlayDismissed, setOverlayDismissed] = useState(false);
  const [ui, setUi] = useState<HudState>(() =>
    snapshotHud(createRun({ tableId: "cyber-city", mode: "classic", ballTypeId: "chrome" }))
  );

  const runRef = useRef<RunState | null>(null);
  const profileRef = useRef<Profile>(profile);
  const settledRef = useRef(false);
  const soundOnRef = useRef(soundOn);
  const reduceMotionRef = useRef(reduceMotion);
  const colorBlindRef = useRef(colorBlind);
  const keysRef = useRef(keys);
  const captureRef = useRef<ActionId | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerSidesRef = useRef<Map<number, "left" | "right">>(new Map());
  const startRef = useRef<() => void>(() => {});
  const pauseRef = useRef<() => void>(() => {});

  soundOnRef.current = soundOn;
  reduceMotionRef.current = reduceMotion;
  colorBlindRef.current = colorBlind;
  keysRef.current = keys;
  captureRef.current = captureAction;

  const busy = ui.status === "playing" || ui.status === "paused";
  const dayString = utcDayKey();
  const best = profile.best[ui.tableId] ?? 0;
  const dailyToday = profile.dailyBest && profile.dailyBest.date === dayString ? profile.dailyBest.score : 0;

  const settle = useCallback((g: RunState) => {
    if (settledRef.current) return;
    settledRef.current = true;
    const earned = creditsEarned(g.score);
    const prev = profileRef.current;
    const mastery: Record<string, MasteryId[]> = { ...prev.mastery };
    const freshMedals: string[] = [];
    const earnedGoals = masteryEarned(g);
    if (earnedGoals.length > 0) {
      const have = new Set<MasteryId>(mastery[g.tableId] ?? []);
      for (const id of earnedGoals) {
        if (have.has(id)) continue;
        have.add(id);
        const goal = MASTERY_GOALS.find((item) => item.id === id);
        if (goal) freshMedals.push(goal.name);
      }
      mastery[g.tableId] = Array.from(have);
    }
    const next: Profile = {
      credits: prev.credits + earned,
      unlocked: [...prev.unlocked],
      best: { ...prev.best, [g.tableId]: Math.max(prev.best[g.tableId] ?? 0, g.score) },
      dailyBest: prev.dailyBest,
      mastery,
      lifetime: {
        plays: prev.lifetime.plays + 1,
        jackpots: prev.lifetime.jackpots + g.stats.jackpots,
        bosses: prev.lifetime.bosses + g.stats.bosses,
        bestCombo: Math.max(prev.lifetime.bestCombo, g.stats.maxCombo),
        bestEndlessRound: Math.max(prev.lifetime.bestEndlessRound, g.mode === "endless" ? g.round : 0),
        credits: prev.lifetime.credits + earned,
      },
    };
    if (g.mode === "daily") {
      const date = utcDayKey();
      const current = next.dailyBest && next.dailyBest.date === date ? next.dailyBest.score : 0;
      next.dailyBest = { date, score: Math.max(current, g.score) };
      markDailyResult("fluxball", { score: g.score });
    }
    profileRef.current = next;
    saveProfile(next);
    setProfile(next);
    setNewMedals(freshMedals);
    try {
      window.localStorage.removeItem(SAVE_RUN_KEY);
    } catch {
      /* Ignore storage errors. */
    }
    setSavedRun(null);
    if (g.mode === "daily" || g.mode === "endless") {
      void postOnlineScore(g).then((message) => {
        if (message) setBoardNotice(message);
      });
    }
  }, []);

  // Load saved data after mount so server and client HTML match.
  useEffect(() => {
    const prof = loadProfile();
    profileRef.current = prof;
    setProfile(prof);
    const saved = loadSettings();
    const safeBall: BallTypeId = prof.unlocked.includes(saved.ballTypeId) ? saved.ballTypeId : "chrome";
    setSoundOn(saved.sound);
    setReduceMotion(saved.reduceMotion);
    setVolume(saved.volume);
    setMusic(saved.music);
    setColorBlind(saved.colorBlind);
    setLargeText(saved.largeText);
    setKeys(saved.keys);
    setCustomChoice(saved.custom);
    setBallTypeId(safeBall);
    if (saved.custom) setBuilder(saved.custom);
    try {
      setCoachSeen(window.localStorage.getItem(COACH_KEY) === "1");
      setSavedRun(decodeRun(window.localStorage.getItem(SAVE_RUN_KEY) ?? ""));
    } catch {
      /* Ignore storage errors. */
    }

    const params = new URLSearchParams(window.location.search);
    const urlMode = params.get("mode");
    const urlSeed = Number(params.get("seed"));
    const urlRound = Number(params.get("round"));
    const customMatch = /[?&]custom=([^&]*)/.exec(window.location.search);
    const urlCustom = customMatch ? customMatch[1] : null;
    const urlTable = params.get("table");
    const decodedCustom = urlCustom ? decodeCustomChoice(urlCustom) : null;
    const sharedMode: ModeId =
      MODES.some((m) => m.id === urlMode) && urlMode !== "daily" && urlMode !== "endless"
        ? (urlMode as ModeId)
        : "classic";
    const savedMode: ModeId = saved.mode;
    let g: RunState;
    if (urlMode === "daily") {
      g = createRun({ mode: "daily", ballTypeId: safeBall, date: utcDayKey() });
      setMode("daily");
      setTableId(g.tableId);
      setCustomChoice(null);
    } else if (urlMode === "endless" && Number.isFinite(urlSeed) && urlSeed >= 1) {
      g = createRun({
        mode: "endless",
        seed: Math.floor(urlSeed),
        round: Number.isFinite(urlRound) && urlRound >= 1 ? Math.floor(urlRound) : 1,
        ballTypeId: safeBall,
      });
      setMode("endless");
      setCustomChoice(null);
    } else if (decodedCustom) {
      g = createRun({ mode: sharedMode, custom: decodedCustom, ballTypeId: safeBall });
      setMode(sharedMode);
      setCustomChoice(decodedCustom);
      setBuilder(decodedCustom);
    } else if (urlTable && TABLES.some((t) => t.id === urlTable)) {
      const tableMode: ModeId =
        sharedMode !== "classic"
          ? sharedMode
          : savedMode !== "daily" && savedMode !== "endless"
            ? savedMode
            : "classic";
      g = createRun({ tableId: urlTable, mode: tableMode, ballTypeId: safeBall, date: utcDayKey() });
      setMode(g.mode);
      setTableId(urlTable as TableId);
      setCustomChoice(null);
    } else {
      g = createRun({
        tableId: saved.tableId,
        mode: saved.mode,
        ballTypeId: safeBall,
        date: utcDayKey(),
        custom: saved.custom ?? undefined,
      });
      setMode(g.mode);
      if (g.mode === "daily") setTableId(g.tableId);
    }
    runRef.current = g;
    settledRef.current = false;
    setHydrated(true);
    setUi(snapshotHud(g));
  }, []);

  // Save settings when they change.
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({ sound: soundOn, reduceMotion, tableId, mode, ballTypeId, volume, music, colorBlind, largeText, keys, custom: customChoice })
      );
    } catch {
      /* Ignore storage errors. */
    }
  }, [hydrated, soundOn, reduceMotion, tableId, mode, ballTypeId, volume, music, colorBlind, largeText, keys, customChoice]);

  // Keep the address bar in step with shareable tables and rounds.
  useEffect(() => {
    if (!hydrated) return;
    const g = runRef.current;
    if (!g || typeof window === "undefined") return;
    const query = shareQuery(g, customChoice);
    const next = `${window.location.pathname}${query}${window.location.hash}`;
    if (`${window.location.pathname}${window.location.search}` !== `${window.location.pathname}${query}`) {
      window.history.replaceState(null, "", next);
    }
  }, [hydrated, ui.mode, ui.round, ui.tableId, customChoice]);

  useEffect(() => {
    setMasterVolume(volume);
  }, [volume]);

  // Music runs only while the ball is in play.
  useEffect(() => {
    setBackgroundMusic(soundOn && music && ui.status === "playing");
    return () => setBackgroundMusic(false);
  }, [soundOn, music, ui.status]);

  const prepareRun = (
    overrides: { tableId?: TableId; mode?: ModeId; ballTypeId?: BallTypeId; custom?: CustomChoice | null } = {}
  ): RunState => {
    const nextMode = overrides.mode ?? mode;
    const nextTable = overrides.tableId ?? tableId;
    const nextBall = overrides.ballTypeId ?? ballTypeId;
    const nextCustom = overrides.custom !== undefined ? overrides.custom : customChoice;
    const g = createRun({
      tableId: nextTable,
      mode: nextMode,
      ballTypeId: nextBall,
      date: utcDayKey(),
      custom: nextCustom ?? undefined,
    });
    if (nextMode === "daily") setTableId(g.tableId);
    runRef.current = g;
    settledRef.current = false;
    setOverlayDismissed(false);
    setNewMedals([]);
    setUi(snapshotHud(g));
    try {
      window.localStorage.removeItem(SAVE_RUN_KEY);
    } catch {
      /* Ignore storage errors. */
    }
    setSavedRun(null);
    return g;
  };

  const handleStart = () => {
    const g = runRef.current;
    if (!g || g.status !== "ready") return;
    ensureAudio();
    beginRun(g);
    setOverlayDismissed(false);
    setUi(snapshotHud(g));
  };

  const handleNewGame = () => {
    ensureAudio();
    const g = runRef.current;
    if (g && g.status === "ready") {
      beginRun(g);
      setOverlayDismissed(false);
      setUi(snapshotHud(g));
      return;
    }
    const fresh = createRun({ tableId, mode, ballTypeId, date: utcDayKey(), custom: customChoice ?? undefined });
    if (mode === "daily") setTableId(fresh.tableId);
    beginRun(fresh);
    runRef.current = fresh;
    settledRef.current = false;
    setOverlayDismissed(false);
    setNewMedals([]);
    setUi(snapshotHud(fresh));
    try {
      window.localStorage.removeItem(SAVE_RUN_KEY);
    } catch {
      /* Ignore storage errors. */
    }
    setSavedRun(null);
  };

  const handlePause = () => {
    const g = runRef.current;
    if (!g) return;
    if (g.status === "playing") {
      pauseRun(g);
    } else if (g.status === "paused") {
      resumeRun(g);
    } else {
      return;
    }
    pressFlipper(g, "left", false);
    pressFlipper(g, "right", false);
    setUi(snapshotHud(g));
    if (g.mode === "endless" && g.status === "paused") {
      try {
        window.localStorage.setItem(SAVE_RUN_KEY, encodeRun(g));
      } catch {
        /* Ignore storage errors. */
      }
    }
  };

  startRef.current = handleStart;
  pauseRef.current = handlePause;

  // Gamepad. A click on a pad button is a one-shot action; held buttons
  // (flippers and plunger) are read every frame from padRef in the game loop.
  const onPadAction = (action: PadAction) => {
    const g = runRef.current;
    if (!g) return;
    if (g.status === "ready") {
      if (action === "confirm" || action === "start" || action === "fire") startRef.current();
      return;
    }
    if (g.status === "paused") {
      if (action === "confirm" || action === "start" || action === "fire" || action === "back") pauseRef.current();
      return;
    }
    if (g.status === "over") {
      if (action === "confirm" || action === "start" || action === "fire") handleNewGame();
      else if (action === "back") setOverlayDismissed(true);
      return;
    }
    if (g.status !== "playing") return;
    if (action === "confirm" || action === "aux") {
      ensureAudio();
      if (activateFlux(g)) {
        setUi(snapshotHud(g));
        buzz(12);
      }
    }
  };
  const { padRef, padConnected } = useGamepad(onPadAction);
  const padHeldRef = useRef({ left: false, right: false, plunger: false });

  // Stick or D-pad left/right holds the flippers. X, LB or RT holds the plunger.
  const applyPadHold = (pad: PadState) => {
    const g = runRef.current;
    if (!g) return;
    const held = padHeldRef.current;
    const playing = g.status === "playing";
    const wantLeft = playing && pad.left;
    const wantRight = playing && pad.right;
    const wantPlunger = playing && pad.fire;
    if (wantLeft !== held.left) {
      held.left = wantLeft;
      pressFlipper(g, "left", wantLeft);
      if (wantLeft) {
        ensureAudio();
        buzz(8);
      }
    }
    if (wantRight !== held.right) {
      held.right = wantRight;
      pressFlipper(g, "right", wantRight);
      if (wantRight) {
        ensureAudio();
        buzz(8);
      }
    }
    if (wantPlunger !== held.plunger) {
      held.plunger = wantPlunger;
      if (wantPlunger) {
        ensureAudio();
        setPlunger(g, true);
        buzz(12);
      } else {
        setPlunger(g, false);
      }
    }
  };

  const handleSelectMode = (next: ModeId) => {
    if (busy) return;
    setMode(next);
    setCustomChoice(null);
    prepareRun({ mode: next, custom: null });
  };

  const handleSelectTable = (next: TableId) => {
    if (busy || mode === "daily" || mode === "endless") return;
    setTableId(next);
    setCustomChoice(null);
    prepareRun({ tableId: next, custom: null });
  };

  const handleSelectBall = (next: BallTypeId) => {
    if (busy) return;
    if (!profileRef.current.unlocked.includes(next)) return;
    setBallTypeId(next);
    prepareRun({ ballTypeId: next });
  };

  const handleUnlockBall = (next: BallTypeId) => {
    const ball = BALL_TYPES.find((item) => item.id === next);
    if (!ball) return;
    const prof = profileRef.current;
    if (prof.unlocked.includes(next)) {
      handleSelectBall(next);
      return;
    }
    if (prof.credits < ball.cost) {
      setNotice(`Need ${formatScore(ball.cost - prof.credits)} more credits for the ${ball.name}.`);
      return;
    }
    const updated: Profile = {
      ...prof,
      credits: prof.credits - ball.cost,
      unlocked: [...prof.unlocked, next],
    };
    profileRef.current = updated;
    saveProfile(updated);
    setProfile(updated);
    setNotice(`${ball.name} unlocked.`);
    if (!busy) {
      setBallTypeId(next);
      prepareRun({ ballTypeId: next });
    }
  };

  const handleCopyResult = async () => {
    const g = runRef.current;
    if (!g) return;
    const ok = await copyText(shareResultText(g));
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  // Main game loop: simulate, play sounds, draw canvas, refresh HUD.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let frame = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const g = runRef.current;
      if (!g) return;
      applyPadHold(padRef.current);
      if (g.status === "playing") {
        updateRun(g, dt);
        const sounds = drainSounds(g);
        if (soundOnRef.current && sounds.length > 0) {
          for (const name of sounds.slice(0, 8)) playSfx(name);
        }
        if (sounds.some((name) => name === "drain" || name === "tilt")) buzz(60);
        else if (sounds.some((name) => name === "jackpot" || name === "super" || name === "bossdown")) buzz(22);
        if (g.mode === "endless" && g.status === "playing" && frame % 90 === 0) {
          try {
            window.localStorage.setItem(SAVE_RUN_KEY, encodeRun(g));
          } catch {
            /* Ignore storage errors. */
          }
        }
        if (isRunOver(g)) settle(g);
      }
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const wantW = Math.round(VIEW_W * dpr);
          const wantH = Math.round(VIEW_H * dpr);
          if (canvas.width !== wantW || canvas.height !== wantH) {
            canvas.width = wantW;
            canvas.height = wantH;
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          drawGame(ctx, g, { reduceMotion: reduceMotionRef.current, time: now / 1000, colorBlind: colorBlindRef.current });
        }
      }
      frame++;
      if (frame % 3 === 0) setUi(snapshotHud(g));
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [settle]);

  // Draw the current frame whenever the HUD changes, so the table is never blank
  // before the animation loop starts or while the tab is in the background.
  useEffect(() => {
    const g = runRef.current;
    const canvas = canvasRef.current;
    if (!g || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const wantW = Math.round(VIEW_W * dpr);
    const wantH = Math.round(VIEW_H * dpr);
    if (canvas.width !== wantW || canvas.height !== wantH) {
      canvas.width = wantW;
      canvas.height = wantH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawGame(ctx, g, { reduceMotion, time: performance.now() / 1000, colorBlind });
  }, [ui, reduceMotion, colorBlind]);

  // Keyboard controls, with optional remapping.
  useEffect(() => {
    const typing = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const g = runRef.current;
      if (!g) return;
      const capturing = captureRef.current;
      if (capturing) {
        event.preventDefault();
        if (event.code === "Escape") {
          setCaptureAction(null);
          setKeyNotice("");
          return;
        }
        const taken = ACTION_IDS.find(
          (item) => item !== capturing && bindingsFor(keysRef.current, item).includes(event.code)
        );
        if (taken) {
          setKeyNotice(`${keyLabel(event.code)} is already used for ${ACTION_LABELS[taken]}. Pick another key.`);
        } else {
          setKeys((prev) => ({ ...prev, [capturing]: event.code }));
          setKeyNotice("");
        }
        setCaptureAction(null);
        return;
      }
      if (typing(event.target)) return;
      const action = actionForCode(event.code, keysRef.current);
      if (g.status === "ready") {
        if (action === "launch" || event.code === "Enter") {
          event.preventDefault();
          startRef.current();
        }
        return;
      }
      if (!action) return;
      if (g.status === "paused") {
        if (action === "pause") {
          event.preventDefault();
          pauseRef.current();
        }
        return;
      }
      if (g.status !== "playing") return;
      switch (action) {
        case "left":
          event.preventDefault();
          pressFlipper(g, "left", true);
          ensureAudio();
          buzz(8);
          break;
        case "right":
          event.preventDefault();
          pressFlipper(g, "right", true);
          ensureAudio();
          buzz(8);
          break;
        case "launch":
          event.preventDefault();
          if (!event.repeat) {
            ensureAudio();
            setPlunger(g, true);
            buzz(12);
          }
          break;
        case "flux":
          event.preventDefault();
          if (!event.repeat) {
            ensureAudio();
            activateFlux(g);
            buzz(12);
          }
          break;
        case "nudgeLeft":
          if (!event.repeat) nudge(g, -1);
          break;
        case "nudgeRight":
          if (!event.repeat) nudge(g, 1);
          break;
        case "pause":
          event.preventDefault();
          if (!event.repeat) pauseRef.current();
          break;
        default:
          break;
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (captureRef.current) return;
      const g = runRef.current;
      if (!g) return;
      const action = actionForCode(event.code, keysRef.current);
      if (action === "left") pressFlipper(g, "left", false);
      if (action === "right") pressFlipper(g, "right", false);
      if (action === "launch") setPlunger(g, false);
    };
    const onBlur = () => {
      const g = runRef.current;
      if (!g) return;
      pressFlipper(g, "left", false);
      pressFlipper(g, "right", false);
      cancelPlunger(g);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  // Auto-pause when the page goes to the background.
  useEffect(() => {
    const onVisibility = () => {
      const g = runRef.current;
      if (document.hidden && g && g.status === "playing") {
        pauseRun(g);
        setUi(snapshotHud(g));
        if (g.mode === "endless") {
          try {
            window.localStorage.setItem(SAVE_RUN_KEY, encodeRun(g));
          } catch {
            /* Ignore storage errors. */
          }
        }
      }
    };
    const onUnload = () => {
      const g = runRef.current;
      if (g && g.mode === "endless" && (g.status === "playing" || g.status === "paused")) {
        try {
          window.localStorage.setItem(SAVE_RUN_KEY, encodeRun(g));
        } catch {
          /* Ignore storage errors. */
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeunload", onUnload);
    window.addEventListener("pagehide", onUnload);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeunload", onUnload);
      window.removeEventListener("pagehide", onUnload);
    };
  }, []);

  // Canvas pointer input: left half is the left flipper, right half is the right flipper.
  const onCanvasPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const g = runRef.current;
    if (!g || g.status !== "playing") return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const side: "left" | "right" = event.clientX - rect.left < rect.width / 2 ? "left" : "right";
    pointerSidesRef.current.set(event.pointerId, side);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* Pointer capture is optional. */
    }
    pressFlipper(g, side, true);
    ensureAudio();
    buzz(8);
    event.preventDefault();
  };

  const releaseCanvasPointer = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const side = pointerSidesRef.current.get(event.pointerId);
    if (!side) return;
    pointerSidesRef.current.delete(event.pointerId);
    const g = runRef.current;
    if (g) pressFlipper(g, side, false);
  };

  const flipperDown = (side: "left" | "right", event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* Pointer capture is optional. */
    }
    const g = runRef.current;
    if (!g) return;
    ensureAudio();
    pressFlipper(g, side, true);
    buzz(8);
  };

  const flipperUp = (side: "left" | "right") => {
    const g = runRef.current;
    if (g) pressFlipper(g, side, false);
  };

  const launchDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* Pointer capture is optional. */
    }
    const g = runRef.current;
    if (!g) return;
    ensureAudio();
    setPlunger(g, true);
    buzz(12);
  };

  const launchUp = () => {
    const g = runRef.current;
    if (g) setPlunger(g, false);
  };

  const fluxDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    const g = runRef.current;
    if (!g) return;
    ensureAudio();
    if (activateFlux(g)) {
      setUi(snapshotHud(g));
      buzz(12);
    }
  };

  const toggleSound = () => {
    setSoundOn((value) => {
      const next = !value;
      if (next) ensureAudio();
      return next;
    });
  };

  const handleResumeRun = () => {
    if (busy) return;
    const g = savedRun;
    if (!g) return;
    ensureAudio();
    resumeRun(g);
    runRef.current = g;
    settledRef.current = false;
    setMode("endless");
    setTableId(g.tableId);
    setCustomChoice(null);
    setOverlayDismissed(false);
    setNewMedals([]);
    setUi(snapshotHud(g));
  };

  const handleCopyLink = async () => {
    const g = runRef.current;
    if (!g || typeof window === "undefined") return;
    const query = shareQuery(g, customChoice, true);
    const ok = await copyText(`${window.location.origin}${window.location.pathname}${query}`);
    if (ok) {
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 1800);
    }
  };

  const handleBuilderChange = <K extends keyof CustomChoice>(field: K, value: CustomChoice[K]) => {
    setBuilder((prev) => ({ ...prev, [field]: value }));
  };

  const builderIssues = customTableIssues(builder);
  const builderCode = builderIssues.length === 0 ? encodeCustomChoice(builder) : "";

  const handlePlayCustom = () => {
    if (busy || builderIssues.length > 0) return;
    ensureAudio();
    const nextMode: ModeId = mode === "daily" || mode === "endless" ? "classic" : mode;
    setMode(nextMode);
    setCustomChoice(builder);
    prepareRun({ mode: nextMode, custom: builder });
  };

  const handleCopyCode = async () => {
    if (!builderCode) return;
    const ok = await copyText(builderCode);
    if (ok) {
      setCustomCode(builderCode);
      setNotice("Custom table code copied.");
    }
  };

  const handleLoadCode = () => {
    const decoded = decodeCustomChoice(customCode.trim());
    if (!decoded) {
      setNotice("That custom table code is not valid.");
      return;
    }
    setBuilder(decoded);
    setNotice("Code loaded. Press Play custom table.");
  };

  const handleDismissCoach = () => {
    setCoachSeen(true);
    setCoachReopen(false);
    try {
      window.localStorage.setItem(COACH_KEY, "1");
    } catch {
      /* Ignore storage errors. */
    }
  };

  const handleShowCoach = () => setCoachReopen(true);

  const loadBoard = useCallback(async (which: "daily" | "endless") => {
    setBoard((prev) => ({ ...prev, loading: true, error: "" }));
    try {
      const query = which === "daily" ? `?mode=daily&day=${utcDayKey()}` : "?mode=endless";
      const res = await fetch(`/api/fluxball/scores${query}`, { cache: "no-store" });
      if (!res.ok) throw new Error("load failed");
      const data = await res.json();
      setBoard({
        entries: Array.isArray(data.entries) ? data.entries : [],
        signedIn: Boolean(data.signedIn),
        loading: false,
        error: "",
        me: data.me ?? null,
      });
    } catch {
      setBoard({ entries: [], signedIn: false, loading: false, error: "Scores are offline right now.", me: null });
    }
  }, []);

  useEffect(() => {
    if (!panelOpen || !hydrated) return;
    void loadBoard(boardMode);
  }, [panelOpen, boardMode, hydrated, loadBoard]);

  const bestShown = Math.max(best, ui.status === "over" ? ui.score : 0);
  const table = {
    name: ui.tableName,
    feature: ui.tableFeature,
    tagline: ui.tableTagline,
    boss: ui.tableBoss,
  };
  const modeInfo = modeById(mode) ?? MODES[0];
  const activeEvent = ui.eventName ? { name: ui.eventName, desc: ui.eventDesc } : null;
  const canPause = ui.status === "playing" || ui.status === "paused";
  const showReady = ui.status === "ready";
  const showPaused = ui.status === "paused";
  const showOver = ui.status === "over" && !overlayDismissed;
  const awaitLabel = ui.awaitingLaunch ? "Hold to charge, release to launch" : "Ball in play";
  const statCards = [
    { label: "Score", value: formatScore(ui.score) },
    { label: mode === "time" ? "Time" : "Balls", value: mode === "time" ? formatClock(ui.timeLeft) : String(ui.ballsLeft) },
    { label: "Best", value: formatScore(bestShown) },
    { label: "Multiplier", value: `×${ui.multiplier}` },
    { label: "Combo", value: String(ui.combo) },
    { label: "Flux", value: ui.fluxReady ? "READY" : `${Math.round(ui.flux)}%` },
  ];

  return (
    <div className="card flux-shell">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
        <button type="button" onClick={handleNewGame} className="btn-primary">
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> New game
        </button>
        <button type="button" onClick={handlePause} className="btn-secondary" disabled={!canPause}>
          {ui.status === "paused" ? (
            <Play className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Pause className="h-4 w-4" aria-hidden="true" />
          )}
          {ui.status === "paused" ? "Resume" : "Pause"}
        </button>
        {savedRun && !busy && (
          <button type="button" onClick={handleResumeRun} className="btn-secondary">
            <Play className="h-4 w-4" aria-hidden="true" /> Resume Endless run
          </button>
        )}
        <div className={`flux-stats ml-auto flex flex-wrap items-center gap-2${largeText ? " flux-zoom" : ""}`}>
          {statCards.map((stat) => (
            <div key={stat.label} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-center">
              <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">{stat.label}</p>
              <p className={`text-sm font-semibold ${stat.value === "READY" ? "text-amber-600" : "text-slate-900"}`}>
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="p-3 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Game mode">
            <span className="mr-1 text-xs font-semibold tracking-wider text-slate-500 uppercase">Mode</span>
            {MODES.map((item) => {
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectMode(item.id)}
                  aria-pressed={active}
                  disabled={busy}
                  title={item.blurb}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    active
                      ? "border-fuchsia-500 bg-fuchsia-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                  }`}
                >
                  {item.short}
                </button>
              );
            })}
            {mode === "daily" && (
              <span className="ml-1 text-[11px] text-slate-500">
                {dayString} · <ResetCountdown label="Next in" />
              </span>
            )}
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPanelOpen((value) => !value)}
              aria-expanded={panelOpen}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                panelOpen
                  ? "border-fuchsia-300 bg-fuchsia-50 text-fuchsia-700"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Tables &amp; garage
            </button>
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={soundOn}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                soundOn
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              {soundOn ? <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> : <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />}
              Sound: {soundOn ? "On" : "Off"}
            </button>
            <button
              type="button"
              onClick={() => setReduceMotion((value) => !value)}
              aria-pressed={reduceMotion}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                reduceMotion
                  ? "border-fuchsia-300 bg-fuchsia-50 text-fuchsia-700"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              {reduceMotion ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
              Reduce motion: {reduceMotion ? "On" : "Off"}
            </button>
          </div>
        </div>

        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="rounded-full bg-slate-900 px-2.5 py-1 font-semibold text-fuchsia-300">
            {table.name} · {table.feature}
          </span>
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-500">{modeInfo.name}</span>
          {ui.tableSpecial && (
            <span
              className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 font-semibold text-sky-700"
              title={SPECIAL_INFO[ui.tableSpecial].blurb}
            >
              {SPECIAL_INFO[ui.tableSpecial].name}
            </span>
          )}
          {ui.mode === "endless" && (
            <span className="rounded-full border border-fuchsia-200 bg-fuchsia-50 px-2.5 py-1 font-semibold text-fuchsia-700">
              Round {ui.round}
            </span>
          )}
          {activeEvent && (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-amber-700">
              {activeEvent.name}: {activeEvent.desc}
            </span>
          )}
        </div>

        <div className="flux-play-area mt-3 flex flex-col items-center gap-4 lg:flex-row lg:items-start lg:justify-center">
          {/* Playfield */}
          <div className="flux-stage relative mx-auto w-full max-w-[430px] shrink-0 touch-none select-none">
            <canvas
              ref={canvasRef}
              width={VIEW_W * 2}
              height={VIEW_H * 2}
              style={{ aspectRatio: `${VIEW_W} / ${VIEW_H}` }}
              className="block h-auto w-full cursor-pointer rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl"
              onPointerDown={onCanvasPointerDown}
              onPointerUp={releaseCanvasPointer}
              onPointerCancel={releaseCanvasPointer}
              onLostPointerCapture={releaseCanvasPointer}
              aria-label={`${table.name} pinball table`}
            />

            {showReady && (
              <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-slate-950/30 p-4">
                <div className="w-full max-w-[330px] rounded-2xl border border-white/15 bg-slate-950/88 p-5 text-center text-white shadow-2xl">
                  <p className="text-[10px] font-semibold tracking-[0.28em] text-fuchsia-300 uppercase">
                    Fluxball 2030{ui.mode === "endless" ? ` · Round ${ui.round}` : ""}
                  </p>
                  <h3 className="mt-1 text-2xl font-semibold tracking-tight">{table.name}</h3>
                  <p className="mt-1 text-[13px] leading-5 text-slate-300">{table.tagline}</p>
                  <p className="mt-2 text-[12px] leading-5 text-slate-400">{modeInfo.blurb}</p>
                  {ui.tableSpecial && (
                    <p className="mt-2 rounded-lg border border-sky-300/40 bg-sky-400/10 px-3 py-1.5 text-[11px] leading-4 font-semibold text-sky-200">
                      {SPECIAL_INFO[ui.tableSpecial].name}: {SPECIAL_INFO[ui.tableSpecial].blurb}
                    </p>
                  )}
                  {activeEvent && (
                    <p className="mt-2 rounded-full border border-amber-300/40 bg-amber-400/10 px-3 py-1 text-[11px] font-semibold text-amber-200">
                      {activeEvent.name}: {activeEvent.desc}
                    </p>
                  )}
                  <p className="mt-3 text-[11px] text-slate-400">
                    Boss: <span className="font-semibold text-rose-300">{table.boss}</span> · Ball:{" "}
                    <span className="font-semibold text-sky-300">{ui.ballTypeName}</span>
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <button type="button" onClick={handleStart} className="btn-primary">
                      <Play className="h-4 w-4" aria-hidden="true" /> Launch ball
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
                    >
                      <Link2 className="h-3.5 w-3.5" aria-hidden="true" /> {linkCopied ? "Link copied!" : "Copy link"}
                    </button>
                  </div>
                  <p className="mt-3 text-[11px] leading-4 text-slate-400">
                    {keyText(keys, "left")} / {keyText(keys, "right")} flippers · {keyText(keys, "launch")} launch ·{" "}
                    {keyText(keys, "flux")} Flux · {keyText(keys, "nudgeLeft")} / {keyText(keys, "nudgeRight")} nudge
                  </p>
                  <p className="mt-1 text-[11px] leading-4 text-slate-400">
                    Gamepad: stick flips, X pulls the plunger, A fires Flux, Start pauses.
                  </p>
                </div>
              </div>
            )}

            {showPaused && (
              <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-slate-950/45 p-4">
                <div className="w-full max-w-[250px] rounded-2xl border border-white/15 bg-slate-950/90 p-5 text-center text-white shadow-2xl">
                  <h3 className="text-2xl font-semibold tracking-tight">Paused</h3>
                  <p className="mt-1 text-[13px] text-slate-300">Take a breath. The ball will wait.</p>
                  <button type="button" onClick={handlePause} className="btn-primary mt-4">
                    <Play className="h-4 w-4" aria-hidden="true" /> Resume
                  </button>
                </div>
              </div>
            )}

            {showOver && (
              <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-slate-950/50 p-4">
                <div className="w-full max-w-[330px] rounded-2xl border border-white/15 bg-slate-950/92 p-5 text-center text-white shadow-2xl">
                  <p className="text-[10px] font-semibold tracking-[0.28em] text-fuchsia-300 uppercase">
                    {mode === "time" ? "Time up" : "Game over"}
                  </p>
                  <h3 className="mt-1 text-2xl font-semibold tracking-tight">{table.name}</h3>
                  <p className="mt-1 text-3xl font-semibold tracking-tight text-fuchsia-200">{formatScore(ui.score)}</p>
                  <p className="mt-1 text-[12px] text-slate-300">
                    {mode === "endless"
                      ? `Best endless run: ${formatScore(bestShown)} · Reached round ${ui.round}`
                      : `Best on this table: ${formatScore(bestShown)}`}
                    {mode === "daily" ? ` · Daily best: ${formatScore(dailyToday)}` : ""}
                  </p>
                  <div className="mt-3 grid w-full grid-cols-2 gap-1.5 text-[11px]">
                    <div className="rounded-lg bg-white/8 px-2 py-1.5">
                      Missions <span className="font-semibold text-white">{ui.missionsDone}/{ui.missionTotal}</span>
                    </div>
                    <div className="rounded-lg bg-white/8 px-2 py-1.5">
                      Best combo <span className="font-semibold text-white">{ui.stats.maxCombo}</span>
                    </div>
                    <div className="rounded-lg bg-white/8 px-2 py-1.5">
                      Jackpots <span className="font-semibold text-white">{ui.stats.jackpots}</span>
                    </div>
                    <div className="rounded-lg bg-white/8 px-2 py-1.5">
                      Bosses <span className="font-semibold text-white">{ui.stats.bosses}</span>
                    </div>
                  </div>
                  <p className="mt-2 text-[12px] font-semibold text-emerald-300">
                    +{formatScore(creditsEarned(ui.score))} credits earned
                  </p>
                  {newMedals.length > 0 && (
                    <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-3 py-1 text-[11px] font-semibold text-amber-200">
                      <Award className="h-3.5 w-3.5" aria-hidden="true" /> New badge: {newMedals.join(", ")}
                    </p>
                  )}
                  {boardNotice && <p className="mt-1 text-[11px] text-slate-300">{boardNotice}</p>}
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <button type="button" onClick={handleNewGame} className="btn-primary">
                      <RotateCcw className="h-4 w-4" aria-hidden="true" /> Play again
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyResult}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" /> {copied ? "Copied!" : "Copy result"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOverlayDismissed(true)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-transparent px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/10"
                    >
                      View table
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* HUD column */}
          <div className={`flux-hud flex w-full max-w-[430px] flex-col gap-3 lg:w-[300px]${largeText ? " flux-hud-large" : ""}`}>
            {(!coachSeen || coachReopen) && (
              <div className="rounded-2xl border border-fuchsia-200 bg-fuchsia-50 p-4">
                <h3 className="text-xs font-semibold tracking-wider text-fuchsia-700 uppercase">Coach tips</h3>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-[12px] leading-5 text-slate-700">
                  <li>Hold {keyText(keys, "launch")} to pull the spring. Release to launch the ball.</li>
                  <li>Tap {keyText(keys, "left")} and {keyText(keys, "right")} to flip. Hit bumpers, targets and ramps.</li>
                  <li>Watch the dashed ring on the table. It shows the next mission or boss target.</li>
                  <li>Fill Flux, then press {keyText(keys, "flux")} for a strong power.</li>
                  <li>Clear all missions to wake the boss. Hit the gold core to win.</li>
                </ol>
                <button type="button" onClick={handleDismissCoach} className="btn-secondary mt-3">
                  <Check className="h-4 w-4" aria-hidden="true" /> Got it
                </button>
              </div>
            )}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">Flux power</h3>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                  <Zap className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                  {ui.fluxReady ? "Ready - press Shift" : `${Math.round(ui.flux)}%`}
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full transition-[width] duration-150 ${
                    ui.fluxReady ? "bg-amber-400" : "bg-fuchsia-500"
                  }`}
                  style={{ width: `${Math.max(2, Math.min(100, ui.flux))}%` }}
                />
              </div>
              <p className="mt-2 text-sm font-semibold text-slate-900">Next: {ui.nextPowerName}</p>
              <p className="mt-0.5 text-[12px] leading-5 text-slate-500">{ui.nextPowerBlurb}</p>
              {ui.effects.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ui.effects.map((effect) => (
                    <span
                      key={effect.id}
                      className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-slate-900 ring-1 ring-slate-300 ring-inset"
                      style={{ backgroundColor: `${effect.color}22`, color: effect.color }}
                    >
                      {effect.name} {effect.time.toFixed(1)}s
                    </span>
                  ))}
                </div>
              )}
              {(ui.saveTimer > 0 || ui.shields > 0) && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ui.saveTimer > 0 && (
                    <span className="rounded-full bg-sky-100 px-2.5 py-1 text-[11px] font-semibold text-sky-700">
                      Ball save {ui.saveTimer.toFixed(1)}s
                    </span>
                  )}
                  {ui.shields > 0 && (
                    <span className="rounded-full bg-teal-100 px-2.5 py-1 text-[11px] font-semibold text-teal-700">
                      Energy shield ×{ui.shields}
                    </span>
                  )}
                </div>
              )}
              <p className="mt-2 text-[11px] text-slate-500">Hit bumpers, targets and ramps to charge Flux. Then press Shift or tap FLUX.</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">Mission</h3>
                <span className="text-[11px] font-semibold text-slate-500">
                  {ui.missionsDone}/{ui.missionTotal} done
                </span>
              </div>
              {ui.activeMission ? (
                <>
                  <p className="mt-1.5 text-sm font-semibold text-slate-900">{ui.activeMission.title}</p>
                  <p className="mt-0.5 text-[12px] leading-5 text-slate-500">{ui.activeMission.detail}</p>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-fuchsia-500 transition-[width] duration-150"
                      style={{ width: `${Math.min(100, (ui.activeMission.progress / ui.activeMission.goal) * 100)}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] font-semibold text-slate-500">
                    {ui.activeMission.progress} / {ui.activeMission.goal}
                  </p>
                </>
              ) : (
                <p className="mt-1.5 text-sm font-semibold text-emerald-600">
                  {ui.boss.active ? `All missions done. Fight ${ui.boss.name}!` : "All missions done."}
                </p>
              )}

              <div className="mt-3 border-t border-slate-100 pt-3">
                {ui.boss.active ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-rose-600">Boss: {ui.boss.name}</p>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {ui.boss.hp}/{ui.boss.maxHp}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-rose-100">
                      <div
                        className="h-full rounded-full bg-rose-500 transition-[width] duration-150"
                        style={{ width: `${Math.max(0, (ui.boss.hp / Math.max(1, ui.boss.maxHp)) * 100)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">Hit the gold core at the top to damage the boss.</p>
                  </>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-slate-600">
                      <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                      {ui.jackpotLabel}
                    </span>
                    <span className="text-sm font-semibold text-amber-600">{formatScore(ui.jackpotValue)}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">Launch lane</h3>
              <p className="mt-1.5 text-[12px] font-semibold text-slate-800">
                {ui.status === "ready" ? "Press Launch ball to start" : awaitLabel}
              </p>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-sky-500 transition-[width] duration-75"
                  style={{ width: `${Math.round(ui.plungerCharge * 100)}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] leading-4 text-slate-500">
                Hold {keyText(keys, "launch")} or LAUNCH to pull the spring. Release to fire. A short tap still reaches the top.
              </p>
            </div>
          </div>
        </div>

        {/* Touch and mouse controls */}
        <div className="flux-controls">
        <div className="mx-auto mt-4 grid max-w-[430px] grid-cols-2 gap-2 sm:grid-cols-4">
          <button
            type="button"
            onPointerDown={(event) => flipperDown("left", event)}
            onPointerUp={() => flipperUp("left")}
            onPointerCancel={() => flipperUp("left")}
            onLostPointerCapture={() => flipperUp("left")}
            onContextMenu={(event) => event.preventDefault()}
            className="h-16 touch-none rounded-2xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 shadow-xs transition select-none active:translate-y-0.5 active:bg-fuchsia-50"
          >
            <span className="block text-base">◀ Left flipper</span>
            <span className="block text-[10px] font-normal text-slate-500">or {keyText(keys, "left")}</span>
          </button>
          <button
            type="button"
            onPointerDown={launchDown}
            onPointerUp={launchUp}
            onPointerCancel={launchUp}
            onLostPointerCapture={launchUp}
            onContextMenu={(event) => event.preventDefault()}
            className="h-16 touch-none rounded-2xl border border-slate-300 bg-slate-900 text-sm font-semibold text-white shadow-xs transition select-none active:translate-y-0.5 active:bg-slate-700"
          >
            <span className="block text-base">Launch</span>
            <span className="block text-[10px] font-normal text-slate-300">hold {keyText(keys, "launch")}</span>
          </button>
          <button
            type="button"
            onPointerDown={(event) => flipperDown("right", event)}
            onPointerUp={() => flipperUp("right")}
            onPointerCancel={() => flipperUp("right")}
            onLostPointerCapture={() => flipperUp("right")}
            onContextMenu={(event) => event.preventDefault()}
            className="h-16 touch-none rounded-2xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 shadow-xs transition select-none active:translate-y-0.5 active:bg-fuchsia-50"
          >
            <span className="block text-base">Right flipper ▶</span>
            <span className="block text-[10px] font-normal text-slate-500">or {keyText(keys, "right")}</span>
          </button>
          <button
            type="button"
            onPointerDown={fluxDown}
            disabled={!ui.fluxReady || ui.status !== "playing"}
            className={`h-16 touch-none rounded-2xl border text-sm font-semibold shadow-xs transition select-none active:translate-y-0.5 ${
              ui.fluxReady && ui.status === "playing"
                ? "border-amber-300 bg-amber-400 text-slate-900 active:bg-amber-300"
                : "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
            }`}
          >
            <span className="block text-base">FLUX · {ui.nextPowerName}</span>
            <span className="block text-[10px] font-normal opacity-80">{keyText(keys, "flux")}</span>
          </button>
        </div>
        <div className="mx-auto mt-2 flex max-w-[430px] items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              const g = runRef.current;
              if (g) {
                ensureAudio();
                nudge(g, -1);
              }
            }}
            disabled={ui.status !== "playing"}
            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-slate-300 disabled:opacity-50"
          >
            Nudge ◀ ({keyText(keys, "nudgeLeft")})
          </button>
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            {ui.tilt > 66 ? "Tilt danger" : ui.tilt > 0 ? "Tilt warning" : "Use nudges with care"}
          </span>
          <button
            type="button"
            onClick={() => {
              const g = runRef.current;
              if (g) {
                ensureAudio();
                nudge(g, 1);
              }
            }}
            disabled={ui.status !== "playing"}
            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-slate-300 disabled:opacity-50"
          >
            Nudge ▶ ({keyText(keys, "nudgeRight")})
          </button>
        </div>
        </div>

        {/* Tables, balls, settings */}
        {panelOpen && (
          <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Tables &amp; garage</h3>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-600">
                <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                Credits: {formatScore(profile.credits)}
              </span>
            </div>

            <h4 className="mt-4 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Choose a table</h4>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {TABLES.map((item) => {
                const selected = item.id === ui.tableId;
                const disabled = busy || mode === "daily" || mode === "endless";
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTable(item.id)}
                    disabled={disabled}
                    aria-pressed={selected}
                    className={`rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      selected
                        ? "border-fuchsia-400 bg-white shadow-sm ring-2 ring-fuchsia-100"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.palette.accent }}
                      />
                      <span className="text-sm font-semibold text-slate-900">{item.name}</span>
                    </span>
                    <span className="mt-1 block text-[11.5px] leading-4 text-slate-500">{item.tagline}</span>
                    {item.special && (
                      <span className="mt-1 block text-[11px] leading-4 text-sky-700">
                        <span className="font-semibold">{SPECIAL_INFO[item.special].name}:</span> {SPECIAL_INFO[item.special].blurb}
                      </span>
                    )}
                    <span className="mt-1.5 flex flex-wrap gap-1">
                      {MASTERY_GOALS.map((goal) => {
                        const got = (profile.mastery[item.id] ?? []).includes(goal.id);
                        return (
                          <span
                            key={goal.id}
                            title={goal.blurb}
                            className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                              got ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-400"
                            }`}
                          >
                            {got && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
                            {goal.name}
                          </span>
                        );
                      })}
                    </span>
                    <span className="mt-1 block text-[11px] text-slate-500">
                      Boss: {item.boss} · Best: {formatScore(profile.best[item.id] ?? 0)}
                    </span>
                  </button>
                );
              })}
            </div>
            {mode === "daily" && (
              <p className="mt-2 text-[11px] text-slate-500">Daily Challenge picks the table and event for the date.</p>
            )}
            {mode === "endless" && (
              <p className="mt-2 text-[11px] text-slate-500">
                Endless Flux builds a new random table every round. Clear all missions and beat the boss to roll the next table.
              </p>
            )}

            <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
              <h4 className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <Wrench className="h-3.5 w-3.5" aria-hidden="true" /> Custom table builder
              </h4>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                <label className="block text-[11px] font-semibold text-slate-600">
                  Table name
                  <input
                    type="text"
                    maxLength={24}
                    value={builder.name}
                    onChange={(event) => handleBuilderChange("name", event.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-normal text-slate-900"
                  />
                </label>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Bumpers
                  <select
                    value={builder.bumper}
                    onChange={(event) => handleBuilderChange("bumper", Number(event.target.value))}
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-normal text-slate-900"
                  >
                    {CUSTOM_OPTIONS.bumpers.map((label, index) => (
                      <option key={label} value={index}>{label}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Targets
                  <select
                    value={builder.target}
                    onChange={(event) => handleBuilderChange("target", Number(event.target.value))}
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-normal text-slate-900"
                  >
                    {CUSTOM_OPTIONS.targets.map((label, index) => (
                      <option key={label} value={index}>{label}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Spinner
                  <select
                    value={builder.spinner}
                    onChange={(event) => handleBuilderChange("spinner", Number(event.target.value))}
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-normal text-slate-900"
                  >
                    {CUSTOM_OPTIONS.spinners.map((label, index) => (
                      <option key={label} value={index}>{label}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Look
                  <select
                    value={builder.palette}
                    onChange={(event) => handleBuilderChange("palette", Number(event.target.value))}
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-normal text-slate-900"
                  >
                    {CUSTOM_OPTIONS.palettes.map((label, index) => (
                      <option key={label} value={index}>{label}</option>
                    ))}
                  </select>
                </label>
              </div>
              {builderIssues.length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-[11.5px] text-rose-600">
                  {builderIssues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button type="button" onClick={handlePlayCustom} disabled={busy || builderIssues.length > 0} className="btn-primary">
                  <Play className="h-4 w-4" aria-hidden="true" /> Play custom table
                </button>
                <button type="button" onClick={handleCopyCode} disabled={!builderCode} className="btn-secondary">
                  <Copy className="h-4 w-4" aria-hidden="true" /> Copy code
                </button>
                <span className="text-[11px] text-slate-500">Custom tables use Classic, Mayhem, Time or Boss Rush rules.</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <input
                  type="text"
                  value={customCode}
                  onChange={(event) => setCustomCode(event.target.value)}
                  placeholder="Paste an FB1-... table code"
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-900"
                />
                <button type="button" onClick={handleLoadCode} className="btn-secondary">Load code</button>
              </div>
            </div>

            <h4 className="mt-5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Ball</h4>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {BALL_TYPES.map((ball) => {
                const owned = profile.unlocked.includes(ball.id);
                const selected = ball.id === ballTypeId;
                return (
                  <div
                    key={ball.id}
                    className={`flex items-start justify-between gap-2 rounded-xl border bg-white p-3 ${
                      selected ? "border-fuchsia-400 ring-2 ring-fuchsia-100" : "border-slate-200"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">{ball.name}</p>
                      <p className="mt-0.5 text-[11.5px] leading-4 text-slate-500">{ball.blurb}</p>
                    </div>
                    {owned ? (
                      <button
                        type="button"
                        onClick={() => handleSelectBall(ball.id)}
                        disabled={busy || selected}
                        aria-pressed={selected}
                        className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition disabled:cursor-not-allowed ${
                          selected
                            ? "border-fuchsia-300 bg-fuchsia-50 text-fuchsia-700"
                            : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 disabled:opacity-60"
                        }`}
                      >
                        {selected ? "Equipped" : "Equip"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleUnlockBall(ball.id)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 transition hover:bg-amber-100"
                      >
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        {formatScore(ball.cost)}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            {notice && <p className="mt-2 text-[11.5px] font-semibold text-fuchsia-700">{notice}</p>}

            <div className="mt-5 grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <h4 className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <Trophy className="h-3.5 w-3.5" aria-hidden="true" /> Online leaderboards
                </h4>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {(["daily", "endless"] as const).map((which) => (
                    <button
                      key={which}
                      type="button"
                      onClick={() => setBoardMode(which)}
                      aria-pressed={boardMode === which}
                      className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                        boardMode === which
                          ? "border-fuchsia-300 bg-fuchsia-50 text-fuchsia-700"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      {which === "daily" ? "Daily" : "Endless"}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => void loadBoard(boardMode)}
                    disabled={board.loading}
                    className="ml-auto inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-slate-300 disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3 w-3 ${board.loading ? "animate-spin" : ""}`} aria-hidden="true" /> Refresh
                  </button>
                </div>
                {board.loading ? (
                  <p className="mt-2 text-[12px] text-slate-500">Loading scores...</p>
                ) : board.error ? (
                  <p className="mt-2 text-[12px] text-slate-500">{board.error}</p>
                ) : board.entries.length === 0 ? (
                  <p className="mt-2 text-[12px] text-slate-500">No scores posted yet.</p>
                ) : (
                  <ol className="mt-2 space-y-1">
                    {board.entries.slice(0, 10).map((entry) => (
                      <li key={`${entry.rank}-${entry.name}`} className="flex items-center justify-between gap-2 text-[12px] text-slate-600">
                        <span>
                          <span className="font-semibold text-slate-800">#{entry.rank}</span> {entry.name}
                          {boardMode === "endless" && entry.round > 0 ? ` · round ${entry.round}` : ""}
                        </span>
                        <span className="font-semibold text-slate-800">{formatScore(entry.score)}</span>
                      </li>
                    ))}
                  </ol>
                )}
                {board.me && (
                  <p className="mt-2 text-[11.5px] font-semibold text-fuchsia-700">
                    Your best: #{board.me.rank} · {formatScore(board.me.score)}
                    {boardMode === "endless" && board.me.round > 0 ? ` · round ${board.me.round}` : ""}
                  </p>
                )}
                <p className="mt-2 text-[11px] text-slate-500">
                  {board.signedIn ? "Your Daily and Endless runs post online when you finish." : "Sign in to post scores online."}
                </p>
                {boardNotice && <p className="mt-1 text-[11px] font-semibold text-emerald-700">{boardNotice}</p>}
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <h4 className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" /> Local stats
                </h4>
                <div className="mt-2 grid grid-cols-2 gap-1.5 text-[12px] sm:grid-cols-3">
                  {[
                    { label: "Runs", value: String(profile.lifetime.plays) },
                    { label: "Jackpots", value: String(profile.lifetime.jackpots) },
                    { label: "Bosses", value: String(profile.lifetime.bosses) },
                    { label: "Best combo", value: String(profile.lifetime.bestCombo) },
                    { label: "Best endless round", value: String(profile.lifetime.bestEndlessRound) },
                    { label: "Credits earned", value: formatScore(profile.lifetime.credits) },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg bg-slate-50 px-2 py-1.5">
                      <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">{item.label}</p>
                      <p className="text-sm font-semibold text-slate-900">{item.value}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-slate-500">Stats stay on this device.</p>
              </div>
            </div>

            <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
              <h4 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Display, audio &amp; keys</h4>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <label className="block text-[11px] font-semibold text-slate-600">
                  Volume {Math.round(volume * 100)}%
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={volume}
                    onChange={(event) => {
                      setVolume(Number(event.target.value));
                      ensureAudio();
                    }}
                    className="mt-2 block w-full"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setMusic((value) => !value)}
                  aria-pressed={music}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-semibold transition ${
                    music ? "border-fuchsia-300 bg-fuchsia-50 text-fuchsia-700" : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  <Music className="h-3.5 w-3.5" aria-hidden="true" /> Music: {music ? "On" : "Off"}
                </button>
                <button
                  type="button"
                  onClick={() => setColorBlind((value) => !value)}
                  aria-pressed={colorBlind}
                  className={`rounded-lg border px-2 py-2 text-[11px] font-semibold transition ${
                    colorBlind ? "border-fuchsia-300 bg-fuchsia-50 text-fuchsia-700" : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  Colour-blind palette: {colorBlind ? "On" : "Off"}
                </button>
                <button
                  type="button"
                  onClick={() => setLargeText((value) => !value)}
                  aria-pressed={largeText}
                  className={`rounded-lg border px-2 py-2 text-[11px] font-semibold transition ${
                    largeText ? "border-fuchsia-300 bg-fuchsia-50 text-fuchsia-700" : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  Larger HUD text: {largeText ? "On" : "Off"}
                </button>
              </div>
              <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {ACTION_IDS.map((action) => (
                  <div key={action} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-2 py-1.5 text-[12px]">
                    <span className="font-semibold text-slate-700">{ACTION_LABELS[action]}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setKeyNotice("");
                        setCaptureAction(captureAction === action ? null : action);
                      }}
                      aria-pressed={captureAction === action}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                        captureAction === action
                          ? "border-fuchsia-400 bg-fuchsia-50 text-fuchsia-700"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      {captureAction === action ? "Press a key..." : keyText(keys, action)}
                    </button>
                  </div>
                ))}
              </div>
              {captureAction && (
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Press a key to bind {ACTION_LABELS[captureAction]}. Press Esc to cancel.
                </p>
              )}
              {keyNotice && <p className="mt-1.5 text-[11px] font-semibold text-rose-600">{keyNotice}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setKeys({});
                    setCaptureAction(null);
                    setKeyNotice("");
                  }}
                  className="btn-secondary"
                >
                  Reset keys
                </button>
                <button type="button" onClick={handleShowCoach} className="btn-secondary">
                  Show coach tips
                </button>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <h4 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Controls</h4>
                <ul className="mt-2 space-y-1 text-[12px] leading-5 text-slate-600">
                  <li><span className="font-semibold text-slate-800">{keyText(keys, "left")}</span> left flipper · <span className="font-semibold text-slate-800">{keyText(keys, "right")}</span> right flipper</li>
                  <li><span className="font-semibold text-slate-800">{keyText(keys, "launch")}</span> hold to pull, release to launch</li>
                  <li><span className="font-semibold text-slate-800">{keyText(keys, "flux")}</span> fire the Flux power when the meter is full</li>
                  <li><span className="font-semibold text-slate-800">{keyText(keys, "nudgeLeft")} / {keyText(keys, "nudgeRight")}</span> nudge. Too many quick nudges cause a tilt lock.</li>
                  <li><span className="font-semibold text-slate-800">{keyText(keys, "pause")}</span> pause</li>
                  <li><span className="font-semibold text-slate-800">Touch</span> tap the left or right half of the table, or use the buttons.</li>
                  <li><span className="font-semibold text-slate-800">Gamepad</span> stick or D-pad works the flippers, X / LB / RT pulls the plunger, A or Y fires Flux, A confirms menus, B closes the score card, Start pauses.</li>
                </ul>
                <p className="mt-2 text-[11px] leading-4 text-slate-500">{PAD_HELP}</p>
                {padConnected && <p className="mt-1 text-[11px] font-semibold text-emerald-600">Gamepad connected.</p>}
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <h4 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Scoring</h4>
                <ul className="mt-2 space-y-1 text-[12px] leading-5 text-slate-600">
                  <li>Bumper 100 (hot bumpers 150) · slingshot 50 · spinner 250 per turn</li>
                  <li>Drop target 500 · full bank 5,000</li>
                  <li>Loop 3,000 · ramp 2,500 (2× ramp 5,000) · jackpot 25,000 (high jackpot 32,500) · super jackpot 100,000</li>
                  <li>Boss defeat 250,000. Finish all four missions to wake the boss.</li>
                  <li>Rapid hits build the combo multiplier up to ×8.</li>
                  <li>Credits come from your score: 1 credit per 500 points.</li>
                  <li>Each fixed table has one special part. Custom tables use Classic, Mayhem, Time or Boss Rush rules.</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {!panelOpen && (
          <p className="mt-4 text-center text-[11.5px] text-slate-500">
            Open <span className="font-semibold text-slate-700">Tables &amp; garage</span> to change table, unlock special balls and read the controls.
          </p>
        )}
      </div>
    </div>
  );
}
