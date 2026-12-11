import { TrendingUp } from "lucide-react";
import Notice from "@/components/reel-signal/Notice";
import DataTable, { type GridColumn, type GridRow } from "@/components/reel-signal/DataTable";
import { getTrending, hasYoutubeKey, YoutubeError, type YtVideo } from "@/lib/reel-signal/youtube";
import { REGIONS, regionCode, regionName } from "@/lib/reel-signal/regions";

export const metadata = { title: "Trending" };
export const dynamic = "force-dynamic";

const columns: GridColumn[] = [
  { key: "title", label: "Title", type: "link", className: "block max-w-[460px] truncate" },
  { key: "channel", label: "Channel", className: "block max-w-[180px] truncate" },
  { key: "views", label: "Views", type: "number", align: "right" },
  { key: "likes", label: "Likes", type: "number", align: "right" },
  { key: "published", label: "Published", type: "date" },
  { key: "duration", label: "Length", type: "duration", align: "right" },
];

export default async function TrendsPage({
  searchParams,
}: {
  searchParams: Promise<{ region?: string }>;
}) {
  const params = await searchParams;
  const region = regionCode(params.region);

  let videos: YtVideo[] = [];
  let error: YoutubeError | null = null;

  if (hasYoutubeKey()) {
    try {
      videos = await getTrending(region);
    } catch (cause) {
      if (cause instanceof YoutubeError) error = cause;
      else throw cause;
    }
  }

  const rows: GridRow[] = videos.map((video) => ({
    title: video.title,
    channel: video.channelTitle,
    views: video.views,
    likes: video.likes,
    published: video.publishedAt,
    duration: video.durationSeconds,
    href: `/reel-signal/video/${video.id}`,
  }));

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Trending</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-600">
        What YouTube promotes in each country right now. The chart holds up to 50 videos and
        refreshes about once an hour.
      </p>

      <form
        action="/reel-signal/trends"
        className="mt-5 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs"
      >
        <select
          name="region"
          defaultValue={region}
          aria-label="Country"
          className="field h-11 w-auto"
        >
          {REGIONS.map((entry) => (
            <option key={entry.code} value={entry.code}>
              {entry.label}
            </option>
          ))}
        </select>
        <button type="submit" className="btn-primary h-11">
          <TrendingUp className="h-4 w-4" aria-hidden="true" />
          Show trending
        </button>
      </form>

      {!hasYoutubeKey() && (
        <div className="mt-5">
          <Notice
            setup
            title="Connect the YouTube API"
            message="Add a YouTube Data API key to see trending videos."
          />
        </div>
      )}

      {error && (
        <div className="mt-5">
          <Notice title="YouTube did not answer" message={error.message} />
        </div>
      )}

      {videos.length > 0 && (
        <>
          <p className="mt-3 text-xs text-slate-500">
            {regionName(region)} · top {videos.length}
          </p>
          <div className="mt-5">
            <DataTable
              columns={columns}
              rows={rows}
              csvName={`reel-signal-trending-${region.toLowerCase()}`}
              filterPlaceholder="Filter trending videos…"
              initialSort="views"
            />
          </div>
        </>
      )}
    </div>
  );
}
