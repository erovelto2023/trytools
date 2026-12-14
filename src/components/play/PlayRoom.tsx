"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Copy, Loader2, Send } from "lucide-react";
import PlayBoard from "./PlayBoard";
import CheckersBoard from "./CheckersBoard";
import BattleshipBoard, { type BattleAction } from "./BattleshipBoard";
import ConnectBoard from "./ConnectBoard";
import HustleBoard from "./HustleBoard";
import { gameName, levelName, statusLine, type PlayMove } from "@/lib/play";
import type { CheckersState } from "@/lib/checkers/engine";
import type { BattleView } from "@/lib/battleship/engine";
import type { ConnectState } from "@/lib/connect4/engine";
import type { HustleState } from "@/lib/hustle/engine";
import { characterById } from "@/lib/characters";
import WinCelebration from "@/components/tools/WinCelebration";

type Room = {
  code: string;
  game: string;
  /** True when the other side is the computer. */
  bot: boolean;
  /** How hard the computer plays. */
  level: string;
  variant: string;
  state: unknown;
  status: "waiting" | "playing" | "finished";
  fen: string;
  turn: "w" | "b";
  moves: PlayMove[];
  /** The studio-cast character each colour plays as, or "". */
  characters: { w: string; b: string };
  /** The nine character ids on the board, fixed when the room opened. */
  cast: string[];
  host: { name: string; colour: "w" | "b" };
  guest: { name: string; colour: "w" | "b" } | null;
  you: "w" | "b" | null;
  result: string;
  winnerColour: "w" | "b" | null;
  drawOffer: "you" | "them" | null;
  rematch: "you" | "them" | null;
  notice: string;
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
  chat: { id: string; name: string; text: string; at: string }[];
};

const POLL_MS = 1500;

