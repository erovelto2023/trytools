import SearchToolbar from "@/components/reel-signal/SearchToolbar";
import Notice from "@/components/reel-signal/Notice";
import { VideoRow } from "@/components/reel-signal/VideoCard";
import {
  hasYoutubeKey,
  searchVideos,
  titleStats,
  YoutubeError,
  type WordStat,
  type YtVideo,
} from "@/lib/reel-signal/youtube";

export const metadata = { title: "Title words" };
export const dynamic = "force-dynamic";

export default async function TitlesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 120);

  let videos: YtVideo[] = [];
  let phrases: WordStat[] = [];
  let error: YoutubeError | null = null;

  if (query && hasYoutubeKey()) {
    try {
      videos = await searchVideos(query);
      phrases = titleStats(videos);
    } catch (cause) {
      if (cause instanceof YoutubeError) error = cause;
      else throw cause;
    }
  }

  const max = phrases[0]?.count ?? 1;

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Title words</h1>
      <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">
        Enter a topic. ReelSignal compares the titles of the top 50 videos and counts the two- and
        three-word phrases they share.
      </p>

      <div className="mt-5 max-w-2xl">
        <SearchToolbar
          action="/reel-signal/titles"
          defaultValue={query}
          placeholder="Topic, for example “home gym”"
          clearHref="/reel-signal/titles"
        />
      </div>

      {!hasYoutubeKey() && (
        <div className="mt-8">
          <Notice
            setup
            title="Connect the YouTube API"
            message="Add a YouTube Data API key to analyse titles."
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
                Shared phrases for “{query}”
              </h2>
              <span className="text-[11px] text-slate-500">{videos.length} titles read</span>
            </div>

            {phrases.length > 0 ? (
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {phrases.map((phrase) => (
                  <li
                    key={phrase.phrase}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="truncate text-[13px] font-medium text-slate-800">
                        {phrase.phrase}
                      </span>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                        {phrase.count}×
                      </span>
                    </div>
                    <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-slate-100">
                      <span
                        className="block h-full rounded-full bg-brand-400"
                        style={{ width: `${Math.max(4, Math.round((phrase.count / max) * 100))}%` }}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-10 text-center">
                <p className="text-sm font-medium text-slate-800">No shared phrases.</p>
                <p className="mt-1 text-sm text-slate-500">
                  These titles have little in common. Try a broader topic.
                </p>
              </div>
            )}
          </div>

          <aside>
            <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
              Titles read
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
          Common phrases are a quick signal of what viewers already expect in a title.
        </p>
      )}
    </div>
  );
}
