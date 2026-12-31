import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { boardName } from "@/lib/board-name";
import { cleanName } from "@/lib/dicebingo/engine";
import { loadDiceProgress } from "@/lib/dicebingo/progress";
import { isPlayCode } from "@/lib/play";
import DiceBingo from "@/components/tools/DiceBingo";
import ToolHelpful from "@/components/tools/ToolHelpful";
import { getToolHelpfulCount } from "@/lib/helpful";

export const metadata: Metadata = {
  title: "Dice Bingo — Multiplayer dice and bingo game",
  description:
    "Play Dice Bingo with 2 to 8 players. Each card holds 24 different numbers from 1 to 66. Roll two six-sided dice and mark one matching space: a 1 and a 6 let you mark 1, 6, 16 or 61. If the dice have no match, re-roll up to 3 times per game or pass the turn. Finish a line first. Pass one device, or open a private online room with a code.",
  alternates: { canonical: "/tools/dice-bingo" },
  openGraph: {
    title: "Dice Bingo — Multiplayer dice and bingo game",
    description:
      "Roll two dice, mark one matching space on your 5 by 5 card, re-roll up to 3 times when the dice miss, and finish the pattern first. Play on one device or in a private room for up to 8 players.",
  },
};

export const dynamic = "force-dynamic";

export default async function DiceBingoPage({
  searchParams,
}: {
  searchParams: Promise<{ room?: string }>;
}) {
  const user = await getCurrentUser();
  const { room } = await searchParams;
  const raw = String(room ?? "").trim().toLowerCase();
  const initialCode = isPlayCode(raw) ? raw : "";
  const viewer = user
    ? { name: cleanName(boardName(user.name), "Player") }
    : null;
  /* Signed-in players get their wins and chosen dice from the account. */
  const progress = user ? await loadDiceProgress(user.id) : null;
  const helpfulCount = await getToolHelpfulCount("dice-bingo");

  return (
    <>
      <DiceBingo viewer={viewer} initialCode={initialCode} progress={progress} />
      <div className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6">
        <ToolHelpful slug="dice-bingo" initialCount={helpfulCount} />
      </div>
    </>
  );
}
