"use client";

/**
 * The shell every card game shares: the current game, the undo history, the
 * clock, the versioned save, the message line and the player's record. A game
 * component only adds its own rules and its own board.
 */

import { useEffect, useRef, useState } from "react";
import { loadGame, storeGame } from "./save";
import { breakStreak, readStats, recordWin, type GameStats } from "./stats";
import { useAccountCardBack } from "./prefs";
import { announceBadges } from "@/lib/badges-client";

export type TimedGame = {
  seed: number;
  moves: number;
  startedAt: number;
  wonAt: number | null;
};

export function useCardGame<T extends TimedGame>({
  storageKey,
  statsKey,
  parse,
  create,
  onReset,
  failure = "That move is not allowed. Choose another place.",
}: {
  storageKey: string;
  /** Short name for the record, such as "solitaire". */
  statsKey: string;
  parse: (raw: string | null) => T | null;
  /** A fresh deal, used when no save is found. */
  create: () => T;
  /** Clears the game's own selection when the board changes. */
  onReset?: () => void;
  /** The line shown when a move is refused. */
  failure?: string;
}) {
  const [game, setGame] = useState<T | null>(null);
  const [history, setHistory] = useState<T[]>([]);
  const [message, setMessage] = useState("");
  /** True for the win that just happened, so a saved won deal stays quiet. */
  const [celebrate, setCelebrate] = useState(false);
  const [now, setNow] = useState(0);
  const [stats, setStats] = useState<GameStats>(() => readStats(statsKey));
  const previous = useRef<T | null>(null);
  /** The wonAt of the last win sent to the account, so it is sent once. */
  const submitted = useRef<number | null>(null);

  useAccountCardBack();

  useEffect(() => {
    const saved = loadGame(storageKey, parse);
    /* The clock measures this sitting, so a deal saved yesterday does not
       open with a day on the timer. The move count still carries over. */
    const first =
      saved && saved.wonAt === null ? { ...saved, startedAt: Date.now() } : (saved ?? create());

    previous.current = first;
    setGame(first);
    setNow(Date.now());
    setStats(readStats(statsKey));
    // The game and its settings do not change while the page is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (game) storeGame(storageKey, game);
  }, [game, storageKey]);

  useEffect(() => {
    if (!game || game.wonAt !== null) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [game]);

  /* A win is recorded when a deal turns from open to won, never on load. */
  useEffect(() => {
    if (!game) return;
    const before = previous.current;
    if (game.wonAt !== null && before && before.wonAt === null) {
      setCelebrate(true);
      setStats(recordWin(statsKey, game.moves, game.wonAt - game.startedAt));

      /* The account keeps a copy of the win. A guest gets 401 and loses nothing. */
      if (submitted.current !== game.wonAt) {
        submitted.current = game.wonAt;
        void fetch("/api/games/result", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            game: statsKey,
            won: true,
            moves: game.moves,
            timeMs: game.wonAt - game.startedAt,
            seed: game.seed,
          }),
        })
          .then((response) => (response.ok ? response.json() : null))
          .then((data: { newBadges?: unknown } | null) => {
            if (data) announceBadges(data.newBadges);
          })
          .catch(() => {
            /* The browser record still holds this win. */
          });
      }
    }
    previous.current = game;
  }, [game, statsKey]);

  function commit(next: T | null, success?: string): boolean {
    if (!game) return false;
    if (!next) {
      setMessage(failure);
      return false;
    }

    setHistory([...history.slice(-59), game]);
    setGame(next);
    if (next.wonAt === null) setCelebrate(false);
    if (success) setMessage(success);
    onReset?.();
    return true;
  }

  function startNew(next: T, note = "New deal. Good luck."): void {
    if (game && game.wonAt === null && game.moves > 0) setStats(breakStreak(statsKey));
    setCelebrate(false);
    setGame(next);
    setHistory([]);
    setNow(Date.now());
    setMessage(note);
    onReset?.();
  }

  function undo(): void {
    const back = history.at(-1);
    if (!back) return;
    setHistory(history.slice(0, -1));
    setCelebrate(false);
    setGame(back);
    setMessage("Move undone.");
    onReset?.();
  }

  return {
    game,
    history,
    message,
    setMessage,
    now,
    stats,
    celebrate,
    dismissCelebration: () => setCelebrate(false),
    commit,
    startNew,
    undo,
  };
}
