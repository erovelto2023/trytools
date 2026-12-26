"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import {
  Camera,
  Clapperboard,
  Film,
  Home,
  Keyboard,
  Layers,
  MonitorPlay,
  Palette,
  Plus,
  Redo2,
  Scissors,
  Search,
  ShieldCheck,
  Undo2,
  X,
} from "lucide-react";
import BrandPanel from "./BrandPanel";
import HomeBoard from "./HomeBoard";
import Prompter from "./Prompter";
import Shorts from "./Shorts";
import Storyboard from "./Storyboard";
import Cuts from "./Cuts";
import Editor from "./Editor";
import Recorder from "./Recorder";
import { WorkflowBar, type EditorStep, type WorkflowStepId } from "./Workflow";
import { ghostBtn, panelClass, primaryBtn, projectTint, secondaryBtn } from "./ui";
import {
  ACTIVE_KEY,
  BLANK_TEMPLATE_ID,
  BRAND_KEY,
  DEFAULT_BRAND,
  MAX_CUSTOM_TEMPLATES,
  MAX_PROJECTS,
  PREV_BRAND_KEY,
  PREV_PROJECTS_KEY,
  PROJECTS_KEY,
  TEMPLATES_KEY,
  VIDEO_TEMPLATES,
  buildShortProject,
  createProject,
  customTemplatesText,
  formatClock,
  makeId,
  parseBackup,
  parseBrand,
  parseCustomTemplates,
  parseProjectFile,
  parseProjects,
  parseScriptToScenes,
  sampleProject,
  setCustomTemplates as registerCustomTemplates,
  templateFromScenes,
  totalSeconds,
  type BrandKit,
  type Project,
  type ProjectDraft,
  type ShortClipPick,
  type ShortPlatformId,
  type VideoTemplate,
} from "@/lib/clipwright";
import {
  copyClipMedia,
  copyProjectRecordings,
  copyVoiceMedia,
  deleteProjectMedia,
  deleteProjectRecordings,
  deleteVoiceMedia,
  loadClipMedia,
  saveClipMedia,
} from "@/lib/clipwright-media";

type ViewId = "home" | "storyboard" | "prompter" | "shorts" | "cuts" | "recorder" | "editor" | "brand";

type NavItem = { id: ViewId; label: string; icon: typeof Home };

/** The sidebar in four groups, in the order a video is made. */
const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  { label: "", items: [{ id: "home", label: "Home", icon: Home }] },
  {
    label: "Plan",
    items: [
      { id: "storyboard", label: "Storyboard", icon: Clapperboard },
      { id: "prompter", label: "Prompter", icon: MonitorPlay },
      { id: "shorts", label: "Shorts", icon: Scissors },
    ],
  },
  {
    label: "Record",
    items: [
      { id: "recorder", label: "Recorder", icon: Camera },
      { id: "cuts", label: "Cuts", icon: Film },
    ],
  },
  { label: "Finish", items: [{ id: "editor", label: "Editor", icon: Layers }] },
  { label: "Setup", items: [{ id: "brand", label: "Brand & data", icon: Palette }] },
];

const NAV: NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

/** Icon colour for each workspace in the sidebar. */
const NAV_TINTS: Record<ViewId, string> = {
  home: "#5aa9ff",
  storyboard: "#5aa9ff",
  prompter: "#a78bfa",
  shorts: "#f472b6",
  recorder: "#34d399",
  cuts: "#fbbf24",
  editor: "#38bdf8",
  brand: "#fb923c",
};

const SHORTCUTS: { keys: string; label: string }[] = [
  { keys: "Ctrl+Z", label: "Undo the last change" },
  { keys: "Ctrl+Shift+Z or Ctrl+Y", label: "Redo the last undone change" },
  { keys: "1 – 8", label: "Switch workspace" },
  { keys: "/", label: "Search your projects" },
  { keys: "?", label: "Show or hide this list" },
  { keys: "Esc", label: "Close this list or clear the search" },
  { keys: "Space", label: "Start or pause the prompter" },
  { keys: "R", label: "Reset the prompter to the top" },
];

const HISTORY_LIMIT = 40;

