"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Clock, Plus, RefreshCw, Undo2, Users } from "lucide-react";
import { formatTime } from "@/lib/solitaire/format";
import { announceBadges } from "@/lib/badges-client";
import WinCelebration from "./WinCelebration";
import {
  PROMOTION_PIECES,
  applyMove,
  bestMove,
  inCheck,
  kingSquare,
  legalMoves,
  moveLabel,
  newGame,
  parseFen,
  squareName,
  status,
  toFen,
  type ChessState,
  type Colour,
  type Level,
  type Move,
  type PieceType,
} from "@/lib/chess/engine";

const SAVE_KEY = "tt-chess-v1";

type Save = {
  v: 1;
  /** Every position since the start, oldest first. */
  fens: string[];
  /** One label per move, so the log lines up with the positions. */
  moves: string[];
  player: Colour;
  level: Level;
  flipped: boolean;
  startedAt: number;
  endedAt: number | null;
  result: string | null;
  /** True when the player won, false for a loss or a draw, null while open. */
  won: boolean | null;
  /** True when the game ended in a draw of any kind. */
  drawn: boolean;
  /** True once the finished game has been sent to the account. */
  reported: boolean;
};

const GLYPH: Record<PieceType, string> = {
  k: "♚",
  q: "♛",
  r: "♜",
  b: "♝",
  n: "♞",
  p: "♟",
};

const PIECE_NAME: Record<PieceType, string> = {
  k: "king",
  q: "queen",
  r: "rook",
  b: "bishop",
  n: "knight",
  p: "pawn",
};

const LEVEL_NAME: Record<Level, string> = { 1: "Easy", 2: "Normal", 3: "Hard" };

function freshGame(player: Colour, level: Level, flipped = false): Save {
  return {
    v: 1,
    fens: [toFen(newGame())],
    moves: [],
    player,
    level,
    flipped,
    startedAt: Date.now(),
    endedAt: null,
    result: null,
    won: null,
    drawn: false,
    reported: false,
  };
}

function readSave(): Save | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Save;
    if (!data || data.v !== 1 || !Array.isArray(data.fens) || !data.fens.length) return null;
    if (!data.fens.every((fen) => parseFen(fen))) return null;
    if (data.player !== "w" && data.player !== "b") return null;
    if (![1, 2, 3].includes(data.level)) return null;
    /* Saves from before the record link have no win or report fields. */
    return {
      ...data,
      won: typeof data.won === "boolean" ? data.won : null,
      drawn: data.drawn === true,
      reported: data.reported === true,
    };
  } catch {
    return null;
  }
}

/** The ending of a finished game, or null while it goes on. */
function outcomeOf(
  state: ChessState,
  player: Colour
): { text: string; won: boolean; drawn: boolean } | null {
  const outcome = status(state);

  if (outcome.type === "checkmate") {
    const won = outcome.winner === player;
    return {
      won,
      drawn: false,
      text: won ? "Checkmate. You win." : "Checkmate. The computer wins.",
    };
  }
  if (outcome.type === "stalemate") {
    return { won: false, drawn: true, text: "Stalemate. The game is a draw." };
  }
  if (outcome.type === "draw") {
    return {
      won: false,
      drawn: true,
      text:
        outcome.reason === "fifty"
          ? "Draw by the fifty-move rule."
          : "Draw. There are not enough pieces to win.",
    };
  }
  return null;
}

