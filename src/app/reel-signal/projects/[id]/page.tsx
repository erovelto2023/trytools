import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, LogIn, User, Video } from "lucide-react";
import ProjectAiPanel from "@/components/reel-signal/ProjectAiPanel";
import ProjectSettings from "@/components/reel-signal/ProjectSettings";
import RemoveProjectItem from "@/components/reel-signal/RemoveProjectItem";
import { getCurrentUser } from "@/lib/auth";
import { providerName } from "@/lib/ai-providers";
import { isTextProvider } from "@/lib/ai-text";
import { getProject } from "@/lib/reel-signal/projects";
import { formatCount, formatDate } from "@/lib/reel-signal/youtube";
import { listUserKeys } from "@/lib/user-keys";

export const metadata: Metadata = { title: "Project" };
export const dynamic = "force-dynamic";

function countLabel(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function dateLabel(iso: string): string {
  return new Date(iso).toLocaleDateString("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="card mx-auto max-w-xl p-8 text-center">
        <LogIn className="mx-auto h-6 w-6 text-slate-500" aria-hidden="true" />
        <h1 className="mt-3 text-xl font-semibold text-slate-900">Sign in to open this project</h1>
        <Link href={`/login?next=${encodeURIComponent(`/reel-signal/projects/${id}`)}`} className="btn-primary mt-4">
          <LogIn className="h-4 w-4" aria-hidden="true" />
          Sign in
        </Link>
      </div>
    );
  }

  const project = await getProject(user.email, id);
  if (!project) notFound();

  const keys = await listUserKeys(user.email);
  const providers = keys
    .filter((key) => isTextProvider(key.provider))
    .map((key) => ({ id: key.provider, name: providerName(key.provider), lastFour: key.lastFour }));
  const { counts } = project;

  return (
    <div>
      <Link
        href="/reel-signal/projects"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Projects
      </Link>

      <div className="mt-3">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{project.title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          {project.goal || "No goal set. Add one in project settings to focus the AI brief."}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {counts.total} {counts.total === 1 ? "item" : "items"} · updated{" "}
          {dateLabel(project.updatedAt)}
          {project.resultProvider ? ` · AI brief by ${providerName(project.resultProvider)}` : ""}
        </p>
        {counts.total > 0 && (
          <p className="mt-1 text-xs text-slate-500">
            {countLabel(counts.videos, "video", "videos")} ·{" "}
            {countLabel(counts.channels, "channel", "channels")} ·{" "}
            {countLabel(counts.keywords, "keyword", "keywords")} ·{" "}
            {countLabel(counts.comments, "comment", "comments")}
          </p>
        )}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_380px]">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Saved results</h2>
          <p className="mt-1 text-xs text-slate-500">
            Press “Project” on a row in Videos, Channels, Keywords or Comments to add it here.
          </p>

          {counts.total === 0 && (
            <div className="card mt-3 p-8 text-center">
              <p className="text-sm font-semibold text-slate-900">This project is empty.</p>
              <p className="mt-1 text-sm text-slate-600">
                Add a video, channel, keyword or comment from a search result.
              </p>
              <Link href="/reel-signal/videos" className="btn-primary mt-4">
                Search videos
              </Link>
            </div>
          )}

          {counts.videos > 0 && (
            <section className="mt-6">
              <h2 className="text-sm font-semibold text-slate-900">Videos ({counts.videos})</h2>
              <div className="card mt-2 divide-y divide-slate-100 overflow-hidden">
                {project.items.map((item) => (
                  <div key={item.videoId} className="flex items-start gap-3 p-3">
                    <Link href={`/reel-signal/video/${item.videoId}`} className="shrink-0">
                      {item.thumbnail ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={item.thumbnail}
                          alt=""
                          loading="lazy"
                          className="aspect-video w-28 rounded-lg border border-slate-200 object-cover"
                        />
                      ) : (
                        <span className="grid aspect-video w-28 place-items-center rounded-lg bg-slate-100 text-slate-400">
                          <Video className="h-4 w-4" aria-hidden="true" />
                        </span>
                      )}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/reel-signal/video/${item.videoId}`}
                        className="line-clamp-2 text-sm font-semibold text-slate-900 hover:text-brand-700"
                      >
                        {item.title}
                      </Link>
                      <p className="mt-1 text-xs text-slate-500">
                        {item.channelTitle} · {formatCount(item.views)} views ·{" "}
                        {formatCount(item.likes)} likes · {formatDate(item.publishedAt)}
                      </p>
                      {item.tags.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {item.tags.slice(0, 5).map((tag) => (
                            <span key={tag} className="chip px-1.5 py-0 text-[10px]">
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <RemoveProjectItem projectId={project.id} kind="video" id={item.videoId} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {counts.channels > 0 && (
            <section className="mt-6">
              <h2 className="text-sm font-semibold text-slate-900">Channels ({counts.channels})</h2>
              <div className="card mt-2 divide-y divide-slate-100 overflow-hidden">
                {project.channels.map((channel) => (
                  <div key={channel.channelId} className="flex items-start gap-3 p-3">
                    <Link href={`/reel-signal/channel/${channel.channelId}`} className="shrink-0">
                      {channel.thumbnail ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={channel.thumbnail}
                          alt=""
                          loading="lazy"
                          className="h-10 w-10 rounded-full object-cover"
                        />
                      ) : (
                        <span className="grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-slate-400">
                          <User className="h-4 w-4" aria-hidden="true" />
                        </span>
                      )}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/reel-signal/channel/${channel.channelId}`}
                        className="block truncate text-sm font-semibold text-slate-900 hover:text-brand-700"
                      >
                        {channel.title}
                      </Link>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatCount(channel.subscribers)} subscribers ·{" "}
                        {formatCount(channel.videos)} videos · {formatCount(channel.views)} views
                      </p>
                      {channel.description && (
                        <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                          {channel.description}
                        </p>
                      )}
                    </div>
                    <RemoveProjectItem projectId={project.id} kind="channel" id={channel.channelId} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {counts.keywords > 0 && (
            <section className="mt-6">
              <h2 className="text-sm font-semibold text-slate-900">Keywords ({counts.keywords})</h2>
              <div className="card mt-2 divide-y divide-slate-100 overflow-hidden">
                {project.keywords.map((keyword) => (
                  <div key={keyword.key} className="flex items-start gap-3 p-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900">{keyword.keyword}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatCount(keyword.videos)} videos · {formatCount(keyword.views)} views
                      </p>
                    </div>
                    <RemoveProjectItem projectId={project.id} kind="keyword" id={keyword.key} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {counts.comments > 0 && (
            <section className="mt-6">
              <h2 className="text-sm font-semibold text-slate-900">Comments ({counts.comments})</h2>
              <div className="card mt-2 divide-y divide-slate-100 overflow-hidden">
                {project.comments.map((comment) => (
                  <div key={comment.key} className="flex items-start gap-3 p-3">
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-3 text-sm leading-6 text-slate-800">
                        “{comment.text}”
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {comment.author || "Unknown"} · {formatCount(comment.likes)} likes ·{" "}
                        <Link
                          href={`/reel-signal/video/${comment.videoId}`}
                          className="font-medium text-brand-700 hover:underline"
                        >
                          {comment.videoTitle || "Video"}
                        </Link>
                      </p>
                    </div>
                    <RemoveProjectItem projectId={project.id} kind="comment" id={comment.key} />
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="space-y-4">
          <ProjectAiPanel
            projectId={project.id}
            providers={providers}
            initialResult={project.result}
            initialProvider={project.resultProvider}
            initialAt={project.resultAt}
          />
          <ProjectSettings
            projectId={project.id}
            title={project.title}
            goal={project.goal}
            notes={project.notes}
          />
        </div>
      </div>
    </div>
  );
}
