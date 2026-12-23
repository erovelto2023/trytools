"use client";

import { useEffect, useRef, useState } from "react";
import { Shuffle, Sparkles, Timer, Trophy, Undo2 } from "lucide-react";
import {
  SUITS,
  SUIT_NAME,
  SUIT_SYMBOL,
  cardLabel,
  isRun,
  newSeed,
  type Suit,
} from "@/lib/solitaire/engine";
import { formatTime } from "@/lib/solitaire/format";
import {
  FREE_CELLS,
  autoFinish,
  canAutoFinish,
  freeCellsLeft,
  moveFreeCellToFoundation,
  moveFreeCellToTableau,
  moveTableauToFoundation,
  moveTableauToFreeCell,
  moveTableauToTableau,
  newFreeCellGame,
  parseFreeCellGame,
  type FreeCellState,
} from "@/lib/solitaire/freecell";
import { CardBack, CardFace } from "./PlayingCard";
import CardTableSettings from "./CardTableSettings";
import WinCelebration from "./WinCelebration";
import { useCardGame } from "@/lib/solitaire/useCardGame";
import { isDailyDeal } from "@/lib/daily";
import { markDailyResult } from "@/lib/daily-status";
import ResetCountdown from "@/components/daily/ResetCountdown";

const GAME_KEY = "tt-freecell-v1";

type Selection =
  | { pile: "free"; cell: number }
  | { pile: "tableau"; column: number; index: number };

function cardAt(state: FreeCellState, source: Selection | null) {
  if (!source) return null;
  if (source.pile === "free") return state.freeCells[source.cell] ?? null;
  return state.tableau[source.column]?.[source.index] ?? null;
}

