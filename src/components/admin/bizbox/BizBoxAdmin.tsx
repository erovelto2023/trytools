"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Clock, FileText, Loader2, Lock, Pencil, Search, Settings2, Unlock } from "lucide-react";

export type AdminDayRow = {
  day: number;
  date: string;
  unlockDate: string;
  title: string;
  theme: string;
  category?: string;
  open: boolean;
  edited: boolean;
  files: number;
};

const CALENDAR_OPTIONS = [
  { id: "plr", label: "PLR calendar — 365 from your 1,000 niches" },
  { id: "niche", label: "Niche Business of the Day — original 2027 calendar" },
];

const PLAN_OPTIONS = [
  { id: "free", label: "Any registered member (signed in, free plan included)" },
  { id: "pro", label: "Pro and Premium members only" },
  { id: "premium", label: "Premium members only" },
];

type Props = {
  days: AdminDayRow[];
  settings: { startDate: string; minPlan: string; calendar: string };
  openCount: number;
};

/** Searchable list of all 365 boxes plus the release settings. */
export default function BizBoxAdmin({ days, settings, openCount }: Props) {
  const router = useRouter();
  const [startDate, setStartDate] = useState(settings.startDate);
  const [minPlan, setMinPlan] = useState(settings.minPlan);
  const [calendar, setCalendar] = useState(settings.calendar);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState("");
  const [settingsError, setSettingsError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "open" | "sealed" | "edited">("all");

  const settingsDirty =
    startDate !== settings.startDate || minPlan !== settings.minPlan || calendar !== settings.calendar;

  async function saveSettings() {
    if (savingSettings) return;
    setSavingSettings(true);
    setSettingsMessage("");
    setSettingsError("");
    try {
      const response = await fetch("/api/admin/bizbox/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startDate, minPlan, calendar }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setSettingsError(data.error ?? "Could not save the settings.");
        return;
      }
      setSettingsMessage("Settings saved.");
      router.refresh();
    } catch {
      setSettingsError("Network error. Please try again.");
    } finally {
      setSavingSettings(false);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return days.filter((item) => {
      if (filter === "open" && !item.open) return false;
      if (filter === "sealed" && item.open) return false;
      if (filter === "edited" && !item.edited) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.theme.toLowerCase().includes(q) ||
        (item.category ?? "").toLowerCase().includes(q) ||
        item.date.includes(q) ||
        String(item.day) === q
      );
    });
  }, [days, query, filter]);

  const groups = useMemo(() => {
    const list: { theme: string; items: AdminDayRow[] }[] = [];
    for (const item of filtered) {
      const last = list[list.length - 1];
      if (!last || last.theme !== item.theme) list.push({ theme: item.theme, items: [item] });
      else last.items.push(item);
    }
    return list;
  }, [filtered]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Business in a Box</h1>
          <p className="mt-1 text-sm text-slate-500">
            365 daily offers · {openCount} open · {days.filter((item) => item.edited).length} edited by an admin.
          </p>
        </div>
        <Link href="/business-in-a-box" target="_blank" className="btn-secondary">
          View public page
        </Link>
      </div>

      <section className="card mt-5 p-5">
        <div className="flex items-center gap-2">
          <Settings2 className="h-4 w-4 text-brand-500" aria-hidden="true" />
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Release settings</h2>
        </div>
        <p className="mt-1 text-[12px] leading-5 text-slate-500">
          Day 1 opens on the start date at midnight Eastern time. Each next day opens at midnight Eastern time. The plan
          sets who can open a released box. Visitors who are not allowed see only the basic info.
        </p>
        <label className="mt-4 block max-w-xl">
          <span className="label">Daily calendar</span>
          <select
            value={calendar}
            onChange={(event) => setCalendar(event.target.value)}
            className="field appearance-none pr-8"
          >
            {CALENDAR_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <p className="mt-1 text-[11.5px] leading-5 text-slate-400">
          The calendar fills all 365 days. Switching changes the default text for each day. Admin
          edits and uploaded files stay with their calendar, so nothing mixes when you switch.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-[180px_1fr_auto] sm:items-end">
          <label className="block">
            <span className="label">Day 1 start date</span>
            <input
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              className="field"
            />
          </label>
          <label className="block">
            <span className="label">Full boxes are for</span>
            <select
              value={minPlan}
              onChange={(event) => setMinPlan(event.target.value)}
              className="field appearance-none pr-8"
            >
              {PLAN_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => void saveSettings()}
            disabled={!settingsDirty || savingSettings}
            className="btn-primary"
          >
            {savingSettings ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="h-4 w-4" aria-hidden="true" />
            )}
            Save settings
          </button>
        </div>
        {settingsMessage && (
          <p role="status" className="mt-2 text-[12px] text-emerald-700">
            {settingsMessage}
          </p>
        )}
        {settingsError && (
          <p role="alert" className="mt-2 text-[12px] text-rose-700">
            {settingsError}
          </p>
        )}
      </section>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">Search boxes</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by title, theme, date or day…"
            className="field pl-9"
          />
        </label>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "All"],
              ["open", "Open"],
              ["sealed", "Sealed"],
              ["edited", "Edited"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium transition ${
                filter === id
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-2 text-[11.5px] text-slate-400">
        Showing {filtered.length} of {days.length} boxes. Click a box to edit its text, video link and files.
      </p>

      {groups.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-12 text-center text-[13px] text-slate-500">
          No boxes match this search.
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {groups.map((group) => (
            <section key={group.theme} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <h2 className="border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                {group.theme} · {group.items.length}
              </h2>
              <ul className="divide-y divide-slate-100">
                {group.items.map((item) => (
                  <li key={item.day}>
                    <Link
                      href={`/admin/bizbox/${item.day}`}
                      className="flex flex-wrap items-center gap-3 px-4 py-3 transition hover:bg-slate-50/70"
                    >
                      <span
                        className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[11px] font-semibold ${
                          item.open ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {item.day}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium text-slate-900">{item.title}</span>
                        <span className="block text-[11px] text-slate-400">
                          {item.date}
                          {item.category ? ` · ${item.category}` : ""} · {item.open ? "Open" : `Opens ${item.unlockDate}`}
                        </span>
                      </span>
                      <span className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-semibold">
                        {item.open ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700">
                            <Unlock className="h-2.5 w-2.5" aria-hidden="true" /> Open
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-slate-500">
                            <Lock className="h-2.5 w-2.5" aria-hidden="true" /> Sealed
                          </span>
                        )}
                        {item.edited && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-amber-700">
                            <Clock className="h-2.5 w-2.5" aria-hidden="true" /> Edited
                          </span>
                        )}
                        {item.files > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-brand-700">
                            <FileText className="h-2.5 w-2.5" aria-hidden="true" /> {item.files}
                          </span>
                        )}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-600">
                        <Pencil className="h-3 w-3" aria-hidden="true" /> Edit
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
