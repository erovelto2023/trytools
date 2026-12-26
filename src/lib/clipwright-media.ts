/**
 * Stores local media files and thumbnails in IndexedDB so previews and edits
 * keep working after a reload. Files never leave this browser. When
 * IndexedDB is blocked, every call fails quietly and playback still works
 * for the current session.
 */
import { storagePercent } from "./clipwright.ts";

const DB_NAME = "clipwright-media";
const DB_VERSION = 3;
const STORE = "clips";
const VOICE_STORE = "voice";
const THUMB_STORE = "thumbs";
// Prompter recordings live in their own database so the shared media schema stays stable.
const RECORDING_DB_NAME = "clipwright-prompter-media";
const RECORDING_STORE = "recordings";

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      if (!db.objectStoreNames.contains(VOICE_STORE)) db.createObjectStore(VOICE_STORE);
      if (!db.objectStoreNames.contains(THUMB_STORE)) db.createObjectStore(THUMB_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

function mediaKey(projectId: string, clipId: string): string {
  return `${projectId}:${clipId}`;
}

export async function saveClipMedia(projectId: string, clipId: string, blob: Blob): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(blob, mediaKey(projectId, clipId));
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    } finally {
      db.close();
    }
  });
}

export async function loadClipMedia(projectId: string): Promise<Record<string, Blob>> {
  const db = await openDb();
  if (!db) return {};
  return new Promise((resolve) => {
    const found: Record<string, Blob> = {};
    try {
      const prefix = `${projectId}:`;
      const tx = db.transaction(STORE, "readonly");
      const range = IDBKeyRange.bound(prefix, `${prefix}\uffff`);
      const request = tx.objectStore(STORE).openCursor(range);
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        const key = String(cursor.key);
        if (key.startsWith(prefix) && cursor.value instanceof Blob) {
          found[key.slice(prefix.length)] = cursor.value;
        }
        cursor.continue();
      };
      tx.oncomplete = () => resolve(found);
      tx.onerror = () => resolve(found);
      tx.onabort = () => resolve(found);
    } catch {
      resolve({});
    } finally {
      db.close();
    }
  });
}

export async function deleteClipMedia(projectId: string, clipId: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(mediaKey(projectId, clipId));
  } catch {
    /* Storage is optional. */
  } finally {
    db.close();
  }
}

export async function deleteProjectMedia(projectId: string, clipIds: readonly string[]): Promise<void> {
  if (clipIds.length === 0) return;
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction([STORE, THUMB_STORE], "readwrite");
    const clips = tx.objectStore(STORE);
    const thumbs = tx.objectStore(THUMB_STORE);
    for (const clipId of clipIds) {
      const key = mediaKey(projectId, clipId);
      clips.delete(key);
      thumbs.delete(key);
    }
  } catch {
    /* Storage is optional. */
  } finally {
    db.close();
  }
}

/** Copies the stored media files and thumbnails of one project to another, for a duplicate. */
export async function copyClipMedia(fromProjectId: string, toProjectId: string, clipIds: readonly string[]): Promise<void> {
  if (clipIds.length === 0 || fromProjectId === toProjectId) return;
  const blobs = await loadClipMedia(fromProjectId);
  for (const clipId of clipIds) {
    const blob = blobs[clipId];
    if (blob) await saveClipMedia(toProjectId, clipId, blob);
  }
  const thumbs = await loadClipThumbs(fromProjectId);
  for (const clipId of clipIds) {
    const thumb = thumbs[clipId];
    if (thumb) await saveClipThumb(toProjectId, clipId, thumb);
  }
}

/** Saves a small preview image for a media item. */
export async function saveClipThumb(projectId: string, clipId: string, blob: Blob): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(THUMB_STORE, "readwrite");
      tx.objectStore(THUMB_STORE).put(blob, mediaKey(projectId, clipId));
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    } finally {
      db.close();
    }
  });
}

/** Loads the preview images of one project, keyed by media id. */
export async function loadClipThumbs(projectId: string): Promise<Record<string, Blob>> {
  const db = await openDb();
  if (!db) return {};
  return new Promise((resolve) => {
    const found: Record<string, Blob> = {};
    try {
      const prefix = `${projectId}:`;
      const tx = db.transaction(THUMB_STORE, "readonly");
      const range = IDBKeyRange.bound(prefix, `${prefix}\uffff`);
      const request = tx.objectStore(THUMB_STORE).openCursor(range);
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        const key = String(cursor.key);
        if (key.startsWith(prefix) && cursor.value instanceof Blob) {
          found[key.slice(prefix.length)] = cursor.value;
        }
        cursor.continue();
      };
      tx.oncomplete = () => resolve(found);
      tx.onerror = () => resolve(found);
      tx.onabort = () => resolve(found);
    } catch {
      resolve({});
    } finally {
      db.close();
    }
  });
}

export async function deleteClipThumb(projectId: string, clipId: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(THUMB_STORE, "readwrite");
    tx.objectStore(THUMB_STORE).delete(mediaKey(projectId, clipId));
  } catch {
    /* Storage is optional. */
  } finally {
    db.close();
  }
}

export type StorageInfo = { supported: boolean; usage: number; quota: number; percent: number };

