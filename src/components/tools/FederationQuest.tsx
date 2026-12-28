"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Flag,
  Gamepad2,
  Lock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Timer,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import {
  DEVICE_NAME,
  ENEMIES,
  FINALE_LEVEL,
  HERO_NAME,
  LEVELS_PER_WORLD,
  LEVEL_COUNT,
  MAX_LIVES,
  PICKUPS,
  PLANET_LEVELS,
  TOTAL_STARS,
  VILLAIN_NAME,
  VIEW_H,
  VIEW_W,
  WORLD_COUNT,
  WORLDS,
  levelMeta,
  type EnemyKind,
} from "@/lib/federationquest/content";
import {
  beginRun,
  createRun,
  goalHintFor,
  pauseRun,
  resumeRun,
  snapshotHud,
  updateRun,
  type HudState,
  type RunState,
} from "@/lib/federationquest/engine";
import {
  achievementList,
  bankClear,
  bankRun,
  clearedPlanetLevels,
  componentCount,
  coreCount,
  defaultProgress,
  levelUnlocked,
  planetEntryLevel,
  planetSummaries,
  sanitizeProgress,
  totalStars,
  type Progress,
} from "@/lib/federationquest/progress";
import { playRumble, readPads, rumbleEffectForSfx } from "@/lib/federationquest/gamepad";
import { ensureAudio, playSfx, setMusic, setMusicTheme } from "./federationquest/audio";
import { drawGame } from "./federationquest/render";

const PROGRESS_KEY = "tt-federation-quest-progress-v1";
const SOUND_KEY = "tt-federation-quest-sound-v1";
const MOTION_KEY = "tt-federation-quest-motion-v1";
const RUMBLE_KEY = "tt-federation-quest-rumble-v1";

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
  "f",
  "x",
  "j",
  "p",
  "escape",
]);

