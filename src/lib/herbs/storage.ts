import { EMPTY_NOTEBOOK, type Notebook } from "./model";

const KEY = "trytools-herb-notebook-v1";
const BACKUP_KEY = "trytools-herb-notebook-last-backup";

function isNotebook(value: unknown): value is Notebook {
  if (!value || typeof value !== "object") return false;
  const notebook = value as Partial<Notebook>;
  return Array.isArray(notebook.entries) && Array.isArray(notebook.sources);
}

export function readNotebook(value: unknown): Notebook {
  if (!isNotebook(value)) return EMPTY_NOTEBOOK;
  return {
    entries: value.entries,
    sources: value.sources,
    lastBackupAt: typeof value.lastBackupAt === "string" ? value.lastBackupAt : "",
  };
}

export function loadNotebook(): Notebook {
  if (typeof window === "undefined") return EMPTY_NOTEBOOK;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY_NOTEBOOK;
    const parsed = readNotebook(JSON.parse(raw));
    return {
      ...parsed,
      lastBackupAt: parsed.lastBackupAt || window.localStorage.getItem(BACKUP_KEY) || "",
    };
  } catch {
    return EMPTY_NOTEBOOK;
  }
}

/** Returns a short message when the browser store is full. */
export function saveNotebook(notebook: Notebook): string {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(notebook));
    return "";
  } catch {
    return "The browser could not save. Storage may be full. Export a backup now.";
  }
}

export function markBackup(): string {
  const stamp = new Date().toISOString();
  try {
    window.localStorage.setItem(BACKUP_KEY, stamp);
  } catch {
    /* The file still downloads. */
  }
  return stamp;
}

export function clearNotebook(): void {
  try {
    window.localStorage.removeItem(KEY);
    window.localStorage.removeItem(BACKUP_KEY);
  } catch {
    /* Nothing to clear. */
  }
}

export function storageBytes(notebook: Notebook): number {
  try {
    return new Blob([JSON.stringify(notebook)]).size;
  } catch {
    return JSON.stringify(notebook).length;
  }
}

export function unusedSourceCount(notebook: Notebook): number {
  const used = new Set(notebook.entries.flatMap((entry) => entry.sourceIds));
  return notebook.sources.filter((source) => !used.has(source.id)).length;
}

export function downloadText(name: string, text: string, type: string): void {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
