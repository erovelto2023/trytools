import Link from "next/link";
import { ArrowRight, Hash, MessageCircle, Play, TrendingUp, Users } from "lucide-react";
import SearchToolbar from "@/components/reel-signal/SearchToolbar";
import Notice from "@/components/reel-signal/Notice";
import DataTable, { type GridColumn, type GridRow } from "@/components/reel-signal/DataTable";
import { getCurrentUser } from "@/lib/auth";
import { getSaves } from "@/lib/reel-signal/saves";
import { getTrending, hasYoutubeKey, YoutubeError, type YtVideo } from "@/lib/reel-signal/youtube";

export const metadata = { title: "Overview" };
export const dynamic = "force-dynamic";

const quick = [
  { href: "/reel-signal/keywords", label: "Keywords" },
  { href: "/reel-signal/videos", label: "Videos" },
  { href: "/reel-signal/channels", label: "Channels" },
  { href: "/reel-signal/trends", label: "Trending" },
  { href: "/reel-signal/comments", label: "Comments" },
  { href: "/reel-signal/saved", label: "Saved" },
];

const features = [
  {
    href: "/reel-signal/keywords",
    Icon: Hash,
    title: "Keyword ideas",
    text: "Tags, hashtags and repeated title words from up to 200 videos.",
  },
  {
    href: "/reel-signal/videos",
    Icon: Play,
    title: "Video search",
    text: "Filter by length, upload date and order. Compare views, likes and comments.",
  },
  {
    href: "/reel-signal/channels",
    Icon: Users,
    title: "Channel search",
    text: "Find the channels that rank for a topic and compare their size.",
  },
  {
    href: "/reel-signal/comments",
    Icon: MessageCircle,
    title: "Comment reader",
    text: "Read up to 500 top comments on any video and export them.",
  },
];

const columns: GridColumn[] = [
  { key: "title", label: "Title", type: "link", className: "block max-w-[460px] truncate" },
  { key: "project", label: "Project", type: "project", sortable: false, export: false },
  { key: "channel", label: "Channel", className: "block max-w-[200px] truncate" },
  { key: "views", label: "Views", type: "number", align: "right" },
  { key: "published", label: "Published", type: "date" },
];

export default async function ReelSignalPage() {
  const user = await getCurrentUser();
  const saves = user ? await getSaves(user.email) : [];

  let trending: YtVideo[] = [];
  let error: YoutubeError | null = null;

  if (hasYoutubeKey()) {
    try {
      trending = (await getTrending("US")).slice(0, 12);
    } catch (cause) {
      if (cause instanceof YoutubeError) error = cause;
      else throw cause;
    }
  }

  const rows: GridRow[] = trending.map((video) => ({
    title: video.title,
    projectPayload: JSON.stringify({ kind: "video", videoId: video.id, title: video.title }),
    channel: video.channelTitle,
    views: video.views,
    published: video.publishedAt,
    href: `/reel-signal/video/${video.id}`,
  }));

  return (
    <div>
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-linear-to-br from-brand-50 via-white to-brand-50 p-6 sm:p-10">
        <p className="text-xs font-semibold tracking-[0.18em] text-brand-600 uppercase">
          YouTube research · TryTools
        </p>
        <h1 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Find what works on YouTube before you record.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
          Search up to 500 videos with the official YouTube API. Compare views, find the keywords
          and hashtags in your niche, read the comments and export every table to CSV.
        </p>

        <div className="mt-6 max-w-3xl">
          <SearchToolbar
            action="/reel-signal/videos"
            placeholder="Search YouTube, for example “meal prep”"
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {quick.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="chip transition hover:border-brand-300 hover:text-brand-700"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </section>

      {user && saves.length > 0 && (
        <p className="mt-4 text-sm text-slate-600">
          You have {saves.length} saved {saves.length === 1 ? "item" : "items"}.{" "}
          <Link href="/reel-signal/saved" className="font-medium text-brand-600 hover:underline">
            Open your list
          </Link>
        </p>
      )}

      {!hasYoutubeKey() && (
        <div className="mt-6">
          <Notice
            setup
            title="Connect the YouTube API"
            message="ReelSignal makes live YouTube searches. It needs one API key before it can show data."
          />
        </div>
      )}

      {error && (
        <div className="mt-6">
          <Notice title="YouTube did not answer" message={error.message} />
        </div>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {features.map(({ href, Icon, title, text }) => (
          <Link key={href} href={href} className="card group p-4 transition hover:border-brand-300">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="mt-3 text-sm font-semibold text-slate-900">{title}</h2>
            <p className="mt-1 text-xs leading-5 text-slate-600">{text}</p>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand-600">
              Open
              <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>

      {trending.length > 0 && (
        <section className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                <TrendingUp className="h-4 w-4 text-brand-600" aria-hidden="true" />
                Trending in the United States
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                The latest videos from the YouTube trending chart.
              </p>
            </div>
            <Link href="/reel-signal/trends" className="btn-secondary h-9 px-3 text-xs">
              All countries
            </Link>
          </div>
          <div className="mt-3">
            <DataTable
              columns={columns}
              rows={rows}
              csvName="reel-signal-trending-us"
              filterPlaceholder="Filter trending…"
              initialSort="views"
              pageSize={10}
            />
          </div>
        </section>
      )}
    </div>
  );
}
