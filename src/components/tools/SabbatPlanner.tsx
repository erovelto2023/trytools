"use client";

import { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  Copy,
  Download,
  FolderOpen,
  Info,
  Printer,
  Save,
  Trash2,
} from "lucide-react";
import {
  BASIS_LABEL,
  HEMISPHERE_LABEL,
  MONTHS,
  SEASONAL_BASIS_LABEL,
  blankObservance,
  calendarToCsv,
  calendarToIcs,
  calendarToText,
  observanceDate,
  presetObservances,
  sortedByDate,
  type DateBasis,
  type Hemisphere,
  type Observance,
  type SeasonDates,
  type SeasonalBasis,
  type WheelCalendar,
} from "@/lib/wheel/calendar";
import { downloadCalendarPdf } from "@/lib/wheel/pdf";
import {
  clearCalendars,
  downloadText,
  duplicateCalendar,
  loadCalendars,
  readCalendars,
} from "@/lib/wheel/storage";
import { useAccountSave } from "@/lib/use-account-save";
import { ObservanceCard } from "./wheel/ObservanceCard";
import { YearField } from "./wheel/YearField";
import { AccountLoadError, AccountSaveBar } from "./AccountSaveBar";

type View = "setup" | "calendar" | "saved";

const SUGGESTED = presetObservances();

/** Adds or replaces one calendar, newest first. */
function mergeCalendar(list: WheelCalendar[], next: WheelCalendar): WheelCalendar[] {
  const stamped = { ...next, updatedAt: new Date().toISOString() };
  return [stamped, ...list.filter((item) => item.id !== next.id)].slice(0, 30);
}

function sameCalendar(a: WheelCalendar, b: WheelCalendar): boolean {
  return (
    a.name === b.name &&
    a.year === b.year &&
    a.hemisphere === b.hemisphere &&
    a.seasonalBasis === b.seasonalBasis &&
    a.region === b.region &&
    JSON.stringify(a.observances) === JSON.stringify(b.observances)
  );
}

