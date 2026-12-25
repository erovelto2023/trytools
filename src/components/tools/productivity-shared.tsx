"use client";

import { useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { X } from "lucide-react";
import { localDateIso } from "@/lib/productivity-suite";

/** Today's date as YYYY-MM-DD, filled in after mount so server and browser render the same text. */
export function useSuiteToday(): string {
  const [today, setToday] = useState("");
  useEffect(() => {
    setToday(localDateIso(new Date()));
  }, []);
  return today;
}

function writeStored(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Saving is a convenience only; the tool still works without it.
  }
}

/**
 * Loads one saved list from this browser and saves every change back.
 * When the key is missing on a first visit, the sample data for today is used.
 * An empty saved list stays empty, so clearing your data is kept.
 */
export function useSuiteList<T>(
  key: string,
  parse: (raw: string | null) => T[],
  sample: (today: string) => T[]
): readonly [T[], Dispatch<SetStateAction<T[]>>] {
  const today = useSuiteToday();
  const [items, setItems] = useState<T[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!today) return;
    let next: T[];
    try {
      const raw = localStorage.getItem(key);
      next = raw === null ? sample(today) : parse(raw);
    } catch {
      next = sample(today);
    }
    setItems(next);
    setLoaded(true);
  }, [today, key, parse, sample]);

  useEffect(() => {
    if (loaded) writeStored(key, items);
  }, [items, loaded, key]);

  return [items, setItems] as const;
}

export function RemoveIconButton({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-rose-200 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
    >
      <X className="h-4 w-4" />
    </button>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-[13px] text-slate-500">
      {children}
    </p>
  );
}
