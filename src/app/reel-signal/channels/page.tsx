import Notice from "@/components/reel-signal/Notice";
import SearchToolbar from "@/components/reel-signal/SearchToolbar";
import DataTable, { type GridColumn, type GridRow } from "@/components/reel-signal/DataTable";
import {
  hasYoutubeKey,
  searchChannels,
  YoutubeError,
  type YtChannel,
} from "@/lib/reel-signal/youtube";

export const metadata = { title: "Channels" };
export const dynamic = "force-dynamic";

const DEPTHS = [50, 100];

const columns: GridColumn[] = [
  { key: "channel", label: "Channel", type: "link", className: "block max-w-[220px] truncate" },
  { key: "project", label: "Project", type: "project", sortable: false, export: false },
  { key: "subscribers", label: "Subscribers", type: "number", align: "right" },
  { key: "videos", label: "Videos", type: "number", align: "right" },
  { key: "views", label: "Views", type: "number", align: "right" },
  { key: "description", label: "Description", className: "max-w-[360px] line-clamp-2" },
];

export default async function ChannelsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; depth?: string }>;
}) {
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 120);
  const depth = DEPTHS.includes(Number(params.depth)) ? Number(params.depth) : 50;

  let channels: YtChannel[] = [];
  let error: YoutubeError | null = null;

  if (query && hasYoutubeKey()) {
    try {
      channels = await searchChannels(query, depth);
    } catch (cause) {
      if (cause instanceof YoutubeError) error = cause;
      else throw cause;
    }
  }

  const rows: GridRow[] = channels.map((channel) => ({
    channel: channel.title,
    projectPayload: JSON.stringify({ kind: "channel", channelId: channel.id, title: channel.title }),
    subscribers: channel.subscribers,
    videos: channel.videos,
    views: channel.views,
    description: channel.description,
    href: `/reel-signal/channel/${channel.id}`,
  }));

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Channels</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-600">
        Find the channels that rank for a topic and compare their size.
      </p>

      <div className="mt-5">
        <SearchToolbar
          action="/reel-signal/channels"
          defaultValue={query}
          placeholder="Topic or creator name…"
          clearHref="/reel-signal/channels"
          extra={
            <select
              name="depth"
              defaultValue={String(depth)}
              aria-label="Number of channels"
              className="field h-11 w-auto"
            >
              {DEPTHS.map((value) => (
                <option key={value} value={value}>
                  Top {value} channels
                </option>
              ))}
            </select>
          }
        />
      </div>

      {!hasYoutubeKey() && (
        <div className="mt-5">
          <Notice
            setup
            title="Connect the YouTube API"
            message="Add a YouTube Data API key to search channels."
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
            {channels.length} channels · each 50 channels uses 1 of 100 daily searches.
          </p>
          <div className="mt-5">
            <DataTable
              columns={columns}
              rows={rows}
              csvName="reel-signal-channels"
              filterPlaceholder="Filter channels…"
              initialSort="subscribers"
              emptyText={`No channels found for “${query}”.`}
            />
          </div>
        </>
      )}

      {!query && (
        <p className="mt-4 text-sm text-slate-500">
          Type a topic to load the channel table. Try “cooking”, “tech reviews” or “fitness”.
        </p>
      )}
    </div>
  );
}
