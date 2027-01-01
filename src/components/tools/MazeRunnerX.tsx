"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  Copy,
  Eye,
  EyeOff,
  Heart,
  Lock,
  Map as MapIcon,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Star,
  Target,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import {
  ACHIEVEMENTS,
  CHALLENGES,
  ENEMIES,
  ENEMY_ORDER,
  LEVELS_PER_WORLD,
  MECHANICS,
  MODES,
  MODES_BY_ID,
  PLAY_H,
  PLAY_W,
  PLAY_X,
  PLAY_Y,
  POWERS,
  SKINS,
  UPGRADES,
  VIEW_H,
  VIEW_W,
  WORLDS,
  WORLD_COUNT,
  levelInWorld,
  worldForLevel,
  type HudState,
  type ModeId,
  type RunState,
  type UpgradeId,
} from "@/lib/mazerunnerx/content";
import {
  advanceAfterClear,
  beginRun,
  createRun,
  gameOverTitle,
  pauseRun,
  resumeRun,
  snapshotHud,
  tryDash,
  updateRun,
  usePhase,
  usePulse,
} from "@/lib/mazerunnerx/engine";
import { utcDayKey } from "@/lib/daily-date";
import { markDailyResult } from "@/lib/daily-status";
import ResetCountdown from "@/components/daily/ResetCountdown";
import {
  achievementList,
  bankRun,
  buySkin,
  buyUpgrade,
  defaultProgress,
  sanitizeProgress,
  selectSkin,
  skinList,
  totalStars,
  upgradeCost,
  xpProgress,
  type Progress,
} from "@/lib/mazerunnerx/progress";
import { ensureAudio, playSfx, setMusic, setMusicWorld } from "./mazerunnerx/audio";
import { drawGame } from "./mazerunnerx/render";
import { PAD_HELP } from "@/lib/gamepad";
import { useGamepad } from "@/lib/use-gamepad";

const PROGRESS_KEY = "tt-maze-runner-x-progress-v1";
const SOUND_KEY = "tt-maze-runner-x-sound-v1";
const MOTION_KEY = "tt-maze-runner-x-motion-v1";

const MODE_ORDER: ModeId[] = MODES.map((mode) => mode.id);

type PanelTab = "upgrades" | "skins" | "profile" | "leaderboards" | "guide";
type BoardMode = "daily" | "endless";
type BoardEntry = { rank: number; name: string; score: number; timeMs: number; maze: number };

function clampNum(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function timeText(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "—";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const t = Math.floor((seconds * 10) % 10);
  return `${m}:${String(s).padStart(2, "0")}.${t}`;
}

function Stars({ count, size = "text-base" }: { count: number; size?: string }) {
  return (
    <span className={`inline-flex items-center gap-0.5 ${size}`} aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map((n) => (
        <span key={n} className={n <= count ? "text-amber-300" : "text-slate-600"}>
          ★
        </span>
      ))}
    </span>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-center">
      <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">{label}</p>
      <p className="text-sm font-semibold text-slate-900">{value}</p>
    </div>
  );
}

function Bar({ pct, color }: { pct: number; color: string }) {
  return (
    <span className="block h-1.5 w-full overflow-hidden rounded-full bg-slate-900/10">
      <span
        className="block h-full rounded-full transition-[width]"
        style={{ width: `${Math.max(0, Math.min(100, pct * 100))}%`, backgroundColor: color }}
      />
    </span>
  );
}

function GuideContent() {
  return (
    <div className="space-y-3 text-left">
      <div>
        <p className="font-semibold text-white">Reading the screen</p>
        <p>You are the bright robot. Its blue core and eyes glow. Move with WASD, the arrow keys or a finger drag.</p>
        <p>Cyan orbs are the main goal. Coins, keys, data chips, golden relics and mystery boxes give extra score and coins.</p>
        <p>Every enemy has a red ▼ marker and a red glow. Red lines are laser beams. Step only on orange vents while they are cool.</p>
        <p>The exit is the green door. It opens when the goal is done. A green arrow points to it from the edge of the maze.</p>
        <p>Guardians have a blue shield bubble. Collect the 3 pink pylons to drop the shield, then touch the guardian. Do it 3 times.</p>
      </div>
      <div>
        <p className="font-semibold text-white">Controls</p>
        <p>Desktop: WASD or arrow keys to move. Space to dash. E for pulse. Shift for phase. M for the map. P or Escape to pause.</p>
        <p>Gamepad: D-pad or left stick moves. A dashes and confirms menus. X fires the pulse. Y activates phase. Start pauses or resumes, and B pauses too. {PAD_HELP}</p>
        <p>Fight back: dash into an enemy to knock it out. Pulse stuns nearby enemies first so the hit is easy.</p>
        <p>Phone: drag inside the maze to steer. Use the buttons below the game for Dash, Pulse, Phase and Map.</p>
        <p>Input is buffered: press a turn just before a corner and the robot takes it.</p>
      </div>
      <div>
        <p className="font-semibold text-white">Abilities</p>
        <p>
          <span className="font-medium text-white">Dash:</span> a quick burst of speed. You cannot be hurt during it, and you knock out any enemy you hit. +300 points.
        </p>
        <p>
          <span className="font-medium text-white">Pulse:</span> stuns nearby enemies for a moment and pushes them back. Stunned enemies cannot hurt you.
        </p>
        <p>
          <span className="font-medium text-white">Phase:</span> pass through cyan phase barriers and laser beams for 2.5 seconds.
        </p>
        <p>Shields block hits. A scanner shows hidden walls and relics. A magnet pulls orbs and coins toward you.</p>
      </div>
      <div>
        <p className="font-semibold text-white">Enemies</p>
        {ENEMY_ORDER.map((kind) => (
          <p key={kind}>
            <span className="font-medium text-white">{ENEMIES[kind].name}:</span> {ENEMIES[kind].desc}
          </p>
        ))}
      </div>
      <div>
        <p className="font-semibold text-white">Maze mechanics</p>
        {(Object.keys(MECHANICS) as (keyof typeof MECHANICS)[]).map((id) => (
          <p key={id}>
            <span className="font-medium text-white">{MECHANICS[id].name}:</span> {MECHANICS[id].desc}
          </p>
        ))}
      </div>
      <div>
        <p className="font-semibold text-white">Power-ups</p>
        {POWERS.map((p) => (
          <p key={p.id}>
            <span className="font-medium text-white">{p.name}:</span> {p.desc}
          </p>
        ))}
      </div>
      <div>
        <p className="font-semibold text-white">Stars and scoring</p>
        <p>One star: clear the maze. Two stars: also collect every coin and the relic (boss: beat the target time).</p>
        <p>Three stars: also beat the target time (boss: take no damage). Consecutive pickups raise the combo multiplier up to x5.</p>
      </div>
    </div>
  );
}

