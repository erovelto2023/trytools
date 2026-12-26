"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ACTIVE_KEY,
  BRAND_KEY,
  DEFAULT_BRAND,
  MAX_CUSTOM_TEMPLATES,
  MAX_PROJECTS,
  PREV_BRAND_KEY,
  PREV_PROJECTS_KEY,
  PROJECTS_KEY,
  TEMPLATES_KEY,
  VIDEO_TEMPLATES,
  createProject as createProjectModel,
  customTemplatesText,
  makeId,
  parseBackup,
  parseBrand,
  parseCustomTemplates,
  parseProjects,
  sampleProject,
  setCustomTemplates as registerCustomTemplates,
  templateFromScenes,
  type BrandKit,
  type Project,
  type ProjectDraft,
  type VideoTemplate,
} from "@/lib/clipwright";
import { copyClipMedia, copyProjectRecordings, copyVoiceMedia, deleteProjectMedia, deleteProjectRecordings, deleteVoiceMedia } from "@/lib/clipwright-media";

const HISTORY_LIMIT = 40;

export type StudioNotice = { kind: "ok" | "error"; text: string } | null;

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

function mediaIds(project: Project): string[] {
  return [...project.clips, ...project.media].map((item) => item.id);
}

/**
 * Shared data for Clipwright's separate tool pages. It reads and writes the
 * same browser storage keys as the Studio, so a project made in one tool shows
 * up in every other tool.
 */
