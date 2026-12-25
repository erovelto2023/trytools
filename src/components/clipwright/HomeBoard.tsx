"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Clapperboard,
  Copy,
  Download,
  Film,
  Layers,
  MonitorPlay,
  Palette,
  Plus,
  Scissors,
  Upload,
} from "lucide-react";
import { STUDIO_TOOLS, type StudioToolId } from "./studioTools";
import { WORKFLOW_STEPS, type WorkflowStepId } from "./Workflow";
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
  safeFileName,
  secondaryBtn,
} from "./ui";

const TOOL_GLYPHS: Record<StudioToolId, typeof Clapperboard> = {
  storyboard: Clapperboard,
  prompter: MonitorPlay,
  recorder: Camera,
  cuts: Film,
  shorts: Scissors,
  editor: Layers,
  brand: Palette,
};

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

  return (
    <div className="space-y-6">
      <section aria-label="Dashboard" className={`${panelClass} overflow-hidden p-5 sm:p-6`}>
        <p className="text-[11px] font-semibold tracking-[0.18em] text-[#5aa9ff] uppercase">Your dashboard</p>
        <h2 className="mt-2 max-w-2xl text-2xl font-semibold tracking-tight text-[#eef5ff] sm:text-3xl">
          Plan the next video in one clear flow.
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#91accf]">
          Six steps, from the first idea to the saved video. Everything runs and saves in this browser. No account and
          no uploads.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-[12px] text-[#8fa7c7]">Working on</span>
          {activeProject ? (
            <>
              <span className="inline-flex max-w-[320px] items-center gap-1.5 truncate rounded-full border border-[#223650] bg-[#0c1729] px-3 py-1 text-[12px] text-[#c5d8f0]">
                <Clapperboard className="h-3.5 w-3.5 shrink-0 text-[#5aa9ff]" aria-hidden="true" />
                <span className="truncate">{activeProject.name}</span>
              </span>
              <button
                type="button"
                className={secondaryBtn}
                onClick={() => onGoStep("storyboard")}
                aria-label="Continue to Storyboard"
              >
                Continue <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </>
          ) : (
            <span className="text-[12px] text-[#9db4d2]">No project yet. Pick a template below and create one to begin.</span>
          )}
        </div>
      </section>

      <section aria-label="Video steps">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[#eaf2ff]">Your video in six steps</h2>
          <p className="mt-0.5 text-[13px] text-[#8fa7c7]">
            Pick a step to open its workspace. The six steps stay at the top of every workspace.
          </p>
        </div>
        <ol className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {WORKFLOW_STEPS.map((step) => {
            const Icon = step.icon;
            const state = stepState(step.id, activeProject);
            return (
              <li key={step.id}>
                <button
                  type="button"
                  onClick={() => onGoStep(step.id)}
                  disabled={!activeProject}
                  aria-label={`Open step ${step.number}: ${step.label}`}
                  className="flex h-full w-full items-start gap-3 rounded-2xl border border-[#1c3049] bg-[#0e1c31] p-4 text-left transition hover:border-[#2f4d74] hover:bg-[#101f35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#142d4d] text-[#5aa9ff]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-[#eaf2ff]">
                      <span className="text-[11px] font-semibold tracking-wider text-[#5aa9ff] uppercase">Step {step.number}</span>
                      {step.label}
                    </span>
                    <span className="mt-0.5 block text-[12px] leading-5 text-[#90abce]">{step.hint}</span>
                    {state && <span className="mt-1.5 block text-[11px] font-medium text-[#6f88a8]">{state}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-label="Video templates">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[#eaf2ff]">Start from a template</h2>
            <p className="mt-0.5 text-[13px] text-[#8fa7c7]">Pick a structure. You can edit every scene after it is built.</p>
          </div>
          <span className="text-[12px] text-[#6f88a8]">
            {VIDEO_TEMPLATES.length} original structures
            {customTemplates.length > 0 ? ` · ${customTemplates.length} yours` : ""}
          </span>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {templates.map((template) => {
            const active = template.id === templateId;
            const custom = !VIDEO_TEMPLATES.some((builtIn) => builtIn.id === template.id);
            const seconds = template.beats.reduce((sum, beat) => sum + beat.seconds, 0);
            return (
              <button
                key={template.id}
                type="button"
                aria-pressed={active}
                onClick={() => pickTemplate(template.id)}
                className={`rounded-2xl border p-4 text-left transition ${
                  active
                    ? "border-[#5aa9ff] bg-[#0b1e39] shadow-[0_0_0_1px_#5aa9ff33]"
                    : "border-[#1c3049] bg-[#0e1c31] hover:border-[#2f4d74] hover:bg-[#101f35]"
                }`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#eaf2ff]">{template.name}</span>
                  <span className="flex shrink-0 items-center gap-1">
                    {custom && (
                      <span className="rounded-full border border-[#22456f] bg-[#0b1e39] px-2 py-0.5 text-[10px] font-semibold text-[#5aa9ff]">
                        Yours
                      </span>
                    )}
                    <span className="rounded-full border border-[#223650] bg-[#091426] px-2 py-0.5 text-[10px] font-semibold text-[#9db4d2]">
                      {template.aspect}
                    </span>
                  </span>
                </span>
                <span className="mt-1.5 block text-[12px] leading-5 text-[#90abce]">{template.tagline}</span>
                <span className="mt-3 block text-[11px] font-medium text-[#6f88a8]">
                  {custom ? "Your template · " : ""}
                  {template.beats.length} scenes · about {formatClock(seconds)}
                </span>
              </button>
            );
          })}
        </div>
        {customTemplates.length > 0 && (
          <div aria-label="Your saved templates" className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-[#6f88a8]">Your saved templates:</span>
            {customTemplates.map((template) => (
              <span
                key={template.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#223650] bg-[#0a1526] py-0.5 pr-1 pl-2.5 text-[12px] text-[#c5d8f0]"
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

      <section aria-label="New project" className={`${panelClass} p-5`}>
        <h2 className="text-lg font-semibold tracking-tight text-[#eaf2ff]">New project</h2>
        <p className="mt-0.5 text-[13px] text-[#8fa7c7]">
          {selectedTemplate
            ? `Selected: ${selectedTemplate.name}. ${selectedTemplate.bestFor}`
            : "Blank project: start with an empty storyboard and add scenes by hand."}
        </p>
        <form onSubmit={handleSubmit} className="mt-4 grid gap-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Project name" className="md:col-span-2">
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
          </div>
          <div className="grid gap-4 md:grid-cols-3">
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
          </div>
          {error && (
            <p role="alert" className="rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-[13px] text-[#ffb9b0]">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[12px] text-[#6f88a8]">Saved in this browser only. Brand details fill the template lines.</p>
            <button type="submit" className={primaryBtn}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Create project
            </button>
          </div>
        </form>
      </section>

      <section aria-label="Studio tools" className={`${panelClass} p-5`}>
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[#eaf2ff]">Studio tools</h2>
          <p className="mt-0.5 text-[13px] text-[#8fa7c7]">
            Open each step in its own page. Every tool shares the same projects, brand kit and local media.
          </p>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {STUDIO_TOOLS.map((tool) => {
            const Glyph = TOOL_GLYPHS[tool.id];
            return (
              <Link
                key={tool.id}
                href={tool.href}
                className="group flex items-start gap-3 rounded-xl border border-[#1b2f4a] bg-[#0a1626] p-3 transition motion-reduce:transition-none hover:border-[#35557f] hover:bg-[#102036] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff]"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#102036] text-[#5aa9ff]">
                  <Glyph className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1 text-sm font-semibold text-[#eaf2ff]">
                    {tool.label}
                    <ArrowRight className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
                  </span>
                  <span className="mt-0.5 block text-[12px] leading-5 text-[#8fa7c7]">{tool.blurb}</span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section aria-label="Recent projects" className={`${panelClass} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[#eaf2ff]">Your projects</h2>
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
          <p className="mt-4 rounded-xl border border-dashed border-[#223650] px-4 py-8 text-center text-sm text-[#8fa7c7]">
            No projects yet. Give the form above a name and press Create project.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-[#16263d]">
            {recent.map((project) => {
              const template = templates.find((item) => item.id === project.templateId) ?? null;
              return (
                <li key={project.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="truncate text-sm font-semibold text-[#eaf2ff]">{project.name}</p>
                    <p className="mt-0.5 text-[12px] text-[#8fa7c7]">
                      {template ? template.name : "Blank project"} · {project.scenes.length} scenes ·{" "}
                      {formatClock(totalSeconds(project.scenes))} · {project.aspect}
                      {project.updatedAt > 0
                        ? ` · ${new Date(project.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      className={secondaryBtn}
                      aria-label={`Open ${project.name}`}
                      onClick={() => onOpen(project.id)}
                    >
                      Open <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={ghostBtn}
                      aria-label={`Export ${project.name}`}
                      onClick={() =>
                        downloadText(
                          `${safeFileName(project.name)}.clipwright.json`,
                          projectFileText(project),
                          "application/json"
                        )
                      }
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" /> Export
                    </button>
                    <button
                      type="button"
                      className={ghostBtn}
                      aria-label={`Duplicate ${project.name}`}
                      onClick={() => onDuplicate(project.id)}
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Duplicate
                    </button>
                    <ConfirmButton
                      label="Delete"
                      confirmLabel="Confirm delete"
                      ariaLabel={`Delete ${project.name}`}
                      className={ghostBtn}
                      onConfirm={() => onDelete(project.id)}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
