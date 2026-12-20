"use client";

import { useCallback, useEffect, useRef, useState, type TouchEvent } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw, Undo2, Trophy } from "lucide-react";
import {
  maxTile,
  move as moveGame,
  newGame,
  parseGame,
  type Direction,
  type GameState,
} from "@/lib/game2048/engine";
import { loadGame, storeGame } from "@/lib/solitaire/save";
import { useGamepad } from "@/lib/use-gamepad";
import WinCelebration from "./WinCelebration";

const GAME_KEY = "tt-2048-game-v1";
const BEST_KEY = "tt-2048-best-v1";

const MOVE_WORD: Record<Direction, string> = {
  left: "left",
  right: "right",
  up: "up",
  down: "down",
};

/** Classic 2048 colours. A value above 2048 keeps the last dark tile. */
const TILE_STYLE: Record<number, string> = {
  2: "bg-stone-100 text-stone-800",
  4: "bg-stone-200 text-stone-800",
  8: "bg-orange-300 text-white",
  16: "bg-orange-400 text-white",
  32: "bg-orange-500 text-white",
  64: "bg-orange-600 text-white",
  128: "bg-amber-400 text-white",
  256: "bg-amber-500 text-white",
  512: "bg-amber-600 text-white",
  1024: "bg-yellow-500 text-white",
  2048: "bg-yellow-400 text-stone-900 ring-2 ring-yellow-200",
};

function tileClass(value: number): string {
  return TILE_STYLE[value] ?? "bg-slate-700 text-white";
}

function readBest(): number {
  try {
    const value = Number(localStorage.getItem(BEST_KEY) ?? 0);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

function writeBest(value: number): void {
  try {
    localStorage.setItem(BEST_KEY, String(value));
  } catch {
    /* A full or blocked storage must not stop the game. */
  }
}

/** Sends one finished board to the account record. A guest gets 401 and keeps the local save. */
function postResult(state: GameState): void {
  const timeMs = Math.max(1, Math.min(86_400_000, Date.now() - state.startedAt));
  void fetch("/api/games/result", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      game: "2048",
      won: false,
      drawn: false,
      moves: Math.max(1, state.moves),
      timeMs,
      seed: 0,
      score: Math.max(0, state.score),
      tile: maxTile(state.grid),
    }),
  }).catch(() => {
    /* The browser save still holds the board and the best score. */
  });
}

