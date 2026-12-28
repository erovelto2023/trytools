"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Camera,
  Clapperboard,
  Film,
  Home,
  Layers,
  MonitorPlay,
  Palette,
  Redo2,
  Scissors,
  Undo2,
  X,
} from "lucide-react";
import BrandPanel from "./BrandPanel";
import Cuts from "./Cuts";
import Editor from "./Editor";
import Prompter from "./Prompter";
import Recorder from "./Recorder";
import Shorts from "./Shorts";
import Storyboard from "./Storyboard";
import { STUDIO_TOOLS, studioTool, type StudioToolId } from "./studioTools";
import { useStudioStore } from "./useStudioStore";
import { ghostBtn, panelClass, primaryBtn, secondaryBtn } from "./ui";
import type { EditorStep } from "./Workflow";
import {
  MAX_PROJECTS,
  buildShortProject,
  createProject,
  parseScriptToScenes,
  type ShortClipPick,
  type ShortPlatformId,
} from "@/lib/clipwright";
import { loadClipMedia, saveClipMedia } from "@/lib/clipwright-media";

const TOOL_ICONS: Record<StudioToolId, typeof Home> = {
  storyboard: Clapperboard,
  prompter: MonitorPlay,
  recorder: Camera,
  cuts: Film,
  shorts: Scissors,
  editor: Layers,
  brand: Palette,
};

const LOGO = (
  <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#5aa9ff] text-[#061326]">
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M3 10h18M8 6l2 4M14 6l2 4" />
      <path d="M11 12.2l3 1.8-3 1.8z" fill="currentColor" stroke="none" />
    </svg>
  </span>
);

/**
 * One Clipwright tool on its own page. Every tool reads the same projects,
 * brand kit and local media, so work flows from one tool to the next.
 */
