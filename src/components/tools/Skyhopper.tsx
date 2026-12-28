"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Copy,
  Eye,
  EyeOff,
  FastForward,
  Flag,
  Gamepad2,
  Lock,
  Maximize2,
  Minimize2,
  Palette,
  Pause,
  Play,
  Rabbit,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Star,
  Timer,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  BONUS_LEVEL_COUNT,
  BONUS_LEVEL_START,
  CASTLE_LEVEL,
  DIFFICULTIES,
  ENEMIES,
  LEVELS_PER_WORLD,
  LEVEL_COUNT,
  STANDARD_LEVELS,
  MODES,
  MODES_BY_ID,
  SKINS_BY_ID,
  STARTER_SKIN,
  TOTAL_STARS,
  VIEW_H,
  VIEW_W,
  WORLDS,
  levelInWorld,
  levelMeta,
  worldForLevel,
  type DifficultyId,
  type EnemyKind,
  type ModeId,
} from "@/lib/skyhopper/content";
import {
  beginRun,
  createRun,
  pauseRun,
  resumeRun,
  snapshotHud,
  updateRun,
  type HudState,
  type RunState,
} from "@/lib/skyhopper/engine";
import {
  achievementList,
  bankBonus,
  bankClear,
  bankCoins,
  bankRun,
  decodeProgress,
  defaultProgress,
  encodeProgress,
  levelsByWorld,
  sanitizeProgress,
  selectSkin,
  skinList,
  totalStars,
  type Progress,
} from "@/lib/skyhopper/progress";
import { utcDayKey } from "@/lib/daily-date";
import { markDailyResult } from "@/lib/daily-status";
import ResetCountdown from "@/components/daily/ResetCountdown";
import {
  dailyLevel,
  GHOST_HZ,
  ghostPoseAt,
  packPose,
  sanitizeGhost,
  type Ghost,
  type GhostPose,
} from "@/lib/skyhopper/ghost";
import { warpZoneStage } from "@/lib/skyhopper/levels";
import { playRumble, readPads, rumbleEffectForSfx } from "@/lib/skyhopper/gamepad";
import { ensureAudio, playSfx, setMusic, setMusicWorld } from "./skyhopper/audio";
import { drawGame, drawHeroCard } from "./skyhopper/render";

const PROGRESS_KEY = "tt-skyhopper-progress-v1";
const SOUND_KEY = "tt-skyhopper-sound-v1";
const MOTION_KEY = "tt-skyhopper-motion-v1";
const DIFF_KEY = "tt-skyhopper-diff-v1";
const AUTO_KEY = "tt-skyhopper-auto-v1";
const CUES_KEY = "tt-skyhopper-cues-v1";
const DAILY_KEY = "tt-skyhopper-daily-v1";
const RUMBLE_KEY = "tt-skyhopper-rumble-v1";
const AUTO_ADVANCE_SECONDS = 5;

const MODE_ORDER: ModeId[] = MODES.map((mode) => mode.id);
const GAME_KEYS = new Set([
  " ",
  "spacebar",
  "arrowleft",
  "arrowright",
  "arrowup",
  "arrowdown",
  "a",
  "d",
  "w",
  "s",
  "z",
  "k",
  "p",
  "escape",
]);

type PanelTab = "levels" | "skins" | "profile" | "guide";
type TouchKey = "left" | "right" | "jump" | "down";
type BankInfo = {
  newBestScore: boolean;
  newBestTime: boolean;
  unlockedNext: boolean;
  skins: string[];
  achievements: string[];
};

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

