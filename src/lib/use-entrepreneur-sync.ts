"use client";

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import {
  WORKSPACE_KEY,
  emptyCollection,
  parseWorkspaceCollection,
  type WorkspaceCollection,
} from "./entrepreneur-os";

const SLUG = "entrepreneur-os";
const SYNC_DELAY_MS = 900;
/* Browsers keep a keepalive request alive during page unload only up to about 64 KB. */
const KEEPALIVE_LIMIT_BYTES = 60_000;
/* Set when this browser has edits that did not reach the account yet. */
const PENDING_KEY = `${WORKSPACE_KEY}:pending`;

type AccountState = "checking" | "guest" | "signed-in" | "error";
type SyncState = "idle" | "saving" | "saved" | "error";

function readLocal(): WorkspaceCollection {
  try {
    const raw = localStorage.getItem(WORKSPACE_KEY);
    return raw ? parseWorkspaceCollection(raw) : emptyCollection();
  } catch {
    return emptyCollection();
  }
}

/** The account id that owns the pending edits, or "" when it was not known. */
function readPendingUid(): string | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (raw === null) return null;
    const parsed = JSON.parse(raw) as { uid?: unknown };
    return typeof parsed.uid === "string" ? parsed.uid : "";
  } catch {
    return "";
  }
}

function markPending(uid: string): void {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify({ uid }));
  } catch {
    // Browser storage can be blocked. The account copy still saves while signed in.
  }
}

function clearPending(): void {
  try {
    localStorage.removeItem(PENDING_KEY);
  } catch {
    // Nothing to clear when browser storage is blocked.
  }
}

function collectionHasData(collection: WorkspaceCollection): boolean {
  return JSON.stringify(collection) !== JSON.stringify(emptyCollection());
}

async function putRemote(
  collection: WorkspaceCollection,
  keepalive = false
): Promise<{ ok: boolean; unauthorized: boolean; error: string }> {
  try {
    const response = await fetch(`/api/tools/${SLUG}/data`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ data: collection }),
      ...(keepalive ? { keepalive: true } : {}),
    });
    if (response.status === 401) {
      return { ok: false, unauthorized: true, error: "Your session ended. Sign in again to sync." };
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      return { ok: false, unauthorized: false, error: body?.error ?? "Could not save to your account." };
    }
    return { ok: true, unauthorized: false, error: "" };
  } catch {
    return { ok: false, unauthorized: false, error: "Could not reach your account. Check your connection." };
  }
}

/**
 * Local-first storage for The Entrepreneur OS.
 * The browser copy always saves. When a user is signed in, the same data also
 * saves to the account through the shared tool-data API and loads on new devices.
 * An edit that fails to reach the account stays marked in the browser, so the
 * next load keeps it and sends it again instead of replacing it with older data.
 */
