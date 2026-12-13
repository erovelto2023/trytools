"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { formatTime } from "@/lib/solitaire/format";

type Entry = {
  rank: number;
  name: string;
  won: boolean;
  moves: number;
  timeMs: number;
  attempts: number;
};

type Board = {
  game: string;
  label: string;
  entries: Entry[];
  me: Entry | null;
  players: number;
};

type Response = {
  entries?: Entry[];
  me?: Entry | null;
  players?: number;
  error?: string;
};

const BOARDS = [
  { game: "word-guess", label: "Daily word" },
  { game: "freecell", label: "Daily FreeCell" },
];

function emptyBoard(game: string, label: string): Board {
  return { game, label, entries: [], me: null, players: 0 };
}

/** Today's two boards. It fetches once on open and again on request. */
export default function DailyBoards({ day }: { day: string }) {
  const [boards, setBoards] = useState<Board[]>(() =>
    BOARDS.map((board) => emptyBoard(board.game, board.label))
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const results = await Promise.all(
        BOARDS.map(async (board) => {
          const response = await fetch(
            `/api/leaderboard?game=${encodeURIComponent(board.game)}&day=${encodeURIComponent(day)}`
          );
          const data = (await response.json().catch(() => ({}))) as Response;
          if (!response.ok) throw new Error(data.error || "The board did not load.");
          return {
            game: board.game,
            label: board.label,
            entries: data.entries ?? [],
            me: data.me ?? null,
            players: data.players ?? 0,
          };
        })
      );
      setBoards(results);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The board did not load.");
    } finally {
      setLoading(false);
    }
  }, [day]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {boards.map((board) => {
        const wordGame = board.game === "word-guess";

        return (
          <section key={board.game} className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Today&apos;s board
                </p>
                <h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">
                  {board.label}
                </h2>
                <p className="mt-0.5 text-[11.5px] text-slate-400">
                  {board.players === 1 ? "1 finished round" : `${board.players} finished rounds`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void load()}
                disabled={loading}
                className="btn-secondary h-9 px-2.5 text-xs"
                aria-label={`Refresh the ${board.label} board`}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>

            {error && <p className="mt-3 text-[12px] text-rose-600">{error}</p>}

            {!error && !loading && board.entries.length === 0 && (
              <p className="mt-4 rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-[12.5px] text-slate-500">
                No finished rounds yet today. Be the first.
              </p>
            )}

            {board.entries.length > 0 && (
              <ol className="mt-4 divide-y divide-slate-100">
                {board.entries.map((entry) => {
                  const you = board.me !== null && entry.rank === board.me.rank && entry.name === board.me.name;

                  return (
                    <li key={`${entry.rank}-${entry.name}`} className="flex items-center gap-3 py-2">
                      <span className="w-6 shrink-0 text-[12px] font-semibold text-slate-400">
                        {entry.rank}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[13px] text-slate-700">
                        {you ? "You" : entry.name}
                        {entry.won === false && (
                          <span className="ml-1.5 text-[11px] text-slate-400">no win</span>
                        )}
                      </span>
                      <span className="shrink-0 text-[12px] tabular-nums text-slate-600">
                        {wordGame
                          ? entry.won
                            ? `${entry.attempts} ${entry.attempts === 1 ? "try" : "tries"}`
                            : "—"
                          : `${formatTime(entry.timeMs)} · ${entry.moves} moves`}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}

            {board.me && (
              <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[11.5px] text-slate-600">
                You are #{board.me.rank}.{" "}
                {wordGame
                  ? board.me.won
                    ? `Won in ${board.me.attempts} ${board.me.attempts === 1 ? "try" : "tries"}.`
                    : "You did not win today's word."
                  : `Time ${formatTime(board.me.timeMs)} with ${board.me.moves} moves.`}
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
