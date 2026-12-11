import type { Metadata } from "next";
import Link from "next/link";
import { FileText, LogIn } from "lucide-react";
import BriefExport from "@/components/reel-signal/BriefExport";
import Notice from "@/components/reel-signal/Notice";
import { getCurrentUser } from "@/lib/auth";
import { buildBrief } from "@/lib/reel-signal/brief";
import { getSaves } from "@/lib/reel-signal/saves";
import {
  formatCount,
  formatDate,
  getVideo,
  hasYoutubeKey,
  type YtVideo,
} from "@/lib/reel-signal/youtube";

export const metadata: Metadata = { title: "Brief" };
export const dynamic = "force-dynamic";

const LIMIT = 12;

const FIELDS = ["Audience", "Angle", "Promise", "Hook", "Examples", "Counterpoint", "Call to action"];

const CHECKS = [
  "Every claim has a source link",
  "Numbers match the date on the source video",
  "Quotes are short and credited",
  "The script is your own words, not a copy",
];

export default async function BriefPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="card mx-auto max-w-xl p-8 text-center">
        <FileText className="mx-auto h-6 w-6 text-slate-500" aria-hidden="true" />
        <h1 className="mt-3 text-xl font-semibold text-slate-900">Sign in to build a brief</h1>
        <p className="mt-1 text-sm text-slate-600">
          A brief is built from the videos you save. Saved videos stay with your TryTools account.
        </p>
        <Link href="/login?next=/reel-signal/brief" className="btn-primary mt-4">
          <LogIn className="h-4 w-4" aria-hidden="true" />
          Sign in
        </Link>
      </div>
    );
  }

  const saved = (await getSaves(user.email))
    .filter((item) => item.kind === "video")
    .slice(0, LIMIT);

  if (saved.length === 0) {
    return (
      <div className="card mx-auto max-w-xl p-8 text-center">
        <FileText className="mx-auto h-6 w-6 text-slate-500" aria-hidden="true" />
        <h1 className="mt-3 text-xl font-semibold text-slate-900">Save videos first</h1>
        <p className="mt-1 text-sm text-slate-600">
          A brief uses up to {LIMIT} saved videos as sources. Save a few videos, then come back.
        </p>
        <Link href="/reel-signal/videos" className="btn-primary mt-4">
          Search YouTube
        </Link>
      </div>
    );
  }

  if (!hasYoutubeKey()) {
    return (
      <Notice
        setup
        title="Connect the YouTube API"
        message="Add a YouTube Data API key to load the saved videos for a brief."
      />
    );
  }

  const videos = (
    await Promise.all(saved.map((item) => getVideo(item.youtubeId).catch(() => null)))
  ).filter((video): video is YtVideo => Boolean(video));

  if (videos.length === 0) {
    return (
      <Notice
        title="No sources loaded"
        message="YouTube did not return the saved videos. Try again in a moment."
      />
    );
  }

  const brief = buildBrief(videos);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Research brief</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            {brief.sources.length} saved {brief.sources.length === 1 ? "video" : "videos"} as sources.
            Fill the worksheet, then export the brief.
          </p>
        </div>
        <BriefExport markdown={brief.markdown} />
      </div>

      <section className="mt-6">
        <h2 className="text-sm font-semibold text-slate-900">Sources</h2>
        <div className="card mt-2 divide-y divide-slate-100 overflow-hidden">
          {brief.sources.map((source) => (
            <div key={source.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 p-3">
              <Link
                href={`/reel-signal/video/${source.id}`}
                className="min-w-0 flex-1 truncate text-sm font-semibold text-brand-700 hover:underline"
              >
                {source.title}
              </Link>
              <span className="text-xs text-slate-500">{source.channel}</span>
              <span className="text-xs text-slate-500">
                {formatCount(source.views)} views · {formatCount(source.viewsPerDay)}/day ·{" "}
                {formatDate(source.publishedAt)}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="card p-4">
          <h2 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            What the sources show
          </h2>
          <p className="mt-2 text-xs font-semibold text-slate-700">Top tags</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {brief.topics.length > 0 ? (
              brief.topics.map((topic) => (
                <span key={topic} className="chip px-2 py-0.5 text-[11px]">
                  {topic}
                </span>
              ))
            ) : (
              <span className="text-xs text-slate-500">No tags in this set.</span>
            )}
          </div>
          <p className="mt-3 text-xs font-semibold text-slate-700">Repeated title phrases</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {brief.phrases.length > 0 ? (
              brief.phrases.map((phrase) => (
                <span key={phrase} className="chip px-2 py-0.5 text-[11px]">
                  {phrase}
                </span>
              ))
            ) : (
              <span className="text-xs text-slate-500">No repeated phrases in this set.</span>
            )}
          </div>
        </div>

        <div className="card p-4">
          <h2 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Questions to answer
          </h2>
          {brief.questions.length > 0 ? (
            <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
              {brief.questions.map((question) => (
                <li key={question} className="flex gap-2">
                  <span className="text-slate-400">→</span>
                  <span>{question}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-slate-500">
              No source title asks a question. Add the questions your audience asks.
            </p>
          )}
        </div>
      </section>

      <section className="mt-6">
        <h2 className="text-sm font-semibold text-slate-900">Worksheet</h2>
        <div className="card mt-2 grid gap-4 p-4 sm:grid-cols-2">
          {FIELDS.map((field) => (
            <div key={field}>
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{field}</p>
              <div className="mt-2 h-8 border-b border-dashed border-slate-300" />
            </div>
          ))}
          <div className="sm:col-span-2">
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Outline</p>
            {[1, 2, 3].map((line) => (
              <div key={line} className="mt-2 flex items-center gap-2">
                <span className="text-xs text-slate-400">{line}.</span>
                <div className="h-7 flex-1 border-b border-dashed border-slate-300" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="card p-4">
          <h2 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Fact-check checklist
          </h2>
          <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
            {CHECKS.map((check) => (
              <li key={check} className="flex items-start gap-2">
                <span className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border border-slate-300" />
                {check}
              </li>
            ))}
          </ul>
        </div>

        <div className="card p-4">
          <h2 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Data notes
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Views, likes and comments are public. Impressions, click-through rate, watch time and
            revenue are not public. Views per day is the total views divided by the days since
            publish.
          </p>
        </div>
      </section>
    </div>
  );
}
