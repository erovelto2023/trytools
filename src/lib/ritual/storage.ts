import { EMPTY_SAVED, readPlan, type Plan, type Saved } from "./model";

const KEY = "trytools-ritual-builder-v1";
const BACKUP_KEY = "trytools-ritual-builder-last-backup";

export function readSaved(value: unknown): Saved {
  if (!value || typeof value !== "object") return EMPTY_SAVED;
  const data = value as { plans?: unknown; lastBackupAt?: unknown };
  const plans = Array.isArray(data.plans)
    ? (data.plans.map(readPlan).filter((plan): plan is Plan => Boolean(plan)) as Plan[])
    : [];
  return {
    plans,
    lastBackupAt: typeof data.lastBackupAt === "string" ? data.lastBackupAt : "",
  };
}

export function loadSaved(): Saved {
  if (typeof window === "undefined") return EMPTY_SAVED;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY_SAVED;
    const parsed = readSaved(JSON.parse(raw));
    return {
      ...parsed,
      lastBackupAt: parsed.lastBackupAt || window.localStorage.getItem(BACKUP_KEY) || "",
    };
  } catch {
    return EMPTY_SAVED;
  }
}

/** Returns a short message when the browser store is full. */
export function saveSaved(saved: Saved): string {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(saved));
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

export function clearSaved(): void {
  try {
    window.localStorage.removeItem(KEY);
    window.localStorage.removeItem(BACKUP_KEY);
  } catch {
    /* Nothing to clear. */
  }
}

export function storageBytes(saved: Saved): number {
  try {
    return new Blob([JSON.stringify(saved)]).size;
  } catch {
    return JSON.stringify(saved).length;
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
