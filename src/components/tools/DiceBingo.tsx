"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import Link from "next/link";
import { formatResetCountdown, msToNextEasternDay } from "@/lib/daily-date";
import { markDailyResult } from "@/lib/daily-status";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  Copy,
  Crown,
  Dices,
  Eye,
  Loader2,
  LogIn,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { CHARACTERS, characterById } from "@/lib/characters";
import {
  AVATARS,
  CARD_THEMES,
  DEFAULT_SETTINGS,
  DICE_STYLES,
  DAILY_RUN_FOR_BONUS,
  MAX_MATCH_WINS,
  achievementById,
  addWinToProgress,
  canPlayDaily,
  cardTheme as themeFor,
  cleanDiceProgress,
  createDailyGame,
  dailyKey,
  dailyResult,
  dailyRollRng,
  dailyRunNow,
  MAX_PLAYERS,
  PLAYER_COUNT_OPTIONS,
  applyDiceAction,
  availableNumbers,
  avatarFor,
  cleanSettings,
  computerAction,
  createComputerGame,
  createLocalGame,
  diceStyle as styleFor,
  diceUnlocked,
  nextDiceUnlock,
  patternName,
  patternRule,
  playPattern,
  powerUpsOn,
  themeUnlocked,
  tournamentChampions,
  unlockedDiceCount,
  unlockedThemeCount,
  type CardTheme,
  type DiceBingoAction,
  type DiceBingoRoomView,
  type DiceBingoSettings,
  type DiceBingoState,
  type DiceStyle,
  type DiceProgress,
  type DiceWinKind,
  type PowerUps,
} from "@/lib/dicebingo/engine";
import { playDiceSound, type DiceBingoSound } from "@/lib/dicebingo/sound";
import {
  Avatar,
  BingoCard,
  BTN_CYAN,
  BTN_GHOST,
  BTN_PRIMARY,
  BTN_SECONDARY,
  Confetti,
  CopyButton,
  DiceLocker,
  LoadingCard,
  PANEL,
  PatternTracker,
  PipDie,
  PlayerChip,
  SettingsPanel,
  TurnTimerChip,
  cx,
  accentFor,
} from "./dicebingo/ui";

export type DiceBingoViewer = { name: string } | null;

type Screen =
  | "menu"
  | "local-setup"
  | "computer-setup"
  | "how"
  | "create"
  | "join"
  | "room"
  | "local-game";

type UiPlayer = {
  id: string;
  name: string;
  avatar: number;
  isHost: boolean;
  ready?: boolean;
  markedCount: number;
  rerolls: number;
  wins: number;
  points?: number;
  dice?: string;
  title?: string;
  isWinner: boolean;
  computer?: boolean;
  characterId?: string;
  /** Cards are sent for local games only, so every card can show at once. */
  card?: number[];
  marked?: number[];
};

type JoinResponse = { code?: string; error?: string };
type RoomResponse = {
  room?: DiceBingoRoomView;
  progress?: DiceProgress | null;
  error?: string;
};
type ProgressResponse = { progress?: DiceProgress; error?: string };

const SOUND_KEY = "tt-dice-bingo-sound";
const SETTINGS_KEY = "tt-dice-bingo-settings-v1";
const ROOM_POLL_MS = 1200;
const CODE_PATTERN = /^[a-z0-9]{6}$/;
/* How long the "now playing" card stays on screen before a turn starts. */
const HANDOFF_MS = 2200;
/* How long the computer waits before each move, so people can follow it. */
const COMPUTER_DELAY_MS = 1100;
const OPPONENT_COUNTS = Array.from({ length: MAX_PLAYERS - 1 }, (_, index) => index + 1);
const GUEST_KEY = "tt-dice-bingo-guest-v1";
/* Older guest saves kept wins and dice in two keys. They are read once and then removed. */
const OLD_WINS_KEY = "tt-dice-bingo-wins-v1";
const OLD_DICE_KEY = "tt-dice-bingo-dice-v1";

type GuestSave = { progress: DiceProgress; token: string };

/** The guest's progress in this browser. The token makes a merge add it only once. */
function readGuest(): GuestSave | null {
  try {
    const raw = window.localStorage.getItem(GUEST_KEY);
    if (raw) {
      const data = JSON.parse(raw) as { progress?: unknown; token?: unknown } | null;
      return {
        progress: cleanDiceProgress(data?.progress),
        token: typeof data?.token === "string" ? data.token : "",
      };
    }
    const wins = Math.floor(Number(window.localStorage.getItem(OLD_WINS_KEY)));
    if (!Number.isFinite(wins) || wins <= 0) return null;
    return {
      progress: cleanDiceProgress({ wins, dice: window.localStorage.getItem(OLD_DICE_KEY) ?? "" }),
      token: "",
    };
  } catch {
    return null;
  }
}

/** Toast text for a finished daily challenge. */
function dailyNotice(won: boolean, run: number, bonus: number): { title: string; lines: string[] } {
  const next = `Next daily challenge in ${formatResetCountdown(msToNextEasternDay())} (midnight Eastern time).`;
  if (!won) return { title: "Daily challenge done", lines: ["Come back tomorrow for a new game.", next] };
  const lines = [`${run}-day run`];
  if (bonus > 0) lines.push(`+${bonus} bonus ${bonus === 1 ? "win" : "wins"}`);
  lines.push(next);
  return { title: "Daily challenge won!", lines };
}

function writeGuest(save: GuestSave | null) {
  try {
    if (save) window.localStorage.setItem(GUEST_KEY, JSON.stringify(save));
    else window.localStorage.removeItem(GUEST_KEY);
    window.localStorage.removeItem(OLD_WINS_KEY);
    window.localStorage.removeItem(OLD_DICE_KEY);
  } catch {
    /* Browser storage is a convenience only. */
  }
}

function newToken(): string {
  return window.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

const SAMPLE_CARD = [
  1, 6, 16, 61, 5,
  2, 3, 4, 11, 22,
  33, 44, 0, 55, 66,
  12, 21, 13, 31, 14,
  41, 15, 51, 23, 32,
];

const DEFAULT_NAMES = [
  "Player 1",
  "Player 2",
  "Player 3",
  "Player 4",
  "Player 5",
  "Player 6",
  "Player 7",
  "Player 8",
];

const GLOBAL_CSS = `
/* The game is always dark. The site dark theme remaps --color-white to a
   dark ink, so restore the light palette inside this game only. */
.db-root {
  --color-white: #ffffff;
  isolation: isolate;
}
.db-die {
  position: relative;
  display: grid;
  place-items: center;
  border-radius: 24%;
  transform-style: preserve-3d;
  box-shadow: inset 0 3px 2px rgba(255,255,255,0.5), inset 0 -7px 10px rgba(0,0,0,0.28), 0 10px 18px rgba(0,0,0,0.35);
  border: 1px solid rgba(255,255,255,0.35);
}
.db-die-one { background: linear-gradient(145deg, #fda4af 0%, #fb7185 35%, #e11d48 100%); }
.db-die-two { background: linear-gradient(145deg, #fde68a 0%, #fbbf24 38%, #f97316 100%); }
.db-die-three { background: linear-gradient(145deg, #a5f3fc 0%, #38bdf8 40%, #6366f1 100%); }
.db-die-face {
  display: grid;
  width: 100%;
  height: 100%;
  grid-template-columns: repeat(3, 1fr);
  grid-template-rows: repeat(3, 1fr);
  padding: 14%;
  gap: 2%;
}
.db-pip {
  width: 76%;
  aspect-ratio: 1;
  align-self: center;
  justify-self: center;
  border-radius: 999px;
  background: radial-gradient(circle at 35% 28%, #ffffff 0%, #fff7ed 55%, #fde68a 100%);
  box-shadow: inset 0 -2px 3px rgba(0,0,0,0.25), 0 1px 2px rgba(0,0,0,0.3);
}
.db-die-roll { animation: dbRoll 0.6s cubic-bezier(0.2, 0.9, 0.3, 1.15) both; }
@keyframes dbRoll {
  0% { transform: rotate(0deg) scale(0.6) translateY(-14px); }
  45% { transform: rotate(200deg) scale(1.13) translateY(-5px); }
  100% { transform: rotate(360deg) scale(1) translateY(0); }
}
.db-cell { transition: transform 0.14s ease, box-shadow 0.18s ease, background 0.18s ease; }
.db-cell-ready { animation: dbPulse 1.15s ease-in-out infinite; cursor: pointer; }
@keyframes dbPulse {
  0%, 100% { transform: scale(1); box-shadow: 0 0 0 2px #ffffff, 0 0 0 5px var(--accent, #fbbf24), 0 0 20px var(--accent, #fbbf24); }
  50% { transform: scale(1.06); box-shadow: 0 0 0 2px #ffffff, 0 0 0 8px var(--accent, #fbbf24), 0 0 32px var(--accent, #fbbf24); }
}
.db-cell-win { animation: dbWin 0.8s ease-in-out infinite alternate; z-index: 3; }
@keyframes dbWin {
  from { transform: scale(1); }
  to { transform: scale(1.07); }
}
.db-confetti {
  position: absolute;
  top: -12vh;
  border-radius: 2px;
  animation: dbFall linear infinite;
  opacity: 0.95;
}
@keyframes dbFall {
  0% { transform: translate3d(0, -12vh, 0) rotate(0deg); opacity: 1; }
  100% { transform: translate3d(var(--drift, 0px), 118vh, 0) rotate(780deg); opacity: 0.85; }
}
.db-pop { animation: dbPop 0.28s ease-out both; }
@keyframes dbPop {
  0% { transform: scale(0.94) translateY(6px); opacity: 0.4; }
  100% { transform: scale(1) translateY(0); opacity: 1; }
}
.db-handoff { animation: dbHandoffIn 0.42s cubic-bezier(0.2, 0.9, 0.3, 1.12) both; }
@keyframes dbHandoffIn {
  0% { transform: translateX(-56px) scale(0.94); opacity: 0; }
  100% { transform: translateX(0) scale(1); opacity: 1; }
}
.db-float { animation: dbFloat 4.5s ease-in-out infinite; }
@keyframes dbFloat {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-9px); }
}
.db-scroll::-webkit-scrollbar { width: 6px; height: 6px; }
.db-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.18); border-radius: 999px; }
@media (prefers-reduced-motion: reduce) {
  .db-die-roll, .db-cell-ready, .db-cell-win, .db-pop, .db-float, .db-handoff { animation: none !important; }
  .db-confetti { display: none !important; }
  .db-cell-ready { outline: 3px solid var(--accent, #fbbf24); outline-offset: 2px; }
}
`;

/* ------------------------------------------------------------------ */
/* Small shared pieces                                                 */
/* ------------------------------------------------------------------ */

function AvatarPicker({
  value,
  onChange,
  disabled = false,
}: {
  value: number;
  onChange: (index: number) => void;
  disabled?: boolean;
}) {
  const selected = avatarFor(value);
  return (
    <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-8">
      {AVATARS.map((_, index) => (
        <button
          key={index}
          type="button"
          onClick={() => onChange(index)}
          disabled={disabled}
          aria-label={`Avatar ${index + 1}: ${AVATARS[index]}`}
          aria-pressed={selected === index}
          className={cx(
            "flex items-center justify-center rounded-2xl border p-1.5 transition disabled:cursor-not-allowed disabled:opacity-50",
            selected === index
              ? "border-amber-300 bg-amber-300/15 shadow-[0_0_16px_rgba(252,211,77,0.25)]"
              : "border-white/10 bg-white/[0.04] hover:bg-white/10"
          )}
        >
          <Avatar avatar={index} size="md" />
        </button>
      ))}
    </div>
  );
}

function BackButton({ onClick, label = "Back" }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} className={BTN_GHOST}>
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      {label}
    </button>
  );
}

function SignInGate({
  title,
  note,
  nextPath,
}: {
  title: string;
  note: string;
  nextPath: string;
}) {
  const next = `/login?next=${encodeURIComponent(nextPath)}`;
  const register = `/register?next=${encodeURIComponent(nextPath)}`;
  return (
    <div className={cx(PANEL, "db-pop mx-auto max-w-lg p-6 text-center sm:p-8")}>
      <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-cyan-300/15 text-cyan-200 ring-1 ring-cyan-300/30">
        <Users className="h-7 w-7" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-xl font-black text-white">{title}</h1>
      <p className="mx-auto mt-2 max-w-sm text-[12.5px] leading-5 text-white/60">{note}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Link href={next} className={BTN_PRIMARY}>
          <LogIn className="h-4 w-4" aria-hidden="true" />
          Sign in
        </Link>
        <Link href={register} className={BTN_SECONDARY}>
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Create a free account
        </Link>
      </div>
      <p className="mt-4 text-[11px] text-white/45">
        Online rooms use your TryTools name and avatar. Pass-and-play on this device needs no account.
      </p>
    </div>
  );
}

/** Y position of an element in the page, without any CSS transform. */
function pageTop(el: HTMLElement): number {
  let y = 0;
  let node: HTMLElement | null = el;
  while (node) {
    y += node.offsetTop;
    node = node.offsetParent instanceof HTMLElement ? node.offsetParent : null;
  }
  return y;
}

/* ------------------------------------------------------------------ */
/* Game table                                                          */
/* ------------------------------------------------------------------ */

type GamePanelProps = {
  mode: "local" | "online" | "computer";
  code?: string;
  status: "lobby" | "playing" | "finished";
  round: number;
  /** Round number inside the current tournament, or 0 outside one. */
  tournamentRound: number;
  settings: DiceBingoSettings;
  players: UiPlayer[];
  viewerId: string | null;
  activePlayerId: string;
  activePlayerName: string;
  phase: "roll" | "reroll" | "mark";
  dice: number[];
  available: number[];
  bonusRoll: boolean;
  card: number[];
  marked: number[];
  powerUps: PowerUps;
  winnerId: string;
  winnerName: string;
  winningCells: number[];
  winningPattern: string;
  winningCard: number[] | null;
  winningMarked: number[];
  result: string;
  log: { id: number; text: string; at: number }[];
  rematchCount: number;
  rematchVoted: boolean;
  isHost: boolean;
  busy: boolean;
  note: string;
  turnStartedAt: number;
  serverNow?: number;
  copiedCode: boolean;
  copiedLink: boolean;
  onCopyCode: () => void;
  onCopyLink: () => void;
  onRoll: () => void;
  onReroll: () => void;
  onPass: () => void;
  onMark: (cell: number) => void;
  onWild: (cell: number) => void;
  onRematchVote: () => void;
  onPlayAgain: () => void;
  onBackLobby?: () => void;
  onBackSetup?: () => void;
  onBackMenu: () => void;
  onLeaveRoom?: () => void;
  /** The daily challenge: one try against one rival. */
  daily?: boolean;
  /** Result text shown in the daily challenge result. */
  dailyNote?: string;
  /** Games won, for the dice and card theme unlocks. */
  wins: number;
  diceStyle: DiceStyle;
  cardTheme: CardTheme;
  onOpenDice: () => void;
  /** Show a sign-in link to guests. */
  signIn?: boolean;
};

