import type { Metadata } from "next";
import Link from "next/link";
import { Bookmark, LogIn, User, Video } from "lucide-react";
import SaveButton from "@/components/reel-signal/SaveButton";
import AddToProject from "@/components/reel-signal/AddToProject";
import { getCurrentUser } from "@/lib/auth";
import { getSaves } from "@/lib/reel-signal/saves";

export const metadata: Metadata = { title: "Saved" };
export const dynamic = "force-dynamic";

export default async function SavedPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="card mx-auto max-w-xl p-8 text-center">
        <Bookmark className="mx-auto h-6 w-6 text-slate-500" aria-hidden="true" />
        <h1 className="mt-3 text-xl font-semibold text-slate-900">Sign in to keep your list</h1>
        <p className="mt-1 text-sm text-slate-600">
          Saved videos and channels stay with your TryTools account, on every device.
        </p>
        <Link href="/login?next=/reel-signal/saved" className="btn-primary mt-4">
          <LogIn className="h-4 w-4" aria-hidden="true" />
          Sign in
        </Link>
      </div>
    );
  }

  const items = await getSaves(user.email);
  const videos = items.filter((item) => item.kind === "video");
  const channels = items.filter((item) => item.kind === "channel");

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Saved ideas</h1>
          <p className="mt-1 text-sm text-slate-600">
            {items.length} {items.length === 1 ? "item" : "items"} on your account.
          </p>
        </div>
        <Link href="/reel-signal/videos" className="btn-secondary">
          Find more
        </Link>
      </div>

      {items.length === 0 && (
        <div className="card mt-5 p-8 text-center">
          <p className="text-sm font-semibold text-slate-900">Your list is empty.</p>
          <p className="mt-1 text-sm text-slate-600">
            Open a video or a channel and press “Save” to keep it here.
          </p>
          <Link href="/reel-signal/videos" className="btn-primary mt-4">
            Search YouTube
          </Link>
        </div>
      )}

      {videos.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold text-slate-900">Videos</h2>
          <div className="card mt-2 divide-y divide-slate-100 overflow-hidden">
            {videos.map((item) => (
              <div key={item.youtubeId} className="flex items-center gap-3 p-3">
                <Link
                  href={`/reel-signal/video/${item.youtubeId}`}
                  className="flex min-w-0 flex-1 items-center gap-3"
                >
                  {item.thumbnail ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.thumbnail}
                      alt=""
                      loading="lazy"
                      className="aspect-video w-20 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <span className="grid aspect-video w-20 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400">
                      <Video className="h-4 w-4" aria-hidden="true" />
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="line-clamp-2 block text-sm font-semibold text-slate-900">
                      {item.title}
                    </span>
                    <span className="block truncate text-xs text-slate-500">{item.subtitle}</span>
                  </span>
                </Link>
                <AddToProject item={{ kind: "video", videoId: item.youtubeId, title: item.title }} />
                <SaveButton
                  kind="video"
                  youtubeId={item.youtubeId}
                  title={item.title}
                  subtitle={item.subtitle}
                  thumbnail={item.thumbnail}
                  initialSaved
                  signedIn
                  next="/reel-signal/saved"
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {channels.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold text-slate-900">Channels</h2>
          <div className="card mt-2 divide-y divide-slate-100 overflow-hidden">
            {channels.map((item) => (
              <div key={item.youtubeId} className="flex items-center gap-3 p-3">
                <Link
                  href={`/reel-signal/channel/${item.youtubeId}`}
                  className="flex min-w-0 flex-1 items-center gap-3"
                >
                  {item.thumbnail ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.thumbnail}
                      alt=""
                      loading="lazy"
                      className="h-9 w-9 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-400">
                      <User className="h-4 w-4" aria-hidden="true" />
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-900">
                      {item.title}
                    </span>
                    <span className="block truncate text-xs text-slate-500">{item.subtitle}</span>
                  </span>
                </Link>
                <SaveButton
                  kind="channel"
                  youtubeId={item.youtubeId}
                  title={item.title}
                  subtitle={item.subtitle}
                  thumbnail={item.thumbnail}
                  initialSaved
                  signedIn
                  next="/reel-signal/saved"
                />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
