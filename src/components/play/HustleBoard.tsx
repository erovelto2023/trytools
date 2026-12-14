"use client";

import { useEffect, useRef } from "react";
import {
  HUSTLE_LINES,
  hustleCount,
  hustleOpenSquares,
  hustleSquareName,
  type HustleState,
} from "@/lib/hustle/engine";
import { hustleQuestion } from "@/lib/hustle/questions";
import { castFor, characterById, type Character } from "@/lib/characters";

type Props = {
  state: HustleState;
  /** The room code picks the nine people on the board. */
  roomCode: string;
  /** Characters to keep off the board: the faces at the table. */
  exclude?: string[];
  /** The nine character ids saved when the room opened, or [] for an old room. */
  cast?: string[];
  /** The viewer's side, or null for someone who is watching. */
  yourColour: "w" | "b" | null;
  /** The side that must act now: pick a square, or answer the question. */
  turn: "w" | "b";
  canMove: boolean;
  /** True when the match has ended and the board is closed. */
  finished: boolean;
  busy: boolean;
  onPick: (square: number) => void;
  onAnswer: (option: number) => void;
};

function sideName(colour: "w" | "b"): string {
  return colour === "w" ? "X" : "O";
}

function winningCells(cells: HustleState["cells"]): Set<number> {
  const marked = new Set<number>();
  for (const colour of ["w", "b"] as const) {
    const line = HUSTLE_LINES.find((item) => item.every((index) => cells[index] === colour));
    if (line) line.forEach((index) => marked.add(index));
  }
  return marked;
}

/* The show wall: a cyan backdrop with faint X and O marks. */
const BACKDROP = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96'%3E%3Cg fill='none' stroke='%23053b4c' stroke-width='5' stroke-linecap='round' opacity='0.22'%3E%3Cpath d='M14 14l22 22M36 14L14 36'/%3E%3Ccircle cx='72' cy='28' r='12'/%3E%3Ccircle cx='28' cy='72' r='12'/%3E%3Cpath d='M62 62l22 22M84 62L62 84'/%3E%3C/g%3E%3C/svg%3E")`;

