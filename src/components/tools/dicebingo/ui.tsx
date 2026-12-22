"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { Check, Copy, Crown, Dices, Lock, Star, Timer, Trophy, Users, X } from "lucide-react";
import { characterById } from "@/lib/characters";
import {
  AVATARS,
  AVATAR_COLORS,
  CARD_THEMES,
  DICE_ACHIEVEMENTS,
  DICE_STYLES,
  FREE_CELL,
  GAME_TYPE_OPTIONS,
  PATTERN_OPTIONS,
  PLAYER_COUNT_OPTIONS,
  TIMER_OPTIONS,
  TOURNAMENT_ROUND_OPTIONS,
  avatarFor,
  closestTarget,
  diceTitle,
  diceUnlockWins,
  nextDiceUnlock,
  patternName,
  powerUpsOn,
  themeUnlockWins,
  themeUnlocked,
  unlockedDiceCount,
  unlockedThemeCount,
  type BingoPattern,
  type CardTheme,
  type DiceBingoSettings,
  type DiceProgress,
  type DiceStyle,
  type TournamentRounds,
  type TurnTimer,
} from "@/lib/dicebingo/engine";

type DiceLeaderRow = {
  name: string;
  wins: number;
  tournamentWins: number;
  title: string;
};

export const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-amber-300 via-orange-400 to-pink-500 px-5 py-3 text-sm font-extrabold text-[#1b0b3b] shadow-[0_7px_0_#9a3412,0_14px_26px_rgba(249,115,22,0.3)] transition active:translate-y-1 active:shadow-[0_2px_0_#9a3412] disabled:cursor-not-allowed disabled:opacity-40 disabled:active:translate-y-0 disabled:active:shadow-[0_7px_0_#9a3412]";
export const BTN_CYAN =
  "inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-cyan-300 via-sky-400 to-indigo-500 px-5 py-3 text-sm font-extrabold text-[#111238] shadow-[0_7px_0_#3730a3,0_14px_26px_rgba(56,189,248,0.28)] transition active:translate-y-1 active:shadow-[0_2px_0_#3730a3] disabled:cursor-not-allowed disabled:opacity-40 disabled:active:translate-y-0 disabled:active:shadow-[0_7px_0_#3730a3]";
export const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40";
export const BTN_GHOST =
  "inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-white/65 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40";
export const PANEL = "rounded-3xl border border-white/10 bg-white/[0.07] shadow-xl backdrop-blur-sm";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function accentFor(avatar: number): string {
  return AVATAR_COLORS[avatarFor(avatar)];
}

const AVATAR_SIZE: Record<string, string> = {
  xs: "h-7 w-7 text-base",
  sm: "h-9 w-9 text-lg",
  md: "h-11 w-11 text-xl",
  lg: "h-14 w-14 text-2xl",
  xl: "h-20 w-20 text-4xl",
};

export function Avatar({
  avatar,
  characterId,
  size = "md",
  className = "",
}: {
  avatar: number;
  /** A studio-cast character id, used for computer opponents. */
  characterId?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const index = avatarFor(avatar);
  const person = characterById(characterId);
  if (person) {
    return (
      <img
        src={person.image}
        alt=""
        width={512}
        height={512}
        aria-hidden="true"
        className={cx(
          "inline-block shrink-0 rounded-full bg-[#1c114f] object-cover",
          AVATAR_SIZE[size],
          className
        )}
        style={{ boxShadow: `0 0 0 2px ${person.accent}, 0 4px 10px rgba(0,0,0,0.25)` }}
      />
    );
  }
  return (
    <span
      className={cx(
        "inline-grid shrink-0 place-items-center rounded-full shadow-[inset_0_-3px_6px_rgba(0,0,0,0.18),0_4px_10px_rgba(0,0,0,0.25)] ring-2 ring-white/40",
        AVATAR_SIZE[size],
        className
      )}
      style={{
        background: `radial-gradient(circle at 32% 25%, rgba(255,255,255,0.85) 0%, ${AVATAR_COLORS[index]} 62%)`,
      }}
      aria-hidden="true"
    >
      {AVATARS[index]}
    </span>
  );
}

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const DIE_SIZE: Record<string, string> = {
  xs: "h-8 w-8",
  sm: "h-10 w-10",
  md: "h-14 w-14",
  lg: "h-20 w-20",
  xl: "h-24 w-24 sm:h-28 sm:w-28",
};

export function PipDie({
  value,
  tone = 0,
  size = "md",
  rolling = false,
  onClick,
  disabled = false,
  title,
  className = "",
  diceStyle,
}: {
  value: number | null;
  tone?: number;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  rolling?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
  className?: string;
  /** Colours picked in the Dice locker. */
  diceStyle?: DiceStyle;
}) {
  const safeTone = ((tone % 3) + 3) % 3;
  const toneClass = safeTone === 0 ? "db-die-one" : safeTone === 1 ? "db-die-two" : "db-die-three";
  const valid = typeof value === "number" && value >= 1 && value <= 6;
  const pips = valid ? PIPS[value] ?? [] : [];
  const pipStyle = diceStyle
    ? {
        background: `radial-gradient(circle at 35% 28%, #ffffff 0%, ${diceStyle.pip} 55%, ${diceStyle.pip} 100%)`,
      }
    : undefined;

  const face = valid ? (
    <span className="db-die-face" aria-hidden="true">
      {Array.from({ length: 9 }, (_, index) => (
        <span key={index} className={pips.includes(index) ? "db-pip" : ""} style={pips.includes(index) ? pipStyle : undefined} />
      ))}
    </span>
  ) : (
    <span
      className="text-2xl font-black text-white/85"
      aria-hidden="true"
      style={diceStyle ? { color: diceStyle.pip } : undefined}
    >
      ?
    </span>
  );

  const classes = cx(
    "db-die",
    toneClass,
    DIE_SIZE[size],
    rolling && "db-die-roll",
    onClick &&
      "cursor-pointer transition hover:scale-105 focus:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300",
    disabled && "opacity-45",
    className
  );
  const dieBackground = diceStyle
    ? { background: safeTone === 0 ? diceStyle.a : diceStyle.b }
    : undefined;
  const label = title ?? (valid ? `Die showing ${value}` : "Die not rolled yet");

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={classes}
        style={dieBackground}
        aria-label={label}
      >
        {face}
      </button>
    );
  }
  return (
    <div className={classes} style={dieBackground} role="img" aria-label={label}>
      {face}
    </div>
  );
}