export default function ToolApp({ tool }: { tool: StudioToolId }) {
  const store = useStudioStore();
  const router = useRouter();
  const [editorStep, setEditorStep] = useState<EditorStep>("edit");
  const meta = studioTool(tool);
  const Icon = TOOL_ICONS[tool];
  const active = store.active;
  const next = meta.next ? studioTool(meta.next) : null;

  /* A ?project= link opens that project in this tool. */
  useEffect(() => {
    if (!store.ready) return;
    let wanted = "";
    try {
      wanted = new URLSearchParams(window.location.search).get("project") ?? "";
    } catch {
      wanted = "";
    }
    if (wanted && wanted !== store.activeId && store.projects.some((project) => project.id === wanted)) {
      store.selectProject(wanted);
    }
    // Runs once when the store is ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.ready]);

  useEffect(() => {
    setEditorStep("edit");
  }, [store.activeId]);

  function go(id: StudioToolId, projectId?: string) {
    const target = studioTool(id).href;
    router.push(projectId ? `${target}?project=${encodeURIComponent(projectId)}` : target);
  }

  function handleCreateShort(text: string, name: string) {
    const project = createProject(
      {
        name,
        templateId: "blank",
        aspect: "9:16",
        brief: text.slice(0, 600),
        audience: store.active?.audience ?? store.brand.audience,
      },
      { brand: store.brand }
    );
    project.scenes = parseScriptToScenes(text, { idPrefix: `${project.id}-d` });
    store.addProject(project);
    store.setNotice({ kind: "ok", text: `Created "${project.name}". Add its scenes in the Storyboard.` });
    go("storyboard", project.id);
  }

  async function handleCreateClipShort(picks: ShortClipPick[], options: { name: string; platform: ShortPlatformId }) {
    const source = store.active;
    if (!source) return;
    if (store.projects.length >= MAX_PROJECTS) {
      store.setNotice({ kind: "error", text: `This browser holds up to ${MAX_PROJECTS} projects. Delete one first.` });
      return;
    }
    const built = buildShortProject(source, picks, {
      name: options.name,
      platform: options.platform,
      brand: store.brand,
    });
    if (!built) {
      store.setNotice({ kind: "error", text: "Pick at least one clip with a full second or more to build a short." });
      return;
    }
    /* Copy the media first, so the Editor finds it as soon as the short opens. */
    if (built.media.length > 0) {
      const blobs = await loadClipMedia(source.id);
      for (const item of built.media) {
        const blob = blobs[item.fromId];
        if (blob) await saveClipMedia(built.project.id, item.toId, blob);
      }
    }
    store.addProject(
      built.project,
      `Built "${built.project.name}" with ${built.project.clips.length} ${built.project.clips.length === 1 ? "clip" : "clips"}. Opening the Editor.`
    );
    go("editor", built.project.id);
  }

  if (!store.ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070e1c] text-sm text-[#8fa7c7]">
        Opening Clipwright…
      </div>
    );
  }

  const accent = store.brand.accent || "#5aa9ff";
  const saveWarning = store.storageBlocked || store.saveFailed;

  return (
    <div className="min-h-screen bg-[#070e1c] text-[#e6effc] selection:bg-[#5aa9ff] selection:text-[#061326]">
      <header className="sticky top-0 z-40 border-b border-[#152740] bg-[#081221]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6">
          <Link
            href="/clipwright"
            className="flex items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff]"
            aria-label="Clipwright Studio home"
            title="Open the Clipwright Studio home"
          >
            {LOGO}
            <span className="leading-tight">
              <span className="block text-sm font-semibold tracking-tight text-[#f2f7ff]">Clipwright</span>
              <span className="block text-[9px] font-semibold tracking-[0.22em] text-[#8fa7c7] uppercase">Studio tools</span>
            </span>
          </Link>

          <nav aria-label="Clipwright tools" className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
            {STUDIO_TOOLS.map((item) => {
              const ItemIcon = TOOL_ICONS[item.id];
              const current = item.id === tool;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={current ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff] ${
                    current ? "text-[#f2f7ff]" : "text-[#9db4d2] hover:bg-[#102036] hover:text-[#e6effc]"
                  }`}
                  style={current ? { background: "#142d4d", boxShadow: `inset 0 -2px 0 ${accent}` } : undefined}
                >
                  <ItemIcon className="h-3.5 w-3.5" aria-hidden="true" /> {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex flex-wrap items-center gap-1.5">
            <label className="flex items-center gap-1.5 text-[11px] text-[#8fa7c7]">
              Project
              <select
                aria-label="Project"
                value={store.activeId}
                onChange={(event) => store.selectProject(event.target.value)}
                className="max-w-[200px] rounded-lg border border-[#223650] bg-[#081221] px-2 py-1.5 text-[12px] text-[#e6effc] focus:border-[#5aa9ff] focus:outline-none"
              >
                {store.projects.length === 0 && <option value="">No projects yet</option>}
                {store.projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={store.undo}
              disabled={!store.canUndo}
              aria-label="Undo"
              title="Undo the last change (Ctrl+Z)"
              className={`${ghostBtn} !px-2`}
            >
              <Undo2 className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={store.redo}
              disabled={!store.canRedo}
              aria-label="Redo"
              title="Redo the last undone change (Ctrl+Shift+Z)"
              className={`${ghostBtn} !px-2`}
            >
              <Redo2 className="h-4 w-4" aria-hidden="true" />
            </button>
            {!saveWarning ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1f3f6a] bg-[#0a1b33] px-2.5 py-1 text-[11px] font-medium text-[#9fc9ff]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#7fd0ff]" aria-hidden="true" /> Saved locally
              </span>
            ) : (
              <span
                role="alert"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#4a3a5f] bg-[#1c1830] px-2.5 py-1 text-[11px] font-semibold text-[#ffcf9a]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#ff8a5b]" aria-hidden="true" /> Not saved — storage is full or blocked
              </span>
            )}
          </div>
        </div>
      </header>

      <main className={`mx-auto max-w-[1500px] px-4 sm:px-6 ${tool === "editor" ? "py-2" : "py-5"}`}>
        {tool === "editor" ? (
          <h1 className="sr-only">Editor</h1>
        ) : (
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#152740] pb-4">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.18em] text-[#6f88a8] uppercase">Clipwright tool</p>
              <h1 className="mt-0.5 flex items-center gap-2 text-2xl font-semibold tracking-tight text-[#f2f7ff]">
                <Icon className="h-5 w-5" style={{ color: accent }} aria-hidden="true" />
                {meta.label}
              </h1>
              <p className="mt-1 max-w-2xl text-[13px] leading-5 text-[#8fa7c7]">{meta.blurb}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {next && (
                <Link href={next.href} className={primaryBtn}>
                  Next: {next.label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
              <Link href="/clipwright" className={secondaryBtn}>
                <Home className="h-4 w-4" aria-hidden="true" /> Studio home
              </Link>
            </div>
          </div>
        )}

        {saveWarning && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-[13px] text-[#ffb9b0]"
          >
            This browser did not save your latest change. Download a backup in the Brand kit before you close the tab.
          </p>
        )}

        {store.notice && (
          <div
            role={store.notice.kind === "error" ? "alert" : "status"}
            className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[13px] ${
              store.notice.kind === "error"
                ? "border-[#5a3243] bg-[#2a1a26] text-[#ffb9b0]"
                : "border-[#234b80] bg-[#0d2240] text-[#a9d1ff]"
            }`}
          >
            <span>{store.notice.text}</span>
            <button type="button" aria-label="Dismiss message" onClick={() => store.setNotice(null)} className={ghostBtn}>
              <X className="h-3.5 w-3.5" aria-hidden="true" /> Dismiss
            </button>
          </div>
        )}

        <div className={tool === "editor" ? "mt-1" : "mt-5"}>
          {!active ? (
            <div className={`${panelClass} px-4 py-12 text-center`}>
              <h2 className="text-lg font-semibold text-[#eaf2ff]">No project is open.</h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-[#8fa7c7]">
                Create a project on the Clipwright Studio home, then come back to this tool.
              </p>
              <Link href="/clipwright" className={`${primaryBtn} mt-4`}>
                Open Studio home
              </Link>
            </div>
          ) : (
            <>
              {tool === "storyboard" && (
                <Storyboard
                  key={active.id}
                  project={active}
                  brand={store.brand}
                  templates={store.templates}
                  onUpdate={store.patchActive}
                  onGoPrompter={() => go("prompter", active.id)}
                  onSaveTemplate={store.saveTemplate}
                  onGoEditor={() => go("editor", active.id)}
                />
              )}

              {tool === "prompter" && (
                <Prompter
                  key={active.id}
                  project={active}
                  onUpdate={store.patchActive}
                  onGoStoryboard={() => go("storyboard", active.id)}
                  onGoCuts={() => go("cuts", active.id)}
                  onGoEditor={() => go("editor", active.id)}
                />
              )}

              {tool === "recorder" && (
                <Recorder
                  key={active.id}
                  project={active}
                  onUpdate={store.patchActive}
                  onGoCuts={() => go("cuts", active.id)}
                  onGoPrompter={() => go("prompter", active.id)}
                />
              )}

              {tool === "cuts" && (
                <Cuts key={active.id} project={active} brand={store.brand} onUpdate={store.patchActive} />
              )}

              {tool === "shorts" && (
                <Shorts
                  key={active.id}
                  project={active}
                  brand={store.brand}
                  onCreateShort={handleCreateShort}
                  onCreateClipShort={handleCreateClipShort}
                  onGoRecorder={() => go("recorder", active.id)}
                  onGoCuts={() => go("cuts", active.id)}
                  onGoEditor={() => go("editor", active.id)}
                />
              )}

              {tool === "editor" && (
                <Editor
                  key={active.id}
                  embedded
                  project={active}
                  onUpdate={store.patchActive}
                  onGoCuts={() => go("cuts", active.id)}
                  step={editorStep}
                  onStep={setEditorStep}
                  canUndo={store.canUndo}
                  canRedo={store.canRedo}
                  onUndo={store.undo}
                  onRedo={store.redo}
                />
              )}

              {tool === "brand" && (
                <BrandPanel
                  brand={store.brand}
                  onChange={store.updateBrand}
                  projects={store.projects}
                  previous={store.previous}
                  onRestore={store.restore}
                  onRestorePrevious={store.restorePrevious}
                  onClearAll={store.clearAll}
                />
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
