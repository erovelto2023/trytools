import Link from "next/link";
import Notice from "@/components/reel-signal/Notice";
import SearchToolbar from "@/components/reel-signal/SearchToolbar";
import DataTable, { type GridColumn, type GridRow } from "@/components/reel-signal/DataTable";
import {
  extractVideoId,
  formatCount,
  getComments,
  getVideo,
  hasYoutubeKey,
  YoutubeError,
  type YtComment,
  type YtVideo,
} from "@/lib/reel-signal/youtube";

export const metadata = { title: "Comments" };
export const dynamic = "force-dynamic";

const DEPTHS = [100, 300, 500];

const columns: GridColumn[] = [
  { key: "comment", label: "Comment", className: "max-w-[520px] line-clamp-2" },
  { key: "project", label: "Project", type: "project", sortable: false, export: false },
  { key: "author", label: "Author", className: "block max-w-[160px] truncate" },
  { key: "likes", label: "Likes", type: "number", align: "right" },
  { key: "published", label: "Published", type: "date" },
];

export default async function CommentsPage({
  searchParams,
}: {
  searchParams: Promise<{ v?: string; depth?: string }>;
}) {
  const params = await searchParams;
  const input = (params.v ?? "").trim().slice(0, 200);
  const depth = DEPTHS.includes(Number(params.depth)) ? Number(params.depth) : 100;
  const videoId = extractVideoId(input);

  let video: YtVideo | null = null;
  let comments: YtComment[] = [];
  let error: YoutubeError | null = null;

  if (input && videoId && hasYoutubeKey()) {
    try {
      [video, comments] = await Promise.all([getVideo(videoId), getComments(videoId, depth)]);
    } catch (cause) {
      if (cause instanceof YoutubeError) error = cause;
      else throw cause;
    }
  }

  const rows: GridRow[] = comments.map((comment) => ({
    comment: comment.text.replace(/\s+/g, " ").trim(),
    projectPayload: JSON.stringify({
      kind: "comment",
      videoId: video?.id ?? videoId ?? "",
      videoTitle: video?.title ?? "",
      commentId: comment.id,
      author: comment.author,
      text: comment.text.replace(/\s+/g, " ").trim(),
      likes: comment.likes,
      publishedAt: comment.publishedAt,
    }),
    author: comment.author,
    likes: comment.likes,
    published: comment.publishedAt,
  }));

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Comments</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-600">
        Read up to 500 top comments on a video, sort them by likes and export them to CSV.
      </p>

      <div className="mt-5">
        <SearchToolbar
          action="/reel-signal/comments"
          name="v"
          defaultValue={input}
          placeholder="https://youtube.com/watch?v=…"
          inputLabel="Video link or ID"
          submitLabel="Read comments"
          clearHref="/reel-signal/comments"
          extra={
            <select
              name="depth"
              defaultValue={String(depth)}
              aria-label="Number of comments"
              className="field h-11 w-auto"
            >
              {DEPTHS.map((value) => (
                <option key={value} value={value}>
                  {value} comments
                </option>
              ))}
            </select>
          }
        />
      </div>

      {input && !videoId && (
        <p className="mt-3 text-sm text-rose-600">
          That is not a YouTube video link. Paste a link with “watch?v=”, “youtu.be/” or “shorts/”.
        </p>
      )}

      {!hasYoutubeKey() && (
        <div className="mt-5">
          <Notice
            setup
            title="Connect the YouTube API"
            message="Add a YouTube Data API key to read comments."
          />
        </div>
      )}

      {error && (
        <div className="mt-5">
          <Notice title="YouTube did not answer" message={error.message} />
        </div>
      )}

      {video && !error && (
        <>
          <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={video.thumbnail}
              alt=""
              className="aspect-video w-28 shrink-0 rounded-lg border border-slate-200 object-cover"
            />
            <div className="min-w-0">
              <Link
                href={`/reel-signal/video/${video.id}`}
                className="line-clamp-2 text-sm font-semibold text-slate-900 hover:text-brand-700"
              >
                {video.title}
              </Link>
              <p className="mt-1 text-xs text-slate-500">
                {video.channelTitle} · {formatCount(video.views)} views ·{" "}
                {formatCount(video.comments)} comments
              </p>
            </div>
          </div>

          <div className="mt-5">
            <DataTable
              columns={columns}
              rows={rows}
              csvName="reel-signal-comments"
              filterPlaceholder="Filter comments…"
              initialSort="likes"
              emptyText="No comments returned. Comments may be turned off."
            />
          </div>
        </>
      )}

      {!input && (
        <p className="mt-4 text-sm text-slate-500">
          Paste a link to start. The table reads the top comments only.
        </p>
      )}
    </div>
  );
}