const COLUMN_LETTERS = ["B", "I", "N", "G", "O"];
const LETTER_COLORS = [
  "text-rose-300",
  "text-amber-300",
  "text-lime-300",
  "text-cyan-300",
  "text-fuchsia-300",
];

export function BingoCard({
  card,
  marked,
  available = [],
  winningCells = [],
  accent,
  theme = CARD_THEMES[0],
  interactive = false,
  wildMode = false,
  compact = false,
  onCell,
  className = "",
}: {
  card: number[];
  marked: number[];
  available?: number[];
  winningCells?: number[];
  accent: string;
  /** The card look that the player picked in the Dice locker. */
  theme?: CardTheme;
  interactive?: boolean;
  wildMode?: boolean;
  /** Smaller numbers and padding, for tables with 5 to 8 cards. */
  compact?: boolean;
  onCell?: (cell: number) => void;
  className?: string;
}) {
  const markedSet = new Set(marked);
  const winSet = new Set(winningCells);
  const availableSet = new Set(available);

  return (
    <div
      className={cx(
        "relative rounded-[28px] border border-white/20",
        compact ? "p-2 sm:p-2.5" : "p-2.5 sm:p-4",
        className
      )}
      style={
        {
          background: theme.board,
          boxShadow: `0 24px 60px rgba(0,0,0,0.45), 0 0 46px ${theme.glow}, inset 0 1px 0 rgba(255,255,255,0.18)`,
          "--accent": wildMode ? "#f472b6" : accent,
        } as CSSProperties
      }
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[28px] opacity-50"
        style={{
          backgroundImage:
            "radial-gradient(circle at 15% 10%, rgba(255,255,255,0.13) 0, transparent 26%)",
        }}
      />
      <div className="relative">
        <div className={cx("grid grid-cols-5 px-1", compact ? "gap-1.5 sm:gap-2" : "gap-1.5 sm:gap-2.5")}>
          {COLUMN_LETTERS.map((letter, index) => (
            <div key={letter} className="flex items-center justify-center gap-1 pb-1">
              <span
                className={cx(
                  "leading-none font-black tracking-tight drop-shadow-[0_2px_0_rgba(0,0,0,0.35)]",
                  compact ? "text-xl sm:text-2xl" : "text-2xl sm:text-3xl",
                  LETTER_COLORS[index]
                )}
              >
                {letter}
              </span>
            </div>
          ))}
        </div>

        <div
          className={cx("grid grid-cols-5", compact ? "gap-1.5 sm:gap-2" : "gap-1.5 sm:gap-2.5")}
          role="group"
          aria-label="Bingo card"
        >
          {Array.from({ length: 25 }, (_, index) => {
            const isFree = index === FREE_CELL;
            const value = isFree ? 0 : card[index] ?? 0;
            const isMarked = isFree || markedSet.has(index);
            const isWin = winSet.has(index);
            const normalReady =
              interactive &&
              !isMarked &&
              !isFree &&
              value > 0 &&
              availableSet.has(value);
            const wildReady = interactive && wildMode && !isMarked && !isFree;
            const clickable = normalReady || wildReady;
            const col = index % 5;
            const row = Math.floor(index / 5);
            const label = isFree
              ? `${COLUMN_LETTERS[col]}${row + 1}, FREE centre, marked`
              : `${COLUMN_LETTERS[col]}${row + 1}, ${value}${isMarked ? ", marked" : normalReady ? ", ready to mark" : ""}`;

            const style: CSSProperties = isWin
              ? {
                  background: "linear-gradient(145deg, #fff8c7 0%, #fde047 52%, #f59e0b 100%)",
                  color: "#28124f",
                  boxShadow: "inset 0 -4px 0 rgba(146,64,14,0.35), 0 0 0 3px #fde047, 0 0 28px rgba(250,204,21,0.85)",
                }
              : isMarked
                ? isFree
                  ? {
                      background: "linear-gradient(145deg, #fef9c3 0%, #fbbf24 48%, #f472b6 100%)",
                      color: "#28124f",
                      boxShadow: "inset 0 -4px 0 rgba(120,53,15,0.28), 0 0 18px rgba(251,191,36,0.45)",
                    }
                  : {
                      background: `linear-gradient(145deg, #ffffff 0%, ${accent} 52%, ${accent} 100%)`,
                      color: "#180a3a",
                      boxShadow: `inset 0 -4px 0 rgba(0,0,0,0.18), inset 0 2px 0 rgba(255,255,255,0.55), 0 0 16px ${accent}88`,
                    }
                : {
                    background: theme.cell,
                    color: theme.cellText,
                    boxShadow:
                      "inset 0 2px 0 rgba(255,255,255,0.55), inset 0 -4px 0 rgba(0,0,0,0.22), 0 5px 12px rgba(0,0,0,0.28)",
                  };

            return (
              <button
                key={index}
                type="button"
                onClick={() => clickable && onCell?.(index)}
                disabled={!clickable}
                aria-label={label}
                className={cx(
                  "db-cell relative flex aspect-square items-center justify-center rounded-xl leading-none font-black select-none sm:rounded-2xl",
                  compact
                    ? "text-2xl sm:text-[1.3rem] xl:text-[1.2rem]"
                    : "text-[1.6rem] sm:text-[clamp(1.2rem,3.6vw,1.9rem)]",
                  clickable && "db-cell-ready",
                  isWin && "db-cell-win",
                  !clickable && "cursor-default"
                )}
                style={style}
              >
                {isFree ? (
                  <span className="flex flex-col items-center gap-0.5 leading-none">
                    <Star className="h-4 w-4 fill-current sm:h-5 sm:w-5" aria-hidden="true" />
                    <span className="text-[10px] font-black tracking-wider sm:text-xs">FREE</span>
                  </span>
                ) : (
                  <>
                    <span>{value}</span>
                    {isMarked && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1 right-1 grid h-3.5 w-3.5 place-items-center rounded-full bg-[#180a3a]/80 text-white sm:top-1.5 sm:right-1.5 sm:h-4 sm:w-4"
                      >
                        <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3" strokeWidth={3.5} />
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function PatternTracker({
  card,
  marked,
  pattern,
  accent,
}: {
  card: number[];
  marked: number[];
  pattern: BingoPattern;
  accent: string;
}) {
  const target = closestTarget(marked, pattern);
  const targetSet = new Set(target.cells);
  const percent = target.total > 0 ? Math.round((target.have / target.total) * 100) : 0;

  return (
    <div className={cx(PANEL, "p-3.5")}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-bold tracking-[0.16em] text-white/50 uppercase">
          Winning pattern
        </p>
        <span className="rounded-full bg-amber-300/15 px-2 py-0.5 text-[10px] font-bold text-amber-200 ring-1 ring-amber-300/30">
          {patternName(pattern)}
        </span>
      </div>
      <div className="mt-2.5 flex items-center gap-3">
        <div className="grid w-[74px] shrink-0 grid-cols-5 gap-1" aria-hidden="true">
          {Array.from({ length: 25 }, (_, index) => {
            const isMarked = index === FREE_CELL || marked.includes(index);
            const inTarget = targetSet.has(index);
            return (
              <span
                key={index}
                className="aspect-square rounded-[4px]"
                style={{
                  backgroundColor: isMarked
                    ? accent
                    : inTarget
                      ? `${accent}66`
                      : "rgba(255,255,255,0.08)",
                  boxShadow: inTarget ? `inset 0 0 0 1px ${accent}` : undefined,
                }}
              />
            );
          })}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-bold text-white">
            {target.name}
          </p>
          <p className="mt-0.5 text-[11px] text-white/60">
            {target.have} of {target.total} spaces
            {target.complete ? " · complete!" : ""}
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{ width: `${percent}%`, backgroundColor: accent }}
            />
          </div>
        </div>
      </div>
      <p className="mt-2 text-[10.5px] leading-4 text-white/45">
        {card.length === 0
          ? "Your card is dealt when the round starts."
          : pattern === "match"
            ? "The tracker shows your closest bingo: four corners, a row, a column or a diagonal."
            : pattern === "line"
              ? "The tracker shows your closest line. Any row, column or diagonal wins."
              : "The mini card shows the spaces you need."}
      </p>
    </div>
  );
}

function OptionButton({
  active,
  onClick,
  disabled,
  children,
  className = "",
}: {
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={cx(
        "rounded-xl px-3 py-2 text-left text-[12px] leading-4 font-semibold ring-1 transition disabled:cursor-not-allowed disabled:opacity-50",
        active
          ? "bg-amber-300 text-[#24104f] shadow-[0_3px_0_#b45309] ring-amber-200"
          : "bg-white/[0.05] text-white/75 ring-white/10 hover:bg-white/10 hover:text-white",
        className
      )}
    >
      {children}
    </button>
  );
}

function SwitchRow({
  checked,
  onChange,
  label,
  note,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  note: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      disabled={disabled}
      className="flex w-full items-start justify-between gap-3 rounded-xl bg-white/[0.05] px-3 py-2.5 text-left ring-1 ring-white/10 transition hover:bg-white/[0.09] disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span className="min-w-0">
        <span className="block text-[12px] font-bold text-white">{label}</span>
        <span className="mt-0.5 block text-[10.5px] leading-4 text-white/50">{note}</span>
      </span>
      <span
        aria-hidden="true"
        className={cx(
          "relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition",
          checked ? "bg-emerald-400" : "bg-white/15"
        )}
      >
        <span
          className={cx(
            "h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
            checked && "translate-x-5"
          )}
        />
      </span>
    </button>
  );
}

export function SettingsPanel({
  settings,
  onChange,
  disabled = false,
  showPlayerCount = true,
  showTimer = true,
  footerNote,
}: {
  settings: DiceBingoSettings;
  onChange: (next: DiceBingoSettings) => void;
  disabled?: boolean;
  showPlayerCount?: boolean;
  showTimer?: boolean;
  footerNote?: string;
}) {
  function patch(next: Partial<DiceBingoSettings>) {
    onChange({ ...settings, ...next });
  }

  const classic = settings.gameType === "classic";
  return (
    <div className="space-y-4">
      {showPlayerCount && (
        <div>
          <p className="mb-2 text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase">
            Player seats
          </p>
          <div className="flex flex-wrap gap-1.5">
            {PLAYER_COUNT_OPTIONS.map((count) => (
              <OptionButton
                key={count}
                active={settings.maxPlayers === count}
                onClick={() => patch({ maxPlayers: count })}
                disabled={disabled}
                className="min-w-10 px-3 py-2 text-center"
              >
                {count}
              </OptionButton>
            ))}
          </div>
        </div>
      )}

      {!settings.bestOf && (
        <div>
          <p className="mb-2 text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase">
            Winning pattern
          </p>
          <div className="grid grid-cols-2 gap-2">
            {PATTERN_OPTIONS.map((option) => (
              <OptionButton
                key={option.id}
                active={settings.pattern === option.id}
                onClick={() => patch({ pattern: option.id })}
                disabled={disabled}
              >
                <span className="block font-bold">{option.name}</span>
                <span className="mt-0.5 block text-[10px] leading-4 font-medium opacity-70">
                  {option.note}
                </span>
              </OptionButton>
            ))}
          </div>
        </div>
      )}

      <div>
        <p className="mb-2 text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase">
          Game type
        </p>
        <div className="grid grid-cols-2 gap-2">
          {GAME_TYPE_OPTIONS.map((option) => (
            <OptionButton
              key={option.id}
              active={settings.gameType === option.id}
              onClick={() =>
                patch({
                  gameType: option.id,
                  powerUps: option.id === "advanced" ? settings.powerUps : false,
                })
              }
              disabled={disabled}
            >
              <span className="block font-bold">{option.name}</span>
              <span className="mt-0.5 block text-[10px] leading-4 font-medium opacity-70">
                {option.note}
              </span>
            </OptionButton>
          ))}
        </div>
      </div>

      {settings.tournament && (
        <div>
          <p className="mb-2 text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase">
            Tournament rounds
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {TOURNAMENT_ROUND_OPTIONS.map((count) => (
              <OptionButton
                key={count}
                active={settings.tournamentRounds === count}
                onClick={() => patch({ tournamentRounds: count as TournamentRounds })}
                disabled={disabled}
                className="px-2 py-2 text-center"
              >
                {count} rounds
              </OptionButton>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <SwitchRow
          checked={settings.bestOf}
          onChange={(next) =>
            patch({ bestOf: next, ...(next ? { tournament: false } : {}) })
          }
          label="Best of 3"
          note="First to 3 bingos wins the match. A bingo is four corners, a row, a column or a diagonal. Cards stay the same all match."
          disabled={disabled}
        />
        <SwitchRow
          checked={settings.tournament}
          onChange={(next) =>
            patch({ tournament: next, ...(next ? { bestOf: false } : {}) })
          }
          label="Tournament"
          note="Play 3, 5 or 7 rounds. Each round win earns 1 point. Most points at the end wins the trophy and a Champion title."
          disabled={disabled}
        />
        <SwitchRow
          checked={settings.bonusRolls}
          onChange={(next) => patch({ bonusRolls: next })}
          label="Bonus rolls"
          note="A double or a total of 7 on a marking roll gives one more roll."
          disabled={disabled}
        />
        <SwitchRow
          checked={!classic && settings.powerUps}
          onChange={(next) => patch({ powerUps: next, gameType: next ? "advanced" : settings.gameType })}
          label="Power-ups"
          note={
            classic
              ? "Switch to Advanced to unlock the Wild Card."
              : "Each player gets one Wild Card per round."
          }
          disabled={disabled || classic}
        />
        {!settings.bestOf && !settings.tournament && (
          <SwitchRow
            checked={settings.randomCards}
            onChange={(next) => patch({ randomCards: next })}
            label="Fresh cards each round"
            note="On: new cards every round. Off: players keep their cards for a rematch."
            disabled={disabled}
          />
        )}
      </div>

      {showTimer && (
        <div>
          <p className="mb-2 text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase">
            Turn timer
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {TIMER_OPTIONS.map((option) => (
              <OptionButton
                key={option.value}
                active={settings.turnTimer === option.value}
                onClick={() => patch({ turnTimer: option.value as TurnTimer })}
                disabled={disabled}
                className="px-2 py-2 text-center"
              >
                {option.value === 0 ? "No limit" : `${option.value}s`}
              </OptionButton>
            ))}
          </div>
          <p className="mt-1.5 text-[10.5px] leading-4 text-white/45">
            If time runs out, the game rolls and marks that turn for the player, then passes it on.
          </p>
        </div>
      )}

      {footerNote && <p className="text-[10.5px] leading-4 text-white/45">{footerNote}</p>}
    </div>
  );
}

export function PlayerChip({
  player,
  active = false,
  you = false,
  accent,
  score,
}: {
  player: {
    id: string;
    name: string;
    avatar: number;
    isHost: boolean;
    markedCount: number;
    rerolls?: number;
    wins?: number;
    points?: number;
    title?: string;
    isWinner: boolean;
    computer?: boolean;
    characterId?: string;
  };
  active?: boolean;
  you?: boolean;
  accent?: string;
  /** The score to show: Best of 3 bingos or tournament points. */
  score?: "wins" | "points";
}) {
  const color = accent ?? accentFor(player.avatar);
  return (
    <div
      className={cx(
        "relative flex min-w-0 items-center gap-2 rounded-2xl border px-2.5 py-2 transition",
        active
          ? "border-amber-300/70 bg-amber-300/15 shadow-[0_0_22px_rgba(252,211,77,0.18)]"
          : "border-white/10 bg-white/[0.05]"
      )}
    >
      <Avatar avatar={player.avatar} characterId={player.characterId} size="sm" />
      <div className="min-w-0">
        <div className="flex items-center gap-1">
          <p className="truncate text-[12px] font-bold text-white">
            {player.name}
            {you ? " (you)" : ""}
          </p>
          {player.isWinner && <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />}
        </div>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] font-semibold text-white/55">
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: color }}
            />
            {player.markedCount}/24 marked
          </span>
          {player.title && (
            <span className="rounded bg-amber-300/25 px-1 py-px text-[8.5px] font-black tracking-wide whitespace-nowrap text-amber-100 uppercase">
              {player.title}
            </span>
          )}
          {score === "wins" && (
            <span className="rounded bg-amber-300/20 px-1 py-px text-[8.5px] tracking-wide whitespace-nowrap text-amber-200">
              {player.wins ?? 0} {player.wins === 1 ? "bingo" : "bingos"}
            </span>
          )}
          {score === "points" && (
            <span className="rounded bg-amber-300/20 px-1 py-px text-[8.5px] tracking-wide whitespace-nowrap text-amber-200">
              {player.points ?? 0} {(player.points ?? 0) === 1 ? "point" : "points"}
            </span>
          )}
          {typeof player.rerolls === "number" && (
            <span className="rounded bg-white/10 px-1 py-px text-[8.5px] tracking-wide whitespace-nowrap text-white/65">
              {player.rerolls} re-rolls
            </span>
          )}
          {player.isHost && (
            <span className="rounded bg-white/10 px-1 py-px text-[8.5px] tracking-wider whitespace-nowrap text-white/60 uppercase">
              host
            </span>
          )}
          {player.computer && (
            <span className="rounded bg-fuchsia-300/20 px-1 py-px text-[8.5px] tracking-wider whitespace-nowrap text-fuchsia-200 uppercase">
              computer
            </span>
          )}
          {you && (
            <span className="rounded bg-cyan-300/20 px-1 py-px text-[8.5px] tracking-wider whitespace-nowrap text-cyan-200 uppercase">
              you
            </span>
          )}
        </p>
      </div>
      {active && (
        <span className="absolute -top-2 right-2 rounded-full bg-amber-300 px-1.5 py-px text-[8.5px] font-black tracking-wide text-[#24104f] uppercase shadow">
          turn
        </span>
      )}
    </div>
  );
}

export function TurnTimerChip({
  secondsLeft,
  total,
}: {
  secondsLeft: number | null;
  total: number;
}) {
  if (total <= 0) return null;
  const urgent = secondsLeft !== null && secondsLeft <= 5;
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1",
        urgent
          ? "animate-pulse bg-rose-500/20 text-rose-200 ring-rose-400/40"
          : "bg-white/10 text-white/80 ring-white/15"
      )}
    >
      <Timer className="h-3.5 w-3.5" aria-hidden="true" />
      {secondsLeft === null ? `${total}s` : secondsLeft <= 0 ? "Time up" : `${secondsLeft}s`}
    </span>
  );
}

export function PlayerCountChip({ count }: { count: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/75 ring-1 ring-white/15">
      <Users className="h-3.5 w-3.5" aria-hidden="true" />
      {count} {count === 1 ? "player" : "players"}
    </span>
  );
}

export function LoadingCard({ label }: { label: string }) {
  return (
    <div className={cx(PANEL, "db-pop mx-auto max-w-md p-10 text-center")}>
      <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-white/15 border-t-amber-300" />
      <p className="mt-4 text-sm font-semibold text-white/75">{label}</p>
    </div>
  );
}

export function CopyButton({
  onCopy,
  copied,
  label,
  icon = "copy",
}: {
  onCopy: () => void;
  copied: boolean;
  label: string;
  icon?: "copy" | "check";
}) {
  return (
    <button type="button" onClick={onCopy} className={BTN_SECONDARY}>
      {copied || icon === "check" ? (
        <Check className="h-4 w-4 text-emerald-300" aria-hidden="true" />
      ) : (
        <Copy className="h-4 w-4" aria-hidden="true" />
      )}
      {copied ? "Copied" : label}
    </button>
  );
}

export function Confetti() {
  const colors = ["#fb7185", "#fbbf24", "#34d399", "#38bdf8", "#a78bfa", "#f472b6", "#fde047"];
  return (
    <div className="pointer-events-none fixed inset-0 z-[80] overflow-hidden" aria-hidden="true">
      {Array.from({ length: 48 }, (_, index) => {
        const style = {
          left: `${(index * 37 + 9) % 100}%`,
          backgroundColor: colors[index % colors.length],
          animationDelay: `${(index % 9) * 0.2}s`,
          animationDuration: `${2.7 + (index % 5) * 0.38}s`,
          width: index % 3 === 0 ? "8px" : "11px",
          height: index % 3 === 0 ? "14px" : "18px",
          "--drift": `${((index % 7) - 3) * 26}px`,
        } as CSSProperties;
        return <span key={index} className="db-confetti" style={style} />;
      })}
    </div>
  );
}

export function WinnerBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-300/20 px-2.5 py-1 text-[10px] font-black tracking-wider text-amber-200 uppercase ring-1 ring-amber-300/40">
      <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
      Winner
    </span>
  );
}

export function DiceLocker({
  progress,
  selectedId,
  onSelect,
  onSelectTheme,
  onClose,
  signedIn = false,
}: {
  progress: DiceProgress;
  selectedId: string;
  onSelect: (id: string) => void;
  onSelectTheme: (id: string) => void;
  onClose: () => void;
  /** True when the wins, dice and card theme are saved to a signed-in account. */
  signedIn?: boolean;
}) {
  const wins = progress.wins;
  const unlocked = unlockedDiceCount(wins);
  const unlockedThemes = unlockedThemeCount(wins);
  const next = nextDiceUnlock(wins);
  const step = Math.min(5, wins % 5);
  const percent = next ? Math.round((step / 5) * 100) : 100;
  const title = diceTitle(progress);
  const earnedCount = progress.achievements.length;
  const [leaders, setLeaders] = useState<DiceLeaderRow[] | null>(null);
  const [leadersError, setLeadersError] = useState(false);

  /* The top players board loads when the locker opens. */
  useEffect(() => {
    let stopped = false;
    fetch("/api/dice-bingo/leaderboard", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("failed"))))
      .then((data: { players?: DiceLeaderRow[] }) => {
        if (!stopped) setLeaders(Array.isArray(data?.players) ? data.players : []);
      })
      .catch(() => {
        if (!stopped) setLeadersError(true);
      });
    return () => {
      stopped = true;
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Dice locker"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex cursor-pointer items-start justify-center overflow-y-auto bg-[#07041a]/85 p-3 backdrop-blur-sm sm:items-center sm:p-6"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="db-pop relative my-auto w-full max-w-4xl cursor-auto rounded-[28px] border border-white/15 bg-gradient-to-br from-[#342078] via-[#1c114f] to-[#24145f] p-4 shadow-[0_30px_90px_rgba(0,0,0,0.65)] sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-300/20 text-amber-200">
              <Dices className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-xl leading-tight font-black text-white sm:text-2xl">Dice locker</h2>
              <p className="mt-0.5 text-[11.5px] text-white/55">
                {unlocked} of {DICE_STYLES.length} dice unlocked
                {title ? ` · ${title}` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dice locker"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white/70 transition hover:bg-white/20 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 rounded-2xl border border-amber-300/25 bg-amber-300/10 px-3.5 py-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <p className="text-[12px] font-black text-amber-200">
              Games won: <span className="text-lg text-white">{wins}</span>
            </p>
            <p className="text-[11px] font-semibold text-white/70">
              {next
                ? `${next.remaining} more ${next.remaining === 1 ? "win" : "wins"} to unlock ${next.styles.map((item) => item.name).join(" and ")}`
                : "All 20 dice unlocked!"}
            </p>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-black/30">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-300 to-pink-400 transition-[width] duration-500"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-white/60">
            <span className="inline-flex items-center gap-1 font-bold text-amber-100">
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              {progress.tournamentWins} {progress.tournamentWins === 1 ? "trophy" : "trophies"}
            </span>
            <span>· {progress.onlineWins} online {progress.onlineWins === 1 ? "win" : "wins"}</span>
          </p>
          <p className="mt-1.5 text-[10.5px] text-white/50">
            Win games to open a new set of 2 dice and 2 card themes. Every 5 wins opens the
            next set.{" "}
            {signedIn ? (
              "Wins, dice, themes and achievements are saved to your account."
            ) : (
              <>
                Wins are saved in this browser.{" "}
                <Link
                  href={`/login?next=${encodeURIComponent("/tools/dice-bingo")}`}
                  className="font-bold text-cyan-200 hover:text-cyan-100"
                >
                  Sign in
                </Link>{" "}
                to keep your progress on every device. Browser wins move to your account when you sign in.
              </>
            )}
          </p>
        </div>

        <p className="mt-4 text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase">
          Dice · {unlocked} of {DICE_STYLES.length} unlocked
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
          {DICE_STYLES.map((item, index) => {
            const locked = index >= unlocked;
            const selected = item.id === selectedId && !locked;
            const need = diceUnlockWins(item);
            return (
              <button
                key={item.id}
                type="button"
                disabled={locked}
                onClick={() => onSelect(item.id)}
                aria-pressed={selected}
                aria-label={
                  locked
                    ? `${item.name} dice, locked until ${need} wins`
                    : `Equip ${item.name} dice`
                }
                className={cx(
                  "flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-2.5 text-center transition",
                  selected
                    ? "border-amber-300 bg-amber-300/15 shadow-[0_0_18px_rgba(252,211,77,0.25)]"
                    : locked
                      ? "cursor-not-allowed border-white/5 bg-white/[0.02] opacity-55"
                      : "border-white/10 bg-white/[0.04] hover:bg-white/10"
                )}
              >
                <span className="flex items-center gap-1.5">
                  <PipDie value={5} tone={0} size="sm" diceStyle={item} />
                  <PipDie value={2} tone={1} size="sm" diceStyle={item} />
                </span>
                <span className="text-[11.5px] leading-tight font-bold text-white">{item.name}</span>
                {locked ? (
                  <span className="inline-flex items-center gap-1 text-[9.5px] leading-tight font-semibold text-white/55">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Unlocks at {need} wins
                  </span>
                ) : selected ? (
                  <span className="inline-flex items-center gap-1 text-[9.5px] font-black tracking-wide text-amber-200 uppercase">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    Equipped
                  </span>
                ) : (
                  <span className="text-[9.5px] font-semibold tracking-wide text-cyan-200 uppercase">
                    Tap to pick
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase">
            Card themes · {unlockedThemes} of {CARD_THEMES.length} unlocked
          </p>
          <span className="text-[10.5px] text-white/50">
            Every 5 wins opens 2 more themes.
          </span>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {CARD_THEMES.map((item) => {
            const locked = !themeUnlocked(item.id, wins);
            const selected = item.id === progress.theme && !locked;
            const need = themeUnlockWins(item);
            return (
              <button
                key={item.id}
                type="button"
                disabled={locked}
                onClick={() => onSelectTheme(item.id)}
                aria-pressed={selected}
                aria-label={
                  locked
                    ? `${item.name} card theme, locked until ${need} wins`
                    : `Use ${item.name} card theme`
                }
                className={cx(
                  "flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-2.5 text-center transition",
                  selected
                    ? "border-amber-300 bg-amber-300/15 shadow-[0_0_18px_rgba(252,211,77,0.25)]"
                    : locked
                      ? "cursor-not-allowed border-white/5 bg-white/[0.02] opacity-55"
                      : "border-white/10 bg-white/[0.04] hover:bg-white/10"
                )}
              >
                <span
                  aria-hidden="true"
                  className="flex h-14 w-full items-center justify-center rounded-xl p-1.5 ring-1 ring-white/15"
                  style={{ background: item.board, boxShadow: `0 0 18px ${item.glow}` }}
                >
                  <span className="grid grid-cols-3 gap-1">
                    {[0, 1, 2, 3, 4, 5].map((cell) => (
                      <span
                        key={cell}
                        className="h-4 w-5 rounded-[5px]"
                        style={
                          cell === 2
                            ? {
                                background:
                                  "linear-gradient(145deg, #fff8c7 0%, #fde047 52%, #f59e0b 100%)",
                                boxShadow: "0 0 8px rgba(250,204,21,0.7)",
                              }
                            : {
                                background: item.cell,
                                boxShadow: "inset 0 -2px 0 rgba(0,0,0,0.18)",
                              }
                        }
                      />
                    ))}
                  </span>
                </span>
                <span className="text-[11.5px] leading-tight font-bold text-white">{item.name}</span>
                {locked ? (
                  <span className="inline-flex items-center gap-1 text-[9.5px] leading-tight font-semibold text-white/55">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Unlocks at {need} wins
                  </span>
                ) : selected ? (
                  <span className="inline-flex items-center gap-1 text-[9.5px] font-black tracking-wide text-amber-200 uppercase">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    Equipped
                  </span>
                ) : (
                  <span className="text-[9.5px] font-semibold tracking-wide text-cyan-200 uppercase">
                    Tap to pick
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase">
            Achievements
          </p>
          <span className="rounded-full bg-amber-300/15 px-2.5 py-1 text-[10px] font-bold text-amber-200 ring-1 ring-amber-300/30">
            {earnedCount} of {DICE_ACHIEVEMENTS.length} earned
          </span>
        </div>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {DICE_ACHIEVEMENTS.map((item) => {
            const value = Math.min(item.goal, Math.max(0, item.value(progress)));
            const earned = value >= item.goal;
            return (
              <div
                key={item.id}
                aria-label={`${item.name}: ${earned ? "earned" : `${value} of ${item.goal}`}`}
                className={cx(
                  "rounded-2xl border px-3 py-2.5",
                  earned
                    ? "border-amber-300/40 bg-amber-300/10"
                    : "border-white/10 bg-white/[0.03]"
                )}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={cx(
                      "grid h-7 w-7 shrink-0 place-items-center rounded-xl",
                      earned ? "bg-amber-300 text-[#24104f]" : "bg-white/10 text-white/40"
                    )}
                  >
                    {earned ? (
                      <Trophy className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className={cx("truncate text-[12px] font-bold", earned ? "text-white" : "text-white/75")}>
                      {item.name}
                    </p>
                    <p className="truncate text-[10px] text-white/50">{item.note}</p>
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/30">
                    <div
                      className={cx(
                        "h-full rounded-full",
                        earned ? "bg-amber-300" : "bg-cyan-300/60"
                      )}
                      style={{ width: `${Math.round((value / item.goal) * 100)}%` }}
                    />
                  </div>
                  <span className="shrink-0 text-[9.5px] font-bold text-white/55">
                    {earned ? "Earned" : `${value}/${item.goal}`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-5 flex items-center gap-2">
          <Trophy className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
          <p className="text-[10px] font-bold tracking-[0.16em] text-white/45 uppercase">
            Top players
          </p>
        </div>
        <div className="mt-2 rounded-2xl border border-white/10 bg-white/[0.03] p-1.5">
          {leadersError ? (
            <p className="px-2 py-2 text-[11px] text-white/55">Could not load the top players.</p>
          ) : leaders === null ? (
            <p className="px-2 py-2 text-[11px] text-white/55">Loading the top players…</p>
          ) : leaders.length === 0 ? (
            <p className="px-2 py-2 text-[11px] text-white/55">
              No games yet. Win a game to open the board.
            </p>
          ) : (
            <ol className="space-y-1">
              {leaders.map((row, index) => (
                <li
                  key={`${row.name}-${index}`}
                  className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-[12px] odd:bg-white/[0.03]"
                >
                  <span className="w-4 shrink-0 text-center text-[11px] font-black text-white/45">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-bold text-white">
                    {row.name}
                    {row.title ? (
                      <span className="ml-1.5 rounded bg-amber-300/20 px-1 py-px text-[8.5px] font-black tracking-wide text-amber-200 uppercase">
                        {row.title}
                      </span>
                    ) : null}
                  </span>
                  {row.tournamentWins > 0 && (
                    <span className="shrink-0 text-[10px] font-bold text-amber-200">
                      {row.tournamentWins} {row.tournamentWins === 1 ? "trophy" : "trophies"}
                    </span>
                  )}
                  <span className="shrink-0 text-[11px] font-semibold text-white/60">
                    {row.wins} {row.wins === 1 ? "win" : "wins"}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
