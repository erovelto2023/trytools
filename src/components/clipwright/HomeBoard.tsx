"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  CircleHelp,
  Clapperboard,
  Clock,
  Copy,
  Download,
  Film,
  Images,
  Layers,
  Lightbulb,
  ListOrdered,
  Megaphone,
  MoreHorizontal,
  PlayCircle,
  Plus,
  Sparkles,
  Trophy,
  Upload,
} from "lucide-react";
import { STEP_TINTS, WORKFLOW_STEPS, type WorkflowStepId } from "./Workflow";
import {
  ASPECTS,
  BLANK_TEMPLATE_ID,
  VIDEO_TEMPLATES,
  formatClock,
  projectFileText,
  parseProjectFile,
  totalSeconds,
  type AspectId,
  type Project,
  type ProjectDraft,
  type VideoTemplate,
} from "@/lib/clipwright";
import {
  ConfirmButton,
  Field,
  downloadText,
  ghostBtn,
  inputClass,
  panelClass,
  primaryBtn,
  projectTint,
  safeFileName,
  secondaryBtn,
} from "./ui";

/** Banner art for each built-in template: an icon and a dark gradient. */
const TEMPLATE_ART: Record<string, { icon: typeof Clapperboard; from: string; to: string }> = {
  "problem-solution": { icon: Lightbulb, from: "#f59e0b", to: "#78350f" },
  "how-to": { icon: ListOrdered, from: "#38bdf8", to: "#1e3a8a" },
  listicle: { icon: Trophy, from: "#a78bfa", to: "#4c1d95" },
  "before-after": { icon: Images, from: "#34d399", to: "#115e59" },
  "myth-fact": { icon: CircleHelp, from: "#60a5fa", to: "#312e81" },
  demo: { icon: PlayCircle, from: "#22d3ee", to: "#0e7490" },
  story: { icon: BookOpen, from: "#fb7185", to: "#7c3aed" },
  launch: { icon: Megaphone, from: "#fb923c", to: "#be123c" },
};
const TEMPLATE_ART_FALLBACK = { icon: Sparkles, from: "#5aa9ff", to: "#2b3f8f" };

/** Three simple ridge scenes for the template thumbnails. */
const THUMB_SCENES = [
  {
    sun: 118,
    far: "M0 62 L26 44 L50 58 L82 32 L108 54 L134 40 L160 56 L160 80 L0 80 Z",
    near: "M0 72 L34 60 L68 70 L102 58 L134 68 L160 62 L160 80 L0 80 Z",
  },
  {
    sun: 40,
    far: "M0 58 L30 40 L58 52 L92 34 L122 50 L160 42 L160 80 L0 80 Z",
    near: "M0 70 L40 62 L78 72 L112 60 L140 70 L160 64 L160 80 L0 80 Z",
  },
  {
    sun: 96,
    far: "M0 64 L22 50 L48 60 L76 38 L104 56 L132 44 L160 58 L160 80 L0 80 Z",
    near: "M0 74 L30 64 L64 72 L96 62 L130 72 L160 66 L160 80 L0 80 Z",
  },
];

function thumbScene(seed: string) {
  let sum = 0;
  for (let index = 0; index < seed.length; index += 1) sum = (sum + seed.charCodeAt(index)) % 997;
  return THUMB_SCENES[sum % THUMB_SCENES.length];
}

