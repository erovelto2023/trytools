"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Pause,
  Play,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import {
  CAMPAIGN_LEVELS,
  ENEMY_INFO,
  MODE_INFO,
  PATTERN_INFO,
  POWER_INFO,
  SKINS,
  UPGRADE_LIST,
  VIEW_H,
  VIEW_W,
  WORLDS,
  activateAbility,
  beginRun,
  boardLink,
  createRun,
  defaultProgress,
  formatTime,
  hasProgress,
  interact,
  nextLevel,
  parseSavedRun,
  parseSharedLink,
  pauseRun,
  queueDir,
  restoreRun,
  resumeRun,
  sanitizeProgress,
  saveRun,
  shareResultText,
  skinById,
  snapshotHud,
  triggerDash,
  updateRun,
  upgradeCost,
  worldForLevel,
  type CustomBoard,
  type Dir,
  type HudState,
  type Mode,
  type PowerId,
  type Progress,
  type RunState,
  type SavedRun,
  type UpgradeId,
} from "@/lib/neonshift/engine";
import { utcDayKey } from "@/lib/daily-date";
import { markDailyResult } from "@/lib/daily-status";
import ResetCountdown from "@/components/daily/ResetCountdown";
import { ensureAudio, playSfx, resetMusic, tickMusic } from "./neonshift/audio";
import { RENDER_SCALE, drawGame, type StaticCache, type TouchView } from "./neonshift/render";
import { useGamepad } from "@/lib/use-gamepad";

const PROGRESS_KEY = "tt-neon-shift-progress-v1";
const SAVE_KEY = "tt-neon-shift-save-v1";
const SOUND_KEY = "tt-neon-shift-sound-v1";
const MOTION_KEY = "tt-neon-shift-motion-v1";
const BG_KEY = "tt-neon-shift-bg-v1";

async function readBackgroundFile(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("load failed"));
      image.src = url;
    });
    const maxW = 1400;
    const maxH = 1050;
    const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const MODE_ORDER: Mode[] = ["classic", "endless", "daily", "time"];

type SavedPreview = {
  mode: Mode;
  level: number;
  score: number;
  shields: number;
  worldName: string;
};

type TouchTrack = {
  pointerId: number;
  baseX: number;
  baseY: number;
  view: { x: number; y: number; dx: number; dy: number };
};

