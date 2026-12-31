import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, CalendarDays, Globe2, MapPin } from "lucide-react";
import { dbConnect } from "@/lib/mongodb";
import { User } from "@/lib/models";
import { plans } from "@/lib/plans";
import { BADGES, CARD_GAME_KEYS } from "@/lib/badges";
import { getPlayerSnapshot } from "@/lib/player-stats";
import { formatTime } from "@/lib/solitaire/format";
import { countFinishedChallenges } from "@/lib/community-db";

export const dynamic = "force-dynamic";

const HANDLE = /^[a-z0-9][a-z0-9_-]{2,29}$/;

const GAME_LABEL: Record<string, string> = {
  solitaire: "Solitaire",
  spider: "Spider",
  freecell: "FreeCell",
  pyramid: "Pyramid",
  chess: "Chess",
};

/** Only http and https links are safe to follow from a public page. */
function safeWebsite(value: string): string {
  const text = value.trim();
  if (!text) return "";
  const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    return url.toString();
  } catch {
    return "";
  }
}

function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

async function loadProfile(handle: string) {
  const clean = String(handle ?? "").trim().toLowerCase();
  if (!HANDLE.test(clean)) return null;

  await dbConnect();
  const record = await User.findOne({ handle: clean, publicProfile: true }).lean();
  if (!record || record.suspended) return null;

  const planName =
    record.plan !== "free" && record.planStatus === "active" ? plans[record.plan].name : "";

  return {
    id: String(record._id),
    name: record.name,
    avatar: record.avatar ?? "",
    bio: record.bio ?? "",
    location: record.location ?? "",
    company: record.company ?? "",
    website: safeWebsite(record.website ?? ""),
    planName,
    joined: record.createdAt ?? null,
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string }>;
}): Promise<Metadata> {
  const { handle } = await params;
  const profile = await loadProfile(handle);
  if (!profile) return { title: "Profile not found", robots: { index: false } };

  const description = (profile.bio || `${profile.name} plays games and uses tools on TryTools.`)
    .replace(/\s+/g, " ")
    .slice(0, 160);

  return {
    title: profile.name,
    description,
    robots: { index: true, follow: true },
    openGraph: {
      title: `${profile.name} on TryTools`,
      description,
      ...(profile.avatar.startsWith("https://") ? { images: [{ url: profile.avatar }] } : {}),
    },
  };
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const profile = await loadProfile(handle);
  if (!profile) notFound();

  const snapshot = await getPlayerSnapshot({ id: profile.id, name: profile.name });
  const earned = new Set(snapshot.badgeIds);
  const finishedChallenges = await countFinishedChallenges(profile.id);
  /* Chess has its own line, so this total counts the four card games only. */
  const cardWins = CARD_GAME_KEYS.reduce(
    (sum, key) => sum + (snapshot.games[key]?.won ?? 0),
    0
  );
  const chess = snapshot.games.chess;
  const chessPlayed = chess?.played ?? 0;
  const chessWon = chess?.won ?? 0;
  const chessDrawn = chess?.drawn ?? 0;
  const bests = Object.entries(snapshot.games).filter(
    ([, record]) => record && record.bestTimeMs !== null
  );

  const joinedLabel = profile.joined
    ? new Date(profile.joined).toLocaleDateString("en-GB", { month: "long", year: "numeric" })
    : "";
  const initial = profile.name.trim().charAt(0).toUpperCase() || "?";

  return (
    <div className="mx-auto max-w-3xl px-5 py-10 sm:px-6">
      <Link
        href="/tools"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> All tools
      </Link>

      <section className="card mt-4 p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-5">
          {profile.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.avatar}
              alt={`${profile.name} profile photo`}
              className="h-20 w-20 rounded-2xl object-cover ring-1 ring-slate-200"
            />
          ) : (
            <span className="grid h-20 w-20 place-items-center rounded-2xl bg-brand-100 text-2xl font-semibold text-brand-700 ring-1 ring-brand-200">
              {initial}
            </span>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                {profile.name}
              </h1>
              {profile.planName && (
                <span className="rounded-full border border-brand-200 bg-brand-50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-brand-700 uppercase">
                  {profile.planName} member
                </span>
              )}
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-slate-500">
              {profile.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {profile.location}
                </span>
              )}
              {profile.company && (
                <span className="inline-flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" /> {profile.company}
                </span>
              )}
              {profile.website && (
                <a
                  href={profile.website}
                  target="_blank"
                  rel="nofollow noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"
                >
                  <Globe2 className="h-3.5 w-3.5" aria-hidden="true" /> {hostOf(profile.website)}
                </a>
              )}
              {joinedLabel && (
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" /> Joined {joinedLabel}
                </span>
              )}
            </div>
          </div>
        </div>

        {profile.bio && (
          <p className="mt-5 max-w-2xl text-sm leading-6 whitespace-pre-line text-slate-600">
            {profile.bio}
          </p>
        )}
      </section>

      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        <div className="card p-4">
          <p className="text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
            Streak
          </p>
          <p className="mt-1 text-xl font-semibold text-slate-900">{snapshot.currentStreak}</p>
          <p className="text-[11px] text-slate-400">
            {snapshot.currentStreak === 1 ? "day" : "days"} in a row
          </p>
        </div>
        <div className="card p-4">
          <p className="text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
            Active days
          </p>
          <p className="mt-1 text-xl font-semibold text-slate-900">{snapshot.daysUsed}</p>
          <p className="text-[11px] text-slate-400">total</p>
        </div>
        <div className="card p-4">
          <p className="text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
            Tools used
          </p>
          <p className="mt-1 text-xl font-semibold text-slate-900">{snapshot.toolsUsed}</p>
          <p className="text-[11px] text-slate-400">different tools</p>
        </div>
        <div className="card p-4">
          <p className="text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
            Card wins
          </p>
          <p className="mt-1 text-xl font-semibold text-slate-900">{cardWins}</p>
          <p className="text-[11px] text-slate-400">deals won</p>
        </div>
      </div>

      {chessPlayed > 0 && (
        <section className="card mt-4 p-5">
          <h2 className="text-sm font-semibold text-slate-800">Chess</h2>
          <p className="mt-1 text-[12.5px] text-slate-600">
            Won {chessWon} · Lost {Math.max(0, chessPlayed - chessWon - chessDrawn)} · Drawn{" "}
            {chessDrawn} · Played {chessPlayed}
            {snapshot.chessHardWins > 0 && ` · ${snapshot.chessHardWins} on Hard`}
          </p>
        </section>
      )}

      {bests.length > 0 && (
        <section className="card mt-4 p-5">
          <h2 className="text-sm font-semibold text-slate-800">Best times</h2>
          <ul className="mt-2 grid gap-1.5 text-[12.5px] text-slate-600 sm:grid-cols-2">
            {bests.map(([game, record]) => (
              <li key={game} className="flex items-baseline justify-between gap-4">
                <span>{GAME_LABEL[game] ?? game}</span>
                <span className="font-semibold text-slate-800">
                  {formatTime(record.bestTimeMs ?? 0)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {finishedChallenges > 0 && (
        <section className="card mt-4 p-5">
          <h2 className="text-sm font-semibold text-slate-800">Weekly challenges</h2>
          <p className="mt-1 text-[12.5px] text-slate-600">
            Finished {finishedChallenges} weekly{" "}
            {finishedChallenges === 1 ? "challenge" : "challenges"} on the community page.
          </p>
        </section>
      )}

      <section className="card mt-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-800">Badges</h2>
          <p className="text-[11px] font-semibold text-slate-400">
            {earned.size} of {BADGES.length}
          </p>
        </div>

        {earned.size === 0 ? (
          <p className="mt-2 text-[13px] leading-6 text-slate-500">
            No badges yet. A badge is earned by using tools, keeping a streak and winning card
            deals.
          </p>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {BADGES.filter((badge) => earned.has(badge.id)).map((badge) => (
              <li
                key={badge.id}
                className="flex items-start gap-3 rounded-xl border border-brand-100 bg-brand-50/50 p-3"
              >
                <span aria-hidden="true" className="text-xl">
                  {badge.icon}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{badge.name}</p>
                  <p className="mt-0.5 text-[11.5px] leading-4 text-slate-500">{badge.how}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mt-6 text-center text-xs text-slate-400">
        Play, compare and earn your own badges on{" "}
        <Link href="/tools" className="font-medium text-brand-600 hover:underline">
          TryTools
        </Link>
        .
      </p>
    </div>
  );
}
