import { parseVideoUrl } from "@/lib/video";

/** Shows a YouTube, Vimeo or direct video file inside a post. */
export default function PostVideo({ url, title }: { url: string; title: string }) {
  const video = parseVideoUrl(url);
  if (!video) return null;

  if (video.kind === "file") {
    return (
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-black">
        <video
          controls
          playsInline
          preload="metadata"
          aria-label={`Video: ${title}`}
          className="aspect-video w-full"
        >
          <source src={video.src} />
          Your browser cannot play this video.
        </video>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-900">
      <iframe
        src={video.src}
        title={`Video: ${title}`}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        className="aspect-video w-full"
      />
    </div>
  );
}
