"use client";

import { useMemo, useState } from "react";
import {
  checkersLegal,
  checkersSquareName,
  type CheckersState,
} from "@/lib/checkers/engine";

type Props = {
  state: CheckersState;
  yourColour: "w" | "b" | null;
  canMove: boolean;
  lastMove: { from: number; to: number } | null;
  onMove: (move: { from: number; to: number }) => void;
};

/** The shared checkers board for a two-player room. */
export default function CheckersBoard({ state, yourColour, canMove, lastMove, onMove }: Props) {
  const [selected, setSelected] = useState<number | null>(null);

  const legal = useMemo(() => checkersLegal(state), [state]);
  const myTurn = Boolean(yourColour && state.turn === yourColour && canMove);
  const targets = selected === null ? [] : legal.filter((move) => move.from === selected);

  const flip = yourColour === "b";
  const rows = flip ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const cols = flip ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  function click(index: number) {
    if (!myTurn) return;
    const piece = state.board[index];

    if (selected !== null) {
      const chosen = targets.find((move) => move.to === index);
      if (chosen) {
        onMove({ from: chosen.from, to: chosen.to });
        setSelected(null);
        return;
      }
    }

    if (piece && (piece === "w" || piece === "W") === (state.turn === "w")) {
      setSelected(selected === index ? null : index);
      return;
    }

    setSelected(null);
  }

  return (
    <div>
      <div
        className="mx-auto grid w-full max-w-[460px] grid-cols-8 overflow-hidden rounded-xl ring-1 ring-black/15 select-none"
        aria-label="Checkers board"
      >
        {rows.map((row) =>
          cols.map((col) => {
            const index = row * 8 + col;
            const piece = state.board[index];
            const dark = (row + col) % 2 === 1;
            const isSelected = selected === index;
            const target = targets.find((move) => move.to === index);
            const isLast = lastMove && (lastMove.from === index || lastMove.to === index);
            const white = piece === "w" || piece === "W";
            const king = piece === "W" || piece === "B";

            return (
              <button
                key={index}
                type="button"
                onClick={() => click(index)}
                disabled={!myTurn}
                aria-label={`${checkersSquareName(index)}, ${
                  piece ? `${white ? "white" : "black"} ${king ? "king" : "man"}` : "empty"
                }`}
                className={`relative flex aspect-square items-center justify-center ${
                  myTurn ? "cursor-pointer" : "cursor-default"
                }`}
                style={{
                  backgroundColor: dark ? "#8f6b4a" : "#f2e4c8",
                  boxShadow: isSelected ? "inset 0 0 0 3px rgba(37,99,235,0.85)" : undefined,
                }}
              >
                {isLast && (
                  <span
                    className="pointer-events-none absolute inset-0"
                    style={{ backgroundColor: "rgba(250,204,21,0.35)" }}
                    aria-hidden="true"
                  />
                )}
                {target && !piece && (
                  <span
                    className="pointer-events-none absolute h-[28%] w-[28%] rounded-full"
                    style={{ backgroundColor: "rgba(23,32,43,0.32)" }}
                    aria-hidden="true"
                  />
                )}
                {target && piece && (
                  <span
                    className="pointer-events-none absolute inset-[8%] rounded-full"
                    style={{ boxShadow: "inset 0 0 0 3px rgba(220,38,38,0.6)" }}
                    aria-hidden="true"
                  />
                )}
                {piece && (
                  <span
                    className="pointer-events-none relative flex items-center justify-center rounded-full"
                    style={{
                      width: "76%",
                      height: "76%",
                      backgroundColor: white ? "#fffaf0" : "#1b2430",
                      border: `3px solid ${white ? "#8a6a48" : "#060a10"}`,
                      boxShadow: "0 1px 2px rgba(0,0,0,0.35)",
                      color: white ? "#8a6a48" : "#e8d9b5",
                      fontSize: "min(3.4vw, 17px)",
                      fontWeight: 700,
                      lineHeight: 1,
                    }}
                    aria-hidden="true"
                  >
                    {king ? "K" : ""}
                  </span>
                )}
                {row === rows[7] && (
                  <span className="pointer-events-none absolute right-1 bottom-0.5 text-[8px] font-semibold opacity-50">
                    {"abcdefgh"[col]}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      <p className="mx-auto mt-2 max-w-[460px] text-[11px] text-slate-500">
        {state.chain !== null
          ? "That piece must jump again."
          : "A jump is forced when one is open. Reach the far row to make a king."}
      </p>
    </div>
  );
}
