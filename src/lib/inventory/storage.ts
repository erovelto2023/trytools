import { EMPTY_INVENTORY, readCategory, readChecklist, readItem, type Inventory } from "./model";

const KEY = "trytools-altar-inventory-v1";
const BACKUP_KEY = "trytools-altar-inventory-last-backup";

export function readInventoryStore(value: unknown): Inventory {
  if (!value || typeof value !== "object") return EMPTY_INVENTORY;
  const data = value as Record<string, unknown>;
  const items = Array.isArray(data.items)
    ? (data.items.map(readItem).filter(Boolean) as Inventory["items"])
    : [];
  const categories = Array.isArray(data.categories)
    ? (data.categories.map(readCategory).filter(Boolean) as Inventory["categories"])
    : EMPTY_INVENTORY.categories;
  const ids = new Set(items.map((item) => item.id));
  const checklists = Array.isArray(data.checklists)
    ? (data.checklists
        .map((checklist) => readChecklist(checklist, ids))
        .filter(Boolean) as Inventory["checklists"])
    : [];
  return {
    items,
    categories: categories.length ? categories : EMPTY_INVENTORY.categories,
    checklists,
    lastBackupAt: typeof data.lastBackupAt === "string" ? data.lastBackupAt : "",
  };
}

export function loadInventory(): Inventory {
  if (typeof window === "undefined") return EMPTY_INVENTORY;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { ...EMPTY_INVENTORY, lastBackupAt: window.localStorage.getItem(BACKUP_KEY) ?? "" };
    const parsed = readInventoryStore(JSON.parse(raw));
    return {
      ...parsed,
      lastBackupAt: parsed.lastBackupAt || window.localStorage.getItem(BACKUP_KEY) || "",
    };
  } catch {
    return EMPTY_INVENTORY;
  }
}

/** Returns a short message when the browser store is full. */
export function saveInventory(inventory: Inventory): string {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(inventory));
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

export function clearInventory(): void {
  try {
    window.localStorage.removeItem(KEY);
    window.localStorage.removeItem(BACKUP_KEY);
  } catch {
    /* Nothing to clear. */
  }
}

export function storageBytes(inventory: Inventory): number {
  try {
    return new Blob([JSON.stringify(inventory)]).size;
  } catch {
    return JSON.stringify(inventory).length;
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
