"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bot, Loader2, Plus, RefreshCw, Users } from "lucide-react";
import { PLAY_GAMES, PLAY_LEVELS, gameName, isRoomGame, levelName, type PlayLevel, type RoomGame } from "@/lib/play";
import { VARIANTS } from "@/lib/battleship/engine";
import { characterById } from "@/lib/characters";

type OpenRoom = {
  code: string;
  game: string;
  variant: string;
  hostName: string;
  hostColour: "w" | "b";
  hostCharacter: string;
  createdAt: string;
};

type MyRoom = {
  code: string;
  game: string;
  variant: string;
  bot: boolean;
  /** How hard the computer plays. */
  level: string;
  status: "waiting" | "playing" | "finished";
  opponent: string;
  yourCharacter: string;
  opponentCharacter: string;
  yourColour: "w" | "b";
  yourTurn: boolean;
  result: string;
  updatedAt: string;
};

type Props = {
  name: string;
  initialGame?: string;
  initialVariant?: string;
};

function variantName(id: string): string {
  return VARIANTS.find((variant) => variant.id === id)?.name ?? "";
}

/** A small round face for a seat, or nothing when the seat picked no character. */
function SeatFace({
  id,
  label,
  size = "h-8 w-8",
}: {
  id?: string;
  label: string;
  size?: string;
}) {
  const person = characterById(id);
  if (!person) return null;
  return (
    <img
      src={person.image}
      alt=""
      width={512}
      height={512}
      title={`${label}: ${person.name}`}
      className={`${size} shrink-0 rounded-full object-cover ring-1 ring-slate-300`}
    />
  );
}