async function postOnlineScore(g: RunState): Promise<string> {
  if (g.mode !== "daily" && g.mode !== "endless") return "";
  try {
    const response = await fetch("/api/maze-runner-x/scores", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        mode: g.mode,
        score: Math.floor(g.score),
        timeMs: Math.max(g.mode === "daily" ? 1 : 0, Math.round(g.elapsed * 1000)),
        maze: Math.max(1, g.clearedMazes + 1),
      }),
    });
    const data = (await response.json().catch(() => ({}))) as { improved?: boolean; error?: string };
    if (response.status === 401) return "Sign in to post scores online.";
    if (!response.ok) return data.error || "Could not post the score online.";
    return data.improved ? "New result posted to the online board." : "Result sent. Your online best is better.";
  } catch {
    return "Offline. This result is saved in this browser only.";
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

export default function MazeRunnerX() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<RunState | null>(null);
  const progressRef = useRef<Progress>(defaultProgress());
  const bankedRunsRef = useRef<WeakSet<RunState>>(new WeakSet());
  const keysRef = useRef<Set<string>>(new Set());
  const joystickRef = useRef<{ active: boolean; pointerId: number; ox: number; oy: number; x: number; y: number }>({
    active: false,
    pointerId: -1,
    ox: 0,
    oy: 0,
    x: 0,
    y: 0,
  });
  const startLevelRef = useRef(1);
  const challengeRef = useRef(CHALLENGES[0].id);
  const mapRef = useRef(false);
  const mapDirtyRef = useRef(false);
  const soundRef = useRef(true);
  const motionRef = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const primaryRef = useRef<() => void>(() => {});
  const pauseRef = useRef<() => void>(() => {});
  const dashRef = useRef<() => void>(() => {});
  const pulseRef = useRef<() => void>(() => {});
  const phaseRef = useRef<() => void>(() => {});
  const mapToggleRef = useRef<() => void>(() => {});

  const [ui, setUi] = useState<HudState | null>(null);
  const [progress, setProgress] = useState<Progress>(() => defaultProgress());
  const [startLevel, setStartLevelState] = useState(1);
  const [challengeId, setChallengeIdState] = useState(CHALLENGES[0].id);
  const [showMap, setShowMap] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<PanelTab>("upgrades");
  const [copied, setCopied] = useState("");
  const [toast, setToast] = useState("");
  const [notice, setNotice] = useState("");
  const [boardMode, setBoardMode] = useState<BoardMode>("daily");
  const [board, setBoard] = useState<{
    entries: BoardEntry[];
    signedIn: boolean;
    loading: boolean;
    error: string;
    me: { rank: number; score: number; timeMs: number; maze: number } | null;
    players: number;
  }>({ entries: [], signedIn: false, loading: false, error: "", me: null, players: 0 });
  const [boardNotice, setBoardNotice] = useState("");
  const [boardVersion, setBoardVersion] = useState(0);
  const [bankInfo, setBankInfo] = useState<{ xp: number; coins: number } | null>(null);

  // Gamepad: D-pad or stick moves, A dashes (or confirms menus), X fires the
  // pulse, Y activates phase, Start pauses or resumes, B pauses or goes back.
  const { padRef } = useGamepad((action) => {
    const g = gameRef.current;
    if (!g) return;
    if (action === "confirm") {
      ensureAudio();
      if (g.status === "playing") dashRef.current();
      else primaryRef.current();
    } else if (action === "fire") {
      if (g.status === "playing") pulseRef.current();
    } else if (action === "aux") {
      if (g.status === "playing") phaseRef.current();
    } else if (action === "start" || action === "back") {
      if (g.status === "playing" || g.status === "paused") pauseRef.current();
      else if (action === "start") primaryRef.current();
    }
  });

  function setStartLevel(value: number): void {
    const next = clampNum(Math.round(value), 1, progressRef.current.maxLevel || 1);
    startLevelRef.current = next;
    setStartLevelState(next);
  }

  function setChallengeId(id: string): void {
    challengeRef.current = id;
    setChallengeIdState(id);
  }

  function saveProgress(next: Progress): void {
    progressRef.current = next;
    setProgress(next);
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
    } catch {
      /* Storage may be full or blocked. The game still runs. */
    }
  }

  function refreshUi(): void {
    const g = gameRef.current;
    if (g) setUi(snapshotHud(g));
  }

  function focusCanvas(): void {
    canvasRef.current?.focus({ preventScroll: true });
  }

  function freshRunFor(mode: ModeId, levelOverride?: number, challengeOverride?: string | null): RunState {
    const p = progressRef.current;
    if (mode === "daily") {
      return createRun({ mode, dailyDate: utcDayKey(), upgrades: p.upgrades });
    }
    if (mode === "challenge") {
      return createRun({ mode, challengeId: challengeOverride ?? challengeRef.current, upgrades: p.upgrades });
    }
    if (mode === "campaign") {
      const lvl = clampNum(levelOverride ?? startLevelRef.current, 1, p.maxLevel || 1);
      return createRun({ mode, level: lvl, upgrades: p.upgrades });
    }
    return createRun({ mode, upgrades: p.upgrades });
  }

  function loadReadyRun(mode: ModeId, levelOverride?: number): RunState {
    const g = freshRunFor(mode, levelOverride);
    gameRef.current = g;
    keysRef.current.clear();
    joystickRef.current.active = false;
    setBoardNotice("");
    setBankInfo(null);
    setUi(snapshotHud(g));
    return g;
  }

  function selectMode(mode: ModeId): void {
    const cur = gameRef.current;
    if (cur && (cur.status === "playing" || cur.status === "paused")) return;
    ensureAudio();
    if (mode === "campaign") setStartLevel(progressRef.current.maxLevel);
    loadReadyRun(mode);
    setCopied("");
    playSfx("select");
  }

  function selectChallenge(id: string): void {
    const cur = gameRef.current;
    if (cur && (cur.status === "playing" || cur.status === "paused")) return;
    ensureAudio();
    setChallengeId(id);
    if ((gameRef.current?.mode ?? "challenge") === "challenge") loadReadyRun("challenge", undefined);
    playSfx("select");
  }

  function handleNewRun(): void {
    const cur = gameRef.current;
    ensureAudio();
    const mode = cur?.mode ?? "campaign";
    loadReadyRun(mode, mode === "campaign" ? startLevelRef.current : undefined);
    setCopied("");
    playSfx("select");
  }

  function startFresh(mode: ModeId, levelOverride?: number): void {
    ensureAudio();
    const g = freshRunFor(mode, levelOverride);
    if (mode === "campaign") setStartLevel(g.level);
    gameRef.current = g;
    beginRun(g);
    setCopied("");
    setBoardNotice("");
    setBankInfo(null);
    refreshUi();
    focusCanvas();
  }

  function handlePrimary(): void {
    const g = gameRef.current;
    if (!g) return;
    ensureAudio();
    if (g.status === "ready") {
      beginRun(g);
      setCopied("");
      refreshUi();
      focusCanvas();
    } else if (g.status === "paused") {
      resumeRun(g);
      refreshUi();
      focusCanvas();
    } else if (g.status === "level-clear") {
      if ((g.mode === "classic" || g.mode === "endless") && advanceAfterClear(g)) {
        refreshUi();
        focusCanvas();
        return;
      }
      if (g.mode === "campaign") {
        const next = g.lastClear?.nextLevel;
        if (next) startFresh("campaign", next);
      } else {
        startFresh(g.mode);
      }
    } else if (g.status === "game-over") {
      startFresh(g.mode, g.mode === "campaign" ? g.level : undefined);
    } else if (g.status === "victory") {
      if (g.mode === "campaign") startFresh("endless");
      else startFresh(g.mode);
    }
  }

  function handlePauseToggle(): void {
    const g = gameRef.current;
    if (!g) return;
    ensureAudio();
    if (g.status === "playing") {
      pauseRun(g);
      refreshUi();
    } else if (g.status === "paused") {
      resumeRun(g);
      refreshUi();
      focusCanvas();
    }
  }

  function runAction(fn: (g: RunState) => boolean): void {
    const g = gameRef.current;
    if (!g || g.status !== "playing") return;
    ensureAudio();
    if (fn(g)) refreshUi();
    focusCanvas();
  }

  function toggleMap(): void {
    const next = !mapRef.current;
    mapRef.current = next;
    mapDirtyRef.current = true;
    setShowMap(next);
  }

  function toggleSound(): void {
    const next = !soundRef.current;
    soundRef.current = next;
    setSoundOn(next);
    try {
      localStorage.setItem(SOUND_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
    if (next) ensureAudio();
    else setMusic(false);
  }

  function toggleMotion(): void {
    const next = !motionRef.current;
    motionRef.current = next;
    setReduceMotion(next);
    mapDirtyRef.current = true;
    try {
      localStorage.setItem(MOTION_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  }

  function notify(message: string): void {
    setNotice(message);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 3200);
  }

  function syncReadyRunWithSelection(): void {
    const g = gameRef.current;
    if (!g || g.status !== "ready") return;
    loadReadyRun(g.mode, g.mode === "campaign" ? g.level : undefined);
  }

  function handleUpgrade(id: UpgradeId): void {
    ensureAudio();
    const result = buyUpgrade(progressRef.current, id);
    if (!result.ok) {
      notify(result.message);
      playSfx("select");
      return;
    }
    saveProgress(result.progress);
    syncReadyRunWithSelection();
    playSfx("upgrade");
    notify(result.message);
  }

  function handleSkin(id: string): void {
    ensureAudio();
    const p = progressRef.current;
    if (p.skin === id && p.skins.includes(id)) return;
    if (p.skins.includes(id)) {
      saveProgress(selectSkin(p, id));
      playSfx("select");
      return;
    }
    const result = buySkin(p, id);
    if (!result.ok) {
      notify(result.message);
      playSfx("select");
      return;
    }
    saveProgress(result.progress);
    playSfx("buy");
    notify(result.message);
  }

  function levelStep(delta: number): void {
    const cur = gameRef.current;
    if (cur && (cur.status === "playing" || cur.status === "paused")) return;
    const next = clampNum(startLevelRef.current + delta, 1, progressRef.current.maxLevel);
    if (next === startLevelRef.current) return;
    ensureAudio();
    setStartLevel(next);
    if ((gameRef.current?.mode ?? "campaign") === "campaign") loadReadyRun("campaign", next);
    playSfx("select");
  }

  function selectWorld(worldIdx: number): void {
    const cur = gameRef.current;
    if (cur && (cur.status === "playing" || cur.status === "paused")) return;
    const p = progressRef.current;
    const first = worldIdx * LEVELS_PER_WORLD + 1;
    if (first > p.maxLevel) return;
    ensureAudio();
    const target = clampNum(first, 1, p.maxLevel);
    loadReadyRun("campaign", target);
    setStartLevel(target);
    playSfx("select");
  }

  async function copy(label: string, text: string): Promise<void> {
    const ok = await copyText(text);
    if (!ok) {
      notify("Could not copy. Select the text by hand.");
      return;
    }
    setCopied(label);
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(""), 1800);
  }

  function handleCopyResult(): void {
    const g = gameRef.current;
    if (!g) return;
    const base = typeof window !== "undefined" ? window.location.href.split("?")[0].split("#")[0] : "";
    const modeName = MODES_BY_ID[g.mode].name;
    const result = g.lastClear
      ? `Score ${g.score.toLocaleString()} · Time ${timeText(g.lastClear.time)} · ${g.lastClear.stars}/3 stars`
      : `Score ${g.score.toLocaleString()} · ${g.failReason || "Run over"}`;
    void copy("Result copied", `Maze Runner X 2030 — ${modeName}: ${result}\n${base}`);
  }

  /* --------------------------- canvas pointer ---------------------------- */

  function canvasPoint(clientX: number, clientY: number): { x: number; y: number } | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * VIEW_W,
      y: ((clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  function onPointerDown(event: ReactPointerEvent<HTMLCanvasElement>): void {
    ensureAudio();
    const g = gameRef.current;
    if (!g || g.status !== "playing") return;
    const point = canvasPoint(event.clientX, event.clientY);
    if (!point) return;
    if (point.y < PLAY_Y || point.y > PLAY_Y + PLAY_H || point.x < PLAY_X || point.x > PLAY_X + PLAY_W) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const j = joystickRef.current;
    j.active = true;
    j.pointerId = event.pointerId;
    j.ox = point.x;
    j.oy = point.y;
    j.x = point.x;
    j.y = point.y;
    focusCanvas();
  }

  function onPointerMove(event: ReactPointerEvent<HTMLCanvasElement>): void {
    const j = joystickRef.current;
    if (!j.active || j.pointerId !== event.pointerId) return;
    const point = canvasPoint(event.clientX, event.clientY);
    if (!point) return;
    j.x = clampNum(point.x, 10, VIEW_W - 10);
    j.y = clampNum(point.y, 10, VIEW_H - 10);
  }

  function onPointerEnd(event: ReactPointerEvent<HTMLCanvasElement>): void {
    const j = joystickRef.current;
    if (!j.active || j.pointerId !== event.pointerId) return;
    j.active = false;
    j.pointerId = -1;
  }

  /* ------------------------------ effects ------------------------------ */

  useEffect(() => {
    let prog = defaultProgress();
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (raw) prog = sanitizeProgress(JSON.parse(raw));
    } catch {
      prog = defaultProgress();
    }
    let sound = true;
    let motion = false;
    try {
      if (localStorage.getItem(SOUND_KEY) === "0") sound = false;
      const rawMotion = localStorage.getItem(MOTION_KEY);
      if (rawMotion === "1") motion = true;
      else if (rawMotion === null && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) motion = true;
    } catch {
      /* keep defaults */
    }
    progressRef.current = prog;
    setProgress(prog);
    soundRef.current = sound;
    setSoundOn(sound);
    motionRef.current = motion;
    setReduceMotion(motion);
    startLevelRef.current = prog.maxLevel;
    setStartLevelState(prog.maxLevel);
    const wantsDaily = new URLSearchParams(window.location.search).get("mode") === "daily";
    const initial = wantsDaily
      ? createRun({ mode: "daily", dailyDate: utcDayKey(), upgrades: prog.upgrades })
      : createRun({ mode: "campaign", level: prog.maxLevel, upgrades: prog.upgrades });
    gameRef.current = initial;
    setUi(snapshotHud(initial));
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      setMusic(false);
    };
  }, []);

  useEffect(() => {
    primaryRef.current = handlePrimary;
    pauseRef.current = handlePauseToggle;
    dashRef.current = () => runAction(tryDash);
    pulseRef.current = () => runAction(usePulse);
    phaseRef.current = () => runAction(usePhase);
    mapToggleRef.current = toggleMap;
  });

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const g = gameRef.current;
      if (!g) return;
      const key = event.key;
      const lower = key.toLowerCase();
      const moveKey =
        key === "ArrowLeft" ||
        key === "ArrowRight" ||
        key === "ArrowUp" ||
        key === "ArrowDown" ||
        lower === "w" ||
        lower === "a" ||
        lower === "s" ||
        lower === "d";
      if (moveKey) {
        if (g.status === "playing" || g.status === "paused") {
          event.preventDefault();
          ensureAudio();
          keysRef.current.add(lower);
        }
        return;
      }
      if (key === " " || key === "Spacebar") {
        if (tag === "BUTTON") return;
        event.preventDefault();
        ensureAudio();
        if (g.status === "playing") {
          if (!event.repeat) dashRef.current();
        } else if (!event.repeat) primaryRef.current();
        return;
      }
      if (key === "Shift") {
        if (tag === "BUTTON") return;
        if (g.status === "playing" && !event.repeat) {
          event.preventDefault();
          phaseRef.current();
        }
        return;
      }
      if (lower === "e") {
        if (g.status === "playing" && !event.repeat) pulseRef.current();
        return;
      }
      if (lower === "m") {
        if (g.status === "playing" || g.status === "paused") {
          event.preventDefault();
          mapToggleRef.current();
        }
        return;
      }
      if (lower === "p" || key === "Escape") {
        event.preventDefault();
        if (g.status === "playing" || g.status === "paused") pauseRef.current();
        return;
      }
      if (key === "Enter") {
        if (tag === "BUTTON") return;
        if (g.status !== "playing") {
          event.preventDefault();
          primaryRef.current();
        }
      }
    }
    function onKeyUp(event: KeyboardEvent) {
      const lower = event.key.toLowerCase();
      keysRef.current.delete(lower);
      if (event.key === "Shift") keysRef.current.delete("shift");
    }
    function onBlur() {
      keysRef.current.clear();
      joystickRef.current.active = false;
      joystickRef.current.pointerId = -1;
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  // Auto-pause when the tab hides.
  useEffect(() => {
    function autoPause() {
      const g = gameRef.current;
      if (!g || g.status !== "playing") return;
      pauseRun(g);
      keysRef.current.clear();
      joystickRef.current.active = false;
      setUi(snapshotHud(g));
    }
    function onVisibility() {
      if (document.hidden) autoPause();
    }
    window.addEventListener("blur", autoPause);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", autoPause);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const loadBoard = useCallback(async (which: BoardMode) => {
    setBoard((prev) => ({ ...prev, loading: true, error: "" }));
    try {
      const query = which === "daily" ? `?mode=daily&day=${utcDayKey()}` : "?mode=endless";
      const res = await fetch(`/api/maze-runner-x/scores${query}`, { cache: "no-store" });
      if (!res.ok) throw new Error("load failed");
      const data = await res.json();
      setBoard({
        entries: Array.isArray(data.entries) ? data.entries : [],
        signedIn: Boolean(data.signedIn),
        loading: false,
        error: "",
        me: data.me ?? null,
        players: typeof data.players === "number" ? data.players : 0,
      });
    } catch {
      setBoard({ entries: [], signedIn: false, loading: false, error: "Scores are offline right now.", me: null, players: 0 });
    }
  }, []);

  useEffect(() => {
    if (!panelOpen || panelTab !== "leaderboards") return;
    void loadBoard(boardMode);
  }, [panelOpen, panelTab, boardMode, boardVersion, loadBoard]);

  // Main game loop.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let lastUiAt = 0;
    let lastStatus = "";
    let pausedFrameDrawn = false;
    let musicPlaying = false;
    let musicWorld = -1;

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const g = gameRef.current;
      if (g) {
        const keys = keysRef.current;
        let mx = (keys.has("arrowright") || keys.has("d") ? 1 : 0) - (keys.has("arrowleft") || keys.has("a") ? 1 : 0);
        let my = (keys.has("arrowdown") || keys.has("s") ? 1 : 0) - (keys.has("arrowup") || keys.has("w") ? 1 : 0);
        const pad = padRef.current;
        if (mx === 0 && my === 0) {
          if (pad.left || pad.right || pad.up || pad.down) {
            mx = (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
            my = (pad.down ? 1 : 0) - (pad.up ? 1 : 0);
          } else if (pad.x !== 0 || pad.y !== 0) {
            mx = pad.x;
            my = pad.y;
          }
        }
        const j = joystickRef.current;
        if (j.active) {
          const dx = (j.x - j.ox) / 34;
          const dy = (j.y - j.oy) / 34;
          const len = Math.hypot(dx, dy);
          if (len > 0.25) {
            mx = dx / Math.max(1, len);
            my = dy / Math.max(1, len);
          }
        }
        if (g.status === "playing") updateRun(g, dt, { mx, my });

        // Bank a finished or cleared run once.
        if ((g.status === "level-clear" || g.status === "game-over" || g.status === "victory") && !bankedRunsRef.current.has(g)) {
          bankedRunsRef.current.add(g);
          const result = bankRun(progressRef.current, g);
          saveProgress(result.progress);
          setBankInfo({ xp: result.xpEarned, coins: result.coinsEarned });
          if (result.unlocked.length > 0) {
            setToast(`Achievement unlocked: ${result.unlocked.map((item) => item.name).join(", ")}`);
            if (soundRef.current) playSfx("rare");
            if (toastTimer.current) clearTimeout(toastTimer.current);
            toastTimer.current = setTimeout(() => setToast(""), 4200);
          }
          const cleared = g.status === "level-clear" || g.status === "victory";
          if (g.mode === "daily") {
            markDailyResult("maze-runner-x", {
              ...(cleared ? { won: true } : {}),
              score: Math.floor(g.score),
            });
          }
          if ((g.mode === "daily" && cleared) || (g.mode === "endless" && g.status === "game-over")) {
            void postOnlineScore(g).then((message) => {
              if (message) setBoardNotice(message);
              setBoardVersion((value) => value + 1);
            });
          }
        }

        if (g.sfx.length > 0) {
          const list = g.sfx.splice(0);
          if (soundRef.current) for (const name of list) playSfx(name);
        }
        const wantMusic = soundRef.current && g.status === "playing";
        if (g.world !== musicWorld) {
          musicWorld = g.world;
          setMusicWorld(g.world);
        }
        if (wantMusic !== musicPlaying) {
          musicPlaying = wantMusic;
          setMusic(wantMusic);
        }

        if ((g.status === "playing" && now - lastUiAt > 70) || g.status !== lastStatus) {
          lastUiAt = now;
          lastStatus = g.status;
          setUi(snapshotHud(g));
        }
        // Draw one still frame when paused, then rest until the game resumes.
        if (g.status !== "paused" || !pausedFrameDrawn || mapDirtyRef.current) {
          const j2 = joystickRef.current;
          drawGame(canvasRef.current, g, now / 1000, motionRef.current, {
            skin: progressRef.current.skin,
            showMap: mapRef.current,
            joystick: j2.active ? { active: true, ox: j2.ox, oy: j2.oy, x: j2.x, y: j2.y } : null,
          });
          mapDirtyRef.current = false;
        }
        pausedFrameDrawn = g.status === "paused";
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      setMusic(false);
    };
  }, []);

  if (!ui) {
    return (
      <div className="card p-8 text-center">
        <p className="text-sm text-slate-500">Loading Maze Runner X 2030…</p>
      </div>
    );
  }

  const today = utcDayKey();
  const modeDef = MODES_BY_ID[ui.mode];
  const best = Math.max(
    progress.best[ui.mode] ?? 0,
    ui.mode === "daily" && progress.dailyDate === today ? progress.dailyBest : 0,
    ui.score
  );
  const canPause = ui.status === "playing" || ui.status === "paused";
  const canSwitchMode = ui.status !== "playing" && ui.status !== "paused";
  const pilot = xpProgress(progress.xp);
  const starsTotal = totalStars(progress.stars);
  const currentSkin = skinList(progress).find((s) => s.equipped)?.def ?? SKINS[0];
  const challenge = CHALLENGES.find((c) => c.id === challengeId) ?? CHALLENGES[0];
  const mechanics = ui.mechanics.map((id) => MECHANICS[id]?.name ?? id);
  const selectedWorldIdx = worldForLevel(startLevel);
  const startWorld = WORLDS[selectedWorldIdx];

  let action = "";
  if (ui.status === "ready") {
    if (ui.mode === "campaign") action = `Start maze ${startLevel}`;
    else if (ui.mode === "daily") action = "Start daily maze";
    else if (ui.mode === "bossrush") action = "Start Boss Rush";
    else action = `Start ${modeDef.short}`;
  } else if (ui.status === "paused") action = "Resume";
  else if (ui.status === "level-clear") action = ui.mode === "classic" || ui.mode === "endless" || ui.mode === "campaign" ? "Next maze" : "Play again";
  else if (ui.status === "game-over") action = "Try again";
  else if (ui.status === "victory") action = ui.mode === "campaign" ? "Play Endless Maze" : "Play again";

  const modePlayedBest = progress.best[ui.mode] ?? 0;
  const lc = ui.lastClear;
  const bossName = ui.boss?.name ?? lc?.bossName ?? "";

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
        <button type="button" onClick={handleNewRun} className="btn-primary">
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> New run
        </button>
        <button type="button" onClick={handlePauseToggle} className="btn-secondary" disabled={!canPause}>
          {ui.status === "paused" ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
          {ui.status === "paused" ? "Resume" : "Pause"}
        </button>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <StatBox label="Score" value={ui.score.toLocaleString()} />
          <StatBox label="Best" value={best.toLocaleString()} />
          <StatBox label="Lives" value={`${ui.lives}`} />
          <StatBox
            label={ui.mode === "campaign" ? "Maze" : ui.mode === "survival" ? "Wave" : ui.mode === "bossrush" ? "Guardian" : ui.mode === "classic" || ui.mode === "endless" ? "Maze" : "Mode"}
            value={
              ui.mode === "campaign"
                ? `${ui.level}/250`
                : ui.mode === "survival"
                  ? `${ui.survivalWave}`
                  : ui.mode === "bossrush"
                    ? `${ui.bossRushIndex + 1}/10`
                    : ui.mode === "classic" || ui.mode === "endless"
                      ? `${ui.mazeIndex}`
                      : modeDef.short
            }
          />
          <StatBox label="Stars" value={`${starsTotal}`} />
          <StatBox label="Coins" value={progress.coins.toLocaleString()} />
        </div>
      </div>

      <div className="p-3 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Game mode">
            <span className="mr-1 text-xs font-semibold tracking-wider text-slate-500 uppercase">Mode</span>
            {MODE_ORDER.map((mode) => {
              const active = ui.mode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => selectMode(mode)}
                  aria-pressed={active}
                  disabled={!canSwitchMode}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    active
                      ? "border-sky-500 bg-sky-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                  }`}
                >
                  {MODES_BY_ID[mode].short}
                </button>
              );
            })}
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPanelOpen((value) => !value)}
              aria-expanded={panelOpen}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                panelOpen
                  ? "border-sky-300 bg-sky-50 text-sky-700"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Pilot &amp; upgrades
              {progress.coins > 0 && <span className="rounded-full bg-sky-600 px-1.5 text-[10px] font-bold text-white">{progress.coins}</span>}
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
              onClick={toggleMotion}
              aria-pressed={reduceMotion}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                reduceMotion
                  ? "border-sky-300 bg-sky-50 text-sky-700"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              {reduceMotion ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
              Reduce motion: {reduceMotion ? "On" : "Off"}
            </button>
          </div>
        </div>

        {ui.mode === "campaign" && canSwitchMode && (
          <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="rounded-full bg-slate-900 px-2.5 py-1 font-semibold text-sky-300">
              World {selectedWorldIdx + 1}: {startWorld.name} · Maze {levelInWorld(startLevel)}/25 · Level {startLevel}/250
            </span>
            <button
              type="button"
              onClick={() => levelStep(-1)}
              disabled={startLevel <= 1}
              className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-600 transition hover:border-slate-300 disabled:opacity-40"
            >
              ‹ Prev maze
            </button>
            <button
              type="button"
              onClick={() => levelStep(1)}
              disabled={startLevel >= progress.maxLevel}
              className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-600 transition hover:border-slate-300 disabled:opacity-40"
            >
              Next maze ›
            </button>
            <span className="inline-flex items-center gap-1 text-amber-600">
              <Star className="h-3 w-3" aria-hidden="true" />
              This maze: {progress.stars[startLevel - 1] ?? 0}/3
            </span>
            <span className="text-slate-500">
              Unlocked: {progress.maxLevel}/250
            </span>
            <div className="mt-1 flex w-full flex-wrap items-center gap-1" role="group" aria-label="World select">
              {Array.from({ length: WORLD_COUNT }, (_, index) => {
                const worldFirst = index * LEVELS_PER_WORLD + 1;
                const unlocked = worldFirst <= progress.maxLevel;
                const active = index === selectedWorldIdx;
                return (
                  <button
                    key={index}
                    type="button"
                    onClick={() => selectWorld(index)}
                    disabled={!unlocked}
                    title={unlocked ? WORLDS[index].name : "Locked: clear earlier worlds first"}
                    aria-pressed={active}
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-35 ${
                      active
                        ? "border-sky-500 bg-sky-600 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {index + 1}. {WORLDS[index].name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {ui.mode === "challenge" && canSwitchMode && (
          <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="mr-1 font-semibold tracking-wider text-slate-500 uppercase">Challenge</span>
            {CHALLENGES.map((c) => {
              const active = challenge.id === c.id;
              const done = progress.challenges.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => selectChallenge(c.id)}
                  aria-pressed={active}
                  title={c.desc}
                  className={`rounded-full border px-2.5 py-1 font-semibold transition ${
                    active
                      ? "border-sky-500 bg-sky-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {done ? "✓ " : ""}
                  {c.name}
                </button>
              );
            })}
            <span className="w-full text-slate-500">
              {challenge.desc} · World {challenge.world + 1}: {WORLDS[challenge.world].name}
            </span>
          </div>
        )}

        {/* Status chips */}
        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-600">
            {ui.mode === "campaign"
              ? `${ui.worldName} · Maze ${ui.worldLevel}/25`
              : ui.mode === "bossrush"
                ? `Guardian ${ui.bossRushIndex + 1}/10 · ${bossName || ui.worldName}`
                : `${ui.worldName} · ${modeDef.name}`}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 font-semibold text-sky-800">
            <Target className="h-3 w-3" aria-hidden="true" />
            {ui.goal}
          </span>
          {ui.status === "playing" && (
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-600">
              <Timer className="h-3 w-3" aria-hidden="true" />
              {ui.timerUp ? `Time ${timeText(ui.elapsed)}` : `Time left ${timeText(ui.timeLeft)}`}
            </span>
          )}
          {ui.mode === "daily" && ui.dailyDate && (
            <span className="rounded-full border border-fuchsia-300 bg-fuchsia-50 px-2.5 py-1 font-semibold text-fuchsia-700">
              Daily seed · {ui.dailyDate} (Eastern) · <ResetCountdown label="Next in" />
            </span>
          )}
          {ui.mode === "challenge" && (
            <span className="rounded-full border border-violet-300 bg-violet-50 px-2.5 py-1 font-semibold text-violet-700">
              Challenge · {CHALLENGES.find((c) => c.id === ui.challengeId)?.name ?? ui.challengeName}
            </span>
          )}
          {mechanics.map((name) => (
            <span key={name} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-500">
              {name}
            </span>
          ))}
          {ui.effects.map((effect) => (
            <span
              key={effect.id}
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold"
              style={{ borderColor: effect.color, color: effect.color, backgroundColor: `${effect.color}14` }}
            >
              {effect.name} {effect.remaining.toFixed(1)}s
            </span>
          ))}
          {ui.combo > 0 && (
            <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
              Combo {ui.combo} · x{ui.multiplier} · {ui.comboTimer.toFixed(1)}s
            </span>
          )}
          {ui.mode === "classic" || ui.mode === "endless" ? (
            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-500">
              Escaped: {progress.bestMaze[ui.mode] ?? 0}
            </span>
          ) : null}
          {(ui.mode === "time" || ui.mode === "daily" || ui.mode === "bossrush") && progress.bestTime[ui.mode] ? (
            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-500">
              Best time {timeText(progress.bestTime[ui.mode] ?? 0)}
            </span>
          ) : null}
        </div>

        {ui.boss && (
          <div className="mb-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-rose-800">
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                {ui.boss.name} · {ui.boss.dying ? "Defeated!" : ui.boss.shieldUp ? "Shield up" : "Shield down!"}
              </span>
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-rose-200 px-2 py-0.5 text-[10px] text-rose-900">
                  Core hits left: {ui.boss.hp}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] ${
                    ui.boss.shieldUp ? "bg-slate-200 text-slate-600" : "bg-amber-300 text-amber-950"
                  }`}
                >
                  Pylons {ui.boss.pylons}/{ui.boss.pylonsNeed}
                  {ui.boss.shieldUp ? "" : ` · ${Math.max(0, Math.ceil(ui.boss.shieldTimer))}s to strike`}
                </span>
              </span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-rose-200">
              <div
                className="h-full rounded-full bg-linear-to-r from-rose-500 to-amber-400 transition-[width]"
                style={{ width: `${Math.max(0, Math.min(100, (ui.boss.hp / Math.max(1, ui.boss.maxHp)) * 100))}%` }}
              />
            </div>
          </div>
        )}

        {/* Player status row */}
        <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700">
            <span className="h-3 w-3 rounded-full ring-2 ring-white" style={{ backgroundColor: currentSkin.body }} aria-hidden="true" />
            {currentSkin.name}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-600">
            <Heart className="h-3 w-3 text-rose-500" aria-hidden="true" />
            Lives {ui.lives}/{ui.maxLives}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold ${
              ui.shieldCharges > 0 ? "border-sky-300 bg-sky-50 text-sky-800" : "border-slate-200 bg-white text-slate-600"
            }`}
          >
            <Shield className="h-3 w-3" aria-hidden="true" />
            Shield {ui.shieldCharges}/{ui.shieldCap}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-600">
            <Sparkles className="h-3 w-3 text-amber-500" aria-hidden="true" />
            Coins {ui.coinsTaken}/{ui.coinsTotal}
          </span>
          {ui.relicTotal > 0 && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold ${
                ui.relicFound ? "border-amber-300 bg-amber-50 text-amber-800" : "border-slate-200 bg-white text-slate-500"
              }`}
            >
              Relic {ui.relicFound ? "found" : "hidden"}
            </span>
          )}
          {ui.noPowerups && <span className="rounded-full border border-violet-300 bg-violet-50 px-2.5 py-1 font-semibold text-violet-700">No power-ups</span>}
          {ui.noDamage && <span className="rounded-full border border-rose-300 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">One hit ends the run</span>}
          {ui.dark && <span className="rounded-full border border-indigo-300 bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700">Dark zone</span>}
        </div>

        <div
          className="relative mx-auto w-full overflow-hidden rounded-2xl bg-slate-950 ring-1 ring-slate-900/10"
          style={{ maxWidth: "min(520px, calc(78vh * 0.6667))" }}
        >
          <canvas
            ref={canvasRef}
            width={VIEW_W * 2}
            height={VIEW_H * 2}
            tabIndex={0}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            onLostPointerCapture={onPointerEnd}
            onContextMenu={(event) => event.preventDefault()}
            aria-label="Maze Runner X 2030 game field. Move with WASD, arrow keys, a gamepad stick or D-pad, or a finger drag inside the maze. Space or gamepad A dashes, E or gamepad X fires the pulse, Shift or gamepad Y activates phase, M shows the map and P or Start pauses."
            className="block h-auto w-full touch-none outline-none select-none"
          />

          {ui.status !== "playing" && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-2 sm:p-4">
              <div
                className={`pointer-events-auto max-h-full w-full overflow-y-auto rounded-2xl bg-slate-950/95 px-3 py-2.5 text-center text-white shadow-2xl ring-1 ring-white/15 backdrop-blur-sm sm:px-6 sm:py-5 ${
                  ui.status === "paused" ? "max-w-xl" : "max-w-md"
                }`}
              >
                {ui.status === "ready" && (
                  <>
                    <p className="text-[10px] font-bold tracking-[0.35em] text-sky-300">MAZE RUNNER X 2030</p>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">{modeDef.name}</p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:text-[13px] sm:leading-6">{modeDef.desc}</p>
                    <p className="mt-1 text-[11px] leading-4 font-semibold text-sky-200 sm:text-[12px]">Goal: {ui.goalLong}</p>
                    <div className="mt-2 grid grid-cols-1 gap-x-3 gap-y-0.5 rounded-xl bg-white/5 px-2.5 py-1.5 text-left text-[10px] leading-4 text-white/80 ring-1 ring-white/10 sm:grid-cols-2 sm:px-3 sm:py-2 sm:text-[11px]">
                      <p>
                        <span className="font-bold text-cyan-300">●</span> Cyan orbs: collect all of them
                      </p>
                      <p>
                        <span className="font-bold text-rose-400">▼</span> Enemies: red ▼ and a red glow
                      </p>
                      <p>
                        <span className="font-bold text-emerald-300">◆</span> Green door: the exit
                      </p>
                      <p>
                        <span className="font-bold text-amber-300">✦</span> Gold key, plate, relic or pink pylon
                      </p>
                    </div>
                    <p className="mt-1.5 text-[10.5px] leading-4 font-semibold text-sky-200 sm:text-[11.5px]">
                      Fight back: press Space to dash into an enemy and knock it out. Pulse (E) stuns enemies near you.
                    </p>
                    <p className="mt-1.5 rounded-xl bg-white/5 px-2.5 py-1.5 text-[10.5px] leading-4 text-white/75 ring-1 ring-white/10 sm:px-3 sm:py-2 sm:text-[11.5px] sm:leading-5">
                      <span className="font-semibold text-white">{currentSkin.name}</span> ·{" "}
                      {ui.mode === "campaign"
                        ? `World ${ui.worldIndex + 1}: ${ui.worldName}, maze ${ui.worldLevel} of 25.`
                        : ui.mode === "daily" && ui.dailyDate
                          ? `Seed for ${ui.dailyDate} (Eastern). Same maze for every pilot today.`
                          : ui.mode === "challenge"
                            ? `Challenge: ${challenge.name}.`
                            : `${ui.worldName}.`}{" "}
                      {mechanics.length > 0 ? `Mechanics: ${mechanics.join(", ")}.` : ""}
                    </p>
                    {(ui.mode === "daily" || ui.mode === "endless") && (
                      <p className="mt-1 text-[10.5px] text-sky-200/90 sm:text-[11.5px]">
                        {ui.mode === "daily"
                          ? "Clear the maze fast. Daily times post to the online leaderboard when you sign in."
                          : "Your score and escaped maze count post to the online leaderboard when the run ends and you sign in."}
                      </p>
                    )}
                    {ui.mode === "campaign" && (
                      <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => levelStep(-1)}
                          disabled={startLevel <= 1}
                          className="rounded-full border border-white/20 bg-white/5 px-3 py-1 font-semibold text-white/80 disabled:opacity-40"
                        >
                          ‹ Prev
                        </button>
                        <span className="font-semibold text-white/80">
                          Level {startLevel} · {startWorld.name} · Maze {levelInWorld(startLevel)}
                        </span>
                        <button
                          type="button"
                          onClick={() => levelStep(1)}
                          disabled={startLevel >= progress.maxLevel}
                          className="rounded-full border border-white/20 bg-white/5 px-3 py-1 font-semibold text-white/80 disabled:opacity-40"
                        >
                          Next ›
                        </button>
                      </div>
                    )}
                  </>
                )}

                {ui.status === "paused" && (
                  <>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">Paused</p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:text-[13px] sm:leading-6">
                      The maze waits. Controls, enemies and power-ups are below.
                    </p>
                    <div className="mt-2 max-h-56 overflow-y-auto rounded-xl bg-white/5 p-2.5 text-[11px] leading-5 text-white/80 ring-1 ring-white/10 sm:p-3 sm:text-[11.5px]">
                      <GuideContent />
                    </div>
                  </>
                )}

                {ui.status === "level-clear" && lc && (
                  <>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">
                      {lc.bossName ? `${lc.bossName} defeated!` : "Maze cleared!"}
                    </p>
                    <div className="mt-1 flex items-center justify-center">
                      <Stars count={lc.stars} size="text-2xl" />
                    </div>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:text-[13px] sm:leading-6">
                      Time {timeText(lc.time)}
                      {lc.targetTime > 0 ? ` (target ${timeText(lc.targetTime)})` : ""} · Score {ui.score.toLocaleString()}
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10.5px] sm:grid-cols-4">
                      <div className="rounded-lg bg-white/5 px-1.5 py-1 ring-1 ring-white/10">
                        <p className="text-[9px] font-semibold tracking-wider text-white/70 uppercase">Clear</p>
                        <p className="font-semibold text-white">+{lc.base.toLocaleString()}</p>
                      </div>
                      <div className="rounded-lg bg-white/5 px-1.5 py-1 ring-1 ring-white/10">
                        <p className="text-[9px] font-semibold tracking-wider text-white/70 uppercase">Perfect</p>
                        <p className="font-semibold text-white">{lc.perfect > 0 ? `+${lc.perfect.toLocaleString()}` : "—"}</p>
                      </div>
                      <div className="rounded-lg bg-white/5 px-1.5 py-1 ring-1 ring-white/10">
                        <p className="text-[9px] font-semibold tracking-wider text-white/70 uppercase">Speed</p>
                        <p className="font-semibold text-white">{lc.speedBonus > 0 ? `+${lc.speedBonus.toLocaleString()}` : "—"}</p>
                      </div>
                      <div className="rounded-lg bg-white/5 px-1.5 py-1 ring-1 ring-white/10">
                        <p className="text-[9px] font-semibold tracking-wider text-white/70 uppercase">Guardian</p>
                        <p className="font-semibold text-white">{lc.bossBonus > 0 ? `+${lc.bossBonus.toLocaleString()}` : "—"}</p>
                      </div>
                    </div>
                    <p className="mt-1.5 text-[11.5px] text-sky-300">
                      {bankInfo ? `Banked ${bankInfo.coins} coins · +${bankInfo.xp} XP. ` : ""}
                      {lc.nextLevel
                        ? `Next: ${WORLDS[worldForLevel(lc.nextLevel)].name} · Level ${lc.nextLevel}.`
                        : lc.nextMaze
                          ? `Next maze: ${lc.nextMaze} (${WORLDS[worldForLevel(lc.nextMaze)].name}).`
                          : lc.bossName
                            ? "The guardian is down."
                            : ""}
                    </p>
                    {ui.mode === "campaign" && (
                      <p className="mt-1 text-[10.5px] text-white/70">
                        Campaign stars: {starsTotal}/750 · Best score this mode: {modePlayedBest.toLocaleString()}
                      </p>
                    )}
                  </>
                )}

                {ui.status === "game-over" && (
                  <>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">
                      {gameRef.current ? gameOverTitle(gameRef.current) : "Run over"}
                    </p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:text-[13px] sm:leading-6">
                      {ui.failReason ? `${ui.failReason} ` : ""}
                      {modeDef.name} · Score {ui.score.toLocaleString()} · Best {best.toLocaleString()}
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
                      <div className="rounded-lg bg-white/5 px-1.5 py-1 ring-1 ring-white/10">
                        <p className="text-[9px] font-semibold tracking-wider text-white/70 uppercase">Time</p>
                        <p className="text-[12px] font-semibold text-white">{timeText(ui.elapsed)}</p>
                      </div>
                      <div className="rounded-lg bg-white/5 px-1.5 py-1 ring-1 ring-white/10">
                        <p className="text-[9px] font-semibold tracking-wider text-white/70 uppercase">Mazes escaped</p>
                        <p className="text-[12px] font-semibold text-white">{ui.clearedMazes}</p>
                      </div>
                      <div className="rounded-lg bg-white/5 px-1.5 py-1 ring-1 ring-white/10">
                        <p className="text-[9px] font-semibold tracking-wider text-white/70 uppercase">Coins banked</p>
                        <p className="text-[12px] font-semibold text-white">{bankInfo?.coins ?? ui.coinsTaken}</p>
                      </div>
                    </div>
                  </>
                )}

                {ui.status === "victory" && (
                  <>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">
                      {ui.mode === "campaign"
                        ? "Campaign complete!"
                        : ui.mode === "bossrush"
                          ? "All 10 guardians defeated!"
                          : "Victory"}
                    </p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:text-[13px] sm:leading-6">
                      {ui.mode === "campaign"
                        ? "You escaped all 250 mazes and beat the Maze Architect. The labyrinth is free."
                        : `Score ${ui.score.toLocaleString()} · Best ${best.toLocaleString()}`}
                    </p>
                    <p className="mt-1 text-[11.5px] text-sky-300">
                      {bankInfo ? `Banked ${bankInfo.coins} coins · +${bankInfo.xp} XP. ` : ""}
                      Total campaign stars: {starsTotal}/750
                    </p>
                  </>
                )}

                {boardNotice && (ui.status === "game-over" || ui.status === "victory" || ui.status === "level-clear") && (
                  <p className="mt-2 text-[11px] font-semibold text-emerald-300">{boardNotice}</p>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:mt-4">
                  <button type="button" onClick={handlePrimary} className="btn-primary">
                    {action}
                  </button>
                  {ui.status === "paused" && (
                    <button
                      type="button"
                      onClick={() => startFresh(ui.mode, ui.mode === "campaign" ? ui.level : undefined)}
                      className="btn-secondary"
                    >
                      Restart
                    </button>
                  )}
                  {(ui.status === "game-over" || ui.status === "victory" || ui.status === "level-clear") && (
                    <button type="button" onClick={handleCopyResult} className="btn-secondary">
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      {copied === "Result copied" ? "Result copied!" : "Copy result"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Touch action buttons */}
        <div className="mx-auto mt-2 flex max-w-[520px] flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => dashRef.current()}
            className={`inline-flex touch-none items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition select-none active:scale-[0.98] ${
              ui.cooldowns.dash <= 0 ? "border-sky-300 bg-sky-50 text-sky-800" : "border-slate-200 bg-white text-slate-500"
            }`}
          >
            <Zap className="h-4 w-4" aria-hidden="true" />
            {ui.cooldowns.dash <= 0 ? "Dash" : `Dash ${ui.cooldowns.dash.toFixed(1)}s`}
          </button>
          <button
            type="button"
            onClick={() => pulseRef.current()}
            className={`inline-flex touch-none items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition select-none active:scale-[0.98] ${
              ui.cooldowns.pulse <= 0 ? "border-violet-300 bg-violet-50 text-violet-800" : "border-slate-200 bg-white text-slate-500"
            }`}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {ui.cooldowns.pulse <= 0 ? "Pulse" : `Pulse ${ui.cooldowns.pulse.toFixed(1)}s`}
          </button>
          <button
            type="button"
            onClick={() => phaseRef.current()}
            className={`inline-flex touch-none items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition select-none active:scale-[0.98] ${
              ui.cooldowns.phase <= 0 ? "border-cyan-300 bg-cyan-50 text-cyan-800" : "border-slate-200 bg-white text-slate-500"
            }`}
          >
            <Shield className="h-4 w-4" aria-hidden="true" />
            {ui.cooldowns.phase <= 0 ? "Phase" : `Phase ${ui.cooldowns.phase.toFixed(1)}s`}
          </button>
          <button
            type="button"
            onClick={toggleMap}
            aria-pressed={showMap}
            className={`inline-flex touch-none items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition select-none active:scale-[0.98] ${
              showMap ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white text-slate-600"
            }`}
          >
            <MapIcon className="h-4 w-4" aria-hidden="true" />
            Map
          </button>
        </div>

        {notice && (
          <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs font-semibold text-amber-800">
            {notice}
          </p>
        )}
        {toast && (
          <p className="mt-2 flex items-center justify-center gap-1.5 rounded-xl border border-fuchsia-200 bg-fuchsia-50 px-3 py-2 text-center text-xs font-semibold text-fuchsia-800">
            <Trophy className="h-4 w-4" aria-hidden="true" />
            {toast}
          </p>
        )}

        {panelOpen && (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "upgrades", label: "Upgrades" },
                  { id: "skins", label: "Robot Skins" },
                  { id: "profile", label: "Pilot Profile" },
                  { id: "leaderboards", label: "Leaderboards" },
                  { id: "guide", label: "Guide" },
                ] as { id: PanelTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPanelTab(tab.id)}
                  aria-pressed={panelTab === tab.id}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    panelTab === tab.id
                      ? "border-sky-500 bg-sky-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
              <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {progress.coins.toLocaleString()} coins
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
                <Star className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                {starsTotal} stars
              </span>
            </div>

            {panelTab === "upgrades" && (
              <>
                <p className="mb-2 text-[11px] text-slate-500">
                  Upgrades are modest: maze skill stays the most important thing. Buy levels with coins from cleared mazes.
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {UPGRADES.map((item) => {
                    const level = progress.upgrades[item.id] ?? 0;
                    const maxed = level >= item.max;
                    const cost = maxed ? 0 : upgradeCost(item.id, level);
                    const canBuy = !maxed && progress.coins >= cost;
                    return (
                      <div key={item.id} className="rounded-xl border border-slate-200 bg-white p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                            <p className="text-[11px] font-semibold tracking-wide text-sky-700 uppercase">
                              Level {level}/{item.max}
                            </p>
                          </div>
                          <div className="flex gap-1" aria-hidden="true">
                            {Array.from({ length: item.max }, (_, index) => (
                              <span key={index} className={`h-2 w-2 rounded-full ${index < level ? "bg-sky-500" : "bg-slate-200"}`} />
                            ))}
                          </div>
                        </div>
                        <p className="mt-1.5 text-[12px] leading-5 text-slate-600">{item.desc}</p>
                        <div className="mt-2.5 flex items-center justify-between">
                          <span className="text-[11px] text-slate-500">{maxed ? "Fully upgraded" : `${cost.toLocaleString()} coins`}</span>
                          <button
                            type="button"
                            onClick={() => handleUpgrade(item.id)}
                            disabled={!canBuy}
                            className="rounded-full border border-sky-300 bg-sky-50 px-3 py-1 text-[11px] font-semibold text-sky-800 transition hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            {maxed ? "Max" : "Upgrade"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {panelTab === "skins" && (
              <>
                <p className="mb-2 text-[11px] text-slate-500">Skins change only the look of your robot. They give no game advantage.</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {skinList(progress).map(({ def, owned, canBuy, equipped }) => (
                    <div
                      key={def.id}
                      className={`rounded-xl border bg-white p-3 ${equipped ? "border-sky-400 ring-1 ring-sky-300" : "border-slate-200"}`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-2 ring-white"
                          style={{ backgroundColor: def.body, boxShadow: `0 0 0 1px ${def.trim}66` }}
                          aria-hidden="true"
                        >
                          <span className="h-4 w-4 rounded-full" style={{ backgroundColor: def.core }} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900">{def.name}</p>
                          <p className="text-[12px] leading-5 text-slate-600">{def.desc}</p>
                        </div>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                          {owned ? (def.cost === 0 ? "Starter skin" : "Owned") : (
                            <>
                              <Sparkles className="h-3 w-3 text-amber-500" aria-hidden="true" />
                              {def.cost} coins{def.needStars > 0 ? ` · ${def.needStars} stars needed` : ""}
                            </>
                          )}
                        </span>
                        {equipped ? (
                          <span className="rounded-full bg-sky-600 px-3 py-1 text-[11px] font-semibold text-white">Equipped</span>
                        ) : owned ? (
                          <button
                            type="button"
                            onClick={() => handleSkin(def.id)}
                            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-sky-300 hover:text-sky-700"
                          >
                            Equip
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSkin(def.id)}
                            disabled={!canBuy}
                            className="rounded-full border border-sky-300 bg-sky-50 px-3 py-1 text-[11px] font-semibold text-sky-800 transition hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            {canBuy ? "Unlock" : "Locked"}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {panelTab === "profile" && (
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Pilot level {pilot.level}</p>
                      <p className="text-[11px] text-slate-500">
                        {pilot.into} / {pilot.need} XP to level {pilot.level + 1}
                      </p>
                    </div>
                    <span className="rounded-full bg-slate-900 px-3 py-1 text-[11px] font-semibold text-sky-300">
                      {progress.xp.toLocaleString()} total XP
                    </span>
                  </div>
                  <div className="mt-2">
                    <Bar pct={pilot.pct / 100} color="#0ea5e9" />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                    {[
                      { label: "Campaign stars", value: `${starsTotal}/750` },
                      { label: "Mazes cleared", value: progress.clearedLevels.toLocaleString() },
                      { label: "Golden relics", value: progress.relicsFound.toLocaleString() },
                      { label: "Speed runs", value: progress.speedRuns.toLocaleString() },
                      { label: "Clean clears", value: progress.cleanLevels.toLocaleString() },
                      { label: "Guardians beaten", value: `${progress.bossesDefeated.length}/10` },
                      { label: "Best survival", value: progress.bestSurvivalTime > 0 ? `${progress.bestSurvivalTime.toFixed(1)}s` : "—" },
                      { label: "Coins", value: progress.coins.toLocaleString() },
                    ].map((row) => (
                      <div key={row.label} className="rounded-lg bg-slate-50 px-2 py-1.5 ring-1 ring-slate-100">
                        <p className="text-[9px] font-semibold tracking-wider text-slate-500 uppercase">{row.label}</p>
                        <p className="font-semibold text-slate-900">{row.value}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Best results by mode</p>
                  <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                    {MODE_ORDER.map((mode) => {
                      const score = mode === "daily" && progress.dailyDate === today ? progress.dailyBest : progress.best[mode] ?? 0;
                      const time = mode === "daily" && progress.dailyDate === today ? progress.dailyTime : progress.bestTime[mode];
                      const maze = progress.bestMaze[mode] ?? 0;
                      return (
                        <div key={mode} className="rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200">
                          <p className="text-[9px] font-semibold tracking-wider text-slate-500 uppercase">{MODES_BY_ID[mode].short}</p>
                          <p className="font-semibold text-slate-900">{score.toLocaleString()}</p>
                          <p className="text-[10px] text-slate-500">
                            {mode === "time" || mode === "daily"
                              ? time
                                ? `Best ${timeText(time)}`
                                : "No time yet"
                              : mode === "classic" || mode === "endless"
                                ? `Escaped ${maze}`
                                : mode === "bossrush"
                                  ? `Guardians ${maze}/10`
                                  : mode === "campaign"
                                    ? `Levels ${progress.maxLevel}/250`
                                    : mode === "survival"
                                      ? progress.bestSurvivalTime > 0
                                        ? `${progress.bestSurvivalTime.toFixed(1)}s`
                                        : "No run yet"
                                      : `${progress.challenges.length}/${CHALLENGES.length} done`}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Achievements · {progress.achievements.length}/{ACHIEVEMENTS.length}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {achievementList(progress).map(({ def, earned }) => (
                      <div key={def.id} className={`rounded-xl border p-2.5 ${earned ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-white"}`}>
                        <p className={`text-[11px] font-bold tracking-wide ${earned ? "text-amber-800" : "text-slate-500"}`}>
                          {def.name} {earned ? "✓" : ""}
                        </p>
                        <p className="text-[11px] leading-4 text-slate-600">{def.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {panelTab === "leaderboards" && (
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    <Trophy className="h-3.5 w-3.5" aria-hidden="true" /> Online leaderboards
                  </span>
                  {(["daily", "endless"] as const).map((which) => (
                    <button
                      key={which}
                      type="button"
                      onClick={() => setBoardMode(which)}
                      aria-pressed={boardMode === which}
                      className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                        boardMode === which
                          ? "border-sky-300 bg-sky-50 text-sky-700"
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
                <p className="mt-1.5 text-[11px] text-slate-500">
                  {boardMode === "daily"
                    ? `Daily Maze for ${today} (Eastern). Every pilot gets the same seed. Fastest escape wins.`
                    : "Endless Maze. All-time best score for each pilot, with mazes escaped as the tie-break."}
                  {board.players > 0 ? ` ${board.players} ${board.players === 1 ? "pilot" : "pilots"} posted.` : ""}
                </p>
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
                          {boardMode === "endless" ? ` · ${entry.maze} ${entry.maze === 1 ? "maze" : "mazes"}` : ""}
                        </span>
                        <span className="font-semibold text-slate-800">
                          {entry.score.toLocaleString()}
                          {boardMode === "daily" && entry.timeMs > 0 ? ` · ${timeText(entry.timeMs / 1000)}` : ""}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
                {board.me && (
                  <p className="mt-2 text-[11.5px] font-semibold text-sky-700">
                    Your best: #{board.me.rank} · {board.me.score.toLocaleString()}
                    {boardMode === "daily" && board.me.timeMs > 0 ? ` · ${timeText(board.me.timeMs / 1000)}` : ""}
                    {boardMode === "endless" ? ` · ${board.me.maze} mazes` : ""}
                  </p>
                )}
                <p className="mt-2 text-[11px] text-slate-500">
                  {board.signedIn ? "Cleared Daily mazes and finished Endless runs post online." : "Sign in to post scores online."}
                </p>
                {boardNotice && <p className="mt-1 text-[11px] font-semibold text-emerald-700">{boardNotice}</p>}
              </div>
            )}

            {panelTab === "guide" && (
              <div className="max-h-96 overflow-y-auto rounded-xl bg-slate-950 p-3 text-[11.5px] leading-5 text-white/80 ring-1 ring-slate-900/10 sm:p-4">
                <GuideContent />
              </div>
            )}
          </div>
        )}

        <p className="mt-3 text-center text-[11px] text-slate-500">
          Desktop: WASD or arrows to move, Space dash into enemies to knock them out, E pulse, Shift phase, M map, P pause.
          Gamepad: stick or D-pad moves, A dashes, X pulse, Y phase, Start pauses.{" "}
          Phone: drag inside the maze to move, or use the buttons. Progress saves in this browser.{" "}
          {LOCK_HINT}
        </p>
      </div>
    </div>
  );
}

const LOCK_HINT = (
  <span className="inline-flex items-center gap-1">
    <Lock className="h-3 w-3" aria-hidden="true" /> Progress, stars and upgrades stay in this browser.
  </span>
);