function clockText(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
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

function PanelStars({ count }: { count: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-sm" aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map((n) => (
        <span key={n} className={n <= count ? "text-amber-500" : "text-slate-300"}>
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

function GuideContent() {
  const enemyOrder: EnemyKind[] = ["walker", "hopper", "flyer", "spiky", "boss"];
  return (
    <div className="space-y-3 text-left">
      <div>
        <p className="font-semibold text-white">Reading the screen</p>
        <p>You are Pip, the small hero with a scarf. Run, jump and stomp your way to the flag at the end of each level.</p>
        <p>Coins are gold and give +100 points each. They save to your profile at once, so you keep them when you die. Collect 100 coins in one run to get an extra life. The green bar under the coin counter shows how close you are. Question blocks hold coins or a power berry. Hit them from below.</p>
        <p>Gems sparkle in the air. A diamond gives +500 points, a ruby +300 and an emerald +200. Green hearts with a white plus give an extra life. The Gems chip shows how many gems you found.</p>
        <p>Enemies hurt you from the side. Land on their head to knock them out. Spikeback has spikes and cannot be stomped.</p>
        <p>On boss levels the flag has an energy gate. Defeat the boss to open it.</p>
        <p>Each level hides one golden Star Coin worth +500 points. Look high up on platforms.</p>
        <p>The game has 8 worlds with 5 levels each. Every world ends with a boss. Beat the last boss to open the Final Castle, one long stage with no boss.</p>
        <p>Each world also hides a glowing bonus pipe. It leads to a hidden bonus room full of coins. Find all 8.</p>
      </div>
      <div>
        <p className="font-semibold text-white">Controls</p>
        <p>Desktop: A and D or the left and right arrow keys move. Space, W or the up arrow jumps. Hold jump to go higher, and hold it again on a stomp for a bigger bounce.</p>
        <p>Warp pipes: stand on a pipe with glowing down arrows and press Down (S or the down arrow). You drop into a warp zone: a small treasure room full of coins. Take the coins, then press Down on the exit pipe inside it. You come out of a pipe with glowing up arrows later in the level.</p>
        <p>P or Escape pauses. On a clear or game-over screen, Space or Enter continues.</p>
        <p>Phone: use the Left, Down, Jump and Right buttons below the game. Tap and hold Jump to jump higher.</p>
        <p>Gamepad: the left stick or D-pad moves. A or B jumps, and holding jump goes higher. Down enters a warp pipe. On the level card before a run, left and right pick a level, and A or Start begins. Start pauses and resumes. On clear and game-over screens, A or Start continues. Rumble shakes the pad on stomps, hits and clears. Turn it off with the Rumble button.</p>
      </div>
      <div>
        <p className="font-semibold text-white">Power berry and big Pip</p>
        <p>Grab a power berry to grow tall. As big Pip you break brick blocks from below and take one extra hit before you shrink.</p>
        <p>If you are small and get hit, or fall into a pit, you lose a life. You start each level with three lives. Blue checkpoint flags save your spot.</p>
      </div>
      <div>
        <p className="font-semibold text-white">Enemies</p>
        {enemyOrder.map((kind) => (
          <p key={kind}>
            <span className="font-medium text-white">{ENEMIES[kind].name}:</span> {ENEMIES[kind].desc}
          </p>
        ))}
      </div>
      <div>
        <p className="font-semibold text-white">Difficulty, daily challenge and cues</p>
        <p>Easy mode gives five lives, 50% more time and no knockback when big Pip shrinks.</p>
        <p>Daily challenge: one level a day. Your best run today is saved as a see-through ghost that races you.</p>
        <p>Color cues add shapes to coins, spikes, power berries, gems, extra life hearts and the boss gate. They help when colours are hard to tell apart.</p>
        <p>Share code: copy it in the Profile tab and load it on another device to move your progress.</p>
      </div>
      <div>
        <p className="font-semibold text-white">Stars and scoring</p>
        <p>One star: clear the level. Two stars: also beat the par time. Three stars: also collect at least 70% of the coins in the level.</p>
        <p>Score: coins +100, stomps +200 (up to x4 in a chain), bricks +50, power berry +1000, diamond +500, ruby +300, emerald +200, extra life heart at full lives +1000, boss hits +1500, boss defeat +5000, level clear +1000, plus time and coin bonuses.</p>
        <p>Stars unlock hero skins in the Hero Skins tab.</p>
      </div>
      <div>
        <p className="font-semibold text-white">Worlds</p>
        {WORLDS.map((w, i) => (
          <p key={w.name}>
            <span className="font-medium text-white">
              World {i + 1}, {w.name}:
            </span>{" "}
            {w.tagline} Boss: {w.bossName}.
          </p>
        ))}
      </div>
    </div>
  );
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

function SkinAvatar({ skinId }: { skinId: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    drawHeroCard(ref.current, skinId);
  }, [skinId]);
  return <canvas ref={ref} width={192} height={192} aria-hidden="true" className="h-14 w-14 shrink-0 rounded-xl ring-1 ring-slate-200" />;
}

export default function Skyhopper() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<RunState | null>(null);
  const progressRef = useRef<Progress>(defaultProgress());
  const bankedRunsRef = useRef<WeakSet<RunState>>(new WeakSet());
  const bankedCoinsRef = useRef(0);
  const keysRef = useRef<Set<string>>(new Set());
  const touchRef = useRef<Record<TouchKey, boolean>>({ left: false, right: false, jump: false, down: false });
  const startLevelRef = useRef(1);
  const soundRef = useRef(true);
  const motionRef = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const primaryRef = useRef<() => void>(() => {});
  const pauseRef = useRef<() => void>(() => {});
  const panelRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const difficultyRef = useRef<DifficultyId>("normal");
  const autoRef = useRef(true);
  const cuesRef = useRef(false);
  const padPrevRef = useRef({ confirm: false, start: false, left: false, right: false, jump: false });
  const padSeenRef = useRef("");
  const levelStepRef = useRef<(delta: number) => void>(() => {});
  const rumbleRef = useRef(true);
  const ghostRef = useRef<Ghost | null>(null);
  const ghostRecRef = useRef<number[] | null>(null);
  const dailyDateRef = useRef("");
  const dailyLevelRef = useRef(1);
  const dailyBestRef = useRef(0);
  const dailyActiveRef = useRef(false);

  const [ui, setUi] = useState<HudState | null>(null);
  const [progress, setProgress] = useState<Progress>(() => defaultProgress());
  const [startLevel, setStartLevelState] = useState(1);
  const [soundOn, setSoundOn] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<PanelTab>("levels");
  const [copied, setCopied] = useState("");
  const [toast, setToast] = useState("");
  const [notice, setNotice] = useState("");
  const [bankInfo, setBankInfo] = useState<BankInfo | null>(null);
  const [difficulty, setDifficulty] = useState<DifficultyId>("normal");
  const [autoNext, setAutoNext] = useState(true);
  const [cues, setCues] = useState(false);
  const [advanceIn, setAdvanceIn] = useState<number | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [isDaily, setIsDaily] = useState(false);
  const [dailyBest, setDailyBest] = useState(0);
  const [dailyNewBest, setDailyNewBest] = useState(false);
  const [shareCode, setShareCode] = useState("");
  const [portraitPhone, setPortraitPhone] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [padName, setPadName] = useState("");
  const [rumbleOn, setRumbleOn] = useState(true);

  useEffect(() => {
    if (!panelOpen) return;
    const id = window.setTimeout(() => {
      panelRef.current?.scrollIntoView({ block: "center", behavior: motionRef.current ? "auto" : "smooth" });
    }, 40);
    return () => window.clearTimeout(id);
  }, [panelOpen]);

  function setStartLevel(value: number): void {
    const next = clampNum(Math.round(value), 1, progressRef.current.maxLevel || 1);
    startLevelRef.current = next;
    setStartLevelState(next);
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
    if (g) {
      // The first time Pip enters a hidden bonus room, save it in the profile.
      if (g.bonusId > 0) {
        const w = levelMeta(g.bonusId).world;
        if (!progressRef.current.bonus[w]) {
          const res = bankBonus(progressRef.current, w);
          saveProgress(res.progress);
          if (res.unlockedAchievements.length > 0) notify(`Achievement unlocked: ${res.unlockedAchievements[0].name}!`);
        }
      }
      setUi(snapshotHud(g));
    }
  }

  function focusCanvas(): void {
    canvasRef.current?.focus({ preventScroll: true });
  }

  function notify(message: string): void {
    setNotice(message);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 3200);
  }

  function loadReadyRun(
    mode: ModeId,
    levelOverride?: number,
    opts: { daily?: boolean; worldClear?: string } = {}
  ): RunState {
    const daily = opts.daily === true;
    const lvl = daily
      ? dailyLevelRef.current
      : clampNum(levelOverride ?? startLevelRef.current, 1, progressRef.current.maxLevel || 1);
    const g = createRun({ mode, level: lvl, difficulty: difficultyRef.current, worldClear: opts.worldClear });
    gameRef.current = g;
    bankedCoinsRef.current = 0;
    keysRef.current.clear();
    touchRef.current = { left: false, right: false, jump: false, down: false };
    ghostRecRef.current = daily ? [] : null;
    dailyActiveRef.current = daily;
    setBankInfo(null);
    setCopied("");
    setIsDaily(daily);
    setDailyNewBest(false);
    setAdvanceIn(null);
    setUi(snapshotHud(g));
    return g;
  }

  function startFresh(mode: ModeId, levelOverride?: number, opts: { daily?: boolean; worldClear?: string } = {}): void {
    ensureAudio();
    const g = loadReadyRun(mode, levelOverride, opts);
    beginRun(g);
    setNotice("");
    refreshUi();
    focusCanvas();
  }

  function startDaily(): void {
    const cur = gameRef.current;
    if (cur && (cur.status === "playing" || cur.status === "paused")) return;
    ensureAudio();
    const lvl = dailyLevelRef.current;
    startLevelRef.current = lvl;
    setStartLevelState(lvl);
    startFresh("time", lvl, { daily: true });
  }

  function selectLevel(id: number): void {
    const cur = gameRef.current;
    if (cur && (cur.status === "playing" || cur.status === "paused")) return;
    if (id > progressRef.current.maxLevel || id < 1) return;
    ensureAudio();
    setStartLevel(id);
    loadReadyRun(cur?.mode ?? "campaign", id);
    playSfx("select");
  }

  function levelStep(delta: number): void {
    const cur = gameRef.current;
    if (cur && (cur.status === "playing" || cur.status === "paused")) return;
    const next = clampNum(startLevelRef.current + delta, 1, progressRef.current.maxLevel);
    if (next === startLevelRef.current) return;
    ensureAudio();
    setStartLevel(next);
    loadReadyRun(cur?.mode ?? "campaign", next);
    playSfx("select");
  }

  function selectWorld(worldIdx: number): void {
    const cur = gameRef.current;
    if (cur && (cur.status === "playing" || cur.status === "paused")) return;
    const first = worldIdx * LEVELS_PER_WORLD + 1;
    if (first > progressRef.current.maxLevel) return;
    ensureAudio();
    const target = clampNum(first, 1, progressRef.current.maxLevel);
    setStartLevel(target);
    loadReadyRun(cur?.mode ?? "campaign", target);
    playSfx("select");
  }

  function selectMode(mode: ModeId): void {
    const cur = gameRef.current;
    if (cur && (cur.status === "playing" || cur.status === "paused")) return;
    ensureAudio();
    loadReadyRun(mode, startLevelRef.current);
    playSfx("select");
  }

  function handleNewRun(): void {
    const cur = gameRef.current;
    ensureAudio();
    loadReadyRun(cur?.mode ?? "campaign", startLevelRef.current);
    playSfx("select");
  }

  function handlePrimary(): void {
    const g = gameRef.current;
    if (!g) return;
    ensureAudio();
    // Wait for Pip to leave the screen before the result popup can be skipped.
    if ((g.status === "clear" || g.status === "victory") && g.exitTimer > 0) return;
    if (g.status === "ready") {
      beginRun(g);
      setCopied("");
      refreshUi();
      focusCanvas();
    } else if (g.status === "paused") {
      resumeRun(g);
      refreshUi();
      focusCanvas();
    } else if (g.status === "clear") {
      if (dailyActiveRef.current) {
        startFresh(g.mode, g.levelId, { daily: true });
        return;
      }
      const next = g.mode === "campaign" ? g.lastClear?.nextLevel : null;
      const nextMeta = next ? levelMeta(next) : null;
      const worldClear = nextMeta && nextMeta.index === 1 ? WORLDS[nextMeta.world - 1].name : undefined;
      startFresh(g.mode, next ?? g.levelId, { worldClear });
    } else if (g.status === "game-over") {
      startFresh(g.mode, g.levelId, { daily: dailyActiveRef.current });
    } else if (g.status === "victory") {
      startFresh("campaign", 1);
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
    try {
      localStorage.setItem(MOTION_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  }

  function toggleAuto(): void {
    const next = !autoRef.current;
    autoRef.current = next;
    setAutoNext(next);
    try {
      localStorage.setItem(AUTO_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  }

  function toggleCues(): void {
    const next = !cuesRef.current;
    cuesRef.current = next;
    setCues(next);
    try {
      localStorage.setItem(CUES_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  }

  function toggleRumble(): void {
    const next = !rumbleRef.current;
    rumbleRef.current = next;
    setRumbleOn(next);
    try {
      localStorage.setItem(RUMBLE_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
    if (next && typeof navigator !== "undefined" && typeof navigator.getGamepads === "function") {
      playRumble(navigator.getGamepads(), "stomp");
    }
  }

  function pickDifficulty(id: DifficultyId): void {
    if (difficultyRef.current === id) return;
    ensureAudio();
    difficultyRef.current = id;
    setDifficulty(id);
    try {
      localStorage.setItem(DIFF_KEY, id);
    } catch {
      /* ignore */
    }
    const g = gameRef.current;
    if (g && g.status === "ready") loadReadyRun(g.mode, g.levelId, { daily: false });
    playSfx("select");
  }

  function toggleFullscreen(): void {
    if (typeof document === "undefined") return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
      return;
    }
    const el = stageRef.current;
    const req = el?.requestFullscreen?.();
    if (req) void req.catch(() => notify("Fullscreen is not available here."));
  }

  function handleCopyShareCode(): void {
    const code = encodeProgress(progressRef.current);
    if (!code) {
      notify("Could not make a share code.");
      return;
    }
    void copy("Share code copied", code);
  }

  function handleLoadShareCode(): void {
    const cur = gameRef.current;
    if (cur && (cur.status === "playing" || cur.status === "paused")) {
      notify("Finish or pause the run first, then load a share code.");
      return;
    }
    const decoded = decodeProgress(shareCode);
    if (!decoded) {
      notify("That share code is not valid. Check it and try again.");
      return;
    }
    ensureAudio();
    saveProgress(decoded);
    startLevelRef.current = decoded.maxLevel;
    setStartLevelState(decoded.maxLevel);
    setShareCode("");
    loadReadyRun(cur?.mode ?? "campaign", decoded.maxLevel);
    notify("Progress loaded from the share code.");
    playSfx("select");
  }

  function handleSkin(id: string): void {
    ensureAudio();
    const p = progressRef.current;
    if (p.skin === id && p.skins.includes(id)) return;
    const next = selectSkin(p, id);
    if (next === p) {
      notify("Earn more stars to unlock this skin.");
      playSfx("select");
      return;
    }
    saveProgress(next);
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
      ? `Level ${g.levelId} (${g.level.name}) · Score ${g.score.toLocaleString()} · Time ${timeText(g.lastClear.time)}${g.mode === "campaign" ? ` · ${g.lastClear.stars}/3 stars` : ""}`
      : `Level ${g.levelId} (${g.level.name}) · Score ${g.score.toLocaleString()} · ${g.failReason || "Out of lives"}`;
    void copy("Result copied", `Skyhopper 2030 — ${modeName}: ${result}\n${base}`);
  }

  /* --------------------------- touch controls ---------------------------- */

  function touchDown(which: TouchKey, event: ReactPointerEvent<HTMLButtonElement>): void {
    event.preventDefault();
    ensureAudio();
    touchRef.current[which] = true;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* Pointer capture is optional. */
    }
  }

  function touchUp(which: TouchKey): void {
    touchRef.current[which] = false;
  }

  /* ------------------------------- effects ------------------------------- */

  useEffect(() => {
    let saved = defaultProgress();
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (raw) saved = sanitizeProgress(JSON.parse(raw));
      const snd = localStorage.getItem(SOUND_KEY);
      if (snd === "0") {
        soundRef.current = false;
        setSoundOn(false);
      }
      const mot = localStorage.getItem(MOTION_KEY);
      if (mot === "1") {
        motionRef.current = true;
        setReduceMotion(true);
      }
      const dif = localStorage.getItem(DIFF_KEY);
      if (dif === "easy" || dif === "normal") {
        difficultyRef.current = dif;
        setDifficulty(dif);
      }
      if (localStorage.getItem(AUTO_KEY) === "0") {
        autoRef.current = false;
        setAutoNext(false);
      }
      if (localStorage.getItem(CUES_KEY) === "1") {
        cuesRef.current = true;
        setCues(true);
      }
      if (localStorage.getItem(RUMBLE_KEY) === "0") {
        rumbleRef.current = false;
        setRumbleOn(false);
      }
    } catch {
      /* Start fresh when storage is blocked. */
    }
    // Daily challenge: one level per local day, plus today's best ghost.
    const today = utcDayKey();
    dailyDateRef.current = today;
    dailyLevelRef.current = dailyLevel(today, STANDARD_LEVELS);
    try {
      const rawDaily = localStorage.getItem(DAILY_KEY);
      if (rawDaily) {
        const ghost = sanitizeGhost(JSON.parse(rawDaily));
        if (ghost && ghost.date === today && ghost.level === dailyLevelRef.current) {
          ghostRef.current = ghost;
          dailyBestRef.current = ghost.time;
          setDailyBest(ghost.time);
        }
      }
    } catch {
      /* Ignore a bad ghost. */
    }
    progressRef.current = saved;
    setProgress(saved);
    const lvl = clampNum(saved.maxLevel, 1, LEVEL_COUNT);
    startLevelRef.current = lvl;
    setStartLevelState(lvl);
    if (new URLSearchParams(window.location.search).get("mode") === "daily") {
      /* A ?mode=daily link loads today's daily level, ready to start. */
      loadReadyRun("time", dailyLevelRef.current, { daily: true });
    } else {
      const g = createRun({ mode: "campaign", level: lvl, difficulty: difficultyRef.current });
      gameRef.current = g;
      setUi(snapshotHud(g));
    }
  }, []);

  useEffect(() => {
    primaryRef.current = handlePrimary;
    pauseRef.current = handlePauseToggle;
    levelStepRef.current = levelStep;
  });

  // Tell the player when a gamepad connects or leaves.
  useEffect(() => {
    const onConnect = (event: GamepadEvent): void => {
      const name = event.gamepad?.id || "Gamepad";
      padSeenRef.current = name;
      setPadName(name);
      notify(`Gamepad connected: ${name}. Stick or D-pad moves, A jumps, Start pauses.`);
    };
    const onDisconnect = (): void => {
      padSeenRef.current = "";
      setPadName("");
      notify("Gamepad disconnected. Keyboard and touch still work.");
    };
    window.addEventListener("gamepadconnected", onConnect);
    window.addEventListener("gamepaddisconnected", onDisconnect);
    return () => {
      window.removeEventListener("gamepadconnected", onConnect);
      window.removeEventListener("gamepaddisconnected", onDisconnect);
    };
  }, []);

  // Pause the run when the player switches tabs or windows.
  useEffect(() => {
    const pauseIfPlaying = (): void => {
      const g = gameRef.current;
      if (g && g.status === "playing") {
        pauseRun(g);
        refreshUi();
      }
    };
    const onVisibility = (): void => {
      if (document.hidden) pauseIfPlaying();
    };
    window.addEventListener("blur", pauseIfPlaying);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", pauseIfPlaying);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // Fullscreen state of the stage.
  useEffect(() => {
    const onChange = (): void => setFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Small portrait screens get a hint to turn the phone sideways.
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(orientation: portrait) and (max-width: 639px)");
    const onChange = (): void => setPortraitPhone(mq.matches);
    onChange();
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  // Screen-reader updates for the big game events.
  const uiStatus = ui?.status;
  useEffect(() => {
    if (!uiStatus) return;
    const g = gameRef.current;
    const levelNo = g?.levelId ?? 1;
    const levelName = g?.level.name ?? "";
    if (uiStatus === "ready") setAnnounce(`Level ${levelNo} ready: ${levelName}. Press Space, Enter or gamepad A to start.`);
    else if (uiStatus === "playing") setAnnounce(`Level ${levelNo} started: ${levelName}.`);
    else if (uiStatus === "paused") setAnnounce("Game paused.");
    else if (uiStatus === "clear") setAnnounce(`Level ${levelNo} clear. ${g?.lastClear?.stars ?? 0} of 3 stars. Score ${g?.score ?? 0}.`);
    else if (uiStatus === "victory") setAnnounce(`You cleared all ${LEVEL_COUNT} levels. Final score ${g?.score ?? 0}.`);
    else if (uiStatus === "game-over") setAnnounce(`Out of lives. ${g?.failReason ?? ""}. Score ${g?.score ?? 0}.`);
  }, [uiStatus]);

  // Auto-advance: go to the next level by itself after a campaign clear.
  const canAutoAdvance =
    autoNext &&
    ui !== null &&
    ui.status === "clear" &&
    ui.mode === "campaign" &&
    ui.lastClear?.nextLevel != null &&
    ui.exitTimer === 0;
  useEffect(() => {
    if (!canAutoAdvance) {
      setAdvanceIn(null);
      return;
    }
    setAdvanceIn(AUTO_ADVANCE_SECONDS);
    const id = window.setInterval(() => {
      setAdvanceIn((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          window.clearInterval(id);
          window.setTimeout(() => {
            const g = gameRef.current;
            if (g && g.status === "clear" && g.exitTimer === 0 && autoRef.current) primaryRef.current();
          }, 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [canAutoAdvance]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      /* Typing in a field belongs to the field, not the game. */
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
      const key = event.key.toLowerCase();
      const g = gameRef.current;
      if (event.repeat) {
        if (GAME_KEYS.has(key) && tag !== "BUTTON") event.preventDefault();
        return;
      }
      const waiting =
        g && (g.status === "ready" || g.status === "clear" || g.status === "game-over" || g.status === "victory");
      if (key === " " || key === "enter") {
        /* Space and Enter on a focused button press that button. */
        if (tag === "BUTTON") return;
        if (waiting) {
          event.preventDefault();
          primaryRef.current();
          return;
        }
      }
      if (GAME_KEYS.has(key)) {
        event.preventDefault();
        keysRef.current.add(key);
      }
      if (key === "p" || key === "escape") pauseRef.current();
    };
    const onKeyUp = (event: KeyboardEvent): void => {
      keysRef.current.delete(event.key.toLowerCase());
    };
    const onBlur = (): void => keysRef.current.clear();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let lastUiAt = 0;
    let lastStatus = "";
    let lastExitRunning = false;
    let pausedFrameDrawn = false;
    let musicPlaying = false;
    let musicWorld = -1;

    const loop = (now: number): void => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;
      const g = gameRef.current;
      if (g) {
        // Gamepad (standard layout): stick or D-pad moves, A or B jumps, Start pauses.
        const pads: Gamepad[] = [];
        if (typeof navigator !== "undefined" && typeof navigator.getGamepads === "function") {
          for (const p of navigator.getGamepads()) {
            if (p) pads.push(p);
          }
        }
        const pad = readPads(pads);
        const firstPad = pads.find((p) => p.connected) ?? null;
        const padLabel = firstPad ? firstPad.id : "";
        if (padLabel !== padSeenRef.current) {
          padSeenRef.current = padLabel;
          setPadName(padLabel);
        }
        const prevPad = padPrevRef.current;
        padPrevRef.current = { confirm: pad.confirm, start: pad.start, left: pad.left, right: pad.right, jump: pad.jump };

        if (g.status === "playing") {
          if (g.worldClearTimer > 0) {
            // World-clear card: shown once before the next world's first level.
            g.worldClearTimer = Math.max(0, g.worldClearTimer - dt);
            // A jump held through the card does not fire at its end, but a fresh press does.
            g.prevJump = pad.jump && prevPad.jump;
          } else if (g.introTimer > 0) {
            // Title card: the level is shown, but Pip waits for it to clear.
            g.introTimer = Math.max(0, g.introTimer - dt);
            // A jump held through the card does not fire at its end, but a fresh press does.
            g.prevJump = pad.jump && prevPad.jump;
          } else {
            const keys = keysRef.current;
            const touch = touchRef.current;
            const left = touch.left || keys.has("arrowleft") || keys.has("a") || pad.left;
            const right = touch.right || keys.has("arrowright") || keys.has("d") || pad.right;
            const jump = touch.jump || keys.has(" ") || keys.has("spacebar") || keys.has("arrowup") || keys.has("w") || keys.has("z") || keys.has("k") || pad.jump;
            const down = touch.down || keys.has("arrowdown") || keys.has("s") || pad.down;
            updateRun(g, dt, { left, right, jump, down });
            // Record the daily run so the best one can race the player as a ghost.
            if (ghostRecRef.current && dailyActiveRef.current) {
              const k = Math.floor(g.time * GHOST_HZ);
              const rec = ghostRecRef.current;
              while (rec.length / 3 <= k) packPose(rec, g.player.x, g.player.y, g.player.big, g.player.facing, g.player.onGround);
            }
          }
          if (pad.start && !prevPad.start) pauseRef.current();
        } else {
          if (g.status === "clear" || g.status === "victory") {
            // Exit run, then the flag and particles keep animating behind the popup.
            updateRun(g, dt);
          }
          const confirm = pad.confirm && !prevPad.confirm;
          const start = pad.start && !prevPad.start;
          if (g.status === "ready") {
            // Level card: A or Start begins, and left or right pick an unlocked level.
            if (confirm || start) primaryRef.current();
            else if (pad.left && !prevPad.left) levelStepRef.current(-1);
            else if (pad.right && !prevPad.right) levelStepRef.current(1);
          } else if (g.status === "paused") {
            if (start || confirm) primaryRef.current();
          } else if (confirm || start) {
            // Clear, victory and game-over screens: A or Start continues.
            primaryRef.current();
          }
        }

        // Save every coin to the profile at once, so a death never takes coins away.
        if (g.coins > bankedCoinsRef.current) {
          const freshCoins = g.coins - bankedCoinsRef.current;
          bankedCoinsRef.current = g.coins;
          saveProgress(bankCoins(progressRef.current, freshCoins));
        }

        // Bank a finished or cleared run once. The coins are already saved above.
        if ((g.status === "clear" || g.status === "victory" || g.status === "game-over") && !bankedRunsRef.current.has(g)) {
          bankedRunsRef.current.add(g);
          if (dailyActiveRef.current) {
            markDailyResult("skyhopper", {
              ...(g.status === "clear" || g.status === "victory" ? { won: true } : {}),
            });
          }
          const unbankedCoins = Math.max(0, g.coins - bankedCoinsRef.current);
          if (g.status === "game-over") {
            saveProgress(bankRun(progressRef.current, { coins: unbankedCoins, enemiesDefeated: g.enemiesDefeated }));
          } else if (g.lastClear) {
            const result = bankClear(
              progressRef.current,
              { mode: g.mode, levelId: g.levelId, coins: unbankedCoins, enemiesDefeated: g.enemiesDefeated, bigCoin: g.bigCoins > 0 },
              g.lastClear
            );
            saveProgress(result.progress);
            // Daily best: save the run as today's ghost when it is faster.
            if (dailyActiveRef.current && ghostRecRef.current && ghostRecRef.current.length >= 3) {
              if (dailyBestRef.current === 0 || g.time < dailyBestRef.current) {
                const ghost: Ghost = { date: dailyDateRef.current, level: g.levelId, time: g.time, samples: ghostRecRef.current.slice() };
                ghostRef.current = ghost;
                dailyBestRef.current = g.time;
                setDailyBest(g.time);
                setDailyNewBest(true);
                try {
                  localStorage.setItem(DAILY_KEY, JSON.stringify(ghost));
                } catch {
                  /* Storage full: the ghost still works for this session. */
                }
              }
            }
            setBankInfo({
              newBestScore: result.newBestScore,
              newBestTime: result.newBestTime,
              unlockedNext: result.unlockedNext,
              skins: result.unlockedSkins,
              achievements: result.unlockedAchievements.map((a) => a.name),
            });
            const names = [...result.unlockedSkins.map((n) => `Skin unlocked: ${n}`), ...result.unlockedAchievements.map((a) => `Achievement: ${a.name}`)];
            if (names.length > 0) {
              setToast(names.join(" · "));
              if (toastTimer.current) clearTimeout(toastTimer.current);
              toastTimer.current = setTimeout(() => setToast(""), 4800);
            }
          }
        }

        // Save a hidden bonus room the first time Pip enters it.
        if (g.bonusId > 0) {
          const w = levelMeta(g.bonusId).world;
          if (!progressRef.current.bonus[w]) {
            const res = bankBonus(progressRef.current, w);
            saveProgress(res.progress);
            if (res.unlockedAchievements.length > 0) {
              setToast(`Achievement unlocked: ${res.unlockedAchievements[0].name}!`);
              if (toastTimer.current) clearTimeout(toastTimer.current);
              toastTimer.current = setTimeout(() => setToast(""), 4800);
            }
          }
        }

        if (g.sfx.length > 0) {
          const list = g.sfx.splice(0);
          if (soundRef.current) for (const name of list) playSfx(name);
          if (rumbleRef.current) {
            const effect = rumbleEffectForSfx(list);
            if (effect) playRumble(pads, effect);
          }
        }

        const wantMusic = soundRef.current && g.status === "playing";
        if (g.level.world !== musicWorld) {
          musicWorld = g.level.world;
          setMusicWorld(musicWorld);
        }
        if (wantMusic !== musicPlaying) {
          musicPlaying = wantMusic;
          setMusic(wantMusic);
        }

        const exitRunning =
          (g.status === "clear" || g.status === "victory") && g.exitTimer > 0;
        const animating = g.status === "playing" || exitRunning;
        if ((animating && now - lastUiAt > 70) || g.status !== lastStatus || exitRunning !== lastExitRunning) {
          lastUiAt = now;
          lastStatus = g.status;
          lastExitRunning = exitRunning;
          setUi(snapshotHud(g));
        }
        if (g.status !== "paused" || !pausedFrameDrawn) {
          let ghostPose: GhostPose | null = null;
          if (
            g.mode === "time" &&
            dailyActiveRef.current &&
            ghostRef.current &&
            ghostRef.current.date === dailyDateRef.current &&
            ghostRef.current.level === g.levelId &&
            g.time > 0
          ) {
            ghostPose = ghostPoseAt(ghostRef.current.samples, g.time);
          }
          drawGame(canvasRef.current, g, now / 1000, {
            skin: progressRef.current.skin,
            calm: motionRef.current,
            cues: cuesRef.current,
            ghost: ghostPose,
          });
        }
        pausedFrameDrawn = g.status === "paused";
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      setMusic(false);
      if (toastTimer.current) clearTimeout(toastTimer.current);
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

  if (!ui) {
    return (
      <div className="card p-8 text-center">
        <p className="text-sm text-slate-500">Loading Skyhopper 2030…</p>
      </div>
    );
  }

  const modeDef = MODES_BY_ID[ui.mode];
  const selectedMeta = levelMeta(startLevel);
  const selectedWorld = WORLDS[selectedMeta.world];
  // Inside a warp zone, stage-level UI values come from the main stage.
  const currentStageId = ui.warpZone ? warpZoneStage(ui.levelId) : ui.levelId;
  const best = progress.bestScore[currentStageId - 1] ?? 0;
  const canPause = ui.status === "playing" || ui.status === "paused";
  const canSwitch = !canPause;
  const starsTotal = totalStars(progress);
  const currentSkin = SKINS_BY_ID[progress.skin] ?? SKINS_BY_ID[STARTER_SKIN];
  const lc = ui.lastClear;
  // After a clear, hold the popup back until Pip has run off the screen.
  const showOverlay =
    ui.status !== "playing" && !((ui.status === "clear" || ui.status === "victory") && ui.exitTimer > 0);
  const levelBestTime = progress.bestTime[selectedMeta.id - 1] ?? 0;
  const runningLevelMeta = ui.warpZone
    ? { ...levelMeta(currentStageId), name: ui.levelName, boss: false, bonus: false, castle: false }
    : levelMeta(ui.levelId);
  const runningWorld = WORLDS[runningLevelMeta.world];
  const worlds = levelsByWorld();

  let action = "";
  if (ui.status === "ready") action = `Start level ${ui.levelId}`;
  else if (ui.status === "paused") action = "Resume";
  else if (ui.status === "clear") action = ui.mode === "campaign" && lc?.nextLevel ? "Next level" : "Play again";
  else if (ui.status === "game-over") action = "Try again";
  else if (ui.status === "victory") action = "Play again";

  const selectedStars = progress.stars[selectedMeta.id - 1] ?? 0;

  return (
    <div className="card overflow-hidden">
      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
        <button type="button" onClick={handleNewRun} className="btn-primary">
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          New run
        </button>
        <button type="button" onClick={handlePauseToggle} className="btn-secondary" disabled={!canPause}>
          {ui.status === "paused" ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
          {ui.status === "paused" ? "Resume" : "Pause"}
        </button>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <StatBox label="Score" value={ui.score.toLocaleString()} />
          <StatBox label="Best" value={best.toLocaleString()} />
          <StatBox label="Lives" value={`${ui.lives}`} />
          <StatBox label="Level" value={ui.warpZone ? "Zone" : ui.bonusId ? "Bonus" : `${ui.levelId}/${LEVEL_COUNT}`} />
          <StatBox label="Stars" value={`${starsTotal}/${TOTAL_STARS}`} />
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
                  disabled={!canSwitch}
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
            <button
              type="button"
              onClick={startDaily}
              disabled={!canSwitch}
              title={`Daily challenge: one level a day. Today: level ${dailyLevelRef.current} ${levelMeta(dailyLevelRef.current).name}.`}
              aria-pressed={isDaily}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                isDaily
                  ? "border-fuchsia-500 bg-fuchsia-600 text-white"
                  : "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700 hover:border-fuchsia-300"
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              Daily challenge
            </button>
            {isDaily && (
              <span className="text-[11px] text-slate-500">
                <ResetCountdown label="Next in" />
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Difficulty">
            <span className="mr-1 text-xs font-semibold tracking-wider text-slate-500 uppercase">Difficulty</span>
            {DIFFICULTIES.map((d) => {
              const active = difficulty === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => pickDifficulty(d.id)}
                  aria-pressed={active}
                  disabled={!canSwitch}
                  title={d.id === "easy" ? "Easy: 5 lives, 50% more time, no knockback." : "Normal: 3 lives and the standard timer."}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    active
                      ? "border-emerald-500 bg-emerald-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                  }`}
                >
                  {d.name}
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
              Levels &amp; profile
              {starsTotal > 0 && <span className="rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-amber-950">{starsTotal}</span>}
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
            <button
              type="button"
              onClick={toggleCues}
              aria-pressed={cues}
              title="Add shapes to coins, spikes, power berries and gates for color-blind play."
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                cues
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              <Palette className="h-3.5 w-3.5" aria-hidden="true" />
              Cues: {cues ? "On" : "Off"}
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              title={fullscreen ? "Leave fullscreen" : "Play in fullscreen"}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                fullscreen
                  ? "border-sky-300 bg-sky-50 text-sky-700"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              {fullscreen ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
              {fullscreen ? "Exit fullscreen" : "Fullscreen"}
            </button>
            <button
              type="button"
              onClick={toggleAuto}
              aria-pressed={autoNext}
              title="Go to the next level by itself 5 seconds after the result popup."
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                autoNext
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
              Auto-next: {autoNext ? "On" : "Off"}
            </button>
            {padName && (
              <button
                type="button"
                onClick={toggleRumble}
                aria-pressed={rumbleOn}
                title="Shake the gamepad on stomps, hits and clears. Needs a gamepad with rumble."
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  rumbleOn
                    ? "border-violet-300 bg-violet-50 text-violet-700"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                Rumble: {rumbleOn ? "On" : "Off"}
              </button>
            )}
          </div>
        </div>

        {/* Level select strip */}
        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-2.5 py-1 font-semibold text-sky-300">
            <Rabbit className="h-3 w-3" aria-hidden="true" />
            {selectedMeta.castle
              ? `Final Castle · Stage ${selectedMeta.id}/${LEVEL_COUNT}`
              : `World ${selectedMeta.world + 1}: ${selectedWorld.name} · Level ${selectedMeta.index}/${LEVELS_PER_WORLD} · ${selectedMeta.id}/${LEVEL_COUNT}`}
          </span>
          <button
            type="button"
            onClick={() => levelStep(-1)}
            disabled={!canSwitch || startLevel <= 1}
            className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-600 transition hover:border-slate-300 disabled:opacity-40"
          >
            ‹ Prev level
          </button>
          <button
            type="button"
            onClick={() => levelStep(1)}
            disabled={!canSwitch || startLevel >= progress.maxLevel}
            className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-600 transition hover:border-slate-300 disabled:opacity-40"
          >
            Next level ›
          </button>
          <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
            <Star className="h-3 w-3" aria-hidden="true" />
            This level: {selectedStars}/3
          </span>
          <span className="text-slate-500">Unlocked: {progress.maxLevel}/{LEVEL_COUNT}</span>
          {selectedMeta.boss && (
            <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">Boss level</span>
          )}
          {selectedMeta.castle && (
            <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 font-semibold text-violet-700">Final stage</span>
          )}
          <div className="mt-1 flex w-full flex-wrap items-center gap-1" role="group" aria-label="World select">
            {WORLDS.map((w, index) => {
              const first = index * LEVELS_PER_WORLD + 1;
              const unlocked = first <= progress.maxLevel;
              const active = index === selectedMeta.world;
              return (
                <button
                  key={w.name}
                  type="button"
                  onClick={() => selectWorld(index)}
                  disabled={!canSwitch || !unlocked}
                  title={unlocked ? w.name : "Locked: clear earlier worlds first"}
                  aria-pressed={active}
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-35 ${
                    active
                      ? "border-sky-500 bg-sky-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {index + 1}. {w.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Run status chips */}
        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-600">
            {runningLevelMeta.bonus
              ? `Bonus room: ${ui.levelName}`
              : ui.warpZone
                ? `Warp zone: ${ui.levelName}`
                : runningLevelMeta.castle
                  ? `Final Castle: ${ui.levelName}`
                  : `${runningWorld.name} · Level ${ui.levelId}: ${ui.levelName}`}
          </span>
          <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 font-semibold text-sky-800">
            {runningLevelMeta.boss
              ? `Defeat ${ui.bossName}, then reach the flag`
              : runningLevelMeta.bonus
                ? "Take the coins and press Down on the exit pipe"
                : ui.warpZone
                  ? "Take the treasure and press Down on the exit pipe"
                  : runningLevelMeta.castle
                    ? "Climb to the flag at the top"
                    : "Reach the flag"}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-600">
            <Timer className="h-3 w-3" aria-hidden="true" />
            Time left {clockText(ui.timeLeft)}
          </span>
          {ui.big && (
            <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">Big Pip</span>
          )}
          {ui.difficulty === "easy" && (
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">Easy mode</span>
          )}
          {ui.bigCoins > 0 && (
            <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">★ Star Coin</span>
          )}
          {ui.gemTotal > 0 && (
            <span className="rounded-full border border-cyan-200 bg-cyan-50 px-2.5 py-1 font-semibold text-cyan-800">
              Gems {ui.gems}/{ui.gemTotal}
            </span>
          )}
          {ui.checkpointReached && (
            <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 font-semibold text-sky-700">Checkpoint saved</span>
          )}
          {ui.combo >= 2 && (
            <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
              Combo x{Math.min(4, ui.combo)}
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-500">
            <Flag className="h-3 w-3" aria-hidden="true" />
            Par {clockText(ui.parTime)}
          </span>
          <span className="text-slate-500">Mode: {modeDef.name}</span>
          {padName && (
            <span
              className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 font-semibold text-violet-700"
              title={padName}
            >
              <Gamepad2 className="h-3 w-3" aria-hidden="true" />
              Gamepad connected
            </span>
          )}
        </div>

        {ui.bossName && ui.status !== "ready" && (
          <div className="mb-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-rose-800">
              <span>{ui.bossName}</span>
              <span className="rounded-full bg-rose-200 px-2 py-0.5 text-[10px] text-rose-900">
                {ui.bossDefeated ? "Defeated! The flag is open." : `Hits left: ${ui.bossHp}/${ui.bossMaxHp}`}
              </span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-rose-200">
              <div
                className="h-full rounded-full bg-linear-to-r from-rose-500 to-amber-400 transition-[width]"
                style={{ width: `${Math.max(0, Math.min(100, (ui.bossHp / Math.max(1, ui.bossMaxHp)) * 100))}%` }}
              />
            </div>
          </div>
        )}

        <div
          ref={stageRef}
          className={
            fullscreen
              ? "relative flex h-screen w-screen items-center justify-center overflow-hidden bg-slate-950"
              : "relative mx-auto w-full overflow-hidden rounded-2xl bg-slate-950 ring-1 ring-slate-900/10"
          }
          style={fullscreen ? undefined : { maxWidth: "min(920px, calc(80vh * 1.5294), 100%)" }}
        >
          <canvas
            ref={canvasRef}
            width={VIEW_W * 2}
            height={VIEW_H * 2}
            tabIndex={0}
            onPointerDown={focusCanvas}
            onContextMenu={(event) => event.preventDefault()}
            aria-label="Skyhopper 2030 game field. Move with A and D, the arrow keys or a gamepad. Jump with Space, W, the up arrow or gamepad A. P pauses. Each level hides one Star Coin."
            className={
              fullscreen
                ? "block h-auto max-h-screen w-auto max-w-full touch-none outline-none select-none"
                : "block h-auto w-full touch-none outline-none select-none"
            }
          />

          {showOverlay && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-2 sm:p-4">
              <div
                className={`pointer-events-auto max-h-full w-full overflow-y-auto rounded-2xl bg-slate-950/95 px-3 py-2.5 text-center text-white shadow-2xl ring-1 ring-white/15 backdrop-blur-sm sm:px-6 sm:py-4 ${
                  ui.status === "paused" ? "max-w-xl" : "max-w-lg"
                }`}
              >
                {ui.status === "ready" && (
                  <>
                    <p className="text-[10px] font-bold tracking-[0.35em] text-amber-300">SKYHOPPER 2030</p>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">
                      {isDaily
                        ? `Daily challenge · Level ${ui.levelId}: ${ui.levelName}`
                        : `${modeDef.name} · Level ${startLevel}: ${selectedMeta.name}`}
                    </p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:text-[13px] sm:leading-6">
                      {isDaily
                        ? "One level a day. The same level for everyone today. Beat your best time to set the ghost you race."
                        : selectedMeta.castle
                          ? `${selectedMeta.about} This is the last stage.`
                          : `${selectedMeta.about} World ${selectedMeta.world + 1}: ${selectedWorld.name}.`}
                    </p>
                    <div className="mt-2 grid grid-cols-1 gap-x-3 gap-y-0.5 rounded-xl bg-white/5 px-2.5 py-1.5 text-left text-[10px] leading-4 text-white/80 ring-1 ring-white/10 sm:grid-cols-2 sm:px-3 sm:py-2 sm:text-[11px]">
                      <p>
                        <span className="font-bold text-amber-300">●</span> Coins: +100 points each
                      </p>
                      <p>
                        <span className="font-bold text-rose-300">?</span> Blocks: coins and power berries
                      </p>
                      <p>
                        <span className="font-bold text-violet-300">▲</span> Stomp enemies. Do not stomp Spikeback
                      </p>
                      <p>
                        <span className="font-bold text-emerald-300">⚑</span> {selectedMeta.boss ? "Beat the boss, then reach the flag" : "Reach the flag at the end"}
                      </p>
                    </div>
                    <p className="mt-1.5 text-[10.5px] leading-4 font-semibold text-amber-200 sm:text-[11.5px]">
                      Hold Jump to go higher. Hold it again on a stomp for a bigger bounce. A power berry makes you big.
                    </p>
                    {ui.mode === "time" && (
                      <p className="mt-1 text-[10.5px] text-sky-300 sm:text-[11.5px]">
                        {isDaily
                          ? dailyBest > 0
                            ? `Today's daily best: ${timeText(dailyBest)}. Your ghost will race you.`
                            : "First daily run today. Set the ghost time!"
                          : levelBestTime > 0
                            ? `Your best time on this level: ${timeText(levelBestTime)}.`
                            : "No time yet for this level. Set one!"}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => levelStep(-1)}
                        disabled={startLevel <= 1}
                        className="rounded-full border border-white/20 bg-white/5 px-3 py-1 font-semibold text-white/80 disabled:opacity-40"
                      >
                        ‹ Prev level
                      </button>
                      <span className="font-semibold text-white/80">
                        Level {startLevel} of {CASTLE_LEVEL} · {selectedWorld.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => levelStep(1)}
                        disabled={startLevel >= progress.maxLevel}
                        className="rounded-full border border-white/20 bg-white/5 px-3 py-1 font-semibold text-white/80 disabled:opacity-40"
                      >
                        Next level ›
                      </button>
                    </div>
                    <p className="mt-1 text-[10px] text-white/70">
                      Par time {clockText(selectedMeta.parTime)} · Time limit {clockText(ui.timeLimit)} · {ui.lives} lives · {difficulty === "easy" ? "Easy" : "Normal"}
                    </p>
                  </>
                )}

                {ui.status === "paused" && (
                  <>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">Paused</p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:text-[13px] sm:leading-6">
                      The level waits. Controls, enemies and scoring are below.
                    </p>
                    <div className="mt-2 max-h-56 overflow-y-auto rounded-xl bg-white/5 p-2.5 text-[11px] leading-5 text-white/80 ring-1 ring-white/10 sm:p-3 sm:text-[11.5px]">
                      <GuideContent />
                    </div>
                  </>
                )}

                {(ui.status === "clear" || ui.status === "victory") && lc && (
                  <>
                    <p className="text-[10px] font-bold tracking-[0.35em] text-amber-300">
                      {ui.status === "victory" ? "SKYHOPPER 2030" : `LEVEL ${lc.levelId} · ${lc.levelName.toUpperCase()}`}
                    </p>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">
                      {ui.status === "victory"
                        ? "You cleared the Skyway!"
                        : lc.bossName
                          ? `${lc.bossName} defeated!`
                          : "Level clear!"}
                    </p>
                    {ui.status === "victory" ? (
                      <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:text-[13px] sm:leading-6">
                        All 16 levels and 4 bosses are beaten. Pip saved the sky. Final level score {lc.score.toLocaleString()} · Stars{" "}
                        {starsTotal}/{TOTAL_STARS} · Coins collected {progress.coins.toLocaleString()}.
                      </p>
                    ) : (
                      <>
                        {ui.mode === "campaign" ? (
                          <div className="mt-1 flex items-center justify-center">
                            <Stars count={lc.stars} size="text-2xl" />
                          </div>
                        ) : (
                          <p className="mt-1 text-[11.5px] font-semibold text-sky-300 sm:text-[13px]">Time Attack result</p>
                        )}
                        <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:text-[13px] sm:leading-6">
                          Time {timeText(lc.time)} (par {clockText(runningLevelMeta.parTime)}) · Score {lc.score.toLocaleString()} · Coins{" "}
                          {lc.coins}/{lc.coinTotal}
                        </p>
                        <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10.5px] sm:grid-cols-4">
                          {[
                            { label: "Clear", value: `+${lc.base.toLocaleString()}` },
                            { label: "Time bonus", value: lc.timeBonus > 0 ? `+${lc.timeBonus.toLocaleString()}` : "—" },
                            { label: "Coin bonus", value: lc.coinBonus > 0 ? `+${lc.coinBonus.toLocaleString()}` : "—" },
                            { label: "Time under par", value: lc.timeBeat ? "Yes ✓" : "No" },
                          ].map((row) => (
                            <div key={row.label} className="rounded-lg bg-white/5 px-1.5 py-1 ring-1 ring-white/10">
                              <p className="text-[9px] font-semibold tracking-wider text-white/70 uppercase">{row.label}</p>
                              <p className="font-semibold text-white">{row.value}</p>
                            </div>
                          ))}
                        </div>
                        <p className="mt-1.5 text-[11.5px] text-sky-300">
                          {bankInfo?.newBestTime ? "New best time! " : ""}
                          {bankInfo?.newBestScore ? "New best score! " : ""}
                          {lc.timeBeat ? "" : "Beat par time for the speed star. "}
                          {lc.coinGoal ? "" : "Collect 70% of coins for the coin star. "}
                          {ui.mode === "campaign" && lc.nextLevel
                            ? `Next: Level ${lc.nextLevel} · ${levelMeta(lc.nextLevel).name}.`
                            : lc.bossName
                              ? "The gate is open."
                              : ""}
                        </p>
                        {lc.bossName && <p className="mt-1 text-[10.5px] text-white/70">Boss down. The flag is open.</p>}
                        {isDaily && (
                          <p className="mt-1 text-[11.5px] font-semibold text-fuchsia-300">
                            {dailyNewBest
                              ? "New daily best! Your ghost will race you next time."
                              : dailyBest > 0
                                ? `Today's daily best: ${timeText(dailyBest)}.`
                                : ""}
                          </p>
                        )}
                      </>
                    )}
                    {(bankInfo?.skins.length || bankInfo?.achievements.length) ? (
                      <p className="mt-1.5 text-[11px] font-semibold text-amber-300">
                        {bankInfo.skins.length > 0 ? `New skin: ${bankInfo.skins.join(", ")}. ` : ""}
                        {bankInfo.achievements.length > 0 ? `Achievement: ${bankInfo.achievements.join(", ")}.` : ""}
                      </p>
                    ) : null}
                  </>
                )}

                {ui.status === "game-over" && (
                  <>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">Out of lives</p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:text-[13px] sm:leading-6">
                      {ui.failReason ? `${ui.failReason}. ` : ""}
                      {ui.warpZone ? "Warp zone" : ui.bonusId ? "Bonus room" : `Level ${ui.levelId}`} · {ui.levelName} · Score {ui.score.toLocaleString()} · Coins {ui.coins}/{ui.coinTotal}
                    </p>
                    <p className="mt-1 text-[11.5px] text-sky-300">
                      Tip: hold Jump for full height. Land on enemies from above, and use a power berry for an extra hit.
                    </p>
                  </>
                )}

                {canAutoAdvance && advanceIn !== null && advanceIn > 0 && (
                  <p className="mt-2 text-[11px] font-semibold text-sky-300">
                    Next level starts in {advanceIn}s. Press Space or Enter to go now. Turn Auto-next off to stop this.
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:mt-4">
                  {/* On phones the main action sits below the stage, outside the scroll area. */}
                  <button type="button" onClick={handlePrimary} className="btn-primary hidden sm:inline-flex">
                    {action}
                  </button>
                  {ui.status === "paused" && (
                    <button type="button" onClick={() => startFresh(ui.mode, currentStageId)} className="btn-secondary">
                      Restart level
                    </button>
                  )}
                  {(ui.status === "clear" || ui.status === "victory" || ui.status === "game-over") && (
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

        {portraitPhone && ui.status === "playing" && (
          <p className="mx-auto mt-2 flex max-w-[560px] items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-center text-xs font-semibold text-sky-800">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Tip: turn your phone sideways for a bigger view.
          </p>
        )}

        {/* On phones the overlay scrolls, so keep the main action visible below the stage. */}
        {showOverlay && (
          <div className="mx-auto mt-2 max-w-[560px] sm:hidden">
            <button type="button" onClick={handlePrimary} className="btn-primary w-full justify-center">
              {action}
            </button>
          </div>
        )}

        {/* Touch controls */}
        <div className="mx-auto mt-2 flex max-w-[560px] items-stretch justify-center gap-2">
          <button
            type="button"
            aria-label="Move left"
            onPointerDown={(event) => touchDown("left", event)}
            onPointerUp={() => touchUp("left")}
            onPointerCancel={() => touchUp("left")}
            onLostPointerCapture={() => touchUp("left")}
            onContextMenu={(event) => event.preventDefault()}
            className="inline-flex flex-1 touch-none items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition select-none hover:border-slate-300 active:scale-[0.97] active:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Left
          </button>
          <button
            type="button"
            aria-label="Down (warp pipe)"
            onPointerDown={(event) => touchDown("down", event)}
            onPointerUp={() => touchUp("down")}
            onPointerCancel={() => touchUp("down")}
            onLostPointerCapture={() => touchUp("down")}
            onContextMenu={(event) => event.preventDefault()}
            className="inline-flex flex-1 touch-none items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition select-none hover:border-slate-300 active:scale-[0.97] active:bg-slate-100"
          >
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
            Down
          </button>
          <button
            type="button"
            aria-label="Jump"
            onPointerDown={(event) => touchDown("jump", event)}
            onPointerUp={() => touchUp("jump")}
            onPointerCancel={() => touchUp("jump")}
            onLostPointerCapture={() => touchUp("jump")}
            onContextMenu={(event) => event.preventDefault()}
            className="inline-flex flex-[1.5] touch-none items-center justify-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3.5 py-2.5 text-sm font-semibold text-sky-800 transition select-none hover:bg-sky-100 active:scale-[0.97]"
          >
            <Rabbit className="h-4 w-4" aria-hidden="true" />
            Jump
          </button>
          <button
            type="button"
            aria-label="Move right"
            onPointerDown={(event) => touchDown("right", event)}
            onPointerUp={() => touchUp("right")}
            onPointerCancel={() => touchUp("right")}
            onLostPointerCapture={() => touchUp("right")}
            onContextMenu={(event) => event.preventDefault()}
            className="inline-flex flex-1 touch-none items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition select-none hover:border-slate-300 active:scale-[0.97] active:bg-slate-100"
          >
            Right
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {notice && (
          <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs font-semibold text-amber-800">
            {notice}
          </p>
        )}
        {toast && (
          <p className="mt-2 flex items-center justify-center gap-1.5 rounded-xl border border-fuchsia-200 bg-fuchsia-50 px-3 py-2 text-center text-xs font-semibold text-fuchsia-800">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {toast}
          </p>
        )}

        {panelOpen && (
          <div ref={panelRef} className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "levels", label: "Levels" },
                  { id: "skins", label: "Hero Skins" },
                  { id: "profile", label: "Profile" },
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
                <Star className="h-3.5 w-3.5" aria-hidden="true" />
                {starsTotal} stars
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                {progress.coins.toLocaleString()} coins collected
              </span>
            </div>

            {panelTab === "levels" && (
              <div className="space-y-3">
                {!canSwitch && (
                  <p className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] font-semibold text-sky-800">
                    Pause or finish the run to pick another level.
                  </p>
                )}
                {worlds.map((group) => {
                  const w = WORLDS[group.world];
                  return (
                    <div key={group.world}>
                      <div className="mb-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <p className="text-sm font-semibold text-slate-900">
                          World {group.world + 1}: {w.name}
                        </p>
                        <p className="text-[11px] text-slate-500">{w.tagline} Boss: {w.bossName}.</p>
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                        {group.levels.map((meta) => {
                          const unlocked = meta.id <= progress.maxLevel;
                          const selected = meta.id === startLevel;
                          const cleared = progress.cleared[meta.id - 1];
                          const levelStars = progress.stars[meta.id - 1] ?? 0;
                          const bestScore = progress.bestScore[meta.id - 1] ?? 0;
                          const bestTime = progress.bestTime[meta.id - 1] ?? 0;
                          return (
                            <button
                              key={meta.id}
                              type="button"
                              onClick={() => selectLevel(meta.id)}
                              disabled={!canSwitch || !unlocked}
                              aria-pressed={selected}
                              className={`rounded-xl border p-2.5 text-left transition disabled:cursor-not-allowed ${
                                selected
                                  ? "border-sky-400 bg-white ring-1 ring-sky-300"
                                  : unlocked
                                    ? "border-slate-200 bg-white hover:border-slate-300"
                                    : "border-slate-200 bg-slate-100/70 opacity-70"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                  Level {meta.id}
                                </span>
                                {unlocked ? (
                                  meta.boss ? (
                                    <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold text-rose-700">BOSS</span>
                                  ) : cleared ? (
                                    <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">CLEAR</span>
                                  ) : null
                                ) : (
                                  <Lock className="h-3 w-3 text-slate-400" aria-hidden="true" />
                                )}
                              </div>
                              <p className="text-sm font-semibold text-slate-900">{meta.name}</p>
                              {unlocked ? (
                                <>
                                  <div className="mt-0.5 flex items-center justify-between gap-1">
                                    <PanelStars count={levelStars} />
                                    <span className="text-[10px] font-semibold text-slate-500">Par {clockText(meta.parTime)}</span>
                                  </div>
                                  <p className="mt-1 text-[10.5px] leading-4 text-slate-600">
                                    Best {bestScore > 0 ? bestScore.toLocaleString() : "—"}
                                    {bestTime > 0 ? ` · ${timeText(bestTime)}` : ""}
                                    {progress.starCoins[meta.id - 1] === 1 ? " · ★ coin" : ""}
                                  </p>
                                </>
                              ) : (
                                <p className="mt-1 text-[10.5px] leading-4 text-slate-500">Clear level {meta.id - 1} to unlock.</p>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
                {(() => {
                  const meta = levelMeta(CASTLE_LEVEL);
                  const unlocked = meta.id <= progress.maxLevel;
                  const selected = meta.id === startLevel;
                  const cleared = progress.cleared[meta.id - 1];
                  const levelStars = progress.stars[meta.id - 1] ?? 0;
                  const bestScore = progress.bestScore[meta.id - 1] ?? 0;
                  const bestTime = progress.bestTime[meta.id - 1] ?? 0;
                  return (
                    <div>
                      <div className="mb-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <p className="text-sm font-semibold text-slate-900">Final Castle</p>
                        <p className="text-[11px] text-slate-500">{meta.about}</p>
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                        <button
                          type="button"
                          onClick={() => selectLevel(meta.id)}
                          disabled={!canSwitch || !unlocked}
                          aria-pressed={selected}
                          className={`rounded-xl border p-2.5 text-left transition disabled:cursor-not-allowed ${
                            selected
                              ? "border-violet-400 bg-white ring-1 ring-violet-300"
                              : unlocked
                                ? "border-slate-200 bg-white hover:border-slate-300"
                                : "border-slate-200 bg-slate-100/70 opacity-70"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                              Stage {meta.id}
                            </span>
                            {unlocked ? (
                              cleared ? (
                                <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">CLEAR</span>
                              ) : (
                                <span className="rounded-full bg-violet-100 px-1.5 py-0.5 text-[9px] font-bold text-violet-700">FINAL</span>
                              )
                            ) : (
                              <Lock className="h-3 w-3 text-slate-400" aria-hidden="true" />
                            )}
                          </div>
                          <p className="text-sm font-semibold text-slate-900">{meta.name}</p>
                          {unlocked ? (
                            <>
                              <div className="mt-0.5 flex items-center justify-between gap-1">
                                <PanelStars count={levelStars} />
                                <span className="text-[10px] font-semibold text-slate-500">Par {clockText(meta.parTime)}</span>
                              </div>
                              <p className="mt-1 text-[10.5px] leading-4 text-slate-600">
                                Best {bestScore > 0 ? bestScore.toLocaleString() : "—"}
                                {bestTime > 0 ? ` · ${timeText(bestTime)}` : ""}
                                {progress.starCoins[meta.id - 1] === 1 ? " · ★ coin" : ""}
                              </p>
                            </>
                          ) : (
                            <p className="mt-1 text-[10.5px] leading-4 text-slate-500">Clear level {STANDARD_LEVELS} (Cosmic Emperor) to unlock.</p>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })()}
                <div>
                  <p className="mb-1.5 text-sm font-semibold text-slate-900">
                    Hidden bonus rooms · {progress.bonus.filter(Boolean).length}/{BONUS_LEVEL_COUNT} found
                  </p>
                  <p className="mb-1.5 text-[11px] text-slate-500">
                    Each world hides one glowing bonus pipe. Stand on it and press Down to enter its coin vault. The exit pipe inside brings you back to the level.
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {Array.from({ length: BONUS_LEVEL_COUNT }, (_, w) => {
                      const meta = levelMeta(BONUS_LEVEL_START + w);
                      const found = progress.bonus[w] === true;
                      return (
                        <div
                          key={w}
                          className={`rounded-xl border p-2.5 ${found ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-slate-100/70"}`}
                        >
                          <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">World {w + 1}</p>
                          <p className="text-sm font-semibold text-slate-900">{found ? meta.name : "? ? ?"}</p>
                          <p className="mt-0.5 text-[10.5px] leading-4 text-slate-600">
                            {found ? "Found. Enter it again from the hidden pipe." : `Hidden in level ${4 + w * LEVELS_PER_WORLD}.`}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {panelTab === "skins" && (
              <>
                <p className="mb-2 text-[11px] text-slate-500">
                  Skins change only the look of Pip. Earn stars in Adventure to unlock them. You have {starsTotal} stars.
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {skinList(progress).map(({ def, owned, equipped }) => {
                    const starsLeft = Math.max(0, def.needStars - starsTotal);
                    return (
                      <div
                        key={def.id}
                        className={`rounded-xl border bg-white p-3 ${equipped ? "border-sky-400 ring-1 ring-sky-300" : "border-slate-200"}`}
                      >
                        <div className="flex items-start gap-3">
                          <SkinAvatar skinId={def.id} />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900">{def.name}</p>
                            <p className="text-[12px] leading-5 text-slate-600">{def.desc}</p>
                          </div>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                            {owned ? (
                              def.needStars === 0 ? "Starter look" : "Unlocked"
                            ) : (
                              <>
                                <Star className="h-3 w-3 text-amber-500" aria-hidden="true" />
                                {starsLeft} more star{starsLeft === 1 ? "" : "s"} to unlock ({def.needStars} total)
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
                              disabled={starsTotal < def.needStars}
                              className="rounded-full border border-sky-300 bg-sky-50 px-3 py-1 text-[11px] font-semibold text-sky-800 transition hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              {starsTotal >= def.needStars ? "Unlock" : "Locked"}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {panelTab === "profile" && (
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Skyhopper profile</p>
                      <p className="text-[11px] text-slate-500">
                        Playing as {currentSkin.name}. {starsTotal} of {TOTAL_STARS} stars earned.
                      </p>
                    </div>
                    <span className="rounded-full bg-slate-900 px-3 py-1 text-[11px] font-semibold text-amber-300">
                      {starsTotal}/{TOTAL_STARS} stars
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-linear-to-r from-amber-400 to-orange-400"
                      style={{ width: `${Math.max(0, Math.min(100, (starsTotal / TOTAL_STARS) * 100))}%` }}
                    />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                    {[
                      { label: "Levels cleared", value: `${progress.cleared.filter(Boolean).length}/${CASTLE_LEVEL}` },
                      { label: "Bosses beaten", value: `${progress.bossesBeaten}` },
                      { label: "Coins collected", value: progress.coins.toLocaleString() },
                      { label: "Enemies stomped", value: progress.enemiesDefeated.toLocaleString() },
                      { label: "Runs played", value: progress.runs.toLocaleString() },
                      { label: "Total score", value: progress.totalScore.toLocaleString() },
                      { label: "Unlocked levels", value: `${Math.min(progress.maxLevel, CASTLE_LEVEL)}/${CASTLE_LEVEL}` },
                      { label: "Skins unlocked", value: `${progress.skins.length}/${skinList(progress).length}` },
                      { label: "Star coins", value: `${progress.starCoins.filter(Boolean).length}/${CASTLE_LEVEL}` },
                      { label: "Bonus rooms", value: `${progress.bonus.filter(Boolean).length}/${BONUS_LEVEL_COUNT}` },
                      { label: "Daily best", value: dailyBest > 0 ? timeText(dailyBest) : "—" },
                    ].map((row) => (
                      <div key={row.label} className="rounded-lg bg-slate-50 px-2 py-1.5 ring-1 ring-slate-100">
                        <p className="text-[9px] font-semibold tracking-wider text-slate-500 uppercase">{row.label}</p>
                        <p className="font-semibold text-slate-900">{row.value}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-sm font-semibold text-slate-900">Move progress to another device</p>
                  <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
                    Progress is saved in this browser only. Copy a share code here, paste it in Skyhopper on another device or browser, then press Load code.
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button type="button" onClick={handleCopyShareCode} className="btn-secondary text-xs">
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      {copied === "Share code copied" ? "Share code copied!" : "Copy share code"}
                    </button>
                    <input
                      type="text"
                      value={shareCode}
                      onChange={(event) => setShareCode(event.target.value)}
                      placeholder="Paste a share code (SKY1-…)"
                      aria-label="Share code to load"
                      className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-sky-400"
                    />
                    <button
                      type="button"
                      onClick={handleLoadShareCode}
                      disabled={shareCode.trim().length === 0}
                      className="rounded-full border border-sky-300 bg-sky-50 px-3 py-1.5 text-[11px] font-semibold text-sky-800 transition hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Load code
                    </button>
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Worlds · {progress.bossesBeaten} boss{progress.bossesBeaten === 1 ? "" : "es"} beaten
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                    {WORLDS.map((w, index) => {
                      const ids = [1, 2, 3, 4, 5].map((n) => index * LEVELS_PER_WORLD + n);
                      const cleared = ids.filter((id) => progress.cleared[id - 1]).length;
                      const stars = ids.reduce((sum, id) => sum + (progress.stars[id - 1] ?? 0), 0);
                      return (
                        <div key={w.name} className="rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200">
                          <p className="text-[9px] font-semibold tracking-wider text-slate-500 uppercase">World {index + 1}</p>
                          <p className="font-semibold text-slate-900">{w.name}</p>
                          <p className="text-[10px] text-slate-500">
                            {cleared}/{LEVELS_PER_WORLD} cleared · {stars}/{LEVELS_PER_WORLD * 3} stars
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Achievements · {progress.achievements.length}/{achievementList(progress).length}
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

            {panelTab === "guide" && (
              <div className="max-h-96 overflow-y-auto rounded-xl bg-slate-950 p-3 text-[11.5px] leading-5 text-white/80 ring-1 ring-slate-900/10 sm:p-4">
                <GuideContent />
              </div>
            )}
          </div>
        )}

        <p className="mt-3 text-center text-[11px] text-slate-500">
          Desktop: A/D or arrows move, Space/W/Up jump (hold for height), Down/S enters a warp pipe, P or Esc pause. Gamepad: stick or D-pad moves, A or B jumps, Down enters a warp pipe, Start pauses, and A starts or continues. Phone: use Left, Down, Jump and Right below the game. Progress, stars and skins save in this browser.{" "}
          <span className="inline-flex items-center gap-1">
            <Lock className="h-3 w-3" aria-hidden="true" /> No account needed.
          </span>
        </p>
      </div>
    </div>
  );
}