export default function SabbatPlanner() {
  const {
    store: saved,
    setStore: setSaved,
    signedIn,
    loading,
    loadFailed,
    reload,
    status,
    error,
    clearRemote,
  } = useAccountSave<WheelCalendar[]>({
    slug: "sabbat-planner",
    empty: [],
    parse: readCalendars,
    hasData: (value) => value.length > 0,
    legacyLoad: loadCalendars,
    clearLegacy: clearCalendars,
  });
  const [view, setView] = useState<View>("setup");
  const [calendar, setCalendar] = useState<WheelCalendar | null>(null);
  const openedInitial = useRef(false);
  const [seasons, setSeasons] = useState<SeasonDates | null>(null);
  const [seasonError, setSeasonError] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const [starter, setStarter] = useState<"preset" | "blank">("preset");
  const [draftName, setDraftName] = useState("My Wheel of the Year");
  const [draftYear, setDraftYear] = useState(new Date().getFullYear());
  const [draftHemisphere, setDraftHemisphere] = useState<Hemisphere>("north");
  const [draftSeasonal, setDraftSeasonal] = useState<SeasonalBasis>("astronomical");
  const [draftRegion, setDraftRegion] = useState("");

  const year = calendar?.year;

  useEffect(() => {
    if (loading || openedInitial.current) return;
    openedInitial.current = true;
    /* Return to the calendar the user edited most recently. */
    if (saved.length > 0) {
      setCalendar(saved[0]);
      setView("calendar");
    }
  }, [loading, saved]);

  useEffect(() => {
    if (!year) return;
    let active = true;
    setSeasons(null);
    setSeasonError(false);
    fetch(`/api/wheel/seasons?year=${year}`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("no data"))))
      .then((data: { events?: SeasonDates }) => {
        if (!active) return;
        if (data.events) setSeasons(data.events);
        else setSeasonError(true);
      })
      .catch(() => {
        if (active) setSeasonError(true);
      });
    return () => {
      active = false;
    };
  }, [year]);

  useEffect(() => {
    if (!calendar) return;
    setSaved((previous) => {
      const existing = previous.find((item) => item.id === calendar.id);
      if (existing && sameCalendar(existing, calendar)) return previous;
      return mergeCalendar(previous, calendar);
    });
  }, [calendar, setSaved]);

  function create() {
    const next: WheelCalendar = {
      id: crypto.randomUUID(),
      name: draftName.trim() || "My Wheel of the Year",
      year: draftYear,
      hemisphere: draftHemisphere,
      seasonalBasis: draftSeasonal,
      region: draftRegion.trim(),
      observances: starter === "preset" ? presetObservances() : [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setCalendar(next);
    setView("calendar");
    setOpenId(null);
    setNotice("");
  }

  function patch(patchValue: Partial<WheelCalendar>) {
    setCalendar((previous) => (previous ? { ...previous, ...patchValue } : previous));
  }

  function patchObservance(id: string, patchValue: Partial<Observance>) {
    setCalendar((previous) =>
      previous
        ? {
            ...previous,
            observances: previous.observances.map((obs) => (obs.id === id ? { ...obs, ...patchValue } : obs)),
          }
        : previous
    );
  }

  function move(index: number, direction: -1 | 1) {
    setCalendar((previous) => {
      if (!previous) return previous;
      const target = index + direction;
      if (target < 0 || target >= previous.observances.length) return previous;
      const observances = [...previous.observances];
      [observances[index], observances[target]] = [observances[target], observances[index]];
      return { ...previous, observances };
    });
  }

  function remove(id: string) {
    const target = calendar?.observances.find((obs) => obs.id === id);
    if (!target) return;
    if (!window.confirm(`Remove “${target.name}” and its tasks from this calendar?`)) return;
    setCalendar((previous) =>
      previous ? { ...previous, observances: previous.observances.filter((obs) => obs.id !== id) } : previous
    );
    setOpenId((current) => (current === id ? null : current));
  }

  function addObs(obs: Observance) {
    setCalendar((previous) =>
      previous ? { ...previous, observances: [...previous.observances, { ...obs, id: crypto.randomUUID() }] } : previous
    );
  }

  function sortByDate() {
    if (!calendar) return;
    const ordered = sortedByDate(calendar, seasons).map((entry) => entry.obs);
    patch({ observances: ordered });
  }

  function openSaved(target: WheelCalendar) {
    setCalendar(target);
    setView("calendar");
    setOpenId(null);
    setNotice("");
  }

  function deleteSaved(target: WheelCalendar) {
    if (!signedIn) {
      setNotice("Sign in to save. Nothing has been saved yet.");
      return;
    }
    if (!window.confirm(`Delete “${target.name}”? This cannot be undone.`)) return;
    setSaved((previous) => previous.filter((item) => item.id !== target.id));
    if (calendar?.id === target.id) {
      setCalendar(null);
      setView("setup");
    }
  }

  function clearAll() {
    if (!signedIn) {
      setNotice("Sign in to save. Nothing has been saved yet.");
      return;
    }
    if (!window.confirm("Delete every saved calendar, task and note in your account? This cannot be undone."))
      return;
    setSaved([]);
    void clearRemote();
    setCalendar(null);
    setView("setup");
    setNotice("All saved calendar data is deleted.");
  }

  function duplicateSaved(target: WheelCalendar) {
    if (!signedIn) {
      setNotice("Sign in to save. Nothing has been saved yet.");
      return;
    }
    setSaved((previous) => mergeCalendar(previous, duplicateCalendar(target)));
  }

  function exportIcs(target: WheelCalendar) {
    downloadText(
      `${target.name.replace(/[^\w -]+/g, "").trim() || "sabbat-calendar"}.ics`,
      calendarToIcs(target, seasons),
      "text/calendar;charset=utf-8"
    );
  }

  const missing = calendar
    ? SUGGESTED.filter((suggestion) => !calendar.observances.some((obs) => obs.name === suggestion.name))
    : [];

  if (loading) {
    return (
      <div>
        <div className="print:hidden">
          <AccountSaveBar slug="sabbat-planner" toolName="Sabbat Planner" status={status} error={error} />
        </div>
        <div className="card p-8 text-center">
          <p className="text-sm text-slate-500">Loading your saved data…</p>
        </div>
      </div>
    );
  }

  if (loadFailed) {
    return <AccountLoadError toolName="Sabbat Planner" error={error} onRetry={reload} />;
  }

  return (
    <div>
      <div className="print:hidden">
        <AccountSaveBar slug="sabbat-planner" toolName="Sabbat Planner" status={status} error={error} />
      </div>
      <header className="card p-5 sm:p-7 print:hidden">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" /> Planner · account calendar
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              Build a Wheel of the Year that fits your practice.
            </h1>
            <p className="mt-2 text-[13.5px] leading-6 text-slate-600">
              Choose the observances you keep, set dates for your region or tradition, and plan
              preparation tasks on your terms.
            </p>
            <p className="mt-2 text-[12px] leading-5 text-slate-500">
              Dates, names and traditions vary. Presets are editable starting points, not rules. Your
              calendar and notes save to your account after you sign in. Nothing is stored before that.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setView("saved")}
            className="btn-secondary h-9 px-3 text-xs"
          >
            <FolderOpen className="h-3.5 w-3.5" /> Saved calendars
            {saved.length > 0 && (
              <span className="ml-1 rounded-full bg-brand-50 px-1.5 text-[10px] font-semibold text-brand-700">
                {saved.length}
              </span>
            )}
          </button>
        </div>
      </header>

      <div className="mt-5">
        {view === "setup" && (
          <section className="card p-5 sm:p-7 print:hidden">
            <h2 className="text-base font-semibold text-slate-900">Start your calendar</h2>
            <p className="mt-1 text-[12.5px] leading-6 text-slate-500">
              You can change every name, date and setting later. A free account is needed to save. No
              location access is needed.
            </p>

            <fieldset className="mt-5">
              <legend className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Starting point
              </legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {(
                  [
                    ["preset", "Common eight-observance Wheel", "Samhain, Yule, Imbolc, Ostara, Beltane, Litha, Lughnasadh and Mabon. Editable."],
                    ["blank", "Blank calendar", "Add only the observances you keep."],
                  ] as const
                ).map(([value, title, detail]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setStarter(value)}
                    aria-pressed={starter === value}
                    className={`rounded-xl border p-4 text-left transition ${
                      starter === value
                        ? "border-brand-300 bg-brand-50/60 ring-1 ring-brand-200"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <span className="block text-[13px] font-semibold text-slate-900">{title}</span>
                    <span className="mt-1 block text-[11.5px] leading-5 text-slate-500">{detail}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Calendar name
                </span>
                <input
                  value={draftName}
                  onChange={(event) => setDraftName(event.target.value.slice(0, 60))}
                  className="field mt-1 w-full"
                  maxLength={60}
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Year
                </span>
                <YearField
                  value={draftYear}
                  onCommit={setDraftYear}
                  className="field mt-1 w-full"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Hemisphere
                </span>
                <select
                  value={draftHemisphere}
                  onChange={(event) => setDraftHemisphere(event.target.value as Hemisphere)}
                  className="field mt-1 w-full"
                >
                  {(Object.keys(HEMISPHERE_LABEL) as Hemisphere[]).map((value) => (
                    <option key={value} value={value}>
                      {HEMISPHERE_LABEL[value]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Seasonal basis
                </span>
                <select
                  value={draftSeasonal}
                  onChange={(event) => setDraftSeasonal(event.target.value as SeasonalBasis)}
                  className="field mt-1 w-full"
                >
                  {(Object.keys(SEASONAL_BASIS_LABEL) as SeasonalBasis[]).map((value) => (
                    <option key={value} value={value}>
                      {SEASONAL_BASIS_LABEL[value]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Region or country <span className="font-normal normal-case text-slate-400">(optional)</span>
                </span>
                <input
                  value={draftRegion}
                  onChange={(event) => setDraftRegion(event.target.value.slice(0, 60))}
                  placeholder="For example: Scotland, or Pacific Northwest"
                  className="field mt-1 w-full"
                  maxLength={60}
                />
                <span className="mt-1 block text-[11px] text-slate-400">
                  A region is a label for your notes. It does not change dates by itself.
                </span>
              </label>
            </div>

            <div className="mt-5 rounded-xl bg-slate-50 p-4">
              <p className="flex items-start gap-2 text-[12px] leading-5 text-slate-600">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  <strong className="font-semibold text-slate-700">About dates.</strong> Each entry
                  shows its date basis: fixed date, astronomical event, seasonal date, or custom
                  date. A hemisphere does not decide local weather. When your local season differs,
                  choose your own date. Your manual dates are kept when you change the year or the
                  hemisphere.
                </span>
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button type="button" onClick={create} className="btn-primary">
                <CalendarDays className="h-4 w-4" /> Build my calendar
              </button>
              <p className="text-[12px] text-slate-400">Your calendar saves to your account after you sign in.</p>
            </div>
          </section>
        )}

        {view === "calendar" && calendar && (
          <div className="space-y-4 print:hidden">
            {notice && (
              <p aria-live="polite" className="rounded-xl bg-emerald-50 px-3 py-2 text-[12px] text-emerald-800">
                {notice}
              </p>
            )}

            <section className="card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <label className="min-w-[220px] flex-1">
                  <span className="sr-only">Calendar name</span>
                  <input
                    value={calendar.name}
                    onChange={(event) => patch({ name: event.target.value.slice(0, 60) })}
                    className="w-full border-0 bg-transparent p-0 text-xl font-semibold tracking-tight text-slate-900 focus:outline-none"
                  />
                </label>
                <p className="text-[11.5px] text-slate-400">Changes save to your account after sign-in.</p>
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <label className="block">
                  <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">Year</span>
                  <YearField
                    value={calendar.year}
                    onCommit={(year) => patch({ year })}
                    className="field mt-1 h-9 w-full text-[12px]"
                  />
                </label>
                <label className="block">
                  <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                    Hemisphere
                  </span>
                  <select
                    value={calendar.hemisphere}
                    onChange={(event) => patch({ hemisphere: event.target.value as Hemisphere })}
                    className="field mt-1 h-9 w-full text-[12px]"
                  >
                    {(Object.keys(HEMISPHERE_LABEL) as Hemisphere[]).map((value) => (
                      <option key={value} value={value}>
                        {HEMISPHERE_LABEL[value]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                    Seasonal basis
                  </span>
                  <select
                    value={calendar.seasonalBasis}
                    onChange={(event) => patch({ seasonalBasis: event.target.value as SeasonalBasis })}
                    className="field mt-1 h-9 w-full text-[12px]"
                  >
                    {(Object.keys(SEASONAL_BASIS_LABEL) as SeasonalBasis[]).map((value) => (
                      <option key={value} value={value}>
                        {SEASONAL_BASIS_LABEL[value]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                    Region (optional)
                  </span>
                  <input
                    value={calendar.region}
                    onChange={(event) => patch({ region: event.target.value.slice(0, 60) })}
                    className="field mt-1 h-9 w-full text-[12px]"
                    maxLength={60}
                  />
                </label>
              </div>

              <p className="mt-2 text-[11px] leading-5 text-slate-400">
                {calendar.hemisphere === "south"
                  ? "Southern dates are shown. Cross-quarter dates move six months, and the solstices and equinoxes swap, unless you set a date yourself."
                  : calendar.hemisphere === "manual"
                    ? "Your dates are shown as you set them."
                    : "Northern dates are shown. Seasonal entries use the solstices and equinoxes for this year."}
                {seasonError && " Season data did not load, so astronomical dates are approximate. Set a date by hand if you prefer."}
              </p>
            </section>

            <section className="card p-4">
              <h2 className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                Year at a glance · {calendar.year}
              </h2>
              <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                {MONTHS.map((month, index) => {
                  const items = calendar.observances
                    .map((obs) => ({ obs, date: observanceDate(obs, calendar.year, calendar.hemisphere, seasons) }))
                    .filter((entry) => entry.date.month === index + 1)
                    .sort((a, b) => a.date.day - b.date.day);
                  return (
                    <div key={month} className="rounded-lg border border-slate-100 bg-slate-50/60 p-2">
                      <p className="text-[10.5px] font-semibold text-slate-500">{month.slice(0, 3)}</p>
                      {items.length === 0 ? (
                        <p className="mt-0.5 text-[10.5px] text-slate-300">—</p>
                      ) : (
                        <ul className="mt-0.5 space-y-0.5">
                          {items.map(({ obs, date }) => (
                            <li key={obs.id} className="truncate text-[10.5px] text-slate-600" title={`${obs.name} — ${date.day}`}>
                              {date.day} · {obs.name}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold text-slate-700">
                Observances <span className="font-normal text-slate-400">({calendar.observances.length})</span>
              </h2>
              <button type="button" onClick={sortByDate} className="btn-ghost h-8 px-2 text-[11px]">
                Sort by date
              </button>
            </div>

            {calendar.observances.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-[13px] text-slate-500">
                This calendar is blank. Add an observance below, or use one of the common names.
              </p>
            ) : (
              <ul className="space-y-2">
                {calendar.observances.map((obs, index) => (
                  <ObservanceCard
                    key={obs.id}
                    obs={obs}
                    index={index}
                    total={calendar.observances.length}
                    year={calendar.year}
                    date={observanceDate(obs, calendar.year, calendar.hemisphere, seasons)}
                    open={openId === obs.id}
                    onToggle={() => setOpenId((current) => (current === obs.id ? null : obs.id))}
                    onChange={(patchValue) => patchObservance(obs.id, patchValue)}
                    onMove={(direction) => move(index, direction)}
                    onRemove={() => remove(obs.id)}
                  />
                ))}
              </ul>
            )}

            <div className="card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12.5px] font-semibold text-slate-700">Add an observance</p>
                <button
                  type="button"
                  onClick={() => {
                    const obs = blankObservance();
                    addObs(obs);
                    setOpenId(obs.id);
                  }}
                  className="btn-secondary h-8 px-3 text-[11.5px]"
                >
                  + Blank entry
                </button>
              </div>
              {missing.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {missing.map((suggestion) => (
                    <button
                      key={suggestion.name}
                      type="button"
                      onClick={() => addObs(suggestion)}
                      className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                    >
                      + {suggestion.name}
                    </button>
                  ))}
                </div>
              )}
              <p className="mt-2 text-[11px] text-slate-400">
                The common names are suggestions. Rename them, change their dates, or use your own.
              </p>
            </div>

            <section className="card p-4">
              <h2 className="text-[12.5px] font-semibold text-slate-700">Export and reminders</h2>
              <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
                Reminders are off by default. To get one, open an entry, turn on its reminder, export
                the .ics file, and import it into your calendar app. This planner does not send
                notifications or email.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => exportIcs(calendar)}
                  className="btn-secondary h-9 px-3 text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> Export .ics calendar
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadText(
                      `${calendar.name.replace(/[^\w -]+/g, "").trim() || "sabbat-tasks"}.csv`,
                      calendarToCsv(calendar, seasons),
                      "text/csv;charset=utf-8"
                    )
                  }
                  className="btn-secondary h-9 px-3 text-xs"
                >
                  <Save className="h-3.5 w-3.5" /> Export tasks as CSV
                </button>
                <button type="button" onClick={() => window.print()} className="btn-secondary h-9 px-3 text-xs">
                  <Printer className="h-3.5 w-3.5" /> Print calendar
                </button>
                <button
                  type="button"
                  onClick={() => void downloadCalendarPdf(calendar, seasons)}
                  className="btn-secondary h-9 px-3 text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> Save as PDF
                </button>
                <button
                  type="button"
                  onClick={() => setView("setup")}
                  className="btn-ghost h-9 px-3 text-xs"
                >
                  Start another calendar
                </button>
              </div>
            </section>

            <p className="text-[11px] leading-5 text-slate-400">
              Your calendars are stored in your account. Export a copy if you want one you control.
              Every date here is editable.
            </p>
          </div>
        )}

        {view === "saved" && (
          <div className="print:hidden">
            <button
              type="button"
              onClick={() => setView(calendar ? "calendar" : "setup")}
              className="btn-ghost h-8 px-2 text-xs"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Back
            </button>

            <section className="card mt-3 p-5 sm:p-7">
              <h2 className="text-base font-semibold text-slate-900">Saved calendars</h2>
              <p className="mt-1 text-[12.5px] leading-6 text-slate-500">
                Saved to your account. Use Export to keep a copy you control.
              </p>
              {notice && (
                <p aria-live="polite" className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
                  {notice}
                </p>
              )}

              {saved.length === 0 ? (
                <p className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-8 text-center text-[13px] text-slate-500">
                  No saved calendars yet.
                </p>
              ) : (
                <>
                  <ul className="mt-4 divide-y divide-slate-100">
                    {saved.map((item) => (
                      <li key={item.id} className="flex flex-wrap items-center gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-semibold text-slate-900">{item.name}</p>
                          <p className="mt-0.5 text-[11.5px] text-slate-500">
                            {item.year} · {HEMISPHERE_LABEL[item.hemisphere]} ·{" "}
                            {item.observances.length} observance{item.observances.length === 1 ? "" : "s"} · edited{" "}
                            {new Date(item.updatedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <button
                            type="button"
                            onClick={() => openSaved(item)}
                            className="btn-secondary h-8 px-2.5 text-[11px]"
                          >
                            <FolderOpen className="h-3.5 w-3.5" /> Open
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicateSaved(item)}
                            aria-label={`Duplicate ${item.name}`}
                            className="btn-ghost h-8 px-2 text-[11px]"
                          >
                            <Copy className="h-3.5 w-3.5" /> Copy
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadText(`${item.name}.ics`, calendarToIcs(item, seasons), "text/calendar;charset=utf-8")}
                            aria-label={`Export ${item.name}`}
                            className="btn-ghost h-8 px-2 text-[11px]"
                          >
                            <Download className="h-3.5 w-3.5" /> .ics
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteSaved(item)}
                            aria-label={`Delete ${item.name}`}
                            className="btn-ghost h-8 px-2 text-[11px] text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={clearAll}
                    className="mt-4 text-[11.5px] font-medium text-rose-700 hover:underline"
                  >
                    Clear all saved data
                  </button>
                </>
              )}
            </section>
          </div>
        )}
      </div>

      <p className="mt-4 text-[11.5px] leading-5 text-slate-400 print:hidden">
        Calendars and observance dates vary by tradition and community. This planner does not give
        spiritual, health or safety advice, and it does not require you to share beliefs or location.
      </p>

      {calendar && view !== "setup" && (
        <>
          <style>{`@media print { header, footer { display: none !important; } .print\\:hidden { display: none !important; } }`}</style>
          <section className="hidden print:block">
            <h1 className="text-xl font-semibold">{calendar.name}</h1>
            <p className="mt-1 text-sm">
              {calendar.year} · {HEMISPHERE_LABEL[calendar.hemisphere]}
              {calendar.region ? ` · ${calendar.region}` : ""} ·{" "}
              {SEASONAL_BASIS_LABEL[calendar.seasonalBasis]}
            </p>
            <p className="mt-2 text-xs">
              Dates, names and traditions vary. This calendar is a personal starting point.
            </p>
            <ul className="mt-4 space-y-3">
              {sortedByDate(calendar, seasons).map(({ obs, date }) => (
                <li key={obs.id}>
                  <p className="font-semibold">
                    {MONTHS[date.month - 1]} {date.day} — {obs.name} ({BASIS_LABEL[obs.basis]}
                    {date.approximate ? ", approximate" : ""})
                  </p>
                  {obs.alternateName && <p className="text-xs">Also called {obs.alternateName}</p>}
                  {obs.meaning && <p className="text-sm">{obs.meaning}</p>}
                  {obs.notes && <p className="text-xs whitespace-pre-wrap">{obs.notes}</p>}
                  {obs.tasks.length > 0 && (
                    <ul className="mt-1 space-y-0.5 text-xs">
                      {obs.tasks.map((task) => (
                        <li key={task.id}>
                          {task.done ? "[x]" : "[ ]"} {task.title} — due {task.due} ({task.minutes} min)
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-6 text-xs">Exported from TryTools Sabbat Planner. Saved to your account.</p>
          </section>
        </>
      )}
    </div>
  );
}
