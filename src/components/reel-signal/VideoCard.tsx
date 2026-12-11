import Link from "next/link";
import { Play } from "lucide-react";
import {
  formatCount,
  formatDate,
  formatDuration,
  type YtVideo,
} from "@/lib/reel-signal/youtube";

export default function VideoCard({ video }: { video: YtVideo }) {
  return (
    <Link
      href={`/reel-signal/video/${video.id}`}
      className="card group overflow-hidden transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-900/5"
    >
      <div className="relative aspect-video overflow-hidden bg-slate-100">
        {/* Thumbnails come from i.ytimg.com, so a plain image avoids remote-loader setup. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={video.thumbnail}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
        />
        {video.durationSeconds > 0 && (
          <span className="absolute right-2 bottom-2 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-medium text-white">
            {formatDuration(video.durationSeconds)}
          </span>
        )}
      </div>
      <div className="p-4">
        <h3 className="line-clamp-2 text-[13.5px] leading-5 font-semibold text-slate-900">
          {video.title}
        </h3>
        <p className="mt-1.5 truncate text-xs text-slate-500">{video.channelTitle}</p>
        <p className="mt-1 text-[11px] text-slate-500">
          {formatCount(video.views)} views · {formatDate(video.publishedAt)}
        </p>
      </div>
    </Link>
  );
}

export function VideoRow({ video }: { video: YtVideo }) {
  return (
    <Link
      href={`/reel-signal/video/${video.id}`}
      className="group flex items-center gap-3 rounded-xl p-2 transition hover:bg-slate-50"
    >
      <span className="relative w-24 shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={video.thumbnail}
          alt=""
          loading="lazy"
          className="aspect-video w-full rounded-lg object-cover"
        />
        <span className="absolute inset-0 grid place-items-center opacity-0 transition group-hover:opacity-100">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-black/70 text-white">
            <Play className="h-3.5 w-3.5" />
          </span>
        </span>
      </span>
      <span className="min-w-0">
        <span className="line-clamp-2 block text-[13px] leading-5 font-medium text-slate-900">
          {video.title}
        </span>
        <span className="mt-1 block truncate text-[11px] text-slate-500">
          {video.channelTitle} · {formatCount(video.views)} views
        </span>
      </span>
    </Link>
  );
}
