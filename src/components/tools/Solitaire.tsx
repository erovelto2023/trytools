"use client";

import { useState } from "react";
import { RotateCcw, Shuffle, Sparkles, Timer, Trophy, Undo2 } from "lucide-react";
import {
  SUITS,
  SUIT_NAME,
  SUIT_SYMBOL,
  autoFinish,
  canAutoFinish,
  cardLabel,
  drawFromStock,
  isRun,
  newGame,
  newSeed,
  parseGame,
  tryMove,
  type Card,
  type DrawCount,
  type GameState,
  type MoveSource,
  type Suit,
} from "@/lib/solitaire/engine";
import { CardBack, CardFace } from "./PlayingCard";
import CardTableSettings from "./CardTableSettings";
import WinCelebration from "./WinCelebration";
import { formatTime } from "@/lib/solitaire/format";
import { useCardGame } from "@/lib/solitaire/useCardGame";

const GAME_KEY = "tt-solitaire-v1";
const DRAW_KEY = "tt-solitaire-draw-v1";

type Selection =
  | { pile: "waste" }
  | { pile: "foundation"; suit: Suit }
  | { pile: "tableau"; column: number; index: number };

function cardAt(state: GameState, source: Selection): Card | null {
  if (source.pile === "waste") return state.waste.at(-1) ?? null;
  if (source.pile === "foundation") return state.foundations[source.suit].at(-1) ?? null;
  return state.tableau[source.column]?.[source.index] ?? null;
}

function savedDrawCount(): DrawCount {
  try {
    return localStorage.getItem(DRAW_KEY) === "3" ? 3 : 1;
  } catch {
    return 1;
  }
}

