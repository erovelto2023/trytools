"use client";

import type { DailyResponse, Mark, WordList } from "./types";

const DB_NAME = "trytools-word-guess";
const DB_VERSION = 1;
const STORE = "lists";
export const DAILY_KEY = "tt-word-guess-daily-v1";

export class StorageUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageUnavailableError";
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new StorageUnavailableError("This browser cannot store lists."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(new StorageUnavailableError("The browser blocked local storage for this site."));
    request.onblocked = () =>
      reject(new StorageUnavailableError("Close other tabs of this site, then try again."));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new StorageUnavailableError("The list could not be read."));
  });
}

export async function readLists(): Promise<WordList[]> {
  const db = await openDb();
  try {
    const tx = db.transaction(STORE, "readonly");
    const all = await requestResult<WordList[]>(tx.objectStore(STORE).getAll() as IDBRequest<WordList[]>);
    return all.sort((a, b) => b.updatedAt - a.updatedAt);
  } finally {
    db.close();
  }
}

export async function readList(id: string): Promise<WordList | null> {
  const db = await openDb();
  try {
    const tx = db.transaction(STORE, "readonly");
    const found = await requestResult<WordList | undefined>(
      tx.objectStore(STORE).get(id) as IDBRequest<WordList | undefined>
    );
    return found ?? null;
  } finally {
    db.close();
  }
}

export async function writeList(list: WordList): Promise<void> {
  const db = await openDb();
  try {
    const tx = db.transaction(STORE, "readwrite");
    await requestResult(tx.objectStore(STORE).put(list) as IDBRequest<IDBValidKey>);
  } catch (error) {
    if (error instanceof DOMException && error.name === "QuotaExceededError") {
      throw new StorageUnavailableError(
        "There is no space left in this browser. Export the list before you leave."
      );
    }
    throw error;
  } finally {
    db.close();
  }
}

export async function removeList(id: string): Promise<void> {
  const db = await openDb();
  try {
    const tx = db.transaction(STORE, "readwrite");
    await requestResult(tx.objectStore(STORE).delete(id) as IDBRequest<undefined>);
  } finally {
    db.close();
  }
}

export function newListId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `list-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Choose a fair random word with the browser's secure random source. */
export function randomWord(words: string[]): string {
  if (words.length === 0) throw new Error("The list is empty.");
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return words[buffer[0] % words.length];
}

export type SavedDaily = DailyResponse & {
  guesses: string[];
  savedAt: number;
};

export function readDailyState(): SavedDaily | null {
  try {
    const raw = window.localStorage.getItem(DAILY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedDaily;
    if (!parsed || typeof parsed.date !== "string" || !Array.isArray(parsed.guesses)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeDailyState(state: SavedDaily): void {
  try {
    window.localStorage.setItem(DAILY_KEY, JSON.stringify(state));
  } catch {
    /* Private mode may block writes; the current round still works in memory. */
  }
}

export type SavedCustomRound = {
  listId: string;
  length: number;
  attempts: number;
  answer: string;
  guesses: string[];
  rows: { guess: string; marks: Mark[] }[];
  status: "playing" | "won" | "lost";
};

const CUSTOM_KEY = "tt-word-guess-custom-v1";

export function readCustomRound(): SavedCustomRound | null {
  try {
    const raw = window.sessionStorage.getItem(CUSTOM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedCustomRound;
    if (!parsed || typeof parsed.answer !== "string" || !Array.isArray(parsed.rows)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeCustomRound(round: SavedCustomRound): void {
  try {
    window.sessionStorage.setItem(CUSTOM_KEY, JSON.stringify(round));
  } catch {
    /* The round still works without a saved copy. */
  }
}

export function clearCustomRound(): void {
  try {
    window.sessionStorage.removeItem(CUSTOM_KEY);
  } catch {
    /* Nothing to clear. */
  }
}

export function clearDailyState(): void {
  try {
    window.localStorage.removeItem(DAILY_KEY);
  } catch {
    /* Nothing to clear. */
  }
}
