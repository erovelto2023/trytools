"use client";

import { useState } from "react";
import { RotateCcw, Shuffle, Timer, Trophy, Undo2 } from "lucide-react";
import { cardLabel, newSeed } from "@/lib/solitaire/engine";
import { formatTime } from "@/lib/solitaire/format";
import {
  PYRAMID_CARDS,
  PYRAMID_POSITIONS,
  drawPyramidCard,
  isCovered,
  newPyramidGame,
  parsePyramidGame,
  removePyramidCards,
  removeWasteKing,
  removeWithWaste,
  type PyramidState,
} from "@/lib/solitaire/pyramid";
import { CardBack, CardFace } from "./PlayingCard";
import CardTableSettings from "./CardTableSettings";
import WinCelebration from "./WinCelebration";
import { useCardGame } from "@/lib/solitaire/useCardGame";

const GAME_KEY = "tt-pyramid-v1";

/* Seven cards fill the width, and seven rows overlap on the board. */
const CARD_WIDTH = 100 / 7;
const CARD_HEIGHT = (1.4 / 7 / 0.86) * 100;
const ROW_STEP = (11 / 86) * 100;

type Selection = { source: "pyramid"; index: number } | { source: "waste" };

export function PyramidSolitaire() {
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
  } = useCardGame<PyramidState>({
    storageKey: GAME_KEY,
    statsKey: "pyramid",
    parse: parsePyramidGame,
    create: () => newPyramidGame(newSeed()),
    onReset: () => setSelection(null),
    failure: "That pair does not add to 13, or a card is still covered.",
  });

  if (!game) {
    return (
      <div className="card p-10 text-center">
        <p className="text-sm text-slate-500">Shuffling the deck…</p>
      </div>
    );
  }

  const elapsed = Math.max(0, (game.wonAt ?? now) - game.startedAt);
  const removed = game.pyramid.filter((card) => !card).length;
  const top = game.waste.at(-1);

  function startNew() {
    startDeal(newPyramidGame(newSeed()));
  }

  function dealSeed(seed: number) {
    startDeal(newPyramidGame(Math.max(0, Math.floor(seed))));
  }

  function restartDeal() {
    startDeal(newPyramidGame(game!.seed), "Deal restarted.");
  }

  function handleStock() {
    if (!game) return;
    const next = drawPyramidCard(game);
    if (!next) {
      setMessage("The deck and the waste pile are empty.");
      return;
    }
    commit(
      next,
      game.stock.length === 0
        ? "Waste turned back over. Draw again."
        : "Drew a card from the deck."
    );
  }

  function handlePyramid(index: number) {
    if (!game) return;
    const card = game.pyramid[index];
    if (!card) return;

    if (isCovered(game.pyramid, index)) {
      setMessage("That card is covered. Remove the cards below it first.");
      return;
    }

    if (selection?.source === "pyramid" && selection.index === index) {
      setSelection(null);
      setMessage("Card released.");
      return;
    }

    if (selection) {
      if (selection.source === "waste") {
        commit(
          removeWithWaste(game, index),
          `${cardLabel(card)} and the waste card add to 13. Both are gone.`
        );
        return;
      }
      const partner = game.pyramid[selection.index];
      if (!partner) {
        setSelection(null);
        return;
      }
      commit(
        removePyramidCards(game, selection.index, index),
        `${cardLabel(partner)} and ${cardLabel(card)} add to 13. Both are gone.`
      );
      return;
    }

    if (card.rank === 13) {
      commit(removePyramidCards(game, index), `${cardLabel(card)} is a king, so it goes alone.`);
      return;
    }

    setSelection({ source: "pyramid", index });
    setMessage(`Selected ${cardLabel(card)}. Pick a card that adds to 13.`);
  }

  function handleWaste() {
    if (!game) return;
    if (!top) {
      setMessage("Draw a card from the deck first.");
      return;
    }
    if (selection?.source === "waste") {
      setSelection(null);
      setMessage("Card released.");
      return;
    }
    if (selection?.source === "pyramid") {
      const card = game.pyramid[selection.index];
      if (!card) {
        setSelection(null);
        return;
      }
      commit(
        removeWithWaste(game, selection.index),
        `${cardLabel(card)} and the waste card add to 13. Both are gone.`
      );
      return;
    }
    if (top.rank === 13) {
      commit(removeWasteKing(game), "The waste card is a king, so it goes alone.");
      return;
    }
    setSelection({ source: "waste" });
    setMessage(`Selected ${cardLabel(top)}. Pick a card that adds to 13.`);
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
        <CardTableSettings
          gameName="Pyramid Solitaire"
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
            Cleared{" "}
            <strong className="font-semibold text-slate-800">
              {removed}/{PYRAMID_CARDS}
            </strong>
          </span>
          <span>
            Moves <strong className="font-semibold text-slate-800">{game.moves}</strong>
          </span>
          <span className="inline-flex items-center gap-1">
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            <span aria-label={`Time ${formatTime(elapsed)}`}>{formatTime(elapsed)}</span>
          </span>
        </div>
      </div>

      {game.wonAt !== null && (
        <div className="flex flex-wrap items-center gap-3 border-b border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800">
          <Trophy className="h-4 w-4" aria-hidden="true" />
          <p>
            You cleared the pyramid in {game.moves} moves and {formatTime(elapsed)}.
          </p>
          <button type="button" onClick={startNew} className="btn-primary ml-auto">
            Play again
          </button>
        </div>
      )}

      <div className="p-3 sm:p-5">
        <div
          role="group"
          aria-label="Pyramid solitaire board"
          className="select-none rounded-2xl bg-[#0f5132] p-3 shadow-inner sm:p-5"
        >
          <div className="mb-3 flex items-start gap-2 sm:mb-4">
            <div className="relative aspect-[5/7] w-[46px] sm:w-[58px]">
              {game.stock.length > 0 ? (
                <button
                  type="button"
                  onClick={handleStock}
                  aria-label={`Draw from the deck. ${game.stock.length} cards left.`}
                  className="absolute inset-0 rounded-[5px] outline-none transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-white"
                >
                  <CardBack />
                </button>
              ) : game.waste.length > 0 ? (
                <button
                  type="button"
                  onClick={handleStock}
                  aria-label="Turn the waste pile back over"
                  className="absolute inset-0 grid place-items-center rounded-[5px] border-2 border-dashed border-white/35 text-white/70 transition hover:border-white/70 hover:text-white focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <span
                  aria-label="The deck is empty"
                  className="absolute inset-0 rounded-[5px] border-2 border-white/20 bg-black/10"
                />
              )}
              {game.stock.length > 0 && (
                <span className="pointer-events-none absolute -top-1 -right-1 rounded-full bg-[#fffefa] px-1.5 py-0.5 text-[10px] font-semibold text-[#17202b] shadow">
                  {game.stock.length}
                </span>
              )}
            </div>

            <div className="relative aspect-[5/7] w-[46px] sm:w-[58px]">
              {top ? (
                <button
                  type="button"
                  onClick={handleWaste}
                  aria-pressed={selection?.source === "waste"}
                  aria-label={`Waste pile. Top card is ${cardLabel(top)}.`}
                  className={`absolute inset-0 rounded-[5px] outline-none transition focus-visible:ring-2 focus-visible:ring-white ${
                    selection?.source === "waste" ? "ring-2 ring-[#f5c542]" : ""
                  }`}
                >
                  <CardFace card={top} />
                </button>
              ) : (
                <span
                  aria-label="The waste pile is empty"
                  className="absolute inset-0 rounded-[5px] border-2 border-dashed border-white/20"
                />
              )}
            </div>

            <p className="pb-1 text-[11px] leading-4 text-white/60">
              Tap the deck to draw. Pairs add to 13. A king goes alone.
            </p>
          </div>

          <div className="relative w-full" style={{ aspectRatio: "100 / 86" }}>
            {game.pyramid.map((card, index) => {
              if (!card) return null;
              const spot = PYRAMID_POSITIONS[index];
              const covered = isCovered(game.pyramid, index);
              const selected = selection?.source === "pyramid" && selection.index === index;

              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handlePyramid(index)}
                  aria-pressed={selected}
                  aria-label={`${cardLabel(card)}, row ${spot.row + 1}${
                    covered ? ", covered" : ""
                  }`}
                  className={`absolute rounded-[5px] outline-none transition focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f5132] ${
                    selected ? "ring-2 ring-[#f5c542]" : ""
                  }`}
                  style={{
                    left: `${((6 - spot.row + 2 * spot.column) / 14) * 100}%`,
                    top: `${spot.row * ROW_STEP}%`,
                    width: `${CARD_WIDTH}%`,
                    height: `${CARD_HEIGHT}%`,
                  }}
                >
                  <CardFace card={card} />
                </button>
              );
            })}
          </div>
        </div>

        <p role="status" aria-live="polite" className="mt-3 min-h-[1.25rem] text-[12px] text-slate-500">
          {message}
        </p>
        <p className="mt-1 text-[11px] leading-5 text-slate-400">
          Only cards with nothing below them can be removed. Tap two cards that add to 13, or a
          king on its own. The game saves in this browser.
        </p>
      </div>

      <WinCelebration
        open={celebrate}
        title="The pyramid is clear!"
        detail={`All 28 cards are gone in ${game.moves} moves and ${formatTime(elapsed)}.`}
        streak={stats.streak}
        onPlayAgain={startNew}
        onClose={dismissCelebration}
      />
    </div>
  );
}

export default PyramidSolitaire;
