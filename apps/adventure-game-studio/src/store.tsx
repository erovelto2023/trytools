import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Project, Selection } from './types';
import { createDemoProject } from './demo';
import { loadProject, normalizeProject, saveProject } from './persistence';
import { compactProjectAssets } from './lib/assetRegistry';

export type ToastKind = 'info' | 'success' | 'error';

export interface Toast {
  id: number;
  text: string;
  kind: ToastKind;
}

interface UpdateOptions {
  history?: boolean;
  coalesce?: string;
}

interface ProjectContextValue {
  project: Project;
  selection: Selection;
  select: (selection: Selection) => void;
  update: (mutate: (draft: Project) => void, options?: UpdateOptions) => void;
  beginHistory: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  play: boolean;
  playRoomId: string | null;
  setPlay: (playing: boolean, roomId?: string | null) => void;
  toasts: Toast[];
  toast: (text: string, kind?: ToastKind) => void;
  replaceProject: (project: Project, message?: string) => void;
  saveNow: () => void;
  compactAssets: () => void;
}

const ProjectContext = createContext<ProjectContextValue | null>(null);

function isProjectLike(value: unknown): value is Project {
  if (!value || typeof value !== 'object') return false;
  const p = value as Partial<Project>;
  return (
    p.version === 1 &&
    typeof p.name === 'string' &&
    !!p.resolution &&
    typeof p.resolution.width === 'number' &&
    Array.isArray(p.rooms) &&
    Array.isArray(p.characters) &&
    Array.isArray(p.items)
  );
}

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const [project, setProject] = useState<Project>(() => normalizeProject(createDemoProject()));
  const [ready, setReady] = useState(false);
  const [selection, setSelection] = useState<Selection>(() => ({ kind: 'project' }));
  const [play, setPlayState] = useState(false);
  const [playRoomId, setPlayRoomId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [, setTick] = useState(0);
  const projectRef = useRef(project);
  projectRef.current = project;
  const history = useRef<Project[]>([]);
  const future = useRef<Project[]>([]);
  const lastPush = useRef({ key: '', time: 0 });
  const toastId = useRef(0);
  const loaded = useRef(false);

  const toast = useCallback((text: string, kind: ToastKind = 'info') => {
    const id = (toastId.current += 1);
    setToasts((current) => [...current.slice(-2), { id, text, kind }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const pushHistory = useCallback((coalesce?: string) => {
    const time = Date.now();
    if (coalesce && lastPush.current.key === coalesce && time - lastPush.current.time < 900) {
      lastPush.current = { key: coalesce, time };
      return;
    }
    history.current.push(structuredClone(projectRef.current));
    if (history.current.length > 30) history.current.shift();
    future.current = [];
    lastPush.current = { key: coalesce || `h${time}`, time };
    setTick((t) => t + 1);
  }, []);

  const beginHistory = useCallback(() => {
    history.current.push(structuredClone(projectRef.current));
    if (history.current.length > 30) history.current.shift();
    future.current = [];
    lastPush.current = { key: '', time: 0 };
    setTick((t) => t + 1);
  }, []);

  const update = useCallback(
    (mutate: (draft: Project) => void, options?: UpdateOptions) => {
      const previous = projectRef.current;
      const next = structuredClone(previous);
      mutate(next);
      if (options?.history !== false) pushHistory(options?.coalesce);
      projectRef.current = next;
      setProject(next);
    },
    [pushHistory],
  );

  const undo = useCallback(() => {
    const previous = history.current.pop();
    if (!previous) return;
    future.current.push(projectRef.current);
    projectRef.current = previous;
    setProject(previous);
    lastPush.current = { key: '', time: 0 };
    setTick((t) => t + 1);
  }, []);

  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    history.current.push(projectRef.current);
    projectRef.current = next;
    setProject(next);
    lastPush.current = { key: '', time: 0 };
    setTick((t) => t + 1);
  }, []);

  const replaceProject = useCallback(
    (next: Project, message?: string) => {
      const normalized = normalizeProject(next);
      history.current = [];
      future.current = [];
      lastPush.current = { key: '', time: 0 };
      projectRef.current = normalized;
      setProject(normalized);
      setSelection(normalized.rooms.length ? { kind: 'room', roomId: normalized.rooms[0].id } : { kind: 'project' });
      if (message) toast(message, 'success');
      saveProject(normalized).catch(() => undefined);
    },
    [toast],
  );

  const saveNow = useCallback(() => {
    saveProject(projectRef.current)
      .then(() => toast('Project saved to this browser', 'success'))
      .catch(() => toast('Could not save the project in this browser', 'error'));
  }, [toast]);

  const compactAssets = useCallback(() => {
    let added = 0;
    update((draft) => {
      added = compactProjectAssets(draft);
    });
    toast(added ? `${added} image${added === 1 ? '' : 's'} added to the asset library` : 'Assets are already compact', 'success');
  }, [toast, update]);

  useEffect(() => {
    let alive = true;
    loadProject()
      .then((saved) => {
        if (!alive || loaded.current) return;
        loaded.current = true;
        if (saved && isProjectLike(saved)) {
          let restored = normalizeProject(saved);
          const isLegacyDemo =
            restored.name === 'The Clocktower Key' &&
            restored.rooms.length === 3 &&
            restored.rooms.some((room) => room.id === 'room-street') &&
            restored.rooms.some((room) => room.id === 'room-belfry');
          if (isLegacyDemo) {
            restored = normalizeProject(createDemoProject());
          }
          if (
            restored.rooms.length &&
            (!restored.startRoomId || !restored.rooms.some((r) => r.id === restored.startRoomId))
          ) {
            restored.startRoomId = restored.rooms[0].id;
          }
          projectRef.current = restored;
          setProject(restored);
          setSelection(restored.rooms.length ? { kind: 'room', roomId: restored.rooms[0].id } : { kind: 'project' });
          toast(isLegacyDemo ? 'Rebuilt The Clocktower Key with six scenes' : 'Restored your last project', 'info');
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, [toast]);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => {
      saveProject(project).catch(() => undefined);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [project, ready]);

  useEffect(() => {
    if (!project.rooms.length) return;
    if (selection.kind === 'room' || selection.kind === 'hotspot') {
      if (!project.rooms.some((r) => r.id === selection.roomId)) {
        setSelection({ kind: 'room', roomId: project.rooms[0].id });
      }
    }
  }, [project.rooms, selection]);

  const setPlay = useCallback((playing: boolean, roomId: string | null = null) => {
    setPlayRoomId(roomId);
    setPlayState(playing);
  }, []);

  const value: ProjectContextValue = {
    project,
    selection,
    select: setSelection,
    update,
    beginHistory,
    undo,
    redo,
    canUndo: history.current.length > 0,
    canRedo: future.current.length > 0,
    play,
    playRoomId,
    setPlay,
    toasts,
    toast,
    replaceProject,
    saveNow,
    compactAssets,
  };

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProject(): ProjectContextValue {
  const value = useContext(ProjectContext);
  if (!value) throw new Error('useProject must be used inside ProjectProvider');
  return value;
}

export function useProjectStats() {
  const { project } = useProject();
  return {
    rooms: project.rooms.length,
    characters: project.characters.length,
    items: project.items.length,
    dialogues: project.characters.filter((c) => c.dialog.length > 0).length,
  };
}