/** Reads how much space this site may use in the browser, for the media library limit check. */
export async function getStorageInfo(): Promise<StorageInfo> {
  if (typeof navigator === "undefined" || !navigator.storage || typeof navigator.storage.estimate !== "function") {
    return { supported: false, usage: 0, quota: 0, percent: 0 };
  }
  try {
    const estimate = await navigator.storage.estimate();
    const usage = Number(estimate.usage) || 0;
    const quota = Number(estimate.quota) || 0;
    return { supported: true, usage, quota, percent: storagePercent(usage, quota) };
  } catch {
    return { supported: false, usage: 0, quota: 0, percent: 0 };
  }
}

export async function saveVoiceMedia(projectId: string, blob: Blob): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VOICE_STORE, "readwrite");
      tx.objectStore(VOICE_STORE).put(blob, projectId);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    } finally {
      db.close();
    }
  });
}

export async function loadVoiceMedia(projectId: string): Promise<Blob | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VOICE_STORE, "readonly");
      const request = tx.objectStore(VOICE_STORE).get(projectId);
      request.onsuccess = () => resolve(request.result instanceof Blob ? request.result : null);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    } finally {
      db.close();
    }
  });
}

export async function deleteVoiceMedia(projectId: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(VOICE_STORE, "readwrite");
    tx.objectStore(VOICE_STORE).delete(projectId);
  } catch {
    /* Storage is optional. */
  } finally {
    db.close();
  }
}

export async function copyVoiceMedia(fromProjectId: string, toProjectId: string): Promise<void> {
  if (fromProjectId === toProjectId) return;
  const blob = await loadVoiceMedia(fromProjectId);
  if (blob) await saveVoiceMedia(toProjectId, blob);
}

/* ------------------------------------------------------------------ */
/* Prompter recordings: one blob per recording id, kept per project.   */
/* ------------------------------------------------------------------ */

function openRecordingDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(RECORDING_DB_NAME, 1);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(RECORDING_STORE)) db.createObjectStore(RECORDING_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

export async function saveRecordingMedia(projectId: string, recordingId: string, blob: Blob): Promise<boolean> {
  const db = await openRecordingDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(RECORDING_STORE, "readwrite");
      tx.objectStore(RECORDING_STORE).put(blob, mediaKey(projectId, recordingId));
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    } finally {
      db.close();
    }
  });
}

/** Loads every saved recording blob of one project, keyed by recording id. */
export async function loadRecordingMedia(projectId: string): Promise<Record<string, Blob>> {
  const db = await openRecordingDb();
  if (!db) return {};
  return new Promise((resolve) => {
    const found: Record<string, Blob> = {};
    try {
      const prefix = `${projectId}:`;
      const tx = db.transaction(RECORDING_STORE, "readonly");
      const range = IDBKeyRange.bound(prefix, `${prefix}\uffff`);
      const request = tx.objectStore(RECORDING_STORE).openCursor(range);
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        const key = String(cursor.key);
        if (key.startsWith(prefix) && cursor.value instanceof Blob) found[key.slice(prefix.length)] = cursor.value;
        cursor.continue();
      };
      tx.oncomplete = () => resolve(found);
      tx.onerror = () => resolve(found);
      tx.onabort = () => resolve(found);
    } catch {
      resolve({});
    } finally {
      db.close();
    }
  });
}

export async function loadRecordingMediaById(projectId: string, recordingId: string): Promise<Blob | null> {
  const db = await openRecordingDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(RECORDING_STORE, "readonly");
      const request = tx.objectStore(RECORDING_STORE).get(mediaKey(projectId, recordingId));
      request.onsuccess = () => resolve(request.result instanceof Blob ? request.result : null);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    } finally {
      db.close();
    }
  });
}

export async function deleteRecordingMedia(projectId: string, recordingId: string): Promise<void> {
  const db = await openRecordingDb();
  if (!db) return;
  try {
    const tx = db.transaction(RECORDING_STORE, "readwrite");
    tx.objectStore(RECORDING_STORE).delete(mediaKey(projectId, recordingId));
  } catch {
    /* Storage is optional. */
  } finally {
    db.close();
  }
}

/** Removes every Prompter recording blob of one project, for project delete. */
export async function deleteProjectRecordings(projectId: string): Promise<void> {
  const db = await openRecordingDb();
  if (!db) return;
  try {
    const tx = db.transaction(RECORDING_STORE, "readwrite");
    const store = tx.objectStore(RECORDING_STORE);
    const prefix = `${projectId}:`;
    const range = IDBKeyRange.bound(prefix, `${prefix}\uffff`);
    const request = store.openCursor(range);
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      store.delete(cursor.key);
      cursor.continue();
    };
  } catch {
    /* Storage is optional. */
  } finally {
    db.close();
  }
}

/** Copies all Prompter recording blobs of one project to another, for a duplicate. */
export async function copyProjectRecordings(fromProjectId: string, toProjectId: string): Promise<void> {
  if (fromProjectId === toProjectId) return;
  const blobs = await loadRecordingMedia(fromProjectId);
  for (const [recordingId, blob] of Object.entries(blobs)) {
    await saveRecordingMedia(toProjectId, recordingId, blob);
  }
}