export function FreeCell() {
  const [selection, setSelection] = useState<Selection | null>(null);
  const {
    game,
    history,
    message,
    setMessage,
    now,
    stats,
    celebrate,
    dismissCelebration,
    commit,
    startNew: startDeal,
    undo,
  } = useCardGame<FreeCellState>({
    storageKey: GAME_KEY,
    statsKey: "freecell",
    parse: parseFreeCellGame,
    create: () => newFreeCellGame(newSeed()),
    onReset: () => setSelection(null),
  });

  /* A link from the daily page deals that exact deal once. */
  const dealApplied = useRef(false);
  useEffect(() => {
    if (dealApplied.current || !game) return;
    dealApplied.current = true;

    const raw = new URLSearchParams(window.location.search).get("deal");
    if (raw === null) return;
    const value = Number(raw);
    if (!Number.isInteger(value) || value < 0 || value > 999_999) return;
    if (Math.abs(game.seed) % 1_000_000 === value) return;

    startDeal(newFreeCellGame(value), "Daily deal. Good luck.");
    // The deal is read once, when the saved game arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game]);

  /* Today's daily deal counts as done when it is won. */
  const dailyWonRef = useRef("");
  useEffect(() => {
    if (!game || game.wonAt === null || !isDailyDeal(game.seed)) return;
    const key = `${game.seed}:${game.wonAt}`;
    if (dailyWonRef.current === key) return;
    dailyWonRef.current = key;
    markDailyResult("freecell", { won: true });
  }, [game]);

  if (!game) {
    return (
      <div className="card p-10 text-center">
        <p className="text-sm text-slate-500">Shuffling the deck…</p>
      </div>
    );
  }

  const elapsed = Math.max(0, (game.wonAt ?? now) - game.startedAt);
  const readyToFinish = canAutoFinish(game);

  function startNew() {
    startDeal(newFreeCellGame(newSeed()));
  }

  function dealSeed(seed: number) {
    startDeal(newFreeCellGame(Math.max(0, Math.floor(seed))));
  }

  function restartDeal() {
    startDeal(newFreeCellGame(game!.seed), "Deal restarted.");
  }

  function finish() {
    if (!game) return;
    const next = autoFinish(game);
    commit(
      next,
      next.wonAt !== null ? "Every card is home. You won!" : "No more cards can go home."
    );
  }

  function handleTableau(column: number, index: number) {
    if (!game) return;
    const stack = game.tableau[column];
    const card = stack[index];
    if (!card) return;

    const sameColumn = selection?.pile === "tableau" && selection.column === column;

    if (selection && !sameColumn) {
      const moving = cardAt(game, selection);
      if (!moving) return;
      const next =
        selection.pile === "tableau"
          ? moveTableauToTableau(game, selection.column, selection.index, column)
          : moveFreeCellToTableau(game, selection.cell, column);
      commit(next, `${cardLabel(moving)} moved to column ${column + 1}.`);
      return;
    }

    if (sameColumn && index >= selection.index) {
      setSelection(null);
      setMessage("Card released.");
      return;
    }

    if (!isRun(stack.slice(index))) {
      setMessage("That group must be in order with alternating colours. Pick its first card.");
      return;
    }
    setSelection({ pile: "tableau", column, index });
    setMessage(`Selected ${cardLabel(card)}. Choose where it goes.`);
  }

  function handleEmptyColumn(column: number) {
    if (!game) return;
    if (!selection) {
      setMessage("Choose a card or a run first.");
      return;
    }
    const moving = cardAt(game, selection);
    if (!moving) return;
    const next =
      selection.pile === "tableau"
        ? moveTableauToTableau(game, selection.column, selection.index, column)
        : moveFreeCellToTableau(game, selection.cell, column);
    commit(next, `${cardLabel(moving)} moved to the empty column ${column + 1}.`);
  }

  function handleFreeCell(cell: number) {
    if (!game) return;
    const card = game.freeCells[cell];

    if (selection) {
      if (selection.pile === "free" && selection.cell === cell) {
        setSelection(null);
        setMessage("Card released.");
        return;
      }
      if (selection.pile === "tableau") {
        const moving = cardAt(game, selection);
        if (!moving) return;
        commit(
          moveTableauToFreeCell(game, selection.column, cell),
          `${cardLabel(moving)} moved to free cell ${cell + 1}.`
        );
        return;
      }
    }

    if (!card) {
      setMessage("That free cell is empty. Pick a card to put in it.");
      return;
    }
    setSelection({ pile: "free", cell });
    setMessage(`Selected ${cardLabel(card)}. Choose where it goes.`);
  }

  function handleFoundation(suit: Suit) {
    if (!game) return;
    if (!selection) {
      setMessage("Move an ace to its foundation first.");
      return;
    }
    const moving = cardAt(game, selection);
    if (!moving) return;
    const next =
      selection.pile === "tableau"
        ? moveTableauToFoundation(game, selection.column, suit)
        : moveFreeCellToFoundation(game, selection.cell, suit);
    commit(next, `${cardLabel(moving)} moved to the ${SUIT_NAME[suit]} foundation.`);
  }

  function sendHome(source: Selection) {
    if (!game) return;
    const card = cardAt(game, source);
    if (!card) return;
    const next =
      source.pile === "tableau"
        ? moveTableauToFoundation(game, source.column, card.suit)
        : moveFreeCellToFoundation(game, source.cell, card.suit);
    if (!commit(next, `${cardLabel(card)} moved to its foundation.`)) {
      setMessage(`${cardLabel(card)} cannot go to its foundation yet.`);
      setSelection(null);
    }
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
        <button type="button" onClick={startNew} className="btn-primary">
          <Shuffle className="h-4 w-4" aria-hidden="true" /> New game
        </button>
        <button
          type="button"
          onClick={undo}
          className="btn-secondary"
          disabled={history.length === 0}
        >
          <Undo2 className="h-4 w-4" aria-hidden="true" /> Undo
        </button>
        {readyToFinish && (
          <button type="button" onClick={finish} className="btn-secondary">
            <Sparkles className="h-4 w-4" aria-hidden="true" /> Send all home
          </button>
        )}
        <CardTableSettings
          gameName="FreeCell"
          seed={game.seed}
          stats={stats}
          onDeal={dealSeed}
          onRestart={restartDeal}
        />

        <div className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-slate-500">
          <span>
            Won <strong className="font-semibold text-slate-800">{stats.wins}</strong>
          </span>
          {stats.streak > 1 && (
            <span>
              Streak <strong className="font-semibold text-slate-800">{stats.streak}</strong>
            </span>
          )}
          <span>
            Moves <strong className="font-semibold text-slate-800">{game.moves}</strong>
          </span>
          <span className="inline-flex items-center gap-1">
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            <span aria-label={`Time ${formatTime(elapsed)}`}>{formatTime(elapsed)}</span>
          </span>
          <span>
            Free cells{" "}
            <strong className="font-semibold text-slate-800">
              {freeCellsLeft(game)}/{FREE_CELLS}
            </strong>
          </span>
          <span className="hidden sm:inline">Deal {game.seed % 1000000}</span>
          {isDailyDeal(game.seed) && (
            <span>
              Daily deal · <ResetCountdown label="Next in" />
            </span>
          )}
        </div>
      </div>

      {game.wonAt !== null && (
        <div className="flex flex-wrap items-center gap-3 border-b border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800">
          <Trophy className="h-4 w-4" aria-hidden="true" />
          <p>
            You won this deal in {game.moves} moves and {formatTime(elapsed)}.
          </p>
          <button type="button" onClick={startNew} className="btn-primary ml-auto">
            Play again
          </button>
        </div>
      )}

      <div className="p-3 sm:p-5">
        <div
          role="group"
          aria-label="FreeCell board"
          className="select-none rounded-2xl bg-[#0f5132] p-2 shadow-inner sm:p-4"
        >
          <div className="grid grid-cols-8 gap-1 sm:gap-2.5">
            {game.freeCells.map((card, cell) => {
              const selected = selection?.pile === "free" && selection.cell === cell;
              return (
                <div key={`cell-${cell}`} className="relative aspect-[5/7] w-full">
                  <button
                    type="button"
                    onClick={() => handleFreeCell(cell)}
                    onDoubleClick={
                      card ? () => sendHome({ pile: "free", cell }) : undefined
                    }
                    aria-pressed={selected}
                    aria-label={
                      card
                        ? `Free cell ${cell + 1}. ${cardLabel(card)}.`
                        : `Free cell ${cell + 1}, empty.`
                    }
                    className={`absolute inset-0 rounded-[5px] outline-none transition focus-visible:ring-2 focus-visible:ring-white ${
                      selected ? "ring-2 ring-[#f5c542]" : ""
                    } ${
                      card
                        ? ""
                        : "grid place-items-center border-2 border-dashed border-white/35 text-[10px] text-white/50 hover:border-white/60 sm:text-[11px]"
                    }`}
                  >
                    {card ? (
                      <CardFace card={card} />
                    ) : (
                      <>
                        {/* Every card is face up here, so an empty cell shows the back faintly. */}
                        <span aria-hidden="true" className="absolute inset-0 opacity-35">
                          <CardBack />
                        </span>
                        <span aria-hidden="true" className="relative">
                          Free
                        </span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}

            {SUITS.map((suit) => {
              const pile = game.foundations[suit];
              const top = pile.at(-1);
              return (
                <div key={suit} className="relative aspect-[5/7] w-full">
                  <button
                    type="button"
                    onClick={() => handleFoundation(suit)}
                    aria-label={`${SUIT_NAME[suit]} foundation. ${
                      top ? `${pile.length} cards. Top card is ${cardLabel(top)}.` : "Empty."
                    }`}
                    className={`absolute inset-0 rounded-[5px] outline-none transition focus-visible:ring-2 focus-visible:ring-white ${
                      top
                        ? ""
                        : "grid place-items-center border-2 border-dashed border-white/35 text-white/40 hover:border-white/60"
                    }`}
                  >
                    {top ? (
                      <CardFace card={top} />
                    ) : (
                      <span aria-hidden="true" className="text-[16px] sm:text-[22px]">
                        {SUIT_SYMBOL[suit]}
                      </span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-2 grid grid-cols-8 items-start gap-1 sm:mt-4 sm:gap-2.5">
            {game.tableau.map((stack, column) => (
              <div
                key={column}
                role="group"
                aria-label={`Column ${column + 1}, ${stack.length} cards`}
                className="flex flex-col"
              >
                {stack.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => handleEmptyColumn(column)}
                    aria-label={`Column ${column + 1} is empty. Any card can start it.`}
                    className={`aspect-[5/7] w-full rounded-[5px] border-2 border-dashed border-white/35 transition hover:border-white/60 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none ${
                      selection ? "bg-white/10" : ""
                    }`}
                  />
                ) : (
                  stack.map((card, index) => {
                    const offset = index === 0 ? 0 : "-96%";
                    const selected =
                      selection?.pile === "tableau" &&
                      selection.column === column &&
                      index >= selection.index;

                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => handleTableau(column, index)}
                        onDoubleClick={
                          index === stack.length - 1
                            ? () => sendHome({ pile: "tableau", column, index })
                            : undefined
                        }
                        aria-pressed={selected}
                        aria-label={`${cardLabel(card)}, column ${column + 1}${
                          index === stack.length - 1 ? ", top card" : ""
                        }`}
                        className={`relative block aspect-[5/7] w-full rounded-[5px] outline-none transition focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f5132] ${
                          selected ? "ring-2 ring-[#f5c542]" : ""
                        }`}
                        style={{ marginTop: offset }}
                      >
                        <CardFace card={card} />
                      </button>
                    );
                  })
                )}
              </div>
            ))}
          </div>
        </div>

        <p role="status" aria-live="polite" className="mt-3 min-h-[1.25rem] text-[12px] text-slate-500">
          {message}
        </p>
        <p className="mt-1 text-[11px] leading-5 text-slate-400">
          Tap a card, then tap where it goes. Put one card in each free cell to make space, and
          double-tap a top card to send it to its foundation. The game saves in this browser.
        </p>
      </div>

      <WinCelebration
        open={celebrate}
        title="You won!"
        detail={`All 52 cards are home in ${game.moves} moves and ${formatTime(elapsed)}.`}
        streak={stats.streak}
        onPlayAgain={startNew}
        onClose={dismissCelebration}
      />
    </div>
  );
}

export default FreeCell;
