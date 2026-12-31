import type { Metadata } from "next";
import Link from "next/link";
import { MessageSquare, Users } from "lucide-react";
import ToolHelpful from "@/components/tools/ToolHelpful";
import { getToolHelpfulCount } from "@/lib/helpful";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkers against a friend",
  description:
    "Play checkers against another person in a room with chat. Forced jumps, kings, draws and rematches, checked on the server.",
};

const RULES = [
  "Men move one square diagonally forward. Kings move and jump in any diagonal direction.",
  "A jump is forced when one is open. A chain of jumps must go on with the same piece.",
  "A man that reaches the far row becomes a king at once.",
  "You win when the other side has no pieces or no move. Forty quiet moves make a draw.",
];

export default async function CheckersPage() {
  const helpfulCount = await getToolHelpfulCount("checkers");
  return (
    <div className="mx-auto max-w-4xl px-5 py-10 sm:px-6">
      <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Games</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Checkers</h1>
      <p className="mt-1.5 max-w-2xl text-sm text-slate-500">
        Play checkers against another person. You get a short link to send to your friend, a chat
        beside the board, and a record on both accounts when the game ends.
      </p>

      <div className="mt-4 flex flex-wrap gap-4 text-[12px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5" aria-hidden="true" /> Two players, one board
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" /> Chat while you play
        </span>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <Link href="/play?game=checkers" className="btn-primary">
          Play a person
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
          The server checks every move, so the board on both screens always matches. You can offer a
          draw, start a rematch in the same room, or watch a game without joining it.
        </p>
      </section>

      <ToolHelpful slug="checkers" initialCount={helpfulCount} />
    </div>
  );
}
