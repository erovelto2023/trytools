"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

/** Today's date in local time as YYYY-MM-DD. */
export function todayKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** A new unique id for one saved row or entry. */
export function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** A short English date label, such as "Mon, 4 May". Add the year when asked. */
export function dateLabel(value: string, withYear = false): string {
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return value;
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  });
}

/** Moves a date by a number of days without changing the first date. */
export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

/**
 * Loads one saved value from this browser and saves every change back.
 * `parse` returns null when there is nothing usable saved, so the first
 * value stays in place.
 */
export function useLocalValue<T>(
  key: string,
  initial: T | (() => T),
  parse: (raw: string | null) => T | null
): readonly [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = parse(localStorage.getItem(key));
      if (saved !== null) setValue(saved);
    } catch {
      // Storage can be off in private windows. The tool still works for this visit.
    }
    setLoaded(true);
  }, [key, parse]);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage errors.
    }
  }, [key, value, loaded]);

  return [value, setValue] as const;
}
