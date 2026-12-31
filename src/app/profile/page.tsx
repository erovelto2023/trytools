import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ArrowRight, Target } from "lucide-react";
import { getCurrentUserRecord } from "@/lib/auth";
import { getPlayerSnapshot } from "@/lib/player-stats";
import { BADGES, CARD_GAME_KEYS } from "@/lib/badges";
import ProfileForm from "@/components/profile/ProfileForm";
import CharacterPicker from "@/components/profile/CharacterPicker";
import PublicProfileCard from "@/components/profile/PublicProfileCard";
import { plans } from "@/lib/plans";
import { originFromHeaders } from "@/lib/site-url";
import { countFinishedChallenges } from "@/lib/community-db";

export const metadata: Metadata = { title: "Your profile" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getCurrentUserRecord();
  if (!user) redirect("/login?next=/profile");

  /* The /u/ address follows the browser, so it is right on any domain. */
  const siteUrl = originFromHeaders(
    await headers(),
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
  );

  const snapshot = await getPlayerSnapshot({ id: user.id, name: user.name });
  const earned = new Set(snapshot.badgeIds);
  const finishedChallenges = await countFinishedChallenges(user.id);

  const chess = snapshot.games.chess;
  const chessPlayed = chess?.played ?? 0;
  const chessWon = chess?.won ?? 0;
  const chessDrawn = chess?.drawn ?? 0;
  const chessLost = Math.max(0, chessPlayed - chessWon - chessDrawn);
  const checkers = snapshot.games.checkers;
  const checkersWon = checkers?.won ?? 0;
  const checkersLost = Math.max(
    0,
    (checkers?.played ?? 0) - checkersWon - (checkers?.drawn ?? 0)
  );
  const battleship = snapshot.games.battleship;
  const battleshipWon = battleship?.won ?? 0;
  const battleshipLost = Math.max(
    0,
    (battleship?.played ?? 0) - battleshipWon - (battleship?.drawn ?? 0)
  );
  const connect4 = snapshot.games.connect4;
  const connect4Played = connect4?.played ?? 0;
  const connect4Won = connect4?.won ?? 0;
  const connect4Drawn = connect4?.drawn ?? 0;
  const hustle = snapshot.games.hustle;
  const hustleWon = hustle?.won ?? 0;
  /* A Hustle Squares board always ends with a winner, so every other game is a loss. */
  const hustleLost = Math.max(0, (hustle?.played ?? 0) - hustleWon);
  const game2048 = snapshot.games["2048"];
  const best2048 = game2048?.bestScore ?? 0;
  const best2048Tile = game2048?.bestTile ?? 0;
  const played2048 = game2048?.played ?? 0;
  const cardWins = CARD_GAME_KEYS.reduce(
    (sum, key) => sum + (snapshot.games[key]?.won ?? 0),
    0
  );

  const shareText = `See my TryTools record: ${snapshot.currentStreak}-day streak, ${earned.size} of ${BADGES.length} badges, ${snapshot.toolsUsed} tools used.`;

  const joined = user.createdAt ? new Date(user.createdAt) : null;
  const joinedLabel =
    joined && !Number.isNaN(joined.getTime())
      ? joined.toLocaleDateString("en-US", { month: "long", year: "numeric" })
      : "—";

  return (
    <div className="mx-auto max-w-3xl px-5 py-10 sm:px-6">
      <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Account</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Your profile</h1>
      <p className="mt-1.5 max-w-xl text-sm text-slate-500">
        Keep your details and photo up to date. Your name and photo show in the account menu.
      </p>

      <div className="mt-7">
        <ProfileForm
          initial={{
            name: user.name,
            email: user.email,
            avatar: user.avatar,
            bio: user.bio,
            location: user.location,
            website: user.website,
            company: user.company,
            phone: user.phone,
          }}
        />
      </div>

      <CharacterPicker initial={user.characterId} />

      <div className="mt-6">
        <PublicProfileCard
          handle={user.handle}
          name={user.name}
          shareText={shareText}
          publicProfile={user.publicProfile}
          anonymousBoards={user.anonymousBoards}
          siteUrl={siteUrl}
        />
      </div>

      <section className="card mt-6 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Your games</h2>
            <p className="mt-1 max-w-xl text-xs leading-5 text-slate-500">
              Every finished chess, checkers, battleship, Connect Four or Hustle Squares game, 2048
              board and card deal joins this record while you are signed in. Wins, losses, draws and
              scores stay with your account.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/tools/chess" className="btn-secondary h-9 px-3 text-xs">
              Play chess
            </Link>
            <Link href="/play?game=checkers" className="btn-secondary h-9 px-3 text-xs">
              Play checkers
            </Link>
            <Link href="/play?game=battleship" className="btn-secondary h-9 px-3 text-xs">
              Play battleship
            </Link>
            <Link href="/play?game=connect4" className="btn-secondary h-9 px-3 text-xs">
              Play Connect Four
            </Link>
            <Link href="/play?game=hustle" className="btn-secondary h-9 px-3 text-xs">
              Play Hustle Squares
            </Link>
            <Link href="/tools/2048" className="btn-secondary h-9 px-3 text-xs">
              Play 2048
            </Link>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Chess won
            </dt>
            <dd className="mt-0.5 text-lg font-semibold text-slate-900">{chessWon}</dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Chess lost
            </dt>
            <dd className="mt-0.5 text-lg font-semibold text-slate-900">{chessLost}</dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Chess drawn
            </dt>
            <dd className="mt-0.5 text-lg font-semibold text-slate-900">{chessDrawn}</dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Checkers won
            </dt>
            <dd className="mt-0.5 text-lg font-semibold text-slate-900">
              {checkersWon}
              <span className="ml-1 text-[11px] font-medium text-slate-400">lost {checkersLost}</span>
            </dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Battleship won
            </dt>
            <dd className="mt-0.5 text-lg font-semibold text-slate-900">
              {battleshipWon}
              <span className="ml-1 text-[11px] font-medium text-slate-400">lost {battleshipLost}</span>
            </dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Connect Four played
            </dt>
            <dd className="mt-0.5 text-lg font-semibold text-slate-900">{connect4Played}</dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Connect Four won
            </dt>
            <dd className="mt-0.5 text-lg font-semibold text-slate-900">{connect4Won}</dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Connect Four drawn
            </dt>
            <dd className="mt-0.5 text-lg font-semibold text-slate-900">{connect4Drawn}</dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Hustle Squares won
            </dt>
            <dd className="mt-0.5 text-lg font-semibold text-slate-900">
              {hustleWon}
              <span className="ml-1 text-[11px] font-medium text-slate-400">lost {hustleLost}</span>
            </dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              2048 best score
            </dt>
            <dd className="mt-0.5 text-lg font-semibold text-slate-900">
              {best2048}{" "}
              {best2048Tile >= 2 && (
                <span className="ml-1 text-[11px] font-medium text-slate-400">
                  best tile {best2048Tile}
                </span>
              )}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              2048 played
            </dt>
            <dd className="mt-0.5 text-lg font-semibold text-slate-900">{played2048}</dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              On Hard
            </dt>
            <dd className="mt-0.5 text-lg font-semibold text-slate-900">
              {snapshot.chessHardWins}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Card wins
            </dt>
            <dd className="mt-0.5 text-lg font-semibold text-slate-900">{cardWins}</dd>
          </div>
        </dl>
      </section>

      <section className="card mt-6 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Target className="h-4 w-4 text-brand-500" aria-hidden="true" /> Weekly challenges
            </h2>
            <p className="mt-1 max-w-xl text-xs leading-5 text-slate-500">
              Join a challenge on the community page and mark each day you do it. Finished weeks
              stay on your record. Your days stay private.
            </p>
          </div>
          <Link href="/community" className="btn-secondary h-9 px-3 text-xs">
            Open community <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
        <p className="mt-4">
          <span className="text-2xl font-semibold text-slate-900">{finishedChallenges}</span>{" "}
          <span className="text-[12px] text-slate-500">
            weekly {finishedChallenges === 1 ? "challenge finished" : "challenges finished"}
          </span>
        </p>
      </section>

      <section id="badges" className="card mt-6 scroll-mt-24 p-6 sm:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Achievements</h2>
            <p className="mt-1 max-w-xl text-xs leading-5 text-slate-500">
              Earn a badge as you use the tools, keep your streak and win card deals.
            </p>
          </div>
          <p className="text-xs font-semibold text-slate-500">
            {earned.size} of {BADGES.length}
          </p>
        </div>

        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {BADGES.map((badge) => {
            const has = earned.has(badge.id);
            return (
              <li
                key={badge.id}
                title={badge.how}
                className={`flex items-start gap-3 rounded-xl border p-3 ${
                  has
                    ? "border-brand-100 bg-brand-50/50"
                    : "border-slate-200 bg-slate-50/60 text-slate-400"
                }`}
              >
                <span aria-hidden="true" className={`text-xl ${has ? "" : "opacity-40 grayscale"}`}>
                  {badge.icon}
                </span>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-semibold ${
                      has ? "text-slate-900" : "text-slate-500"
                    }`}
                  >
                    {badge.name}
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-4 text-slate-500">{badge.how}</p>
                </div>
                <span className="ml-auto shrink-0 text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
                  {has ? "Earned" : "Locked"}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Plan</p>
          <p className="mt-1 text-sm font-medium text-slate-800">{plans[user.plan].name}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Role</p>
          <p className="mt-1 text-sm font-medium text-slate-800">
            {user.role === "admin" ? "Administrator" : "Member"}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Member since
          </p>
          <p className="mt-1 text-sm font-medium text-slate-800">{joinedLabel}</p>
        </div>
      </div>
    </div>
  );
}