/** A small drawn scene for one template card: sky, sun and two hills in the template colours. */
function TemplateThumb({
  seed,
  icon: ArtIcon,
  from,
  to,
  aspect,
  custom,
}: {
  seed: string;
  icon: typeof Clapperboard;
  from: string;
  to: string;
  aspect: string;
  custom: boolean;
}) {
  const scene = thumbScene(seed);
  return (
    <span
      aria-hidden="true"
      className="relative block h-20 overflow-hidden rounded-lg"
      style={{ backgroundImage: `linear-gradient(165deg, ${from}, ${to})` }}
    >
      <svg viewBox="0 0 160 80" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <circle cx={scene.sun} cy="20" r="15" fill="rgba(255,255,255,0.22)" />
        <circle cx={scene.sun} cy="20" r="9" fill="rgba(255,255,255,0.35)" />
        <path d={scene.far} fill="rgba(6,14,30,0.35)" />
        <path d={scene.near} fill="rgba(6,14,30,0.55)" />
      </svg>
      <span className="absolute top-1.5 left-1.5 grid h-7 w-7 place-items-center rounded-lg border border-white/20 bg-black/25 text-white">
        <ArtIcon className="h-3.5 w-3.5" />
      </span>
      <span className="absolute top-1.5 right-1.5 flex items-center gap-1">
        {custom && (
          <span className="rounded-full border border-white/25 bg-black/35 px-2 py-0.5 text-[10px] font-semibold text-white">
            Yours
          </span>
        )}
        <span className="rounded-full border border-white/25 bg-black/35 px-2 py-0.5 text-[10px] font-semibold text-white">
          {aspect}
        </span>
      </span>
    </span>
  );
}

/** A simple status label from the saved project data. */
function projectStatus(project: Project): { label: string; fg: string; bg: string } {
  if (project.timeline.clips.length > 0) return { label: "On timeline", fg: "#7ff0c8", bg: "rgba(52,211,153,0.16)" };
  if (project.scenes.length > 0) return { label: "Storyboard", fg: "#9fc9ff", bg: "rgba(90,169,255,0.16)" };
  return { label: "Empty", fg: "#9db4d2", bg: "rgba(157,180,210,0.14)" };
}

/** The extra project actions, kept in one small menu so each row stays short. */
function ProjectMenu({
  name,
  onExport,
  onDuplicate,
  onDelete,
}: {
  name: string;
  onExport: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);
  const itemClass =
    "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#c5d8f0] transition hover:bg-[#13294a] hover:text-[#eaf2ff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff]";
  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        aria-label={`More actions for ${name}`}
        aria-expanded={open}
        aria-controls={menuId}
        title="More actions"
        onClick={() => setOpen((value) => !value)}
        className={ghostBtn}
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
      </button>
      <div
        id={menuId}
        aria-label={`Actions for ${name}`}
        className={
          open
            ? "absolute top-full right-0 z-30 mt-1 w-48 rounded-xl border border-[#223650] bg-[#0c1729] p-1 shadow-xl shadow-black/40"
            : "hidden"
        }
      >
        <button
          type="button"
          className={itemClass}
          aria-label={`Export ${name}`}
          onClick={() => {
            setOpen(false);
            onExport();
          }}
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" /> Export project file
        </button>
        <button
          type="button"
          className={itemClass}
          aria-label={`Duplicate ${name}`}
          onClick={() => {
            setOpen(false);
            onDuplicate();
          }}
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Duplicate
        </button>
        <div className="my-1 h-px bg-[#152740]" />
        <ConfirmButton
          label="Delete"
          confirmLabel="Confirm delete"
          ariaLabel={`Delete ${name}`}
          className={`${itemClass} text-[#ffb9b0] hover:bg-[#2a1a26] hover:text-[#ffb9b0]`}
          onConfirm={() => {
            setOpen(false);
            onDelete();
          }}
        />
      </div>
    </div>
  );
}

/** One line of progress under a dashboard step card. */
function stepState(id: WorkflowStepId, project: Project | null): string {
  if (!project) return "";
  if (id === "storyboard") {
    const count = project.scenes.length;
    return `${count} ${count === 1 ? "scene" : "scenes"} · ${formatClock(totalSeconds(project.scenes))}`;
  }
  if (id === "edit") {
    const count = project.timeline.clips.length;
    return count === 0 ? "Timeline is empty" : `${count} ${count === 1 ? "clip" : "clips"} on the timeline`;
  }
  if (id === "export") return `Current format: ${project.aspect}`;
  return "";
}

