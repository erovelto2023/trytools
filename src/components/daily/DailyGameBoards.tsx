"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { formatTime } from "@/lib/solitaire/format";

type Row = {
  rank: number;
  name: string;
  score?: number;
  timeMs?: number;
  maze?: number;
  wave?: number;
  round?: number;
};

type BoardState = Row[] | "loading" | { error: string };

type BoardDef = {
  id: string;
  label: string;
  url: (day: string) => string;
  detail: (row: Row) => string;
};

const BOARDS: BoardDef[] = [
  {
    id: "maze-runner-x",
    label: "Maze Runner X",
    url: (day) => `/api/maze-runner-x/scores?mode=daily&day=${encodeURIComponent(day)}`,
    detail: (row) =>
      `${formatTime(row.timeMs ?? 0)} · ${(row.score ?? 0).toLocaleString("en-US")} pts`,
  },
  {
    id: "space-defender",
    label: "Space Defender",
    url: (day) => `/api/space-defender/scores?mode=daily&day=${encodeURIComponent(day)}`,
    detail: (row) =>
      `${(row.score ?? 0).toLocaleString("en-US")} pts · wave ${row.wave ?? 1}`,
  },
  {
    id: "fluxball",
    label: "Fluxball 2030",
    url: (day) => `/api/fluxball/scores?mode=daily&day=${encodeURIComponent(day)}`,
    detail: (row) =>
      `${(row.score ?? 0).toLocaleString("en-US")} pts · round ${row.round ?? 1}`,
  },
];

/** Today's boards for the three games with an online daily board. */
export default function DailyGameBoards({ day }: { day: string }) {
  const [boards, setBoards] = useState<Record<string, BoardState>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const results = await Promise.all(
      BOARDS.map(async (board): Promise<[string, BoardState]> => {
        try {
          const response = await fetch(board.url(day), { cache: "no-store" });
          const data = (await response.json().catch(() => ({}))) as {
            entries?: Row[];
            error?: string;
          };
          if (!response.ok) {
            return [board.id, { error: data.error || "The board did not load." }];
          }
          return [board.id, Array.isArray(data.entries) ? data.entries : []];
        } catch {
          return [board.id, { error: "The board did not load." }];
        }
      })
    );
    setBoards(Object.fromEntries(results));
    setLoading(false);
  }, [day]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {BOARDS.map((board) => {
        const state = boards[board.id] ?? "loading";
        return (
          <section key={board.id} className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Today&apos;s board
                </p>
                <h3 className="mt-1 text-base font-semibold tracking-tight text-slate-900">
                  {board.label}
                </h3>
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

            {typeof state === "object" && !Array.isArray(state) && (
              <p className="mt-3 text-[12px] text-slate-400">{state.error}</p>
            )}

            {Array.isArray(state) && state.length === 0 && (
              <p className="mt-4 rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-[12.5px] text-slate-500">
                No finished runs yet today. Be the first.
              </p>
            )}

            {Array.isArray(state) && state.length > 0 && (
              <ol className="mt-4 divide-y divide-slate-100">
                {state.slice(0, 5).map((entry) => (
                  <li key={`${entry.rank}-${entry.name}`} className="flex items-center gap-3 py-2">
                    <span className="w-5 shrink-0 text-[12px] font-semibold text-slate-400">
                      {entry.rank}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13px] text-slate-700">
                      {entry.name}
                    </span>
                    <span className="shrink-0 text-[12px] tabular-nums text-slate-600">
                      {board.detail(entry)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        );
      })}
    </div>
  );
}
