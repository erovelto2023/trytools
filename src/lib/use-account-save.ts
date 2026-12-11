"use client";

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

export type AccountSaveStatus = "loading" | "guest" | "saving" | "saved" | "error";

async function putSave(slug: string, data: unknown): Promise<{ ok: boolean; updatedAt: string; error: string }> {
  try {
    const response = await fetch(`/api/tools/${slug}/data`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ data }),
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
 * short delay.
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
  status: AccountSaveStatus;
  error: string;
  updatedAt: string;
  saveNow: () => Promise<boolean>;
  clearRemote: () => Promise<void>;
  reload: () => void;
} {
  const [store, setStore] = useState<T>(empty);
  const [signedIn, setSignedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<AccountSaveStatus>("loading");
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const skipAutosave = useRef(true);

  useEffect(() => {
    let active = true;
    skipAutosave.current = true;
    setLoading(true);
    setStatus("loading");
    setError("");

    (async () => {
      try {
        const response = await fetch(`/api/tools/${slug}/data`, { cache: "no-store" });
        if (response.status === 401) {
          if (!active) return;
          setSignedIn(false);
          setStore(empty);
          setLoading(false);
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
        setStore(next);
        setSignedIn(true);
        setLoading(false);
        setUpdatedAt(typeof body.updatedAt === "string" ? body.updatedAt : "");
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
        setSignedIn(true);
        setLoading(false);
        setStatus("error");
        setError("Could not load your saved data. Check your connection, then reload.");
      }
    })();

    return () => {
      active = false;
    };
    // The tool's parse, empty and legacy helpers are stable for its lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, reloadKey]);

  useEffect(() => {
    if (loading || !signedIn) return;
    if (skipAutosave.current) {
      skipAutosave.current = false;
      return;
    }
    setStatus("saving");
    const timer = window.setTimeout(async () => {
      const result = await putSave(slug, store);
      if (result.ok) {
        setStatus("saved");
        setError("");
        setUpdatedAt(result.updatedAt);
      } else {
        setStatus("error");
        setError(result.error);
      }
    }, 900);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, loading, signedIn, slug]);

  const saveNow = useCallback(async (): Promise<boolean> => {
    if (!signedIn || loading) return false;
    setStatus("saving");
    const result = await putSave(slug, store);
    if (result.ok) {
      setStatus("saved");
      setError("");
      setUpdatedAt(result.updatedAt);
      return true;
    }
    setStatus("error");
    setError(result.error);
    return false;
  }, [signedIn, loading, slug, store]);

  const clearRemote = useCallback(async () => {
    if (!signedIn) return;
    /* The caller is about to set an empty store. Do not write it back. */
    skipAutosave.current = true;
    try {
      await fetch(`/api/tools/${slug}/data`, { method: "DELETE" });
    } catch {
      /* The local state is already cleared. */
    }
  }, [signedIn, slug]);

  const reload = useCallback(() => setReloadKey((value) => value + 1), []);

  return { store, setStore, signedIn, loading, status, error, updatedAt, saveNow, clearRemote, reload };
}