export function Game2048() {
  const [game, setGame] = useState<GameState | null>(null);
  const [history, setHistory] = useState<GameState[]>([]);
  const [best, setBest] = useState(0);
  const [message, setMessage] = useState("");
  const touch = useRef<{ x: number; y: number } | null>(null);
  /** The startedAt of the last board sent to the account, so it is sent once. */
  const reported = useRef<number | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  /** The startedAt of the board whose 2048 moment the player has already seen. */
  const celebrated = useRef<number | null>(null);

  useEffect(() => {
    const saved = loadGame(GAME_KEY, parseGame);
    setGame(saved ?? newGame());
    setBest(readBest());
    /* A board that was won before a reload does not pop the panel again. */
    if (saved?.won) celebrated.current = saved.startedAt;
  }, []);

  useEffect(() => {
    if (game) storeGame(GAME_KEY, game);
  }, [game]);

  useEffect(() => {
    if (!game) return;
    if (game.score > best) {
      setBest(game.score);
      writeBest(game.score);
    }
  }, [game, best]);

  /* A full board goes on the account record once. */
  useEffect(() => {
    if (!game || !game.over || game.moves === 0) return;
    if (reported.current === game.startedAt) return;
    reported.current = game.startedAt;
    postResult(game);
  }, [game]);

  /* A new 2048 tile pops the win panel once. The game goes on behind it. */
  useEffect(() => {
    if (!game || !game.won || game.wonSeen) return;
    if (celebrated.current === game.startedAt) return;
    celebrated.current = game.startedAt;
    setCelebrate(true);
  }, [game]);

  const play = useCallback(
    (direction: Direction) => {
      if (!game) return;
      if (game.over) {
        setMessage("The board is full. Start a new game.");
        return;
      }

      const next = moveGame(game, direction);
      if (!next) {
        setMessage(`Nothing can move ${MOVE_WORD[direction]}.`);
        return;
      }

      setHistory([...history.slice(-19), game]);
      setGame(next);
      const gained = next.score - game.score;
      setMessage(
        gained > 0
          ? `Moved ${MOVE_WORD[direction]}. You gained ${gained} ${gained === 1 ? "point" : "points"}.`
          : `Moved ${MOVE_WORD[direction]}.`
      );
    },
    [game, history]
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      const keys: Record<string, Direction> = {
        ArrowLeft: "left",
        ArrowRight: "right",
        ArrowUp: "up",
        ArrowDown: "down",
      };
      const direction = keys[event.key];
      if (!direction) return;

      event.preventDefault();
      play(direction);
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [play]);

  function startNew() {
    /* A board with moves that the player leaves still counts as played. */
    if (game && game.moves > 0 && reported.current !== game.startedAt) {
      reported.current = game.startedAt;
      postResult(game);
    }
    setGame(newGame());
    setHistory([]);
    setCelebrate(false);
    setMessage("New game. Two tiles are on the board.");
  }

  function undo() {
    const back = history.at(-1);
    if (!back) return;
    setHistory(history.slice(0, -1));
    setGame(back);
    setMessage("Move undone.");
  }

  function keepPlaying() {
    if (!game) return;
    setGame({ ...game, wonSeen: true });
    setMessage("The game goes on. Keep building.");
  }

  function onTouchStart(event: TouchEvent) {
    const point = event.touches[0];
    touch.current = { x: point.clientX, y: point.clientY };
  }

  function onTouchEnd(event: TouchEvent) {
    const start = touch.current;
    touch.current = null;
    if (!start) return;

    const point = event.changedTouches[0];
    const dx = point.clientX - start.x;
    const dy = point.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;

    if (Math.abs(dx) > Math.abs(dy)) play(dx > 0 ? "right" : "left");
    else play(dy > 0 ? "down" : "up");
  }

  // Controller: D-pad or left stick slides the board one step per press.
  // A keeps playing after a win, B undoes a move, Start starts a new board
  // when the board is full or the win panel is open.
  useGamepad((action) => {
    if (!game) return;
    if (action === "left" || action === "right" || action === "up" || action === "down") {
      play(action);
      return;
    }
    if (action === "confirm") {
      if (game.over) startNew();
      else if (game.won && !game.wonSeen) keepPlaying();
      return;
    }
    if (action === "start") {
      if (game.over || (game.won && !game.wonSeen)) startNew();
      return;
    }
    if (action === "back" || action === "fire") {
      if (history.length > 0) undo();
      return;
    }
  });

  if (!game) {
    return (
      <div className="card p-10 text-center">
        <p className="text-sm text-slate-500">Setting up the board…</p>
      </div>
    );
  }

  const won = game.won && !game.wonSeen;

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
        <button type="button" onClick={startNew} className="btn-primary">
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> New game
        </button>
        <button
          type="button"
          onClick={undo}
          className="btn-secondary"
          disabled={history.length === 0}
        >
          <Undo2 className="h-4 w-4" aria-hidden="true" /> Undo
        </button>

        <div className="ml-auto flex items-center gap-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-center">
            <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">Score</p>
            <p className="text-sm font-semibold text-slate-900">{game.score}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-center">
            <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">Best</p>
            <p className="text-sm font-semibold text-slate-900">{Math.max(best, game.score)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-center">
            <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">Moves</p>
            <p className="text-sm font-semibold text-slate-900">{game.moves}</p>
          </div>
        </div>
      </div>

      {won && (
        <div className="flex flex-wrap items-center gap-3 border-b border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
          <Trophy className="h-4 w-4" aria-hidden="true" />
          <p>You made 2048. Well played.</p>
          <div className="ml-auto flex gap-2">
            <button type="button" onClick={keepPlaying} className="btn-secondary">
              Keep playing
            </button>
            <button type="button" onClick={startNew} className="btn-primary">
              New game
            </button>
          </div>
        </div>
      )}

      <div className="p-3 sm:p-5">
        <div
          role="group"
          aria-label="2048 board"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          className="relative select-none rounded-2xl bg-stone-300/80 p-2 sm:p-3"
        >
          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            {game.grid.map((value, index) => (
              <div
                key={index}
                aria-label={
                  value === 0
                    ? `Cell ${index + 1}, empty`
                    : `Cell ${index + 1}, tile ${value}`
                }
                className={`flex aspect-square items-center justify-center rounded-xl font-semibold tabular-nums ${
                  value === 0 ? "bg-white/55" : `${tileClass(value)} shadow-sm`
                }`}
              >
                {value === 0 ? "" : <span className="font-bold">{value}</span>}
              </div>
            ))}
          </div>

          {game.over && (
            <div className="absolute inset-0 grid place-items-center rounded-2xl bg-slate-900/55 p-4 text-center backdrop-blur-sm">
              <div>
                <p className="text-lg font-semibold text-white">No moves left</p>
                <p className="mt-1 text-[13px] text-white/80">
                  Score {game.score}. Best tile {Math.max(...game.grid)}.
                </p>
                <button type="button" onClick={startNew} className="btn-primary mt-3">
                  New game
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <span className="sr-only">Move the tiles</span>
          <div className="grid grid-cols-3 gap-1.5">
            <span />
            <button
              type="button"
              onClick={() => play("up")}
              aria-label="Move up"
              className="grid h-10 w-12 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
            >
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </button>
            <span />
            <button
              type="button"
              onClick={() => play("left")}
              aria-label="Move left"
              className="grid h-10 w-12 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => play("down")}
              aria-label="Move down"
              className="grid h-10 w-12 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
            >
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => play("right")}
              aria-label="Move right"
              className="grid h-10 w-12 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <p className="max-w-xs text-[11.5px] leading-5 text-slate-500">
            Use the arrow keys, swipe the board or tap the arrows. Equal tiles join and add their
            value to your score. The board saves in this browser. Gamepad: D-pad or left stick
            moves, A keeps playing after a win, B undoes a move, Start starts a new game when the
            board is full.
          </p>
        </div>

        <p role="status" aria-live="polite" className="mt-3 min-h-[1.25rem] text-[12px] text-slate-500">
          {message}
        </p>
      </div>

      <WinCelebration
        open={celebrate}
        title="You made 2048!"
        detail={`Score ${game.score} · ${game.moves} ${game.moves === 1 ? "move" : "moves"} · best tile ${maxTile(game.grid)}`}
        streak={0}
        playAgainLabel="New game"
        onPlayAgain={startNew}
        onClose={() => setCelebrate(false)}
      />
    </div>
  );
}

export default Game2048;