export function useStudioStore() {
  const [ready, setReady] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [brand, setBrand] = useState<BrandKit>({ ...DEFAULT_BRAND });
  const [activeId, setActiveId] = useState("");
  const [customTemplates, setCustomTemplatesState] = useState<VideoTemplate[]>([]);
  const [notice, setNotice] = useState<StudioNotice>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [storageBlocked, setStorageBlocked] = useState(false);
  const [past, setPast] = useState<Project[][]>([]);
  const [future, setFuture] = useState<Project[][]>([]);
  const [prevCounter, setPrevCounter] = useState(0);

  const projectsRef = useRef<Project[]>([]);
  const brandRef = useRef<BrandKit>({ ...DEFAULT_BRAND });
  const activeIdRef = useRef("");
  const pastRef = useRef<Project[][]>([]);
  const futureRef = useRef<Project[][]>([]);
  const lastPushRef = useRef(0);

  function applyProjects(next: Project[]) {
    projectsRef.current = next;
    setProjects(next);
    try {
      const prevRaw = localStorage.getItem(PROJECTS_KEY);
      const nextRaw = JSON.stringify(next);
      if (prevRaw !== null && prevRaw !== nextRaw) {
        localStorage.setItem(PREV_PROJECTS_KEY, prevRaw);
        setPrevCounter((value) => value + 1);
      }
      localStorage.setItem(PROJECTS_KEY, nextRaw);
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }

  function applyBrand(next: BrandKit) {
    brandRef.current = next;
    setBrand(next);
    try {
      const prevRaw = localStorage.getItem(BRAND_KEY);
      const nextRaw = JSON.stringify(next);
      if (prevRaw !== null && prevRaw !== nextRaw) {
        localStorage.setItem(PREV_BRAND_KEY, prevRaw);
        setPrevCounter((value) => value + 1);
      }
      localStorage.setItem(BRAND_KEY, nextRaw);
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }

  function applyActive(id: string) {
    activeIdRef.current = id;
    setActiveId(id);
    write(ACTIVE_KEY, id);
  }

  function recordHistory(snapshot: Project[], coalesce: boolean) {
    const now = Date.now();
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

  useEffect(() => {
    const savedTemplates = parseCustomTemplates(read(TEMPLATES_KEY));
    registerCustomTemplates(savedTemplates);
    setCustomTemplatesState(savedTemplates);
    setStorageBlocked(!storageWorks());
    const rawProjects = read(PROJECTS_KEY);
    const loaded = rawProjects === null ? [sampleProject()] : parseProjects(rawProjects);
    projectsRef.current = loaded;
    setProjects(loaded);
    const savedBrand = parseBrand(read(BRAND_KEY));
    brandRef.current = savedBrand;
    setBrand(savedBrand);
    const savedActive = read(ACTIVE_KEY) ?? "";
    const initial = loaded.some((project) => project.id === savedActive) ? savedActive : loaded[0]?.id ?? "";
    activeIdRef.current = initial;
    setActiveId(initial);
    if (rawProjects === null) {
      try {
        localStorage.setItem(PROJECTS_KEY, JSON.stringify(loaded));
        localStorage.setItem(ACTIVE_KEY, initial);
      } catch {
        setSaveFailed(true);
      }
    }
    setReady(true);
  }, []);

  /* Keep other open tools and tabs in step, so a change here shows up there. */
  useEffect(() => {
    if (!ready) return;
    function onStorage(event: StorageEvent) {
      if (event.key === PROJECTS_KEY || event.key === null) {
        const reloaded = parseProjects(read(PROJECTS_KEY));
        projectsRef.current = reloaded;
        setProjects(reloaded);
      }
      if (event.key === BRAND_KEY || event.key === null) {
        const reloaded = parseBrand(read(BRAND_KEY));
        brandRef.current = reloaded;
        setBrand(reloaded);
      }
      if (event.key === ACTIVE_KEY || event.key === null) {
        const id = read(ACTIVE_KEY) ?? "";
        if (id && projectsRef.current.some((project) => project.id === id)) {
          activeIdRef.current = id;
          setActiveId(id);
        }
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [ready]);

  /* An active project that was removed falls back to the first project. */
  useEffect(() => {
    if (!ready) return;
    if (activeId && !projects.some((project) => project.id === activeId)) {
      const next = projects[0]?.id ?? "";
      activeIdRef.current = next;
      setActiveId(next);
      write(ACTIVE_KEY, next);
    }
  }, [projects, activeId, ready]);

  const undo = useCallback(() => {
    const earlier = pastRef.current;
    if (earlier.length === 0) return;
    const snapshot = earlier[earlier.length - 1];
    pastRef.current = earlier.slice(0, -1);
    futureRef.current = [...futureRef.current.slice(-(HISTORY_LIMIT - 1)), projectsRef.current];
    setPast(pastRef.current);
    setFuture(futureRef.current);
    applyProjects(snapshot);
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
    applyProjects(snapshot);
    lastPushRef.current = 0;
    setNotice(null);
  }, []);

  /* Ctrl+Z and Ctrl+Y undo and redo edits, except while typing in a field. */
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
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [redo, undo]);

  const selectProject = useCallback((id: string) => {
    if (!projectsRef.current.some((project) => project.id === id)) return;
    applyActive(id);
    setNotice(null);
  }, []);

  const patchActive = useCallback((updater: (project: Project) => Project) => {
    const id = activeIdRef.current;
    if (!id) return;
    const current = projectsRef.current;
    const next = current.map((project) =>
      project.id === id ? { ...updater(project), updatedAt: Date.now() } : project
    );
    recordHistory(current, true);
    applyProjects(next);
  }, []);

  const createProjectFrom = useCallback(
    (draft: ProjectDraft): Project | null => {
      const current = projectsRef.current;
      if (current.length >= MAX_PROJECTS) {
        setNotice({ kind: "error", text: `This browser holds up to ${MAX_PROJECTS} projects. Delete one first.` });
        return null;
      }
      const project = createProjectModel(draft, { brand: brandRef.current });
      recordHistory(current, false);
      applyProjects([project, ...current]);
      applyActive(project.id);
      setNotice(null);
      return project;
    },
    []
  );

  const addProject = useCallback((project: Project, message?: string) => {
    const current = projectsRef.current;
    recordHistory(current, false);
    applyProjects([project, ...current]);
    applyActive(project.id);
    if (message) setNotice({ kind: "ok", text: message });
  }, []);

  const duplicateProject = useCallback((id: string) => {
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
    applyActive(copy.id);
    const ids = mediaIds(source);
    if (ids.length > 0) void copyClipMedia(source.id, copy.id, ids);
    void copyVoiceMedia(source.id, copy.id);
    void copyProjectRecordings(source.id, copy.id);
    setNotice({ kind: "ok", text: `Duplicated "${source.name}" with its clips and media.` });
  }, []);

  const deleteProject = useCallback((id: string) => {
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
    if (activeIdRef.current === id) applyActive(remaining[0]?.id ?? "");
  }, []);

  const updateBrand = useCallback((next: BrandKit) => {
    applyBrand(next);
  }, []);

  const saveTemplate = useCallback((name: string): { ok: boolean; message: string } => {
    const active = projectsRef.current.find((project) => project.id === activeIdRef.current);
    if (!active) return { ok: false, message: "Open a project first." };
    if (active.scenes.length === 0) return { ok: false, message: "Add scenes before saving a template." };
    const cleanName = name.replace(/\s+/g, " ").trim().slice(0, 50);
    if (!cleanName) return { ok: false, message: "Add a template name first." };
    const existing = parseCustomTemplates(read(TEMPLATES_KEY));
    if (existing.some((template) => template.name.toLowerCase() === cleanName.toLowerCase())) {
      return { ok: false, message: `You already saved a template named "${cleanName}". Choose another name.` };
    }
    if (existing.length >= MAX_CUSTOM_TEMPLATES) {
      return { ok: false, message: `You can keep up to ${MAX_CUSTOM_TEMPLATES} templates. Remove one first.` };
    }
    const template = templateFromScenes(active.scenes, { name: cleanName, aspect: active.aspect });
    if (!template) return { ok: false, message: "Those scenes could not be saved." };
    const next = [...existing, template];
    registerCustomTemplates(next);
    setCustomTemplatesState(next);
    write(TEMPLATES_KEY, customTemplatesText(next));
    return {
      ok: true,
      message: `Saved "${template.name}" as a template with ${template.beats.length} ${template.beats.length === 1 ? "scene" : "scenes"}. Pick it for any new project.`,
    };
  }, []);

  const deleteTemplate = useCallback((id: string) => {
    const existing = parseCustomTemplates(read(TEMPLATES_KEY));
    const target = existing.find((template) => template.id === id);
    if (!target) return;
    const next = existing.filter((template) => template.id !== id);
    registerCustomTemplates(next);
    setCustomTemplatesState(next);
    write(TEMPLATES_KEY, customTemplatesText(next));
    const current = projectsRef.current;
    if (current.some((project) => project.templateId === id)) {
      recordHistory(current, false);
      applyProjects(
        current.map((project) =>
          project.templateId === id ? { ...project, templateId: "blank", updatedAt: Date.now() } : project
        )
      );
    }
    setNotice({ kind: "ok", text: `Removed the template "${target.name}". Its projects keep their scenes.` });
  }, []);

  const restore = useCallback((nextProjects: Project[], nextBrand: BrandKit | null) => {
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
    if (nextBrand) applyBrand(nextBrand);
    applyActive(restored[0]?.id ?? "");
    setNotice({
      kind: "ok",
      text: `Restored ${restored.length} ${restored.length === 1 ? "project" : "projects"} from the backup.`,
    });
  }, []);

  const restorePrevious = useCallback(() => {
    const rawProjects = read(PREV_PROJECTS_KEY);
    const rawBrand = read(PREV_BRAND_KEY);
    const current = projectsRef.current;
    if (rawProjects !== null && rawProjects !== JSON.stringify(current)) {
      const restored = parseProjects(rawProjects);
      recordHistory(current, false);
      applyProjects(restored);
      applyActive(restored[0]?.id ?? "");
    }
    if (rawBrand !== null && rawBrand !== JSON.stringify(brandRef.current)) {
      applyBrand(parseBrand(rawBrand));
    }
    setNotice({ kind: "ok", text: "Restored the older copy from this browser." });
  }, []);

  const clearAll = useCallback(() => {
    const current = projectsRef.current;
    recordHistory(current, false);
    for (const project of current) {
      const ids = mediaIds(project);
      if (ids.length > 0) void deleteProjectMedia(project.id, ids);
      void deleteVoiceMedia(project.id);
      void deleteProjectRecordings(project.id);
    }
    applyProjects([]);
    applyBrand({ ...DEFAULT_BRAND });
    applyActive("");
    setNotice(null);
  }, []);

  const previous = useMemo(() => {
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
    // prevCounter refreshes this copy after a save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects, brand, prevCounter, ready]);

  const templates = useMemo(() => [...VIDEO_TEMPLATES, ...customTemplates], [customTemplates]);
  const active = projects.find((project) => project.id === activeId) ?? null;

  return {
    ready,
    projects,
    active,
    activeId,
    brand,
    templates,
    notice,
    saveFailed,
    storageBlocked,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    previous,
    setNotice,
    selectProject,
    patchActive,
    createProjectFrom,
    addProject,
    duplicateProject,
    deleteProject,
    updateBrand,
    saveTemplate,
    deleteTemplate,
    restore,
    restorePrevious,
    clearAll,
    undo,
    redo,
    parseBackup,
  };
}

export type StudioStore = ReturnType<typeof useStudioStore>;
