"use client";

import { useEffect, useMemo, useState } from "react";
import {
  PROMOTION_PIECES,
  inCheck,
  kingSquare,
  legalMoves,
  parseFen,
  squareName,
  type Move,
  type PieceType,
} from "@/lib/chess/engine";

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

type Props = {
  fen: string;
  turn: "w" | "b";
  yourColour: "w" | "b" | null;
  lastMove: { from: number; to: number } | null;
  canMove: boolean;
  onMove: (move: { from: number; to: number; promotion?: string }) => void;
};

/** The shared chess board for a two-player room. */
export default function PlayBoard({ fen, turn, yourColour, lastMove, canMove, onMove }: Props) {
  const [selected, setSelected] = useState<number | null>(null);
  const [pending, setPending] = useState<{ from: number; to: number } | null>(null);

  const state = useMemo(() => parseFen(fen), [fen]);

  /* A new position clears the hand. */
  useEffect(() => {
    setSelected(null);
    setPending(null);
  }, [fen]);

  const targets = useMemo(() => {
    if (!state || selected === null) return [];
    return legalMoves(state).filter((move) => move.from === selected);
  }, [state, selected]);

  if (!state) return null;

  const myTurn = Boolean(yourColour && turn === yourColour && canMove);
  const checkSquare = inCheck(state, turn) ? kingSquare(state.board, turn) : -1;
  const blackAtBottom = yourColour === "b";
  const ranks = blackAtBottom ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const files = blackAtBottom ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  function send(move: Move) {
    onMove({ from: move.from, to: move.to, promotion: move.promotion });
    setSelected(null);
    setPending(null);
  }

  function click(index: number) {
    if (!state || !myTurn || pending) return;
    const piece = state.board[index];

    if (selected !== null) {
      const options = targets.filter((move) => move.to === index);
      if (options.length) {
        const promotion = options.find((move) => move.promotion);
        if (promotion) {
          setPending({ from: selected, to: index });
          return;
        }
        /* `send` reads the plain move; the engine keeps the turn in step. */
        send({ from: selected, to: index });
        return;
      }
    }

    if (piece && piece.colour === yourColour && piece.colour === turn) {
      setSelected(selected === index ? null : index);
      return;
    }

    setSelected(null);
  }

  return (
    <div>
      <div
        className="mx-auto grid w-full max-w-[460px] grid-cols-8 overflow-hidden rounded-xl ring-1 ring-black/15 select-none"
        aria-label="Chess board"
      >
        {ranks.map((rank) =>
          files.map((file) => {
            const index = rank * 8 + file;
            const piece = state.board[index];
            const light = (file + rank) % 2 === 1;
            const isSelected = selected === index;
            const target = targets.find((move) => move.to === index);
            const isLast = lastMove && (lastMove.from === index || lastMove.to === index);
            const isCheck = index === checkSquare;

            return (
              <button
                key={index}
                type="button"
                onClick={() => click(index)}
                disabled={!myTurn}
                aria-label={`${squareName(index)}, ${
                  piece
                    ? `${piece.colour === "w" ? "white" : "black"} ${PIECE_NAME[piece.type]}`
                    : "empty"
                }`}
                className={`relative flex aspect-square items-center justify-center ${
                  myTurn ? "cursor-pointer" : "cursor-default"
                }`}
                style={{
                  backgroundColor: light ? "#f0d9b5" : "#b58863",
                  boxShadow: isSelected ? "inset 0 0 0 3px rgba(37,99,235,0.85)" : undefined,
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
              onClick={() => send({ ...pending, promotion: type })}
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
    </div>
  );
}