function GamePanel({
  mode,
  code,
  status,
  round,
  tournamentRound,
  settings,
  players,
  viewerId,
  activePlayerId,
  activePlayerName,
  phase,
  dice,
  available,
  bonusRoll,
  card,
  marked,
  powerUps,
  winnerId,
  winnerName,
  winningCells,
  winningPattern,
  winningCard,
  winningMarked,
  result,
  log,
  rematchCount,
  rematchVoted,
  isHost,
  busy,
  note,
  turnStartedAt,
  serverNow,
  copiedCode,
  copiedLink,
  onCopyCode,
  onCopyLink,
  onRoll,
  onReroll,
  onPass,
  onMark,
  onWild,
  onRematchVote,
  onPlayAgain,
  onBackLobby,
  onBackSetup,
  onBackMenu,
  onLeaveRoom,
  daily = false,
  dailyNote = "",
  wins,
  diceStyle,
  cardTheme,
  onOpenDice,
  signIn = false,
}: GamePanelProps) {
  const [wildMode, setWildMode] = useState(false);
  const [winnerClosed, setWinnerClosed] = useState(false);
  const [handoff, setHandoff] = useState<UiPlayer | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  const receivedAtRef = useRef(Date.now());
  const lastTurnKeyRef = useRef("");
  const tableTopRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const playing = status === "playing";
  const online = mode === "online";
  const computer = mode === "computer";
  /* In a computer game the viewer is the one person, so a computer turn is not your turn. */
  const isMyTurn = viewerId === activePlayerId;
  const myTurn = playing && isMyTurn && !handoff;
  const active = players.find((player) => player.id === activePlayerId) ?? players[0];
  const me = players.find((player) => player.id === viewerId) ?? active;
  const accent = accentFor(me?.avatar ?? 0);
  const winner = players.find((player) => player.id === winnerId) ?? null;
  const winnerAccent = accentFor(winner?.avatar ?? 0);
  const showWinner = status === "finished" && !winnerClosed;
  const bestOf = settings.bestOf;
  const tournament = settings.tournament;
  const pattern = playPattern(settings);
  const matchDecided = bestOf && players.some((player) => player.wins >= MAX_MATCH_WINS);
  const tournamentOver =
    tournament && status === "finished" && tournamentRound >= settings.tournamentRounds;
  const topPoints = players.reduce((top, player) => Math.max(top, player.points ?? 0), 0);
  const championIds = tournamentOver
    ? players.filter((player) => (player.points ?? 0) === topPoints).map((player) => player.id)
    : [];
  const championNames = players
    .filter((player) => championIds.includes(player.id))
    .map((player) => player.name)
    .join(" and ");
  const iWon =
    viewerId !== null && (tournamentOver ? championIds.includes(viewerId) : viewerId === winnerId);
  const winnerIsMe = (online || computer) && iWon;
  const winnerWins = winner?.wins ?? 0;
  const againLabel = daily
    ? "Back to menu"
    : tournament
    ? tournamentOver
      ? "New tournament"
      : "Next round"
    : bestOf
      ? matchDecided
        ? "New match"
        : "Next round"
      : "Play again";
  const nextUnlock = nextDiceUnlock(wins);
  /* In a room the table dice wear the style of the player whose turn it is. */
  const tableDice = online
    ? styleFor(players.find((player) => player.id === activePlayerId)?.dice)
    : diceStyle;

  const rollCount = log.filter((entry) => /\brolled\b/i.test(entry.text)).length;
  const diceKey = `${round}-${rollCount}-${dice.join("-") || "none"}`;
  const diceToShow: (number | null)[] = dice.length > 0 ? dice : [null, null];
  const activeRerolls = active?.rerolls ?? 0;

  /* A new turn, a new roll or a new round closes the Wild Card picker. */
  useEffect(() => {
    setWildMode(false);
  }, [activePlayerId, phase, round, status, dice.join("-")]);

  /* When the device passes to the next person, show who plays next. */
  useEffect(() => {
    if (mode !== "local" || !playing) {
      lastTurnKeyRef.current = "";
      setHandoff(null);
      return;
    }
    const key = `${round}-${activePlayerId}`;
    if (lastTurnKeyRef.current !== key) {
      lastTurnKeyRef.current = key;
      const next = players.find((player) => player.id === activePlayerId);
      if (!next) return;
      setHandoff(next);
    }
    /* Set the timer on every run, so a repeated effect still closes the card. */
    const timer = window.setTimeout(() => setHandoff(null), HANDOFF_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, playing, round, activePlayerId]);

  /* On a phone, show the dice for a roll, the card to mark, or the computer at play. */
  useEffect(() => {
    if (online || !playing || handoff || window.innerWidth >= 1024) return;
    let el: HTMLElement | null = null;
    if (active?.computer || (myTurn && phase === "mark")) {
      el = cardRefs.current[activePlayerId] ?? null;
    } else if (isMyTurn && phase === "roll") {
      el = tableTopRef.current;
    }
    if (!el) return;
    const top = pageTop(el);
    const inView = top >= window.scrollY + 70 && top + el.offsetHeight <= window.scrollY + window.innerHeight;
    if (inView) return;
    window.scrollTo({ top: Math.max(0, top - 70), behavior: "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online, playing, handoff, myTurn, isMyTurn, phase, activePlayerId, active?.computer, round]);

  useEffect(() => {
    setWinnerClosed(false);
  }, [round, status]);

  useEffect(() => {
    receivedAtRef.current = Date.now();
    setClock(Date.now());
  }, [serverNow, turnStartedAt, round, status]);

  useEffect(() => {
    if (!online || settings.turnTimer <= 0 || status !== "playing") return;
    const timer = window.setInterval(() => setClock(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [online, settings.turnTimer, status]);

  let secondsLeft: number | null = null;
  if (online && settings.turnTimer > 0 && status === "playing") {
    const serverNowNow = (serverNow ?? Date.now()) + (clock - receivedAtRef.current);
    secondsLeft = Math.max(0, Math.ceil((turnStartedAt + settings.turnTimer * 1000 - serverNowNow) / 1000));
  }

  const firstIds = tournamentOver ? championIds : [winnerId];
  const ranking = [...players].sort((a, b) => {
    const aFirst = firstIds.includes(a.id);
    const bFirst = firstIds.includes(b.id);
    if (aFirst && !bFirst) return -1;
    if (bFirst && !aFirst) return 1;
    return (
      (bestOf
        ? b.wins - a.wins
        : tournament
          ? (b.points ?? 0) - (a.points ?? 0)
          : b.markedCount - a.markedCount) || a.name.localeCompare(b.name)
    );
  });

  const statusLine = !playing
    ? status === "finished"
      ? matchDecided
        ? "Match over."
        : tournamentOver
          ? "Tournament over."
          : "Round over."
      : "Waiting in the lobby."
    : phase === "roll"
      ? !isMyTurn
        ? computer
          ? `${activePlayerName} is rolling the dice…`
          : `Waiting for ${activePlayerName} to roll.`
        : bonusRoll
          ? "Bonus roll ready! Roll again."
          : "Roll two dice."
      : phase === "reroll"
        ? !isMyTurn
          ? computer
            ? `${activePlayerName} is re-rolling or passing.`
            : `${activePlayerName} has no match.`
          : activeRerolls > 0
            ? `No match. Re-roll (${activeRerolls} left) or pass the turn.`
            : "No match. No re-rolls left. Pass the turn."
        : !isMyTurn
          ? computer
            ? `${activePlayerName} is picking a space…`
            : `${activePlayerName} is marking a space.`
          : "Pick one glowing space on your card to mark it.";

  const powerUpNote = wildMode
    ? "Pick any unmarked numbered space for the Wild Card."
    : "One Wild Card per round. Use it to mark any space instead of a roll.";

  function handleWildClick(cell: number) {
    setWildMode(false);
    onWild(cell);
  }

  const shareCode = code ? code.toUpperCase() : "";

  return (
    <div className="db-pop space-y-4" style={{ "--accent": accent } as CSSProperties}>
      {online && shareCode && (
        <div className={cx(PANEL, "flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5")}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase">Room</span>
            <span className="rounded-lg bg-white/10 px-2.5 py-1 font-mono text-base font-black tracking-[0.22em] text-amber-200">
              {shareCode}
            </span>
            <button
              type="button"
              onClick={onCopyCode}
              className="inline-flex items-center gap-1 rounded-lg bg-white/[0.07] px-2 py-1.5 text-[11px] font-semibold text-white/75 transition hover:bg-white/15"
            >
              {copiedCode ? (
                <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {copiedCode ? "Copied" : "Code"}
            </button>
            <button
              type="button"
              onClick={onCopyLink}
              className="inline-flex items-center gap-1 rounded-lg bg-white/[0.07] px-2 py-1.5 text-[11px] font-semibold text-white/75 transition hover:bg-white/15"
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {copiedLink ? "Copied" : "Invite link"}
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            {status === "finished" && isHost && onLeaveRoom && (
              <button type="button" onClick={onLeaveRoom} disabled={busy} className={BTN_GHOST}>
                Close room
              </button>
            )}
            <button type="button" onClick={onBackMenu} className={BTN_GHOST}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {status === "playing" ? "Menu" : "Back to menu"}
            </button>
          </div>
        </div>
      )}

      {!online && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/75 ring-1 ring-white/15">
            {computer ? (
              <Bot className="h-3.5 w-3.5 text-fuchsia-300" aria-hidden="true" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            )}
            {computer ? "Vs computer" : "Pass & play"} · Round {round}
          </span>
          <div className="flex items-center gap-1.5">
            {onBackSetup && (
              <button type="button" onClick={onBackSetup} className={BTN_GHOST}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Setup
              </button>
            )}
            <button type="button" onClick={onBackMenu} className={BTN_GHOST}>
              Main menu
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {playing && active && (
            <Avatar avatar={active.avatar} characterId={active.characterId} size="lg" />
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {online && (
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold tracking-[0.14em] text-white/65 uppercase">
                  Round {round}
                </span>
              )}
              <h1 className="text-xl leading-tight font-black text-white sm:text-2xl">
                {!playing
                  ? status === "finished"
                    ? matchDecided
                      ? "Match over"
                      : tournamentOver
                        ? "Tournament over"
                        : "Round over"
                    : "Lobby"
                  : mode === "local"
                    ? `${activePlayerName}'s turn`
                    : isMyTurn
                      ? "Your turn!"
                      : computer
                        ? `${activePlayerName} is thinking…`
                        : `${activePlayerName}'s turn`}
              </h1>
              {playing && (
                <span
                  className={cx(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black tracking-wide uppercase",
                    myTurn
                      ? "bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/40"
                      : "bg-white/10 text-white/60 ring-1 ring-white/15"
                  )}
                >
                  {myTurn ? "Ready" : "Waiting"}
                </span>
              )}
            </div>
            <p className="mt-1 text-[12px] text-white/60">
              {mode === "local" && playing
                ? `Pass the device to ${activePlayerName}. ${statusLine}`
                : statusLine}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-300/12 px-2.5 py-1 text-[11px] font-bold text-amber-200 ring-1 ring-amber-300/30">
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            {daily
              ? "Daily challenge"
              : tournament
                ? tournamentOver
                  ? `Tournament over · ${settings.tournamentRounds} rounds`
                  : `Tournament · round ${Math.min(tournamentRound, settings.tournamentRounds)} of ${settings.tournamentRounds}`
                : bestOf
                  ? `Best of 3 · first to ${MAX_MATCH_WINS} bingos`
                  : `Goal: ${patternName(settings.pattern)}`}
          </span>
          {online && <TurnTimerChip secondsLeft={secondsLeft} total={settings.turnTimer} />}
          {status === "finished" && winnerClosed && (
            <button type="button" onClick={() => setWinnerClosed(false)} className={BTN_SECONDARY}>
              Show result
            </button>
          )}
        </div>
      </div>

      {online && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {players.map((player) => (
            <PlayerChip
              key={player.id}
              player={player}
              active={playing && player.id === activePlayerId}
              you={player.id === viewerId}
              score={bestOf ? "wins" : tournament ? "points" : undefined}
            />
          ))}
        </div>
      )}

      {!online && playing && active && (
        <div
          ref={tableTopRef}
          className="flex flex-wrap items-center gap-3 rounded-2xl border px-3 py-2.5 sm:px-4"
          style={{
            borderColor: `${accentFor(active.avatar)}88`,
            background: `linear-gradient(90deg, ${accentFor(active.avatar)}38, rgba(255,255,255,0.03))`,
          }}
        >
          <Avatar avatar={active.avatar} characterId={active.characterId} size="md" />
          <div className="min-w-0 flex-1">
            <p
              className="text-[10px] font-black tracking-[0.22em] uppercase"
              style={{ color: accentFor(active.avatar) }}
            >
              Now playing
            </p>
            <p className="truncate text-lg leading-tight font-black text-white">
              {activePlayerName}
              {computer && active.computer ? " (computer)" : ""}
            </p>
          </div>
          <span className="rounded-full bg-black/25 px-2.5 py-1 text-[10px] font-black tracking-wide text-white uppercase ring-1 ring-white/20">
            {phase === "roll"
              ? bonusRoll
                ? "Bonus roll"
                : "Roll"
              : phase === "reroll"
                ? "No match"
                : "Mark"}
          </span>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_350px] lg:items-start">
        {online ? (
          <div className="order-2 mx-auto w-full max-w-[600px] lg:order-none">
            <div className={cx(PANEL, "p-3 sm:p-5")}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase">
                    Your card
                  </p>
                  <p className="mt-0.5 text-[11px] text-white/50">
                    {isMyTurn
                      ? "This is your card. No one else can mark it."
                      : "Study your card while you wait."}
                  </p>
                </div>
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-white/70">
                  {marked.length}/24 marked
                </span>
              </div>

              <BingoCard
                card={card}
                marked={marked}
                available={available}
                winningCells={status === "finished" ? winningCells : []}
                accent={accent}
                theme={cardTheme}
                interactive={
                  myTurn && !busy && (phase === "mark" || (wildMode && phase === "reroll"))
                }
                wildMode={wildMode}
                onCell={(cell) => {
                  if (wildMode) handleWildClick(cell);
                  else onMark(cell);
                }}
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/55">
                <span>
                  {phase === "roll" && playing
                    ? isMyTurn
                      ? "Roll two dice, then mark one matching space."
                      : `${activePlayerName} is about to roll.`
                    : phase === "reroll" && playing
                      ? isMyTurn
                        ? "The dice make no unmarked space on this card."
                        : `${activePlayerName} has no match.`
                      : phase === "mark" && playing
                        ? isMyTurn
                          ? "Glowing spaces match the roll. Pick one."
                          : `${activePlayerName} is picking a space.`
                        : "Winner is marked in gold."}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: accent }}
                  />
                  Your colour
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="order-2 min-w-0 lg:order-none">
            <div
              className={cx(
                "grid gap-3 sm:gap-4",
                players.length > 1 && "sm:grid-cols-2",
                players.length >= 5 && "xl:grid-cols-3"
              )}
            >
              {players.map((player, index) => {
                const playerActive = playing && player.id === activePlayerId;
                const playerAccent = accentFor(player.avatar);
                const playerCard = player.card ?? [];
                const playerMarked = player.marked ?? [];
                const isWinner = status === "finished" && player.id === winnerId;
                const canClick =
                  playerActive &&
                  myTurn &&
                  !busy &&
                  (phase === "mark" || (wildMode && phase === "reroll"));
                return (
                  <div
                    key={player.id}
                    ref={(node) => {
                      cardRefs.current[player.id] = node;
                    }}
                    className={cx(PANEL, "p-2.5 transition sm:p-3.5")}
                    style={
                      playerActive
                        ? {
                            boxShadow: `0 0 0 2px ${playerAccent}, 0 0 28px ${playerAccent}55`,
                          }
                        : undefined
                    }
                  >
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Avatar
                        avatar={player.avatar}
                        characterId={player.characterId}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] leading-tight font-black text-white">
                          {player.name}
                          {computer && player.id === viewerId ? " (you)" : ""}
                        </p>
                        <p className="mt-0.5 text-[10px] font-semibold text-white/50">
                          Player {index + 1} · {player.markedCount}/24 marked
                          {typeof player.rerolls === "number"
                            ? ` · ${player.rerolls} re-rolls`
                            : ""}
                          {bestOf
                            ? ` · ${player.wins} ${player.wins === 1 ? "bingo" : "bingos"}`
                            : tournament
                              ? ` · ${player.points ?? 0} ${(player.points ?? 0) === 1 ? "point" : "points"}`
                              : ""}
                        </p>
                      </div>
                      {playerActive ? (
                        <span
                          className="shrink-0 rounded-full px-2 py-0.5 text-[9px] font-black tracking-wide text-[#24104f] uppercase"
                          style={{ backgroundColor: playerAccent }}
                        >
                          Playing
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-black tracking-wide text-white/55 uppercase">
                          {status === "finished"
                            ? isWinner
                              ? "Winner"
                              : "Done"
                            : player.computer
                              ? "Computer"
                              : "Waiting"}
                        </span>
                      )}
                    </div>

                    <BingoCard
                      card={playerCard}
                      marked={playerMarked}
                      available={playerActive ? available : []}
                      winningCells={status === "finished" && isWinner ? winningCells : []}
                      accent={playerAccent}
                      theme={cardTheme}
                      compact={players.length >= 5}
                      interactive={canClick}
                      wildMode={wildMode && playerActive}
                      onCell={(cell) => {
                        if (wildMode) handleWildClick(cell);
                        else onMark(cell);
                      }}
                    />

                    <p className="mt-2 min-h-4 text-center text-[10.5px] leading-4 text-white/60">
                      {playerActive
                        ? statusLine
                        : status === "finished"
                          ? isWinner
                            ? "Winner is marked in gold."
                            : `Finished with ${playerMarked.length}/24 spaces.`
                          : player.computer
                            ? `${player.name} is the computer.`
                            : "Waiting for a turn."}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <aside className="contents lg:block lg:space-y-3.5">
          <div className={cx(PANEL, "order-1 p-4")}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase">
                Dice
              </p>
              {bonusRoll && phase === "mark" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-fuchsia-400/20 px-2 py-0.5 text-[10px] font-bold text-fuchsia-200 ring-1 ring-fuchsia-300/40">
                  <Zap className="h-3 w-3" aria-hidden="true" />
                  Bonus roll earned
                </span>
              )}
            </div>

            <div className="mt-3 flex min-h-[92px] items-center justify-center gap-3 sm:justify-start">
              {diceToShow.map((value, index) => (
                <PipDie
                  key={`${diceKey}-${index}`}
                  value={value}
                  tone={index}
                  size="lg"
                  rolling={value !== null}
                  diceStyle={tableDice}
                />
              ))}
              <div className="ml-1 min-w-0">
                {dice.length > 0 ? (
                  <>
                    <p className="text-[11px] font-bold text-white/85">{dice.join(" + ")}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                      <span className="text-[9.5px] font-bold tracking-wider text-white/40 uppercase">
                        Mark
                      </span>
                      {available.map((value) => (
                        <span
                          key={value}
                          className="grid h-7 min-w-7 place-items-center rounded-lg bg-amber-300 px-1.5 text-[12px] font-black text-[#24104f] shadow-[0_2px_0_#b45309]"
                        >
                          {value}
                        </span>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-[11px] leading-4 text-white/45">
                    {!isMyTurn
                      ? `${activePlayerName} rolls next.`
                      : "Press Roll Dice to start your turn."}
                  </p>
                )}
              </div>
            </div>

            <p className="mt-3 min-h-8 rounded-xl bg-white/[0.05] px-3 py-2 text-[11px] leading-4 text-white/65">
              {statusLine}
            </p>

            {phase === "roll" && (
              <button
                type="button"
                onClick={onRoll}
                disabled={!myTurn || busy}
                className={cx(bonusRoll ? BTN_CYAN : BTN_PRIMARY, "mt-3 w-full")}
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Dices className="h-4 w-4" aria-hidden="true" />
                )}
                {bonusRoll ? "Bonus Roll" : "Roll Dice"}
              </button>
            )}

            {phase === "reroll" && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onReroll}
                  disabled={!myTurn || busy || activeRerolls <= 0}
                  className={BTN_PRIMARY}
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  )}
                  Re-roll ({activeRerolls} left)
                </button>
                <button
                  type="button"
                  onClick={onPass}
                  disabled={!myTurn || busy}
                  className={BTN_SECONDARY}
                >
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  Pass turn
                </button>
              </div>
            )}

            {phase === "mark" && myTurn && (
              <p className="mt-3 rounded-xl bg-white/[0.05] px-3 py-2 text-center text-[11px] leading-4 text-white/60">
                Mark one space. Your turn then ends.
              </p>
            )}

            {powerUpsOn(settings) && (
              <div className="mt-3 border-t border-white/10 pt-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase">
                    Power-ups
                  </p>
                  <span className="text-[10px] text-white/40">Advanced</span>
                </div>
                <div className="mt-2">
                  <button
                    type="button"
                    onClick={() => setWildMode((old) => !old)}
                    disabled={
                      !myTurn ||
                      busy ||
                      (phase !== "mark" && phase !== "reroll") ||
                      powerUps.wild <= 0
                    }
                    aria-pressed={wildMode}
                    className={cx(
                      "w-full rounded-xl px-3 py-2 text-center text-[11px] leading-4 font-bold ring-1 transition disabled:cursor-not-allowed disabled:opacity-35",
                      wildMode
                        ? "bg-fuchsia-400 text-[#24104f] ring-fuchsia-200"
                        : "bg-white/[0.06] text-white/80 ring-white/10 hover:bg-white/10"
                    )}
                  >
                    <span className="block">Wild Card · {powerUps.wild} left</span>
                    <span className="mt-0.5 block text-[9px] font-medium opacity-70">
                      Mark any unmarked numbered space
                    </span>
                  </button>
                </div>
                <p className="mt-1.5 text-[10px] leading-4 text-white/45">{powerUpNote}</p>
              </div>
            )}

            {online && (
              <div className="mt-3 hidden border-t border-white/10 pt-3 text-[10.5px] leading-4 text-white/45 sm:block">
                You see only your card. The server rolls the dice and checks every mark.
              </div>
            )}
          </div>

          <div className="order-3">
            <PatternTracker
              card={card}
              marked={marked}
              pattern={pattern}
              accent={accent}
            />
          </div>

          <div className={cx(PANEL, "order-4 p-3.5")}>
            <p className="text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase">
              Game feed
            </p>
            <ul className="db-scroll mt-2 max-h-36 space-y-1.5 overflow-y-auto pr-1">
              {[...log]
                .slice(-6)
                .reverse()
                .map((entry) => (
                  <li key={entry.id} className="text-[11px] leading-4 text-white/65">
                    <span className="mr-1.5 text-[10px] text-white/35">
                      {new Date(entry.at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    {entry.text}
                  </li>
                ))}
              {log.length === 0 && (
                <li className="text-[11px] text-white/40">The first roll starts the feed.</li>
              )}
            </ul>
          </div>
        </aside>
      </div>

      {note && (
        <p
          role="alert"
          className="mx-auto max-w-xl rounded-2xl border border-rose-400/30 bg-rose-500/15 px-4 py-2.5 text-center text-[12px] font-semibold text-rose-100"
        >
          {note}
        </p>
      )}

      {handoff && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Player ${players.findIndex((player) => player.id === handoff.id) + 1}, ${handoff.name}, is playing`}
          onClick={() => setHandoff(null)}
          className="fixed inset-0 z-[65] flex cursor-pointer items-center justify-center bg-[#07041a]/90 p-4 backdrop-blur-md"
        >
          <div
            className="db-handoff w-full max-w-md rounded-[32px] border p-7 text-center shadow-[0_30px_80px_rgba(0,0,0,0.6)] sm:p-9"
            style={{
              borderColor: `${accentFor(handoff.avatar)}66`,
              background: `radial-gradient(circle at 50% 0%, ${accentFor(handoff.avatar)}3d, #1c114f 68%)`,
            }}
          >
            <p className="text-[11px] font-black tracking-[0.3em] text-white/55 uppercase">
              Now playing
            </p>
            <div className="mt-5 flex justify-center">
              <Avatar avatar={handoff.avatar} characterId={handoff.characterId} size="xl" />
            </div>
            <p className="mt-5 text-4xl leading-none font-black text-white sm:text-5xl">
              Player {players.findIndex((player) => player.id === handoff.id) + 1}
            </p>
            {handoff.name.toLowerCase() !==
              `player ${players.findIndex((player) => player.id === handoff.id) + 1}` && (
              <p
                className="mt-2 text-lg font-black"
                style={{ color: accentFor(handoff.avatar) }}
              >
                {handoff.name}
              </p>
            )}
            <p className="mt-3 text-[12px] leading-5 text-white/65">
              Get ready. Your card is on the table.
            </p>
            <p className="mt-6 text-[10.5px] font-bold tracking-[0.18em] text-white/40 uppercase">
              Tap to start
            </p>
          </div>
        </div>
      )}

      {showWinner && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-[#07041a]/85 p-3 backdrop-blur-sm sm:items-center sm:p-6">
          <Confetti />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Round result"
            className="db-pop relative z-[85] my-auto w-full max-w-4xl rounded-[32px] border border-amber-300/35 bg-gradient-to-br from-[#342078] via-[#1c114f] to-[#24145f] p-4 shadow-[0_30px_90px_rgba(0,0,0,0.65)] sm:p-7"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="db-float grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-200 to-orange-400 text-[#3b1604] shadow-[0_8px_0_#9a3412]">
                  <Trophy className="h-7 w-7" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[10px] font-black tracking-[0.24em] text-amber-200 uppercase">
                    Bingo!
                  </p>
                  <h2 className="mt-0.5 text-2xl leading-tight font-black text-white sm:text-3xl">
                    {tournament
                      ? tournamentOver
                        ? (online || computer) &&
                          viewerId !== null &&
                          championIds.includes(viewerId)
                          ? championIds.length > 1
                            ? "You share the tournament win!"
                            : "You win the tournament!"
                          : `${championNames || "Winner"} ${championIds.length > 1 ? "share" : "wins"} the tournament!`
                        : `${winnerName || "Winner"} wins round ${tournamentRound} of ${settings.tournamentRounds}!`
                      : bestOf
                        ? matchDecided
                          ? winnerIsMe
                            ? "You win the match!"
                            : `${winnerName || "Winner"} wins the match!`
                          : `${winnerName || "Winner"} gets bingo ${winnerWins} of ${MAX_MATCH_WINS}!`
                        : winnerIsMe
                          ? "You win!"
                          : `${winnerName || "Winner"} wins!`}
                  </h2>
                  <p className="mt-1 text-[12px] text-white/65">
                    {result || `${winnerName} completed ${patternName(pattern).toLowerCase()}.`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWinnerClosed(true)}
                aria-label="Close result and view the board"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white/70 transition hover:bg-white/20 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] md:items-start">
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] font-bold tracking-[0.16em] text-white/50 uppercase">
                    Winning card · {winnerName}
                  </p>
                  <span className="rounded-full bg-amber-300/20 px-2.5 py-1 text-[10px] font-bold text-amber-200 ring-1 ring-amber-300/35">
                    {winningPattern || patternName(pattern)}
                  </span>
                </div>
                {winningCard ? (
                  <BingoCard
                    card={winningCard}
                    marked={winningMarked}
                    winningCells={winningCells}
                    accent={winnerAccent}
                    theme={cardTheme}
                  />
                ) : (
                  <div className="rounded-2xl bg-white/5 p-6 text-center text-xs text-white/50">
                    The winning card is not shown.
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className={cx(PANEL, "p-3.5")}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-bold tracking-[0.16em] text-white/50 uppercase">
                      Player rankings
                    </p>
                    <span className="text-[10px] text-white/40">{roundHistoryLabel(round)}</span>
                  </div>
                  <ol className="mt-2.5 space-y-1.5">
                    {ranking.map((player, index) => (
                      <li
                        key={player.id}
                        className={cx(
                          "flex items-center gap-2 rounded-xl px-2 py-1.5",
                          (tournamentOver ? championIds.includes(player.id) : player.id === winnerId)
                            ? "bg-amber-300/15 ring-1 ring-amber-300/30"
                            : "bg-white/[0.04]"
                        )}
                      >
                        <span className="w-4 text-center text-[11px] font-black text-white/45">
                          {index + 1}
                        </span>
                        <Avatar avatar={player.avatar} characterId={player.characterId} size="xs" />
                        <span className="min-w-0 flex-1 truncate text-[12px] font-bold text-white">
                          {player.name}
                          {(online || computer) && player.id === viewerId ? " (you)" : ""}
                        </span>
                        {(tournamentOver ? championIds.includes(player.id) : player.id === winnerId) && (
                          <Crown className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                        )}
                        <span className="shrink-0 text-[11px] font-semibold text-white/55">
                          {tournament
                            ? `${player.points ?? 0} ${(player.points ?? 0) === 1 ? "point" : "points"}`
                            : bestOf
                              ? `${player.wins} ${player.wins === 1 ? "bingo" : "bingos"}`
                              : `${player.markedCount}/24`}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="space-y-2">
                  {mode !== "online" ? (
                    <>
                      <button
                        type="button"
                        onClick={onPlayAgain}
                        className={cx(BTN_PRIMARY, "w-full")}
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        {againLabel}
                      </button>
                      {onBackSetup && (
                        <button
                          type="button"
                          onClick={onBackSetup}
                          className={cx(BTN_SECONDARY, "w-full")}
                        >
                          Change players or rules
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onBackMenu}
                        className={cx(BTN_GHOST, "w-full")}
                      >
                        Main menu
                      </button>
                    </>
                  ) : isHost ? (
                    <>
                      <button
                        type="button"
                        onClick={onPlayAgain}
                        disabled={busy}
                        className={cx(BTN_PRIMARY, "w-full")}
                      >
                        {busy ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        )}
                        {againLabel}
                      </button>
                      {onBackLobby && (
                        <button
                          type="button"
                          onClick={onBackLobby}
                          disabled={busy}
                          className={cx(BTN_SECONDARY, "w-full")}
                        >
                          Return to lobby
                        </button>
                      )}
                      <p className="text-center text-[10.5px] leading-4 text-white/45">
                        {tournament && !tournamentOver
                          ? rematchCount > 0
                            ? `${rematchCount} ${rematchCount === 1 ? "player is" : "players are"} ready for the next round.`
                            : "The next round keeps the tournament points and deals new cards."
                          : tournament
                            ? "A new tournament starts every player at 0 points."
                            : bestOf && !matchDecided
                              ? rematchCount > 0
                                ? `${rematchCount} ${rematchCount === 1 ? "player is" : "players are"} ready for the next round.`
                                : "The next round keeps the same cards and bingo count."
                              : bestOf
                                ? "A new match deals fresh cards."
                                : rematchCount > 0
                                  ? `${rematchCount} ${rematchCount === 1 ? "player is" : "players are"} ready for a rematch.`
                                  : "A new round deals fresh cards when Fresh cards is on."}
                      </p>
                      {onLeaveRoom && (
                        <button
                          type="button"
                          onClick={onLeaveRoom}
                          disabled={busy}
                          className={cx(BTN_GHOST, "w-full")}
                        >
                          Close this room
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={onRematchVote}
                        disabled={busy || rematchVoted}
                        className={cx(BTN_PRIMARY, "w-full")}
                      >
                        {rematchVoted ? (
                          <Check className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        )}
                        {(bestOf && !matchDecided) || (tournament && !tournamentOver)
                          ? "Ready for next round"
                          : rematchVoted
                            ? "Rematch vote sent"
                            : "Vote for a rematch"}
                      </button>
                      <p className="text-center text-[10.5px] leading-4 text-white/45">
                        {tournament && tournamentOver
                          ? "The host starts a new tournament with fresh cards."
                          : bestOf && matchDecided
                            ? "The host starts a new match with fresh cards."
                            : rematchCount > 0
                            ? `${rematchCount} ${rematchCount === 1 ? "player has" : "players have"} voted. The host starts the next round.`
                            : "The host starts the next round. Your vote lets them know you are ready."}
                      </p>
                      <button
                        type="button"
                        onClick={onBackMenu}
                        className={cx(BTN_SECONDARY, "w-full")}
                      >
                        Back to menu
                      </button>
                    </>
                  )}
                </div>
                <div className="rounded-2xl bg-white/[0.05] px-3.5 py-3 text-center text-[11px] leading-4 text-white/60">
                  {daily && dailyNote && (
                    <p className="mb-1 font-bold text-amber-200">{dailyNote}</p>
                  )}
                  <p>
                    <span className="font-bold text-white">Games won: {wins}</span>
                    {" · "}
                    {nextUnlock
                      ? `${nextUnlock.remaining} more ${nextUnlock.remaining === 1 ? "win" : "wins"} for ${nextUnlock.styles.map((item) => item.name).join(" and ")} dice`
                      : "All 20 dice unlocked!"}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenDice}
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-cyan-200 hover:text-cyan-100"
                  >
                    <Dices className="h-3.5 w-3.5" aria-hidden="true" />
                    Open dice locker
                  </button>
                  {signIn && (
                    <p className="mt-1.5 text-[11px] text-white/60">
                      <Link
                        href={`/login?next=${encodeURIComponent("/tools/dice-bingo")}`}
                        className="font-bold text-cyan-200 hover:text-cyan-100"
                      >
                        Sign in to save your wins and achievements
                      </Link>
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function roundHistoryLabel(round: number): string {
  return `Round ${round}`;
}

/* ------------------------------------------------------------------ */
/* Main app                                                            */
/* ------------------------------------------------------------------ */

export default function DiceBingo({
  viewer,
  initialCode,
  progress: savedProgress,
}: {
  viewer: DiceBingoViewer;
  initialCode: string;
  /** Account wins, dice, trophies and achievements for a signed-in player, else null. */
  progress: DiceProgress | null;
}) {
  const [view, setView] = useState<Screen>(() =>
    initialCode && viewer ? "room" : initialCode ? "join" : "menu"
  );
  const [soundOn, setSoundOn] = useState(true);
  const [settings, setSettings] = useState<DiceBingoSettings>(DEFAULT_SETTINGS);
  const [hostAvatar, setHostAvatar] = useState(0);
  const [localCount, setLocalCount] = useState(3);
  const [names, setNames] = useState<string[]>(DEFAULT_NAMES);
  const [local, setLocal] = useState<DiceBingoState | null>(null);
  const [localNote, setLocalNote] = useState("");
  const [localMode, setLocalMode] = useState<"pass" | "computer">("pass");
  const [soloAvatar, setSoloAvatar] = useState(0);
  const [opponentId, setOpponentId] = useState(CHARACTERS[0].id);
  const [opponentCount, setOpponentCount] = useState(1);
  const [progress, setProgress] = useState<DiceProgress>(() =>
    cleanDiceProgress(savedProgress ?? {})
  );
  const [diceLockerOpen, setDiceLockerOpen] = useState(false);
  const [unlockNotice, setUnlockNotice] = useState<{ dice: string[]; themes: string[] }>({
    dice: [],
    themes: [],
  });
  const [badgeNotice, setBadgeNotice] = useState<{ title: string; lines: string[] } | null>(null);
  const [dailyDate, setDailyDate] = useState("");
  const [dailyToday, setDailyToday] = useState("");
  const [dailyOutcome, setDailyOutcome] = useState<{
    date: string;
    won: boolean;
    run: number;
    bonus: number;
  } | null>(null);
  const dailyRngRef = useRef<(() => number) | null>(null);
  const dailyAutoRef = useRef(false);

  const [joinCode, setJoinCode] = useState(initialCode);
  const [joinError, setJoinError] = useState("");
  const [joining, setJoining] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createNote, setCreateNote] = useState("");

  const [room, setRoom] = useState<DiceBingoRoomView | null>(null);
  const [roomCode, setRoomCode] = useState(initialCode);
  const [roomLoading, setRoomLoading] = useState(Boolean(initialCode && viewer));
  const [roomError, setRoomError] = useState("");
  const [roomNote, setRoomNote] = useState("");
  const [roomBusy, setRoomBusy] = useState(false);
  const [copied, setCopied] = useState<"" | "code" | "link">("");

  const localRef = useRef<DiceBingoState | null>(null);
  const roomRef = useRef<DiceBingoRoomView | null>(null);
  const soundRef = useRef(true);
  const autoJoinRef = useRef(false);
  const progressRef = useRef(progress);

  /* The Eastern date of the daily challenge. It changes at midnight Eastern time. */
  useEffect(() => {
    const refresh = () => setDailyToday(dailyKey());
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  /* Load sound and game settings. Guests also keep their progress in this browser. */
  useEffect(() => {
    try {
      if (window.localStorage.getItem(SOUND_KEY) === "off") {
        soundRef.current = false;
        setSoundOn(false);
      }
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      if (raw) setSettings(cleanSettings(JSON.parse(raw)));
    } catch {
      /* Saved preferences are a convenience only. */
    }
    if (viewer) return;
    const next = readGuest()?.progress ?? cleanDiceProgress(null);
    progressRef.current = next;
    setProgress(next);
  }, [viewer]);

  /* Takes new totals from the account (or this browser) and shows new rewards. */
  const applyProgress = useCallback(
    (next: DiceProgress, announce: boolean, extra?: { title: string; lines: string[] }) => {
      const before = progressRef.current;
      const clean = cleanDiceProgress(next);
      progressRef.current = clean;
      setProgress(clean);
      if (!announce) return;
      const gainedDice = DICE_STYLES.slice(unlockedDiceCount(before.wins), unlockedDiceCount(clean.wins)).map(
        (item) => item.name
      );
      const gainedThemes = CARD_THEMES.slice(
        unlockedThemeCount(before.wins),
        unlockedThemeCount(clean.wins)
      ).map((item) => item.name);
      if (gainedDice.length > 0 || gainedThemes.length > 0) {
        setUnlockNotice({ dice: gainedDice, themes: gainedThemes });
      }
      const gainedAchievements = clean.achievements
        .filter((id) => !before.achievements.includes(id))
        .map((id) => achievementById(id)?.name ?? id);
      const lines = [...(extra?.lines ?? []), ...gainedAchievements];
      if (lines.length > 0) {
        setBadgeNotice({ title: extra?.title ?? "Achievement unlocked!", lines });
      }
    },
    []
  );

  /* One more game won: saved to the account when signed in, else in this browser. */
  const awardWin = useCallback(
    (kind: DiceWinKind = "local") => {
      if (viewer) {
        void (async () => {
          try {
            const response = await fetch("/api/dice-bingo/progress", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ win: true, kind }),
            });
            const data = (await response.json().catch(() => null)) as ProgressResponse | null;
            if (response.ok && data?.progress) applyProgress(data.progress, true);
          } catch {
            /* The account keeps the old count. The next game can save again. */
          }
        })();
        return;
      }
      const next = addWinToProgress(progressRef.current, kind);
      writeGuest({ progress: next, token: readGuest()?.token ?? "" });
      applyProgress(next, true);
    },
    [applyProgress, viewer]
  );

  /* Guest progress in this browser moves to the account once, on sign-in. */
  useEffect(() => {
    if (!viewer) return;
    const save = readGuest();
    if (!save || (save.progress.wins <= 0 && !save.progress.dailyPlayed)) return;
    const token = save.token || newToken();
    if (!save.token) writeGuest({ ...save, token });
    let stopped = false;
    void (async () => {
      try {
        const response = await fetch("/api/dice-bingo/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            merge: {
              wins: save.progress.wins,
              dice: save.progress.dice,
              theme: save.progress.theme,
              dailyPlayed: save.progress.dailyPlayed,
              dailyWon: save.progress.dailyWon,
              dailyRun: save.progress.dailyRun,
            },
            token,
          }),
        });
        const data = (await response.json().catch(() => null)) as ProgressResponse | null;
        if (stopped || !response.ok || !data?.progress) return;
        writeGuest(null);
        const before = progressRef.current.wins;
        applyProgress(data.progress, true);
        setBadgeNotice({
          title: "Browser wins added to your account!",
          lines: [`${Math.max(0, data.progress.wins - before)} wins added.`],
        });
      } catch {
        /* The browser progress stays and the merge can try again next time. */
      }
    })();
    return () => {
      stopped = true;
    };
  }, [viewer, applyProgress]);

  /* Hide the reward notices after a few seconds. */
  useEffect(() => {
    if (unlockNotice.dice.length === 0 && unlockNotice.themes.length === 0) return;
    const timer = window.setTimeout(() => setUnlockNotice({ dice: [], themes: [] }), 12000);
    return () => window.clearTimeout(timer);
  }, [unlockNotice]);

  useEffect(() => {
    if (!badgeNotice) return;
    const timer = window.setTimeout(() => setBadgeNotice(null), 12000);
    return () => window.clearTimeout(timer);
  }, [badgeNotice]);

  /* Picks a dice style or a card theme that the wins have unlocked. */
  async function pickLook(field: "dice" | "theme", id: string) {
    const won = progressRef.current.wins;
    if (field === "dice" ? !diceUnlocked(id, won) : !themeUnlocked(id, won)) return;
    const previous = progressRef.current;
    progressRef.current = { ...previous, [field]: id };
    setProgress(progressRef.current);
    playSound("click");
    if (!viewer) {
      writeGuest({ progress: progressRef.current, token: readGuest()?.token ?? "" });
      return;
    }
    try {
      const response = await fetch("/api/dice-bingo/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: id }),
      });
      const data = (await response.json().catch(() => null)) as ProgressResponse | null;
      if (response.ok && data?.progress) {
        applyProgress(data.progress, false);
        return;
      }
    } catch {
      /* Put the old look back below. */
    }
    if (progressRef.current[field] === id) {
      progressRef.current = previous;
      setProgress(previous);
    }
  }

  const wins = progress.wins;
  const activeDice = styleFor(progress.dice);
  const activeTheme = themeFor(progress.theme);
  const unlockedCount = unlockedDiceCount(wins);

  function playSound(name: DiceBingoSound) {
    playDiceSound(name, soundRef.current);
  }

  function soundForAction(
    type: string,
    before: { status: string; bonusRoll: boolean },
    after: { status: string; bonusRoll: boolean },
    winHandled: boolean
  ) {
    if (after.status === "finished" && before.status !== "finished") {
      if (!winHandled) playDiceSound("win", soundRef.current);
      return;
    }
    if (type === "roll" || type === "reroll") {
      if (after.bonusRoll) {
        playDiceSound("bonus", soundRef.current);
        window.setTimeout(() => playDiceSound("roll", soundRef.current), 130);
      } else {
        playDiceSound("roll", soundRef.current);
      }
      return;
    }
    if (type === "mark" || type === "wild") {
      playDiceSound("mark", soundRef.current);
      return;
    }
    if (type === "start") playDiceSound("turn", soundRef.current);
  }

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    soundRef.current = next;
    try {
      window.localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    } catch {
      /* ignore */
    }
    if (next) playDiceSound("click", true);
  }

  function changeSettings(next: DiceBingoSettings) {
    const clean = cleanSettings(next);
    setSettings(clean);
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(clean));
    } catch {
      /* ignore */
    }
  }

  function replaceUrl(code = "") {
    if (typeof window === "undefined") return;
    const url = code
      ? `${window.location.pathname}?room=${encodeURIComponent(code)}`
      : window.location.pathname;
    window.history.replaceState(null, "", url);
  }

  const applyRoom = useCallback(
    (next: DiceBingoRoomView, playWin = true, nextProgress?: DiceProgress | null) => {
      const before = roomRef.current;
      if (before && next.version < before.version) return;
      if (playWin && before && next.status === "finished" && before.status !== "finished") {
        playDiceSound("win", soundRef.current);
      }
      /* The server adds an online win to the winner's account. Take the new totals from it. */
      if (nextProgress) applyProgress(nextProgress, true);
      if (before && next.round !== before.round) setCopied("");
      roomRef.current = next;
      setRoom(next);
      setRoomLoading(false);
      setRoomError("");
      setRoomNote("");
    },
    [applyProgress]
  );

  /* Open an invite link once. The join call is safe when already seated. */
  useEffect(() => {
    if (autoJoinRef.current || !initialCode) return;
    autoJoinRef.current = true;
    if (viewer) void enterRoom(initialCode, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode, viewer]);

  /* Poll the room while it is open. Hidden tabs skip the request. */
  useEffect(() => {
    if (view !== "room" || !roomCode || !viewer) return;
    let stopped = false;

    async function tick() {
      if (stopped || document.hidden) return;
      const response = await fetch(`/api/dice-bingo/${roomCode}`, { cache: "no-store" }).catch(
        () => null
      );
      if (!response || stopped) return;
      if (response.status === 404) {
        roomRef.current = null;
        setRoom(null);
        setRoomError("This room has closed.");
        setRoomLoading(false);
        return;
      }
      if (!response.ok) return;
      const data = (await response.json().catch(() => null)) as RoomResponse | null;
      if (!stopped && data?.room) applyRoom(data.room, true, data.progress);
    }

    const timer = window.setInterval(() => void tick(), ROOM_POLL_MS);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [view, roomCode, viewer, applyRoom]);

  async function enterRoom(raw: string, join: boolean) {
    const code = raw.trim().toLowerCase();
    if (!CODE_PATTERN.test(code)) {
      setJoinError("Enter the 6-character room code.");
      if (view !== "join") {
        setJoinCode(code);
        setView("join");
      }
      return;
    }
    setJoinError("");
    if (!viewer) {
      setJoinCode(code);
      setView("join");
      return;
    }

    setJoinCode(code);
    setView("room");
    setRoom(null);
    roomRef.current = null;
    setRoomError("");
    setRoomNote("");
    setRoomLoading(true);
    setRoomCode(code);
    setCopied("");

    try {
      if (join) {
        const response = await fetch("/api/dice-bingo/join", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, avatar: hostAvatar }),
        });
        const data = (await response.json().catch(() => null)) as JoinResponse | null;
        if (!response.ok) {
          setRoomError(data?.error ?? "Could not join that room.");
          setRoomLoading(false);
          return;
        }
      }

      const response = await fetch(`/api/dice-bingo/${code}`, { cache: "no-store" });
      const data = (await response.json().catch(() => null)) as RoomResponse | null;
      if (!response.ok || !data?.room) {
        setRoomError(data?.error ?? "Could not open that room.");
        setRoomLoading(false);
        return;
      }
      if (data.progress) applyProgress(data.progress, false);
      roomRef.current = data.room;
      setRoom(data.room);
      setRoomLoading(false);
      replaceUrl(code);
    } catch {
      setRoomError("Could not reach the room. Check your connection.");
      setRoomLoading(false);
    }
  }

  async function createRoom() {
    if (!viewer || creating) return;
    setCreating(true);
    setCreateNote("");
    try {
      const response = await fetch("/api/dice-bingo/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings, avatar: hostAvatar }),
      });
      const data = (await response.json().catch(() => null)) as JoinResponse | null;
      if (!response.ok || !data?.code) {
        setCreateNote(data?.error ?? "Could not open a room.");
        return;
      }
      await enterRoom(data.code, false);
    } catch {
      setCreateNote("Could not reach the server. Try again.");
    } finally {
      setCreating(false);
    }
  }

  async function joinFromForm() {
    if (joining) return;
    const code = joinCode.trim().toLowerCase();
    if (!CODE_PATTERN.test(code)) {
      setJoinError("Enter the 6-character room code.");
      return;
    }
    setJoinError("");
    setJoining(true);
    try {
      await enterRoom(code, true);
    } finally {
      setJoining(false);
    }
  }

  async function act(action: DiceBingoAction | Record<string, unknown>) {
    if (roomBusy || !roomCode) return;
    const before = roomRef.current;
    setRoomBusy(true);
    setRoomNote("");
    try {
      const response = await fetch(`/api/dice-bingo/${roomCode}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action),
      });
      const data = (await response.json().catch(() => null)) as RoomResponse | null;
      if (!response.ok || !data?.room) {
        if (response.status === 401) setRoomNote("Your session has ended. Sign in again.");
        else setRoomNote(data?.error ?? "That action did not go through.");
        return;
      }
      if (before) {
        soundForAction(String((action as { type?: string }).type ?? ""), before, data.room, true);
      }
      applyRoom(data.room, true, data.progress);
    } catch {
      setRoomNote("Could not reach the room. Try again.");
    } finally {
      setRoomBusy(false);
    }
  }

  function leaveScreen() {
    roomRef.current = null;
    setRoom(null);
    setRoomCode("");
    setRoomError("");
    setRoomNote("");
    setRoomLoading(false);
    setRoomBusy(false);
    setCopied("");
    localRef.current = null;
    setLocal(null);
    setLocalNote("");
    setView("menu");
    replaceUrl("");
  }

  async function leaveRoom() {
    const current = roomRef.current;
    if (!current || !roomCode || !current.you) {
      leaveScreen();
      return;
    }
    const hostLeaving = current.you.isHost;
    const canClose =
      current.status === "lobby" || (current.status === "finished" && hostLeaving);
    if (canClose) {
      if (roomBusy) return;
      setRoomBusy(true);
      setRoomNote("");
      try {
        const response = await fetch(`/api/dice-bingo/${roomCode}/leave`, { method: "POST" });
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        if (!response.ok && response.status !== 404) {
          setRoomNote(data?.error ?? "Could not leave the room.");
          return;
        }
      } catch {
        setRoomNote("Could not reach the room. Try again.");
        return;
      } finally {
        setRoomBusy(false);
      }
    }
    leaveScreen();
  }

  async function copyText(what: "code" | "link") {
    if (!roomCode) return;
    const value =
      what === "code"
        ? roomCode.toUpperCase()
        : `${window.location.origin}/tools/dice-bingo?room=${roomCode}`;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(what);
      window.setTimeout(() => setCopied((old) => (old === what ? "" : old)), 1800);
    } catch {
      setRoomNote("Copy failed. Select the room code and copy it by hand.");
    }
  }

  /* ----- Pass-and-play actions ----- */

  /* Starts the daily challenge: the same cards and dice for everyone today. */
  async function startDaily() {
    const date = dailyToday || dailyKey();
    if (!canPlayDaily(progressRef.current, date)) return;
    if (viewer) {
      try {
        const response = await fetch("/api/dice-bingo/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ daily: "start", date }),
        });
        const data = (await response.json().catch(() => null)) as
          | (ProgressResponse & { error?: string })
          | null;
        if (!response.ok || !data?.progress) {
          if (data?.progress) applyProgress(data.progress, false);
          setBadgeNotice({
            title: "Daily challenge",
            lines: [data?.error ?? "Could not start today's challenge. Try again."],
          });
          return;
        }
        applyProgress(data.progress, false);
      } catch {
        setBadgeNotice({
          title: "Daily challenge",
          lines: ["Could not reach the server. Try again."],
        });
        return;
      }
    } else {
      const next = cleanDiceProgress({ ...progressRef.current, dailyPlayed: date });
      writeGuest({ progress: next, token: readGuest()?.token ?? "" });
      applyProgress(next, false);
    }
    markDailyResult("dice-bingo", {}, new Date(`${date}T12:00:00Z`));
    const game = createDailyGame(date, Date.now());
    dailyRngRef.current = dailyRollRng(date);
    localRef.current = game;
    setLocal(game);
    setDailyDate(date);
    setDailyOutcome(null);
    setLocalNote("");
    setLocalMode("computer");
    setView("local-game");
    replaceUrl("");
    playSound("turn");
  }

  /* A link with ?mode=daily starts today's daily challenge at once. */
  useEffect(() => {
    if (dailyAutoRef.current || view !== "menu" || !dailyToday) return;
    if (new URLSearchParams(window.location.search).get("mode") !== "daily") return;
    dailyAutoRef.current = true;
    void startDaily();
  }, [dailyToday, view]);

  /* Saves today's daily result one time and shows the reward. */
  async function finishDaily(date: string, won: boolean) {
    if (viewer) {
      try {
        const response = await fetch("/api/dice-bingo/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ daily: "result", date, won }),
        });
        const data = (await response.json().catch(() => null)) as
          | (ProgressResponse & { run?: number; bonus?: number; error?: string })
          | null;
        if (!response.ok || !data?.progress || typeof data.run !== "number" || typeof data.bonus !== "number") {
          setBadgeNotice({
            title: "Daily challenge",
            lines: [data?.error ?? "Your result was not saved."],
          });
          return;
        }
        setDailyOutcome({ date, won, run: data.run, bonus: data.bonus });
        markDailyResult("dice-bingo", { won }, new Date(`${date}T12:00:00Z`));
        applyProgress(data.progress, true, dailyNotice(won, data.run, data.bonus));
      } catch {
        setBadgeNotice({
          title: "Daily challenge",
          lines: ["Could not reach the server. Your result was not saved."],
        });
      }
      return;
    }
    const outcome = dailyResult(progressRef.current, date, won);
    writeGuest({ progress: outcome.progress, token: readGuest()?.token ?? "" });
    setDailyOutcome({ date, won, run: outcome.run, bonus: outcome.bonus });
    markDailyResult("dice-bingo", { won }, new Date(`${date}T12:00:00Z`));
    applyProgress(outcome.progress, true, dailyNotice(won, outcome.run, outcome.bonus));
  }

  function applyLocal(actorId: string, action: DiceBingoAction) {
    const current = localRef.current;
    if (!current) return;
    const rng = dailyDate ? dailyRngRef.current ?? Math.random : Math.random;
    const result = applyDiceAction(current, actorId, action, rng, Date.now());
    if (!result.ok) {
      setLocalNote(result.error);
      return;
    }
    soundForAction(action.type, current, result.state, false);
    if (dailyDate && current.status === "playing" && result.state.status === "finished") {
      const winner = result.state.players.find((player) => player.id === result.state.winnerId);
      void finishDaily(dailyDate, Boolean(winner && !winner.computer));
    } else if (current.status === "playing" && result.state.status === "finished") {
      const s = result.state;
      const pass = localMode === "pass";
      let kind: DiceWinKind | null = null;
      if (s.settings.tournament) {
        /* A tournament counts only when its last round is over. */
        const champions = tournamentChampions(s);
        if (champions.length > 0 && (pass || champions.some((player) => !player.computer))) {
          kind = "local-tournament";
        }
      } else if (!s.settings.bestOf || s.players.some((player) => player.wins >= MAX_MATCH_WINS)) {
        const winner = s.players.find((player) => player.id === s.winnerId);
        /* Pass-and-play counts for the device; against the computer only your wins count. */
        if (pass || (winner && !winner.computer)) kind = s.settings.bestOf ? "local-match" : "local";
      }
      if (kind) awardWin(kind);
    }
    setLocalNote("");
    localRef.current = result.state;
    setLocal(result.state);
  }

  function localActive() {
    const current = localRef.current;
    if (!current) return null;
    return current.players[current.turnIndex] ?? current.players[0];
  }

  function localAct(type: "roll" | "reroll" | "pass") {
    const active = localActive();
    if (!active) return;
    applyLocal(active.id, { type });
  }

  function localMark(cell: number) {
    const active = localActive();
    if (!active) return;
    applyLocal(active.id, { type: "mark", cell });
  }

  function localWild(cell: number) {
    const active = localActive();
    if (!active) return;
    applyLocal(active.id, { type: "wild", cell });
  }

  function startLocalGame() {
    const game = createLocalGame(
      names.slice(0, localCount),
      { ...settings, maxPlayers: localCount, turnTimer: 0 },
      Math.random,
      Date.now()
    );
    dailyRngRef.current = null;
    setDailyDate("");
    setDailyOutcome(null);
    localRef.current = game;
    setLocal(game);
    setLocalNote("");
    setLocalMode("pass");
    setView("local-game");
    replaceUrl("");
    playSound("turn");
  }

  /* The chosen character plays first. Extra computers get the next characters. */
  function computerOpponents(primaryId: string, count: number) {
    const primary = characterById(primaryId) ?? CHARACTERS[0];
    const rest = CHARACTERS.filter((person) => person.id !== primary.id);
    return [primary, ...rest].slice(0, count).map((person) => ({
      name: person.name,
      characterId: person.id,
    }));
  }

  function startComputerGame() {
    const game = createComputerGame(
      {
        name: names[0] || "Player 1",
        avatar: soloAvatar,
        opponents: computerOpponents(opponentId, opponentCount),
      },
      settings,
      Math.random,
      Date.now()
    );
    dailyRngRef.current = null;
    setDailyDate("");
    setDailyOutcome(null);
    localRef.current = game;
    setLocal(game);
    setLocalNote("");
    setLocalMode("computer");
    setView("local-game");
    replaceUrl("");
    playSound("turn");
  }

  /* The computer plays its own turns after a short pause. */
  useEffect(() => {
    if (view !== "local-game" || !local || local.status !== "playing") return;
    const active = local.players[local.turnIndex] ?? local.players[0];
    if (!active?.computer) return;
    const action = computerAction(local);
    if (!action) return;
    const timer = window.setTimeout(() => {
      const before = localRef.current;
      if (!before || before.status !== "playing") return;
      const rng = dailyDate ? dailyRngRef.current ?? Math.random : Math.random;
      const result = applyDiceAction(before, active.id, action, rng, Date.now());
      if (!result.ok) {
        setLocalNote(result.error);
        return;
      }
      soundForAction(action.type, before, result.state, false);
      if (dailyDate && before.status === "playing" && result.state.status === "finished") {
        void finishDaily(dailyDate, false);
      }
      setLocalNote("");
      localRef.current = result.state;
      setLocal(result.state);
    }, COMPUTER_DELAY_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, local, dailyDate]);

  function localPlayAgain() {
    const current = localRef.current;
    if (!current) return;
    applyLocal(current.hostId, { type: "start" });
  }

  function leaveDaily() {
    dailyRngRef.current = null;
    setDailyDate("");
    setDailyOutcome(null);
  }

  function localBackSetup() {
    localRef.current = null;
    setLocal(null);
    setLocalNote("");
    leaveDaily();
    setView(localMode === "computer" ? "computer-setup" : "local-setup");
  }

  function localHome() {
    localRef.current = null;
    setLocal(null);
    setLocalNote("");
    leaveDaily();
    setView("menu");
    replaceUrl("");
  }

  function goMenu() {
    if (view === "local-game") {
      localHome();
      return;
    }
    if (view === "room") {
      leaveScreen();
      return;
    }
    setView("menu");
    setCreateNote("");
    setJoinError("");
    replaceUrl("");
  }

  function nextPathForGate(): string {
    const code = joinCode.trim().toLowerCase();
    if (view === "join" && CODE_PATTERN.test(code)) {
      return `/tools/dice-bingo?room=${code}`;
    }
    return "/tools/dice-bingo";
  }

  /* ----- Screen content ----- */

  let screen: ReactNode = null;

  if (view === "room") {
    if (!room) {
      if (roomLoading) {
        screen = <LoadingCard label="Opening the room…" />;
      } else {
        screen = (
          <div className={cx(PANEL, "db-pop mx-auto max-w-lg p-7 text-center sm:p-9")}>
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-rose-500/20 text-rose-300 ring-1 ring-rose-400/30">
              <X className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-xl font-black text-white">Room not open</h1>
            <p className="mx-auto mt-2 max-w-sm text-[12.5px] leading-5 text-white/60">
              {roomError || "This room could not be opened."}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={leaveScreen} className={BTN_PRIMARY}>
                Back to menu
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoomError("");
                  setRoomCode("");
                  setView("join");
                }}
                className={BTN_SECONDARY}
              >
                Try another code
              </button>
            </div>
          </div>
        );
      }
    } else if (!room.you) {
      screen = (
        <section className={cx(PANEL, "db-pop mx-auto max-w-2xl p-6 text-center sm:p-8")}>
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-cyan-300/15 text-cyan-200 ring-1 ring-cyan-300/30">
            <Eye className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-black text-white">You are watching this game</h1>
          <p className="mx-auto mt-2 max-w-md text-[12.5px] leading-5 text-white/60">
            Room {room.code.toUpperCase()} is already running. Only the seated players can mark
            cards. Ask the host for a new room to play.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2 text-left sm:grid-cols-3">
            {room.players.map((player) => (
              <PlayerChip
                key={player.id}
                player={player}
                active={room.status === "playing" && player.id === room.activePlayerId}
                score={room.settings.bestOf ? "wins" : room.settings.tournament ? "points" : undefined}
              />
            ))}
          </div>
          {room.status === "finished" && (
            <p className="mt-4 rounded-xl bg-amber-300/15 px-3 py-2 text-[12px] font-semibold text-amber-100">
              {room.result}
            </p>
          )}
          {room.status === "playing" && (
            <p className="mt-4 text-[12px] text-white/55">
              Current turn: {room.activePlayerName} · Goal: {patternName(room.settings.pattern)}
            </p>
          )}
          <button type="button" onClick={leaveScreen} className={cx(BTN_SECONDARY, "mt-5")}>
            Back to menu
          </button>
        </section>
      );
    } else if (room.status === "lobby") {
      const me = room.you;
      const isHost = me.isHost;
      const others = room.players.filter((player) => !player.isHost);
      const waitingReady = others.filter((player) => !player.ready).length;
      const canStart = isHost && room.players.length >= 2 && waitingReady === 0;
      const summaryRows: [string, string][] = [
        ["Player seats", String(room.settings.maxPlayers)],
        [
          "Mode",
          room.settings.tournament
            ? `Tournament — ${room.settings.tournamentRounds} rounds, most points wins`
            : room.settings.bestOf
              ? "Best of 3 — first to 3 bingos"
              : "Single round",
        ],
        [
          "Winning pattern",
          room.settings.bestOf
            ? `Best of 3 — ${patternRule("match")}`
            : `${patternName(room.settings.pattern)} — ${patternRule(room.settings.pattern)}`,
        ],
        ["Game type", room.settings.gameType === "advanced" ? "Advanced" : "Classic"],
        ["Re-rolls", "3 per player each game"],
        ["Bonus rolls", room.settings.bonusRolls ? "On — a double or a total of 7 on a marking roll" : "Off"],
        ["Power-ups", powerUpsOn(room.settings) ? "On — one Wild Card per player" : "Off"],
        [
          "Fresh cards",
          room.settings.bestOf
            ? "Cards stay the same for the whole match"
            : room.settings.tournament || room.settings.randomCards
              ? "On — new cards each round"
              : "Off — same cards for a rematch",
        ],
        ["Turn timer", room.settings.turnTimer > 0 ? `${room.settings.turnTimer} seconds` : "No limit"],
      ];

      screen = (
        <section className="db-pop space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold tracking-[0.2em] text-amber-200 uppercase">
                Online room
              </p>
              <h1 className="mt-1 text-2xl font-black text-white sm:text-3xl">Lobby</h1>
              <p className="mt-1 text-[12px] text-white/55">
                Invite 1 to 7 friends. The game starts when every guest is ready.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void leaveRoom()}
              disabled={roomBusy}
              className={BTN_SECONDARY}
            >
              {isHost ? "Close room" : "Leave room"}
            </button>
          </div>

          <div className={cx(PANEL, "p-4 sm:p-5")}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase">
                  Room code
                </p>
                <p className="mt-1 font-mono text-3xl font-black tracking-[0.28em] text-amber-200 sm:text-4xl">
                  {room.code.toUpperCase()}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <CopyButton
                  onCopy={() => void copyText("code")}
                  copied={copied === "code"}
                  label="Copy code"
                />
                <CopyButton
                  onCopy={() => void copyText("link")}
                  copied={copied === "link"}
                  label="Copy link"
                />
              </div>
            </div>
            <p className="mt-2 text-[11.5px] leading-4 text-white/50">
              Send the code or the link to your friends. The host can see who has joined and who is
              ready.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
            <div className={cx(PANEL, "p-4 sm:p-5")}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-white">Players</h2>
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-bold text-white/70">
                  {room.players.length} of {room.settings.maxPlayers} seats
                </span>
              </div>
              <ul className="mt-3 space-y-2">
                {room.players.map((player) => {
                  const playerIsMe = player.id === me.id;
                  return (
                    <li
                      key={player.id}
                      className={cx(
                        "flex flex-wrap items-center gap-2 rounded-2xl border px-2.5 py-2.5",
                        playerIsMe
                          ? "border-cyan-300/40 bg-cyan-300/10"
                          : "border-white/10 bg-white/[0.04]"
                      )}
                    >
                      <Avatar avatar={player.avatar} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold text-white">
                          {player.name}
                          {playerIsMe && <span className="ml-1 text-cyan-200">(you)</span>}
                        </p>
                        <p className="mt-0.5 text-[10.5px] text-white/50">
                          {player.isHost
                            ? "Host · sets the rules"
                            : player.ready
                              ? "Ready to play"
                              : "Not ready yet"}
                          {player.title ? ` · ${player.title}` : ""}
                          {player.dice ? ` · ${styleFor(player.dice).name} dice` : ""}
                        </p>
                      </div>
                      {player.isHost ? (
                        <span className="rounded-full bg-amber-300/20 px-2 py-0.5 text-[9px] font-black tracking-wider text-amber-200 uppercase ring-1 ring-amber-300/35">
                          Host
                        </span>
                      ) : player.ready ? (
                        <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[9px] font-black tracking-wider text-emerald-200 uppercase ring-1 ring-emerald-300/35">
                          Ready
                        </span>
                      ) : (
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-black tracking-wider text-white/55 uppercase ring-1 ring-white/15">
                          Waiting
                        </span>
                      )}
                      {playerIsMe && !me.isHost && (
                        <button
                          type="button"
                          onClick={() => void act({ type: "ready", ready: !me.ready })}
                          disabled={roomBusy}
                          className={me.ready ? BTN_SECONDARY : BTN_CYAN}
                        >
                          {me.ready ? "Not ready" : "I'm ready"}
                        </button>
                      )}
                      {isHost && !player.isHost && (
                        <button
                          type="button"
                          onClick={() => void act({ type: "kick", playerId: player.id })}
                          disabled={roomBusy}
                          aria-label={`Remove ${player.name} from the room`}
                          className={BTN_GHOST}
                        >
                          Remove
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>

              {isHost ? (
                <>
                  <button
                    type="button"
                    onClick={() => void act({ type: "start" })}
                    disabled={!canStart || roomBusy}
                    className={cx(BTN_PRIMARY, "mt-4 w-full")}
                  >
                    {roomBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Play className="h-4 w-4" aria-hidden="true" />
                    )}
                    Start game
                  </button>
                  <p className="mt-2 text-center text-[11px] leading-4 text-white/50">
                    {room.players.length < 2
                      ? "Wait for at least one more player to join."
                      : waitingReady > 0
                        ? `Waiting for ${waitingReady} ${waitingReady === 1 ? "player" : "players"} to get ready.`
                        : "Everyone is ready. Start when you like!"}
                  </p>
                </>
              ) : (
                <p className="mt-4 rounded-2xl bg-white/[0.05] px-3 py-3 text-center text-[11.5px] leading-4 text-white/60">
                  {me.ready
                    ? "You are ready. Waiting for the host to start the game."
                    : "Press I'm ready. The host starts the game when everyone is ready."}
                </p>
              )}
            </div>

            <div className={cx(PANEL, "p-4 sm:p-5")}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-black text-white">Room settings</h2>
                <span className="rounded-full bg-amber-300/15 px-2.5 py-1 text-[10px] font-bold text-amber-200 ring-1 ring-amber-300/30">
                  {room.settings.tournament ? "Tournament · " : ""}
                  {patternName(room.settings.pattern)} ·{" "}
                  {room.settings.gameType === "advanced" ? "Advanced" : "Classic"}
                </span>
              </div>
              {isHost ? (
                <div className="mt-3">
                  <SettingsPanel
                    settings={room.settings}
                    onChange={(next) => void act({ type: "settings", settings: next })}
                    disabled={roomBusy}
                    showPlayerCount
                    showTimer
                    footerNote="Changes apply to the next round. Rules lock while a round is running."
                  />
                </div>
              ) : (
                <div className="mt-3">
                  <dl className="divide-y divide-white/10 text-[12px]">
                    {summaryRows.map(([label, value]) => (
                      <div key={label} className="flex gap-3 py-2">
                        <dt className="w-28 shrink-0 text-white/45">{label}</dt>
                        <dd className="min-w-0 flex-1 font-medium text-white/80">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-2 text-[10.5px] leading-4 text-white/45">
                    Only the host can change the room settings.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className={cx(PANEL, "p-4 sm:p-5")}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase">
                  Your avatar
                </p>
                <p className="mt-0.5 text-[11px] text-white/50">
                  Pick the face that sits beside your name.
                </p>
              </div>
            </div>
            <AvatarPicker
              value={me.avatar}
              onChange={(index) => void act({ type: "avatar", avatar: index })}
              disabled={roomBusy}
            />
          </div>

          {roomNote && (
            <p
              role="alert"
              className="mx-auto max-w-xl rounded-2xl border border-rose-400/30 bg-rose-500/15 px-4 py-2.5 text-center text-[12px] font-semibold text-rose-100"
            >
              {roomNote}
            </p>
          )}
        </section>
      );
    } else {
      screen = (
        <GamePanel
          mode="online"
          code={room.code}
          status={room.status}
          round={room.round}
          tournamentRound={room.tournamentRound}
          settings={room.settings}
          players={room.players}
          viewerId={room.you.id}
          activePlayerId={room.activePlayerId}
          activePlayerName={room.activePlayerName}
          phase={room.phase}
          dice={room.dice}
          available={room.available}
          bonusRoll={room.bonusRoll}
          card={room.you.card}
          marked={room.you.marked}
          powerUps={room.you.powerUps}
          winnerId={room.winnerId}
          winnerName={room.winnerName}
          winningCells={room.winningCells}
          winningPattern={room.winningPattern}
          winningCard={room.winningCard}
          winningMarked={room.winningMarked}
          result={room.result}
          log={room.log}
          rematchCount={room.rematchCount}
          rematchVoted={room.you.rematchVoted}
          isHost={room.you.isHost}
          busy={roomBusy}
          note={roomNote}
          turnStartedAt={room.turnStartedAt}
          serverNow={room.serverNow}
          copiedCode={copied === "code"}
          copiedLink={copied === "link"}
          onCopyCode={() => void copyText("code")}
          onCopyLink={() => void copyText("link")}
          onRoll={() => void act({ type: "roll" })}
          onReroll={() => void act({ type: "reroll" })}
          onPass={() => void act({ type: "pass" })}
          onMark={(cell) => void act({ type: "mark", cell })}
          onWild={(cell) => void act({ type: "wild", cell })}
          onRematchVote={() => void act({ type: "rematchVote" })}
          onPlayAgain={() => void act({ type: "start" })}
          onBackLobby={() => void act({ type: "backToLobby" })}
          onBackMenu={leaveScreen}
          onLeaveRoom={() => void leaveRoom()}
          wins={wins}
          diceStyle={activeDice}
          cardTheme={activeTheme}
          onOpenDice={() => setDiceLockerOpen(true)}
        />
      );
    }
  } else if (view === "local-game" && local) {
    const active = local.players[local.turnIndex] ?? local.players[0];
    const localWinner = local.players.find((player) => player.id === local.winnerId) ?? null;
    const human = local.players.find((player) => !player.computer) ?? active;
    const vsComputer = local.players.some((player) => player.computer);
    /* Against the computer you always see and mark your own card. */
    const shown = vsComputer ? human : active;
    const localPlayers: UiPlayer[] = local.players.map((player) => ({
      id: player.id,
      name: player.name,
      avatar: player.avatar,
      isHost: player.isHost,
      ready: player.ready,
      markedCount: player.marked.length,
      rerolls: player.rerolls,
      wins: player.wins ?? 0,
      points: player.points ?? 0,
      isWinner: local.status === "finished" && player.id === local.winnerId,
      computer: player.computer,
      characterId: player.characterId,
      card: player.card,
      marked: player.marked,
    }));

    screen = (
      <GamePanel
        mode={vsComputer ? "computer" : "local"}
        status={local.status}
        round={local.round}
        tournamentRound={local.tournamentRound ?? 0}
        settings={local.settings}
        players={localPlayers}
        viewerId={shown.id}
        activePlayerId={active.id}
        activePlayerName={active.name}
        phase={local.phase}
        dice={local.dice}
        available={availableNumbers(local.dice)}
        bonusRoll={local.bonusRoll}
        card={shown.card}
        marked={shown.marked}
        powerUps={shown.powerUps}
        winnerId={local.winnerId}
        winnerName={localWinner?.name ?? ""}
        winningCells={local.winningCells}
        winningPattern={local.winningPattern}
        winningCard={localWinner?.card ?? null}
        winningMarked={localWinner?.marked ?? []}
        result={local.result}
        log={local.log.slice(-24)}
        rematchCount={0}
        rematchVoted={false}
        isHost={local.hostId === shown.id}
        busy={false}
        note={localNote}
        turnStartedAt={local.turnStartedAt}
        copiedCode={false}
        copiedLink={false}
        onCopyCode={() => {}}
        onCopyLink={() => {}}
        onRoll={() => localAct("roll")}
        onReroll={() => localAct("reroll")}
        onPass={() => localAct("pass")}
        onMark={localMark}
        onWild={localWild}
        onRematchVote={() => {}}
        onPlayAgain={dailyDate ? localHome : localPlayAgain}
        onBackSetup={dailyDate ? undefined : localBackSetup}
        onBackMenu={localHome}
        daily={Boolean(dailyDate)}
        dailyNote={
          dailyDate && dailyOutcome
            ? dailyOutcome.won
              ? `Daily run: ${dailyOutcome.run} ${dailyOutcome.run === 1 ? "day" : "days"}${
                  dailyOutcome.bonus > 0 ? ` · +${dailyOutcome.bonus} bonus win!` : ""
                }`
              : `Today's try is used. Next game in ${formatResetCountdown(msToNextEasternDay())}.`
            : ""
        }
        wins={wins}
        diceStyle={activeDice}
        cardTheme={activeTheme}
        onOpenDice={() => setDiceLockerOpen(true)}
        signIn={!viewer}
      />
    );
  } else if (view === "computer-setup") {
    const opponent = characterById(opponentId) ?? CHARACTERS[0];
    const opponents = computerOpponents(opponentId, opponentCount);
    screen = (
      <section className="db-pop space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <BackButton onClick={() => setView("menu")} label="Main menu" />
            <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">
              Play against the computer
            </h1>
            <p className="mt-1 max-w-2xl text-[12.5px] leading-5 text-white/55">
              Pick a studio character to play against. Add up to 7 computers. Each computer rolls,
              re-rolls and marks its own card. No account needed.
            </p>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:items-start">
          <div className="space-y-4">
            <div className={cx(PANEL, "p-4 sm:p-6")}>
              <h2 className="text-sm font-black text-white">Your seat</h2>
              <p className="mt-1 text-[11.5px] leading-4 text-white/50">
                Pick your name and the face beside it.
              </p>
              <label className="mt-3 flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-2.5 py-2 transition focus-within:border-cyan-300/50 focus-within:bg-white/[0.07]">
                <Avatar avatar={soloAvatar} size="sm" />
                <span className="sr-only">Your name</span>
                <input
                  value={names[0] ?? ""}
                  onChange={(event) => {
                    const value = event.target.value.slice(0, 18);
                    setNames((old) => old.map((name, idx) => (idx === 0 ? value : name)));
                  }}
                  maxLength={18}
                  placeholder="Player 1"
                  autoComplete="off"
                  className="min-w-0 flex-1 bg-transparent text-[12.5px] font-bold text-white outline-none placeholder:text-white/30"
                />
              </label>
              <AvatarPicker
                value={soloAvatar}
                onChange={(index) => {
                  setSoloAvatar(index);
                  playSound("click");
                }}
              />
              <button
                type="button"
                onClick={() => setDiceLockerOpen(true)}
                aria-label={`Change dice, ${unlockedCount} of ${DICE_STYLES.length} unlocked`}
                className="mt-3 flex w-full items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-left transition hover:bg-white/10"
              >
                <span className="flex items-center gap-2">
                  <PipDie value={5} tone={0} size="xs" diceStyle={activeDice} />
                  <PipDie value={2} tone={1} size="xs" diceStyle={activeDice} />
                  <span>
                    <span className="block text-[12px] font-bold text-white">
                      {activeDice.name} dice
                    </span>
                    <span className="block text-[10px] text-white/50">
                      {unlockedCount} of {DICE_STYLES.length} unlocked · {wins} games won
                    </span>
                  </span>
                </span>
                <span className="shrink-0 text-[11px] font-bold text-cyan-200">Change</span>
              </button>
            </div>

            <div className={cx(PANEL, "p-4 sm:p-6")}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-black text-white">Choose your opponent</h2>
                  <p className="mt-1 text-[11.5px] leading-4 text-white/50">
                    The avatar players from the other TryTools games.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-fuchsia-300/15 px-2.5 py-1 text-[10.5px] font-bold text-fuchsia-200 ring-1 ring-fuchsia-300/30">
                  <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                  Computer
                </span>
              </div>

              <div className="mt-3">
                <p className="text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase">
                  Computer players
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {OPPONENT_COUNTS.map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setOpponentCount(count)}
                      aria-pressed={opponentCount === count}
                      aria-label={`${count} computer ${count === 1 ? "opponent" : "opponents"}`}
                      className={cx(
                        "h-9 min-w-9 rounded-xl px-2.5 text-[12px] font-black ring-1 transition",
                        opponentCount === count
                          ? "bg-amber-300 text-[#24104f] shadow-[0_3px_0_#b45309] ring-amber-200"
                          : "bg-white/[0.05] text-white/70 ring-white/10 hover:bg-white/10"
                      )}
                    >
                      {count}
                    </button>
                  ))}
                  <span className="ml-1 text-[11px] font-semibold text-white/55">
                    {opponentCount + 1} players at the table
                  </span>
                </div>
                <p className="mt-1.5 text-[10.5px] leading-4 text-white/45">
                  You plus {opponentCount} {opponentCount === 1 ? "computer" : "computers"}. The
                  first computer is the character you pick. Extra computers get the next characters.
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {opponents.map((item) => {
                    const person = characterById(item.characterId);
                    if (!person) return null;
                    return (
                      <span
                        key={item.characterId}
                        className="inline-flex items-center gap-1 rounded-full bg-white/10 py-0.5 pr-2 pl-1 text-[10px] font-bold text-white/80"
                      >
                        <img
                          src={person.image}
                          alt=""
                          width={512}
                          height={512}
                          className="h-5 w-5 rounded-full object-cover"
                        />
                        {person.name}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {CHARACTERS.map((person) => {
                  const selected = person.id === opponent.id;
                  return (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => {
                        setOpponentId(person.id);
                        playSound("click");
                      }}
                      aria-pressed={selected}
                      aria-label={`Play against ${person.name}, ${person.role}`}
                      className={cx(
                        "flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-2.5 text-center transition",
                        selected
                          ? "border-amber-300 bg-amber-300/15 shadow-[0_0_18px_rgba(252,211,77,0.22)]"
                          : "border-white/10 bg-white/[0.04] hover:bg-white/10"
                      )}
                    >
                      <img
                        src={person.image}
                        alt=""
                        width={512}
                        height={512}
                        className="h-14 w-14 rounded-full bg-[#1c114f] object-cover"
                        style={{ boxShadow: `0 0 0 2px ${person.accent}` }}
                      />
                      <span className="text-[11px] leading-tight font-bold text-white">
                        {person.name}
                      </span>
                      <span className="text-[9.5px] leading-tight text-white/45">
                        {person.role}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className={cx(PANEL, "p-4 sm:p-6")}>
              <h2 className="text-sm font-black text-white">House rules</h2>
              <p className="mt-1 text-[11.5px] leading-4 text-white/50">
                Pick the winning pattern and extra rules for this game.
              </p>
              <div className="mt-3">
                <SettingsPanel
                  settings={settings}
                  onChange={changeSettings}
                  showPlayerCount={false}
                  showTimer={false}
                  footerNote="Turn timers and room codes are for online rooms."
                />
              </div>
            </div>
            <button
              type="button"
              onClick={startComputerGame}
              className={cx(BTN_PRIMARY, "w-full")}
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {opponentCount === 1
                ? `Play against ${opponent.name}`
                : `Start game with ${opponentCount + 1} players`}
            </button>
            <button
              type="button"
              onClick={() => setView("menu")}
              className={cx(BTN_SECONDARY, "w-full")}
            >
              Back to main menu
            </button>
          </div>
        </div>
      </section>
    );
  } else if (view === "local-setup") {
    screen = (
      <section className="db-pop space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <BackButton onClick={() => setView("menu")} label="Main menu" />
            <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">Play on this device</h1>
            <p className="mt-1 max-w-2xl text-[12.5px] leading-5 text-white/55">
              Pass one phone, tablet or computer around. Pick 2 to 8 players, and the table shows the
              active player&apos;s card each turn. No account needed.
            </p>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] lg:items-start">
          <div className={cx(PANEL, "p-4 sm:p-6")}>
            <h2 className="text-sm font-black text-white">Who is playing?</h2>
            <p className="mt-1 text-[11.5px] leading-4 text-white/50">
              Each player gets a colour and an avatar for this game.
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {PLAYER_COUNT_OPTIONS.map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setLocalCount(count)}
                  aria-pressed={localCount === count}
                  className={cx(
                    "h-10 min-w-10 rounded-xl px-3 text-[13px] font-black ring-1 transition",
                    localCount === count
                      ? "bg-amber-300 text-[#24104f] shadow-[0_3px_0_#b45309] ring-amber-200"
                      : "bg-white/[0.05] text-white/70 ring-white/10 hover:bg-white/10"
                  )}
                >
                  {count}
                </button>
              ))}
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {Array.from({ length: localCount }, (_, index) => (
                <label
                  key={index}
                  className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-2.5 py-2 transition focus-within:border-cyan-300/50 focus-within:bg-white/[0.07]"
                >
                  <Avatar avatar={index} size="sm" />
                  <span className="sr-only">Player {index + 1} name</span>
                  <input
                    value={names[index] ?? ""}
                    onChange={(event) => {
                      const value = event.target.value.slice(0, 18);
                      setNames((old) => old.map((name, idx) => (idx === index ? value : name)));
                    }}
                    maxLength={18}
                    placeholder={`Player ${index + 1}`}
                    autoComplete="off"
                    className="min-w-0 flex-1 bg-transparent text-[12.5px] font-bold text-white outline-none placeholder:text-white/30"
                  />
                </label>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setDiceLockerOpen(true)}
              aria-label={`Change dice, ${unlockedCount} of ${DICE_STYLES.length} unlocked`}
              className="mt-4 flex w-full items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-left transition hover:bg-white/10"
            >
              <span className="flex items-center gap-2">
                <PipDie value={5} tone={0} size="xs" diceStyle={activeDice} />
                <PipDie value={2} tone={1} size="xs" diceStyle={activeDice} />
                <span>
                  <span className="block text-[12px] font-bold text-white">
                    {activeDice.name} dice
                  </span>
                  <span className="block text-[10px] text-white/50">
                    {unlockedCount} of {DICE_STYLES.length} unlocked · {wins} games won
                  </span>
                </span>
              </span>
              <span className="shrink-0 text-[11px] font-bold text-cyan-200">Change</span>
            </button>

            <div className="mt-4 rounded-2xl bg-white/[0.05] px-3 py-3 text-[11.5px] leading-4 text-white/55">
              <span className="font-bold text-white/80">Dice rule:</span> roll two six-sided dice.
              A 1 and a 6 let you mark 1, 6, 16 or 61. Mark one space per roll. If the dice cannot
              make a space on your card, re-roll up to 3 times per game. With no re-rolls left, pass
              the turn.
            </div>
          </div>

          <div className="space-y-4">
            <div className={cx(PANEL, "p-4 sm:p-6")}>
              <h2 className="text-sm font-black text-white">House rules</h2>
              <p className="mt-1 text-[11.5px] leading-4 text-white/50">
                Pick the winning pattern and extra rules for this game.
              </p>
              <div className="mt-3">
                <SettingsPanel
                  settings={settings}
                  onChange={changeSettings}
                  showPlayerCount={false}
                  showTimer={false}
                  footerNote="Turn timers and room codes are for online rooms."
                />
              </div>
            </div>
            <button type="button" onClick={startLocalGame} className={cx(BTN_PRIMARY, "w-full")}>
              <Play className="h-4 w-4" aria-hidden="true" />
              Start game with {localCount} players
            </button>
            <button
              type="button"
              onClick={() => setView("menu")}
              className={cx(BTN_SECONDARY, "w-full")}
            >
              Back to main menu
            </button>
          </div>
        </div>
      </section>
    );
  } else if (view === "how") {
    screen = (
      <section className="db-pop space-y-4">
        <div>
          <BackButton onClick={() => setView("menu")} label="Main menu" />
          <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">How to play Dice Bingo</h1>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-5 text-white/55">
            Two dice. One card. Be the first to finish the winning pattern.
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <article className={cx(PANEL, "p-5")}>
            <h2 className="flex items-center gap-2 text-sm font-black text-white">
              <Dices className="h-4 w-4 text-amber-300" aria-hidden="true" />
              A turn in five steps
            </h2>
            <ol className="mt-3 space-y-2 text-[12.5px] leading-5 text-white/70">
              <li>
                <span className="font-bold text-white">1. Roll.</span> Two six-sided dice show two
                faces from 1 to 6. You always use two dice.
              </li>
              <li>
                <span className="font-bold text-white">2. Mark one space.</span> Use a face on its
                own, or join the two faces into a two-digit number in either order. A 1 and a 6 let
                you mark 1, 6, 16 or 61. Pick one glowing space on your card.
              </li>
              <li>
                <span className="font-bold text-white">3. End of roll.</span> Your turn ends after
                that one mark, and the next player rolls.
              </li>
              <li>
                <span className="font-bold text-white">4. No match.</span> If the dice cannot make
                an unmarked number on your card, re-roll. You get up to 3 re-rolls per game. With no
                re-rolls left, pass the turn to the next player.
              </li>
              <li>
                <span className="font-bold text-white">5. Win.</span> The first player to finish the
                room&apos;s pattern wins the round.
              </li>
            </ol>
          </article>

          <article className={cx(PANEL, "p-5")}>
            <h2 className="flex items-center gap-2 text-sm font-black text-white">
              <Sparkles className="h-4 w-4 text-fuchsia-300" aria-hidden="true" />
              Cards and the dice numbers
            </h2>
            <p className="mt-3 text-[12.5px] leading-5 text-white/70">
              Two six-sided dice show faces from 1 to 6. You can join the two faces into a
              two-digit number in either order. Each 5 by 5 card holds 24 different numbers from 1
              to 66, plus one FREE centre that is always marked. No number appears twice on one
              card.
            </p>
            <p className="mt-2 text-[12.5px] leading-5 text-white/70">
              A 1 and a 6 let you mark 1, 6, 16 or 61. A 5 and a 2 let you mark 5, 2, 25 or 52. You
              mark one space per roll. The highest number on a card is 66.
            </p>
            <p className="mt-2 text-[12px] leading-5 text-white/50">
              Every player gets a different card. Only that player can mark it.
            </p>
          </article>

          <article className={cx(PANEL, "p-5")}>
            <h2 className="flex items-center gap-2 text-sm font-black text-white">
              <Zap className="h-4 w-4 text-amber-300" aria-hidden="true" />
              Re-rolls, bonus rolls and power-ups
            </h2>
            <ul className="mt-3 space-y-2 text-[12.5px] leading-5 text-white/70">
              <li>
                <span className="font-bold text-white">Re-roll:</span> when the dice make no
                unmarked space on your card, you can re-roll both dice. Each player gets 3 re-rolls
                per game. You can pass the turn instead. With no re-rolls left, you must pass.
              </li>
              <li>
                <span className="font-bold text-white">Bonus roll:</span> when this setting is on, a
                double or a total of 7 on a roll where you mark gives one more roll.
              </li>
              <li>
                <span className="font-bold text-white">Wild Card:</span> in Advanced games with
                power-ups on, mark any one unmarked numbered space instead of a roll. Each player
                gets one Wild Card per round.
              </li>
            </ul>
          </article>

          <article className={cx(PANEL, "p-5")}>
            <h2 className="flex items-center gap-2 text-sm font-black text-white">
              <Trophy className="h-4 w-4 text-amber-300" aria-hidden="true" />
              Patterns, rooms and settings
            </h2>
            <ul className="mt-3 space-y-2 text-[12.5px] leading-5 text-white/70">
              <li>
                <span className="font-bold text-white">Line:</span> any row, column or diagonal.
              </li>
              <li>
                <span className="font-bold text-white">X pattern:</span> both diagonals at once.
              </li>
              <li>
                <span className="font-bold text-white">Four corners:</span> all four corner spaces.
              </li>
              <li>
                <span className="font-bold text-white">Full house:</span> all 24 numbered spaces.
              </li>
              <li>
                <span className="font-bold text-white">Best of 3:</span> keep playing until one
                player gets 3 bingos. A bingo is four corners, a row, a column or a diagonal. The
                cards stay the same for the whole match.
              </li>
              <li>
                <span className="font-bold text-white">Tournament:</span> play 3, 5 or 7 rounds.
                Each round win earns 1 point. The most points at the end win the trophy and a
                Champion title. A played tournament win also counts as one game won.
              </li>
              <li>
                <span className="font-bold text-white">Daily challenge:</span> one game each day
                against Nadia Vale. Every player gets the same cards that day, and roll number
                1, 2, 3 and so on always gives the same dice to everyone. Re-rolls and passes do
                not change your later dice. The challenge resets at midnight Eastern time. You get one try
                per day. Win 3 days in a row for +1 bonus win; a loss starts the run again.
              </li>
              <li>
                <span className="font-bold text-white">Dice locker and achievements:</span> pick
                your dice from 20 styles and your card from 12 themes. You start with 2 of each.
                Every 5 games you win opens 2 more of each. Earn achievements, trophies and
                titles as you play. Sign in to save your progress to your account on every
                device. Guests keep progress in this browser, and it moves to the account on the
                first sign-in.
              </li>
              <li>
                <span className="font-bold text-white">Online rooms:</span> 2 to 8 players share a
                6-character room code. The server rolls the dice and checks every mark, so every
                screen sees the same game. A player who reloads or comes back to the link keeps their
                seat and card.
              </li>
              <li>
                <span className="font-bold text-white">Turn timer:</span> if time runs out, the game
                finishes that turn for the player, then passes it on.
              </li>
            </ul>
          </article>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setView("local-setup")}
            className={BTN_PRIMARY}
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            Play on this device
          </button>
          <button
            type="button"
            onClick={() => {
              setCreateNote("");
              setView("create");
            }}
            className={BTN_CYAN}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create online room
          </button>
          <button type="button" onClick={() => setView("menu")} className={BTN_SECONDARY}>
            Back to main menu
          </button>
        </div>
      </section>
    );
  } else if (view === "create") {
    screen = (
      <section className="db-pop space-y-4">
        <div>
          <BackButton onClick={() => setView("menu")} label="Main menu" />
          <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">Create an online room</h1>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-5 text-white/55">
            Pick the rules, open the room, then send the code to your friends. Up to 8 players can
            join.
          </p>
        </div>

        {!viewer ? (
          <SignInGate
            title="Sign in to open a room"
            note="An online room needs a name and a seat that survives a reload. Any free TryTools account can play."
            nextPath={nextPathForGate()}
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
            <div className={cx(PANEL, "p-4 sm:p-6")}>
              <h2 className="text-sm font-black text-white">Room settings</h2>
              <p className="mt-1 text-[11.5px] leading-4 text-white/50">
                These rules lock when the round starts. You can change them in the lobby.
              </p>
              <div className="mt-3">
                <SettingsPanel
                  settings={settings}
                  onChange={changeSettings}
                  disabled={creating}
                  showPlayerCount
                  showTimer
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className={cx(PANEL, "p-4 sm:p-6")}>
                <p className="text-sm font-black text-white">Your seat</p>
                <p className="mt-1 text-[11.5px] leading-4 text-white/50">
                  You play as <span className="font-bold text-white">{viewer.name}</span>. Your
                  friends see this face beside your name.
                </p>
                <AvatarPicker
                  value={hostAvatar}
                  onChange={(index) => {
                    setHostAvatar(index);
                    playSound("click");
                  }}
                  disabled={creating}
                />
              </div>

              {createNote && (
                <p
                  role="alert"
                  className="rounded-2xl border border-rose-400/30 bg-rose-500/15 px-3 py-2.5 text-[12px] font-semibold text-rose-100"
                >
                  {createNote}
                </p>
              )}

              <button
                type="button"
                onClick={() => void createRoom()}
                disabled={creating}
                className={cx(BTN_PRIMARY, "w-full")}
              >
                {creating ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="h-4 w-4" aria-hidden="true" />
                )}
                Create room
              </button>
              <p className="text-center text-[11px] leading-4 text-white/45">
                You will get a 6-character code and an invite link. The room holds{" "}
                {settings.maxPlayers} players, including you.
              </p>
            </div>
          </div>
        )}
      </section>
    );
  } else if (view === "join") {
    const previewCode = joinCode.trim().toLowerCase();
    screen = (
      <section className="db-pop space-y-4">
        <div>
          <BackButton onClick={() => goMenu()} label="Main menu" />
          <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">Join an online room</h1>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-5 text-white/55">
            Enter the 6-character room code from your friend. You can also open the invite link
            directly.
          </p>
        </div>

        {!viewer ? (
          <>
            {CODE_PATTERN.test(previewCode) && (
              <div
                className={cx(
                  PANEL,
                  "mx-auto flex max-w-lg flex-wrap items-center justify-between gap-3 p-4"
                )}
              >
                <div>
                  <p className="text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase">
                    Invited to room
                  </p>
                  <p className="mt-1 font-mono text-2xl font-black tracking-[0.28em] text-amber-200">
                    {previewCode.toUpperCase()}
                  </p>
                </div>
                <Dices className="h-9 w-9 text-cyan-200" aria-hidden="true" />
              </div>
            )}
            <SignInGate
              title={CODE_PATTERN.test(previewCode) ? "Sign in to join this room" : "Sign in to play online"}
              note={
                CODE_PATTERN.test(previewCode)
                  ? "Your friend is waiting in the lobby. Sign in and you will come straight back to this room."
                  : "Online rooms use your TryTools name and keep your seat if the page reloads."
              }
              nextPath={nextPathForGate()}
            />
          </>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
            <div className={cx(PANEL, "mx-auto w-full max-w-lg p-5 sm:p-6")}>
              <label
                htmlFor="dice-bingo-code"
                className="text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase"
              >
                Room code
              </label>
              <input
                id="dice-bingo-code"
                value={joinCode}
                onChange={(event) => {
                  setJoinCode(event.target.value.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6));
                  setJoinError("");
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void joinFromForm();
                  }
                }}
                maxLength={6}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                placeholder="ABC123"
                className="mt-2 w-full rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-4 text-center font-mono text-3xl font-black tracking-[0.35em] text-amber-200 uppercase outline-none placeholder:text-white/20 focus:border-cyan-300/60 focus:bg-white/[0.09]"
              />
              {joinError && (
                <p role="alert" className="mt-2 text-center text-[12px] font-semibold text-rose-300">
                  {joinError}
                </p>
              )}
              <button
                type="button"
                onClick={() => void joinFromForm()}
                disabled={joining || joinCode.trim().length !== 6}
                className={cx(BTN_CYAN, "mt-4 w-full")}
              >
                {joining ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Users className="h-4 w-4" aria-hidden="true" />
                )}
                Join room
              </button>
              <p className="mt-3 text-center text-[11px] leading-4 text-white/45">
                Ask the host for the code or the invite link. The game must still be in its lobby.
              </p>
            </div>

            <div className={cx(PANEL, "p-4 sm:p-6")}>
              <p className="text-sm font-black text-white">Your seat</p>
              <p className="mt-1 text-[11.5px] leading-4 text-white/50">
                You play as <span className="font-bold text-white">{viewer.name}</span>. Pick a face
                for the lobby.
              </p>
              <AvatarPicker
                value={hostAvatar}
                onChange={(index) => {
                  setHostAvatar(index);
                  playSound("click");
                }}
                disabled={joining}
              />
            </div>
          </div>
        )}
      </section>
    );
  } else if (view === "menu") {
    const gateNext = "/tools/dice-bingo";
    screen = (
      <section className="db-pop">
        <div className="grid gap-6 lg:grid-cols-[1.02fr_0.98fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/25 bg-amber-300/10 px-3 py-1.5 text-[10px] font-black tracking-[0.2em] text-amber-200 uppercase">
              <Dices className="h-3.5 w-3.5" aria-hidden="true" />
              Multiplayer dice bingo
            </span>
            <h1 className="mt-4 text-5xl leading-[0.9] font-black tracking-tight sm:text-7xl">
              <span className="bg-gradient-to-r from-amber-200 via-pink-300 to-cyan-300 bg-clip-text text-transparent drop-shadow-[0_4px_0_rgba(0,0,0,0.25)]">
                DICE
              </span>
              <br />
              <span className="bg-gradient-to-r from-cyan-200 via-sky-300 to-fuchsia-300 bg-clip-text text-transparent drop-shadow-[0_4px_0_rgba(0,0,0,0.25)]">
                BINGO
              </span>
            </h1>
            <p className="mt-4 max-w-lg text-[14px] leading-6 text-white/70">
              Roll two dice. Mark your card. Complete a line first. Play with 2 to 8 friends on one
              device, play against a computer character, or open a private room and share the code.
            </p>

            <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-semibold text-white/65">
              {["2–8 players", "Play vs computer", "Two six-sided dice", "5×5 cards", "Rooms with a code"].map(
                (item) => (
                  <span
                    key={item}
                    className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1"
                  >
                    {item}
                  </span>
                )
              )}
            </div>

            <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  playSound("click");
                  setView("local-setup");
                }}
                className={BTN_PRIMARY}
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Play on this device
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound("click");
                  setView("computer-setup");
                }}
                className={BTN_PRIMARY}
              >
                <Bot className="h-4 w-4" aria-hidden="true" />
                Play vs computer
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound("click");
                  setCreateNote("");
                  setView("create");
                }}
                className={BTN_CYAN}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create online room
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound("click");
                  setJoinError("");
                  setView("join");
                }}
                className={BTN_SECONDARY}
              >
                <Users className="h-4 w-4" aria-hidden="true" />
                Join with a room code
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound("click");
                  setView("how");
                }}
                className={BTN_SECONDARY}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                How to play
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {(() => {
              const today = dailyToday || dailyKey();
              const done = !canPlayDaily(progress, today);
              const wonToday = progress.dailyWon === today;
              const run = dailyRunNow(progress, today);
              const toBonus = run % DAILY_RUN_FOR_BONUS === 0 ? DAILY_RUN_FOR_BONUS : DAILY_RUN_FOR_BONUS - (run % DAILY_RUN_FOR_BONUS);
              return (
                <div className={cx(PANEL, "mt-4 p-3.5 sm:p-4")}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-[12px] font-black text-amber-200">
                      <Trophy className="h-4 w-4" aria-hidden="true" />
                      Daily challenge · {today}
                    </p>
                    <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-white/70">
                      {run > 0 ? `${run}-day win run` : "No win run"}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11.5px] leading-4 text-white/60">
                    One game against Nadia Vale. Every player gets the same cards, and the same
                    dice on every roll, today. One try per day. Win {DAILY_RUN_FOR_BONUS} days in a
                    row for +1 bonus win.
                  </p>
                  <button
                    type="button"
                    onClick={() => void startDaily()}
                    disabled={!dailyToday || done}
                    className={cx(BTN_PRIMARY, "mt-3 w-full")}
                  >
                    <Trophy className="h-4 w-4" aria-hidden="true" />
                    {!dailyToday
                      ? "Loading today's challenge…"
                      : done
                        ? wonToday
                          ? "Won today · come back tomorrow"
                          : "Tried today · come back tomorrow"
                        : "Play today's challenge"}
                  </button>
                  {done && (
                    <p className="mt-2 text-center text-[10.5px] text-white/50">
                      {wonToday
                        ? run % DAILY_RUN_FOR_BONUS === 0
                          ? `+1 bonus win earned. ${toBonus} more days for the next bonus.`
                          : `${toBonus} more ${toBonus === 1 ? "day" : "days"} in a row for +1 bonus win.`
                        : "A new challenge opens at midnight Eastern time."}
                    </p>
                  )}
                </div>
              );
            })()}

            {viewer ? (
              <p className="mt-4 flex flex-wrap items-center gap-2 text-[12px] text-white/55">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2.5 py-1 font-semibold text-emerald-200 ring-1 ring-emerald-300/25">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Signed in as {viewer.name}
                </span>
                Online rooms are ready. Pass-and-play works without an account too.
              </p>
            ) : (
              <p className="mt-4 text-[12px] leading-5 text-white/55">
                Online rooms need a free account. Pass-and-play works right now.{" "}
                <Link
                  href={`/login?next=${encodeURIComponent(gateNext)}`}
                  className="font-bold text-cyan-200 underline decoration-cyan-300/40 underline-offset-2 hover:text-cyan-100"
                >
                  Sign in
                </Link>{" "}
                or{" "}
                <Link
                  href={`/register?next=${encodeURIComponent(gateNext)}`}
                  className="font-bold text-cyan-200 underline decoration-cyan-300/40 underline-offset-2 hover:text-cyan-100"
                >
                  create an account
                </Link>
                .
              </p>
            )}
          </div>

          <div className="relative mx-auto w-full max-w-[470px]">
            <div
              aria-hidden="true"
              className="absolute inset-8 rounded-full bg-fuchsia-500/25 blur-3xl"
            />
            <div className="pointer-events-none relative select-none" aria-hidden="true">
              <div className="db-float">
                <BingoCard
                  card={SAMPLE_CARD}
                  marked={[0, 1, 2, 3, 4, 7, 13, 17, 21]}
                  winningCells={[0, 1, 2, 3, 4]}
                  accent="#38bdf8"
                  theme={activeTheme}
                />
              </div>
              <div className="absolute -right-2 -bottom-5 rotate-[12deg] drop-shadow-2xl sm:-right-5">
                <PipDie value={2} tone={1} size="lg" diceStyle={activeDice} />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {[
            {
              title: "Faces and joined numbers",
              note: "A 1 and a 6 let you mark 1, 6, 16 or 61. Mark one space per roll, with up to 3 re-rolls when the dice miss.",
              icon: <Dices className="h-5 w-5 text-amber-300" aria-hidden="true" />,
            },
            {
              title: "Cards built for the dice",
              note: "Every card holds 24 different numbers from 1 to 66. No number appears twice on one card.",
              icon: <Sparkles className="h-5 w-5 text-fuchsia-300" aria-hidden="true" />,
            },
            {
              title: "Play together",
              note: "Pass one device, or open a room for up to 8 players with a code and turn timer.",
              icon: <Users className="h-5 w-5 text-cyan-300" aria-hidden="true" />,
            },
          ].map((item) => (
            <div key={item.title} className={cx(PANEL, "p-4")}>
              <div className="flex items-center gap-2">
                {item.icon}
                <h2 className="text-[13px] font-black text-white">{item.title}</h2>
              </div>
              <p className="mt-1.5 text-[11.5px] leading-4 text-white/55">{item.note}</p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <div className="db-root relative overflow-hidden bg-[#08051e] py-5 text-white sm:py-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(circle at 12% 4%, rgba(124,58,237,0.55) 0, transparent 42%), radial-gradient(circle at 88% 12%, rgba(37,99,235,0.42) 0, transparent 40%), radial-gradient(circle at 50% 100%, rgba(236,72,153,0.25) 0, transparent 48%), linear-gradient(160deg, #130a3a 0%, #1b0f4d 48%, #0b0926 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.8) 0.7px, transparent 0.7px)",
          backgroundSize: "26px 26px",
        }}
      />
      <style>{GLOBAL_CSS}</style>

      <div className="relative mx-auto w-full max-w-6xl px-4 sm:px-6">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1" aria-hidden="true">
              <PipDie value={5} tone={0} size="xs" diceStyle={activeDice} />
              <PipDie value={3} tone={1} size="xs" diceStyle={activeDice} />
            </div>
            <div>
              <p className="text-sm leading-4 font-black tracking-[0.18em] text-white">DICE BINGO</p>
              <p className="text-[9.5px] font-semibold tracking-[0.16em] text-white/40 uppercase">
                Roll · Mark · Win
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {viewer ? (
              <span className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold text-white/70 sm:inline-flex">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                {viewer.name}
              </span>
            ) : (
              <Link
                href={`/login?next=${encodeURIComponent("/tools/dice-bingo")}`}
                className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold text-white/70 transition hover:bg-white/10 sm:inline-flex"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                Sign in for online rooms
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                playSound("click");
                setDiceLockerOpen(true);
              }}
              aria-label={`Dice locker, ${unlockedCount} of ${DICE_STYLES.length} dice unlocked`}
              title="Dice locker"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 text-[11px] font-semibold text-white/70 transition hover:bg-white/10 hover:text-white"
            >
              <Dices className="h-4 w-4 text-amber-300" aria-hidden="true" />
              Dice {unlockedCount}/{DICE_STYLES.length}
            </button>
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={soundOn}
              aria-label={soundOn ? "Mute game sounds" : "Turn game sounds on"}
              title={soundOn ? "Sound on" : "Sound off"}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 text-[11px] font-semibold text-white/70 transition hover:bg-white/10 hover:text-white"
            >
              {soundOn ? (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{soundOn ? "Sound" : "Muted"}</span>
            </button>
          </div>
        </header>

        {screen}
      </div>

      {(unlockNotice.dice.length > 0 || unlockNotice.themes.length > 0) && (
        <div
          role="status"
          className="db-pop fixed bottom-4 left-1/2 z-[95] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-2xl border border-amber-300/40 bg-gradient-to-br from-[#3a247f] to-[#1c114f] p-3 shadow-[0_20px_50px_rgba(0,0,0,0.55)]"
        >
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-300/20 text-amber-200">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-black text-amber-200">
                {unlockNotice.dice.length > 0 && unlockNotice.themes.length > 0
                  ? "New dice and card themes unlocked!"
                  : unlockNotice.themes.length > 0
                    ? "New card themes unlocked!"
                    : "New dice unlocked!"}
              </p>
              <p className="truncate text-[11px] text-white/75">
                {[...unlockNotice.dice, ...unlockNotice.themes].join(" and ")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setUnlockNotice({ dice: [], themes: [] });
                setDiceLockerOpen(true);
              }}
              className="shrink-0 rounded-xl bg-amber-300 px-2.5 py-1.5 text-[11px] font-black text-[#24104f] transition hover:bg-amber-200"
            >
              Open locker
            </button>
            <button
              type="button"
              onClick={() => setUnlockNotice({ dice: [], themes: [] })}
              aria-label="Dismiss unlock notice"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10 text-white/70 transition hover:bg-white/20"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {badgeNotice && (
        <div
          role="status"
          className={cx(
            "db-pop fixed left-1/2 z-[95] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-2xl border border-amber-300/40 bg-gradient-to-br from-[#3a247f] to-[#1c114f] p-3 shadow-[0_20px_50px_rgba(0,0,0,0.55)]",
            unlockNotice.dice.length > 0 || unlockNotice.themes.length > 0 ? "bottom-24" : "bottom-4"
          )}
        >
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-300/20 text-amber-200">
              <Trophy className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-black text-amber-200">{badgeNotice.title}</p>
              <p className="truncate text-[11px] text-white/75">{badgeNotice.lines.join(" · ")}</p>
            </div>
            <button
              type="button"
              onClick={() => setBadgeNotice(null)}
              aria-label="Dismiss reward notice"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10 text-white/70 transition hover:bg-white/20"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {diceLockerOpen && (
        <DiceLocker
          progress={progress}
          selectedId={activeDice.id}
          signedIn={Boolean(viewer)}
          onSelect={(id) => void pickLook("dice", id)}
          onSelectTheme={(id) => void pickLook("theme", id)}
          onClose={() => setDiceLockerOpen(false)}
        />
      )}
    </div>
  );
}
