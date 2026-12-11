import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import Notice from "@/components/reel-signal/Notice";
import SaveButton from "@/components/reel-signal/SaveButton";
import DataTable, { type GridColumn, type GridRow } from "@/components/reel-signal/DataTable";
import { getCurrentUser } from "@/lib/auth";
import { isSaved } from "@/lib/reel-signal/saves";
import { formatCount, getChannel, hasYoutubeKey, YoutubeError } from "@/lib/reel-signal/youtube";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (!hasYoutubeKey()) return { title: "Channel" };
  try {
    const data = await getChannel(id);
    return { title: data?.channel.title ?? "Channel" };
  } catch {
    return { title: "Channel" };
  }
}

const columns: GridColumn[] = [
  { key: "thumbnail", label: "Thumbnail", type: "image" },
  { key: "title", label: "Title", type: "link", className: "block max-w-[380px] truncate" },
  { key: "project", label: "Project", type: "project", sortable: false, export: false },
  { key: "views", label: "Views", type: "number", align: "right" },
  { key: "likes", label: "Likes", type: "number", align: "right" },
  { key: "duration", label: "Length", type: "duration", align: "right" },
  { key: "published", label: "Published", type: "date" },
];

export default async function ChannelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  if (!hasYoutubeKey()) {
    return (
      <Notice
        setup
        title="Connect the YouTube API"
        message="Add a YouTube Data API key to open channel details."
      />
    );
  }

  let data;
  try {
    data = await getChannel(id);
  } catch (cause) {
    if (cause instanceof YoutubeError) {
      return <Notice title="YouTube did not answer" message={cause.message} />;
    }
    throw cause;
  }

  if (!data) notFound();

  const { channel, videos } = data;
  const user = await getCurrentUser();
  const saved = user ? await isSaved(user.email, "channel", channel.id) : false;

  const rows: GridRow[] = videos.map((video) => ({
    thumbnail: video.thumbnail,
    title: video.title,
    projectPayload: JSON.stringify({ kind: "video", videoId: video.id, title: video.title }),
    views: video.views,
    likes: video.likes,
    duration: video.durationSeconds,
    published: video.publishedAt,
    href: `/reel-signal/video/${video.id}`,
  }));

  return (
    <div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
        {channel.banner ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={channel.banner} alt="" className="h-28 w-full object-cover sm:h-36" />
        ) : (
          <div className="h-24 w-full bg-linear-to-r from-slate-800 to-slate-600 sm:h-28" />
        )}
      </div>

      <div className="-mt-8 flex flex-wrap items-end gap-3 px-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={channel.thumbnail}
          alt=""
          className="h-16 w-16 rounded-full border-4 border-white bg-white object-cover"
        />
        <div className="min-w-0 flex-1 pb-1">
          <h1 className="truncate text-2xl font-semibold tracking-tight text-slate-900">
            {channel.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {formatCount(channel.subscribers)} subscribers · {formatCount(channel.videos)} videos ·{" "}
            {formatCount(channel.views)} views
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 pb-1">
          <SaveButton
            kind="channel"
            youtubeId={channel.id}
            title={channel.title}
            subtitle={`${formatCount(channel.subscribers)} subscribers`}
            thumbnail={channel.thumbnail}
            initialSaved={saved}
            signedIn={Boolean(user)}
            next={`/reel-signal/channel/${channel.id}`}
          />
          <a
            href={`https://www.youtube.com/channel/${channel.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            YouTube
          </a>
        </div>
      </div>

      {channel.description && (
        <p className="mt-4 max-w-3xl text-sm leading-6 text-slate-600">{channel.description}</p>
      )}

      <h2 className="mt-8 text-base font-semibold text-slate-900">Latest uploads</h2>
      {videos.length > 0 ? (
        <div className="mt-3">
          <DataTable
            columns={columns}
            rows={rows}
            csvName="reel-signal-channel-uploads"
            filterPlaceholder="Filter uploads…"
            initialSort="published"
          />
        </div>
      ) : (
        <p className="mt-2 text-sm text-slate-500">This channel has no public uploads.</p>
      )}
    </div>
  );
}
