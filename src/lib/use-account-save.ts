"use client";

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

export type AccountSaveStatus = "loading" | "guest" | "saving" | "saved" | "error";

const AUTOSAVE_DELAY_MS = 900;
/* Browsers keep a keepalive request alive during page unload only up to about 64 KB. */
const KEEPALIVE_LIMIT_BYTES = 60_000;

async function putSave(
  slug: string,
  data: unknown,
  keepalive = false
): Promise<{ ok: boolean; updatedAt: string; error: string }> {
  try {
    const response = await fetch(`/api/tools/${slug}/data`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ data }),
      ...(keepalive ? { keepalive: true } : {}),
    });
    if (response.status === 401) {
      return { ok: false, updatedAt: "", error: "Your session ended. Sign in again to keep saving." };
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      return { ok: false, updatedAt: "", error: body?.error ?? "Could not save to your account." };
    }
    const body = (await response.json()) as { updatedAt?: string };
    return { ok: true, updatedAt: body.updatedAt ?? new Date().toISOString(), error: "" };
  } catch {
    return { ok: false, updatedAt: "", error: "Could not reach the server. Check your connection." };
  }
}

/**
 * Keeps one tool's data in the signed-in user's account.
 *
 * A guest gets an empty tool and no writes at all: nothing is stored until
 * the user signs in. A signed-in user's data loads from the account, a local
 * draft from before this change is copied once, and later edits save after a
 * short delay. Unsaved edits are sent when the tool closes or the page hides.
 * If the saved copy cannot be loaded, writes stay off so an empty page can
 * never replace the data in the account.
 */
