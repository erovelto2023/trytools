import {
  EMPTY_LIBRARY,
  MAX_REFERENCES,
  type Library,
  type Reference,
} from "./model";

const KEY = "trytools-grimoire-v1";
const BACKUP_KEY = "trytools-grimoire-last-backup";

function isLibrary(value: unknown): value is Library {
  if (!value || typeof value !== "object") return false;
  const library = value as Partial<Library>;
  return Array.isArray(library.entries) && Array.isArray(library.references);
}

export function readLibrary(value: unknown): Library {
  if (!isLibrary(value)) return EMPTY_LIBRARY;
  return {
    entries: value.entries,
    references: value.references,
    customProvenance: Array.isArray(value.customProvenance) ? value.customProvenance : [],
    hideTitles: value.hideTitles === true,
    lastBackupAt: typeof value.lastBackupAt === "string" ? value.lastBackupAt : "",
  };
}

export function loadLibrary(): Library {
  if (typeof window === "undefined") return EMPTY_LIBRARY;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY_LIBRARY;
    const parsed = readLibrary(JSON.parse(raw));
    return {
      ...parsed,
      lastBackupAt: parsed.lastBackupAt || window.localStorage.getItem(BACKUP_KEY) || "",
    };
  } catch {
    return EMPTY_LIBRARY;
  }
}

/** Returns a short message when the browser store is full. */
export function saveLibrary(library: Library): string {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(library));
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
    /* The backup file still downloads. */
  }
  return stamp;
}

export function clearLibrary(): void {
  try {
    window.localStorage.removeItem(KEY);
    window.localStorage.removeItem(BACKUP_KEY);
  } catch {
    /* Nothing to clear. */
  }
}

export function storageBytes(library: Library): number {
  try {
    return new Blob([JSON.stringify(library)]).size;
  } catch {
    return JSON.stringify(library).length;
  }
}

export function unusedReferenceCount(library: Library): number {
  const used = new Set(library.entries.flatMap((entry) => entry.referenceIds));
  return library.references.filter((reference) => !used.has(reference.id)).length;
}

export function removeReference(references: Reference[], id: string): Reference[] {
  return references.slice(0, MAX_REFERENCES).filter((reference) => reference.id !== id);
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
