import type { Metadata } from "next";
import Link from "next/link";
import { MessageSquare, Users } from "lucide-react";
import { VARIANTS } from "@/lib/battleship/engine";
import ToolHelpful from "@/components/tools/ToolHelpful";
import { getToolHelpfulCount } from "@/lib/helpful";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Battleship against a friend",
  description:
    "Play battleship against another person. Ten seas, from classic ships and Star Battle to pirates, wizards, a cold war, vikings, ghosts, aliens and the kraken, with chat and a record on both accounts.",
};

export default async function BattleshipPage() {
  const helpfulCount = await getToolHelpfulCount("battleship");
  return (
    <div className="mx-auto max-w-4xl px-5 py-10 sm:px-6">
      <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Games</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Battleship</h1>
      <p className="mt-1.5 max-w-2xl text-sm text-slate-500">
        Place your fleet, then take turns to fire. Pick one of the ten seas below. Each game is a
        room with a short link, a chat, and a record on both accounts when the last ship sinks.
      </p>

      <div className="mt-4 flex flex-wrap gap-4 text-[12px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5" aria-hidden="true" /> Two players, two seas
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" /> Chat while you play
        </span>
      </div>

      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {VARIANTS.map((variant) => (
          <li key={variant.id} className="card flex flex-col p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <span
                    aria-hidden="true"
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: variant.accent }}
                  />
                  {variant.name}
                </h2>
                <p className="text-[10px] font-semibold tracking-wide text-brand-600 uppercase">
                  {variant.tagline}
                </p>
              </div>
              <span className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">
                {variant.size}×{variant.size}
              </span>
            </div>
            <p className="mt-2 flex-1 text-[12px] leading-5 text-slate-600">{variant.description}</p>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {variant.fleet.map((ship) => (
                <li
                  key={ship.id}
                  className="rounded bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-500 ring-1 ring-slate-200"
                >
                  {ship.name} {ship.length}
                </li>
              ))}
            </ul>
            <Link
              href={`/play?game=battleship&variant=${variant.id}`}
              className="btn-secondary mt-4 h-9 px-3 text-xs"
            >
              Play this fleet
            </Link>
          </li>
        ))}
      </ul>

      <section className="card mt-6 p-6 sm:p-8">
        <h2 className="text-base font-semibold text-slate-900">How a turn works</h2>
        <ul className="mt-3 space-y-2 text-[13px] leading-6 text-slate-600">
          <li>Both players place every ship in their fleet on their own sea.</li>
          <li>When both fleets are ready, White fires first, then you take turns.</li>
          <li>A ship sinks when every one of its squares is hit. Sunk ships show on both grids.</li>
          <li>The first player to sink the whole enemy fleet wins.</li>
        </ul>
        <p className="mt-4 text-[12px] leading-5 text-slate-500">
          The server keeps both fleets and sends each player only what they may see. A player never
          gets the squares of a ship that is still afloat, and a watcher gets no fleet at all.
        </p>
      </section>

      <ToolHelpful slug="battleship" initialCount={helpfulCount} />
    </div>
  );
}