function mediaIds(project: Project): string[] {
  return [...project.clips, ...project.media].map((item) => item.id);
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function storageWorks(): boolean {
  try {
    const key = "clipwright-storage-check";
    localStorage.setItem(key, "1");
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export default function StudioApp() {
  const [ready, setReady] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [brand, setBrand] = useState<BrandKit>({ ...DEFAULT_BRAND });
  const [activeId, setActiveId] = useState("");
  const [view, setView] = useState<ViewId>("home");
  const [editorStep, setEditorStep] = useState<EditorStep>("edit");
  const [customTemplates, setCustomTemplates] = useState<VideoTemplate[]>([]);
  const [query, setQuery] = useState("");
  const [past, setPast] = useState<Project[][]>([]);
  const [future, setFuture] = useState<Project[][]>([]);
  const [saveIssues, setSaveIssues] = useState({ projects: false, brand: false, templates: false });
  const [storageBlocked, setStorageBlocked] = useState(false);
  const [prevCounter, setPrevCounter] = useState(0);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [droppedBackup, setDroppedBackup] = useState<{
    projects: Project[];
    brand: BrandKit | null;
    name: string;
  } | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const projectsRef = useRef<Project[]>([]);
  const pastRef = useRef<Project[][]>([]);
  const futureRef = useRef<Project[][]>([]);
  const lastPushRef = useRef(0);
  const searchRef = useRef<HTMLInputElement>(null);

  function applyProjects(next: Project[]) {
    projectsRef.current = next;
    setProjects(next);
  }

  function markSave(key: "projects" | "brand" | "templates", ok: boolean) {
    setSaveIssues((prev) => (prev[key] === !ok ? prev : { ...prev, [key]: !ok }));
  }

  function recordHistory(snapshot: Project[], coalesce: boolean) {
    const now = Date.now();
    // Only quick edits of the same kind share one undo step. A clear action (create, delete,
    // restore) sets the marker to 0, so the next edit always keeps its own snapshot.
    if (coalesce && lastPushRef.current > 0 && now - lastPushRef.current < 900) {
      lastPushRef.current = now;
      return;
    }
    lastPushRef.current = coalesce ? now : 0;
    const nextPast = [...pastRef.current.slice(-(HISTORY_LIMIT - 1)), snapshot];
    pastRef.current = nextPast;
    futureRef.current = [];
    setPast(nextPast);
    setFuture([]);
  }

  const undo = useCallback(() => {
    const earlier = pastRef.current;
    if (earlier.length === 0) return;
    const snapshot = earlier[earlier.length - 1];
    pastRef.current = earlier.slice(0, -1);
    futureRef.current = [...futureRef.current.slice(-(HISTORY_LIMIT - 1)), projectsRef.current];
    setPast(pastRef.current);
    setFuture(futureRef.current);
    projectsRef.current = snapshot;
    setProjects(snapshot);
    lastPushRef.current = 0;
    setNotice(null);
  }, []);

  const redo = useCallback(() => {
    const later = futureRef.current;
    if (later.length === 0) return;
    const snapshot = later[later.length - 1];
    futureRef.current = later.slice(0, -1);
    pastRef.current = [...pastRef.current.slice(-(HISTORY_LIMIT - 1)), projectsRef.current];
    setFuture(futureRef.current);
    setPast(pastRef.current);
    projectsRef.current = snapshot;
    setProjects(snapshot);
    lastPushRef.current = 0;
    setNotice(null);
  }, []);

  useEffect(() => {
    const savedTemplates = parseCustomTemplates(read(TEMPLATES_KEY));
    registerCustomTemplates(savedTemplates);
    setCustomTemplates(savedTemplates);
    setStorageBlocked(!storageWorks());
    const rawProjects = read(PROJECTS_KEY);
    const loaded = rawProjects === null ? [sampleProject()] : parseProjects(rawProjects);
    const savedBrand = parseBrand(read(BRAND_KEY));
    const savedActive = read(ACTIVE_KEY) ?? "";
    projectsRef.current = loaded;
    setProjects(loaded);
    setBrand(savedBrand);
    setActiveId(loaded.some((project) => project.id === savedActive) ? savedActive : loaded[0]?.id ?? "");
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      const prevRaw = localStorage.getItem(PROJECTS_KEY);
      const nextRaw = JSON.stringify(projects);
      if (prevRaw !== null && prevRaw !== nextRaw) {
        localStorage.setItem(PREV_PROJECTS_KEY, prevRaw);
        setPrevCounter((value) => value + 1);
      }
      localStorage.setItem(PROJECTS_KEY, nextRaw);
      markSave("projects", true);
    } catch {
      markSave("projects", false);
    }
  }, [projects, ready]);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(ACTIVE_KEY, activeId);
    } catch {
      /* Active project choice is a convenience; the failure shows in the save badge. */
    }
  }, [activeId, ready]);

  useEffect(() => {
    if (!ready) return;
    try {
      const prevRaw = localStorage.getItem(BRAND_KEY);
      const nextRaw = JSON.stringify(brand);
      if (prevRaw !== null && prevRaw !== nextRaw) {
        localStorage.setItem(PREV_BRAND_KEY, prevRaw);
        setPrevCounter((value) => value + 1);
      }
      localStorage.setItem(BRAND_KEY, nextRaw);
      markSave("brand", true);
    } catch {
      markSave("brand", false);
    }
  }, [brand, ready]);

  useEffect(() => {
    if (!ready) return;
    if (activeId && !projects.some((project) => project.id === activeId)) {
      setActiveId(projects[0]?.id ?? "");
    }
  }, [projects, activeId, ready]);

  /* A new open project starts the Editor on its Edit step. */
  useEffect(() => {
    setEditorStep("edit");
  }, [activeId]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || Boolean(target?.isContentEditable);
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (mod && key === "z") {
        if (typing) return;
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && key === "y") {
        if (typing) return;
        event.preventDefault();
        redo();
        return;
      }
      if (typing || mod || event.altKey) return;
      if (event.key === "?") {
        event.preventDefault();
        setHelpOpen((value) => !value);
        return;
      }
      if (event.key === "/") {
        event.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (event.key === "Escape") {
        setHelpOpen(false);
        return;
      }
      const number = Number(event.key);
      if (Number.isInteger(number) && number >= 1 && number <= NAV.length) {
        event.preventDefault();
        setView(NAV[number - 1].id);
        setHelpOpen(false);
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [redo, undo]);

  const active = projects.find((project) => project.id === activeId) ?? projects[0] ?? null;
  const activeView = NAV.find((item) => item.id === view) ?? NAV[0];
  const currentStep: WorkflowStepId | null =
    view === "editor"
      ? editorStep === "export"
        ? "export"
        : "edit"
      : view === "storyboard" || view === "prompter" || view === "recorder" || view === "cuts"
        ? view
        : null;

  function goToStep(step: WorkflowStepId) {
    if (step === "edit" || step === "export") {
      setEditorStep(step);
      setView("editor");
    } else {
      setView(step);
    }
    setNotice(null);
  }
  const templates = useMemo(() => [...VIDEO_TEMPLATES, ...customTemplates], [customTemplates]);
  const previous = useMemo((): { projects: Project[]; brand: BrandKit | null } | null => {
    if (!ready) return null;
    const rawProjects = read(PREV_PROJECTS_KEY);
    const rawBrand = read(PREV_BRAND_KEY);
    const projectsChanged = rawProjects !== null && rawProjects !== JSON.stringify(projects);
    const brandChanged = rawBrand !== null && rawBrand !== JSON.stringify(brand);
    if (!projectsChanged && !brandChanged) return null;
    return {
      projects: rawProjects !== null ? parseProjects(rawProjects) : projects,
      brand: rawBrand !== null ? parseBrand(rawBrand) : null,
    };
  }, [projects, brand, prevCounter, ready]);

  const search = query.trim().toLowerCase();
  const visibleProjects = search
    ? projects.filter(
        (project) => project.name.toLowerCase().includes(search) || project.brief.toLowerCase().includes(search)
      )
    : projects;

  function applyCustomTemplates(list: VideoTemplate[]) {
    registerCustomTemplates(list);
    setCustomTemplates(list);
    markSave("templates", write(TEMPLATES_KEY, customTemplatesText(list)));
  }

  function patchActive(updater: (project: Project) => Project) {
    const id = active?.id;
    if (!id) return;
    const current = projectsRef.current;
    const next = current.map((project) =>
      project.id === id ? { ...updater(project), updatedAt: Date.now() } : project
    );
    recordHistory(current, true);
    applyProjects(next);
  }

  function handleCreate(draft: ProjectDraft) {
    const current = projectsRef.current;
    if (current.length >= MAX_PROJECTS) {
      setNotice({ kind: "error", text: `This browser holds up to ${MAX_PROJECTS} projects. Delete one first.` });
      return;
    }
    const project = createProject(draft, { brand });
    recordHistory(current, false);
    applyProjects([project, ...current]);
    setActiveId(project.id);
    setView("storyboard");
    setNotice(null);
  }

  function handleOpen(id: string) {
    setActiveId(id);
    setView("storyboard");
    setNotice(null);
  }

  function handleDuplicate(id: string) {
    const current = projectsRef.current;
    const source = current.find((project) => project.id === id);
    if (!source) return;
    if (current.length >= MAX_PROJECTS) {
      setNotice({ kind: "error", text: `This browser holds up to ${MAX_PROJECTS} projects. Delete one first.` });
      return;
    }
    const now = Date.now();
    const copy: Project = {
      ...source,
      id: makeId("proj"),
      name: `${source.name} copy`.slice(0, 80),
      clips: source.clips.map((clip) => ({ ...clip })),
      media: source.media.map((item) => ({ ...item })),
      scenes: source.scenes.map((scene) => ({ ...scene })),
      createdAt: now,
      updatedAt: now,
    };
    recordHistory(current, false);
    applyProjects([copy, ...current]);
    setActiveId(copy.id);
    setView("storyboard");
    const ids = mediaIds(source);
    if (ids.length > 0) void copyClipMedia(source.id, copy.id, ids);
    void copyVoiceMedia(source.id, copy.id);
    void copyProjectRecordings(source.id, copy.id);
    setNotice({ kind: "ok", text: `Duplicated "${source.name}" with its clips and media.` });
  }

  function handleDelete(id: string) {
    const current = projectsRef.current;
    const target = current.find((project) => project.id === id);
    recordHistory(current, false);
    if (target) {
      const ids = mediaIds(target);
      if (ids.length > 0) void deleteProjectMedia(id, ids);
      void deleteVoiceMedia(id);
      void deleteProjectRecordings(id);
    }
    const remaining = current.filter((project) => project.id !== id);
    applyProjects(remaining);
    if (activeId === id) setActiveId(remaining[0]?.id ?? "");
  }

  function handleRestore(nextProjects: Project[], nextBrand: BrandKit | null) {
    const current = projectsRef.current;
    recordHistory(current, false);
    const keep = new Set(nextProjects.map((project) => project.id));
    for (const project of current) {
      if (keep.has(project.id)) continue;
      const ids = mediaIds(project);
      if (ids.length > 0) void deleteProjectMedia(project.id, ids);
      void deleteVoiceMedia(project.id);
      void deleteProjectRecordings(project.id);
    }
    const restored = nextProjects.slice(0, MAX_PROJECTS);
    applyProjects(restored);
    if (nextBrand) setBrand(nextBrand);
    setActiveId(restored[0]?.id ?? "");
    setView("home");
    setNotice({
      kind: "ok",
      text: `Restored ${restored.length} ${restored.length === 1 ? "project" : "projects"} from the backup.`,
    });
  }

  function handleRestorePrevious() {
    const rawProjects = read(PREV_PROJECTS_KEY);
    const rawBrand = read(PREV_BRAND_KEY);
    const current = projectsRef.current;
    if (rawProjects !== null && rawProjects !== JSON.stringify(current)) {
      const restored = parseProjects(rawProjects);
      recordHistory(current, false);
      applyProjects(restored);
      setActiveId(restored[0]?.id ?? "");
    }
    if (rawBrand !== null && rawBrand !== JSON.stringify(brand)) {
      setBrand(parseBrand(rawBrand));
    }
    setView("home");
    setNotice({ kind: "ok", text: "Restored the older copy from this browser." });
  }

  function handleClearAll() {
    const current = projectsRef.current;
    recordHistory(current, false);
    for (const project of current) {
      const ids = mediaIds(project);
      if (ids.length > 0) void deleteProjectMedia(project.id, ids);
      void deleteVoiceMedia(project.id);
      void deleteProjectRecordings(project.id);
    }
    applyProjects([]);
    setBrand({ ...DEFAULT_BRAND });
    setActiveId("");
    setNotice(null);
  }

  function handleMakeShort(text: string, name: string) {
    const current = projectsRef.current;
    if (current.length >= MAX_PROJECTS) {
      setNotice({ kind: "error", text: `This browser holds up to ${MAX_PROJECTS} projects. Delete one first.` });
      return;
    }
    const project = createProject(
      {
        name: name.slice(0, 80),
        templateId: BLANK_TEMPLATE_ID,
        aspect: "9:16",
        brief: text.slice(0, 600),
        audience: active?.audience ?? brand.audience,
      },
      { brand }
    );
    project.scenes = parseScriptToScenes(text, { idPrefix: `${project.id}-d` });
    recordHistory(current, false);
    applyProjects([project, ...current]);
    setActiveId(project.id);
    setView("storyboard");
    setNotice(null);
  }

  async function handleCreateClipShort(picks: ShortClipPick[], options: { name: string; platform: ShortPlatformId }) {
    if (projectsRef.current.length >= MAX_PROJECTS) {
      setNotice({ kind: "error", text: `This browser holds up to ${MAX_PROJECTS} projects. Delete one first.` });
      return;
    }
    if (!active) return;
    const built = buildShortProject(active, picks, { name: options.name, platform: options.platform, brand });
    if (!built) {
      setNotice({ kind: "error", text: "Pick at least one clip with a full second or more to build a short." });
      return;
    }
    if (built.media.length > 0) {
      const blobs = await loadClipMedia(active.id);
      for (const item of built.media) {
        const blob = blobs[item.fromId];
        if (blob) await saveClipMedia(built.project.id, item.toId, blob);
      }
    }
    const current = projectsRef.current;
    recordHistory(current, false);
    applyProjects([built.project, ...current]);
    setActiveId(built.project.id);
    setEditorStep("edit");
    setView("editor");
    setNotice({
      kind: "ok",
      text: `Built "${built.project.name}" with ${built.project.clips.length} ${built.project.clips.length === 1 ? "clip" : "clips"}. Edit it on the timeline.`,
    });
  }

  function handleImportProject(imported: Project) {
    const current = projectsRef.current;
    if (current.length >= MAX_PROJECTS) {
      setNotice({ kind: "error", text: `This browser holds up to ${MAX_PROJECTS} projects. Delete one first.` });
      return;
    }
    const now = Date.now();
    const id = !imported.id || current.some((project) => project.id === imported.id) ? makeId("proj") : imported.id;
    const project: Project = {
      ...imported,
      id,
      name: imported.name || "Imported project",
      createdAt: now,
      updatedAt: now,
    };
    recordHistory(current, false);
    applyProjects([project, ...current]);
    setActiveId(project.id);
    setView("storyboard");
    setDroppedBackup(null);
    setNotice({ kind: "ok", text: `Imported "${project.name}" from a project file.` });
  }

  function handleSaveTemplate(name: string): { ok: boolean; message: string } {
    if (!active) return { ok: false, message: "Open a project first." };
    if (active.scenes.length === 0) return { ok: false, message: "Add scenes before saving a template." };
    const cleanName = name.replace(/\s+/g, " ").trim().slice(0, 50);
    if (!cleanName) return { ok: false, message: "Add a template name first." };
    if (customTemplates.some((template) => template.name.toLowerCase() === cleanName.toLowerCase())) {
      return { ok: false, message: `You already saved a template named "${cleanName}". Choose another name.` };
    }
    if (customTemplates.length >= MAX_CUSTOM_TEMPLATES) {
      return { ok: false, message: `You can keep up to ${MAX_CUSTOM_TEMPLATES} templates. Remove one first.` };
    }
    const template = templateFromScenes(active.scenes, { name: cleanName, aspect: active.aspect });
    if (!template) return { ok: false, message: "Those scenes could not be saved." };
    applyCustomTemplates([...customTemplates, template]);
    return {
      ok: true,
      message: `Saved "${template.name}" as a template with ${template.beats.length} ${template.beats.length === 1 ? "scene" : "scenes"}. Pick it for any new project.`,
    };
  }

  function handleDeleteTemplate(id: string) {
    const target = customTemplates.find((template) => template.id === id);
    if (!target) return;
    applyCustomTemplates(customTemplates.filter((template) => template.id !== id));
    const current = projectsRef.current;
    if (current.some((project) => project.templateId === id)) {
      recordHistory(current, false);
      applyProjects(
        current.map((project) =>
          project.templateId === id ? { ...project, templateId: BLANK_TEMPLATE_ID, updatedAt: Date.now() } : project
        )
      );
    }
    setNotice({ kind: "ok", text: `Removed the template "${target.name}". Its projects keep their scenes.` });
  }

  async function importDroppedFile(file: File) {
    setNotice(null);
    try {
      const raw = await file.text();
      const single = parseProjectFile(raw);
      if (single) {
        handleImportProject(single);
        return;
      }
      const backup = parseBackup(raw);
      if (backup) {
        setDroppedBackup({ projects: backup.projects, brand: backup.brand, name: file.name });
        return;
      }
      setNotice({ kind: "error", text: "That file is not a Clipwright project or backup." });
    } catch {
      setNotice({ kind: "error", text: "That file could not be read." });
    }
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    if (event.dataTransfer?.types?.includes("Files")) event.preventDefault();
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    event.preventDefault();
    void importDroppedFile(file);
  }

  function applyDroppedBackup() {
    if (!droppedBackup) return;
    const dropped = droppedBackup;
    setDroppedBackup(null);
    handleRestore(dropped.projects, dropped.brand);
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070e1c] text-sm text-[#8fa7c7]">
        Opening Clipwright Studio…
      </div>
    );
  }

  const saveWarning = storageBlocked || saveIssues.projects || saveIssues.brand || saveIssues.templates;
  const editorView = view === "editor";

  return (
    <div
      className="min-h-screen bg-[#070e1c] text-[#e6effc] selection:bg-[#5aa9ff] selection:text-[#061326]"
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <a
        href="#clipwright-workspace"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[#5aa9ff] focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#061326]"
      >
        Skip to workspace
      </a>
      <div className="mx-auto flex min-h-screen max-w-[1500px] flex-col lg:flex-row">
        <aside className="border-b border-[#152740] bg-[#0a1626] lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-b-0">
          <div className="flex items-center gap-2.5 px-4 py-4">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#5aa9ff] text-[#061326]">
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="6" width="18" height="12" rx="2" />
                <path d="M3 10h18M8 6l2 4M14 6l2 4" />
                <path d="M11 12.2l3 1.8-3 1.8z" fill="currentColor" stroke="none" />
              </svg>
            </span>
            <span>
              <span className="block text-base leading-tight font-semibold tracking-tight text-[#f2f7ff]">Clipwright</span>
              <span className="block text-[10px] font-semibold tracking-[0.22em] text-[#8fa7c7] uppercase">Studio</span>
            </span>
          </div>

          <nav aria-label="Studio workspaces" className="flex flex-wrap gap-1 px-2 pb-2 lg:flex-col lg:flex-nowrap lg:gap-0">
            {NAV_GROUPS.map((group) => (
              <div key={group.label || "home"} className="contents lg:block">
                {group.label && (
                  <p className="mt-3 mb-1 hidden px-3 text-[10px] font-semibold tracking-[0.18em] text-[#52709a] uppercase lg:block">
                    {group.label}
                  </p>
                )}
                <div className="flex flex-wrap gap-1 lg:flex-col lg:flex-nowrap">
                  {group.items.map((item) => {
                    const index = NAV.findIndex((entry) => entry.id === item.id);
                    const Icon = item.icon;
                    const current = view === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setView(item.id)}
                        aria-current={current ? "page" : undefined}
                        title={`${item.label} (${index + 1})`}
                        className={`inline-flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-[13px] font-medium transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff] ${
                          current
                            ? "bg-[#142d4d] text-[#f2f7ff] shadow-[inset_2px_0_0_#5aa9ff]"
                            : "text-[#9db4d2] hover:bg-[#102036] hover:text-[#e6effc]"
                        }`}
                      >
                        <span
                          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg"
                          style={{ backgroundColor: `${NAV_TINTS[item.id]}1f`, color: NAV_TINTS[item.id] }}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="mx-4 my-3 hidden h-px bg-[#152740] lg:block" />

          <div className="px-4 pb-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold tracking-[0.18em] text-[#6f88a8] uppercase">Projects</p>
              <button
                type="button"
                onClick={() => setView("home")}
                aria-label="New project"
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold text-[#5aa9ff] hover:bg-[#102036] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" /> New
              </button>
            </div>
            <div className="relative mt-2">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#6f88a8]" aria-hidden="true" />
              <input
                ref={searchRef}
                type="search"
                aria-label="Search projects"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setQuery("");
                    event.currentTarget.blur();
                  }
                }}
                placeholder="Search projects  ( / )"
                className="w-full rounded-lg border border-[#223650] bg-[#081221] py-1.5 pr-2.5 pl-8 text-[12px] text-[#e6effc] placeholder:text-[#52709a] focus:border-[#5aa9ff] focus:outline-none"
              />
            </div>
            <ul className="mt-2 space-y-1">
              {projects.length === 0 && <li className="px-1.5 text-[12px] text-[#6f88a8]">No projects yet.</li>}
              {projects.length > 0 && visibleProjects.length === 0 && (
                <li className="px-1.5 text-[12px] text-[#6f88a8]">No projects match.</li>
              )}
              {visibleProjects.map((project) => {
                const current = active?.id === project.id;
                const [tintA, tintB] = projectTint(project.id);
                return (
                  <li key={project.id}>
                    <button
                      type="button"
                      onClick={() => setActiveId(project.id)}
                      aria-current={current ? "true" : undefined}
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff] ${
                        current
                          ? "bg-[#142d4d] text-[#f2f7ff] shadow-[inset_2px_0_0_#5aa9ff]"
                          : "text-[#a3bcd9] hover:bg-[#102036] hover:text-[#e6effc]"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="grid h-8 w-10 shrink-0 place-items-center rounded-md"
                        style={{ backgroundImage: `linear-gradient(135deg, ${tintA}, ${tintB})` }}
                      >
                        <Clapperboard className="h-3.5 w-3.5 text-white/85" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12px] font-medium">{project.name}</span>
                        <span className="block truncate text-[10px] text-[#6f88a8]">
                          {project.scenes.length} scenes · {formatClock(totalSeconds(project.scenes))}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mt-auto hidden px-4 pb-4 lg:block">
            <p className="flex items-start gap-1.5 text-[11px] leading-4 text-[#6f88a8]">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7fd0ff]" aria-hidden="true" />
              Saves in this browser. No account. No uploads.
            </p>
          </div>
        </aside>

        <main
          id="clipwright-workspace"
          tabIndex={-1}
          className={
            editorView
              ? "min-w-0 flex-1 px-2 py-2 outline-none sm:px-3"
              : "min-w-0 flex-1 px-4 py-5 outline-none sm:px-6 lg:px-8"
          }
        >
          {editorView ? (
            <header className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-[#152740] pb-2">
              <h1 className="shrink-0 text-lg font-semibold tracking-tight text-[#f2f7ff]">Editor</h1>
              {active && <WorkflowBar current={currentStep} onSelect={goToStep} compact />}
            </header>
          ) : (
          <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[#152740] pb-4">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.18em] text-[#6f88a8] uppercase">Workspace</p>
              <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-[#f2f7ff]">{activeView.label}</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={undo}
                disabled={past.length === 0}
                aria-label="Undo"
                title="Undo the last change (Ctrl+Z)"
                className={secondaryBtn}
              >
                <Undo2 className="h-4 w-4" aria-hidden="true" /> Undo
              </button>
              <button
                type="button"
                onClick={redo}
                disabled={future.length === 0}
                aria-label="Redo"
                title="Redo the last undone change (Ctrl+Shift+Z)"
                className={secondaryBtn}
              >
                <Redo2 className="h-4 w-4" aria-hidden="true" /> Redo
              </button>
              <button
                type="button"
                onClick={() => setHelpOpen((value) => !value)}
                aria-label="Keyboard shortcuts"
                aria-expanded={helpOpen}
                title="Keyboard shortcuts (?)"
                className={secondaryBtn}
              >
                <Keyboard className="h-4 w-4" aria-hidden="true" /> Shortcuts
              </button>
              {active && (
                <span className="inline-flex max-w-[320px] items-center gap-1.5 truncate rounded-full border border-[#223650] bg-[#0c1729] px-3 py-1 text-[12px] text-[#c5d8f0]">
                  <Clapperboard className="h-3.5 w-3.5 shrink-0 text-[#5aa9ff]" aria-hidden="true" />
                  <span className="truncate">{active.name}</span>
                </span>
              )}
              {!saveWarning ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1f3f6a] bg-[#0a1b33] px-2.5 py-1 text-[11px] font-medium text-[#9fc9ff]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#7fd0ff]" aria-hidden="true" /> Saved locally
                </span>
              ) : (
                <span role="alert" className="inline-flex items-center gap-1.5 rounded-full border border-[#4a3a5f] bg-[#1c1830] px-2.5 py-1 text-[11px] font-semibold text-[#ffcf9a]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#ff8a5b]" aria-hidden="true" /> Not saved — storage is full or blocked
                </span>
              )}
            </div>
          </header>
          )}

          {saveWarning && (
            <p role="alert" className="mt-4 rounded-xl border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-[13px] text-[#ffb9b0]">
              This browser did not save your latest change. Download a backup under Brand &amp; data before you close the
              tab. You can still keep working in this tab.
            </p>
          )}

          {droppedBackup && (
            <div role="status" className="mt-4 rounded-xl border border-[#22456f] bg-[#0c2140] p-3.5">
              <p className="text-[13px] font-medium text-[#cfe5ff]">
                {droppedBackup.name} is a backup with {droppedBackup.projects.length}{" "}
                {droppedBackup.projects.length === 1 ? "project" : "projects"}. Replace the current {projects.length}{" "}
                {projects.length === 1 ? "project" : "projects"} and brand kit?
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className={primaryBtn} onClick={applyDroppedBackup}>
                  Use this backup
                </button>
                <button type="button" className={secondaryBtn} onClick={() => setDroppedBackup(null)}>
                  Cancel
                </button>
              </div>
            </div>
          )}

          {notice && (
            <div
              role={notice.kind === "error" ? "alert" : "status"}
              className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[13px] ${
                notice.kind === "error"
                  ? "border-[#5a3243] bg-[#2a1a26] text-[#ffb9b0]"
                  : "border-[#234b80] bg-[#0d2240] text-[#a9d1ff]"
              }`}
            >
              <span>{notice.text}</span>
              <button type="button" aria-label="Dismiss message" onClick={() => setNotice(null)} className={ghostBtn}>
                <X className="h-3.5 w-3.5" aria-hidden="true" /> Dismiss
              </button>
            </div>
          )}

          {helpOpen && (
            <section aria-label="Keyboard shortcuts" className={`${panelClass} mt-4 p-4`}>
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#eaf2ff]">Keyboard shortcuts</h2>
                <button type="button" className={ghostBtn} onClick={() => setHelpOpen(false)} aria-label="Close shortcuts">
                  Close
                </button>
              </div>
              <dl className="mt-3 grid gap-2 text-[12px] sm:grid-cols-2">
                {SHORTCUTS.map((item) => (
                  <div key={item.keys} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#16263d] bg-[#0c1729] px-3 py-2">
                    <dt className="font-semibold text-[#d5e3f7]">{item.keys}</dt>
                    <dd className="text-[#9db4d2]">{item.label}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-[11px] text-[#6f88a8]">
                Shortcuts do not fire while you type in a text box. On a Mac, use ⌘ instead of Ctrl.
              </p>
            </section>
          )}

          {active && view !== "home" && view !== "brand" && !editorView && (
            <div className="mt-4">
              <WorkflowBar current={currentStep} onSelect={goToStep} />
            </div>
          )}

          <div className={editorView ? "mt-2" : "mt-5"}>
            {view === "home" && (
              <HomeBoard
                projects={projects}
                activeProject={active}
                onGoStep={goToStep}
                templates={templates}
                onCreate={handleCreate}
                onOpen={handleOpen}
                onDuplicate={handleDuplicate}
                onDelete={handleDelete}
                onImportProject={handleImportProject}
                onDeleteTemplate={handleDeleteTemplate}
              />
            )}

            {view !== "home" && view !== "brand" && !active && (
              <div className="rounded-2xl border border-dashed border-[#223650] px-4 py-12 text-center">
                <h2 className="text-lg font-semibold text-[#eaf2ff]">No project is open.</h2>
                <p className="mx-auto mt-1 max-w-md text-sm text-[#8fa7c7]">
                  Create a project on the Home screen, then come back to this workspace.
                </p>
                <button type="button" className={`${primaryBtn} mt-4`} onClick={() => setView("home")}>
                  Go to Home
                </button>
              </div>
            )}

            {view === "storyboard" && active && (
              <Storyboard
                key={active.id}
                project={active}
                brand={brand}
                templates={templates}
                onUpdate={patchActive}
                onGoPrompter={() => setView("prompter")}
                onSaveTemplate={handleSaveTemplate}
                onGoEditor={() => setView("editor")}
                onDuplicateProject={() => {
                  handleDuplicate(active.id);
                }}
                onDeleteProject={() => {
                  handleDelete(active.id);
                }}
              />
            )}

            {view === "prompter" && active && (
              <Prompter
                key={active.id}
                project={active}
                onUpdate={patchActive}
                onGoStoryboard={() => setView("storyboard")}
                onGoCuts={() => setView("cuts")}
                onGoEditor={() => setView("editor")}
              />
            )}

            {view === "shorts" && active && (
              <Shorts
                key={active.id}
                project={active}
                brand={brand}
                onCreateShort={handleMakeShort}
                onCreateClipShort={handleCreateClipShort}
                onGoRecorder={() => setView("recorder")}
                onGoCuts={() => setView("cuts")}
                onGoEditor={() => setView("editor")}
              />
            )}

            {view === "cuts" && active && <Cuts key={active.id} project={active} brand={brand} onUpdate={patchActive} />}

            {view === "recorder" && active && (
              <Recorder
                key={active.id}
                project={active}
                onUpdate={patchActive}
                onGoCuts={() => setView("cuts")}
                onGoPrompter={() => setView("prompter")}
              />
            )}

            {view === "editor" && active && (
              <Editor
                key={active.id}
                project={active}
                onUpdate={patchActive}
                onGoCuts={() => setView("cuts")}
                step={editorStep}
                onStep={setEditorStep}
                canUndo={past.length > 0}
                canRedo={future.length > 0}
                onUndo={undo}
                onRedo={redo}
              />
            )}

            {view === "brand" && (
              <BrandPanel
                brand={brand}
                onChange={setBrand}
                projects={projects}
                previous={previous}
                onRestore={handleRestore}
                onRestorePrevious={handleRestorePrevious}
                onClearAll={handleClearAll}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