/** The room page: the board, the two players and the chat. */
export default function PlayRoom({ code }: { code: string }) {
  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState<"link" | "code" | null>(null);
  const [askResign, setAskResign] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  /** The finished state at the last poll, so the panel shows only on the change. */
  const wasFinished = useRef<boolean | null>(null);
  const chatEnd = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (typeof document !== "undefined" && document.hidden) return;
    const response = await fetch(`/api/play/${code}`, { cache: "no-store" }).catch(() => null);
    if (!response) return;

    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(data?.error ?? "Could not read this game.");
      setLoading(false);
      return;
    }

    const data = (await response.json()) as { room: Room };
    setRoom(data.room);
    setError("");
    setLoading(false);
  }, [code]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    const end = chatEnd.current;
    if (end) end.scrollTop = end.scrollHeight;
  }, [room?.chat.length]);

  /* A win pops the panel once, when the game ends in front of the player. */
  useEffect(() => {
    if (!room) return;
    const finished = room.status === "finished";
    const before = wasFinished.current;
    wasFinished.current = finished;
    if (before !== false || !finished) return;
    if (!room.you || room.winnerColour !== room.you) return;
    if (/\bdraw\b/i.test(room.result ?? "")) return;
    setCelebrate(true);
  }, [room]);

  async function move(next: { from: number; to: number; promotion?: string }) {
    if (busy) return;
    setBusy(true);
    setNote("");

    try {
      const response = await fetch(`/api/play/${code}/move`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      const data = (await response.json().catch(() => null)) as
        | { room?: Room; error?: string }
        | null;

      if (!response.ok || !data?.room) {
        setNote(data?.error ?? "That move did not go through.");
        return;
      }
      setRoom(data.room);
    } finally {
      setBusy(false);
    }
  }

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = text.trim();
    if (!clean || sending) return;

    setSending(true);
    setNote("");
    try {
      const response = await fetch(`/api/play/${code}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: clean }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setNote(data?.error ?? "The message did not send.");
        return;
      }
      setText("");
      await load();
    } finally {
      setSending(false);
    }
  }

  async function resign() {
    if (busy) return;
    setBusy(true);
    setNote("");
    try {
      const response = await fetch(`/api/play/${code}/resign`, { method: "POST" });
      const data = (await response.json().catch(() => null)) as
        | { room?: Room; error?: string }
        | null;
      if (!response.ok || !data?.room) {
        setNote(data?.error ?? "Could not end the game.");
        return;
      }
      setRoom(data.room);
      setAskResign(false);
    } finally {
      setBusy(false);
    }
  }

  async function post(path: "draw" | "rematch" | "action", body?: object) {
    if (busy) return;
    setBusy(true);
    setNote("");
    try {
      const response = await fetch(`/api/play/${code}/${path}`, {
        method: "POST",
        ...(body
          ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
          : {}),
      });
      const data = (await response.json().catch(() => null)) as
        | { room?: Room; error?: string }
        | null;

      if (!response.ok || !data?.room) {
        setNote(data?.error ?? "That did not go through.");
        return;
      }
      setRoom(data.room);
    } finally {
      setBusy(false);
    }
  }

  async function copy(what: "link" | "code") {
    const value = what === "link" ? window.location.href : code;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(what);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      setNote("Copy failed. Select the text and copy it by hand.");
    }
  }

  if (loading && !room) {
    return (
      <div className="card p-10 text-center">
        <p className="text-sm text-slate-500">Opening the room…</p>
      </div>
    );
  }

  if (error && !room) {
    return (
      <div className="card p-8 text-center">
        <p className="text-sm font-medium text-slate-700">{error}</p>
        <Link href="/play" className="btn-secondary mt-4">
          Back to the lobby
        </Link>
      </div>
    );
  }

  if (!room) return null;

  const lastMove = room.moves.length
    ? { from: room.moves[room.moves.length - 1].from, to: room.moves[room.moves.length - 1].to }
    : null;
  const checkers = room.game === "checkers" ? (room.state as CheckersState | null) : null;
  const battle = room.game === "battleship" ? (room.state as BattleView | null) : null;
  const connect = room.game === "connect4" ? (room.state as ConnectState | null) : null;
  const hustle = room.game === "hustle" ? (room.state as HustleState | null) : null;
  const yourTurn =
    room.game === "battleship" ? Boolean(battle?.yourTurn) : Boolean(room.you && room.turn === room.you);
  const outcome: "win" | "loss" | "draw" | "over" =
    room.status !== "finished"
      ? "over"
      : /\bdraw\b/i.test(room.result ?? "")
        ? "draw"
        : room.you && room.winnerColour
          ? room.winnerColour === room.you
            ? "win"
            : "loss"
          : "over";
  const line =
    room.game === "battleship"
      ? room.status === "finished"
        ? room.result || battle?.line || "The game has ended."
        : (battle?.line ?? "Only the two players can see the fleets.")
      : statusLine({
          status: room.status,
          result: room.result,
          winnerColour: room.winnerColour,
          yourColour: room.you,
          turn: room.turn,
        });

  const opponents = [
    { name: room.host.name, colour: room.host.colour },
    {
      name: room.guest?.name ?? "Waiting for a player…",
      colour: room.guest?.colour ?? null,
    },
  ];
  const players = room.you
    ? [
        { name: "You", colour: room.you, tag: "you" },
        ...opponents
          .filter((player) => player.colour !== room.you)
          .map((player) => ({ ...player, tag: "other" })),
      ]
    : opponents.map((player) => ({ ...player, tag: "other" }));
  const opponentName =
    opponents.find((player) => player.colour && player.colour !== room.you)?.name ??
    "The other player";
  /* The computer plays as a character, so chat and labels use that name. */
  const botPerson = room.bot
    ? characterById(room.characters?.[room.you === "w" ? "b" : "w"])
    : null;

  return (
    <div className={`grid gap-4 ${room.you && !room.bot ? "lg:grid-cols-[minmax(0,1fr)_340px]" : ""}`}>
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3">
          {room.bot ? (
            <span className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600">
              Computer game
              {room.level ? ` \u00b7 ${levelName(room.level)}` : ""}
            </span>
          ) : (
            <>
              <span className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-[12px] tracking-wider text-slate-600 uppercase">
                {room.code}
              </span>
              <button type="button" onClick={() => void copy("code")} className="btn-secondary h-9 px-2.5 text-xs">
                {copied === "code" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied === "code" ? "Copied" : "Code"}
              </button>
              <button
                type="button"
                onClick={() => void copy("link")}
                className="btn-secondary h-9 px-2.5 text-xs"
              >
                {copied === "link" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied === "link" ? "Copied" : "Copy link"}
              </button>
            </>
          )}
          <span className="text-[11px] font-medium text-slate-500">
            {gameName(room.game)}
            {battle ? ` · ${battle.variant.name}` : ""}
          </span>
          <Link href="/play" className="ml-auto text-xs font-medium text-slate-500 hover:text-slate-800">
            Leave
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-3 text-[12px]">
          {players.map((player) => {
            const person = player.colour ? characterById(room.characters?.[player.colour]) : null;
            return (
            <span key={player.tag} className="inline-flex items-center gap-1.5 text-slate-600">
              {person ? (
                <img
                  src={person.image}
                  alt=""
                  width={512}
                  height={512}
                  title={`${person.name}, ${person.role}`}
                  className="h-6 w-6 rounded-full object-cover ring-1 ring-slate-300"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 rounded-full border border-slate-400"
                  style={{ backgroundColor: player.colour === "w" ? "#fffdf7" : "#17202b" }}
                />
              )}
              <span className={player.tag === "you" ? "font-semibold text-slate-900" : ""}>
                {room.bot && player.tag !== "you" && person ? person.name : player.name}
              </span>
              {player.colour && (
                <span className="text-[10px] text-slate-400 uppercase">
                  {player.colour === "w" ? "white" : "black"}
                </span>
              )}
              {room.status === "playing" &&
                player.colour === room.turn &&
                (room.game !== "battleship" || battle?.phase === "battle") && (
                <span className="rounded-full bg-brand-50 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-brand-700 uppercase">
                  to move
                </span>
              )}
            </span>
            );
          })}
        </div>

        {!room.you && (
          <p className="px-3 pt-2 text-[11px] text-slate-500">
            You are watching this game. The chat is private to the two players.
          </p>
        )}

        <div className="p-3">
          {room.game === "chess" && (
            <PlayBoard
              fen={room.fen}
              turn={room.turn}
              yourColour={room.you}
              lastMove={lastMove}
              canMove={room.status === "playing" && !busy}
              onMove={(next) => void move(next)}
            />
          )}

          {room.game === "checkers" && checkers && (
            <CheckersBoard
              state={checkers}
              yourColour={room.you}
              canMove={room.status === "playing" && !busy}
              lastMove={lastMove}
              onMove={(next) => void move(next)}
            />
          )}

          {room.game === "connect4" && connect && (
            <ConnectBoard
              state={connect}
              yourColour={room.you}
              canMove={room.status === "playing" && !busy}
              lastMove={lastMove}
              onMove={(next) => void move(next)}
            />
          )}

          {room.game === "hustle" && hustle && (
            <HustleBoard
              state={hustle}
              roomCode={room.code}
              exclude={[room.characters?.w ?? "", room.characters?.b ?? ""]}
              cast={room.cast ?? []}
              yourColour={room.you}
              turn={room.turn}
              canMove={room.status === "playing" && !busy}
              finished={room.status === "finished"}
              busy={busy}
              onPick={(square) => void move({ from: square, to: 0 })}
              onAnswer={(option) => void move({ from: 0, to: option })}
            />
          )}

          {room.game === "battleship" &&
            (battle ? (
              <BattleshipBoard
                view={battle}
                busy={busy}
                yourColour={room.you}
                onAction={(action: BattleAction) => void post("action", action)}
              />
            ) : (
              <p className="py-10 text-center text-[12px] text-slate-500">
                Only the two players can see the fleets.
              </p>
            ))}

          <div
            className={`mx-auto mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] ${
              room.game === "hustle" ? "max-w-[860px]" : "max-w-[460px]"
            }`}
          >
            <p className="font-medium text-slate-700" aria-live="polite">
              {line}
            </p>
            <p className="text-slate-400">
              {room.moves.length}{" "}
              {room.game === "battleship"
                ? room.moves.length === 1
                  ? "action"
                  : "actions"
                : room.moves.length === 1
                  ? "move"
                  : "moves"}
              {room.you && room.status === "playing" && !yourTurn && " · waiting"}
            </p>
          </div>

          {room.status === "waiting" && !room.bot && (
            <div className="mx-auto mt-3 max-w-[460px] rounded-xl bg-brand-50/70 p-3 text-[12px] text-brand-800">
              <p className="font-semibold">This seat is open.</p>
              <p className="mt-1">
                Send the link or the code to a friend. The game starts when they join.
              </p>
            </div>
          )}

          {!room.bot && room.game !== "battleship" && room.game !== "hustle" && room.status === "playing" && room.drawOffer === "them" && (
            <div className="mx-auto mt-3 max-w-[460px] rounded-xl bg-amber-50 p-3">
              <p className="text-[12px] font-medium text-amber-900">
                {opponentName} offers a draw.
              </p>
              <p className="mt-0.5 text-[11px] text-amber-800">
                A draw counts for both records as a draw.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void post("draw", { action: "accept" })}
                  disabled={busy}
                  className="btn-primary h-9 px-3 text-xs"
                >
                  Accept draw
                </button>
                <button
                  type="button"
                  onClick={() => void post("draw", { action: "decline" })}
                  disabled={busy}
                  className="btn-secondary h-9 px-3 text-xs"
                >
                  Decline
                </button>
              </div>
            </div>
          )}

          {!room.bot && room.game !== "battleship" && room.game !== "hustle" && room.status === "playing" && room.drawOffer === "you" && (
            <div className="mx-auto mt-3 flex max-w-[460px] flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3">
              <p className="mr-auto text-[11px] text-slate-600">
                Draw offered. Waiting for the other player.
              </p>
              <button
                type="button"
                onClick={() => void post("draw", { action: "decline" })}
                disabled={busy}
                className="btn-secondary h-9 px-3 text-xs"
              >
                Take it back
              </button>
            </div>
          )}

          {room.status === "playing" && room.you && (
            <div className="mx-auto mt-3 flex max-w-[460px] flex-wrap items-center gap-2">
              {askResign ? (
                <>
                  <p className="mr-auto text-[12px] text-slate-600">Give up this game?</p>
                  <button type="button" onClick={() => void resign()} disabled={busy} className="btn-secondary h-9 px-3 text-xs">
                    Yes, resign
                  </button>
                  <button type="button" onClick={() => setAskResign(false)} className="btn-secondary h-9 px-3 text-xs">
                    Keep playing
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setAskResign(true)} className="btn-secondary h-9 px-3 text-xs">
                  Resign
                </button>
              )}
              {!room.bot &&
                !room.drawOffer &&
                room.you &&
                room.game !== "battleship" &&
                room.game !== "hustle" && (
                <button
                  type="button"
                  onClick={() => void post("draw", { action: "offer" })}
                  disabled={busy}
                  className="btn-secondary h-9 px-3 text-xs"
                >
                  Offer draw
                </button>
              )}
              {busy && <Loader2 className="h-4 w-4 animate-spin text-slate-400" aria-hidden="true" />}
            </div>
          )}

          {room.status === "finished" && (
            <div
              className={`mx-auto mt-3 rounded-xl border p-3 ${
                room.game === "hustle" ? "max-w-[860px]" : "max-w-[460px]"
              } ${
                outcome === "win"
                  ? "border-emerald-300 bg-emerald-50 dark:border-emerald-700 dark:bg-[#06291f]"
                  : outcome === "loss"
                    ? "border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-[#2b0e13]"
                    : "border-slate-200 bg-slate-50 dark:border-[#2b3a52] dark:bg-[#0f172a]"
              }`}
            >
              <p
                className={`text-[15px] font-semibold ${
                  outcome === "win"
                    ? "text-emerald-900 dark:text-emerald-200"
                    : outcome === "loss"
                      ? "text-rose-900 dark:text-rose-200"
                      : "text-slate-800"
                }`}
              >
                {outcome === "win"
                  ? "You win"
                  : outcome === "loss"
                    ? "You lost"
                    : outcome === "draw"
                      ? "A draw"
                      : "Game over"}
              </p>
              <p className="mt-0.5 text-[12px] leading-5 text-slate-700">
                {room.result || "The game has ended."}
              </p>
              <p className="mt-1 text-[11px] leading-4 text-slate-600">
                {room.bot
                  ? "This game is on your record."
                  : room.you
                    ? "This game is on both records, with the win, loss or draw."
                    : "This game is on both players' records."}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {room.you && room.rematch !== "you" && (
                  <button
                    type="button"
                    onClick={() => void post("rematch")}
                    disabled={busy}
                    className="btn-primary h-9 px-3 text-xs"
                  >
                    {room.rematch === "them" ? "Accept rematch" : "Rematch"}
                  </button>
                )}
                {room.rematch === "you" && (
                  <p className="text-[11px] text-slate-600">
                    Rematch offered. Waiting for the other player.
                  </p>
                )}
                <Link href="/play" className="btn-secondary h-9 px-3 text-xs">
                  New game
                </Link>
              </div>
            </div>
          )}

          {room.notice && (
            <p className="mx-auto mt-2 max-w-[460px] text-[11px] text-slate-500">{room.notice}</p>
          )}

          {note && <p className="mx-auto mt-2 max-w-[460px] text-[11px] text-rose-600">{note}</p>}
        </div>
      </div>

      {room.you && !room.bot && (
      <div className="card flex min-h-[420px] flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-800">Chat</h2>
          <span className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
            {room.chat.length} {room.chat.length === 1 ? "line" : "lines"}
          </span>
        </div>

        <div ref={chatEnd} className="flex-1 space-y-2 overflow-y-auto px-4 py-3">
          {room.chat.length === 0 ? (
            <p className="text-[12px] leading-5 text-slate-400">
              No messages yet. Say hello or wish your opponent a good game.
            </p>
          ) : (
            room.chat.map((message) => (
              <div key={message.id} className="text-[12.5px] leading-5">
                <p className="text-[10px] text-slate-400">
                  <span className="font-semibold text-slate-600">
                    {room.bot && message.name === "Computer" && botPerson
                      ? botPerson.name
                      : message.name}
                  </span>{" "}
                  {new Date(message.at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
                <p className="break-words whitespace-pre-line text-slate-700">{message.text}</p>
              </div>
            ))
          )}
        </div>

        <form onSubmit={(event) => void send(event)} className="border-t border-slate-200 p-3">
          <label className="sr-only" htmlFor="play-chat">
            Your message
          </label>
          <div className="flex items-end gap-2">
            <textarea
              id="play-chat"
              value={text}
              onChange={(event) => setText(event.target.value.slice(0, 300))}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              rows={2}
              maxLength={300}
              placeholder={room.you ? "Write to your opponent…" : "You are watching this game."}
              disabled={!room.you}
              className="min-h-[42px] w-full resize-none rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[12.5px] text-slate-800 outline-none focus:border-brand-400"
            />
            <button
              type="submit"
              disabled={!room.you || sending || !text.trim()}
              className="btn-primary h-10 px-3"
              aria-label="Send message"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </div>
          <p className="mt-1 text-right text-[10px] text-slate-400">{text.length}/300</p>
        </form>
      </div>
      )}

      <WinCelebration
        open={celebrate}
        title="You win!"
        detail={room.result || "The game is yours."}
        streak={0}
        playAgainLabel={room.bot ? "Play again" : "Rematch"}
        onPlayAgain={() => {
          setCelebrate(false);
          void post("rematch");
        }}
        onClose={() => setCelebrate(false)}
      />
    </div>
  );
}
