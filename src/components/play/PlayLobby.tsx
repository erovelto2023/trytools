"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, RefreshCw } from "lucide-react";
import { PLAY_GAMES, gameName, isRoomGame, type RoomGame } from "@/lib/play";
import { VARIANTS } from "@/lib/battleship/engine";

type OpenRoom = {
  code: string;
  game: string;
  variant: string;
  hostName: string;
  hostColour: "w" | "b";
  createdAt: string;
};

type Props = {
  name: string;
  initialGame?: string;
  initialVariant?: string;
};

function variantName(id: string): string {
  return VARIANTS.find((variant) => variant.id === id)?.name ?? "";
}

/** Start a room, join an open one, or enter a code. */
export default function PlayLobby({ name, initialGame, initialVariant }: Props) {
  const router = useRouter();
  const [games, setGames] = useState<OpenRoom[]>([]);
  const [game, setGame] = useState<RoomGame>(
    initialGame && isRoomGame(initialGame) ? initialGame : "chess"
  );
  const [variant, setVariant] = useState(
    VARIANTS.some((item) => item.id === initialVariant) ? (initialVariant as string) : "classic"
  );
  const [colour, setColour] = useState<"w" | "b">("w");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"" | "create" | "join" | "code">("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const response = await fetch("/api/play/lobby", { cache: "no-store" }).catch(() => null);
    if (!response || !response.ok) return;
    const data = (await response.json().catch(() => null)) as { games?: OpenRoom[] } | null;
    setGames(data?.games ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 5000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function create() {
    if (busy) return;
    setBusy("create");
    setNote("");
    try {
      const response = await fetch("/api/play/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ colour, game, variant }),
      });
      const data = (await response.json().catch(() => null)) as
        | { code?: string; error?: string }
        | null;
      if (!response.ok || !data?.code) {
        setNote(data?.error ?? "Could not start a game.");
        return;
      }
      router.push(`/play/${data.code}`);
    } finally {
      setBusy("");
    }
  }

  async function join(target: string) {
    if (busy) return;
    setBusy(target === code ? "code" : "join");
    setNote("");
    try {
      const response = await fetch("/api/play/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: target }),
      });
      const data = (await response.json().catch(() => null)) as
        | { code?: string; error?: string }
        | null;
      if (!response.ok || !data?.code) {
        setNote(data?.error ?? "Could not join that game.");
        return;
      }
      router.push(`/play/${data.code}`);
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-2">
      <section className="card p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-slate-800">Start a game</h2>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          Pick a game and your side. You get a short link to send to the person you want to play.
          Signed in as {name}.
        </p>

        <p className="mt-4 text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
          The game
        </p>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {PLAY_GAMES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setGame(item.id)}
              aria-pressed={game === item.id}
              className={`rounded-lg px-3 py-2 text-left ring-1 ${
                game === item.id
                  ? "bg-brand-50 text-brand-700 ring-brand-300"
                  : "bg-white text-slate-600 ring-slate-200"
              }`}
            >
              <span className="block text-[12px] font-semibold">{item.name}</span>
              <span className="mt-0.5 block text-[10px] leading-4 opacity-80">{item.note}</span>
            </button>
          ))}
        </div>

        {game === "battleship" && (
          <>
            <p className="mt-4 text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
              The fleet
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {VARIANTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setVariant(item.id)}
                  aria-pressed={variant === item.id}
                  className={`rounded-lg px-3 py-2 text-left ring-1 ${
                    variant === item.id
                      ? "bg-brand-50 text-brand-700 ring-brand-300"
                      : "bg-white text-slate-600 ring-slate-200"
                  }`}
                >
                  <span className="block text-[12px] font-semibold">{item.name}</span>
                  <span className="mt-0.5 block text-[10px] leading-4 opacity-80">
                    {item.size}×{item.size} · {item.tagline}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        <p className="mt-4 text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
          Your side
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(["w", "b"] as const).map((side) => (
            <button
              key={side}
              type="button"
              onClick={() => setColour(side)}
              aria-pressed={colour === side}
              className={`rounded-lg px-3 py-2 text-[12px] font-medium ring-1 ${
                colour === side
                  ? "bg-brand-50 text-brand-700 ring-brand-300"
                  : "bg-white text-slate-600 ring-slate-200"
              }`}
            >
              {side === "w" ? "Play White" : "Play Black"}
            </button>
          ))}
        </div>

        <button type="button" onClick={() => void create()} disabled={busy !== ""} className="btn-primary mt-4">
          {busy === "create" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          Start a {gameName(game).toLowerCase()} game
        </button>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <label className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Join with a code
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              value={code}
              onChange={(event) => setCode(event.target.value.toLowerCase().slice(0, 6))}
              maxLength={6}
              placeholder="k7m2pq"
              spellCheck={false}
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-[13px] tracking-wider text-slate-800 outline-none focus:border-brand-400"
            />
            <button
              type="button"
              onClick={() => void join(code)}
              disabled={code.length !== 6 || busy !== ""}
              className="btn-secondary"
            >
              {busy === "code" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Join"}
            </button>
          </div>
        </div>

        {note && <p className="mt-3 text-[11.5px] text-rose-600">{note}</p>}
      </section>

      <section className="card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-800">Open games</h2>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
          </button>
        </div>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          Take an open seat in any game. The list updates on its own.
        </p>

        {loading ? (
          <p className="mt-4 text-[12px] text-slate-400">Looking for games…</p>
        ) : games.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-3 text-[12px] leading-5 text-slate-500">
            No open games right now. Start one and share the link, or wait a moment.
          </p>
        ) : (
          <ul className="mt-4 space-y-2">
            {games.map((item) => (
              <li
                key={item.code}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-3"
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-3 w-3 rounded-full border border-slate-400"
                  style={{ backgroundColor: item.hostColour === "w" ? "#fffdf7" : "#17202b" }}
                />
                <div className="min-w-0">
                  <p className="text-[12.5px] font-medium text-slate-800">{item.hostName}</p>
                  <p className="text-[10.5px] text-slate-400">
                    {gameName(item.game)}
                    {item.variant ? ` · ${variantName(item.variant)}` : ""} · plays{" "}
                    {item.hostColour === "w" ? "White" : "Black"} · code{" "}
                    <span className="font-mono">{item.code}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void join(item.code)}
                  disabled={busy !== ""}
                  className="btn-secondary ml-auto h-8 px-3 text-xs"
                >
                  {busy === "join" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Join"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
