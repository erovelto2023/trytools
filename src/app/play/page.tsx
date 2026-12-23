import type { Metadata } from "next";
import Link from "next/link";
import { Bot, MessageSquare, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import PlayLobby from "@/components/play/PlayLobby";
import FloatingAd from "@/components/FloatingAd";
import { getFloatingAffiliates } from "@/lib/affiliates";

export const metadata: Metadata = {
  title: "Play a friend or the computer",
  description:
    "Play chess, checkers, battleship, Connect Four or Hustle Squares against another person, or against the computer with no wait. Any TryTools account can play, free or paid.",
};

export const dynamic = "force-dynamic";

export default async function PlayPage({
  searchParams,
}: {
  searchParams: Promise<{ game?: string; variant?: string }>;
}) {
  const user = await getCurrentUser();
  const { game, variant } = await searchParams;
  const affiliates = await getFloatingAffiliates("games");

  return (
    <div className="mx-auto max-w-4xl px-5 py-10 sm:px-6">
      <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Play</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
        Play a friend or the computer
      </h1>
      <p className="mt-1.5 max-w-2xl text-sm text-slate-500">
        Chess, checkers, battleship, Connect Four or Hustle Squares. Play another person with a
        chat beside the board, or play the computer at once and skip the wait. Any account can play,
        free or paid. Your friend needs an account too, so the game has two names on it.
      </p>

      <div className="mt-4 flex flex-wrap gap-4 text-[12px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5" aria-hidden="true" /> Two players, one board
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Bot className="h-3.5 w-3.5" aria-hidden="true" /> No opponent? Play the computer
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" /> Chat while you play
        </span>
      </div>

      {user ? (
        <PlayLobby name={user.name} initialGame={game} initialVariant={variant} />
      ) : (
        <div className="card mt-6 p-6">
          <h2 className="text-sm font-semibold text-slate-900">Sign in to play</h2>
          <p className="mt-1 max-w-xl text-xs leading-5 text-slate-500">
            A game needs two accounts, so each player has a name and a record. The free plan is
            enough. Guests can still play chess against the computer without an account.
          </p>
          <p className="mt-2 max-w-xl text-xs leading-5 text-slate-500">
            Left a game part way through? Sign in and it is at the top of this page, under Your
            games.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/login?next=/play" className="btn-primary">
              Sign in
            </Link>
            <Link href="/register?next=/play" className="btn-secondary">
              Create a free account
            </Link>
          </div>
        </div>
      )}

      <FloatingAd affiliates={affiliates} />
    </div>
  );
}
