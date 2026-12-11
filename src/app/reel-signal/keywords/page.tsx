import Notice from "@/components/reel-signal/Notice";
import SearchToolbar from "@/components/reel-signal/SearchToolbar";
import DataTable, { type GridColumn, type GridRow } from "@/components/reel-signal/DataTable";
import {
  hashtagStats,
  hasYoutubeKey,
  keywordStats,
  searchVideos,
  YoutubeError,
  type HashtagRow,
  type KeywordRow,
  type YtVideo,
} from "@/lib/reel-signal/youtube";
import { REGIONS, regionCode, regionName } from "@/lib/reel-signal/regions";

export const metadata = { title: "Keywords" };
export const dynamic = "force-dynamic";

const DEPTHS = [50, 100, 200];

const keywordColumns: GridColumn[] = [
  { key: "keyword", label: "Keyword", className: "block max-w-[420px] truncate" },
  { key: "project", label: "Project", type: "project", sortable: false, export: false },
  { key: "words", label: "Words", type: "number", align: "right" },
  { key: "chars", label: "Characters", type: "number", align: "right" },
  { key: "videos", label: "Videos", type: "number", align: "right" },
  { key: "views", label: "Views", type: "number", align: "right" },
];

const hashtagColumns: GridColumn[] = [
  { key: "hashtag", label: "Hashtag", className: "block max-w-[280px] truncate" },
  { key: "project", label: "Project", type: "project", sortable: false, export: false },
  { key: "videos", label: "Videos", type: "number", align: "right" },
  { key: "views", label: "Views", type: "number", align: "right" },
];

export default async function KeywordsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; region?: string; depth?: string }>;
}) {
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 120);
  const region = regionCode(params.region);
  const depth = DEPTHS.includes(Number(params.depth)) ? Number(params.depth) : 50;

  let keywords: KeywordRow[] = [];
  let hashtags: HashtagRow[] = [];
  let videos: YtVideo[] = [];
  let error: YoutubeError | null = null;

  if (query && hasYoutubeKey()) {
    try {
      videos = await searchVideos(query, { region, limit: depth });
      keywords = keywordStats(videos);
      hashtags = hashtagStats(videos);
    } catch (cause) {
      if (cause instanceof YoutubeError) error = cause;
      else throw cause;
    }
  }

  const keywordRows: GridRow[] = keywords.map((keyword) => ({
    keyword: keyword.keyword,
    projectPayload: JSON.stringify({
      kind: "keyword",
      keyword: keyword.keyword,
      videos: keyword.videos,
      views: keyword.views,
    }),
    words: keyword.words,
    chars: keyword.chars,
    videos: keyword.videos,
    views: keyword.views,
  }));

  const hashtagRows: GridRow[] = hashtags.map((tag) => ({
    hashtag: tag.hashtag,
    projectPayload: JSON.stringify({
      kind: "keyword",
      keyword: `#${tag.hashtag}`,
      videos: tag.videos,
      views: tag.views,
    }),
    videos: tag.videos,
    views: tag.views,
  }));

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Keywords</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-600">
        Build a keyword table from the tags and titles of the top videos for a seed. Read up to 200
        videos to find more keywords.
      </p>

      <div className="mt-5">
        <SearchToolbar
          action="/reel-signal/keywords"
          defaultValue={query}
          placeholder="Seed keyword, for example “meal prep”"
          clearHref="/reel-signal/keywords"
          extra={
            <>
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
              <select
                name="depth"
                defaultValue={String(depth)}
                aria-label="Number of videos"
                className="field h-11 w-auto"
              >
                {DEPTHS.map((value) => (
                  <option key={value} value={value}>
                    Top {value} videos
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
            message="Add a YouTube Data API key to build a keyword table."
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
            {videos.length} videos for “{query}” · {regionName(region)} · each 50 videos uses 1 of
            100 daily searches. YouTube does not publish search volume, so Views shows the reach of
            the videos that use each keyword.
          </p>

          <div className="mt-5">
            <DataTable
              columns={keywordColumns}
              rows={keywordRows}
              csvName={`reel-signal-keywords-${query.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`}
              filterPlaceholder="Filter keywords…"
              initialSort="videos"
              emptyText="No keywords found. The top videos may not use tags or shared title words."
            />
          </div>

          {hashtagRows.length > 0 && (
            <section className="mt-8">
              <h2 className="text-base font-semibold text-slate-900">Hashtags</h2>
              <p className="mt-1 text-sm text-slate-600">
                Hashtags used in the titles and descriptions of the same videos.
              </p>
              <div className="mt-3">
                <DataTable
                  columns={hashtagColumns}
                  rows={hashtagRows}
                  csvName="reel-signal-hashtags"
                  filterPlaceholder="Filter hashtags…"
                  initialSort="videos"
                  emptyText="No hashtags found in these videos."
                />
              </div>
            </section>
          )}
        </>
      )}

      {!query && (
        <p className="mt-4 text-sm text-slate-500">
          Type a seed that matches your niche. Each keyword row counts the videos that use it.
        </p>
      )}
    </div>
  );
}