export function Chess() {
  const [game, setGame] = useState<Save | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [pending, setPending] = useState<{ from: number; to: number } | null>(null);
  const [panel, setPanel] = useState(false);
  const [draftPlayer, setDraftPlayer] = useState<Colour>("w");
  const [draftLevel, setDraftLevel] = useState<Level>(2);
  const [now, setNow] = useState(() => Date.now());
  const [celebrate, setCelebrate] = useState(false);
  /** The endedAt of the game ending whose panel the player has already seen. */
  const celebrated = useRef<number | null>(null);

  useEffect(() => {
    const saved = readSave();
    setGame(saved ?? freshGame("w", 2));
    setDraftPlayer(saved?.player ?? "w");
    setDraftLevel(saved?.level ?? 2);
    /* A game that was won before a reload does not pop the panel again. */
    if (saved?.won) celebrated.current = saved.endedAt;
  }, []);

  useEffect(() => {
    if (!game) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(game));
    } catch {
      // A full or blocked store only loses the save, not the game.
    }
  }, [game]);

  const state = useMemo(() => {
    if (!game) return null;
    return parseFen(game.fens[game.fens.length - 1]);
  }, [game]);

  const startedAt = game?.startedAt ?? 0;
  const endedAt = game?.endedAt ?? null;

  useEffect(() => {
    if (endedAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [endedAt]);

  const myTurn = Boolean(state && game && !game.endedAt && state.turn === game.player);
  /** The last game this page sent, so one ending is sent once. */
  const posted = useRef<number | null>(null);

  /* The computer answers once the player's move is on the board. */
  useEffect(() => {
    if (!game || !state || game.endedAt) return;
    if (state.turn === game.player) return;

    const timer = window.setTimeout(() => {
      const move = bestMove(state, game.level);
      if (!move) return;
      const next = applyMove(state, move);
      const ending = outcomeOf(next, game.player);
      setGame({
        ...game,
        fens: [...game.fens, toFen(next)],
        moves: [...game.moves, moveLabel(state, move)],
        endedAt: ending ? Date.now() : null,
        result: ending?.text ?? null,
        won: ending ? ending.won : null,
        drawn: ending?.drawn ?? false,
        reported: false,
      });
    }, 260);

    return () => window.clearTimeout(timer);
  }, [game, state]);

  /* A finished game goes to the account record once, win, loss or draw. */
  useEffect(() => {
    if (!game || game.endedAt === null || game.won === null || game.reported) return;
    if (posted.current === game.endedAt) return;
    posted.current = game.endedAt;

    const endedAt = game.endedAt;
    void fetch("/api/games/result", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        game: "chess",
        won: game.won,
        drawn: game.drawn,
        moves: game.moves.length,
        timeMs: Math.max(1, endedAt - game.startedAt),
        seed: 0,
        level: game.level,
      }),
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { newBadges?: unknown } | null) => {
        if (data) announceBadges(data.newBadges);
      })
      .catch(() => {
        /* A guest or an offline browser keeps the game in this browser only. */
      })
      .finally(() => {
        setGame((prev) =>
          prev && prev.endedAt === endedAt ? { ...prev, reported: true } : prev
        );
      });
  }, [game]);

  /* A win pops the panel once, when it just happened. */
  useEffect(() => {
    if (!game || game.won !== true || game.endedAt === null) return;
    if (celebrated.current === game.endedAt) return;
    celebrated.current = game.endedAt;
    setCelebrate(true);
  }, [game]);

  const targets = useMemo(() => {
    if (!state || selected === null) return [];
    return legalMoves(state).filter((move) => move.from === selected);
  }, [state, selected]);

  const lastMove = useMemo(() => {
    if (!state || !game || game.fens.length < 2) return null;
    const previous = parseFen(game.fens[game.fens.length - 2]);
    if (!previous) return null;
    for (const move of legalMoves(previous)) {
      if (toFen(applyMove(previous, move)) === game.fens[game.fens.length - 1]) return move;
    }
    return null;
  }, [state, game]);

  if (!game || !state) {
    return (
      <div className="card p-10 text-center">
        <p className="text-sm text-slate-500">Setting up the board…</p>
      </div>
    );
  }

  const checkSquare = inCheck(state, state.turn) ? kingSquare(state.board, state.turn) : -1;

  const elapsed = Math.max(0, (endedAt ?? now) - startedAt);
  const moveCount = game.moves.length;
  /* Your own pieces sit at the bottom. Flip turns the board around. */
  const blackAtBottom = game.player === "b" ? !game.flipped : game.flipped;
  const ranks = blackAtBottom ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const files = blackAtBottom ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  function play(move: Move) {
    if (!state || !game) return;
    const next = applyMove(state, move);
    const ending = outcomeOf(next, game.player);
    setGame({
      ...game,
      fens: [...game.fens, toFen(next)],
      moves: [...game.moves, moveLabel(state, move)],
      endedAt: ending ? Date.now() : null,
      result: ending?.text ?? null,
      won: ending ? ending.won : null,
      drawn: ending?.drawn ?? false,
      reported: false,
    });
    setSelected(null);
    setPending(null);
  }

  function chooseSquare(index: number) {
    if (!state || !game || game.endedAt) return;
    const piece = state.board[index];

    if (pending) return;

    if (selected !== null) {
      const moves = targets.filter((move) => move.to === index);
      if (moves.length) {
        if (moves[0].promotion) {
          setPending({ from: selected, to: index });
          return;
        }
        play(moves[0]);
        return;
      }
    }

    if (piece && piece.colour === game.player && piece.colour === state.turn) {
      setSelected(selected === index ? null : index);
      return;
    }

    setSelected(null);
  }

  function startNew(player: Colour, level: Level) {
    setGame(freshGame(player, level, game?.flipped ?? false));
    setSelected(null);
    setPending(null);
    setPanel(false);
    setCelebrate(false);
  }

  function undo() {
    if (!game || game.fens.length < 2) return;
    const fens = [...game.fens];
    fens.pop();
    while (fens.length > 1) {
      const top = parseFen(fens[fens.length - 1]);
      if (top && top.turn === game.player) break;
      fens.pop();
    }
    const moves = game.moves.slice(0, Math.max(0, fens.length - 1));
    setGame({
      ...game,
      fens,
      moves,
      endedAt: null,
      result: null,
      won: null,
      drawn: false,
      reported: false,
    });
    setSelected(null);
    setPending(null);
  }

  function flip() {
    if (!game) return;
    setGame({ ...game, flipped: !game.flipped });
  }

  const board = state.board;

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3">
        <div className="relative">
          <button
            type="button"
            onClick={() => setPanel(!panel)}
            aria-expanded={panel}
            aria-controls="chess-panel"
            className="btn-primary"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> New game
          </button>

          {panel && (
            <>
              <button
                type="button"
                aria-label="Close game settings"
                tabIndex={-1}
                onClick={() => setPanel(false)}
                className="fixed inset-0 z-40 cursor-default"
              />
              <div
                id="chess-panel"
                role="dialog"
                aria-label="New chess game"
                className="absolute top-full left-0 z-50 mt-2 w-[280px] max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xl"
              >
                <p className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
                  Your colour
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {(["w", "b"] as Colour[]).map((colour) => (
                    <button
                      key={colour}
                      type="button"
                      onClick={() => setDraftPlayer(colour)}
                      aria-pressed={draftPlayer === colour}
                      className={`rounded-lg px-2 py-1.5 text-[12px] font-medium ring-1 ${
                        draftPlayer === colour
                          ? "bg-brand-50 text-brand-700 ring-brand-300"
                          : "bg-white text-slate-600 ring-slate-200"
                      }`}
                    >
                      {colour === "w" ? "White" : "Black"}
                    </button>
                  ))}
                </div>

                <p className="mt-4 text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
                  Computer
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {([1, 2, 3] as Level[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setDraftLevel(level)}
                      aria-pressed={draftLevel === level}
                      className={`rounded-lg px-2 py-1.5 text-[12px] font-medium ring-1 ${
                        draftLevel === level
                          ? "bg-brand-50 text-brand-700 ring-brand-300"
                          : "bg-white text-slate-600 ring-slate-200"
                      }`}
                    >
                      {LEVEL_NAME[level]}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => startNew(draftPlayer, draftLevel)}
                  className="btn-primary mt-4 w-full"
                >
                  Start a new game
                </button>
                <p className="mt-2 text-[11px] leading-4 text-slate-400">
                  The computer takes a moment on Hard. Every game saves in this browser.
                </p>
              </div>
            </>
          )}
        </div>

        <button type="button" onClick={undo} disabled={game.fens.length < 2} className="btn-secondary">
          <Undo2 className="h-4 w-4" aria-hidden="true" /> Undo
        </button>
        <button type="button" onClick={flip} className="btn-secondary">
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> Flip
        </button>
        <Link href="/play" className="btn-secondary">
          <Users className="h-4 w-4" aria-hidden="true" /> Play a person
        </Link>
        <Link href="/play" className="btn-secondary">
          <Users className="h-4 w-4" aria-hidden="true" /> Play a person
        </Link>

        <div className="ml-auto flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
          <span>
            You play {game.player === "w" ? "White" : "Black"} · {LEVEL_NAME[game.level]}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" /> {formatTime(elapsed)}
          </span>
          <span>Moves {moveCount}</span>
        </div>
      </div>

      <div className="p-3 sm:p-4">
        <div
          className="mx-auto grid w-full max-w-[460px] grid-cols-8 overflow-hidden rounded-xl ring-1 ring-black/15 select-none"
          aria-label="Chess board"
        >
          {ranks.map((rank) =>
            files.map((file) => {
              const index = rank * 8 + file;
              const piece = board[index];
              const light = (file + rank) % 2 === 1;
              const isSelected = selected === index;
              const target = targets.find((move) => move.to === index);
              const isLast = lastMove && (lastMove.from === index || lastMove.to === index);
              const isCheck = index === checkSquare;

              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => chooseSquare(index)}
                  aria-label={`${squareName(index)}, ${
                    piece ? `${piece.colour === "w" ? "white" : "black"} ${PIECE_NAME[piece.type]}` : "empty"
                  }`}
                  className="relative flex aspect-square items-center justify-center"
                  style={{
                    backgroundColor: light ? "#f0d9b5" : "#b58863",
                    boxShadow: isSelected
                      ? "inset 0 0 0 3px rgba(37,99,235,0.85)"
                      : undefined,
                  }}
                >
                  {isLast && (
                    <span
                      className="pointer-events-none absolute inset-0"
                      style={{ backgroundColor: "rgba(250,204,21,0.38)" }}
                      aria-hidden="true"
                    />
                  )}
                  {isCheck && (
                    <span
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          "radial-gradient(circle, rgba(220,38,38,0.85) 0%, rgba(220,38,38,0.25) 55%, transparent 72%)",
                      }}
                      aria-hidden="true"
                    />
                  )}
                  {target && !piece && (
                    <span
                      className="pointer-events-none absolute h-[26%] w-[26%] rounded-full"
                      style={{ backgroundColor: "rgba(23,32,43,0.32)" }}
                      aria-hidden="true"
                    />
                  )}
                  {target && piece && (
                    <span
                      className="pointer-events-none absolute inset-[6%] rounded-full"
                      style={{ boxShadow: "inset 0 0 0 3px rgba(23,32,43,0.35)" }}
                      aria-hidden="true"
                    />
                  )}
                  {piece && (
                    <span
                      className="relative leading-none"
                      style={{
                        fontSize: "min(8vw, 40px)",
                        color: piece.colour === "w" ? "#fffdf7" : "#17202b",
                        WebkitTextStroke: piece.colour === "w" ? "1.5px #3a3a3a" : "1px #0b1017",
                        textShadow:
                          piece.colour === "w"
                            ? "0 1px 2px rgba(0,0,0,0.35)"
                            : "0 1px 1px rgba(0,0,0,0.3)",
                      }}
                      aria-hidden="true"
                    >
                      {GLYPH[piece.type]}
                    </span>
                  )}
                  {file === files[0] && (
                    <span className="pointer-events-none absolute top-0.5 left-1 text-[8px] font-semibold opacity-50">
                      {String(rank + 1)}
                    </span>
                  )}
                  {rank === ranks[7] && (
                    <span className="pointer-events-none absolute right-1 bottom-0.5 text-[8px] font-semibold opacity-50">
                      {"abcdefgh"[file]}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {pending && (
          <div className="mx-auto mt-3 flex max-w-[460px] flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3">
            <p className="mr-auto text-[12px] font-medium text-slate-700">
              Choose a piece for your pawn
            </p>
            {PROMOTION_PIECES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => play({ ...pending, promotion: type })}
                className="rounded-lg bg-white px-3 py-1.5 text-lg leading-none ring-1 ring-slate-200 hover:ring-brand-300"
                aria-label={`Promote to ${PIECE_NAME[type]}`}
              >
                {GLYPH[type]}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPending(null)}
              className="text-[11px] font-medium text-slate-500 hover:text-slate-700"
            >
              Cancel
            </button>
          </div>
        )}

        <div className="mx-auto mt-3 flex max-w-[460px] flex-wrap items-center justify-between gap-2 text-[12px]">
          <p className="font-medium text-slate-700" aria-live="polite">
            {game.result ? (
              game.result
            ) : myTurn ? (
              status(state).type === "check" ? "You are in check. Your move." : "Your move."
            ) : (
              "The computer is thinking…"
            )}
          </p>
          <p className="text-slate-400">
            {game.result && game.reported
              ? "Saved to your record."
              : lastMove
                ? `Last ${squareName(lastMove.from)}–${squareName(lastMove.to)}`
                : "No moves yet"}
          </p>
        </div>

        {game.moves.length > 0 && (
          <div className="mx-auto mt-3 max-h-24 max-w-[460px] overflow-y-auto rounded-xl bg-slate-50 p-3 font-mono text-[11px] leading-5 text-slate-500">
            {Array.from({ length: Math.ceil(game.moves.length / 2) }, (_, row) => (
              <span key={row} className="mr-3 inline-block">
                {row + 1}. {game.moves[row * 2] ?? ""} {game.moves[row * 2 + 1] ?? ""}
              </span>
            ))}
          </div>
        )}
      </div>

      <WinCelebration
        open={celebrate}
        title="You win!"
        detail={`${game.result ?? "You won."} ${moveCount} ${moveCount === 1 ? "move" : "moves"} in ${formatTime(elapsed)}.`}
        streak={0}
        playAgainLabel="New game"
        onPlayAgain={() => startNew(game.player, game.level)}
        onClose={() => setCelebrate(false)}
      />
    </div>
  );
}

export default Chess;
