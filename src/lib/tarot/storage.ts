import { EMPTY_JOURNAL, type Journal } from "./model";

const KEY = "trytools-tarot-journal-v1";
const BACKUP_KEY = "trytools-tarot-journal-last-backup";

function isJournal(value: unknown): value is Journal {
  if (!value || typeof value !== "object") return false;
  const journal = value as Partial<Journal>;
  return Array.isArray(journal.readings) && Array.isArray(journal.spreads);
}

export function readJournal(value: unknown): Journal {
  if (!isJournal(value)) return EMPTY_JOURNAL;
  return {
    readings: value.readings,
    spreads: value.spreads,
    lastBackupAt: typeof value.lastBackupAt === "string" ? value.lastBackupAt : "",
  };
}

export function loadJournal(): Journal {
  if (typeof window === "undefined") return EMPTY_JOURNAL;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY_JOURNAL;
    const parsed = readJournal(JSON.parse(raw));
    return {
      ...parsed,
      lastBackupAt: parsed.lastBackupAt || window.localStorage.getItem(BACKUP_KEY) || "",
    };
  } catch {
    return EMPTY_JOURNAL;
  }
}

/** Returns a short message when the browser store is full. */
export function saveJournal(journal: Journal): string {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(journal));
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

export function clearJournal(): void {
  try {
    window.localStorage.removeItem(KEY);
    window.localStorage.removeItem(BACKUP_KEY);
  } catch {
    /* Nothing to clear. */
  }
}

export function storageBytes(journal: Journal): number {
  try {
    return new Blob([JSON.stringify(journal)]).size;
  } catch {
    return JSON.stringify(journal).length;
  }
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
