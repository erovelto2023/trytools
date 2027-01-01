"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  Copy,
  Crosshair,
  Eye,
  EyeOff,
  Heart,
  Lock,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Rocket,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import {
  ACHIEVEMENTS,
  BOSSES,
  ENEMIES,
  ENEMY_ORDER,
  FORMATIONS,
  GALAXIES,
  MODES_BY_ID,
  POWERS,
  SHIPS,
  UPGRADES,
  VIEW_H,
  VIEW_W,
  WEAPONS,
  type HudState,
  type ModeId,
  type RunState,
  type ShipId,
  type UpgradeId,
  type WeaponId,
} from "@/lib/spacedefender/content";
import {
  accuracyOf,
  beginRun,
  createRun,
  fireSpecial,
  formatTime,
  galaxyForMission,
  hasRunProgress,
  missionInGalaxy,
  parseSavedRun,
  pauseRun,
  restoreRun,
  resumeRun,
  saveRun,
  shareResultText,
  shipById,
  snapshotHud,
  statusTitle,
  updateRun,
  useAbility,
  type SavedRun,
} from "@/lib/spacedefender/engine";
import { utcDayKey } from "@/lib/daily-date";
import { markDailyResult } from "@/lib/daily-status";
import ResetCountdown from "@/components/daily/ResetCountdown";
import {
  bankRun,
  buyUpgrade,
  chooseShip,
  chooseWeapon,
  defaultProgress,
  sanitizeProgress,
  upgradeCost,
  upgradeTierName,
  xpProgress,
  type Progress,
} from "@/lib/spacedefender/progress";
import { ensureAudio, playSfx, setMusic } from "./spacedefender/audio";
import { drawGame } from "./spacedefender/render";
import { PAD_HELP } from "@/lib/gamepad";
import { useGamepad } from "@/lib/use-gamepad";

const PROGRESS_KEY = "tt-space-defender-progress-v1";
const SAVE_KEY = "tt-space-defender-save-v1";
const SOUND_KEY = "tt-space-defender-sound-v1";
const MOTION_KEY = "tt-space-defender-motion-v1";

const MODE_ORDER: ModeId[] = ["campaign", "endless", "bossrush", "survival", "time", "defense", "daily"];

type PanelTab = "ships" | "weapons" | "upgrades" | "pilot" | "leaderboards" | "guide";

type BoardMode = "daily" | "endless";

type BoardEntry = { rank: number; name: string; score: number; wave: number };

type SavedPreview = {
  mode: ModeId;
  level: number;
  score: number;
  wave: number;
  shipName: string;
};