export function Solitaire() {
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
  } = useCardGame<GameState>({
    storageKey: GAME_KEY,
    statsKey: "solitaire",
    parse: parseGame,
    create: () => newGame(newSeed(), savedDrawCount()),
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
  const readyToFinish = canAutoFinish(game);

  function startNew(drawCount?: DrawCount) {
    startDeal(newGame(newSeed(), drawCount ?? game?.drawCount ?? 1));
  }

  function dealSeed(seed: number) {
    startDeal(newGame(Math.max(0, Math.floor(seed)), game?.drawCount ?? 1));
  }

  function restartDeal() {
    startDeal(newGame(game!.seed, game!.drawCount), "Deal restarted.");
  }

  function handleDrawCount(value: string) {
    const draw: DrawCount = value === "3" ? 3 : 1;
    try {
      localStorage.setItem(DRAW_KEY, String(draw));
    } catch {
      /* The setting is a convenience only. */
    }
    if (game?.drawCount === draw) return;
    startNew(draw);
  }

  function handleStock() {
    if (!game) return;
    const next = drawFromStock(game);
    if (!next) {
      setMessage("The deck and the waste pile are empty.");
      return;
    }
    const recycling = game.stock.length === 0;
    commit(next);
    setMessage(recycling ? "Waste turned back over. Draw again." : "Drew from the deck.");
  }

  function handleWaste() {
    if (!game) return;
    const top = game.waste.at(-1);
    if (!top) {
      setMessage("Draw a card from the deck first.");
      return;
    }
    if (selection?.pile === "waste") {
      setSelection(null);
      setMessage("Card released.");
      return;
    }
    setSelection({ pile: "waste" });
    setMessage(`Selected ${cardLabel(top)}. Choose where it goes.`);
  }

  function handleFoundation(suit: Suit) {
    if (!game) return;

    if (selection) {
      if (selection.pile === "foundation" && selection.suit === suit) {
        setSelection(null);
        setMessage("Card released.");
        return;
      }
      const moving = cardAt(game, selection);
      if (commit(tryMove(game, selection, { pile: "foundation", suit })) && moving) {
        setMessage(`${cardLabel(moving)} moved to the ${SUIT_NAME[suit]} foundation.`);
      }
      return;
    }

    const top = game.foundations[suit].at(-1);
    if (!top) {
      setMessage("An ace starts an empty foundation.");
      return;
    }
    setSelection({ pile: "foundation", suit });
    setMessage(`Selected ${cardLabel(top)}. Choose where it goes.`);
  }

  function handleTableau(column: number, index: number) {
    if (!game) return;
    const stack = game.tableau[column];
    const card = stack[index];
    if (!card) return;

    const sameColumn = selection?.pile === "tableau" && selection.column === column;

    if (selection && !sameColumn) {
      const moving = cardAt(game, selection);
      if (commit(tryMove(game, selection, { pile: "tableau", column })) && moving) {
        setMessage(`${cardLabel(moving)} moved to column ${column + 1}.`);
      }
      return;
    }

    if (selection && sameColumn && index >= selection.index) {
      setSelection(null);
      setMessage("Card released.");
      return;
    }

    if (!card.faceUp) return;
    if (!isRun(stack.slice(index))) {
      setMessage("That group is not in order. Pick the first card of the run.");
      return;
    }
    setSelection({ pile: "tableau", column, index });
    setMessage(`Selected ${cardLabel(card)}. Choose where it goes.`);
  }

  function handleEmptyColumn(column: number) {
    if (!game) return;
    if (!selection) {
      setMessage("Only a king can start an empty column.");
      return;
    }
    const moving = cardAt(game, selection);
    if (commit(tryMove(game, selection, { pile: "tableau", column })) && moving) {
      setMessage(`${cardLabel(moving)} moved to the empty column ${column + 1}.`);
    }
  }

  function handleSendHome(source: Selection) {
    if (!game) return;
    const card = cardAt(game, source);
    if (!card) return;
    const next = tryMove(game, source, { pile: "foundation", suit: card.suit });
    if (commit(next)) {
      setMessage(`${cardLabel(card)} sent to the ${SUIT_NAME[card.suit]} foundation.`);
    } else {
      setMessage(`${cardLabel(card)} cannot go to its foundation yet.`);
    }
  }

  function finish() {
    if (!game) return;
    const next = autoFinish(game);
    commit(next);
    setMessage(next.wonAt !== null ? "Every card is home. You won!" : "No more cards can go home.");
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
        {readyToFinish && (
          <button type="button" onClick={finish} className="btn-secondary">
            <Sparkles className="h-4 w-4" aria-hidden="true" /> Send all home
          </button>
        )}
        <CardTableSettings
          gameName="Solitaire"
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
          <label className="inline-flex items-center gap-1.5">
            Draw
            <select
              value={String(game.drawCount)}
              onChange={(event) => handleDrawCount(event.target.value)}
              aria-label="Cards drawn at a time. Changing this starts a new game."
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[12px] text-slate-700"
            >
              <option value="1">1 card</option>
              <option value="3">3 cards</option>
            </select>
          </label>
        </div>
      </div>

      {game.wonAt !== null && (
        <div className="flex flex-wrap items-center gap-3 border-b border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800">
          <Trophy className="h-4 w-4" aria-hidden="true" />
          <p>
            You won this deal in {game.moves} moves and {formatTime(elapsed)}.
          </p>
          <button type="button" onClick={() => startNew()} className="btn-primary ml-auto">
            Play again
          </button>
        </div>
      )}

      <div className="p-3 sm:p-5">
        <div
          role="group"
          aria-label="Solitaire board"
          className="select-none rounded-2xl bg-[#0f5132] p-2 shadow-inner sm:p-4"
        >
          <div className="grid grid-cols-7 gap-1 sm:gap-2.5">
            {/* Stock */}
            <div className="relative aspect-[5/7] w-full">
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
                  <RotateCcw className="h-5 w-5" aria-hidden="true" />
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

            {/* Waste */}
            <div className="relative aspect-[5/7] w-full">
              {game.waste.length > 0 ? (
                <button
                  type="button"
                  onClick={handleWaste}
                  onDoubleClick={() => handleSendHome({ pile: "waste" })}
                  aria-pressed={selection?.pile === "waste"}
                  aria-label={`Waste pile, ${game.waste.length} cards. Top card is ${cardLabel(
                    game.waste.at(-1)!
                  )}.`}
                  className={`absolute inset-0 rounded-[5px] outline-none transition focus-visible:ring-2 focus-visible:ring-white ${
                    selection?.pile === "waste" ? "ring-2 ring-[#f5c542]" : ""
                  }`}
                >
                  <CardFace card={game.waste.at(-1)!} />
                </button>
              ) : (
                <span
                  aria-label="The waste pile is empty"
                  className="absolute inset-0 rounded-[5px] border-2 border-dashed border-white/20"
                />
              )}
            </div>

            <span aria-hidden="true" className="aspect-[5/7] w-full" />

            {/* Foundations */}
            {SUITS.map((suit) => {
              const pile = game.foundations[suit];
              const top = pile.at(-1);
              const selected = selection?.pile === "foundation" && selection.suit === suit;
              return (
                <div key={suit} className="relative aspect-[5/7] w-full">
                  <button
                    type="button"
                    onClick={() => handleFoundation(suit)}
                    aria-pressed={selected}
                    aria-label={`${SUIT_NAME[suit]} foundation. ${
                      top ? `${pile.length} cards. Top card is ${cardLabel(top)}.` : "Empty."
                    }`}
                    className={`absolute inset-0 rounded-[5px] outline-none transition focus-visible:ring-2 focus-visible:ring-white ${
                      selected ? "ring-2 ring-[#f5c542]" : ""
                    } ${
                      top
                        ? ""
                        : "grid place-items-center border-2 border-dashed border-white/35 text-white/40 hover:border-white/60"
                    }`}
                  >
                    {top ? (
                      <CardFace card={top} />
                    ) : (
                      <span aria-hidden="true" className="text-[20px] sm:text-[26px]">
                        {SUIT_SYMBOL[suit]}
                      </span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-2 grid grid-cols-7 items-start gap-1 sm:mt-4 sm:gap-2.5">
            {game.tableau.map((stack, column) => (
              <div key={column} role="group" aria-label={`Column ${column + 1}`} className="flex flex-col">
                {stack.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => handleEmptyColumn(column)}
                    aria-label={`Column ${column + 1} is empty. Only a king can start it.`}
                    className={`aspect-[5/7] w-full rounded-[5px] border-2 border-dashed border-white/35 transition hover:border-white/60 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none ${
                      selection ? "bg-white/10" : ""
                    }`}
                  />
                ) : (
                  stack.map((card, index) => {
                    const offset =
                      index === 0 ? 0 : stack[index - 1].faceUp ? "-102%" : "-130%";
                    const selected =
                      selection?.pile === "tableau" &&
                      selection.column === column &&
                      index >= selection.index;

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
                        onClick={() => handleTableau(column, index)}
                        onDoubleClick={
                          index === stack.length - 1
                            ? () => handleSendHome({ pile: "tableau", column, index })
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
          Tap a card, then tap where it goes. Tap the deck to draw, or double-tap a top card to send
          it to its foundation. The game saves in this browser.
        </p>
      </div>

      <WinCelebration
        open={celebrate}
        title="You won!"
        detail={`Every card is home in ${game.moves} moves and ${formatTime(elapsed)}.`}
        streak={stats.streak}
        onPlayAgain={() => startNew()}
        onClose={dismissCelebration}
      />
    </div>
  );
}

export default Solitaire;