/** Start a room, join an open one, or enter a code. */
export default function PlayLobby({ name, initialGame, initialVariant }: Props) {
  const router = useRouter();
  const [games, setGames] = useState<OpenRoom[]>([]);
  const [mine, setMine] = useState<MyRoom[]>([]);
  const [mode, setMode] = useState<"friend" | "computer">("friend");
  const [leaving, setLeaving] = useState("");
  const [game, setGame] = useState<RoomGame>(
    initialGame && isRoomGame(initialGame) ? initialGame : "chess"
  );
  const [variant, setVariant] = useState(
    VARIANTS.some((item) => item.id === initialVariant) ? (initialVariant as string) : "classic"
  );
  const [colour, setColour] = useState<"w" | "b">("w");
  const [level, setLevel] = useState<PlayLevel>("normal");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"" | "create" | "join" | "code">("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const response = await fetch("/api/play/lobby", { cache: "no-store" }).catch(() => null);
    if (!response || !response.ok) return;
    const data = (await response.json().catch(() => null)) as
      | { games?: OpenRoom[]; mine?: MyRoom[] }
      | null;
    setGames(data?.games ?? []);
    setMine(data?.mine ?? []);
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
        body: JSON.stringify({ colour, game, variant, mode, level }),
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

  async function leave(target: string) {
    if (leaving) return;
    setLeaving(target);
    setNote("");
    try {
      const response = await fetch(`/api/play/${target}/leave`, { method: "POST" });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setNote(data?.error ?? "Could not leave that game.");
        return;
      }
      await load();
    } finally {
      setLeaving("");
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

  /* A started game is the first thing on the page, so a player who left the
     board finds the way back at once. */
  const resume = mine.find((room) => room.status === "playing");
  const resumeFaces = [characterById(resume?.yourCharacter), characterById(resume?.opponentCharacter)];
  const resumeNames = resumeFaces.every(Boolean)
    ? `${resumeFaces[0]?.name} vs ${resumeFaces[1]?.name}`
    : "";

  return (
    <div className="mt-6 space-y-4">
      {resume && (
        <section className="rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-200">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1">
              <SeatFace id={resume.yourCharacter} label="You" size="h-9 w-9" />
              <SeatFace id={resume.opponentCharacter} label={resume.opponent} size="h-9 w-9" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-wide text-brand-700 uppercase">
                Your game is waiting
              </p>
              <p className="mt-0.5 truncate text-[13px] font-semibold text-slate-900">
                {gameName(resume.game)}
                {resume.variant ? ` \u00b7 ${variantName(resume.variant)}` : ""}
                {" \u00b7 "}
                {resume.bot ? "against the computer" : `against ${resume.opponent}`}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                {resumeNames ? `${resumeNames}. ` : ""}
                {resume.yourTurn
                  ? "It is your turn."
                  : `Waiting for ${resume.bot ? "the computer" : resume.opponent}.`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => router.push(`/play/${resume.code}`)}
              className="btn-primary ml-auto h-9 px-3 text-xs"
            >
              Back to the game
            </button>
          </div>
        </section>
      )}

      {mine.length > 0 && (
        <section className="card p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-slate-800">Your games</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Pick up a game you left. Only you see this list.
          </p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {mine.map((room) => {
              const faces = [characterById(room.yourCharacter), characterById(room.opponentCharacter)];
              const names = faces.every(Boolean)
                ? `${faces[0]?.name} vs ${faces[1]?.name}`
                : (faces[0]?.name ?? faces[1]?.name ?? "");
              return (
              <li key={room.code} className="rounded-xl border border-slate-200 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <SeatFace id={room.yourCharacter} label="You" />
                    <SeatFace id={room.opponentCharacter} label={room.opponent} />
                    <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-semibold text-slate-800">
                      {gameName(room.game)}
                      {room.variant ? ` \u00b7 ${variantName(room.variant)}` : ""}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">
                      {names}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {room.bot ? `Against the computer \u00b7 ${levelName(room.level)}` : `Against ${room.opponent}`}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {room.status === "waiting"
                        ? "Open seat. Share the code."
                        : room.status === "finished"
                          ? room.result || "Finished"
                          : room.yourTurn
                            ? "Your turn"
                            : `Waiting for ${room.bot ? "the computer" : room.opponent}`}
                    </p>
                    </div>
                  </div>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                    {room.code}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => router.push(`/play/${room.code}`)}
                    className="btn-primary h-8 px-3 text-xs"
                  >
                    {room.status === "finished" ? "Open" : "Resume"}
                  </button>
                  {(room.status !== "finished" || room.bot) && (
                    <button
                      type="button"
                      onClick={() => void leave(room.code)}
                      disabled={leaving !== ""}
                      className="btn-secondary h-8 px-3 text-xs"
                    >
                      {leaving === room.code ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : room.status === "playing" && !room.bot ? (
                        "Resign and leave"
                      ) : (
                        "Close"
                      )}
                    </button>
                  )}
                </div>
              </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
      <section className="card p-5 sm:p-6">
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { id: "friend", label: "Play a friend", Icon: Users },
              { id: "computer", label: "Play the computer", Icon: Bot },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              aria-pressed={mode === item.id}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-semibold ring-1 ${
                mode === item.id
                  ? "bg-brand-50 text-brand-700 ring-brand-300"
                  : "bg-white text-slate-600 ring-slate-200"
              }`}
            >
              <item.Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </div>

        <h2 className="mt-4 text-sm font-semibold text-slate-800">
          {mode === "computer" ? "Play the computer" : "Start a game"}
        </h2>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          {mode === "computer"
            ? "The computer takes the other side at once. No link and no waiting."
            : "Pick a game and your side. You get a short link to send to the person you want to play."}{" "}
          Signed in as {name}.
        </p>

        <p className="mt-4 text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
          The game
        </p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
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

        {mode === "computer" && (
          <>
            <p className="mt-4 text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
              How hard
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {PLAY_LEVELS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLevel(item.id)}
                  aria-pressed={level === item.id}
                  className={`rounded-lg px-3 py-2 text-left ring-1 ${
                    level === item.id
                      ? "bg-brand-50 text-brand-700 ring-brand-300"
                      : "bg-white text-slate-600 ring-slate-200"
                  }`}
                >
                  <span className="block text-[12px] font-semibold">{item.name}</span>
                  <span className="mt-0.5 block text-[10px] leading-4 opacity-80">{item.note}</span>
                </button>
              ))}
            </div>
          </>
        )}

        <button type="button" onClick={() => void create()} disabled={busy !== ""} className="btn-primary mt-4">
          {busy === "create" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          {mode === "computer"
            ? `Play ${gameName(game).toLowerCase()} against the computer`
            : `Start a ${gameName(game).toLowerCase()} game`}
        </button>

        {mode === "friend" && (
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
        )}

        {note && <p className="mt-3 text-[11.5px] text-rose-600">{note}</p>}
      </section>

      {mode === "friend" && (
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
                {characterById(item.hostCharacter) ? (
                  <SeatFace id={item.hostCharacter} label={item.hostName} size="h-9 w-9" />
                ) : (
                  <span
                    aria-hidden="true"
                    className="inline-block h-3 w-3 shrink-0 rounded-full border border-slate-400"
                    style={{ backgroundColor: item.hostColour === "w" ? "#fffdf7" : "#17202b" }}
                  />
                )}
                <div className="min-w-0">
                  <p className="text-[12.5px] font-medium text-slate-800">
                    {item.hostName}
                    {characterById(item.hostCharacter) ? ` \u00b7 ${characterById(item.hostCharacter)?.name}` : ""}
                  </p>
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
      )}

      {mode === "computer" && (
        <section className="card p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-slate-800">No opponent needed</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Pick the game, the fleet, the side and how hard the computer plays, then start. The
            board opens at once and the computer plays the other side. A private game is yours
            alone: no link, no chat, no one else in the room.
          </p>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            Left a game? It is in <span className="font-semibold text-slate-700">Your games</span>{" "}
            at the top of this page.
          </p>
        </section>
      )}
      </div>
    </div>
  );
}