/** The shared Hustle Squares board for a two-player room. */
export default function HustleBoard({
  state,
  roomCode,
  exclude = [],
  cast = [],
  yourColour,
  turn,
  canMove,
  finished,
  busy,
  onPick,
  onAnswer,
}: Props) {
  const pending = state.pending;
  const question = pending ? hustleQuestion(pending.questionId) : null;
  const open = hustleOpenSquares(state.cells);
  const winning = winningCells(state.cells);
  const myPick = Boolean(canMove && yourColour && yourColour === turn && !pending);
  const myAnswer = Boolean(canMove && yourColour && yourColour === turn && pending);
  const answering = pending ? sideName(turn) : "";
  const panel = useRef<HTMLDivElement>(null);
  /* A saved cast keeps the board still. An old room falls back to the room code. */
  const saved = cast
    .map((id) => characterById(id))
    .filter((person): person is Character => Boolean(person));
  const board = saved.length === 9 ? saved : castFor(roomCode, exclude);
  const asking = pending ? board[pending.square] : null;

  /* A new question scrolls itself into view, so the answers are never below the fold. */
  useEffect(() => {
    if (pending) panel.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [pending?.questionId, pending?.stage]);

  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start sm:justify-center">
      <div className="w-full max-w-[400px]">
        <div
          className="rounded-[20px] bg-[#0fb3cf] p-3.5 shadow-[0_10px_30px_rgba(6,60,80,0.35)] ring-1 ring-[#06485c] sm:p-4"
          style={{ backgroundImage: BACKDROP, backgroundSize: "96px 96px" }}
        >
          <div
            className="grid w-full grid-cols-3 gap-1.5 rounded-[14px] bg-[#071019] p-1.5 ring-1 ring-black/50"
            aria-label="Hustle Squares board"
          >
            {state.cells.map((cell, index) => {
              const name = hustleSquareName(index);
              const person = board[index];
              const empty = cell === "";
              const label = empty ? `${name}, open` : `${name}, ${sideName(cell)}`;
              const gold = winning.has(index);
              const frame = gold
                ? "bg-[linear-gradient(180deg,#ffe28a,#e8b53c_45%,#8a6410)] shadow-[0_0_22px_rgba(246,196,69,0.55)]"
                : empty && !myPick
                  ? "bg-[linear-gradient(180deg,#c2453c,#8d1a1a_55%,#5a0d0d)]"
                  : "bg-[linear-gradient(180deg,#ff6a4d,#d81f26_45%,#8a1013)]";

              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => onPick(index)}
                  disabled={!myPick || !empty || busy}
                  aria-label={label}
                  className={`group relative flex aspect-square items-stretch rounded-[12px] p-[3px] transition ${frame} ${
                    empty && myPick
                      ? "cursor-pointer hover:-translate-y-0.5 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                      : ""
                  } ${empty && !myPick ? "opacity-90" : ""}`}
                >
                  <span className="relative flex w-full flex-col overflow-hidden rounded-[9px] bg-[#0a1420] shadow-[inset_0_2px_10px_rgba(0,0,0,0.9)]">
                    {/* The guest behind this square. */}
                    <img
                      src={person.image}
                      alt=""
                      width={512}
                      height={512}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 bg-[linear-gradient(180deg,rgba(3,8,13,0)_35%,rgba(3,8,13,0.55)_70%,rgba(3,8,13,0.95)_100%)]"
                    />

                    {/* Stage light */}
                    <span
                      aria-hidden="true"
                      className={`absolute inset-0 ${
                        cell === "w"
                          ? "bg-[radial-gradient(ellipse_at_50%_35%,rgba(16,185,129,0.22),transparent_70%)]"
                          : cell === "b"
                            ? "bg-[radial-gradient(ellipse_at_50%_35%,rgba(56,189,248,0.22),transparent_70%)]"
                            : "bg-[radial-gradient(ellipse_at_50%_30%,rgba(56,120,180,0.20),transparent_70%)]"
                      }`}
                    />

                    {/* The square number, so the aria label has a visible match. */}
                    <span className="absolute top-1 left-1 rounded-[3px] bg-black/55 px-1 py-[1px] text-[8px] font-bold tracking-[0.12em] text-[#e8eef6] uppercase">
                      {name}
                    </span>

                    {empty ? null : (
                      <>
                        <span aria-hidden="true" className="absolute inset-0 bg-[#03131c]/55" />
                        <span
                          aria-hidden="true"
                          className="relative flex flex-1 items-center justify-center pb-3 text-[40px] leading-none font-black text-white"
                          style={{
                            textShadow:
                              cell === "w"
                                ? "0 0 10px rgba(52,211,153,0.95), 0 0 26px rgba(16,185,129,0.7)"
                                : "0 0 10px rgba(56,189,248,0.95), 0 0 26px rgba(14,165,233,0.7)",
                          }}
                        >
                          {sideName(cell)}
                        </span>
                      </>
                    )}

                    {/* Name plate */}
                    <span
                      className="absolute inset-x-1 bottom-1 rounded-[3px] bg-[#04080d]/90 px-0.5 py-[2px] text-center text-[8px] leading-[1.15] font-bold tracking-[0.03em] text-[#e8eef6] uppercase"
                    >
                      {person.name}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
          <span>
            X <strong className="font-semibold text-slate-700">{hustleCount(state.cells, "w")}</strong>
          </span>
          <span>
            {finished
              ? "Game over"
              : open.length === 0
                ? "The board is full."
                : `${open.length} squares left`}
          </span>
          <span>
            O <strong className="font-semibold text-slate-700">{hustleCount(state.cells, "b")}</strong>
          </span>
        </div>
      </div>

      <div
        ref={panel}
        className="w-full max-w-[440px] scroll-mt-20 rounded-2xl border border-white/15 border-t-[3px] border-t-[#d81f26] bg-[#0f172a] p-4 text-[#e2e8f0] shadow-sm"
      >
        {pending && question ? (
          <>
            {asking && (
              <div className="flex items-center gap-2.5">
                <img
                  src={asking.image}
                  alt=""
                  width={512}
                  height={512}
                  className="h-10 w-10 shrink-0 rounded-full object-cover"
                  style={{ boxShadow: `0 0 0 2px ${asking.accent}` }}
                />
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-[#f8fafc]">{asking.name}</p>
                  <p className="truncate text-[10.5px] text-[#94a3b8]">
                    {asking.role} asks this question
                  </p>
                </div>
              </div>
            )}

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#0b3a2c] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#6ee7b7] uppercase">
                {question.category}
              </span>
              <span className="rounded-full bg-[#233046] px-2 py-0.5 text-[10px] font-medium text-[#cbd5e1]">
                Square {hustleSquareName(pending.square)}
              </span>
              {pending.stage === "steal" && (
                <span className="rounded-full bg-[#3a2a08] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#fcd34d] uppercase">
                  Steal
                </span>
              )}
              <span className="ml-auto text-[11px] font-medium text-[#94a3b8]">
                {myAnswer ? "Your question" : `${answering} answers`}
              </span>
            </div>

            <p className="mt-2 text-[14px] leading-6 font-medium text-[#f8fafc]">
              {asking ? `\u201c${question.text}\u201d` : question.text}
            </p>

            <div className="mt-3 grid gap-1.5">
              {question.options.map((option, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => onAnswer(index)}
                  disabled={!myAnswer || busy}
                  className={`rounded-lg px-3 py-2 text-left text-[12.5px] ring-1 transition ${
                    myAnswer
                      ? "cursor-pointer bg-[#1a2333] text-[#e2e8f0] ring-[#2b3a52] hover:bg-[#173a30] hover:text-white hover:ring-[#34d399]"
                      : "cursor-default bg-[#1a2333] text-[#94a3b8] ring-[#242f42]"
                  }`}
                >
                  <span className="mr-1.5 font-semibold text-[#7d8b9f]">
                    {String.fromCharCode(65 + index)}
                  </span>
                  {option}
                </button>
              ))}
            </div>

            <p className="mt-2 text-[11px] leading-5 text-[#94a3b8]">
              {pending.stage === "steal"
                ? "A right answer steals the square. A wrong answer leaves it open for a later turn."
                : "A right answer claims the square. A wrong answer gives the other player a chance to steal it."}
            </p>
          </>
        ) : finished ? (
          <div>
            <p className="text-[13px] leading-6 font-medium text-[#f8fafc]">The game is over.</p>
            <p className="mt-1 text-[11.5px] leading-5 text-[#94a3b8]">
              Choose Rematch to play the same computer again, or New game to start over.
            </p>
          </div>
        ) : (
          <div>
            <p className="text-[13px] leading-6 font-medium text-[#f8fafc]">
              {myPick
                ? "Pick a square to face a question."
                : yourColour
                  ? "Waiting for the other player to pick a square."
                  : "The players are picking a square."}
            </p>
            <ul className="mt-2 grid gap-1 text-[11.5px] leading-5 text-[#94a3b8]">
              <li>A right answer claims the square for you.</li>
              <li>A wrong answer lets the other side steal it.</li>
              <li>A wrong steal leaves the square open for both sides.</li>
              <li>Take three squares in a row to win the match.</li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