export function useAccountSave<T>({
  slug,
  empty,
  parse,
  hasData,
  legacyLoad,
  clearLegacy,
}: {
  slug: string;
  empty: T;
  parse: (value: unknown) => T;
  hasData: (value: T) => boolean;
  legacyLoad: () => T;
  clearLegacy: () => void;
}): {
  store: T;
  setStore: Dispatch<SetStateAction<T>>;
  signedIn: boolean;
  loading: boolean;
  /** True when the saved copy could not be loaded. Saves stay off until a reload succeeds. */
  loadFailed: boolean;
  status: AccountSaveStatus;
  error: string;
  updatedAt: string;
  saveNow: () => Promise<boolean>;
  clearRemote: () => Promise<void>;
  reload: () => void;
} {
  const [store, setStoreState] = useState<T>(empty);
  const [signedIn, setSignedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [status, setStatus] = useState<AccountSaveStatus>("loading");
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const storeRef = useRef<T>(empty);
  const dirtyRef = useRef(false);
  const versionRef = useRef(0);
  /* Writes are allowed only after a load has read the account copy. */
  const canSaveRef = useRef(false);
  const skipAutosave = useRef(true);
  const mountedRef = useRef(true);
  /* One write at a time, so an older save never lands after a newer one. */
  const chainRef = useRef<Promise<unknown>>(Promise.resolve());

  const setStore: Dispatch<SetStateAction<T>> = useCallback((action) => {
    setStoreState((previous) => {
      const next = typeof action === "function" ? (action as (value: T) => T)(previous) : action;
      storeRef.current = next;
      return next;
    });
  }, []);

  const replaceStore = useCallback((next: T) => {
    storeRef.current = next;
    setStoreState(next);
  }, []);

  /** Sends the latest store. The edit counts as sent now; a newer edit marks it dirty again. */
  const putLatest = useCallback(
    (keepalive = false): Promise<boolean> => {
      const data = storeRef.current;
      const version = versionRef.current;
      dirtyRef.current = false;
      const job = chainRef.current.then(async () => {
        const result = await putSave(slug, data, keepalive);
        if (result.ok) {
          if (versionRef.current === version) dirtyRef.current = false;
          if (mountedRef.current) {
            setStatus("saved");
            setError("");
            setUpdatedAt(result.updatedAt);
          }
        } else {
          if (versionRef.current === version) dirtyRef.current = true;
          if (mountedRef.current) {
            setStatus("error");
            setError(result.error);
          }
        }
        return result.ok;
      });
      chainRef.current = job.catch(() => undefined);
      return job;
    },
    [slug]
  );

  useEffect(() => {
    let active = true;
    skipAutosave.current = true;
    dirtyRef.current = false;
    canSaveRef.current = false;
    setLoading(true);
    setLoadFailed(false);
    setStatus("loading");
    setError("");

    (async () => {
      try {
        const response = await fetch(`/api/tools/${slug}/data`, { cache: "no-store" });
        if (response.status === 401) {
          if (!active) return;
          replaceStore(empty);
          setSignedIn(false);
          setLoading(false);
          setLoadFailed(false);
          setStatus("guest");
          return;
        }
        if (!response.ok) throw new Error("load failed");

        const body = (await response.json()) as { data?: unknown; updatedAt?: string | null };
        let next = empty;
        let copyError = "";

        if (body.data !== null && body.data !== undefined) {
          next = parse(body.data);
        } else {
          /* One-time move of a draft saved in this browser before accounts. */
          const local = legacyLoad();
          if (hasData(local)) {
            next = local;
            const copied = await putSave(slug, local);
            if (copied.ok) {
              clearLegacy();
            } else {
              copyError = copied.error;
            }
          }
        }

        if (!active) return;
        replaceStore(next);
        setSignedIn(true);
        setLoading(false);
        setLoadFailed(false);
        setUpdatedAt(typeof body.updatedAt === "string" ? body.updatedAt : "");
        canSaveRef.current = true;
        if (copyError) {
          setStatus("error");
          setError(
            `${copyError} Your earlier browser draft is still on this device. Reload to try the copy again.`
          );
        } else {
          setStatus("saved");
        }
      } catch {
        if (!active) return;
        /* The account copy is unknown. Keep the page empty and refuse every write. */
        replaceStore(empty);
        setSignedIn(false);
        setLoading(false);
        setLoadFailed(true);
        setStatus("error");
        setError("Check your connection, then try again.");
      }
    })();

    return () => {
      active = false;
    };
    // The tool's parse, empty and legacy helpers are stable for its lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, reloadKey]);

  useEffect(() => {
    if (loading || loadFailed || !signedIn) return;
    if (skipAutosave.current) {
      skipAutosave.current = false;
      return;
    }
    storeRef.current = store;
    dirtyRef.current = true;
    versionRef.current += 1;
    setStatus("saving");
    const timer = window.setTimeout(() => {
      if (dirtyRef.current) void putLatest();
    }, AUTOSAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, loading, signedIn, loadFailed, putLatest]);

  /* Send unsaved edits when the page hides or the tool closes. */
  useEffect(() => {
    mountedRef.current = true;
    const flush = (keepalive = false) => {
      if (!canSaveRef.current || !dirtyRef.current) return;
      if (keepalive) {
        let bytes = 0;
        try {
          bytes = JSON.stringify({ data: storeRef.current }).length * 2;
        } catch {
          return;
        }
        if (bytes > KEEPALIVE_LIMIT_BYTES) return;
      }
      void putLatest(keepalive);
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
      mountedRef.current = false;
      flush();
    };
  }, [putLatest]);

  const saveNow = useCallback(async (): Promise<boolean> => {
    if (!canSaveRef.current) return false;
    setStatus("saving");
    return putLatest();
  }, [putLatest]);

  const clearRemote = useCallback(async () => {
    if (!canSaveRef.current) return;
    /* Drop unsaved edits and delete after any write already in flight. */
    dirtyRef.current = false;
    versionRef.current += 1;
    const job = chainRef.current.then(async () => {
      try {
        await fetch(`/api/tools/${slug}/data`, { method: "DELETE" });
      } catch {
        /* The local state is already cleared. */
      }
    });
    chainRef.current = job.catch(() => undefined);
    await job;
  }, [slug]);

  const reload = useCallback(() => setReloadKey((value) => value + 1), []);

  return {
    store,
    setStore,
    signedIn,
    loading,
    loadFailed,
    status,
    error,
    updatedAt,
    saveNow,
    clearRemote,
    reload,
  };
}
