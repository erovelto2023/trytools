import Notice from "@/components/reel-signal/Notice";
import SearchToolbar from "@/components/reel-signal/SearchToolbar";
import DataTable, { type GridColumn, type GridRow } from "@/components/reel-signal/DataTable";
import {
  hasYoutubeKey,
  publishCutoff,
  searchVideos,
  viewsPerDay,
  YoutubeError,
  type SearchOrder,
  type VideoLength,
  type YtVideo,
} from "@/lib/reel-signal/youtube";

export const metadata = { title: "Videos" };
export const dynamic = "force-dynamic";

const ORDERS: { value: SearchOrder; label: string }[] = [
  { value: "relevance", label: "Best match" },
  { value: "viewCount", label: "Most viewed" },
  { value: "date", label: "Newest" },
  { value: "rating", label: "Top rated" },
];

const LENGTHS: { value: VideoLength; label: string }[] = [
  { value: "any", label: "Any length" },
  { value: "short", label: "Under 4 min" },
  { value: "medium", label: "4–20 min" },
  { value: "long", label: "Over 20 min" },
];

const UPLOADS = [
  { value: "any", label: "Any time" },
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "year", label: "This year" },
];

const DEPTHS = [50, 100, 200, 500];

const columns: GridColumn[] = [
  { key: "thumbnail", label: "Thumbnail", type: "image" },
  { key: "title", label: "Title", type: "link", className: "block max-w-[420px] truncate" },
  { key: "project", label: "Project", type: "project", sortable: false, export: false },
  { key: "channel", label: "Channel", className: "block max-w-[180px] truncate" },
  { key: "views", label: "Views", type: "number", align: "right" },
  { key: "vpd", label: "Views/day", type: "number", align: "right" },
  { key: "likes", label: "Likes", type: "number", align: "right" },
  { key: "comments", label: "Comments", type: "number", align: "right" },
  { key: "duration", label: "Length", type: "duration", align: "right" },
  { key: "published", label: "Published", type: "date" },
  { key: "tags", label: "Tags", type: "number", align: "right" },
];

export default async function VideosPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    order?: string;
    length?: string;
    uploaded?: string;
    depth?: string;
  }>;
}) {
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 120);
  const order = ORDERS.some((option) => option.value === params.order)
    ? (params.order as SearchOrder)
    : "relevance";
  const length = LENGTHS.some((option) => option.value === params.length)
    ? (params.length as VideoLength)
    : "any";
  const uploaded = UPLOADS.some((option) => option.value === params.uploaded)
    ? (params.uploaded as string)
    : "any";
  const depth = DEPTHS.includes(Number(params.depth)) ? Number(params.depth) : 50;

  const days = uploaded === "week" ? 7 : uploaded === "month" ? 30 : uploaded === "year" ? 365 : 0;
  const publishedAfter = publishCutoff(days);

  let videos: YtVideo[] = [];
  let error: YoutubeError | null = null;

  if (query && hasYoutubeKey()) {
    try {
      videos = await searchVideos(query, {
        order,
        limit: depth,
        duration: length,
        publishedAfter,
      });
    } catch (cause) {
      if (cause instanceof YoutubeError) error = cause;
      else throw cause;
    }
  }

  const rows: GridRow[] = videos.map((video) => ({
    thumbnail: video.thumbnail,
    title: video.title,
    projectPayload: JSON.stringify({ kind: "video", videoId: video.id, title: video.title }),
    channel: video.channelTitle,
    views: video.views,
    vpd: viewsPerDay(video.views, video.publishedAt),
    likes: video.likes,
    comments: video.comments,
    duration: video.durationSeconds,
    published: video.publishedAt,
    tags: video.tags.length,
    href: `/reel-signal/video/${video.id}`,
  }));

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Videos</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-600">
        Compare up to 500 videos for a keyword. Filter by length and upload date, sort the table and
        export it to CSV.
      </p>

      <div className="mt-5">
        <SearchToolbar
          action="/reel-signal/videos"
          defaultValue={query}
          clearHref="/reel-signal/videos"
          extra={
            <>
              <select
                name="order"
                defaultValue={order}
                aria-label="Sort order"
                className="field h-11 w-auto"
              >
                {ORDERS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <select
                name="length"
                defaultValue={length}
                aria-label="Video length"
                className="field h-11 w-auto"
              >
                {LENGTHS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <select
                name="uploaded"
                defaultValue={uploaded}
                aria-label="Upload date"
                className="field h-11 w-auto"
              >
                {UPLOADS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <select
                name="depth"
                defaultValue={String(depth)}
                aria-label="Number of videos"
                className="field h-11 w-auto"
              >
                {DEPTHS.map((value) => (
                  <option key={value} value={value}>
                    Top {value}
                  </option>
                ))}
              </select>
            </>
          }
        />
      </div>

      {!hasYoutubeKey() && (
        <div className="mt-5">
          <Notice
            setup
            title="Connect the YouTube API"
            message="Add a YouTube Data API key to search videos."
          />
        </div>
      )}

      {error && (
        <div className="mt-5">
          <Notice title="YouTube did not answer" message={error.message} />
        </div>
      )}

      {query && !error && hasYoutubeKey() && (
        <>
          <p className="mt-3 text-xs text-slate-500">
            {videos.length} videos · each 50 videos uses 1 of 100 daily searches. Results are cached
            for 24 hours.
          </p>
          {depth === 500 && (
            <p className="mt-1 text-xs text-amber-700">
              Top 500 uses about 10 of the 100 daily searches. It runs once a day, then the cache
              serves it.
            </p>
          )}
          <div className="mt-5">
            <DataTable
              columns={columns}
              rows={rows}
              csvName="reel-signal-videos"
              filterPlaceholder="Filter videos…"
              initialSort="views"
              emptyText={`No videos found for “${query}”.`}
            />
          </div>
        </>
      )}

      {!query && (
        <p className="mt-4 text-sm text-slate-500">
          Type a keyword to load the video table. Try “budget gaming”, “meal prep” or “AI tools”.
        </p>
      )}
    </div>
  );
}
