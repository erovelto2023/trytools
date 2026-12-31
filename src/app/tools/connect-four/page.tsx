import type { Metadata } from "next";
import Link from "next/link";
import { Bot, MessageSquare, Users } from "lucide-react";
import ToolHelpful from "@/components/tools/ToolHelpful";
import { getToolHelpfulCount } from "@/lib/helpful";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Connect Four against a friend",
  description:
    "Play Connect Four against another person in a room with chat, or against the computer at easy, normal and hard. The server checks every drop.",
};

const RULES = [
  "Pick a column and your disc falls to the lowest free space.",
  "Four discs in a row win: across, down or on a slant.",
  "A full column takes no more discs. The middle column joins the most lines.",
  "You can chat beside the board, offer a draw, or ask for a rematch when the game ends.",
];

export default async function ConnectFourPage() {
  const helpfulCount = await getToolHelpfulCount("connect-four");
  return (
    <div className="mx-auto max-w-4xl px-5 py-10 sm:px-6">
      <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Games</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Connect Four</h1>
      <p className="mt-1.5 max-w-2xl text-sm text-slate-500">
        Drop discs into a 7 by 6 board and line up four first. Play another person with a short
        link and a chat beside the board, or play the computer at easy, normal or hard.
      </p>

      <div className="mt-4 flex flex-wrap gap-4 text-[12px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5" aria-hidden="true" /> Two players, one board
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" /> Chat while you play
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Bot className="h-3.5 w-3.5" aria-hidden="true" /> No opponent? Play the computer
        </span>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <Link href="/play?game=connect4" className="btn-primary">
          Play Connect Four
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
          The server checks every drop, so the board on both screens always matches. A full board
          with no line of four is a draw. You need a free account to play another person; the
          computer needs no wait.
        </p>
      </section>

      <ToolHelpful slug="connect-four" initialCount={helpfulCount} />
    </div>
  );
}
