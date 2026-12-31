import type { Metadata } from "next";
import Link from "next/link";
import { Bot, MessageSquare, Users } from "lucide-react";
import ToolHelpful from "@/components/tools/ToolHelpful";
import { getToolHelpfulCount } from "@/lib/helpful";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Hustle Squares: a trivia game of three in a row",
  description:
    "Answer business, tech, logic and general questions to claim squares on a 3 by 3 grid. A wrong answer lets your opponent steal, and a square that no one wins stays open.",
};

const RULES = [
  "Pick a square. A question appears, and a right answer claims the square for you.",
  "A wrong answer passes the same question to the other player, who may steal the square.",
  "If both players answer wrong, the square stays open. Either side can go back for it on a later turn.",
  "Three in a row wins. A full board is won by the side with more squares.",
];

export default async function HustleSquaresPage() {
  const helpfulCount = await getToolHelpfulCount("hustle-squares");
  return (
    <div className="mx-auto max-w-4xl px-5 py-10 sm:px-6">
      <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Games</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Hustle Squares</h1>
      <p className="mt-1.5 max-w-2xl text-sm text-slate-500">
        A knowledge battle on a 3 by 3 grid. Play another person with a short link and a chat beside
        the board, or play the computer at easy, normal or hard.
      </p>

      <div className="mt-4 flex flex-wrap gap-4 text-[12px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5" aria-hidden="true" /> Two players, one grid
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" /> Chat while you play
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Bot className="h-3.5 w-3.5" aria-hidden="true" /> No opponent? Play the computer
        </span>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <Link href="/play?game=hustle" className="btn-primary">
          Play Hustle Squares
        </Link>
        <Link href="/play" className="btn-secondary">
          All games
        </Link>
      </div>

      <section className="card mt-6 p-6 sm:p-8">
        <h2 className="text-base font-semibold text-slate-900">How to play</h2>
        <ul className="mt-3 space-y-2 text-[13px] leading-6 text-slate-600">
          {RULES.map((rule) => (
            <li key={rule} className="flex gap-2">
              <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
              {rule}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[12px] leading-5 text-slate-500">
          Questions come from four sets: business and finance, tech and AI, logic and riddles, and
          general knowledge. Each square has its own presenter, and that person asks the question.
          The server holds the board, so both screens always match.
        </p>
      </section>

      <ToolHelpful slug="hustle-squares" initialCount={helpfulCount} />
    </div>
  );
}
