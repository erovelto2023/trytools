"use client";

import { useState } from "react";
import { Layers, Shuffle, Timer, Trophy, Undo2 } from "lucide-react";
import { cardLabel, newSeed } from "@/lib/solitaire/engine";
import { formatTime } from "@/lib/solitaire/format";
import {
  SETS_TO_WIN,
  canDealSpiderRow,
  dealSpiderRow,
  hasSpiderMove,
  isSpiderRun,
  moveSpiderCards,
  newSpiderGame,
  parseSpiderGame,
  type SpiderState,
  type SpiderSuits,
} from "@/lib/solitaire/spider";
import { CardBack, CardFace } from "./PlayingCard";
import CardTableSettings from "./CardTableSettings";
import WinCelebration from "./WinCelebration";
import { useCardGame } from "@/lib/solitaire/useCardGame";

const GAME_KEY = "tt-spider-v1";
const SUITS_KEY = "tt-spider-suits-v1";

type Selection = { column: number; index: number };

function savedSuits(): SpiderSuits {
  try {
    const stored = Number(localStorage.getItem(SUITS_KEY));
    if (stored === 1 || stored === 2 || stored === 4) return stored;
  } catch {
    /* One suit is the default. */
  }
  return 1;
}

export function SpiderSolitaire() {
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
  } = useCardGame<SpiderState>({
    storageKey: GAME_KEY,
    statsKey: "spider",
    parse: parseSpiderGame,
    create: () => newSpiderGame(newSeed(), savedSuits()),
    onReset: () => setSelection(null),
  });

  if (!game) {
    return (
      <div className="card p-10 text-center">
        <p className="text-sm text-slate-500">Shuffling the deck…</p>
      </div>
    );
  }

  const elapsed = Math.max(0, (game.wonAt ?? now) - game.startedAt);
  const dealsLeft = Math.floor(game.stock.length / 10);
  const canDeal = canDealSpiderRow(game);
  const stuck = game.wonAt === null && game.stock.length === 0 && !hasSpiderMove(game);

  function startNew(suits?: SpiderSuits) {
    startDeal(newSpiderGame(newSeed(), suits ?? game?.suits ?? 1));
  }

  function dealSeed(seed: number) {
    startDeal(newSpiderGame(Math.max(0, Math.floor(seed)), game?.suits ?? 1));
  }

  function restartDeal() {
    startDeal(newSpiderGame(game!.seed, game!.suits), "Deal restarted.");
  }

  function handleSuits(value: string) {
    const suits: SpiderSuits = value === "4" ? 4 : value === "2" ? 2 : 1;
    try {
      localStorage.setItem(SUITS_KEY, String(suits));
    } catch {
      /* The setting is a convenience only. */
    }
    if (game?.suits === suits) return;
    startNew(suits);
  }

  function handleDeal() {
    if (!game) return;
    if (game.stock.length < 10) {
      setMessage("The deck is empty. No more rows to deal.");
      return;
    }
    if (!canDeal) {
      setMessage("Fill every empty column before you deal a new row.");
      return;
    }
    const next = dealSpiderRow(game);
    if (!next) return;
    const madeSet = next.sets > game.sets;
    commit(next);
    setMessage(madeSet ? "A full set is home." : "Dealt a new row of ten cards.");
  }

  function handleEmptyColumn(column: number) {
    if (!game) return;
    if (!selection) {
      setMessage("Choose a card or a run first. Any card can start an empty column.");
      return;
    }
    const moving = game.tableau[selection.column][selection.index];
    if (commit(moveSpiderCards(game, selection.column, selection.index, column)) && moving) {
      setMessage(`${cardLabel(moving)} moved to the empty column ${column + 1}.`);
    }
  }

  function handleColumn(column: number, index: number) {
    if (!game) return;
    const stack = game.tableau[column];
    const card = stack[index];
    if (!card) return;

    const sameColumn = selection?.column === column;

    if (selection && !sameColumn) {
      const moving = game.tableau[selection.column][selection.index];
      if (commit(moveSpiderCards(game, selection.column, selection.index, column)) && moving) {
        setMessage(`${cardLabel(moving)} moved to column ${column + 1}.`);
      }
      return;
    }

    if (sameColumn && selection.index === index) {
      setSelection(null);
      setMessage("Card released.");
      return;
    }

    if (!card.faceUp) return;
    if (!isSpiderRun(stack.slice(index))) {
      setMessage("That group is not one suit in order. Pick the first card of the run.");
      return;
    }
    setSelection({ column, index });
    setMessage(`Selected ${cardLabel(card)}. Choose where it goes.`);
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
        <button type="button" onClick={() => startNew()} className="btn-primary">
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
        <button
          type="button"
          onClick={handleDeal}
          className="btn-secondary"
          disabled={game.stock.length === 0}
          aria-label={`Deal a row of ten cards. ${dealsLeft} deals left.${
            canDeal ? "" : " Fill every empty column first."
          }`}
        >
          <Layers className="h-4 w-4" aria-hidden="true" /> Deal row
        </button>
        <CardTableSettings
          gameName="Spider Solitaire"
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
            Sets{" "}
            <strong className="font-semibold text-slate-800">
              {game.sets}/{SETS_TO_WIN}
            </strong>
          </span>
          <span>
            Moves <strong className="font-semibold text-slate-800">{game.moves}</strong>
          </span>
          <span className="inline-flex items-center gap-1">
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            <span aria-label={`Time ${formatTime(elapsed)}`}>{formatTime(elapsed)}</span>
          </span>
          <label className="inline-flex items-center gap-1.5">
            Suits
            <select
              value={String(game.suits)}
              onChange={(event) => handleSuits(event.target.value)}
              aria-label="Number of suits in play. Changing this starts a new game."
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[12px] text-slate-700"
            >
              <option value="1">1 suit</option>
              <option value="2">2 suits</option>
              <option value="4">4 suits</option>
            </select>
          </label>
        </div>
      </div>

      {game.wonAt !== null && (
        <div className="flex flex-wrap items-center gap-3 border-b border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800">
          <Trophy className="h-4 w-4" aria-hidden="true" />
          <p>
            You won all eight sets in {game.moves} moves and {formatTime(elapsed)}.
          </p>
          <button type="button" onClick={() => startNew()} className="btn-primary ml-auto">
            Play again
          </button>
        </div>
      )}

      <div className="p-2 sm:p-5">
        <div
          role="group"
          aria-label="Spider solitaire board"
          className="select-none rounded-2xl bg-[#0f5132] p-2 shadow-inner sm:p-4"
        >
          <div className="grid grid-cols-10 gap-1 sm:gap-2">
            {game.tableau.map((stack, column) => {
              const faceDown = stack.filter((card) => !card.faceUp).length;
              return (
                <div
                  key={column}
                  role="group"
                  aria-label={`Column ${column + 1}, ${faceDown} face down, ${
                    stack.length - faceDown
                  } face up`}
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
                      const offset =
                        index === 0 ? 0 : stack[index - 1].faceUp ? "-102%" : "-130%";
                      const selected =
                        selection?.column === column && index >= selection.index;

                      if (!card.faceUp) {
                        return (
                          <span
                            key={card.id}
                            aria-hidden="true"
                            className="relative block aspect-[5/7] w-full"
                            style={{ marginTop: offset }}
                          >
                            <CardBack />
                          </span>
                        );
                      }

                      return (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => handleColumn(column, index)}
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
              );
            })}
          </div>
        </div>

        <p role="status" aria-live="polite" className="mt-3 min-h-[1.25rem] text-[12px] text-slate-500">
          {stuck
            ? "No moves left and the deck is empty. Start a new game."
            : message}
        </p>
        <p className="mt-1 text-[11px] leading-5 text-slate-400">
          Tap a card or a run, then tap where it goes. Run cards must be one suit in order. Tap
          Deal row for ten more cards. The game saves in this browser; {dealsLeft}{" "}
          {dealsLeft === 1 ? "deal" : "deals"} left in the deck.
        </p>
      </div>

      <WinCelebration
        open={celebrate}
        title="All eight sets are home!"
        detail={`You won in ${game.moves} moves and ${formatTime(elapsed)}.`}
        streak={stats.streak}
        onPlayAgain={() => startNew()}
        onClose={dismissCelebration}
      />
    </div>
  );
}

export default SpiderSolitaire;