type PanelTab = "planets" | "lance" | "profile" | "guide";
type TouchKey = "left" | "right" | "jump" | "shoot";
type BankInfo = {
  newBestScore: boolean;
  newBestTime: boolean;
  unlockedNext: boolean;
  newComponent: boolean;
  componentName: string;
  earthSavedNow: boolean;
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

function Stars({ count, size = "text-2xl" }: { count: number; size?: string }) {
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
    <span className="inline-flex items-center gap-0.5 text-xs" aria-label={`${count} of 3 stars`}>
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
  const enemyOrder: EnemyKind[] = ["crawler", "hopper", "flyer", "spiky", "turret", "charger"];
  return (
    <div className="space-y-3 text-left">
      <div>
        <p className="font-semibold text-white">The mission</p>
        <p>
          You are {HERO_NAME}, pilot of the Earth Federation. {VILLAIN_NAME} leads a fleet from four galaxies against Earth: The Outer Frontier, The Burning Nebula, The Alien Dominion and The Galactic War.
        </p>
        <p>
          Each galaxy has 3 levels. Every level has its own place, its own enemies, its own hazards and one boss. The last level of each galaxy ends with its commander, who gives you one ship component for the {DEVICE_NAME}. Level 12 is the final showdown against {VILLAIN_NAME}.
        </p>
      </div>
      <div>
        <p className="font-semibold text-white">Reading the screen</p>
        <p>
          Run, jump and fly with the suit jets to the end of each level. The boss waits in the last open area, and its health bar shows at the top of the screen. The beacon behind the boss stays locked until the boss falls. On the last level of a galaxy the beacon is the galaxy commander.
        </p>
        <p>
          Gold shards give +100 points each. Every level hides one Stellar Core worth +750 points. Look high on the floating rocks and platforms.
        </p>
        <p>
          Alien floating rocks are solid islands in the sky. Jump or fly onto them for shards and the hidden core.
        </p>
        <p>
          A blue checkpoint saves your spot. If you fall or get hit, you start again at the last checkpoint. Your weapon returns to the Standard Laser after a hit that costs a life.
        </p>
      </div>
      <div>
        <p className="font-semibold text-white">Weapons and pickups</p>
        <p>
          Standard Laser: rapid-fire energy shots. Nova starts every level with it.
        </p>
        {(["spread", "plasma", "shield", "life", "nova"] as const).map((kind) => (
          <p key={kind}>
            <span className="font-medium text-white">{PICKUPS[kind].name}:</span> {PICKUPS[kind].desc}
          </p>
        ))}
      </div>
      <div>
        <p className="font-semibold text-white">Space warps and rift sub-levels</p>
        <p>
          A swirling space warp floats in the air. Touch it to jump into its rift sub-level. A rift is a short bonus world of floating rocks, extra shards and a shield. Reach the EXIT warp at the end of the rift to return to your level. Each warp works once per run. A cleared rift gives +500 points. Some later levels have a second warp high in the sky. Use your suit jets to reach it.
        </p>
      </div>
      <div>
        <p className="font-semibold text-white">Beams, asteroids and suit jets</p>
        <p>
          Timed energy columns guard stations, tunnels and reactors. Each column lights, hurts while lit, then goes dark. The line flashes before it lights. Wait for the dark gap and run through. Red is a security laser, orange is a fire geyser, green is acid, blue-white is a plasma arc and cyan is an electric barrier.
        </p>
        <p>
          Rocks fall from the sky on most levels. An orange arrow at the top edge warns you where a rock will fall. Move away from it, or shoot it with the blaster. A big rock splits into two small rocks when it is hit. Small rocks break apart. Each broken rock gives points. A falling rock hurts like any other hit. The boss arena is always clear: no rocks fall during a boss fight.
        </p>
        <p>
          Nova has suit jets. Hold Jump to jump high. Press Jump again in the air and hold it to fly up. The jets use fuel. The fuel bar sits at the bottom left of the game. Fuel refills when Nova stands on the ground. Release Jump to stop flying.
        </p>
      </div>
      <div>
        <p className="font-semibold text-white">Moves, blaster and bosses</p>
        <p>
          Nova has a blaster. Hold the fire button to shoot. A bolt stops any normal enemy or asteroid in one hit. You can also land on a normal enemy from above to squash it. You cannot stomp a Spike Mine, so shoot it or jump over it. Cannon Turrets stay put and fire slow orbs. Kamikaze Ships rush at Nova when they get close.
        </p>
        <p>
          Each level ends with a boss. The boss wakes when Nova comes close and fires slow glowing orbs at chest height. Shoot the orbs down with your held fire before they reach you, and do not touch the boss hull. Some bosses change phase as their health drops and fire faster. The Galactic Overlord has 3 phases.
        </p>
        <p>
          You start each level with three lives. A hit without a shield, a spike, a falling rock, a beam, an enemy orb, a boss hull, a fall into a pit or running out of time costs one life. When all lives are gone, the level starts again.
        </p>
      </div>
      <div>
        <p className="font-semibold text-white">Stars and scoring</p>
        <p>
          One star: clear the level. Two stars: also beat the par time. Three stars: also collect at least 70% of the shards. Stars unlock nothing else. They show how well you played. There are 36 stars in total, 3 on every level.
        </p>
        <p>
          Score: shards +100, Stellar Core +750, shield +300, weapon pickup +150, stomp +200, blaster hit +150, orb shot down +25, boss hit +10, boss +2000, level clear +1000, plus time and shard bonuses.
        </p>
      </div>
      <div>
        <p className="font-semibold text-white">Controls</p>
        <p>
          Desktop: A and D or the left and right arrow keys move. Space, W, Z, K or the up arrow jumps. Hold jump to go higher. Press jump again in the air and hold it to fly with the suit jets. F, X or J fires the blaster. P or Escape pauses. On a ready, clear or game-over screen, Space or Enter continues.
        </p>
        <p>
          Gamepad: the left stick or D-pad moves. A or B jumps. Press A or B again in the air and hold it to fly. X, RB or RT fires the blaster. Start pauses and resumes. On a ready screen, left and right pick a level, and A or Start begins. On clear and game-over screens, A or Start continues. Rumble shakes the pad on stomps, hits, warps and clears. Turn it off with the Rumble button.
        </p>
        <p>
          Phone: use the Left, Blaster, Jump and Right buttons below the game. Hold Jump to jump higher. Tap Jump again in the air and hold it to fly. Hold Blaster to keep firing.
        </p>
        <p>
          In a commander talk, press Continue, then take the component, then fly on to the next level. Beat the Galactic Overlord on level 12 to save Earth.
        </p>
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
        <p className="font-semibold text-white">The four galaxies and the {DEVICE_NAME}</p>
        {WORLDS.map((w, i) => (
          <p key={w.name}>
            <span className="font-medium text-white">
              Galaxy {i + 1}, {w.name}:
            </span>{" "}
            {w.tagline} Commander: {w.leader.name}, {w.leader.title.toLowerCase()}. Component: {w.component.name}.
          </p>
        ))}
      </div>
      <div>
        <p className="font-semibold text-white">Saving and sound</p>
        <p>
          Your levels, stars, components and cores save in this browser. Nothing is uploaded. Sound, music and reduce motion can be turned off with the buttons above the game.
        </p>
      </div>
    </div>
  );
}

export default function FederationQuest() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<RunState | null>(null);
  const progressRef = useRef<Progress>(defaultProgress());
  const bankedRunsRef = useRef<WeakSet<RunState>>(new WeakSet());
  const keysRef = useRef<Set<string>>(new Set());
  const touchRef = useRef<Record<TouchKey, boolean>>({ left: false, right: false, jump: false, shoot: false });
  const startLevelRef = useRef(1);
  const soundRef = useRef(true);
  const motionRef = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const primaryRef = useRef<() => void>(() => {});
  const pauseRef = useRef<() => void>(() => {});
  const levelStepRef = useRef<(delta: number) => void>(() => {});
  const padPrevRef = useRef({ confirm: false, start: false, left: false, right: false, jump: false });
  const padSeenRef = useRef("");
  const rumbleRef = useRef(true);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Start with a real ready screen on the very first paint. The mount effect
  // then swaps in the saved profile and its current level.
  const [ui, setUi] = useState<HudState>(() => {
    if (!gameRef.current) gameRef.current = createRun({ level: 1 });
    return snapshotHud(gameRef.current);
  });
  const [progress, setProgress] = useState<Progress>(() => defaultProgress());
  const [startLevel, setStartLevelState] = useState(1);
  const [soundOn, setSoundOn] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [rumbleOn, setRumbleOn] = useState(true);
  const [padName, setPadName] = useState("");
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<PanelTab>("planets");
  const [bankInfo, setBankInfo] = useState<BankInfo | null>(null);
  const [leaderStep, setLeaderStep] = useState<number | null>(null);
  const [toast, setToast] = useState("");
  const [notice, setNotice] = useState("");
  const [fullscreen, setFullscreen] = useState(false);
  const [announce, setAnnounce] = useState("");

  function setStartLevel(value: number): void {
    const next = clampNum(Math.round(value), 1, LEVEL_COUNT);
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

  function notify(message: string): void {
    setNotice(message);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 3200);
  }

  function focusCanvas(): void {
    canvasRef.current?.focus({ preventScroll: true });
  }

  function refreshUi(): void {
    const g = gameRef.current;
    if (g) setUi(snapshotHud(g));
  }

  function loadReadyRun(levelOverride?: number): RunState {
    let lvl = clampNum(Math.round(levelOverride ?? startLevelRef.current), 1, LEVEL_COUNT);
    if (!levelUnlocked(progressRef.current, lvl)) {
      lvl = Math.max(1, Math.min(PLANET_LEVELS, progressRef.current.maxLevel));
      if (!levelUnlocked(progressRef.current, lvl)) lvl = 1;
    }
    const g = createRun({ level: lvl });
    gameRef.current = g;
    keysRef.current.clear();
    touchRef.current = { left: false, right: false, jump: false, shoot: false };
    setBankInfo(null);
    setLeaderStep(null);
    setUi(snapshotHud(g));
    return g;
  }

  function startFresh(levelOverride?: number): void {
    ensureAudio();
    const g = loadReadyRun(levelOverride);
    beginRun(g);
    setNotice("");
    refreshUi();
    focusCanvas();
  }

  function selectLevel(id: number): void {
    const cur = gameRef.current;
    if (cur && (cur.status === "playing" || cur.status === "paused")) return;
    if (!levelUnlocked(progressRef.current, id)) return;
    ensureAudio();
    setStartLevel(id);
    loadReadyRun(id);
    playSfx("select");
  }

  function levelStep(delta: number): void {
    const cur = gameRef.current;
    if (cur && (cur.status === "playing" || cur.status === "paused")) return;
    const next = startLevelRef.current + delta;
    if (next < 1 || next > LEVEL_COUNT || !levelUnlocked(progressRef.current, next)) return;
    selectLevel(next);
  }

  function selectPlanet(worldIdx: number): void {
    const cur = gameRef.current;
    if (cur && (cur.status === "playing" || cur.status === "paused")) return;
    const first = worldIdx * LEVELS_PER_WORLD + 1;
    if (first > progressRef.current.maxLevel) return;
    selectLevel(planetEntryLevel(progressRef.current, worldIdx));
  }

  function handleNewRun(): void {
    const cur = gameRef.current;
    ensureAudio();
    const id = cur && levelUnlocked(progressRef.current, cur.levelId) ? cur.levelId : startLevelRef.current;
    setStartLevel(id);
    loadReadyRun(id);
    playSfx("select");
  }

  function handlePrimary(): void {
    const g = gameRef.current;
    if (!g) return;
    ensureAudio();
    // Wait for the beacon light to finish before the popup can be skipped.
    if ((g.status === "clear" || g.status === "victory") && g.exitTimer > 0) return;
    if (g.status === "ready") {
      beginRun(g);
      refreshUi();
      focusCanvas();
    } else if (g.status === "paused") {
      resumeRun(g);
      refreshUi();
      focusCanvas();
    } else if (g.status === "clear") {
      const lc = g.lastClear;
      if (lc?.leader) {
        const step = leaderStep ?? 0;
        if (step < 2) {
          ensureAudio();
          playSfx("select");
          setLeaderStep(step + 1);
          return;
        }
      }
      const next = lc?.nextLevel ?? null;
      const target = next ?? g.levelId;
      if (next) setStartLevel(next);
      startFresh(target);
    } else if (g.status === "game-over") {
      startFresh(g.levelId);
    } else if (g.status === "victory") {
      setStartLevel(1);
      startFresh(1);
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

  function toggleRumble(): void {
    const next = !rumbleRef.current;
    rumbleRef.current = next;
    setRumbleOn(next);
    try {
      localStorage.setItem(RUMBLE_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
    if (next && padName) notify(`Rumble is on for ${padName}.`);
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

  // Keep the latest handlers in refs for the game loop and key listener.
  useEffect(() => {
    primaryRef.current = handlePrimary;
    pauseRef.current = handlePauseToggle;
    levelStepRef.current = levelStep;
  });

  useEffect(() => {
    if (!panelOpen) return;
    const id = window.setTimeout(() => {
      panelRef.current?.scrollIntoView({ block: "center", behavior: motionRef.current ? "auto" : "smooth" });
    }, 40);
    return () => window.clearTimeout(id);
  }, [panelOpen]);

  /* ------------------------------- first load ------------------------------- */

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
      const rum = localStorage.getItem(RUMBLE_KEY);
      if (rum === "0") {
        rumbleRef.current = false;
        setRumbleOn(false);
      }
    } catch {
      /* Start fresh when storage is blocked. */
    }
    progressRef.current = saved;
    setProgress(saved);
    let lvl = clampNum(saved.maxLevel, 1, LEVEL_COUNT);
    if (lvl === FINALE_LEVEL && saved.earthSaved) lvl = PLANET_LEVELS;
    if (!levelUnlocked(saved, lvl)) lvl = 1;
    setStartLevel(lvl);
    const g = createRun({ level: lvl });
    gameRef.current = g;
    setUi(snapshotHud(g));
  }, []);

  /* --------------------------------- keys ---------------------------------- */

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

  // Tell the player when a gamepad connects or leaves.
  useEffect(() => {
    const onConnect = (event: GamepadEvent): void => {
      const name = event.gamepad?.id || "Gamepad";
      padSeenRef.current = name;
      setPadName(name);
      notify(`Gamepad connected: ${name}. Stick or D-pad moves, A or B jumps and flies, X fires, Start pauses.`);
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

  // Screen-reader updates for the big events.
  const uiStatus = ui?.status;
  useEffect(() => {
    if (!uiStatus) return;
    const g = gameRef.current;
    const levelNo = g?.levelId ?? 1;
    const levelName = g?.level.name ?? "";
    if (uiStatus === "ready") setAnnounce(`Level ${levelNo} ready: ${levelName}. Press Space or Enter to start.`);
    else if (uiStatus === "playing") setAnnounce(`Level ${levelNo} started: ${levelName}.`);
    else if (uiStatus === "paused") setAnnounce("Game paused.");
    else if (uiStatus === "clear")
      setAnnounce(`Level ${levelNo} clear. ${g?.lastClear?.stars ?? 0} of 3 stars. Score ${g?.score ?? 0}.`);
    else if (uiStatus === "victory") setAnnounce(`Earth is saved. Final score ${g?.score ?? 0}.`);
    else if (uiStatus === "game-over") setAnnounce(`Out of lives. ${g?.failReason ?? ""}. Score ${g?.score ?? 0}.`);
  }, [uiStatus]);

  /* ------------------------------- game loop -------------------------------- */

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let lastUiAt = 0;
    let lastStatus = "";
    let lastExitRunning = false;
    let pausedFrameDrawn = false;
    let musicPlaying = false;
    let musicTheme = -1;

    const loop = (now: number): void => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;
      const g = gameRef.current;
      if (g) {
        // Gamepad (standard layout): stick or D-pad moves, A or B jumps and
        // flies, X/RB/RT fires, Start pauses, A or Start confirms menus.
        const pads: Gamepad[] = [];
        if (typeof navigator !== "undefined" && typeof navigator.getGamepads === "function") {
          for (const pad of navigator.getGamepads()) {
            if (pad) pads.push(pad);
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
          const keys = keysRef.current;
          const touch = touchRef.current;
          const left = touch.left || keys.has("arrowleft") || keys.has("a") || pad.left;
          const right = touch.right || keys.has("arrowright") || keys.has("d") || pad.right;
          const jump =
            touch.jump ||
            keys.has(" ") ||
            keys.has("spacebar") ||
            keys.has("arrowup") ||
            keys.has("w") ||
            keys.has("z") ||
            keys.has("k") ||
            pad.jump;
          const shoot = touch.shoot || keys.has("f") || keys.has("x") || keys.has("j") || pad.shoot;
          updateRun(g, dt, { left, right, jump, shoot });
          if (pad.start && !prevPad.start) pauseRef.current();
        } else {
          if (g.status === "clear" || g.status === "victory") {
            // Let the beacon light, particles and victory beam finish.
            updateRun(g, dt);
          }
          const confirm = pad.confirm && !prevPad.confirm;
          const start = pad.start && !prevPad.start;
          if (g.status === "ready") {
            if (confirm || start) primaryRef.current();
            else if (pad.left && !prevPad.left) levelStepRef.current(-1);
            else if (pad.right && !prevPad.right) levelStepRef.current(1);
          } else if (g.status === "paused") {
            if (confirm || start) primaryRef.current();
          } else if (confirm || start) {
            primaryRef.current();
          }
        }

        // Bank a finished run once, and unlock achievements.
        if (
          (g.status === "clear" || g.status === "victory" || g.status === "game-over") &&
          !bankedRunsRef.current.has(g)
        ) {
          bankedRunsRef.current.add(g);
          const before = new Set(
            achievementList(progressRef.current)
              .filter((row) => row.earned)
              .map((row) => row.def.id)
          );
          if (g.status === "game-over") {
            saveProgress(bankRun(progressRef.current, { shards: g.shards, enemiesDefeated: g.enemiesDefeated }));
            setBankInfo(null);
            setLeaderStep(null);
          } else if (g.lastClear) {
            const result = bankClear(
              progressRef.current,
              { levelId: g.levelId, shards: g.shards, enemiesDefeated: g.enemiesDefeated, core: g.cores > 0 },
              g.lastClear
            );
            saveProgress(result.progress);
            const newAchievements = achievementList(result.progress)
              .filter((row) => row.earned && !before.has(row.def.id))
              .map((row) => row.def.name);
            setBankInfo({
              newBestScore: result.newBestScore,
              newBestTime: result.newBestTime,
              unlockedNext: result.unlockedNext,
              newComponent: result.newComponent,
              componentName: result.componentName,
              earthSavedNow: result.earthSavedNow,
              achievements: newAchievements,
            });
            setLeaderStep(g.status === "clear" && g.lastClear.leader ? 0 : null);
            if (newAchievements.length > 0) {
              setToast(`Achievement: ${newAchievements.join(" · ")}`);
              if (toastTimer.current) clearTimeout(toastTimer.current);
              toastTimer.current = setTimeout(() => setToast(""), 4800);
            }
          }
        }

        if (g.sfx.length > 0) {
          const list = g.sfx.splice(0);
          if (soundRef.current) for (const name of list) playSfx(name);
          if (rumbleRef.current && typeof navigator !== "undefined" && typeof navigator.getGamepads === "function") {
            const effect = rumbleEffectForSfx(list);
            if (effect) playRumble(navigator.getGamepads(), effect);
          }
        }

        const wantMusic = soundRef.current && g.status === "playing";
        const theme = g.level.world;
        if (theme !== musicTheme) {
          musicTheme = theme;
          setMusicTheme(theme);
        }
        if (wantMusic !== musicPlaying) {
          musicPlaying = wantMusic;
          setMusic(wantMusic);
        }

        const exitRunning = (g.status === "clear" || g.status === "victory") && g.exitTimer > 0;
        const animating = g.status === "playing" || exitRunning;
        if ((animating && now - lastUiAt > 70) || g.status !== lastStatus || exitRunning !== lastExitRunning) {
          lastUiAt = now;
          lastStatus = g.status;
          lastExitRunning = exitRunning;
          setUi(snapshotHud(g));
        }
        if (g.status !== "paused" || !pausedFrameDrawn) {
          drawGame(canvasRef.current, g, now / 1000, { calm: motionRef.current });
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
    };
  }, []);

  /* ------------------------------ derived values ---------------------------- */

  const selectedMeta = levelMeta(startLevel);
  const selectedWorld = WORLDS[selectedMeta.world] ?? WORLDS[0];
  const runningMeta = levelMeta(ui.levelId);
  const runningWorld = WORLDS[runningMeta.world] ?? WORLDS[0];
  const best = progress.bestScore[startLevel - 1] ?? 0;
  const canPause = ui.status === "playing" || ui.status === "paused";
  const canSwitch = !canPause;
  const starsTotal = totalStars(progress);
  const components = componentCount(progress);
  const coresFound = coreCount(progress);
  const lc = ui.lastClear;
  const showOverlay =
    ui.status !== "playing" && !((ui.status === "clear" || ui.status === "victory") && ui.exitTimer > 0);
  const talking = showOverlay && ui.status === "clear" && lc?.leader === true;
  const step = leaderStep ?? 0;
  const leaderWorldIdx = talking && lc ? clampNum(Math.floor((lc.levelId - 1) / LEVELS_PER_WORLD), 0, WORLD_COUNT - 1) : 0;
  const leaderWorld = WORLDS[leaderWorldIdx] ?? WORLDS[0];
  const summaries = planetSummaries(progress);
  const achievements = achievementList(progress);
  const selectedStars = progress.stars[startLevel - 1] ?? 0;

  let action = "";
  if (ui.status === "ready") action = ui.levelId === FINALE_LEVEL ? "Face the Galactic Overlord" : `Start level ${ui.levelId}`;
  else if (ui.status === "paused") action = "Resume";
  else if (ui.status === "clear") {
    if (lc?.leader) {
      if (step === 0) action = "Continue";
      else if (step === 1) action = `Take the ${lc.componentName}`;
      else action = lc.nextLevel ? `Next: ${levelMeta(lc.nextLevel).name}` : "Play again";
    } else {
      action = lc?.nextLevel ? "Next level" : "Play again";
    }
  } else if (ui.status === "game-over") action = "Try again";
  else if (ui.status === "victory") action = "Back to First Contact";

  return (
    <div className="card overflow-hidden">
      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>

      {/* Top bar */}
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
          <StatBox label="Level" value={`${ui.levelId}/${LEVEL_COUNT}`} />
          <StatBox label="Stars" value={`${starsTotal}/${TOTAL_STARS}`} />
          <StatBox label="Components" value={`${components}/${WORLDS.length}`} />
        </div>
      </div>

      <div className="p-3 sm:p-5">
        {/* Options row */}
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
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
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Galaxies &amp; more
            {components > 0 && (
              <span className="rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-amber-950">{components}</span>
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
          <button
            type="button"
            onClick={toggleRumble}
            aria-pressed={rumbleOn}
            title="Shake the gamepad on stomps, hits, warps and clears"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              rumbleOn
                ? "border-violet-300 bg-violet-50 text-violet-700"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
            }`}
          >
            <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
            Rumble: {rumbleOn ? "On" : "Off"}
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
          <span className="ml-auto text-[11px] text-slate-500">
            {components === WORLDS.length ? `${DEVICE_NAME} ready` : `${DEVICE_NAME} parts: ${components}/${WORLDS.length}`}
          </span>
        </div>

        {/* Planet select strip */}
        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-2.5 py-1 font-semibold text-sky-300">
            <Rocket className="h-3 w-3" aria-hidden="true" />
            {`Galaxy ${selectedMeta.world + 1}: ${selectedWorld.name} · Level ${selectedMeta.index}/${LEVELS_PER_WORLD} · ${selectedMeta.id}/${LEVEL_COUNT}`}
          </span>
          <button
            type="button"
            onClick={() => levelStep(-1)}
            disabled={!canSwitch || startLevel <= 1 || !levelUnlocked(progress, startLevel - 1)}
            className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-600 transition hover:border-slate-300 disabled:opacity-40"
          >
            ‹ Prev level
          </button>
          <button
            type="button"
            onClick={() => levelStep(1)}
            disabled={!canSwitch || startLevel >= LEVEL_COUNT || !levelUnlocked(progress, startLevel + 1)}
            className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-600 transition hover:border-slate-300 disabled:opacity-40"
          >
            Next level ›
          </button>
          <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
            <Star className="h-3 w-3" aria-hidden="true" />
            This level: {selectedStars}/3
          </span>
          <span className="text-slate-500">
            Unlocked: {Math.min(progress.maxLevel, LEVEL_COUNT)}/{LEVEL_COUNT}
          </span>
          {selectedMeta.leader && (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
              Commander level
            </span>
          )}
          {selectedMeta.finale && (
            <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">
              Finale
            </span>
          )}
          <div className="mt-1 flex w-full flex-wrap items-center gap-1" role="group" aria-label="Galaxy select">
            {WORLDS.map((w, index) => {
              const first = index * LEVELS_PER_WORLD + 1;
              const unlocked = first <= progress.maxLevel;
              const active = !selectedMeta.finale && index === selectedMeta.world;
              return (
                <button
                  key={w.name}
                  type="button"
                  onClick={() => selectPlanet(index)}
                  disabled={!canSwitch || !unlocked}
                  title={unlocked ? `${w.name}: ${w.tagline}` : "Locked: clear earlier galaxies first"}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-35 ${
                    active
                      ? "border-sky-500 bg-sky-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="inline-block h-2 w-2 rounded-full ring-1 ring-white/50"
                    style={{ background: w.groundTop }}
                  />
                  {index + 1}. {w.name}
                  {progress.components[index] && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => selectLevel(FINALE_LEVEL)}
              disabled={!canSwitch || !levelUnlocked(progress, FINALE_LEVEL)}
              title={levelUnlocked(progress, FINALE_LEVEL) ? "Final Showdown: defeat the Galactic Overlord" : "Locked: clear level 11 first"}
              aria-pressed={selectedMeta.finale}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-35 ${
                selectedMeta.finale
                  ? "border-rose-500 bg-rose-600 text-white"
                  : "border-rose-200 bg-rose-50 text-rose-700 hover:border-rose-300"
              }`}
            >
              {levelUnlocked(progress, FINALE_LEVEL) ? <Rocket className="h-2.5 w-2.5" aria-hidden="true" /> : <Lock className="h-2.5 w-2.5" aria-hidden="true" />}
              Final Showdown
            </button>
          </div>
        </div>

        {/* Run status chips */}
        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span
            className={`rounded-full border px-2.5 py-1 ${
              ui.inRift ? "border-violet-300 bg-violet-50 font-semibold text-violet-800" : "border-slate-200 bg-white text-slate-600"
            }`}
          >
            {ui.inRift
              ? `${runningWorld.name} · Rift sub-level: ${ui.riftName}`
              : `${runningWorld.name} · Level ${ui.levelId}: ${ui.levelName}`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 font-semibold text-sky-800">
            <Flag className="h-3 w-3" aria-hidden="true" />
            {ui.inRift ? "Reach the exit warp" : goalHintFor(ui.levelId)}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-600">
            <Timer className="h-3 w-3" aria-hidden="true" />
            Time left {clockText(ui.timeLeft)}
          </span>
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-600">
            Par {clockText(ui.parTime)}
          </span>
          {ui.shield && (
            <span className="inline-flex items-center gap-1 rounded-full border border-cyan-300 bg-cyan-50 px-2.5 py-1 font-semibold text-cyan-800">
              <Shield className="h-3 w-3" aria-hidden="true" />
              Shield up
            </span>
          )}
          {ui.checkpointReached && (
            <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 font-semibold text-sky-700">
              Checkpoint saved
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-semibold ${
              ui.jetActive
                ? "border-amber-300 bg-amber-50 text-amber-800"
                : "border-cyan-200 bg-cyan-50 text-cyan-800"
            }`}
          >
            <Rocket className="h-3 w-3" aria-hidden="true" />
            {ui.jetActive ? "Jets on" : "Suit jets"} {Math.round(ui.jetFuel * 100)}%
          </span>
          {ui.riftCleared > 0 && (
            <span className="rounded-full border border-cyan-200 bg-cyan-50 px-2.5 py-1 font-semibold text-cyan-800">
              Rifts cleared {ui.riftCleared}
            </span>
          )}
          {padName && (
            <span className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 font-semibold text-violet-700">
              <Gamepad2 className="h-3 w-3" aria-hidden="true" />
              Gamepad ready
            </span>
          )}
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-500">
            Cores {coresFound}/{LEVEL_COUNT}
          </span>
        </div>

        {/* Stage */}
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
            aria-label="Federation Quest game field. Move with A and D or the arrow keys. Jump with Space, W or the up arrow. Press jump again in the air and hold to fly with your suit jets. Fire the blaster with F, X or J. P pauses. Gamepad: stick or D-pad moves, A or B jumps and flies, X fires the blaster, Start pauses. There are four galaxies with three levels each. Every level ends with a boss, and the last level of each galaxy ends with its commander."
            className={
              fullscreen
                ? "block h-auto max-h-screen w-auto max-w-full touch-none outline-none select-none"
                : "block h-auto w-full touch-none outline-none select-none"
            }
          />

          {/* Leader talk overlay: three short steps. */}
          {talking && lc && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-2 sm:p-4">
              <div className="pointer-events-auto max-h-full w-full max-w-lg overflow-y-auto rounded-2xl bg-slate-950/95 px-3 py-3 text-center text-white shadow-2xl ring-1 ring-white/15 backdrop-blur-sm sm:px-6 sm:py-4">
                <p className="text-[10px] font-bold tracking-[0.3em] text-amber-300">
                  {leaderWorld.name.toUpperCase()} · GALAXY COMMANDER
                </p>
                <div className="mt-1 flex items-center justify-center gap-2">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-950"
                    style={{ background: leaderWorld.accent }}
                  >
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div className="text-left">
                    <p className="text-base leading-tight font-semibold sm:text-lg">{leaderWorld.leader.name}</p>
                    <p className="text-[11px] text-white/65">{leaderWorld.leader.title}</p>
                  </div>
                </div>

                {step === 0 && (
                  <>
                    <p className="mt-2 text-[12px] leading-5 text-white/85 sm:text-[13.5px] sm:leading-6">
                      &ldquo;{leaderWorld.leader.greeting}&rdquo;
                    </p>
                    <p className="mt-2 text-[11px] text-sky-300">
                      Level {lc.levelId} clear · {lc.stars}/3 stars · Score {lc.score.toLocaleString()}
                    </p>
                  </>
                )}

                {step === 1 && (
                  <>
                    <p className="mt-2 text-[12px] leading-5 text-white/85 sm:text-[13.5px] sm:leading-6">
                      &ldquo;{leaderWorld.leader.offer}&rdquo;
                    </p>
                    <div
                      className="mx-auto mt-2 flex max-w-sm items-center gap-3 rounded-xl bg-white/5 p-3 text-left ring-1 ring-white/15"
                      style={{ boxShadow: `0 0 26px ${leaderWorld.glow}33` }}
                    >
                      <span
                        aria-hidden="true"
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-950"
                        style={{ background: `linear-gradient(135deg, ${leaderWorld.accent}, ${leaderWorld.glow})` }}
                      >
                        <Zap className="h-6 w-6" />
                      </span>
                      <div>
                        <p className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                          Component {leaderWorldIdx + 1} of {WORLD_COUNT}
                        </p>
                        <p className="text-sm font-semibold">{leaderWorld.component.name}</p>
                        <p className="text-[11.5px] leading-4 text-white/75">{leaderWorld.component.desc}</p>
                      </div>
                    </div>
                  </>
                )}

                {step === 2 && (
                  <>
                    <p className="mt-2 text-[12px] leading-5 text-white/85 sm:text-[13.5px] sm:leading-6">
                      &ldquo;{leaderWorld.leader.reply}&rdquo;
                    </p>
                    <div className="mx-auto mt-2 flex max-w-sm items-center justify-center gap-2 rounded-xl border border-amber-300/40 bg-amber-300/10 px-3 py-2">
                      <Check className="h-4 w-4 text-amber-300" aria-hidden="true" />
                      <p className="text-[12px] font-semibold text-amber-200 sm:text-[13px]">
                        {lc.componentName} added · {DEVICE_NAME} parts {components}/{WORLDS.length}
                      </p>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-4 text-white/70">
                      {components >= WORLDS.length
                        ? `All four parts are here. The ${DEVICE_NAME} is ready. Next stop: the Galactic Overlord.`
                        : lc.nextLevel
                          ? `Next: Level ${lc.nextLevel} · ${leaderWorld.name} is done. Press the button to fly on.`
                          : ""}
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10.5px] sm:grid-cols-4">
                      {[
                        { label: "Clear", value: `+${lc.base.toLocaleString()}` },
                        { label: "Time bonus", value: lc.timeBonus > 0 ? `+${lc.timeBonus.toLocaleString()}` : "—" },
                        { label: "Shard bonus", value: lc.shardBonus > 0 ? `+${lc.shardBonus.toLocaleString()}` : "—" },
                        { label: "Stars", value: `${lc.stars}/3` },
                      ].map((row) => (
                        <div key={row.label} className="rounded-lg bg-white/5 px-1.5 py-1 ring-1 ring-white/10">
                          <p className="text-[9px] font-semibold tracking-wider text-white/70 uppercase">{row.label}</p>
                          <p className="font-semibold text-white">{row.value}</p>
                        </div>
                      ))}
                    </div>
                    {(bankInfo?.newBestScore || bankInfo?.newBestTime || (bankInfo?.achievements.length ?? 0) > 0) && (
                      <p className="mt-1.5 text-[11px] font-semibold text-amber-300">
                        {bankInfo?.newBestScore ? "New best score! " : ""}
                        {bankInfo?.newBestTime ? "New best time! " : ""}
                        {bankInfo?.achievements.length ? `Achievement: ${bankInfo.achievements.join(", ")}.` : ""}
                      </p>
                    )}
                  </>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:mt-4">
                  <button type="button" onClick={handlePrimary} className="btn-primary hidden sm:inline-flex">
                    {action}
                  </button>
                  {step > 0 && (
                    <button
                      type="button"
                      onClick={() => setLeaderStep((s) => Math.max(0, (s ?? 0) - 1))}
                      className="hidden rounded-full border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/80 transition hover:bg-white/10 sm:inline-flex"
                    >
                      ‹ Back
                    </button>
                  )}
                </div>
                <p className="mt-1 text-[10px] text-white/55">Step {step + 1} of 3</p>
              </div>
            </div>
          )}

          {/* Ready, paused, normal clear, victory and game-over overlays. */}
          {showOverlay && !talking && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-2 sm:p-4">
              <div
                className={`pointer-events-auto max-h-full w-full overflow-y-auto rounded-2xl bg-slate-950/95 px-3 py-2.5 text-center text-white shadow-2xl ring-1 ring-white/15 backdrop-blur-sm sm:px-6 sm:py-4 ${
                  ui.status === "paused" ? "max-w-xl" : "max-w-lg"
                }`}
              >
                {ui.status === "ready" && (
                  <>
                    <p className="text-[10px] font-bold tracking-[0.35em] text-amber-300">FEDERATION QUEST</p>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">
                      {selectedMeta.finale ? `Level 12 · ${selectedMeta.name}` : `Level ${startLevel}: ${selectedMeta.name}`}
                    </p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:text-[13px] sm:leading-6">
                      {selectedMeta.finale
                        ? `${selectedMeta.about} Defeat the Galactic Overlord in all 3 phases to save Earth.`
                        : `${selectedMeta.about} Galaxy ${selectedMeta.world + 1}: ${selectedWorld.name}.`}
                    </p>
                    {selectedMeta.leader && (
                      <p className="mt-1 text-[11px] leading-4 font-semibold text-amber-200 sm:text-[11.5px]">
                        Commander: {selectedWorld.leader.name}, {selectedWorld.leader.title.toLowerCase()}. Component: {selectedWorld.component.name}.
                      </p>
                    )}
                    <div className="mt-2 grid grid-cols-1 gap-x-3 gap-y-0.5 rounded-xl bg-white/5 px-2.5 py-1.5 text-left text-[10px] leading-4 text-white/80 ring-1 ring-white/10 sm:grid-cols-2 sm:px-3 sm:py-2 sm:text-[11px]">
                      <p>
                        <span className="font-bold text-amber-300">◆</span> Shards: +100 points each
                      </p>
                      <p>
                        <span className="font-bold text-fuchsia-300">✦</span> Hidden Stellar Core: +750 points
                      </p>
                      <p>
                        <span className="font-bold text-cyan-300">⬡</span> Pickups: weapons, shields, lives and Nova Bombs
                      </p>
                      <p>
                        <span className="font-bold text-sky-300">⚑</span>{" "}
                        {selectedMeta.finale ? "Defeat the Galactic Overlord" : `Defeat ${selectedMeta.boss}`}
                      </p>
                      <p>
                        <span className="font-bold text-violet-300">◎</span> Space warp: touch it to enter a rift sub-level
                      </p>
                      <p>
                        <span className="font-bold text-orange-300">☄</span> Falling asteroid: dodge it or shoot it
                      </p>
                    </div>
                    <p className="mt-1.5 text-[10.5px] leading-4 font-semibold text-amber-200 sm:text-[11.5px]">
                      Hold Jump to jump high. Press Jump again in the air and hold to fly with your suit jets. Hold Blaster to fire. Wait for beams to dim, shoot down boss orbs, and stomp normal enemies. Do not stomp Spike Mines.
                    </p>
                    <p className="mt-1 text-[10.5px] text-white/70 sm:text-[11.5px]">
                      Par time {clockText(selectedMeta.parTime)} · Time limit {clockText(ui.timeLimit)} · {ui.lives} lives
                      {best > 0 ? ` · Best ${best.toLocaleString()}` : ""}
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

                {ui.status === "clear" && lc && !lc.leader && (
                  <>
                    <p className="text-[10px] font-bold tracking-[0.35em] text-amber-300">
                      LEVEL {lc.levelId} · {lc.levelName.toUpperCase()}
                    </p>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">Beacon reached!</p>
                    <div className="mt-1 flex items-center justify-center">
                      <Stars count={lc.stars} />
                    </div>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:text-[13px] sm:leading-6">
                      Time {timeText(lc.time)} (par {clockText(levelMeta(lc.levelId).parTime)}) · Score {lc.score.toLocaleString()} · Shards{" "}
                      {lc.shards}/{lc.shardTotal}
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10.5px] sm:grid-cols-4">
                      {[
                        { label: "Clear", value: `+${lc.base.toLocaleString()}` },
                        { label: "Time bonus", value: lc.timeBonus > 0 ? `+${lc.timeBonus.toLocaleString()}` : "—" },
                        { label: "Shard bonus", value: lc.shardBonus > 0 ? `+${lc.shardBonus.toLocaleString()}` : "—" },
                        { label: "Stellar Core", value: lc.core ? "Found ✦" : "Not found" },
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
                      {lc.shardGoal ? "" : "Collect 70% of shards for the shard star. "}
                      {lc.nextLevel ? `Next: Level ${lc.nextLevel} · ${levelMeta(lc.nextLevel).name}.` : ""}
                    </p>
                  </>
                )}

                {ui.status === "victory" && lc && (
                  <>
                    <p className="text-[10px] font-bold tracking-[0.35em] text-amber-300">FEDERATION QUEST</p>
                    <p className="text-2xl font-black tracking-tight text-amber-300 drop-shadow sm:text-3xl">GALAXY SAVED!</p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/85 sm:text-[13px] sm:leading-6">
                      Nova beat the Galactic Overlord in all 3 phases. The armada is broken, all four parts of the {DEVICE_NAME} are joined, and Earth is safe.
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10.5px] sm:grid-cols-4">
                      {[
                        { label: "Final score", value: lc.score.toLocaleString() },
                        { label: "Stars", value: `${starsTotal}/${TOTAL_STARS}` },
                        { label: "Components", value: `${components}/${WORLDS.length}` },
                        { label: "Stellar Cores", value: `${coresFound}/${LEVEL_COUNT}` },
                      ].map((row) => (
                        <div key={row.label} className="rounded-lg bg-white/5 px-1.5 py-1 ring-1 ring-white/10">
                          <p className="text-[9px] font-semibold tracking-wider text-white/70 uppercase">{row.label}</p>
                          <p className="font-semibold text-white">{row.value}</p>
                        </div>
                      ))}
                    </div>
                    {(bankInfo?.newBestScore || (bankInfo?.achievements.length ?? 0) > 0) && (
                      <p className="mt-1.5 text-[11px] font-semibold text-amber-300">
                        {bankInfo?.newBestScore ? "New best score! " : ""}
                        {bankInfo?.achievements.length ? `Achievement: ${bankInfo.achievements.join(", ")}.` : ""}
                      </p>
                    )}
                  </>
                )}

                {ui.status === "game-over" && (
                  <>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">Out of lives</p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/80 sm:text-[13px] sm:leading-6">
                      {ui.failReason ? `${ui.failReason}. ` : ""}
                      Level {ui.levelId} · {ui.levelName} · Score {ui.score.toLocaleString()} · Shards {ui.shards}/{ui.shardTotal}
                    </p>
                    <p className="mt-1 text-[11.5px] text-sky-300">
                      Tip: hold Jump for full height. Shoot Spike Mines and Hoppers from a safe spot. A shield blocks one hit.
                    </p>
                  </>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:mt-4">
                  <button type="button" onClick={handlePrimary} className="btn-primary hidden sm:inline-flex">
                    {action}
                  </button>
                  {(ui.status === "paused" || ui.status === "game-over") && (
                    <button
                      type="button"
                      onClick={() => startFresh(ui.levelId)}
                      className="hidden rounded-full border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/80 transition hover:bg-white/10 sm:inline-flex"
                    >
                      Restart level
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* On phones the main action sits below the stage. */}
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
            className="inline-flex flex-1 touch-none items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 transition select-none hover:border-slate-300 active:scale-[0.97] active:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Left
          </button>
          <button
            type="button"
            aria-label="Fire blaster"
            onPointerDown={(event) => touchDown("shoot", event)}
            onPointerUp={() => touchUp("shoot")}
            onPointerCancel={() => touchUp("shoot")}
            onLostPointerCapture={() => touchUp("shoot")}
            onContextMenu={(event) => event.preventDefault()}
            className="inline-flex flex-1 touch-none items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm font-semibold text-amber-800 transition select-none hover:bg-amber-100 active:scale-[0.97]"
          >
            <Zap className="h-4 w-4" aria-hidden="true" />
            Blaster
          </button>
          <button
            type="button"
            aria-label="Jump or fly: tap to jump, tap again in the air and hold to fly"
            onPointerDown={(event) => touchDown("jump", event)}
            onPointerUp={() => touchUp("jump")}
            onPointerCancel={() => touchUp("jump")}
            onLostPointerCapture={() => touchUp("jump")}
            onContextMenu={(event) => event.preventDefault()}
            className="inline-flex flex-[1.5] touch-none items-center justify-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3 py-2.5 text-sm font-semibold text-sky-800 transition select-none hover:bg-sky-100 active:scale-[0.97]"
          >
            <Rocket className="h-4 w-4" aria-hidden="true" />
            Jump / Fly
          </button>
          <button
            type="button"
            aria-label="Move right"
            onPointerDown={(event) => touchDown("right", event)}
            onPointerUp={() => touchUp("right")}
            onPointerCancel={() => touchUp("right")}
            onLostPointerCapture={() => touchUp("right")}
            onContextMenu={(event) => event.preventDefault()}
            className="inline-flex flex-1 touch-none items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 transition select-none hover:border-slate-300 active:scale-[0.97] active:bg-slate-100"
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

        {/* Panel: Planets, Nova Lance, Profile, Guide */}
        {panelOpen && (
          <div ref={panelRef} className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "planets", label: "Galaxies" },
                  { id: "lance", label: "Nova Lance" },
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
                <Zap className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                {components}/{WORLDS.length} parts
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
                <Sparkles className="h-3.5 w-3.5 text-fuchsia-500" aria-hidden="true" />
                {coresFound}/{LEVEL_COUNT} cores
              </span>
            </div>

            {panelTab === "planets" && (
              <div className="space-y-3">
                {!canSwitch && (
                  <p className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] font-semibold text-sky-800">
                    Pause or finish the run to pick another level.
                  </p>
                )}
                <div className="grid gap-2 sm:grid-cols-2">
                  {summaries.map((s) => {
                    const w = WORLDS[s.world];
                    return (
                      <div
                        key={s.world}
                        className={`rounded-xl border bg-white p-2.5 ${
                          !selectedMeta.finale && selectedMeta.world === s.world ? "border-sky-400 ring-1 ring-sky-300" : "border-slate-200"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                              Galaxy {s.world + 1} · {w.leader.title}
                            </p>
                            <p className="text-sm font-semibold text-slate-900">{w.name}</p>
                            <p className="text-[11px] leading-4 text-slate-500">{w.tagline}</p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold ${
                              s.componentOwned ? "bg-emerald-100 text-emerald-700" : s.unlocked ? "bg-slate-100 text-slate-500" : "bg-slate-100 text-slate-400"
                            }`}
                          >
                            {s.componentOwned ? "PART ✓" : s.unlocked ? "OPEN" : "LOCKED"}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-4 text-slate-600">
                          Commander: {w.leader.name}. Component: <span className="font-semibold text-slate-800">{w.component.name}</span>.
                        </p>
                        <p className="text-[10.5px] text-slate-500">
                          {s.levelsCleared}/{LEVELS_PER_WORLD} cleared · {s.stars}/{s.maxStars} stars
                        </p>
                        <div className="mt-1.5 grid grid-cols-3 gap-1">
                          {Array.from({ length: LEVELS_PER_WORLD }, (_, li) => {
                            const id = s.world * LEVELS_PER_WORLD + li + 1;
                            const meta = levelMeta(id);
                            const unlocked = levelUnlocked(progress, id);
                            const cleared = progress.cleared[id - 1];
                            const stars = progress.stars[id - 1] ?? 0;
                            const selected = startLevel === id;
                            const hasCore = progress.cores[id - 1] === 1;
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() => selectLevel(id)}
                                disabled={!canSwitch || !unlocked}
                                aria-pressed={selected}
                                title={unlocked ? `${meta.name}${meta.leader ? " (Commander level)" : ` · Boss: ${meta.boss}`}` : "Locked"}
                                className={`rounded-lg border px-1 py-1 text-center transition disabled:cursor-not-allowed ${
                                  selected
                                    ? "border-sky-400 bg-sky-50 ring-1 ring-sky-300"
                                    : unlocked
                                      ? "border-slate-200 bg-slate-50 hover:border-slate-300"
                                      : "border-slate-200 bg-slate-100/70 opacity-60"
                                }`}
                              >
                                <span className="block text-[11px] font-bold text-slate-800">{li + 1}</span>
                                {unlocked ? (
                                  <>
                                    <PanelStars count={stars} />
                                    <span className={`block text-[8px] leading-3 font-semibold ${hasCore ? "text-fuchsia-600" : "text-slate-300"}`}>
                                      ✦
                                    </span>
                                  </>
                                ) : (
                                  <Lock className="mx-auto mt-0.5 h-3 w-3 text-slate-400" aria-hidden="true" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div>
                  <p className="mb-1.5 text-sm font-semibold text-slate-900">Final Showdown · Level 12</p>
                  <button
                    type="button"
                    onClick={() => selectLevel(FINALE_LEVEL)}
                    disabled={!canSwitch || !levelUnlocked(progress, FINALE_LEVEL)}
                    aria-pressed={selectedMeta.finale}
                    className={`w-full rounded-xl border p-2.5 text-left transition disabled:cursor-not-allowed ${
                      selectedMeta.finale
                        ? "border-rose-400 bg-white ring-1 ring-rose-300"
                        : unlockedFinale(progress)
                          ? "border-rose-200 bg-white hover:border-rose-300"
                          : "border-slate-200 bg-slate-100/70 opacity-70"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">Level 12 · Final Showdown</p>
                      {unlockedFinale(progress) ? (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[9px] font-bold text-rose-700">FINALE OPEN</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-[9px] font-bold text-slate-600">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          CLEAR LEVEL 11 FIRST
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-4 text-slate-600">
                      {levelUnlocked(progress, FINALE_LEVEL)
                        ? "The fleet is broken. Face the Galactic Overlord in its mothership."
                        : `Clear level 11 to open the final showdown. You have cleared ${clearedPlanetLevels(progress)} of 11 levels.`}
                    </p>
                    {progress.earthSaved && (
                      <p className="mt-1 text-[11px] font-semibold text-emerald-700">Earth is saved. Play it again any time.</p>
                    )}
                  </button>
                </div>
              </div>
            )}

            {panelTab === "lance" && (
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-200 bg-slate-950 p-3 text-white">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-bold tracking-[0.25em] text-amber-300">THE NOVA LANCE</p>
                      <p className="text-sm font-semibold">
                        {components >= WORLDS.length
                          ? "All four parts are joined. The device is ready."
                          : `Parts collected: ${components} of ${WORLDS.length}.`}
                      </p>
                    </div>
                    <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-amber-300">
                      {components}/{WORLDS.length}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full bg-linear-to-r from-cyan-400 via-amber-300 to-fuchsia-400"
                      style={{ width: `${(components / WORLDS.length) * 100}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] leading-4 text-white/75">
                    Each galaxy commander gives one component when you beat the last level of that galaxy. With all four parts, the {DEVICE_NAME} is complete and ready for the final battle.
                  </p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {WORLDS.map((w, index) => {
                    const owned = progress.components[index] === true;
                    const id = index * LEVELS_PER_WORLD + LEVELS_PER_WORLD;
                    return (
                      <div
                        key={w.component.name}
                        className={`rounded-xl border bg-white p-2.5 ${owned ? "border-emerald-300 bg-emerald-50/40" : "border-slate-200"}`}
                      >
                        <div className="flex items-start gap-2.5">
                          <span
                            aria-hidden="true"
                            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${owned ? "text-slate-950" : "bg-slate-100 text-slate-400"}`}
                            style={owned ? { background: `linear-gradient(135deg, ${w.accent}, ${w.glow})` } : undefined}
                          >
                            {owned ? <Zap className="h-4.5 w-4.5" /> : <Lock className="h-4 w-4" />}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                              Part {index + 1} · {w.name}
                            </p>
                            <p className="text-sm font-semibold text-slate-900">{w.component.name}</p>
                            <p className="text-[11px] leading-4 text-slate-600">{owned ? w.component.desc : `Ask ${w.leader.name} on level ${id}. ${w.component.desc}`}</p>
                          </div>
                          {owned && (
                            <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-600 px-2 py-0.5 text-[9px] font-bold text-white">
                              <Check className="h-2.5 w-2.5" aria-hidden="true" />
                              OWNED
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {panelTab === "profile" && (
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Federation Quest profile</p>
                      <p className="text-[11px] text-slate-500">
                        {clearedPlanetLevels(progress)} of {PLANET_LEVELS} levels cleared. {starsTotal} of {TOTAL_STARS} stars earned.
                      </p>
                    </div>
                    <span className="rounded-full bg-slate-900 px-3 py-1 text-[11px] font-semibold text-sky-300">
                      {components}/{WORLDS.length} parts
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-linear-to-r from-sky-400 to-fuchsia-400"
                      style={{ width: `${Math.max(0, Math.min(100, (starsTotal / TOTAL_STARS) * 100))}%` }}
                    />
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-linear-to-r from-amber-400 to-emerald-400"
                      style={{ width: `${(components / WORLDS.length) * 100}%` }}
                    />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                    {[
                      { label: "Levels cleared", value: `${clearedPlanetLevels(progress)}/${PLANET_LEVELS}` },
                      { label: "Levels unlocked", value: `${Math.min(progress.maxLevel, LEVEL_COUNT)}/${LEVEL_COUNT}` },
                      { label: "Stars", value: `${starsTotal}/${TOTAL_STARS}` },
                      { label: "Components", value: `${components}/${WORLDS.length}` },
                      { label: "Stellar Cores", value: `${coresFound}/${LEVEL_COUNT}` },
                      { label: "Shards collected", value: progress.shards.toLocaleString() },
                      { label: "Enemies stopped", value: progress.enemiesDefeated.toLocaleString() },
                      { label: "Runs played", value: progress.runs.toLocaleString() },
                      { label: "Total score", value: progress.totalScore.toLocaleString() },
                      { label: "Earth", value: progress.earthSaved ? "Saved ✓" : "At risk" },
                    ].map((row) => (
                      <div key={row.label} className="rounded-lg bg-slate-50 px-2 py-1.5 ring-1 ring-slate-100">
                        <p className="text-[9px] font-semibold tracking-wider text-slate-500 uppercase">{row.label}</p>
                        <p className="font-semibold text-slate-900">{row.value}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Galaxies · {components} of {WORLDS.length} commanders met
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                    {summaries.map((s) => (
                      <div key={s.world} className="rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200">
                        <p className="text-[9px] font-semibold tracking-wider text-slate-500 uppercase">Galaxy {s.world + 1}</p>
                        <p className="font-semibold text-slate-900">{s.name}</p>
                        <p className="text-[10px] text-slate-500">
                          {s.levelsCleared}/{LEVELS_PER_WORLD} cleared · {s.stars}/{s.maxStars} stars
                        </p>
                        <p className={`text-[10px] ${s.componentOwned ? "font-semibold text-emerald-700" : "text-slate-400"}`}>
                          {s.componentOwned ? `Part: ${s.component}` : "Part not collected"}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Achievements · {achievements.filter((a) => a.earned).length}/{achievements.length}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {achievements.map(({ def, earned }) => (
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
          Desktop: A/D or arrows move, Space/W/Up/Z/K jump (hold for height, press again in the air to fly with your suit jets), F/X/J blaster, P or Esc pause, Space or Enter continues. Gamepad: stick or D-pad moves, A or B jumps and flies, X fires, Start pauses. Phone: use Left, Blaster, Jump / Fly and Right below the game. Progress, stars, components and cores save in this browser.{" "}
          <span className="inline-flex items-center gap-1">
            <Lock className="h-3 w-3" aria-hidden="true" /> No account needed.
          </span>
        </p>
      </div>
    </div>
  );
}

function unlockedFinale(p: Progress): boolean {
  return levelUnlocked(p, FINALE_LEVEL);
}