export default function HomeBoard({
  projects,
  activeProject,
  onGoStep,
  templates,
  onCreate,
  onOpen,
  onDuplicate,
  onDelete,
  onImportProject,
  onDeleteTemplate,
}: {
  projects: readonly Project[];
  activeProject: Project | null;
  onGoStep: (step: WorkflowStepId) => void;
  templates: readonly VideoTemplate[];
  onCreate: (draft: ProjectDraft) => void;
  onOpen: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onImportProject: (project: Project) => void;
  onDeleteTemplate: (id: string) => void;
}) {
  const firstTemplate = VIDEO_TEMPLATES[0];
  const [name, setName] = useState("");
  const [templateId, setTemplateId] = useState(firstTemplate.id);
  const [aspect, setAspect] = useState<AspectId>(firstTemplate.aspect);
  const [brief, setBrief] = useState("");
  const [audience, setAudience] = useState("");
  const [error, setError] = useState("");
  const [importError, setImportError] = useState("");
  const nameRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const customTemplates = templates.filter(
    (template) => !VIDEO_TEMPLATES.some((builtIn) => builtIn.id === template.id)
  );
  const selectedTemplate = templates.find((template) => template.id === templateId) ?? null;
  const recent = [...projects].sort((a, b) => b.updatedAt - a.updatedAt);

  const sceneCount = projects.reduce((sum, project) => sum + project.scenes.length, 0);
  const clipCount = projects.reduce((sum, project) => sum + project.timeline.clips.length, 0);
  const plannedSeconds = projects.reduce((sum, project) => sum + totalSeconds(project.scenes), 0);
  const stats = [
    { label: "Projects", value: String(projects.length), hint: "Saved in this browser", color: "#5aa9ff", icon: Layers },
    { label: "Scenes", value: String(sceneCount), hint: "Written in storyboards", color: "#a78bfa", icon: Clapperboard },
    { label: "Clips", value: String(clipCount), hint: "Placed on timelines", color: "#34d399", icon: Film },
    { label: "Video time", value: formatClock(plannedSeconds), hint: "Planned scene times added up", color: "#fbbf24", icon: Clock },
  ];

  function pickTemplate(id: string) {
    setTemplateId(id);
    const template = templates.find((item) => item.id === id);
    if (template) setAspect(template.aspect);
    nameRef.current?.focus();
  }

  async function handleImportFile(file: File | null | undefined) {
    if (!file) return;
    setImportError("");
    try {
      const raw = await file.text();
      const parsed = parseProjectFile(raw);
      if (!parsed) {
        setImportError("That file is not a Clipwright project file. For a full backup, use Brand & data.");
        return;
      }
      onImportProject(parsed);
    } catch {
      setImportError("The project file could not be read.");
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Add a project name first.");
      nameRef.current?.focus();
      return;
    }
    setError("");
    onCreate({ name: name.trim(), templateId, aspect, brief, audience, tone: "" });
  }

  /** Moves to the New project form and puts the cursor in the name box. */
  function startNewProject() {
    const field = nameRef.current;
    if (!field) return;
    field.scrollIntoView({ block: "center", behavior: "smooth" });
    field.focus({ preventScroll: true });
  }

  return (
    <div className="space-y-5">
      <section aria-label="Dashboard" className={`${panelClass} relative overflow-hidden p-4 sm:p-5`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_150%_at_100%_0%,rgba(90,169,255,0.22)_0%,rgba(124,156,255,0.08)_38%,transparent_62%)]"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.18em] text-[#5aa9ff] uppercase">Your dashboard</p>
            <h2 className="mt-1.5 max-w-2xl text-xl font-semibold tracking-tight text-[#eef5ff] sm:text-2xl">
              Plan the next video in one clear flow.
            </h2>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {activeProject ? (
              <>
                <span className="text-[12px] text-[#8fa7c7]">Working on</span>
                <span className="inline-flex max-w-[260px] items-center gap-1.5 truncate rounded-full border border-[#223650] bg-[#0c1729] px-3 py-1 text-[12px] text-[#c5d8f0]">
                  <Clapperboard className="h-3.5 w-3.5 shrink-0 text-[#5aa9ff]" aria-hidden="true" />
                  <span className="truncate">{activeProject.name}</span>
                </span>
                <button
                  type="button"
                  className={`${primaryBtn} bg-gradient-to-r from-[#5aa9ff] to-[#8fa6ff] hover:from-[#7cbcff] hover:to-[#a9b8ff]`}
                  onClick={() => onGoStep("storyboard")}
                  aria-label="Continue to Storyboard"
                >
                  Continue project <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            ) : (
              <span className="text-[12px] text-[#9db4d2]">No project yet. Pick a template below and create one to begin.</span>
            )}
            <button
              type="button"
              className={secondaryBtn}
              onClick={startNewProject}
              aria-label="Go to the new project form"
              title="Jump to the New project form"
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> New project
            </button>
          </div>
        </div>
      </section>

      <section aria-label="Studio totals" className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className={`${panelClass} flex items-center gap-3 p-3`}>
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
                style={{ backgroundColor: `${stat.color}26`, color: stat.color }}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xl font-semibold tracking-tight text-[#f2f7ff] tabular-nums">
                  {stat.value}
                </span>
                <span className="block truncate text-[12px] font-medium text-[#c5d8f0]">{stat.label}</span>
                <span className="block truncate text-[11px] text-[#6f88a8]">{stat.hint}</span>
              </span>
            </div>
          );
        })}
      </section>

      <section aria-label="Recent projects" className={`${panelClass} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-[#eaf2ff]">Your projects</h2>
            <p className="mt-0.5 text-[13px] text-[#8fa7c7]">{projects.length === 0 ? "No projects yet." : `${projects.length} saved in this browser`}</p>
          </div>
          <button type="button" className={secondaryBtn} onClick={() => importRef.current?.click()}>
            <Upload className="h-4 w-4" aria-hidden="true" /> Import project file
          </button>
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json,.clipwright"
            className="sr-only"
            aria-label="Choose a project file"
            onChange={(event) => void handleImportFile(event.target.files?.[0])}
          />
        </div>
        {importError && (
          <p role="alert" className="mt-3 rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-[13px] text-[#ffb9b0]">
            {importError}
          </p>
        )}
        {recent.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-[#223650] px-4 py-6 text-center text-sm text-[#8fa7c7]">
            No projects yet. Give the form below a name and press Create project.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-[#16263d]">
            {recent.map((project) => {
              const template = templates.find((item) => item.id === project.templateId) ?? null;
              const [tintA, tintB] = projectTint(project.id);
              const status = projectStatus(project);
              const isOpen = activeProject?.id === project.id;
              return (
                <li
                  key={project.id}
                  className={`flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 ${
                    isOpen ? "-mx-2 rounded-xl bg-[#0b1e39] px-2 shadow-[inset_2px_0_0_#5aa9ff]" : ""
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="grid h-11 w-16 shrink-0 place-items-center rounded-lg"
                    style={{ backgroundImage: `linear-gradient(135deg, ${tintA}, ${tintB})` }}
                  >
                    <Clapperboard className="h-4 w-4 text-white/85" />
                  </span>
                  <div className="min-w-0 flex-1 basis-52">
                    <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold text-[#eaf2ff]">
                      <span className="truncate">{project.name}</span>
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{ backgroundColor: status.bg, color: status.fg }}
                      >
                        {status.label}
                      </span>
                      {isOpen && (
                        <span className="rounded-full border border-[#22456f] bg-[#0b1e39] px-2 py-0.5 text-[10px] font-semibold text-[#5aa9ff]">
                          Open now
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#8fa7c7]">
                      {template ? template.name : "Blank project"} · {project.scenes.length} scenes ·{" "}
                      {formatClock(totalSeconds(project.scenes))} · {project.aspect}
                      {project.updatedAt > 0
                        ? ` · ${new Date(project.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      className={secondaryBtn}
                      aria-label={`Open ${project.name}`}
                      onClick={() => onOpen(project.id)}
                    >
                      Open <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <ProjectMenu
                      name={project.name}
                      onExport={() =>
                        downloadText(
                          `${safeFileName(project.name)}.clipwright.json`,
                          projectFileText(project),
                          "application/json"
                        )
                      }
                      onDuplicate={() => onDuplicate(project.id)}
                      onDelete={() => onDelete(project.id)}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-label="Video steps">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-xl font-semibold tracking-tight text-[#eaf2ff]">Your video in six steps</h2>
          <p className="text-[12px] text-[#8fa7c7]">Follow the row from left to right. Pick a step to open its workspace.</p>
        </div>
        <ol className={`${panelClass} mt-2.5 flex flex-col gap-1 p-2 xl:flex-row xl:items-stretch`}>
          {WORKFLOW_STEPS.map((step, index) => {
            const Icon = step.icon;
            const state = stepState(step.id, activeProject);
            const tint = STEP_TINTS[step.id];
            return (
              <li key={step.id} className="flex min-w-0 flex-1 items-center gap-1">
                <button
                  type="button"
                  onClick={() => onGoStep(step.id)}
                  disabled={!activeProject}
                  aria-label={`Open step ${step.number}: ${step.label}`}
                  title={step.hint}
                  className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition hover:bg-[#101f35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
                >
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
                    style={{ backgroundColor: tint.bg, color: tint.fg }}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[10px] font-semibold tracking-wider text-[#6f88a8] uppercase">Step {step.number}</span>
                    <span className="block truncate text-[13px] font-semibold text-[#eaf2ff]">{step.label}</span>
                    {state && <span className="block truncate text-[11px] font-medium text-[#8fa7c7]">{state}</span>}
                  </span>
                </button>
                {index < WORKFLOW_STEPS.length - 1 && (
                  <ChevronRight className="hidden h-4 w-4 shrink-0 text-[#3a567c] xl:block" aria-hidden="true" />
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <div className="space-y-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[#eaf2ff]">Start from a template</h2>
          <p className="mt-0.5 text-[13px] text-[#8fa7c7]">
            Pick a structure, then name the project. You can edit every scene after it is built.
          </p>
        </div>
        <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,400px)]">
          <section aria-label="Video templates" className="min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-semibold tracking-wider text-[#6f88a8] uppercase">Templates</h3>
              <span className="text-[12px] text-[#6f88a8]">
                {VIDEO_TEMPLATES.length} original structures
                {customTemplates.length > 0 ? ` · ${customTemplates.length} yours` : ""}
              </span>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {templates.map((template) => {
                const active = template.id === templateId;
                const custom = !VIDEO_TEMPLATES.some((builtIn) => builtIn.id === template.id);
                const seconds = template.beats.reduce((sum, beat) => sum + beat.seconds, 0);
                const art = TEMPLATE_ART[template.id] ?? TEMPLATE_ART_FALLBACK;
                const ArtIcon = art.icon;
                return (
                  <button
                    key={template.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => pickTemplate(template.id)}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      active
                        ? "border-[#5aa9ff] bg-[#0b1e39] shadow-[0_0_0_1px_#5aa9ff33]"
                        : "border-[#1c3049] bg-[#0e1c31] hover:border-[#2f4d74] hover:bg-[#101f35]"
                    }`}
                  >
                    <TemplateThumb
                      seed={template.id}
                      icon={ArtIcon}
                      from={art.from}
                      to={art.to}
                      aspect={template.aspect}
                      custom={custom}
                    />
                    <span className="mt-2 block truncate text-sm font-semibold text-[#eaf2ff]">{template.name}</span>
                    <span className="mt-0.5 block truncate text-[12px] text-[#90abce]" title={template.tagline}>
                      {template.tagline}
                    </span>
                    <span className="mt-1 block text-[11px] font-medium text-[#6f88a8]">
                      {custom ? "Your template · " : ""}
                      {template.beats.length} scenes · about {formatClock(seconds)}
                    </span>
                  </button>
                );
              })}
            </div>
            {customTemplates.length > 0 && (
              <div aria-label="Your saved templates" className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-[12px] text-[#6f88a8]">Your saved templates:</span>
                {customTemplates.map((template) => (
                  <span
                    key={template.id}
                    className="inline-flex items-center gap-1 rounded-full border border-[#223650] bg-[#0a1526] py-0.5 pr-1 pl-2.5 text-[12px] text-[#c5d8f0]"
                  >
                    {template.name}
                    <button
                      type="button"
                      aria-label={`Delete template ${template.name}`}
                      className={`${ghostBtn} px-1.5 py-0.5 text-[11px] text-[#ffb9b0]`}
                      onClick={() => onDeleteTemplate(template.id)}
                    >
                      Remove
                    </button>
                  </span>
                ))}
              </div>
            )}
          </section>

          <section aria-label="New project" className={`${panelClass} h-fit min-w-0 p-4`}>
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#5aa9ff26] text-[#5aa9ff]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="text-sm font-semibold text-[#eaf2ff]">New project</h3>
            </div>
            <p className="mt-2 text-[12px] leading-5 text-[#8fa7c7]">
              {selectedTemplate
                ? `Selected: ${selectedTemplate.name}. ${selectedTemplate.bestFor}`
                : "Blank project: start with an empty storyboard and add scenes by hand."}
            </p>
            <form onSubmit={handleSubmit} className="mt-3 grid gap-3">
              <Field label="Project name">
                <input
                  ref={nameRef}
                  aria-label="Project name"
                  className={inputClass}
                  value={name}
                  maxLength={80}
                  placeholder="e.g. Spring launch for Northstar"
                  onChange={(event) => setName(event.target.value)}
                />
              </Field>
              <Field label="Shape">
                <select
                  aria-label="Shape"
                  className={inputClass}
                  value={aspect}
                  onChange={(event) => setAspect(event.target.value as AspectId)}
                >
                  {ASPECTS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.id} · {item.short} — {item.hint}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Video template">
                <select
                  aria-label="Video template"
                  className={inputClass}
                  value={templateId}
                  onChange={(event) => pickTemplate(event.target.value)}
                >
                  <option value={BLANK_TEMPLATE_ID}>Blank project (no scenes yet)</option>
                  <optgroup label="Original templates">
                    {VIDEO_TEMPLATES.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </optgroup>
                  {customTemplates.length > 0 && (
                    <optgroup label="Your templates">
                      {customTemplates.map((template) => (
                        <option key={template.id} value={template.id}>
                          {template.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </Field>
              <Field label="Topic or angle (optional)">
                <input
                  aria-label="Topic or angle"
                  className={inputClass}
                  value={brief}
                  maxLength={600}
                  placeholder="e.g. a weekly report that writes itself"
                  onChange={(event) => setBrief(event.target.value)}
                />
              </Field>
              <Field label="Audience (optional)">
                <input
                  aria-label="Audience"
                  className={inputClass}
                  value={audience}
                  maxLength={120}
                  placeholder="e.g. busy team leads"
                  onChange={(event) => setAudience(event.target.value)}
                />
              </Field>
              {error && (
                <p role="alert" className="rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-[13px] text-[#ffb9b0]">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-[#6f88a8]">Saves in this browser only.</p>
                <button
                  type="submit"
                  className={`${primaryBtn} bg-gradient-to-r from-[#5aa9ff] to-[#8fa6ff] hover:from-[#7cbcff] hover:to-[#a9b8ff]`}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" /> Create project
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
