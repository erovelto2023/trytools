"use client";

import {
  CONNECT_ROWS,
  connectColumnName,
  connectLegalColumns,
  connectWinner,
  type ConnectState,
} from "@/lib/connect4/engine";

type Props = {
  state: ConnectState;
  yourColour: "w" | "b" | null;
  canMove: boolean;
  lastMove: { from: number; to: number } | null;
  onMove: (move: { from: number; to: number }) => void;
};

/** The top disc of one column, for the last-move ring. */
function topDisc(state: ConnectState, col: number): number | null {
  for (let row = 0; row < CONNECT_ROWS; row += 1) {
    const index = row * 7 + col;
    if (state.board[index]) return index;
  }
  return null;
}

/** The shared Connect Four board for a two-player room. */
export default function ConnectBoard({ state, yourColour, canMove, lastMove, onMove }: Props) {
  const legal = connectLegalColumns(state);
  const myTurn = Boolean(yourColour && state.turn === yourColour && canMove);
  const win = connectWinner(state.board);
  const winning = new Set(win?.cells ?? []);
  const last = lastMove ? topDisc(state, lastMove.from) : null;

  return (
    <div>
      <div
        className="mx-auto grid w-full max-w-[460px] grid-cols-7 gap-1 rounded-2xl bg-[#123a8f] p-2 shadow-inner ring-1 ring-black/25 sm:gap-1.5"
        aria-label="Connect Four board"
      >
        {Array.from({ length: 7 }, (_, col) => {
          const open = legal.includes(col);
          const name = connectColumnName(col);

          return (
            <button
              key={col}
              type="button"
              onClick={() => onMove({ from: col, to: 0 })}
              disabled={!myTurn || !open}
              aria-label={`Drop in column ${name}${open ? "" : ", full"}`}
              className={`flex flex-col gap-1 rounded-lg p-0.5 sm:gap-1.5 sm:p-1 ${
                myTurn && open
                  ? "cursor-pointer hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  : "cursor-default"
              }`}
            >
              {Array.from({ length: CONNECT_ROWS }, (_, row) => {
                const index = row * 7 + col;
                const disc = state.board[index];
                const isLast = last === index;
                const isWinning = winning.has(index);

                return (
                  <span
                    key={index}
                    className="relative block aspect-square w-full rounded-full"
                    style={{
                      backgroundColor: disc ? (disc === "w" ? "#f8fafc" : "#334155") : "#0a1224",
                      boxShadow: disc
                        ? "inset 0 -2px 3px rgba(0,0,0,0.35), inset 0 2px 3px rgba(255,255,255,0.3), 0 0 0 1px rgba(255,255,255,0.2)"
                        : "inset 0 2px 4px rgba(0,0,0,0.75)",
                      outline: isWinning
                        ? "3px solid #facc15"
                        : isLast
                          ? "3px solid rgba(255,255,255,0.75)"
                          : undefined,
                      outlineOffset: isWinning || isLast ? "-1px" : undefined,
                    }}
                    aria-hidden="true"
                  />
                );
              })}
            </button>
          );
        })}
      </div>

      <div className="mx-auto mt-1 grid max-w-[460px] grid-cols-7 text-center text-[10px] font-semibold text-slate-400">
        {Array.from({ length: 7 }, (_, col) => (
          <span key={col}>{connectColumnName(col)}</span>
        ))}
      </div>

      <p className="mx-auto mt-2 max-w-[460px] text-[11px] text-slate-500">
        {win
          ? `${win.colour === "w" ? "White" : "Black"} has four in a row.`
          : "Pick a column to drop your disc. Four in a row, across, down or on a slant, wins."}
      </p>
    </div>
  );
}
