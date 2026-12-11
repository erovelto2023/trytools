import type { Metadata } from "next";
import Link from "next/link";
import { FolderKanban, LogIn } from "lucide-react";
import ProjectCreateForm from "@/components/reel-signal/ProjectCreateForm";
import { getCurrentUser } from "@/lib/auth";
import { listProjects } from "@/lib/reel-signal/projects";

export const metadata: Metadata = { title: "Projects" };
export const dynamic = "force-dynamic";

function dateLabel(iso: string): string {
  return new Date(iso).toLocaleDateString("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default async function ProjectsPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="card mx-auto max-w-xl p-8 text-center">
        <FolderKanban className="mx-auto h-6 w-6 text-slate-500" aria-hidden="true" />
        <h1 className="mt-3 text-xl font-semibold text-slate-900">Sign in to use projects</h1>
        <p className="mt-1 text-sm text-slate-600">
          A project keeps videos from any search in one list. Your projects stay with your TryTools
          account.
        </p>
        <Link href="/login?next=/reel-signal/projects" className="btn-primary mt-4">
          <LogIn className="h-4 w-4" aria-hidden="true" />
          Sign in
        </Link>
      </div>
    );
  }

  const projects = await listProjects(user.email);

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Projects</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-600">
        Keep videos, channels, keywords and comments in one list, then run an AI brief on the list.
      </p>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_340px]">
        <div>
          {projects.length === 0 ? (
            <div className="card p-8 text-center">
              <p className="text-sm font-semibold text-slate-900">No projects yet.</p>
              <p className="mt-1 text-sm text-slate-600">
                Make one on the right. Then press “Project” on any search result.
              </p>
              <Link href="/reel-signal/videos" className="btn-secondary mt-4">
                Search videos
              </Link>
            </div>
          ) : (
            <div className="grid gap-2">
              {projects.map((project) => (
                <Link
                  key={project.id}
                  href={`/reel-signal/projects/${project.id}`}
                  className="card flex items-center justify-between gap-3 p-4 transition hover:border-brand-300"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-900">
                      {project.title}
                    </span>
                    <span className="mt-1 block truncate text-xs text-slate-500">
                      {project.itemCount} {project.itemCount === 1 ? "item" : "items"}
                      {project.goal ? ` · ${project.goal}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-[11px] text-slate-500">
                    {project.resultAt ? (
                      <>
                        <span className="block font-medium text-emerald-700">AI brief ready</span>
                        <span className="block">{dateLabel(project.resultAt)}</span>
                      </>
                    ) : (
                      <>Updated {dateLabel(project.updatedAt)}</>
                    )}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <ProjectCreateForm />
      </div>
    </div>
  );
}