function previewOf(saved: SavedRun): SavedPreview {
  return {
    mode: saved.mode,
    level: saved.level,
    score: saved.score,
    shields: saved.shields,
    worldName: WORLDS[worldForLevel(saved.level)].name,
  };
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* Fall through to the textarea copy below. */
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

function dirFromDelta(dx: number, dy: number): Dir | null {
  if (Math.hypot(dx, dy) < 10) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? "right" : "left";
  return dy >= 0 ? "down" : "up";
}

function GuideContent() {
  return (
    <div className="space-y-2.5 text-left">
      <div>
        <p className="font-semibold text-white">Controls</p>
        <p>Move: arrow keys, WASD, finger drag or swipe on the maze.</p>
        <p>Use held power-up: Space or the Ability button.</p>
        <p>Dash: Shift or the Dash button. Open a cache: E or the Cache button.</p>
        <p>Pause or resume: P or Esc. A new sector starts when every shard is gone.</p>
        <p>Gamepad: D-pad or left stick moves, A or X uses the held power-up, Y dashes, B opens a cache, Start pauses. A starts and confirms menus.</p>
      </div>
      <div>
        <p className="font-semibold text-white">Goal</p>
        <p>Collect every glowing energy shard to open extraction.</p>
        <p>Grab data cores for credits. Reach the E terminal for a free power-up.</p>
        <p>Fruit appears during the sector. Grab it before it fades for bonus points.</p>
        <p>On boss sectors, collect three red disruption cores to break the Overlord&apos;s shield.</p>
        <p>Lose a shield when an enemy touches you. Combo resets when you are hit.</p>
      </div>
      <div>
        <p className="font-semibold text-white">Enemies</p>
        {(Object.keys(ENEMY_INFO) as (keyof typeof ENEMY_INFO)[]).map((kind) => (
          <p key={kind}>
            <span className="font-medium text-white/90">{ENEMY_INFO[kind].name}:</span> {ENEMY_INFO[kind].desc}
          </p>
        ))}
      </div>
      <div>
        <p className="font-semibold text-white">Items and power-ups</p>
        <p>Power pellet: turn enemies blue for 7 seconds, then touch them for points.</p>
        <p>Data core: 100 points and banked credits. Artifact: 500 points and a shield.</p>
        <p>Fruit: cherry 100, strawberry 300, orange 500, apple 700, melon 1000, grape 1500.</p>
        <p>One power-up fits in the slot. Collect another and the old one becomes 100 points.</p>
        {(Object.keys(POWER_INFO) as PowerId[]).map((id) => (
          <p key={id}>
            <span className="font-medium text-white/90">{POWER_INFO[id].name}:</span> {POWER_INFO[id].desc}
          </p>
        ))}
      </div>
      <div>
        <p className="font-semibold text-white">Modes</p>
        {MODE_ORDER.map((mode) => (
          <p key={mode}>
            <span className="font-medium text-white/90">{MODE_INFO[mode].name}:</span> {MODE_INFO[mode].desc}
          </p>
        ))}
      </div>
      <div>
        <p className="font-semibold text-white">Maze layouts</p>
        {(Object.keys(PATTERN_INFO) as (keyof typeof PATTERN_INFO)[]).map((pattern) => (
          <p key={pattern}>
            <span className="font-medium text-white/90">{PATTERN_INFO[pattern].name}:</span> {PATTERN_INFO[pattern].desc}
          </p>
        ))}
      </div>
      <div>
        <p className="font-semibold text-white">Worlds</p>
        {WORLDS.map((world) => (
          <p key={world.name}>
            <span className="font-medium text-white/90">{world.name}:</span> {world.rule}
          </p>
        ))}
      </div>
    </div>
  );
}

function RunSummary({ ui }: { ui: HudState }) {
  const rows = [
    { label: "Shards", value: String(ui.stats.shards) },
    { label: "Fruit", value: String(ui.stats.fruits) },
    { label: "Data cores", value: String(ui.stats.dataCores) },
    { label: "Stuns", value: String(ui.stats.enemiesStunned) },
    { label: "Best combo", value: `x${ui.maxMultiplier.toFixed(1)}` },
    { label: "Time", value: formatTime(ui.elapsed) },
  ];
  return (
    <div className="mt-2 grid grid-cols-3 gap-1.5 text-center sm:mt-3 sm:grid-cols-6">
      {rows.map((row) => (
        <div key={row.label} className="rounded-lg bg-white/5 px-1.5 py-1 ring-1 ring-white/10 sm:px-2 sm:py-1.5">
          <p className="text-[9px] font-semibold tracking-wider text-white/70 uppercase">{row.label}</p>
          <p className="text-[12px] font-semibold text-white">{row.value}</p>
        </div>
      ))}
    </div>
  );
}

export default function NeonShift() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<RunState | null>(null);
  const touchRef = useRef<TouchTrack | null>(null);
  const staticRef = useRef<StaticCache>({ key: "", layer: null });

  const [ui, setUi] = useState<HudState | null>(null);
  const [progress, setProgress] = useState<Progress>(() => defaultProgress());
  const progressRef = useRef<Progress>(progress);
  const [savedPreview, setSavedPreview] = useState<SavedPreview | null>(null);
  const savedRef = useRef<SavedRun | null>(null);
  const sharedRef = useRef(false);
  const clearedSaveRef = useRef<RunState | null>(null);
  const bankedRewardRef = useRef<unknown>(null);

  const [soundOn, setSoundOn] = useState(true);
  const soundRef = useRef(true);
  const [reduceMotion, setReduceMotion] = useState(false);
  const motionRef = useRef(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [copied, setCopied] = useState("");
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [boards, setBoards] = useState<CustomBoard[]>([]);
  const [adminBg, setAdminBg] = useState("");
  const [bgSetting, setBgSetting] = useState("");
  const [bgNotice, setBgNotice] = useState("");
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const bgKeyRef = useRef("");
  const bgFileRef = useRef<HTMLInputElement | null>(null);

  const primaryRef = useRef<() => void>(() => {});
  const pauseRef = useRef<() => void>(() => {});
  const abilityRef = useRef<() => void>(() => {});
  const dashRef = useRef<() => void>(() => {});
  const interactRef = useRef<() => void>(() => {});

  // Controller: D-pad or left stick moves, A or X uses the held power-up (or
  // confirms menus), Y dashes, B opens a cache, Start pauses.
  useGamepad((action) => {
    const g = gameRef.current;
    if (!g) return;
    if (action === "left" || action === "right" || action === "up" || action === "down") {
      if (g.status === "playing") {
        ensureAudio();
        queueDir(g, action);
      }
      return;
    }
    if (action === "confirm" || action === "fire") {
      ensureAudio();
      if (g.status === "playing") abilityRef.current();
      else primaryRef.current();
      return;
    }
    if (action === "aux") {
      if (g.status === "playing") dashRef.current();
      return;
    }
    if (action === "back") {
      if (g.status === "playing") interactRef.current();
      else pauseRef.current();
      return;
    }
    if (action === "start") pauseRef.current();
  });

  /* ----------------------------- storage ----------------------------- */

  function saveProgress(next: Progress): void {
    progressRef.current = next;
    setProgress(next);
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
    } catch {
      /* Storage may be full or blocked. The game still runs. */
    }
  }

  function clearSaved(): void {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      /* ignore */
    }
    if (savedPreview) setSavedPreview(null);
  }

  function writeSaveNow(g: RunState): void {
    if (!hasProgress(g)) return;
    try {
      const saved = saveRun(g);
      localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
      savedRef.current = saved;
    } catch {
      /* ignore */
    }
  }

  function syncRecords(g: RunState): void {
    if (g.status === "ready" || g.board) return;
    const p = progressRef.current;
    const next = { ...p };
    let changed = false;
    const today = utcDayKey();
    if (g.mode === "daily" && next.dailyDate !== today) {
      next.dailyDate = today;
      next.dailyBest = 0;
      changed = true;
    }
    if (g.mode === "classic" && g.score > next.bestClassic) {
      next.bestClassic = g.score;
      changed = true;
    }
    if (g.mode === "endless" && g.score > next.bestInfinite) {
      next.bestInfinite = g.score;
      changed = true;
    }
    if (g.mode === "time" && g.score > next.bestTime) {
      next.bestTime = g.score;
      changed = true;
    }
    if (g.mode === "daily" && g.dailyDate === today && g.score > next.dailyBest) {
      next.dailyBest = g.score;
      changed = true;
    }
    if (changed) saveProgress(next);
  }

  function bankRewards(g: RunState): void {
    if (!g.lastReward || bankedRewardRef.current === g.lastReward) return;
    bankedRewardRef.current = g.lastReward;
    const p = progressRef.current;
    const next: Progress = {
      ...p,
      credits: p.credits + g.lastReward.credits,
      upgradePoints: p.upgradePoints + g.lastReward.points,
    };
    if (g.mode === "classic" && (g.status === "level-clear" || g.status === "victory")) {
      if (g.level >= CAMPAIGN_LEVELS) {
        next.campaignCleared = true;
        next.maxLevel = CAMPAIGN_LEVELS;
      } else {
        next.maxLevel = Math.max(p.maxLevel, g.level + 1);
      }
    }
    saveProgress(next);
  }

  function refreshUi(): void {
    const g = gameRef.current;
    if (g) setUi(snapshotHud(g));
  }

  function focusCanvas(): void {
    canvasRef.current?.focus({ preventScroll: true });
  }

  /* --------------------------- run switching -------------------------- */

  function freshRun(mode: Mode, level?: number): RunState {
    const p = progressRef.current;
    const seed = mode === "daily" ? undefined : (Math.floor(Math.random() * 0xffffffff) || 1);
    const startLevel = level ?? (mode === "classic" ? p.maxLevel : 1);
    return createRun({
      mode,
      seed,
      level: startLevel,
      dailyDate: mode === "daily" ? utcDayKey() : null,
      upgrades: p.upgrades,
      skin: p.skin,
    });
  }

  function newRun(mode: Mode): void {
    ensureAudio();
    const g = freshRun(mode);
    gameRef.current = g;
    sharedRef.current = false;
    bankedRewardRef.current = null;
    clearedSaveRef.current = null;
    savedRef.current = null;
    clearSaved();
    setSavedPreview(null);
    setCopied("");
    refreshUi();
    playSfx("start");
  }

  function selectMode(mode: Mode): void {
    const cur = gameRef.current;
    if (cur && (cur.status === "playing" || cur.status === "paused")) return;
    if (cur && cur.mode === mode && cur.status === "ready") return;
    ensureAudio();
    const g = freshRun(mode);
    gameRef.current = g;
    sharedRef.current = false;
    bankedRewardRef.current = null;
    clearedSaveRef.current = null;
    const saved = savedRef.current;
    setSavedPreview(saved && saved.mode === mode ? previewOf(saved) : null);
    setCopied("");
    refreshUi();
    playSfx("select");
  }

  function startBoardRun(board: CustomBoard, mode: Mode = "classic"): void {
    ensureAudio();
    const p = progressRef.current;
    const g = createRun({
      mode,
      seed: Math.floor(Math.random() * 0xffffffff) || 1,
      level: 1,
      upgrades: p.upgrades,
      skin: p.skin,
      board,
    });
    gameRef.current = g;
    sharedRef.current = false;
    bankedRewardRef.current = null;
    clearedSaveRef.current = null;
    setSavedPreview(null);
    setPanelOpen(false);
    setCopied("");
    refreshUi();
    playSfx("select");
    focusCanvas();
  }

  function selectBoard(board: CustomBoard): void {
    const cur = gameRef.current;
    if (cur && (cur.status === "playing" || cur.status === "paused")) return;
    startBoardRun(board, "classic");
  }

  function selectWorld(index: number): void {
    const p = progressRef.current;
    const unlocked = p.campaignCleared || index * 10 + 1 <= p.maxLevel;
    if (!unlocked) return;
    ensureAudio();
    const g = createRun({
      mode: "classic",
      seed: Math.floor(Math.random() * 0xffffffff) || 1,
      level: index * 10 + 1,
      upgrades: p.upgrades,
      skin: p.skin,
    });
    gameRef.current = g;
    sharedRef.current = false;
    bankedRewardRef.current = null;
    clearedSaveRef.current = null;
    const saved = savedRef.current;
    setSavedPreview(saved && saved.mode === "classic" ? previewOf(saved) : null);
    setPanelOpen(false);
    refreshUi();
    playSfx("select");
    focusCanvas();
  }

  function handlePrimary(): void {
    const g = gameRef.current;
    if (!g) return;
    ensureAudio();
    if (g.status === "ready") {
      savedRef.current = null;
      clearSaved();
      setSavedPreview(null);
      bankedRewardRef.current = null;
      sharedRef.current = false;
      beginRun(g);
      refreshUi();
      focusCanvas();
    } else if (g.status === "paused") {
      resumeRun(g);
      refreshUi();
      focusCanvas();
    } else if (g.status === "level-clear") {
      nextLevel(g);
      refreshUi();
      writeSaveNow(g);
      focusCanvas();
    } else if (g.status === "victory" && g.mode === "classic" && g.level >= CAMPAIGN_LEVELS) {
      newRun("endless");
      focusCanvas();
    } else if (g.status === "game-over" || g.status === "victory") {
      if (g.board) startBoardRun(g.board, g.mode);
      else newRun(g.mode);
      focusCanvas();
    }
  }

  function handleContinue(): void {
    const saved = savedRef.current;
    if (!saved) return;
    const restored = restoreRun(saved);
    if (!restored) {
      savedRef.current = null;
      clearSaved();
      setSavedPreview(null);
      return;
    }
    ensureAudio();
    gameRef.current = restored;
    bankedRewardRef.current = null;
    clearedSaveRef.current = null;
    savedRef.current = null;
    clearSaved();
    setSavedPreview(null);
    resumeRun(restored);
    restored.invuln = Math.max(restored.invuln, 1.8);
    restored.message = "Run restored.";
    restored.messageUntil = restored.elapsed + 3;
    refreshUi();
    focusCanvas();
    playSfx("start");
  }

  function handlePauseToggle(): void {
    const g = gameRef.current;
    if (!g) return;
    ensureAudio();
    if (g.status === "playing") {
      pauseRun(g);
      writeSaveNow(g);
      syncRecords(g);
      refreshUi();
    } else if (g.status === "paused") {
      resumeRun(g);
      refreshUi();
      focusCanvas();
    }
  }

  function handleAbility(): void {
    const g = gameRef.current;
    if (!g) return;
    ensureAudio();
    if (activateAbility(g)) refreshUi();
  }

  function handleDash(): void {
    const g = gameRef.current;
    if (!g) return;
    ensureAudio();
    if (triggerDash(g)) refreshUi();
  }

  function handleInteract(): void {
    const g = gameRef.current;
    if (!g) return;
    ensureAudio();
    if (interact(g)) refreshUi();
  }

  function handleUpgrade(id: UpgradeId): void {
    ensureAudio();
    const p = progressRef.current;
    const current = p.upgrades[id];
    const cost = upgradeCost(id, current);
    if (cost === null || p.upgradePoints < cost) return;
    const next: Progress = {
      ...p,
      upgradePoints: p.upgradePoints - cost,
      upgrades: { ...p.upgrades, [id]: current + 1 },
    };
    saveProgress(next);
    const g = gameRef.current;
    if (g && g.status === "ready") {
      g.upgrades = { ...next.upgrades };
      g.maxShields = 3 + g.upgrades.shield;
      g.shields = g.maxShields;
      refreshUi();
    }
    playSfx("select");
  }

  function handleSkin(id: string): void {
    ensureAudio();
    const p = progressRef.current;
    const skin = SKINS.find((item) => item.id === id);
    if (!skin) return;
    const owned = p.ownedSkins.includes(id);
    if (!owned && p.credits < skin.cost) return;
    const next: Progress = { ...p, skin: id };
    if (!owned) {
      next.credits = p.credits - skin.cost;
      next.ownedSkins = [...p.ownedSkins, id];
    }
    saveProgress(next);
    const g = gameRef.current;
    if (g) g.skin = id;
    refreshUi();
    playSfx("select");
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
    if (next) {
      ensureAudio();
      playSfx("select");
    } else {
      resetMusic();
    }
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

  function applyBgSetting(value: string): void {
    setBgSetting(value);
    setBgNotice("");
    try {
      if (!value) localStorage.removeItem(BG_KEY);
      else localStorage.setItem(BG_KEY, value);
    } catch {
      setBgNotice("This browser could not store the picture. It stays on while the page is open.");
    }
  }

  async function onBgFile(file: File | null | undefined): Promise<void> {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setBgNotice("Choose a PNG, JPG, WebP or GIF image.");
      return;
    }
    setBgNotice("");
    try {
      const url = await readBackgroundFile(file);
      applyBgSetting(url);
    } catch {
      setBgNotice("That image could not be read. Try a different file.");
    }
    if (bgFileRef.current) bgFileRef.current.value = "";
  }

  async function copy(label: string, text: string): Promise<void> {
    const ok = await copyText(text);
    if (!ok) return;
    setCopied(label);
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(""), 1800);
  }

  function handleCopyLink(): void {
    const g = gameRef.current;
    if (!g) return;
    void copy(
      "Link copied",
      boardLink(window.location.href, g.seed, g.level, g.mode, g.dailyDate, g.board?.slug ?? null)
    );
  }

  function handleCopyResult(): void {
    const g = gameRef.current;
    if (!g) return;
    const url = boardLink(window.location.href, g.seed, g.level, g.mode, g.dailyDate, g.board?.slug ?? null);
    void copy(
      "Result copied",
      shareResultText({
        mode: g.mode,
        dailyDate: g.dailyDate,
        score: g.score,
        level: g.level,
        maxMultiplier: g.maxMultiplier,
        dataCores: g.stats.dataCores,
        url,
      })
    );
  }

  /* -------------------------- pointer controls ------------------------ */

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
    if (event.pointerType !== "touch") return;
    const point = canvasPoint(event.clientX, event.clientY);
    if (!point) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    touchRef.current = {
      pointerId: event.pointerId,
      baseX: point.x,
      baseY: point.y,
      view: { x: point.x, y: point.y, dx: 0, dy: 0 },
    };
  }

  function onPointerMove(event: ReactPointerEvent<HTMLCanvasElement>): void {
    const track = touchRef.current;
    if (!track || track.pointerId !== event.pointerId) return;
    const point = canvasPoint(event.clientX, event.clientY);
    if (!point) return;
    const dx = point.x - track.baseX;
    const dy = point.y - track.baseY;
    track.view = { x: track.baseX, y: track.baseY, dx, dy };
    const game = gameRef.current;
    if (!game || game.status !== "playing") return;
    const dir = dirFromDelta(dx, dy);
    if (dir) queueDir(game, dir);
  }

  function onPointerEnd(event: ReactPointerEvent<HTMLCanvasElement>): void {
    if (touchRef.current && touchRef.current.pointerId === event.pointerId) {
      touchRef.current = null;
    }
  }

  /* ------------------------------ effects ----------------------------- */

  // Load saved settings, progress, admin boards and run once on the client.
  useEffect(() => {
    let cancelled = false;
    async function init() {
      let prog = defaultProgress();
      try {
        const raw = localStorage.getItem(PROGRESS_KEY);
        if (raw) prog = sanitizeProgress(JSON.parse(raw));
      } catch {
        prog = defaultProgress();
      }
      const today = utcDayKey();
      if (prog.dailyDate !== today) prog = { ...prog, dailyDate: today, dailyBest: 0 };

      let sound = true;
      let motion = false;
      let bg = "";
      try {
        const raw = localStorage.getItem(SOUND_KEY);
        if (raw === "0") sound = false;
        const rawMotion = localStorage.getItem(MOTION_KEY);
        if (rawMotion === "1") motion = true;
        else if (rawMotion === null && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) motion = true;
        const rawBg = localStorage.getItem(BG_KEY);
        if (rawBg) bg = rawBg;
      } catch {
        /* keep defaults */
      }

      let library: { background?: string; boards?: CustomBoard[] } = {};
      try {
        const response = await fetch("/api/neonshift");
        if (response.ok) library = (await response.json()) as { background?: string; boards?: CustomBoard[] };
      } catch {
        /* The game still runs when the library is offline. */
      }
      if (cancelled) return;
      const loadedBoards = Array.isArray(library.boards) ? library.boards : [];
      setBoards(loadedBoards);
      setAdminBg(typeof library.background === "string" ? library.background : "");
      setBgSetting(bg);

      progressRef.current = prog;
      setProgress(prog);
      soundRef.current = sound;
      setSoundOn(sound);
      motionRef.current = motion;
      setReduceMotion(motion);

      let saved: SavedRun | null = null;
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        saved = parseSavedRun(raw);
        if (raw && !saved) localStorage.removeItem(SAVE_KEY);
      } catch {
        saved = null;
      }
      savedRef.current = saved;

      const link = parseSharedLink(window.location.search);
      sharedRef.current = Boolean(link);
      let initial: RunState;
      if (link) {
        const linkedBoard = link.board ? loadedBoards.find((board) => board.slug === link.board) ?? null : null;
        initial = createRun({
          mode: link.mode,
          seed: link.seed,
          level: link.level,
          dailyDate: link.dailyDate,
          upgrades: prog.upgrades,
          skin: prog.skin,
          board: linkedBoard,
        });
      } else {
        const mode: Mode = saved?.mode ?? "classic";
        initial = createRun({
          mode,
          seed: mode === "daily" ? undefined : Math.floor(Math.random() * 0xffffffff) || 1,
          level: mode === "classic" ? prog.maxLevel : 1,
          dailyDate: mode === "daily" ? today : null,
          upgrades: prog.upgrades,
          skin: prog.skin,
        });
      }
      gameRef.current = initial;
      if (saved && (!link || link.mode === saved.mode)) setSavedPreview(previewOf(saved));
      setUi(snapshotHud(initial));
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep action refs fresh for the keyboard listener.
  useEffect(() => {
    primaryRef.current = handlePrimary;
    pauseRef.current = handlePauseToggle;
    abilityRef.current = handleAbility;
    dashRef.current = handleDash;
    interactRef.current = handleInteract;
  });

  // Keyboard controls. Attached once; actions are read from refs.
  useEffect(() => {
    const dirKeys: Record<string, Dir> = {
      ArrowUp: "up",
      ArrowDown: "down",
      ArrowLeft: "left",
      ArrowRight: "right",
      w: "up",
      a: "left",
      s: "down",
      d: "right",
      W: "up",
      A: "left",
      S: "down",
      D: "right",
    };
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const g = gameRef.current;
      if (!g) return;
      const dir = dirKeys[event.key];
      if (dir) {
        if (g.status === "playing") {
          event.preventDefault();
          ensureAudio();
          queueDir(g, dir);
        }
        return;
      }
      if (event.key === " " || event.key === "Spacebar") {
        if (tag === "BUTTON") return;
        event.preventDefault();
        ensureAudio();
        if (g.status === "playing") abilityRef.current();
        else primaryRef.current();
        return;
      }
      if (event.key === "Enter") {
        if (tag === "BUTTON") return;
        if (g.status !== "playing") {
          event.preventDefault();
          primaryRef.current();
        }
        return;
      }
      if (event.key === "Shift") {
        if (g.status === "playing") {
          event.preventDefault();
          dashRef.current();
        }
        return;
      }
      if (event.key === "e" || event.key === "E") {
        if (g.status === "playing") interactRef.current();
        return;
      }
      if (event.key === "Escape" || event.key === "p" || event.key === "P") {
        event.preventDefault();
        pauseRef.current();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Auto-pause on blur or hidden tab, and save on page hide.
  useEffect(() => {
    function autoPause() {
      const g = gameRef.current;
      if (!g || g.status !== "playing") return;
      pauseRun(g);
      writeSaveNow(g);
      setUi(snapshotHud(g));
    }
    function onVisibility() {
      if (document.hidden) autoPause();
    }
    function onPageHide() {
      const g = gameRef.current;
      if (g && (g.status === "playing" || g.status === "paused")) writeSaveNow(g);
    }
    window.addEventListener("blur", autoPause);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("blur", autoPause);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, []);

  // Main game loop and renderer.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let lastUiAt = 0;
    let lastSaveAt = 0;
    let lastRecordAt = 0;
    let lastStatus = "";

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const g = gameRef.current;
      if (g) {
        if (g.status === "playing" || g.status === "level-clear" || g.status === "game-over" || g.status === "victory") {
          updateRun(g, dt);
        }
        bankRewards(g);

        if (g.status === "level-clear" || g.status === "game-over" || g.status === "victory") {
          if (clearedSaveRef.current !== g) {
            clearedSaveRef.current = g;
            if (g.mode === "daily" && g.dailyDate) {
              markDailyResult("neon-shift", {
                ...(g.status === "victory" ? { won: true } : {}),
                score: g.score,
              });
            }
            savedRef.current = null;
            try {
              localStorage.removeItem(SAVE_KEY);
            } catch {
              /* ignore */
            }
          }
        } else {
          clearedSaveRef.current = null;
        }

        if (now - lastRecordAt > 800 || g.status !== "playing") {
          lastRecordAt = now;
          syncRecords(g);
        }

        if ((g.status === "playing" || g.status === "paused") && hasProgress(g)) {
          if (now - lastSaveAt > 700) {
            lastSaveAt = now;
            writeSaveNow(g);
          }
        }

        if (g.sfx.length > 0) {
          const list = g.sfx.splice(0);
          if (soundRef.current) for (const name of list) playSfx(name);
        }
        if (soundRef.current && g.status === "playing") {
          tickMusic(now / 1000, g.overcharge > 0 || (g.maze.boss && !g.bossDefeated));
        } else {
          resetMusic();
        }

        if (now - lastUiAt > 70 || g.status !== lastStatus) {
          lastUiAt = now;
          lastStatus = g.status;
          setUi(snapshotHud(g));
        }
        drawGame(
          canvasRef.current,
          g,
          now / 1000,
          motionRef.current,
          staticRef.current,
          touchRef.current?.view ?? null,
          bgImageRef.current,
          bgKeyRef.current
        );
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      resetMusic();
    };
  }, []);

  const activeBoard = boards.find((board) => board.slug === ui?.boardSlug) ?? null;
  const activeBoardBg = activeBoard?.background ?? "";
  const effectiveBg = bgSetting === "off" ? "" : bgSetting || activeBoardBg || adminBg;

  // Load the current background picture for the canvas layer.
  useEffect(() => {
    let cancelled = false;
    if (!effectiveBg) {
      bgImageRef.current = null;
      bgKeyRef.current = "";
      return;
    }
    const image = new Image();
    image.onload = () => {
      if (cancelled) return;
      bgImageRef.current = image;
      bgKeyRef.current = `${effectiveBg.length}:${effectiveBg.slice(0, 32)}:${effectiveBg.slice(-32)}`;
    };
    image.onerror = () => {
      if (cancelled) return;
      bgImageRef.current = null;
      bgKeyRef.current = "";
      setBgNotice("The background picture could not load.");
    };
    image.src = effectiveBg;
    return () => {
      cancelled = true;
    };
  }, [effectiveBg]);

  if (!ui) {
    return (
      <div className="card p-8 text-center">
        <p className="text-sm text-slate-500">Loading Neon Shift…</p>
      </div>
    );
  }

  const today = utcDayKey();
  const modeInfo = MODE_INFO[ui.mode];
  const best =
    ui.mode === "classic"
      ? Math.max(progress.bestClassic, ui.score)
      : ui.mode === "endless"
        ? Math.max(progress.bestInfinite, ui.score)
        : ui.mode === "time"
          ? Math.max(progress.bestTime, ui.score)
          : progress.dailyDate === today && ui.dailyDate === today
            ? Math.max(progress.dailyBest, ui.score)
            : ui.score;
  const abilityInfo = ui.ability ? POWER_INFO[ui.ability] : null;
  const sectorLabel = ui.mode === "endless" ? String(ui.level) : `${ui.worldLevel}/10`;
  const canPause = ui.status === "playing" || ui.status === "paused";
  const canSwitchMode = ui.status !== "playing" && ui.status !== "paused";
  const showSaved = Boolean(savedPreview && savedPreview.mode === ui.mode && !sharedRef.current);

  let action = "";
  if (ui.status === "ready") {
    action = sharedRef.current ? "Start shared board" : `Start ${modeInfo.short}`;
  } else if (ui.status === "paused") action = "Resume";
  else if (ui.status === "level-clear") action = "Next sector";
  else if (ui.status === "game-over") action = "Try again";
  else if (ui.status === "victory") {
    action = ui.mode === "classic" && ui.level >= CAMPAIGN_LEVELS ? "Continue Infinite Shift" : "Play again";
  }

  const isTimeUp = ui.status === "game-over" && ui.mode === "time" && ui.timeLeft <= 0;

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
        <button type="button" onClick={() => newRun(ui.mode)} className="btn-primary">
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> New run
        </button>
        <button
          type="button"
          onClick={handlePauseToggle}
          className="btn-secondary"
          disabled={!canPause}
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
            { label: "Mode", value: modeInfo.short },
            { label: "Score", value: String(ui.score) },
            { label: "Best", value: String(best) },
            { label: "Sector", value: sectorLabel },
            { label: "Shields", value: `${ui.shields}/${ui.maxShields}` },
            { label: "Combo", value: `x${ui.multiplier.toFixed(1)}` },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-center">
              <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">{stat.label}</p>
              <p className="text-sm font-semibold text-slate-900">{stat.value}</p>
            </div>
          ))}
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
                      ? "border-indigo-500 bg-indigo-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                  }`}
                >
                  {MODE_INFO[mode].short}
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
              onClick={() => setPanelOpen((value) => !value)}
              aria-expanded={panelOpen}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                panelOpen
                  ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Hangar · boards &amp; skins
              {progress.upgradePoints > 0 && (
                <span className="rounded-full bg-indigo-600 px-1.5 text-[10px] font-bold text-white">
                  {progress.upgradePoints}
                </span>
              )}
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
                  ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              {reduceMotion ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
              Reduce motion: {reduceMotion ? "On" : "Off"}
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              {copied === "Link copied" ? "Link copied!" : "Copy board link"}
            </button>
          </div>
        </div>

        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="rounded-full bg-slate-900 px-2.5 py-1 font-semibold text-cyan-300">
            {ui.worldName} · sector {ui.worldLevel}/10
          </span>
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-500">
            {ui.worldRule}
          </span>
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-500" title={ui.patternDesc}>
            Layout: {ui.patternName}
          </span>
          {ui.boardName && (
            <span className="rounded-full border border-violet-300 bg-violet-50 px-2.5 py-1 font-semibold text-violet-700">
              Custom board: {ui.boardName}
            </span>
          )}
          {ui.mode === "time" && (
            <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 font-semibold text-amber-700">
              Time {formatTime(ui.timeLeft)}
            </span>
          )}
          {ui.boss && !ui.bossDefeated && (
            <span className="rounded-full border border-rose-300 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">
              Overlord shield {ui.bossShield}/3 · cores left {ui.bossCoresLeft}
            </span>
          )}
          {ui.boss && ui.bossDefeated && (
            <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
              Overlord broken
            </span>
          )}
          {ui.event && (
            <span className="rounded-full border border-fuchsia-300 bg-fuchsia-50 px-2.5 py-1 font-semibold text-fuchsia-700" title={ui.event.desc}>
              Event: {ui.event.name}
            </span>
          )}
          {ui.artifact === "active" && (
            <span className="rounded-full border border-yellow-300 bg-yellow-50 px-2.5 py-1 font-semibold text-yellow-700">
              Artifact on map
            </span>
          )}
          {ui.fruit && (
            <span className="rounded-full border border-orange-300 bg-orange-50 px-2.5 py-1 font-semibold text-orange-700">
              Fruit: {ui.fruit.name} +{ui.fruit.points} · {ui.fruit.remaining.toFixed(1)}s
            </span>
          )}
          {ui.effects.map((effect) => (
            <span
              key={effect.id}
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold"
              style={{ borderColor: effect.color, color: effect.color, backgroundColor: `${effect.color}14` }}
            >
              {effect.label} {effect.remaining.toFixed(1)}s
              <span className="h-1 w-8 overflow-hidden rounded-full bg-white/40">
                <span
                  className="block h-full rounded-full"
                  style={{ width: `${Math.max(0, Math.min(100, (effect.remaining / effect.max) * 100))}%`, backgroundColor: effect.color }}
                />
              </span>
            </span>
          ))}
        </div>

        <div className="relative mx-auto max-w-[760px] overflow-hidden rounded-2xl bg-slate-950 ring-1 ring-slate-900/10">
          <canvas
            ref={canvasRef}
            width={VIEW_W * RENDER_SCALE}
            height={VIEW_H * RENDER_SCALE}
            tabIndex={-1}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            onLostPointerCapture={onPointerEnd}
            aria-label="Neon Shift maze game. Move VEX with the arrow keys, WASD, or a finger drag. Press Space to use the held power-up, Shift to dash, E to open a cache, and P to pause."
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
                    <p className="text-[10px] font-bold tracking-[0.35em] text-cyan-300">NEON SHIFT</p>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">THE MAZE PROTOCOL</p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:mt-1.5 sm:text-[13px] sm:leading-6">
                      {ui.boardName
                        ? activeBoard?.note || "A custom board. Clear every shard to finish it."
                        : sharedRef.current
                          ? "A shared seeded board. Start it to chase your own score."
                          : modeInfo.desc}
                    </p>
                    <p className="mt-1.5 rounded-xl bg-white/5 px-2.5 py-1.5 text-[10.5px] leading-4 text-white/75 ring-1 ring-white/10 sm:mt-2 sm:px-3 sm:py-2 sm:text-[11.5px] sm:leading-5">
                      <span className="font-semibold text-white">{ui.worldName}.</span> {ui.worldRule}
                    </p>
                    {ui.event && (
                      <p className="mt-1.5 text-[10.5px] font-semibold text-fuchsia-300 sm:mt-2 sm:text-[11.5px]">
                        Event: {ui.event.name} — {ui.event.desc}
                      </p>
                    )}
                  </>
                )}

                {ui.status === "paused" && (
                  <>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">Paused</p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:mt-1.5 sm:text-[13px] sm:leading-6">
                      The maze waits for you. Controls, enemies and power-ups are below.
                    </p>
                    <div className="mt-2 max-h-56 overflow-y-auto rounded-xl bg-white/5 p-2.5 text-[11px] leading-5 text-white/80 ring-1 ring-white/10 sm:mt-3 sm:p-3 sm:text-[11.5px]">
                      <GuideContent />
                    </div>
                  </>
                )}

                {ui.status === "level-clear" && ui.lastClear && (
                  <>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">
                      {ui.worldName} sector {ui.worldLevel} cleared!
                    </p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:mt-1.5 sm:text-[13px] sm:leading-6">
                      {ui.score} points. Base +{ui.lastClear.base}
                      {ui.lastClear.perfect ? ` · Perfect sweep +${ui.lastClear.perfectBonus}` : ""}
                      {ui.lastClear.timeBonus ? ` · Time +${ui.lastClear.timeBonus}s` : ""}.
                    </p>
                    {ui.lastReward && (
                      <p className="mt-1 text-[12px] text-cyan-300">
                        Banked {ui.lastReward.credits} data core{ui.lastReward.credits === 1 ? "" : "s"} and{" "}
                        {ui.lastReward.points} upgrade point{ui.lastReward.points === 1 ? "" : "s"}.
                      </p>
                    )}
                    <RunSummary ui={ui} />
                  </>
                )}

                {ui.status === "game-over" && (
                  <>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">{isTimeUp ? "Time is up!" : "Game over"}</p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:mt-1.5 sm:text-[13px] sm:leading-6">
                      {modeInfo.name} · Score {ui.score} · Best {best} · Sector {ui.level}
                    </p>
                    <RunSummary ui={ui} />
                  </>
                )}

                {ui.status === "victory" && (
                  <>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">
                      {ui.mode === "daily"
                        ? "Daily Protocol complete!"
                        : ui.mode === "classic" && ui.level >= CAMPAIGN_LEVELS
                          ? "Campaign cleared!"
                          : "Victory"}
                    </p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:mt-1.5 sm:text-[13px] sm:leading-6">
                      {ui.mode === "daily"
                        ? `${ui.dailyDate} · Score ${ui.score} · Best ${best}`
                        : `All ${CAMPAIGN_LEVELS} sectors cleared! Score ${ui.score} · Best ${best}`}
                    </p>
                    {ui.lastReward && (
                      <p className="mt-1 text-[12px] text-cyan-300">
                        Banked {ui.lastReward.credits} data core{ui.lastReward.credits === 1 ? "" : "s"} and{" "}
                        {ui.lastReward.points} upgrade point{ui.lastReward.points === 1 ? "" : "s"}.
                      </p>
                    )}
                    <RunSummary ui={ui} />
                  </>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:mt-4">
                  <button type="button" onClick={handlePrimary} className="btn-primary">
                    {action}
                  </button>
                  {ui.status === "ready" && showSaved && savedPreview && (
                    <button type="button" onClick={handleContinue} className="btn-secondary">
                      Continue · Level {savedPreview.level} · {savedPreview.score} pts
                    </button>
                  )}
                  {ui.status === "paused" && (
                    <button type="button" onClick={() => newRun(ui.mode)} className="btn-secondary">
                      New run
                    </button>
                  )}
                  {ui.status === "victory" && ui.mode === "classic" && ui.level >= CAMPAIGN_LEVELS && (
                    <button type="button" onClick={() => newRun("classic")} className="btn-secondary">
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

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAbility}
            disabled={!abilityInfo || ui.status !== "playing"}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border-2 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:border-slate-300 disabled:cursor-not-allowed disabled:opacity-55"
            style={abilityInfo ? { borderColor: abilityInfo.color } : undefined}
          >
            <Zap className="h-4 w-4 shrink-0" aria-hidden="true" style={abilityInfo ? { color: abilityInfo.color } : undefined} />
            <span>
              <span className="block text-[10px] font-semibold tracking-wider text-slate-500 uppercase">Ability · Space</span>
              <span className="block" style={abilityInfo ? { color: abilityInfo.color } : undefined}>
                {abilityInfo ? abilityInfo.name : "Empty slot"}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={handleDash}
            disabled={!ui.dashReady || ui.status !== "playing"}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:border-slate-300 disabled:cursor-not-allowed disabled:opacity-55"
          >
            <span>
              <span className="block text-[10px] font-semibold tracking-wider text-slate-500 uppercase">Dash · Shift</span>
              <span className="block">{ui.dashCooldown > 0 ? `${ui.dashCooldown.toFixed(1)}s` : "Ready"}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={handleInteract}
            disabled={!ui.onTerminal || ui.status !== "playing"}
            className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-55 ${
              ui.onTerminal
                ? "border-amber-400 bg-amber-50 text-amber-800"
                : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
            }`}
          >
            <span>
              <span className="block text-[10px] font-semibold tracking-wider text-slate-500 uppercase">Cache · E</span>
              <span className="block">{ui.terminalUsed ? "Opened" : ui.onTerminal ? "Open cache" : "Find terminal"}</span>
            </span>
          </button>
          <span className="ml-auto text-[11px] text-slate-500">
            On a phone: drag on the maze to steer. Use the buttons below for powers.
          </span>
        </div>

        {panelOpen && (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Hangar</h3>
                <p className="text-[11.5px] text-slate-500">
                  Data cores: <span className="font-semibold text-fuchsia-600">{progress.credits}</span> · Upgrade points:{" "}
                  <span className="font-semibold text-indigo-600">{progress.upgradePoints}</span>
                </p>
              </div>
              <button type="button" onClick={() => setPanelOpen(false)} className="btn-secondary">
                Close
              </button>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Upgrades apply from your next run. Skins change VEX right away. Earn upgrade points and data cores by clearing sectors.
            </p>

            <h4 className="mt-4 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Background picture</h4>
            <div className="mt-2 rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[11.5px] text-slate-600">
                Showing:{" "}
                <span className="font-semibold text-slate-800">
                  {bgSetting === "off"
                    ? "Off"
                    : bgSetting
                      ? "Your picture"
                      : activeBoardBg
                        ? "This board's picture"
                        : adminBg
                          ? "Site picture"
                          : "No picture"}
                </span>
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  ref={bgFileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(event) => void onBgFile(event.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => bgFileRef.current?.click()}
                  className="btn-secondary !py-1.5 !text-[12px]"
                >
                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" /> Choose picture
                </button>
                {bgSetting && bgSetting !== "off" && (
                  <button type="button" onClick={() => applyBgSetting("off")} className="btn-secondary !py-1.5 !text-[12px]">
                    <X className="h-3.5 w-3.5" aria-hidden="true" /> Turn off
                  </button>
                )}
                {bgSetting !== "" && (
                  <button type="button" onClick={() => applyBgSetting("")} className="btn-secondary !py-1.5 !text-[12px]">
                    Use default
                  </button>
                )}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">
                Pick any picture from your device. It stays in this browser and the maze stays on top.
              </p>
              {bgNotice && <p className="mt-1.5 text-[11px] font-medium text-amber-600">{bgNotice}</p>}
            </div>

            <h4 className="mt-4 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Custom boards</h4>
            {boards.length === 0 ? (
              <p className="mt-2 text-[11.5px] text-slate-500">
                No custom boards yet. An admin can draw mazes in Admin → Neon Shift.
              </p>
            ) : (
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {boards.map((board) => {
                  const active = ui.boardSlug === board.slug;
                  return (
                    <button
                      key={board.slug}
                      type="button"
                      onClick={() => selectBoard(board)}
                      disabled={!canSwitchMode}
                      className={`rounded-xl border px-3 py-2 text-left text-xs transition disabled:cursor-not-allowed disabled:opacity-55 ${
                        active
                          ? "border-violet-400 bg-violet-50"
                          : "border-slate-200 bg-white hover:border-violet-300 hover:bg-violet-50/40"
                      }`}
                    >
                      <span className="block font-semibold text-slate-900">
                        {board.name}
                        {board.boss ? " · Boss" : ""}
                      </span>
                      <span className="block text-[10.5px] text-slate-500">{board.note || "Custom maze"}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <h4 className="mt-4 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Permanent upgrades</h4>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {UPGRADE_LIST.map((def) => {
                const level = progress.upgrades[def.id];
                const cost = upgradeCost(def.id, level);
                const maxed = cost === null;
                const canBuy = !maxed && progress.upgradePoints >= cost;
                return (
                  <div key={def.id} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-900">{def.name}</p>
                      <p className="mt-0.5 text-[11px] leading-4 text-slate-500">{def.desc}</p>
                      <div className="mt-1.5 flex gap-1" aria-label={`${level} of ${def.max} levels`}>
                        {Array.from({ length: def.max }, (_, index) => (
                          <span
                            key={index}
                            className={`h-1.5 w-5 rounded-full ${index < level ? "bg-indigo-500" : "bg-slate-200"}`}
                          />
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUpgrade(def.id)}
                      disabled={!canBuy}
                      className="shrink-0 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {maxed ? "Maxed" : `Buy · ${cost} pt`}
                    </button>
                  </div>
                );
              })}
            </div>

            <h4 className="mt-4 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Skins</h4>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {SKINS.map((skin) => {
                const owned = progress.ownedSkins.includes(skin.id);
                const equipped = progress.skin === skin.id;
                const canBuy = owned || progress.credits >= skin.cost;
                return (
                  <div key={skin.id} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
                    <span
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[13px] font-bold text-slate-900 shadow-inner"
                      style={{ background: skin.body, boxShadow: `0 0 16px ${skin.glow}88` }}
                      aria-hidden="true"
                    >
                      V
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-900">{skin.name}</p>
                      <p className="mt-0.5 text-[11px] leading-4 text-slate-500">{skin.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSkin(skin.id)}
                      disabled={!canBuy || equipped}
                      className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      {equipped ? "Equipped" : owned ? "Equip" : `Unlock · ${skin.cost} cores`}
                    </button>
                  </div>
                );
              })}
            </div>

            <h4 className="mt-4 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">World select · Classic</h4>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {WORLDS.map((world) => {
                const unlocked = progress.campaignCleared || world.index * 10 + 1 <= progress.maxLevel;
                return (
                  <button
                    key={world.name}
                    type="button"
                    onClick={() => selectWorld(world.index)}
                    disabled={!unlocked}
                    title={world.rule}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs transition hover:border-indigo-300 hover:bg-indigo-50/50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span className="block font-semibold text-slate-900">
                      {world.index + 1}. {world.name}
                    </span>
                    <span className="block text-[10.5px] text-slate-500">
                      {unlocked ? `Levels ${world.index * 10 + 1}–${world.index * 10 + 10}` : "Clear the prior boss to unlock"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <p role="status" aria-live="polite" className="mt-3 min-h-[1.25rem] text-[12px] text-slate-500">
          {ui.status === "playing"
            ? ui.message
            : ui.status === "paused"
              ? "Press P or Esc to resume."
              : `Shards left ${ui.shardsLeft} · Data cores ${ui.dataLeft}`}
        </p>

        <div className="mt-2 grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-[11.5px] leading-5 text-slate-600 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="font-semibold text-slate-800">Enemies</p>
            {(Object.keys(ENEMY_INFO) as (keyof typeof ENEMY_INFO)[]).map((kind) => (
              <p key={kind}>
                <span className="font-medium text-slate-700">{ENEMY_INFO[kind].name}</span> · {ENEMY_INFO[kind].desc}
              </p>
            ))}
          </div>
          <div>
            <p className="font-semibold text-slate-800">Collectibles</p>
            <p>Energy shard · 10 points · clear all to finish the sector</p>
            <p>Power pellet · 50 points · Overcharge for 7 seconds</p>
            <p>Fruit · 100 to 1500 points · appears during the sector, fades after 9 seconds</p>
            <p>Data core · 100 points · banked as credits at sector clear</p>
            <p>Artifact · 500 points · restores a shield</p>
            <p>Disruption core · boss sectors only · breaks one shield layer</p>
            <p>E terminal · one free cache with a random power-up</p>
          </div>
          <div>
            <p className="font-semibold text-slate-800">Power-ups</p>
            {(Object.keys(POWER_INFO) as PowerId[]).map((id) => (
              <p key={id}>
                <span className="font-medium text-slate-700">{POWER_INFO[id].name}</span> · {POWER_INFO[id].desc}
              </p>
            ))}
            <p className="mt-1 text-slate-500">You hold one power-up. Press Space or tap Ability to use it.</p>
          </div>
          <div>
            <p className="font-semibold text-slate-800">Controls</p>
            <p>Move: arrow keys, WASD or drag on the maze.</p>
            <p>Ability: Space · Dash: Shift · Cache: E</p>
            <p>Pause: P or Esc. A new sector starts when every shard is gone.</p>
            <p>Gamepad: D-pad or left stick moves, A or X uses the power-up, Y dashes, B opens a cache, Start pauses.</p>
            <p className="mt-1 font-semibold text-slate-700">Maze layouts</p>
            {(Object.keys(PATTERN_INFO) as (keyof typeof PATTERN_INFO)[]).map((pattern) => (
              <p key={pattern}>
                <span className="font-medium text-slate-700">{PATTERN_INFO[pattern].name}</span> · {PATTERN_INFO[pattern].desc}
              </p>
            ))}
            <p className="mt-1 font-semibold text-slate-700">Worlds</p>
            {WORLDS.map((world) => (
              <p key={world.name}>
                <span className="font-medium text-slate-700">{world.name}</span> · {world.rule}
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