function clampNum(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function previewOf(saved: SavedRun): SavedPreview {
  return {
    mode: saved.mode,
    level: saved.level,
    score: Math.round(saved.score),
    wave: saved.wave,
    shipName: shipById(saved.shipId).name,
  };
}

async function postOnlineScore(g: RunState): Promise<string> {
  if (g.mode !== "daily" && g.mode !== "endless") return "";
  try {
    const response = await fetch("/api/space-defender/scores", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        mode: g.mode,
        score: Math.floor(g.score),
        wave: Math.max(1, Math.floor(g.wave)),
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

function RunSummary({ ui }: { ui: HudState }) {
  const rows = [
    { label: "Kills", value: String(ui.stats.kills) },
    { label: "Combo", value: `x${ui.multiplier}` },
    { label: "Accuracy", value: `${Math.round(ui.accuracy * 100)}%` },
    { label: "Power-ups", value: String(ui.stats.powerups) },
    { label: "Bosses", value: String(ui.stats.bossKills) },
    { label: "Lives", value: String(ui.lives) },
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

function GuideContent() {
  return (
    <div className="space-y-3 text-left">
      <div>
        <p className="font-semibold text-white">Reading the screen</p>
        <p>You fly the bright ship at the bottom. Your shots go up. They are bright streaks with a white core.</p>
        <p>Enemies come from the top. Every enemy ship has a red ▼ marker above it and a red glow.</p>
        <p>Red and orange balls are enemy fire. Dodge them. Your own shots never hurt you.</p>
        <p>Glowing circles and diamonds are pickups. Fly into them to collect them.</p>
      </div>
      <div>
        <p className="font-semibold text-white">Controls</p>
        <p>Move: arrow keys or WASD. Fire: hold Space. On a phone, drag on the sky to move and fire.</p>
        <p>Missiles: Shift or the Missiles button. Ship ability: E or the Ability button.</p>
        <p>Pause or resume: P or Esc. On a computer you can also steer with the mouse and hold the mouse button to fire.</p>
        <p>{PAD_HELP} On the ready screen, left/right picks a mission (or a mode), Y changes mode, A starts the run.</p>
      </div>
      <div>
        <p className="font-semibold text-white">Score and combos</p>
        <p>Kills in a row build a combo multiplier: 3 kills x2, 5 kills x3, 10 kills x4, 15 kills x5, 25 kills x8.</p>
        <p>A hit or a quiet moment resets the combo. End missions with 80%, 90% or 95% accuracy for bonus points.</p>
        <p>Weapon cores evolve your weapon up to level 5. Each level adds new firing lanes.</p>
      </div>
      <div>
        <p className="font-semibold text-white">Enemies</p>
        {ENEMY_ORDER.map((kind) => (
          <p key={kind}>
            <span className="font-medium text-white/90">{ENEMIES[kind].name}:</span> {ENEMIES[kind].desc}
          </p>
        ))}
      </div>
      <div>
        <p className="font-semibold text-white">Power-ups</p>
        {POWERS.map((power) => (
          <p key={power.id}>
            <span className="font-medium text-white/90">{power.name}:</span> {power.desc}
          </p>
        ))}
      </div>
      <div>
        <p className="font-semibold text-white">Ships</p>
        {SHIPS.map((ship) => (
          <p key={ship.id}>
            <span className="font-medium text-white/90">{ship.name}:</span> {ship.abilityName} — {ship.abilityDesc}
          </p>
        ))}
      </div>
      <div>
        <p className="font-semibold text-white">Galaxies and bosses</p>
        {GALAXIES.map((galaxy) => (
          <p key={galaxy.name}>
            <span className="font-medium text-white/90">{galaxy.name}:</span> {galaxy.theme}. Boss:{" "}
            {BOSSES[Math.min(galaxy.index, BOSSES.length - 1)].name}.
          </p>
        ))}
      </div>
      <div>
        <p className="font-semibold text-white">Formations</p>
        {FORMATIONS.map((item) => (
          <p key={item.kind}>
            <span className="font-medium text-white/90">{item.name}:</span> {item.desc}
          </p>
        ))}
      </div>
    </div>
  );
}

export default function SpaceDefender() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<RunState | null>(null);
  const progressRef = useRef<Progress>(defaultProgress());
  const savedRef = useRef<SavedRun | null>(null);
  const startMissionRef = useRef(1);
  const bankedRunsRef = useRef<WeakSet<RunState>>(new WeakSet());
  const keysRef = useRef<Set<string>>(new Set());
  const pointerRef = useRef<{ x: number; y: number; active: boolean; dragging: boolean; pointerId: number; touch: boolean }>({
    x: VIEW_W / 2,
    y: VIEW_H - 90,
    active: false,
    dragging: false,
    pointerId: -1,
    touch: false,
  });
  const fireHeldRef = useRef(false);
  const soundRef = useRef(true);
  const motionRef = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const primaryRef = useRef<() => void>(() => {});
  const pauseRef = useRef<() => void>(() => {});
  const abilityRef = useRef<() => void>(() => {});
  const specialRef = useRef<() => void>(() => {});

  // Controller: D-pad or stick flies, X/LB/RT fires, Y missiles, B ability,
  // A starts or confirms, Start pauses. Left/right picks a mission or mode on the ready screen.
  const { padRef, padConnected, padName } = useGamepad((action) => {
    const g = gameRef.current;
    if (!g) return;
    if (g.status === "playing") {
      if (action === "start") pauseRef.current();
      else if (action === "aux") specialRef.current();
      else if (action === "back") abilityRef.current();
      return;
    }
    if (g.status === "paused") {
      if (action === "confirm" || action === "start" || action === "back" || action === "fire") primaryRef.current();
      return;
    }
    if (action === "confirm" || action === "start" || action === "fire") {
      primaryRef.current();
      return;
    }
    if (g.status !== "ready") return;
    if (action === "aux") {
      const idx = MODE_ORDER.indexOf(g.mode);
      selectMode(MODE_ORDER[(idx + 1) % MODE_ORDER.length]);
      return;
    }
    if (action === "left" || action === "right") {
      const step = action === "right" ? 1 : -1;
      if (g.mode === "campaign") {
        missionStep(step);
      } else {
        const idx = MODE_ORDER.indexOf(g.mode);
        selectMode(MODE_ORDER[(idx + step + MODE_ORDER.length) % MODE_ORDER.length]);
      }
    }
  });

  const [ui, setUi] = useState<HudState | null>(null);
  const [progress, setProgress] = useState<Progress>(() => defaultProgress());
  const [startMission, setStartMissionState] = useState(1);
  const [savedPreview, setSavedPreview] = useState<SavedPreview | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<PanelTab>("ships");
  const [copied, setCopied] = useState("");
  const [toast, setToast] = useState("");
  const [notice, setNotice] = useState("");
  const [boardMode, setBoardMode] = useState<BoardMode>("daily");
  const [board, setBoard] = useState<{
    entries: BoardEntry[];
    signedIn: boolean;
    loading: boolean;
    error: string;
    me: { rank: number; score: number; wave: number } | null;
    players: number;
  }>({ entries: [], signedIn: false, loading: false, error: "", me: null, players: 0 });
  const [boardNotice, setBoardNotice] = useState("");
  const [boardVersion, setBoardVersion] = useState(0);

  function setMission(value: number): void {
    const next = clampNum(Math.round(value), 1, progressRef.current.maxMission || 1);
    startMissionRef.current = next;
    setStartMissionState(next);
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

  function clearSavedStorage(): void {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      /* ignore */
    }
    savedRef.current = null;
    setSavedPreview(null);
  }

  function writeSaveNow(g: RunState): void {
    if (!hasRunProgress(g)) return;
    try {
      const saved = saveRun(g);
      localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
      savedRef.current = saved;
    } catch {
      /* ignore */
    }
  }

  function refreshUi(): void {
    const g = gameRef.current;
    if (g) setUi(snapshotHud(g));
  }

  function focusCanvas(): void {
    canvasRef.current?.focus({ preventScroll: true });
  }

  function freshRunFor(mode: ModeId, levelOverride?: number): RunState {
    const p = progressRef.current;
    const lvl = mode === "campaign" ? clampNum(levelOverride ?? startMissionRef.current, 1, p.maxMission) : 1;
    return createRun({
      mode,
      shipId: p.ship,
      weaponId: p.weapon,
      upgrades: p.upgrades,
      level: lvl,
    });
  }

  function loadReadyRun(mode: ModeId, levelOverride?: number): RunState {
    const g = freshRunFor(mode, levelOverride);
    gameRef.current = g;
    keysRef.current.clear();
    pointerRef.current.active = false;
    fireHeldRef.current = false;
    setBoardNotice("");
    setUi(snapshotHud(g));
    return g;
  }

  function selectMode(mode: ModeId): void {
    const cur = gameRef.current;
    if (cur && (cur.status === "playing" || cur.status === "paused")) return;
    ensureAudio();
    if (mode === "campaign") setMission(progressRef.current.maxMission);
    clearSavedStorage();
    loadReadyRun(mode);
    setCopied("");
    playSfx("select");
  }

  function handleNewRun(): void {
    const cur = gameRef.current;
    ensureAudio();
    const mode = cur?.mode ?? "campaign";
    clearSavedStorage();
    loadReadyRun(mode);
    setCopied("");
    playSfx("select");
  }

  function startFresh(mode: ModeId, levelOverride?: number): void {
    ensureAudio();
    const g = freshRunFor(mode, levelOverride);
    if (mode === "campaign") setMission(g.level);
    gameRef.current = g;
    clearSavedStorage();
    beginRun(g);
    setCopied("");
    refreshUi();
    focusCanvas();
  }

  function handlePrimary(): void {
    const g = gameRef.current;
    if (!g) return;
    ensureAudio();
    if (g.status === "ready") {
      clearSavedStorage();
      beginRun(g);
      setCopied("");
      refreshUi();
      focusCanvas();
    } else if (g.status === "paused") {
      resumeRun(g);
      refreshUi();
      focusCanvas();
    } else if (g.status === "level-clear") {
      const next = g.lastClear?.nextMission;
      if (next) startFresh("campaign", next);
    } else if (g.status === "game-over") {
      startFresh(g.mode, g.mode === "campaign" ? g.level : undefined);
    } else if (g.status === "victory") {
      if (g.mode === "campaign") startFresh("endless");
      else startFresh(g.mode);
    }
  }

  function handleContinue(): void {
    const saved = savedRef.current;
    if (!saved) return;
    const restored = restoreRun(saved);
    if (!restored) {
      clearSavedStorage();
      return;
    }
    ensureAudio();
    gameRef.current = restored;
    clearSavedStorage();
    resumeRun(restored);
    restored.player.invuln = Math.max(restored.player.invuln, 1.8);
    if (restored.mode === "campaign") setMission(restored.level);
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
      refreshUi();
    } else if (g.status === "paused") {
      resumeRun(g);
      refreshUi();
      focusCanvas();
    }
  }

  function handleSpecial(): void {
    const g = gameRef.current;
    if (!g) return;
    ensureAudio();
    if (fireSpecial(g)) refreshUi();
    if (g.status === "playing") focusCanvas();
  }

  function handleAbility(): void {
    const g = gameRef.current;
    if (!g) return;
    ensureAudio();
    if (useAbility(g)) refreshUi();
    if (g.status === "playing") focusCanvas();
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

  function notify(message: string): void {
    setNotice(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setNotice(""), 3200);
  }

  function syncReadyRunWithSelection(): void {
    const g = gameRef.current;
    if (!g || g.status !== "ready") return;
    loadReadyRun(g.mode, g.mode === "campaign" ? g.level : undefined);
  }

  function handleShip(id: ShipId): void {
    ensureAudio();
    const p = progressRef.current;
    const result = chooseShip(p, id);
    if (!result) {
      notify("Not enough credits for this ship.");
      return;
    }
    saveProgress(result.progress);
    syncReadyRunWithSelection();
    playSfx(result.bought ? "buy" : "select");
    if (result.bought) notify(`${shipById(id).name} unlocked.`);
  }

  function handleWeapon(id: WeaponId): void {
    ensureAudio();
    const p = progressRef.current;
    if (p.weapon === id) return;
    saveProgress(chooseWeapon(p, id));
    syncReadyRunWithSelection();
    playSfx("select");
  }

  function handleUpgrade(id: UpgradeId): void {
    ensureAudio();
    const p = progressRef.current;
    const current = p.upgrades[id] ?? 0;
    const cost = upgradeCost(id, current);
    if (cost === null) return;
    if (p.credits < cost) {
      notify("Not enough credits for this upgrade.");
      return;
    }
    const next = buyUpgrade(p, id);
    if (!next) return;
    saveProgress(next);
    const g = gameRef.current;
    if (g && g.status === "ready") loadReadyRun(g.mode, g.mode === "campaign" ? g.level : undefined);
    playSfx("upgrade");
  }

  function missionStep(delta: number): void {
    const cur = gameRef.current;
    if (cur && (cur.status === "playing" || cur.status === "paused")) return;
    const next = clampNum(startMissionRef.current + delta, 1, progressRef.current.maxMission);
    if (next === startMissionRef.current) return;
    ensureAudio();
    setMission(next);
    if ((gameRef.current?.mode ?? "campaign") === "campaign") {
      clearSavedStorage();
      loadReadyRun("campaign", next);
    }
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
    void copy(
      "Result copied",
      shareResultText({
        mode: g.mode,
        score: g.score,
        wave: g.wave,
        mission: g.mode === "campaign" ? g.level : null,
        kills: g.stats.kills,
        accuracy: accuracyOf(g),
        bestCombo: g.stats.maxCombo,
        url: base,
      })
    );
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

  function aimFromPoint(point: { x: number; y: number }, touch: boolean): void {
    const lift = touch ? 54 : 0;
    pointerRef.current.x = clampNum(point.x, 20, VIEW_W - 20);
    pointerRef.current.y = clampNum(point.y - lift, 190, VIEW_H - 28);
    pointerRef.current.active = true;
  }

  function onPointerDown(event: ReactPointerEvent<HTMLCanvasElement>): void {
    ensureAudio();
    const g = gameRef.current;
    if (!g || g.status !== "playing") return;
    const point = canvasPoint(event.clientX, event.clientY);
    if (!point) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    pointerRef.current.dragging = true;
    pointerRef.current.pointerId = event.pointerId;
    pointerRef.current.touch = event.pointerType === "touch";
    aimFromPoint(point, pointerRef.current.touch);
    focusCanvas();
  }

  function onPointerMove(event: ReactPointerEvent<HTMLCanvasElement>): void {
    const ref = pointerRef.current;
    if (ref.dragging && ref.pointerId !== event.pointerId) return;
    if (event.pointerType === "touch" && !ref.dragging) return;
    const g = gameRef.current;
    if (!g || g.status !== "playing") return;
    const point = canvasPoint(event.clientX, event.clientY);
    if (!point) return;
    aimFromPoint(point, event.pointerType === "touch");
  }

  function onPointerEnd(event: ReactPointerEvent<HTMLCanvasElement>): void {
    const ref = pointerRef.current;
    if (!ref.dragging || ref.pointerId !== event.pointerId) return;
    ref.dragging = false;
    ref.pointerId = -1;
    if (ref.touch) ref.active = false;
  }

  function onPointerLeave(): void {
    const ref = pointerRef.current;
    if (!ref.dragging) ref.active = false;
  }

  function holdFireStart(event: ReactPointerEvent<HTMLButtonElement>): void {
    event.preventDefault();
    ensureAudio();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    fireHeldRef.current = true;
  }

  function holdFireEnd(): void {
    fireHeldRef.current = false;
    const g = gameRef.current;
    if (g && g.status === "playing") focusCanvas();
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
    let saved: SavedRun | null = null;
    try {
      saved = parseSavedRun(localStorage.getItem(SAVE_KEY));
    } catch {
      saved = null;
    }
    progressRef.current = prog;
    setProgress(prog);
    soundRef.current = sound;
    setSoundOn(sound);
    motionRef.current = motion;
    setReduceMotion(motion);
    startMissionRef.current = prog.maxMission;
    setStartMissionState(prog.maxMission);
    savedRef.current = saved;
    if (saved) setSavedPreview(previewOf(saved));
    const wantsDaily = new URLSearchParams(window.location.search).get("mode") === "daily";
    const initial = wantsDaily
      ? createRun({
          mode: "daily",
          shipId: prog.ship,
          weaponId: prog.weapon,
          upgrades: prog.upgrades,
          level: 1,
        })
      : createRun({
          mode: "campaign",
          shipId: prog.ship,
          weaponId: prog.weapon,
          upgrades: prog.upgrades,
          level: prog.maxMission,
        });
    gameRef.current = initial;
    setUi(snapshotHud(initial));
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      setMusic(false);
    };
  }, []);

  useEffect(() => {
    primaryRef.current = handlePrimary;
    pauseRef.current = handlePauseToggle;
    abilityRef.current = handleAbility;
    specialRef.current = handleSpecial;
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
        if (g.status === "playing") keysRef.current.add(" ");
        else if (!event.repeat) primaryRef.current();
        return;
      }
      if (key === "Shift") {
        event.preventDefault();
        if (g.status === "playing" && !event.repeat) specialRef.current();
        return;
      }
      if (lower === "e") {
        if (g.status === "playing" && !event.repeat) abilityRef.current();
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
      if (event.key === " ") keysRef.current.delete(" ");
    }
    function onBlur() {
      keysRef.current.clear();
      fireHeldRef.current = false;
      pointerRef.current.active = false;
      pointerRef.current.dragging = false;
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

  // Auto-pause when the tab hides, and save on page hide.
  useEffect(() => {
    function autoPause() {
      const g = gameRef.current;
      if (!g || g.status !== "playing") return;
      pauseRun(g);
      writeSaveNow(g);
      keysRef.current.clear();
      pointerRef.current.active = false;
      fireHeldRef.current = false;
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

  const loadBoard = useCallback(async (which: BoardMode) => {
    setBoard((prev) => ({ ...prev, loading: true, error: "" }));
    try {
      const query = which === "daily" ? `?mode=daily&day=${utcDayKey()}` : "?mode=endless";
      const res = await fetch(`/api/space-defender/scores${query}`, { cache: "no-store" });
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
    let lastSaveAt = 0;
    let lastStatus = "";
    let pausedFrameDrawn = false;
    let musicPlaying = false;

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const g = gameRef.current;
      if (g) {
        const keys = keysRef.current;
        const pad = padRef.current;
        // The pad takes over from a mouse hover target when the player moves.
        if (pad.left || pad.right || pad.up || pad.down) {
          pointerRef.current.active = false;
          pointerRef.current.dragging = false;
        }
        const keyMx = (keys.has("arrowright") || keys.has("d") ? 1 : 0) - (keys.has("arrowleft") || keys.has("a") ? 1 : 0);
        const keyMy = (keys.has("arrowdown") || keys.has("s") ? 1 : 0) - (keys.has("arrowup") || keys.has("w") ? 1 : 0);
        const padMx = (pad.right ? 1 : 0) - (pad.left ? 1 : 0) + pad.x;
        const padMy = (pad.down ? 1 : 0) - (pad.up ? 1 : 0) + pad.y;
        const input = {
          mx: clampNum(keyMx + padMx, -1, 1),
          my: clampNum(keyMy + padMy, -1, 1),
          fire: keys.has(" ") || fireHeldRef.current || pointerRef.current.dragging || pad.fire,
        };
        if (g.status === "playing") {
          if (pointerRef.current.active) {
            g.pointer = { x: pointerRef.current.x, y: pointerRef.current.y, active: true };
          } else {
            g.pointer = null;
          }
        }
        if (g.status !== "ready" && g.status !== "paused") updateRun(g, dt, input);

        // Bank a finished run or a cleared mission once.
        if (
          (g.status === "level-clear" || g.status === "game-over" || g.status === "victory") &&
          !bankedRunsRef.current.has(g)
        ) {
          bankedRunsRef.current.add(g);
          const result = bankRun(progressRef.current, g);
          g.creditsEarned = 0;
          saveProgress(result.progress);
          if (result.unlocked.length > 0) {
            setToast(`Achievement unlocked: ${result.unlocked.map((item) => item.name).join(", ")}`);
            if (soundRef.current) playSfx("rare");
            if (toastTimer.current) clearTimeout(toastTimer.current);
            toastTimer.current = setTimeout(() => setToast(""), 4200);
          }
          try {
            localStorage.removeItem(SAVE_KEY);
          } catch {
            /* ignore */
          }
          savedRef.current = null;
          setSavedPreview(null);
          if (g.mode === "daily") {
            markDailyResult("space-defender", {
              ...(g.status === "victory" ? { won: true } : {}),
              score: Math.floor(g.score),
            });
          }
          if (g.mode === "daily" || g.mode === "endless") {
            void postOnlineScore(g).then((message) => {
              if (message) setBoardNotice(message);
              setBoardVersion((value) => value + 1);
            });
          }
        }

        if (g.status === "playing" && hasRunProgress(g)) {
          if (now - lastSaveAt > 800) {
            lastSaveAt = now;
            writeSaveNow(g);
          }
        }

        if (g.sfx.length > 0) {
          const list = g.sfx.splice(0);
          if (soundRef.current) for (const name of list) playSfx(name);
        }
        const wantMusic = soundRef.current && g.status === "playing";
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
        if (g.status !== "paused" || !pausedFrameDrawn) {
          drawGame(canvasRef.current, g, now / 1000, motionRef.current);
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
        <p className="text-sm text-slate-500">Loading Space Defender 2030…</p>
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
  const showSaved = Boolean(savedPreview && savedPreview.mode === ui.mode);
  const bestEndlessWave = progress.bestEndlessWave;

  let action = "";
  if (ui.status === "ready") {
    action = ui.mode === "campaign" ? `Start mission ${startMission}` : `Start ${modeDef.short}`;
  } else if (ui.status === "paused") action = "Resume";
  else if (ui.status === "level-clear") action = "Next mission";
  else if (ui.status === "game-over") action = "Try again";
  else if (ui.status === "victory") action = ui.mode === "campaign" ? "Play Endless Invasion" : "Play again";

  const isTimeUp = ui.status === "game-over" && ui.mode === "time" && ui.timeLeft <= 0;
  const pilot = xpProgress(progress.xp);
  const favorite = progress.favoriteShip ? shipById(progress.favoriteShip).name : "—";
  const lifetimeAccuracy = progress.shots > 0 ? Math.round((progress.hits / progress.shots) * 100) : 0;
  const showStationChip = ui.mode === "defense" || (ui.mode === "campaign" && ui.objective.kind === "defense" && ui.objective.maxStationHp > 0);

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
        <button type="button" onClick={handleNewRun} className="btn-primary">
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> New run
        </button>
        <button type="button" onClick={handlePauseToggle} className="btn-secondary" disabled={!canPause}>
          {ui.status === "paused" ? (
            <Play className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Pause className="h-4 w-4" aria-hidden="true" />
          )}
          {ui.status === "paused" ? "Resume" : "Pause"}
        </button>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <StatBox label="Score" value={ui.score.toLocaleString()} />
          <StatBox label="Best" value={best.toLocaleString()} />
          <StatBox label="Lives" value={`${ui.lives}`} />
          <StatBox
            label={ui.mode === "campaign" ? "Mission" : "Wave"}
            value={ui.mode === "campaign" ? `${ui.level}/120` : `${ui.wave}`}
          />
          <StatBox label="Combo" value={`x${ui.multiplier}`} />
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
              Hangar &amp; upgrades
              {progress.credits > 0 && (
                <span className="rounded-full bg-sky-600 px-1.5 text-[10px] font-bold text-white">{progress.credits}</span>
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
              {GALAXIES[galaxyForMission(startMission)].name} · Mission {startMission}/120
            </span>
            <button
              type="button"
              onClick={() => missionStep(-1)}
              disabled={startMission <= 1}
              className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-600 transition hover:border-slate-300 disabled:opacity-40"
            >
              ‹ Prev mission
            </button>
            <button
              type="button"
              onClick={() => missionStep(1)}
              disabled={startMission >= progress.maxMission}
              className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-600 transition hover:border-slate-300 disabled:opacity-40"
            >
              Next mission ›
            </button>
            <span className="text-slate-500">
              Unlocked: {progress.maxMission}/120{progress.dailyDate === today && progress.dailyBest > 0 ? ` · Daily best ${progress.dailyBest.toLocaleString()}` : ""}
            </span>
          </div>
        )}

        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-600">
            {ui.mode === "campaign"
              ? `${GALAXIES[ui.galaxy].name} · ${missionInGalaxy(ui.level)}/10`
              : `${ui.galaxyName} · ${MODES_BY_ID[ui.mode].name}`}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 font-semibold text-sky-800">
            <Target className="h-3 w-3" aria-hidden="true" />
            {ui.objectiveText}
          </span>
          {ui.mode !== "survival" && ui.mode !== "time" && ui.mode !== "defense" && ui.objectivePct > 0 && ui.objectivePct < 1 && (
            <span className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
              <span className="block h-full rounded-full bg-sky-500" style={{ width: `${ui.objectivePct * 100}%` }} />
            </span>
          )}
          {ui.mode === "daily" && ui.dailyDate && (
            <span className="rounded-full border border-fuchsia-300 bg-fuchsia-50 px-2.5 py-1 font-semibold text-fuchsia-700">
              Daily seed · {ui.dailyDate} · <ResetCountdown label="Next in" />
            </span>
          )}
          {showStationChip && (
            <span className="rounded-full border border-cyan-300 bg-cyan-50 px-2.5 py-1 font-semibold text-cyan-800">
              Station {Math.max(0, Math.ceil(ui.objective.stationHp))}/{ui.objective.maxStationHp}
            </span>
          )}
          {ui.event && (
            <span
              className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800"
              title={ui.event.desc}
            >
              Event: {ui.event.name} · {Math.ceil(ui.event.remaining)}s
            </span>
          )}
          {ui.effects.map((effect) => (
            <span
              key={effect.id}
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold"
              style={{ borderColor: effect.color, color: effect.color, backgroundColor: `${effect.color}14` }}
            >
              {effect.name} {effect.remaining.toFixed(1)}s
            </span>
          ))}
          {ui.status === "ready" && ui.mode === "endless" && bestEndlessWave > 0 && (
            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-500">
              Best endless wave: {bestEndlessWave}
            </span>
          )}
        </div>

        {(ui.mode === "survival" || ui.mode === "time") && (
          <div className="mb-2 text-[11px] font-semibold text-slate-600">
            {ui.mode === "survival" ? `Survival time · Wave ${ui.wave}` : `Time left · ${formatTime(ui.timeLeft)}`}
          </div>
        )}

        {ui.boss && (
          <div className="mb-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-rose-800">
              <span className="inline-flex items-center gap-1.5">
                <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
                {ui.boss.name} · Phase {ui.boss.phase}
              </span>
              <span className="flex flex-wrap items-center gap-1.5">
                {ui.boss.armor.map((value, index) => (
                  <span
                    key={index}
                    className={`rounded-full px-2 py-0.5 text-[10px] ${
                      value > 0 ? "bg-rose-200 text-rose-900" : "bg-slate-200 text-slate-500 line-through"
                    }`}
                  >
                    Armor {index + 1} {value > 0 ? `${Math.ceil(value)}` : "down"}
                  </span>
                ))}
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] ${
                    ui.boss.coreOpen ? "bg-amber-300 text-amber-950" : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {ui.boss.coreOpen ? "Core open · extra damage" : "Core shielded"}
                </span>
              </span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-rose-200">
              <div
                className="h-full rounded-full bg-linear-to-r from-rose-500 to-amber-400 transition-[width]"
                style={{ width: `${Math.max(0, Math.min(100, ui.boss.hpPct * 100))}%` }}
              />
            </div>
          </div>
        )}

        {/* Player status row */}
        <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700">
            <Shield className="h-3 w-3 text-sky-500" aria-hidden="true" />
            {ui.shipName} · {ui.weaponName} Lv {ui.weaponLevel}
          </span>
          <span className="inline-flex min-w-[140px] flex-1 items-center gap-2 rounded-full border border-slate-200 bg-white px-2.5 py-1">
            <Heart className="h-3 w-3 shrink-0 text-rose-500" aria-hidden="true" />
            <span className="h-1.5 min-w-[60px] flex-1 overflow-hidden rounded-full bg-slate-200">
              <span
                className={`block h-full rounded-full ${ui.hp / ui.maxHp < 0.34 ? "bg-rose-500" : "bg-emerald-500"}`}
                style={{ width: `${Math.max(0, Math.min(100, (ui.hp / Math.max(1, ui.maxHp)) * 100))}%` }}
              />
            </span>
            <span className="font-semibold text-slate-600">
              {Math.ceil(ui.hp)}/{ui.maxHp}
            </span>
            {ui.shield > 0 && <span className="font-semibold text-cyan-600">+{ui.shield} shield</span>}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold ${
              ui.abilityReady ? "border-lime-300 bg-lime-50 text-lime-800" : "border-slate-200 bg-white text-slate-600"
            }`}
          >
            <Zap className="h-3 w-3" aria-hidden="true" />
            {ui.abilityName} {ui.abilityReady ? "ready" : `${Math.ceil(ui.abilityMax - ui.abilityCharge)}s`}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-600">
            <Crosshair className="h-3 w-3 text-rose-500" aria-hidden="true" />
            Missiles {ui.missiles}/{ui.maxMissiles}
          </span>
          {ui.combo > 0 && (
            <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
              Combo {ui.combo} · x{ui.multiplier} · {ui.comboTimer.toFixed(1)}s
            </span>
          )}
        </div>

        <div
          className="relative mx-auto w-full overflow-hidden rounded-2xl bg-slate-950 ring-1 ring-slate-900/10"
          style={{ maxWidth: "min(520px, calc(74vh * 0.6667))" }}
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
            onPointerLeave={onPointerLeave}
            onContextMenu={(event) => event.preventDefault()}
            aria-label="Space Defender 2030 game field. Move with the arrow keys, WASD, mouse, a finger drag or a gamepad stick. Hold Space, the Fire button or the gamepad X button to shoot. Press Shift or Y for missiles, E or B for your ship ability and P or Start to pause."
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
                    <p className="text-[10px] font-bold tracking-[0.35em] text-sky-300">SPACE DEFENDER 2030</p>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">{modeDef.name}</p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:text-[13px] sm:leading-6">{modeDef.desc}</p>
                    <p className="mt-1 text-[11px] leading-4 font-semibold text-sky-200 sm:text-[12px]">Goal: {ui.objectiveText}</p>
                    <div className="mt-2 grid grid-cols-1 gap-x-3 gap-y-0.5 rounded-xl bg-white/5 px-2.5 py-1.5 text-left text-[10px] leading-4 text-white/80 ring-1 ring-white/10 sm:grid-cols-2 sm:px-3 sm:py-2 sm:text-[11px]">
                      <p>
                        <span className="font-bold text-sky-300">▲</span> You: bright ship at the bottom
                      </p>
                      <p>
                        <span className="font-bold text-rose-400">▼</span> Enemies: ships with a red ▼ from above
                      </p>
                      <p>
                        <span className="font-bold text-rose-400">●</span> Red balls: enemy fire, dodge them
                      </p>
                      <p>
                        <span className="font-bold text-amber-300">○</span> Glowing circles: pickups
                      </p>
                    </div>
                    <p className="mt-1.5 rounded-xl bg-white/5 px-2.5 py-1.5 text-[10.5px] leading-4 text-white/75 ring-1 ring-white/10 sm:px-3 sm:py-2 sm:text-[11.5px] sm:leading-5">
                      <span className="font-semibold text-white">{ui.shipName}</span> with{" "}
                      <span className="font-semibold text-white">{ui.weaponName}</span>. Ability:{" "}
                      <span className="font-semibold text-white">{ui.abilityName}</span>.
                      {ui.mode === "campaign"
                        ? ` Mission ${startMission}: ${GALAXIES[galaxyForMission(startMission)].name}.`
                        : ui.mode === "daily" && ui.dailyDate
                          ? ` Seed for ${ui.dailyDate}.`
                          : ""}
                    </p>
                    {(ui.mode === "daily" || ui.mode === "endless") && (
                      <p className="mt-1 text-[10.5px] text-sky-200/90 sm:text-[11.5px]">
                        Scores post to the online leaderboard when you sign in.
                      </p>
                    )}
                    {ui.mode === "campaign" && (
                      <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => missionStep(-1)}
                          disabled={startMission <= 1}
                          className="rounded-full border border-white/20 bg-white/5 px-3 py-1 font-semibold text-white/80 disabled:opacity-40"
                        >
                          ‹ Prev
                        </button>
                        <span className="font-semibold text-white/80">
                          Mission {startMission} · {GALAXIES[galaxyForMission(startMission)].name}
                        </span>
                        <button
                          type="button"
                          onClick={() => missionStep(1)}
                          disabled={startMission >= progress.maxMission}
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
                      The fleet waits. Controls, enemies and power-ups are below.
                    </p>
                    <div className="mt-2 max-h-56 overflow-y-auto rounded-xl bg-white/5 p-2.5 text-[11px] leading-5 text-white/80 ring-1 ring-white/10 sm:p-3 sm:text-[11.5px]">
                      <GuideContent />
                    </div>
                  </>
                )}

                {ui.status === "level-clear" && ui.lastClear && (
                  <>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">Mission {ui.lastClear.mission} cleared!</p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:text-[13px] sm:leading-6">
                      Mission bonus +{ui.lastClear.base.toLocaleString()}
                      {ui.lastClear.perfect ? ` · Perfect defense +${ui.lastClear.perfectBonus.toLocaleString()}` : ""}
                      {ui.lastClear.accuracyBonus > 0
                        ? ` · ${ui.lastClear.accuracyLabel} +${ui.lastClear.accuracyBonus.toLocaleString()}`
                        : ""}
                      . Score {ui.score.toLocaleString()}.
                    </p>
                    <p className="mt-1 text-[12px] text-sky-300">
                      Banked {ui.lastClear.credits} credits.{" "}
                      {ui.lastClear.nextMission
                        ? `Next: ${GALAXIES[galaxyForMission(ui.lastClear.nextMission)].name} · Mission ${ui.lastClear.nextMission}.`
                        : "The galaxy is safe."}
                    </p>
                    <RunSummary ui={ui} />
                  </>
                )}

                {ui.status === "game-over" && (
                  <>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">
                      {isTimeUp ? "Time is up!" : gameRef.current ? statusTitle(gameRef.current) : "Ship destroyed"}
                    </p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:text-[13px] sm:leading-6">
                      {modeDef.name} · Score {ui.score.toLocaleString()} · Best {best.toLocaleString()}
                      {ui.mode === "campaign" ? ` · Mission ${ui.level}` : ` · Wave ${ui.wave}`}
                    </p>
                    <RunSummary ui={ui} />
                  </>
                )}

                {ui.status === "victory" && (
                  <>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">
                      {ui.mode === "campaign"
                        ? "Campaign cleared!"
                        : ui.mode === "daily"
                          ? "Daily challenge complete!"
                          : ui.mode === "bossrush"
                            ? "All bosses defeated!"
                            : "Victory"}
                    </p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:text-[13px] sm:leading-6">
                      Score {ui.score.toLocaleString()} · Best {best.toLocaleString()}
                      {ui.mode === "daily" && ui.dailyDate ? ` · ${ui.dailyDate}` : ""}
                    </p>
                    <RunSummary ui={ui} />
                  </>
                )}

                {boardNotice && (ui.status === "game-over" || ui.status === "victory") && (
                  <p className="mt-2 text-[11px] font-semibold text-emerald-300">{boardNotice}</p>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:mt-4">
                  <button type="button" onClick={handlePrimary} className="btn-primary">
                    {action}
                  </button>
                  {ui.status === "ready" && showSaved && savedPreview && (
                    <button type="button" onClick={handleContinue} className="btn-secondary">
                      Continue · {MODES_BY_ID[savedPreview.mode].short}
                      {savedPreview.mode === "campaign" ? ` · Mission ${savedPreview.level}` : ` · Wave ${savedPreview.wave}`} ·{" "}
                      {savedPreview.score.toLocaleString()} pts
                    </button>
                  )}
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

        {/* Touch and mouse action buttons */}
        <div className="mx-auto mt-2 flex max-w-[520px] flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onPointerDown={holdFireStart}
            onPointerUp={holdFireEnd}
            onPointerCancel={holdFireEnd}
            onLostPointerCapture={holdFireEnd}
            onContextMenu={(event) => event.preventDefault()}
            className="inline-flex min-w-[112px] touch-none items-center justify-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-4 py-2.5 text-sm font-semibold text-sky-800 transition select-none active:scale-[0.98] active:bg-sky-100"
          >
            <Crosshair className="h-4 w-4" aria-hidden="true" />
            Fire (hold)
          </button>
          <button
            type="button"
            onClick={handleSpecial}
            className="inline-flex touch-none items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-rose-300 select-none active:scale-[0.98]"
          >
            <Rocket className="h-4 w-4 text-rose-500" aria-hidden="true" />
            Missiles
          </button>
          <button
            type="button"
            onClick={handleAbility}
            className={`inline-flex touch-none items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-semibold transition select-none active:scale-[0.98] ${
              ui.abilityReady ? "border-lime-300 bg-lime-50 text-lime-800" : "border-slate-200 bg-white text-slate-500"
            }`}
          >
            <Zap className="h-4 w-4" aria-hidden="true" />
            {ui.abilityReady ? "Ability ready" : `Ability ${Math.ceil(ui.abilityMax - ui.abilityCharge)}s`}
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
                  { id: "ships", label: "Ship Hangar" },
                  { id: "weapons", label: "Weapons" },
                  { id: "upgrades", label: "Upgrades" },
                  { id: "pilot", label: "Pilot Profile" },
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
                {progress.credits.toLocaleString()} credits
              </span>
            </div>

            {panelTab === "ships" && (
              <div className="grid gap-2 sm:grid-cols-2">
                {SHIPS.map((item) => {
                  const owned = progress.ships.includes(item.id);
                  const selected = progress.ship === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border bg-white p-3 ${
                        selected ? "border-sky-400 ring-1 ring-sky-300" : "border-slate-200"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                          <p className="text-[11px] font-semibold tracking-wide text-sky-700 uppercase">{item.specialty}</p>
                        </div>
                        <span
                          className="mt-0.5 h-6 w-6 shrink-0 rounded-full ring-2 ring-white"
                          style={{ backgroundColor: item.color, boxShadow: `0 0 0 1px ${item.color}55` }}
                          aria-hidden="true"
                        />
                      </div>
                      <p className="mt-1.5 text-[12px] leading-5 text-slate-600">
                        <span className="font-semibold text-slate-800">{item.abilityName}:</span> {item.abilityDesc}
                      </p>
                      <div className="mt-2 grid grid-cols-3 gap-2 text-[10px] font-semibold text-slate-500">
                        <span>
                          Speed
                          <Bar pct={item.speed / 1.35} color="#38bdf8" />
                        </span>
                        <span>
                          Armor
                          <Bar pct={item.armor / 1.55} color="#fbbf24" />
                        </span>
                        <span>
                          Firepower
                          <Bar pct={item.firepower / 1.35} color="#f472b6" />
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">
                          Cooldown {item.abilityCooldown}s{item.id === "hunter" ? " · +2 missiles" : ""}
                        </span>
                        {selected ? (
                          <span className="rounded-full bg-sky-600 px-3 py-1 text-[11px] font-semibold text-white">Selected</span>
                        ) : owned ? (
                          <button
                            type="button"
                            onClick={() => handleShip(item.id)}
                            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-sky-300 hover:text-sky-700"
                          >
                            Select
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleShip(item.id)}
                            disabled={progress.credits < item.cost}
                            className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            {progress.credits < item.cost && <Lock className="h-3 w-3" aria-hidden="true" />}
                            Unlock · {item.cost.toLocaleString()}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                <p className="text-[11px] leading-5 text-slate-500 sm:col-span-2">
                  Earn credits from missions, bosses, rare pickups and every battle. New ships and upgrades carry into your
                  next run.
                </p>
              </div>
            )}

            {panelTab === "weapons" && (
              <div className="grid gap-2 sm:grid-cols-2">
                {WEAPONS.map((item) => {
                  const selected = progress.weapon === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border bg-white p-3 ${
                        selected ? "border-sky-400 ring-1 ring-sky-300" : "border-slate-200"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {item.rate.toFixed(1)} shots/s · {item.damage} base damage
                          </p>
                        </div>
                        <span
                          className="mt-0.5 h-6 w-6 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color, boxShadow: `0 0 0 1px ${item.color}55` }}
                          aria-hidden="true"
                        />
                      </div>
                      <p className="mt-1.5 text-[12px] leading-5 text-slate-600">{item.desc}</p>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">Evolves up to level 5 with weapon cores.</span>
                        {selected ? (
                          <span className="rounded-full bg-sky-600 px-3 py-1 text-[11px] font-semibold text-white">Selected</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleWeapon(item.id)}
                            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-sky-300 hover:text-sky-700"
                          >
                            Select
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {panelTab === "upgrades" && (
              <div className="grid gap-2 sm:grid-cols-2">
                {UPGRADES.map((item) => {
                  const level = progress.upgrades[item.id] ?? 0;
                  const cost = upgradeCost(item.id, level);
                  const maxed = cost === null;
                  const canBuy = !maxed && progress.credits >= cost;
                  return (
                    <div key={item.id} className="rounded-xl border border-slate-200 bg-white p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                          <p className="text-[11px] font-semibold tracking-wide text-sky-700 uppercase">
                            {upgradeTierName(level)} · Level {level}/{item.costs.length}
                          </p>
                        </div>
                        <div className="flex gap-1" aria-hidden="true">
                          {item.costs.map((_, index) => (
                            <span
                              key={index}
                              className={`h-2 w-2 rounded-full ${index < level ? "bg-sky-500" : "bg-slate-200"}`}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="mt-1.5 text-[12px] leading-5 text-slate-600">{item.desc}</p>
                      <div className="mt-2.5 flex items-center justify-between">
                        <span className="text-[11px] text-slate-500">
                          {maxed ? "Fully upgraded" : `${cost.toLocaleString()} credits`}
                        </span>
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
            )}

            {panelTab === "pilot" && (
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Pilot level {pilot.level}</p>
                      <p className="text-[11px] text-slate-500">
                        {pilot.into.toLocaleString()} / {pilot.need.toLocaleString()} XP to level {pilot.level + 1}
                      </p>
                    </div>
                    <span className="rounded-full bg-slate-900 px-3 py-1 text-[11px] font-semibold text-sky-300">
                      {progress.xp.toLocaleString()} total XP
                    </span>
                  </div>
                  <div className="mt-2">
                    <Bar pct={pilot.pct} color="#0ea5e9" />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                    {[
                      { label: "Kills", value: progress.kills.toLocaleString() },
                      { label: "Bosses", value: progress.bosses.toLocaleString() },
                      { label: "Missions", value: progress.missions.toLocaleString() },
                      { label: "Best score", value: progress.bestScore.toLocaleString() },
                      { label: "Best endless wave", value: progress.bestEndlessWave.toLocaleString() },
                      { label: "Favorite ship", value: favorite },
                      { label: "Accuracy", value: `${lifetimeAccuracy}%` },
                      { label: "Time in space", value: formatTime(progress.playTime) },
                    ].map((row) => (
                      <div key={row.label} className="rounded-lg bg-slate-50 px-2 py-1.5 ring-1 ring-slate-100">
                        <p className="text-[9px] font-semibold tracking-wider text-slate-500 uppercase">{row.label}</p>
                        <p className="font-semibold text-slate-900">{row.value}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Achievements</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {ACHIEVEMENTS.map((item) => {
                      const unlocked = progress.achievements.includes(item.id);
                      return (
                        <div
                          key={item.id}
                          className={`rounded-xl border p-2.5 ${
                            unlocked ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-white"
                          }`}
                        >
                          <p
                            className={`text-[11px] font-bold tracking-wide ${
                              unlocked ? "text-amber-800" : "text-slate-500"
                            }`}
                          >
                            {item.name} {unlocked ? "✓" : ""}
                          </p>
                          <p className="text-[11px] leading-4 text-slate-600">{item.desc}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                  {MODE_ORDER.filter((mode) => mode !== "campaign").map((mode) => (
                    <div key={mode} className="rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200">
                      <p className="text-[9px] font-semibold tracking-wider text-slate-500 uppercase">
                        Best {MODES_BY_ID[mode].short}
                      </p>
                      <p className="font-semibold text-slate-900">{(progress.best[mode] ?? 0).toLocaleString()}</p>
                    </div>
                  ))}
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
                    ? `Daily Challenge for ${today} (Eastern). Every pilot gets the same seed.`
                    : "Endless Invasion. All-time best score for each pilot."}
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
                          {boardMode === "endless" && entry.wave > 0 ? ` · wave ${entry.wave}` : ""}
                        </span>
                        <span className="font-semibold text-slate-800">{entry.score.toLocaleString()}</span>
                      </li>
                    ))}
                  </ol>
                )}
                {board.me && (
                  <p className="mt-2 text-[11.5px] font-semibold text-sky-700">
                    Your best: #{board.me.rank} · {board.me.score.toLocaleString()}
                    {boardMode === "endless" && board.me.wave > 0 ? ` · wave ${board.me.wave}` : ""}
                  </p>
                )}
                <p className="mt-2 text-[11px] text-slate-500">
                  {board.signedIn
                    ? "Your finished Daily and Endless runs post online."
                    : "Sign in to post scores online."}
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
          Desktop: arrows/WASD, Space to fire, Shift for missiles, E for ability, P to pause. Gamepad: stick or D-pad to
          move, X to fire, Y for missiles, B for ability, Start to pause. Choose a mode or mission on the ready screen with
          left/right and Y. Phone: drag to move and fire. Progress saves in this browser.
          {padConnected && padName ? ` Controller ready: ${padName}.` : ""}
        </p>
      </div>
    </div>
  );
}
