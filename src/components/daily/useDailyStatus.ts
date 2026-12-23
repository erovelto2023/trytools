"use client";

import { useCallback, useEffect, useState } from "react";
import { DAILY_STATUS_EVENT, readDailyStore, type DailyStore } from "@/lib/daily-status";

/**
 * Reads the browser's daily status and keeps it fresh when a result is saved,
 * when the tab is focused again, or when another tab changes the store.
 */
export function useDailyStatus() {
  const [store, setStore] = useState<DailyStore | null>(null);
  const refresh = useCallback(() => setStore(readDailyStore()), []);

  useEffect(() => {
    refresh();
    const onChange = () => refresh();
    window.addEventListener("storage", onChange);
    window.addEventListener(DAILY_STATUS_EVENT, onChange);
    window.addEventListener("focus", onChange);
    document.addEventListener("visibilitychange", onChange);
    return () => {
      window.removeEventListener("storage", onChange);
      window.removeEventListener(DAILY_STATUS_EVENT, onChange);
      window.removeEventListener("focus", onChange);
      document.removeEventListener("visibilitychange", onChange);
    };
  }, [refresh]);

  return { store, refresh };
}
