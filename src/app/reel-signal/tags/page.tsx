import SearchToolbar from "@/components/reel-signal/SearchToolbar";
import Notice from "@/components/reel-signal/Notice";
import { VideoRow } from "@/components/reel-signal/VideoCard";
import {
  formatCount,
  hasYoutubeKey,
  searchVideos,
  tagStats,
  YoutubeError,
  type TagStat,
  type YtVideo,
} from "@/lib/reel-signal/youtube";

export const metadata = { title: "Tag finder" };
export const dynamic = "force-dynamic";

export default async function TagsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 120);

  let videos: YtVideo[] = [];
  let tags: TagStat[] = [];
  let error: YoutubeError | null = null;

  if (query && hasYoutubeKey()) {
    try {
      videos = await searchVideos(query);
      tags = tagStats(videos);
    } catch (cause) {
      if (cause instanceof YoutubeError) error = cause;
      else throw cause;
    }
  }

  const max = tags[0]?.count ?? 1;

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Tag finder</h1>
      <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">
        Enter a topic. ReelSignal reads the tags on the top 50 videos and shows the tags that
        repeat most, with the total views they reach.
      </p>

      <div className="mt-5 max-w-2xl">
        <SearchToolbar
          action="/reel-signal/tags"
          defaultValue={query}
          placeholder="Topic, for example “air fryer recipes”"
          clearHref="/reel-signal/tags"
        />
      </div>

      {!hasYoutubeKey() && (
        <div className="mt-8">
          <Notice
            setup
            title="Connect the YouTube API"
            message="Add a YouTube Data API key to analyse tags."
          />
        </div>
      )}

      {error && (
        <div className="mt-8">
          <Notice title="YouTube did not answer" message={error.message} />
        </div>
      )}

      {query && !error && hasYoutubeKey() && (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
          <div>
            <div className="flex items-end justify-between gap-3">
              <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
                Top tags for “{query}”
              </h2>
              <span className="text-[11px] text-slate-500">{videos.length} videos read</span>
            </div>

            {tags.length > 0 ? (
              <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="grid grid-cols-[1fr_64px_84px] gap-3 border-b border-slate-200 px-4 py-2.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <span>Tag</span>
                  <span className="text-right">Videos</span>
                  <span className="text-right">Views</span>
                </div>
                <ul className="divide-y divide-slate-100">
                  {tags.map((tag, index) => (
                    <li
                      key={tag.tag}
                      className="grid grid-cols-[1fr_64px_84px] items-center gap-3 px-4 py-2.5"
                    >
                      <span className="min-w-0">
                        <span className="truncate text-[13px] font-medium text-slate-800">
                          {index + 1}. {tag.tag}
                        </span>
                        <span className="mt-1 block h-1 overflow-hidden rounded-full bg-slate-100">
                          <span
                            className="block h-full rounded-full bg-brand-400"
                            style={{ width: `${Math.max(4, Math.round((tag.count / max) * 100))}%` }}
                          />
                        </span>
                      </span>
                      <span className="text-right text-[12px] text-slate-600">{tag.count}</span>
                      <span className="text-right text-[12px] text-slate-600">
                        {formatCount(tag.views)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-10 text-center">
                <p className="text-sm font-medium text-slate-800">No tags found.</p>
                <p className="mt-1 text-sm text-slate-500">
                  The top videos for this topic either use no tags or hide them.
                </p>
              </div>
            )}
          </div>

          <aside>
            <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
              Videos read
            </h2>
            <div className="mt-3 space-y-1 rounded-2xl border border-slate-200 bg-white p-2">
              {videos.slice(0, 10).map((video) => (
                <VideoRow key={video.id} video={video} />
              ))}
            </div>
          </aside>
        </div>
      )}

      {!query && (
        <p className="mt-8 text-sm text-slate-500">
          Try a niche you want to enter. The tag list shows what the current leaders think matters.
        </p>
      )}
    </div>
  );
}