export function useEntrepreneurSync() {
  const [collection, setCollectionState] = useState<WorkspaceCollection>(() => emptyCollection());
  const [loaded, setLoaded] = useState(false);
  const [savedTime, setSavedTime] = useState("");
  const [localError, setLocalError] = useState(false);
  const [accountState, setAccountState] = useState<AccountState>("checking");
  const [syncState, setSyncState] = useState<SyncState>("idle");
  const [syncError, setSyncError] = useState("");

  const collectionRef = useRef<WorkspaceCollection>(collection);
  const accountRef = useRef<AccountState>("checking");
  const userIdRef = useRef("");
  const mountedRef = useRef(true);
  const dirtyRef = useRef(false);
  const versionRef = useRef(0);
  const skipRemoteRef = useRef(false);
  const hadLocalRef = useRef(false);
  const lastSeenRef = useRef<WorkspaceCollection | null>(null);
  const timerRef = useRef<number | null>(null);
  const chainRef = useRef<Promise<unknown>>(Promise.resolve());

  const setCollection: Dispatch<SetStateAction<WorkspaceCollection>> = useCallback((action) => {
    setCollectionState((current) => {
      const next =
        typeof action === "function"
          ? (action as (value: WorkspaceCollection) => WorkspaceCollection)(current)
          : action;
      collectionRef.current = next;
      return next;
    });
  }, []);

  const syncLatest = useCallback(async (keepalive = false): Promise<boolean> => {
    if (accountRef.current !== "signed-in") return false;
    const data = collectionRef.current;
    const version = versionRef.current;
    dirtyRef.current = false;
    const job = chainRef.current.then(async () => {
      const result = await putRemote(data, keepalive);
      const isLatest = versionRef.current === version;
      if (result.ok) {
        if (isLatest) {
          dirtyRef.current = false;
          clearPending();
        }
      } else if (isLatest) {
        dirtyRef.current = true;
        markPending(userIdRef.current);
      }
      if (!mountedRef.current) return result.ok;
      if (result.ok) {
        if (isLatest) {
          setSyncState("saved");
          setSyncError("");
        }
      } else {
        if (result.unauthorized) {
          accountRef.current = "guest";
          setAccountState("guest");
        }
        setSyncState("error");
        setSyncError(result.error);
      }
      return result.ok;
    });
    chainRef.current = job.catch(() => undefined);
    return job;
  }, []);

  const loadAccount = useCallback(async () => {
    accountRef.current = "checking";
    setAccountState("checking");
    setSyncError("");
    try {
      const response = await fetch(`/api/tools/${SLUG}/data`, { cache: "no-store" });
      if (!mountedRef.current) return;
      if (response.status === 401) {
        accountRef.current = "guest";
        setAccountState("guest");
        setSyncState("idle");
        return;
      }
      if (!response.ok) throw new Error("load failed");
      const body = (await response.json()) as { data?: unknown; userId?: string };
      if (!mountedRef.current) return;
      const remoteUserId = typeof body.userId === "string" ? body.userId : "";
      if (remoteUserId) userIdRef.current = remoteUserId;
      const pendingUid = readPendingUid();
      const remoteExists = body.data !== null && body.data !== undefined;
      /* A pending copy from another account must never overwrite this account. */
      const foreignPending =
        pendingUid !== null && Boolean(pendingUid) && Boolean(remoteUserId) && pendingUid !== remoteUserId;
      const keepLocal = pendingUid !== null && !foreignPending;

      accountRef.current = "signed-in";
      setAccountState("signed-in");

      if (remoteExists && !keepLocal) {
        const remote = parseWorkspaceCollection(JSON.stringify(body.data));
        skipRemoteRef.current = true;
        clearPending();
        collectionRef.current = remote;
        setCollectionState(remote);
        setSyncState("saved");
        setSyncError("");
        return;
      }

      if (keepLocal || (!remoteExists && !foreignPending && collectionHasData(collectionRef.current))) {
        /* This browser has edits the account does not have yet. Keep them and send them. */
        dirtyRef.current = true;
        setSyncState("saving");
        await syncLatest();
        return;
      }

      if (foreignPending) clearPending();
      setSyncState("saved");
      setSyncError("");
    } catch {
      if (!mountedRef.current) return;
      accountRef.current = "error";
      setAccountState("error");
      setSyncError("Your account could not be reached. Your work is saved in this browser.");
    }
  }, [syncLatest]);

  useEffect(() => {
    mountedRef.current = true;
    const local = readLocal();
    hadLocalRef.current = collectionHasData(local);
    collectionRef.current = local;
    setCollectionState(local);
    setLoaded(true);
    try {
      if (localStorage.getItem(WORKSPACE_KEY)) {
        setSavedTime(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      }
    } catch {
      // Browser storage can be blocked. The hook falls back to account sync when signed in.
    }
    void loadAccount();
    return () => {
      mountedRef.current = false;
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [loadAccount]);

  useEffect(() => {
    if (!loaded) return;
    const previous = lastSeenRef.current;
    lastSeenRef.current = collection;
    /* The first run restores the browser copy. A later change is an edit by the user. */
    const edited = previous !== null && previous !== collection;
    try {
      localStorage.setItem(WORKSPACE_KEY, JSON.stringify(collection));
      setLocalError(false);
      setSavedTime(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    } catch {
      setLocalError(true);
    }
    if (accountRef.current !== "signed-in") {
      /* Keep an edit made before the account copy loaded or while it was unreachable,
       * but only when this browser already held a full copy. New local notes wait for
       * the account copy and never replace it. */
      if (
        edited &&
        hadLocalRef.current &&
        (accountRef.current === "checking" || accountRef.current === "error")
      ) {
        markPending(userIdRef.current);
      }
      return;
    }
    if (skipRemoteRef.current) {
      skipRemoteRef.current = false;
      clearPending();
      return;
    }
    markPending(userIdRef.current);
    dirtyRef.current = true;
    versionRef.current += 1;
    setSyncState("saving");
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      if (dirtyRef.current) void syncLatest();
    }, SYNC_DELAY_MS);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [collection, loaded, syncLatest]);

  useEffect(() => {
    const flush = (keepalive = false) => {
      if (accountRef.current !== "signed-in" || !dirtyRef.current) return;
      if (keepalive) {
        let bytes = 0;
        try {
          bytes = JSON.stringify({ data: collectionRef.current }).length * 2;
        } catch {
          return;
        }
        if (bytes > KEEPALIVE_LIMIT_BYTES) return;
      }
      void syncLatest(keepalive);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    const onPageHide = () => flush(true);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      flush();
    };
  }, [syncLatest]);

  const retrySync = useCallback(async () => {
    if (accountRef.current === "signed-in") {
      versionRef.current += 1;
      dirtyRef.current = true;
      setSyncState("saving");
      await syncLatest();
    } else {
      await loadAccount();
    }
  }, [loadAccount, syncLatest]);

  return {
    collection,
    setCollection,
    loaded,
    savedTime,
    localError,
    accountState,
    syncState,
    syncError,
    retrySync,
  };
}
