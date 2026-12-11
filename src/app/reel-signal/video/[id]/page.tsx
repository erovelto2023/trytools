import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Eye, MessageCircle, ThumbsUp } from "lucide-react";
import Notice from "@/components/reel-signal/Notice";
import SaveButton from "@/components/reel-signal/SaveButton";
import { getCurrentUser } from "@/lib/auth";
import { isSaved } from "@/lib/reel-signal/saves";
import {
  channelBaseline,
  daysSince,
  formatCount,
  formatDate,
  getVideo,
  hasYoutubeKey,
  viewsPerDay,
  YoutubeError,
} from "@/lib/reel-signal/youtube";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (!hasYoutubeKey()) return { title: "Video" };
  try {
    const video = await getVideo(id);
    return { title: video?.title.slice(0, 70) ?? "Video" };
  } catch {
    return { title: "Video" };
  }
}

export default async function VideoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  if (!hasYoutubeKey()) {
    return (
      <Notice
        setup
        title="Connect the YouTube API"
        message="Add a YouTube Data API key to open video details."
      />
    );
  }

  let video;
  try {
    video = await getVideo(id);
  } catch (cause) {
    if (cause instanceof YoutubeError) {
      return <Notice title="YouTube did not answer" message={cause.message} />;
    }
    throw cause;
  }

  if (!video) notFound();

  const user = await getCurrentUser();
  const saved = user ? await isSaved(user.email, "video", video.id) : false;

  const ageDays = daysSince(video.publishedAt);
  const perDay = viewsPerDay(video.views, video.publishedAt);
  const engagement = video.views > 0 ? ((video.likes + video.comments) / video.views) * 100 : 0;
  const baseline = await channelBaseline(video.channelId).catch(() => null);
  // Only compare with uploads from the same window. An old hit against the
  // latest 50 uploads would give a huge, misleading number.
  const comparable = Boolean(baseline && video.publishedAt >= baseline.oldestPublishedAt);
  const multiple =
    comparable && baseline && baseline.medianViews > 0 ? video.views / baseline.medianViews : null;

  const stats = [
    { icon: Eye, value: `${formatCount(video.views)} views` },
    { icon: ThumbsUp, value: `${formatCount(video.likes)} likes` },
    { icon: MessageCircle, value: `${formatCount(video.comments)} comments` },
    { icon: CalendarDays, value: formatDate(video.publishedAt) },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div>
        <div className="aspect-video overflow-hidden rounded-2xl border border-slate-200 bg-black">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video.id}`}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full"
          />
        </div>

        <h1 className="mt-4 text-xl leading-7 font-semibold tracking-tight text-slate-900">
          {video.title}
        </h1>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
          {stats.map(({ icon: Icon, value }) => (
            <span key={value} className="inline-flex items-center gap-1.5">
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {value}
            </span>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <SaveButton
            kind="video"
            youtubeId={video.id}
            title={video.title}
            subtitle={video.channelTitle}
            thumbnail={video.thumbnail}
            initialSaved={saved}
            signedIn={Boolean(user)}
            next={`/reel-signal/video/${video.id}`}
          />
          <Link
            href={`/reel-signal/channels?q=${encodeURIComponent(video.channelTitle)}`}
            className="btn-secondary"
          >
            More from this creator
          </Link>
          <a
            href={`https://www.youtube.com/watch?v=${video.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary"
          >
            Open on YouTube
          </a>
        </div>

        {video.description && (
          <div className="card mt-5 p-4">
            <h2 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Description
            </h2>
            <p className="mt-2 max-h-72 overflow-y-auto text-sm leading-6 whitespace-pre-line text-slate-700">
              {video.description}
            </p>
          </div>
        )}
      </div>

      <aside className="space-y-3">
        <div className="card p-4">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Channel</p>
          <Link
            href={`/reel-signal/channel/${video.channelId}`}
            className="mt-1 block text-sm font-semibold text-slate-900 hover:text-brand-700"
          >
            {video.channelTitle}
          </Link>
          <Link
            href={`/reel-signal/channel/${video.channelId}`}
            className="mt-1 inline-block text-xs font-medium text-brand-600 hover:underline"
          >
            Open channel
          </Link>
        </div>

        <div className="card p-4">
          <h2 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Performance
          </h2>
          <dl className="mt-2 space-y-1.5 text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-slate-500">Views per day</dt>
              <dd className="font-medium text-slate-900">{formatCount(perDay)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-slate-500">Age</dt>
              <dd className="font-medium text-slate-900">
                {ageDays} {ageDays === 1 ? "day" : "days"}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-slate-500">Likes + comments</dt>
              <dd className="font-medium text-slate-900">{engagement.toFixed(1)}% of views</dd>
            </div>
            {baseline && (
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-slate-500">Channel typical</dt>
                <dd className="font-medium text-slate-900">{formatCount(baseline.medianViews)}</dd>
              </div>
            )}
            {multiple !== null && (
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-slate-500">vs channel</dt>
                <dd className="font-semibold text-brand-700">{formatCount(multiple)}×</dd>
              </div>
            )}
          </dl>
          <p className="mt-2 text-[11px] leading-5 text-slate-500">
            {baseline
              ? `Channel typical is the median of the latest ${baseline.sample} uploads. `
              : ""}
            {baseline && !comparable
              ? "This video is older than those uploads, so no direct comparison is shown. "
              : ""}
            Public data only. Impressions, click-through rate, watch time and revenue are not public.
          </p>
        </div>

        {video.tags.length > 0 && (
          <div className="card p-4">
            <h2 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Tags ({video.tags.length})
            </h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {video.tags.map((tag) => (
                <Link
                  key={tag}
                  href={`/reel-signal/keywords?q=${encodeURIComponent(tag)}`}
                  className="chip px-2 py-0.5 text-[11px] hover:border-brand-300 hover:text-brand-700"
                >
                  {tag}
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="card p-4">
          <h2 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Research this niche
          </h2>
          <div className="mt-2 space-y-1.5">
            <Link
              href={`/reel-signal/keywords?q=${encodeURIComponent(video.channelTitle)}`}
              className="block text-sm font-medium text-brand-600 hover:underline"
            >
              → Keywords for this creator
            </Link>
            <Link
              href={`/reel-signal/comments?v=${video.id}`}
              className="block text-sm font-medium text-brand-600 hover:underline"
            >
              → Comments on this video
            </Link>
          </div>
        </div>
      </aside>
    </div>
  );
}
