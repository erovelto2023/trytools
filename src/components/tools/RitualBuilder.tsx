"use client";

import { useState } from "react";
import {
  CalendarDays,
  Download,
  FileDown,
  Flame,
  MoonStar,
  Plus,
  ShieldCheck,
  Sparkles,
  Timer,
  Trash2,
  Wand2,
} from "lucide-react";
import {
  BUDGETS,
  DEFAULT_SETUP,
  EMPTY_SAVED,
  MINUTES,
  MOVEMENTS,
  PRIVACY,
  SENSORY,
  SETTINGS,
  SUPPLIES,
  THEMES,
  blankTemplate,
  buildBackup,
  duplicatePlan,
  formatDay,
  formatDateTime,
  fewerSteps,
  newPlan,
  regenerate,
  shorterPlan,
  themeLabel,
  toMarkdown,
  totalMinutes,
  type Budget,
  type Minutes,
  type Movement,
  type Plan,
  type Privacy,
  type Saved,
  type SensoryId,
  type Setting,
  type Setup,
  type SupplyId,
  type ThemeId,
} from "@/lib/ritual/model";
import {
  clearSaved,
  downloadText,
  loadSaved,
  markBackup,
  readSaved,
  storageBytes,
} from "@/lib/ritual/storage";
import { useAccountSave } from "@/lib/use-account-save";
import { AccountLoadError, AccountSaveBar } from "./AccountSaveBar";
import { PlanEditor, type AdjustKind } from "./ritual/PlanEditor";

type View = "welcome" | "setup" | "plan" | "saved" | "data";

export default function RitualBuilder() {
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
  } = useAccountSave<Saved>({
    slug: "ritual-builder",
    empty: EMPTY_SAVED,
    parse: readSaved,
    hasData: (value) => value.plans.length > 0,
    legacyLoad: loadSaved,
    clearLegacy: clearSaved,
  });
  const [view, setView] = useState<View>("welcome");
  const [theme, setTheme] = useState<ThemeId>("pause");
  const [intention, setIntention] = useState("");
  const [setup, setSetup] = useState<Setup>(DEFAULT_SETUP);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planSaved, setPlanSaved] = useState(false);
  const [notice, setNotice] = useState("");

  const bytes = storageBytes(saved);
  const sizeWarning =
    bytes > 3.5 * 1024 * 1024
      ? "Your saved data is large. Export a backup and remove plans you no longer need."
      : "";

  function build() {
    const next = newPlan(theme, setup, intention);
    setPlan(next);
    setPlanSaved(false);
    setNotice("");
    setView("plan");
  }

  function sample() {
    setPlan(newPlan("pause", DEFAULT_SETUP, ""));
    setPlanSaved(false);
    setNotice("");
    setView("plan");
  }

  function openPlan(id: string) {
    const found = saved.plans.find((item) => item.id === id);
    if (!found) return;
    setPlan(found);
    setPlanSaved(true);
    setView("plan");
  }

  function patchPlan(patch: Partial<Plan>) {
    setPlan((previous) =>
      previous ? { ...previous, ...patch, updatedAt: new Date().toISOString() } : previous
    );
    setPlanSaved(false);
  }

  function persistPlan(candidate: Plan, message = ""): void {
    setSaved((previous) => {
      const exists = previous.plans.some((item) => item.id === candidate.id);
      return {
        ...previous,
        plans: exists
          ? previous.plans.map((item) => (item.id === candidate.id ? candidate : item))
          : [candidate, ...previous.plans],
      };
    });
    setPlanSaved(true);
    if (message) setNotice(message);
  }

  function savePlan() {
    if (!plan) return;
    if (!signedIn) {
      setNotice("Sign in to save. Nothing has been saved yet.");
      return;
    }
    persistPlan(plan, "Saving to your account…");
  }

  function duplicate() {
    if (!plan) return;
    const copy = duplicatePlan(plan);
    setPlan(copy);
    setPlanSaved(false);
    setNotice("Copy made. Save it to keep it.");
  }

  function saveTemplate() {
    if (!plan) return;
    if (!signedIn) {
      setNotice("Sign in to save a template. Nothing has been saved yet.");
      return;
    }
    const template = blankTemplate(plan);
    setSaved((previous) => ({ ...previous, plans: [template, ...previous.plans] }));
    setNotice("Saving the template to your account, without the intention or reflection.");
  }

  function deletePlan() {
    if (!plan) return;
    if (!window.confirm(`Delete “${plan.title || "this plan"}”? This removes the plan from your account.`)) {
      return;
    }
    setSaved((previous) => ({ ...previous, plans: previous.plans.filter((item) => item.id !== plan.id) }));
    setPlan(null);
    setView("saved");
  }

  function deleteSaved(id: string) {
    const found = saved.plans.find((item) => item.id === id);
    if (!window.confirm(`Delete “${found?.title || "this plan"}”?`)) return;
    setSaved((previous) => ({ ...previous, plans: previous.plans.filter((item) => item.id !== id) }));
  }

  function adjust(kind: AdjustKind) {
    setPlan((previous) => {
      if (!previous) return previous;
      let next = previous;
      if (kind === "shorter") next = shorterPlan(previous);
      else if (kind === "fewer") next = fewerSteps(previous);
      else if (kind === "no-supplies") next = regenerate(previous, { supplies: ["none"], budget: "none" });
      else if (kind === "seated") next = regenerate(previous, { movement: "seated" });
      else if (kind === "quieter")
        next = regenerate(previous, {
          sensory: [...new Set<SensoryId>([...previous.setup.sensory, "quiet", "no-words"])],
        });
      else if (kind === "fragrance-free")
        next = regenerate(previous, {
          sensory: [...new Set<SensoryId>([...previous.setup.sensory, "fragrance-free"])],
        });
      else if (kind === "no-flame")
        next = regenerate(previous, {
          sensory: [...new Set<SensoryId>([...previous.setup.sensory, "no-flame"])],
        });
      return next;
    });
    setPlanSaved(false);
  }

  function toggleSupply(id: SupplyId) {
    setSetup((previous) => {
      if (id === "none") return { ...previous, supplies: ["none"] };
      const withoutNone = previous.supplies.filter((item) => item !== "none");
      const next = withoutNone.includes(id)
        ? withoutNone.filter((item) => item !== id)
        : [...withoutNone, id];
      return { ...previous, supplies: next.length ? next : ["none"] };
    });
  }

  function toggleSensory(id: SensoryId) {
    setSetup((previous) => ({
      ...previous,
      sensory: previous.sensory.includes(id)
        ? previous.sensory.filter((item) => item !== id)
        : [...previous.sensory, id],
    }));
  }

  function exportBackup() {
    downloadText("ritual-builder-backup.json", buildBackup(saved), "application/json");
    setSaved((previous) => ({ ...previous, lastBackupAt: markBackup() }));
  }

  function exportMarkdown() {
    downloadText("ritual-builder-plans.md", toMarkdown(saved.plans), "text/markdown;charset=utf-8");
    setSaved((previous) => ({ ...previous, lastBackupAt: markBackup() }));
  }

  function clearAll() {
    if (!signedIn) {
      setNotice("Sign in to manage saved plans. Nothing has been saved yet.");
      return;
    }
    if (
      !window.confirm(
        "Delete all saved plans in your account? Every plan and reflection is removed. This cannot be undone without a backup."
      )
    ) {
      return;
    }
    clearSaved();
    void clearRemote();
    setSaved(EMPTY_SAVED);
    setPlan(null);
    setView("saved");
  }

  function navButton(target: View, label: string, icon: React.ReactNode) {
    return (
      <button type="button" onClick={() => setView(target)} className="btn-secondary h-8 px-2.5 text-[11.5px]">
        {icon} {label}
      </button>
    );
  }

  const savedLabel = !plan
    ? ""
    : planSaved
      ? status === "saving"
        ? "Saving to your account…"
        : "Saved to your account"
      : "Not saved yet";

  if (loading) {
    return (
      <div>
        <AccountSaveBar slug="ritual-builder" toolName="Ritual Builder" status={status} error={error} />
        <div className="card p-8 text-center">
          <p className="text-sm text-slate-500">Loading your saved data…</p>
        </div>
      </div>
    );
  }

  if (loadFailed) {
    return <AccountLoadError toolName="Ritual Builder" error={error} onRetry={reload} />;
  }

  if (view === "welcome") {
    return (
      <div>
        <AccountSaveBar slug="ritual-builder" toolName="Ritual Builder" status={status} error={error} />
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          <span className="chip">Planner</span>
          <span className="chip">New</span>
          <span className="chip">Free tool</span>
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">Ritual Builder</h1>
        <p className="mt-2 max-w-2xl text-[13.5px] leading-6 text-slate-600">
          Create a simple practice that fits your time, space, budget, mobility, and available supplies.
          Choose a theme and real-life constraints, then edit the checklist to suit you.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="card p-4">
            <h2 className="text-[12.5px] font-semibold text-slate-800">No purchase needed</h2>
            <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
              Every plan has a no-material path. No affiliate links and no product suggestions.
            </p>
          </div>
          <div className="card p-4">
            <h2 className="text-[12.5px] font-semibold text-slate-800">Fits your limits</h2>
            <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
              Seated, quiet, low light, fragrance-free and flame-free options are in the main setup.
            </p>
          </div>
          <div className="card p-4">
            <h2 className="text-[12.5px] font-semibold text-slate-800">A draft, not a rule</h2>
            <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
              Every step is editable, skippable and replaceable. No outcome is promised.
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-[11.5px] leading-5 text-slate-600">
          Suggestions are editable starting points. No special supplies or specific beliefs are required,
          and this tool gives no medical, legal or financial advice.
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => setView("setup")} className="btn-primary h-10 px-4 text-xs">
            <Wand2 className="h-4 w-4" /> Build a practice
          </button>
          <button type="button" onClick={sample} className="btn-secondary h-10 px-4 text-xs">
            <Sparkles className="h-4 w-4" /> See a sample plan
          </button>
          <button type="button" onClick={() => setView("saved")} className="btn-secondary h-10 px-4 text-xs">
            <CalendarDays className="h-4 w-4" /> Saved plans ({saved.plans.length})
          </button>
        </div>

        <p className="mt-5 text-[11px] leading-5 text-slate-400">
          <ShieldCheck className="mr-1 inline h-3 w-3" /> Plans are saved to your account, so they load on
          another device. Nothing is saved until you sign in. You can export a backup at any time.
        </p>
      </div>
    );
  }

  if (view === "setup") {
    return (
      <div>
        <AccountSaveBar slug="ritual-builder" toolName="Ritual Builder" status={status} error={error} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Build a practice</h1>
          <div className="flex gap-2">
            {navButton("welcome", "Start", <MoonStar className="h-3.5 w-3.5" />)}
            {navButton("saved", `Saved plans (${saved.plans.length})`, <CalendarDays className="h-3.5 w-3.5" />)}
            {navButton("data", "Backup", <Download className="h-3.5 w-3.5" />)}
          </div>
        </div>
        <p className="mt-1 text-[12px] text-slate-500">
          All choices are optional. You can skip any of them. Nothing is saved until you sign in.
        </p>

        <section className="card mt-3 p-4">
          <h2 className="text-[12.5px] font-semibold text-slate-800">Theme</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {THEMES.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={theme === item.id}
                onClick={() => setTheme(item.id)}
                className={`rounded-full border px-3 py-1.5 text-[11.5px] transition ${
                  theme === item.id
                    ? "border-brand-300 bg-brand-50 text-brand-700"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <label className="mt-3 block">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
              Your intention (optional)
            </span>
            <input
              value={intention}
              onChange={(event) => setIntention(event.target.value.slice(0, 2000))}
              placeholder="One short sentence, in your own words"
              className="field mt-1 h-9 w-full text-[12px]"
            />
            <span className="mt-1 block text-[11px] leading-4 text-slate-400">
              Saved to your account with the plan. Do not write details you do not want stored.
            </span>
          </label>
        </section>

        <section className="card mt-3 p-4">
          <h2 className="text-[12.5px] font-semibold text-slate-800">Time available</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {MINUTES.map((minutes) => (
              <button
                key={minutes}
                type="button"
                aria-pressed={setup.minutes === minutes}
                onClick={() => setSetup({ ...setup, minutes: minutes as Minutes })}
                className={`rounded-full border px-3 py-1.5 text-[11.5px] transition ${
                  setup.minutes === minutes
                    ? "border-brand-300 bg-brand-50 text-brand-700"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                {minutes} minutes
              </button>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            <Timer className="mr-1 inline h-3 w-3" /> The plan uses this as a maximum. You can change it later.
          </p>
        </section>

        <section className="card mt-3 p-4">
          <h2 className="text-[12.5px] font-semibold text-slate-800">Where and how</h2>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">Setting</span>
              <select
                value={setup.setting}
                onChange={(event) => setSetup({ ...setup, setting: event.target.value as Setting })}
                className="field mt-1 h-9 w-full text-[12px]"
              >
                <option value="">No preference</option>
                {SETTINGS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                Movement
              </span>
              <select
                value={setup.movement}
                onChange={(event) => setSetup({ ...setup, movement: event.target.value as Movement })}
                className="field mt-1 h-9 w-full text-[12px]"
              >
                {MOVEMENTS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">Budget</span>
              <select
                value={setup.budget}
                onChange={(event) => setSetup({ ...setup, budget: event.target.value as Budget })}
                className="field mt-1 h-9 w-full text-[12px]"
              >
                <option value="">No preference</option>
                {BUDGETS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                Privacy
              </span>
              <select
                value={setup.privacy}
                onChange={(event) => setSetup({ ...setup, privacy: event.target.value as Privacy })}
                className="field mt-1 h-9 w-full text-[12px]"
              >
                {PRIVACY.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {setup.budget === "limit" ? (
            <input
              value={setup.budgetNote}
              onChange={(event) => setSetup({ ...setup, budgetNote: event.target.value.slice(0, 200) })}
              placeholder="Optional note, for example a small amount"
              className="field mt-2 h-8 w-full text-[11.5px]"
            />
          ) : null}

          <p className="mt-3 text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
            Supplies you have
          </p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {SUPPLIES.map((item) => {
              const active = setup.supplies.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleSupply(item.id)}
                  className={`rounded-full border px-3 py-1 text-[11.5px] transition ${
                    active
                      ? "border-brand-300 bg-brand-50 text-brand-700"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">No supplies is always an option and never a problem.</p>

          <p className="mt-3 text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
            Sensory preferences
          </p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {SENSORY.map((item) => {
              const active = setup.sensory.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleSensory(item.id)}
                  className={`rounded-full border px-3 py-1 text-[11.5px] transition ${
                    active
                      ? "border-brand-300 bg-brand-50 text-brand-700"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Select any that matter. You do not need to explain them.
          </p>
        </section>

        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={build} className="btn-primary h-10 px-4 text-xs">
            <Wand2 className="h-4 w-4" /> Build my practice
          </button>
          <button
            type="button"
            onClick={() => {
              setTheme("pause");
              setIntention("");
              setSetup(DEFAULT_SETUP);
            }}
            className="btn-ghost h-10 px-4 text-xs"
          >
            Reset choices
          </button>
        </div>
      </div>
    );
  }

  if (view === "plan" && plan) {
    return (
      <div>
        <AccountSaveBar slug="ritual-builder" toolName="Ritual Builder" status={status} error={error} />
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11.5px] text-slate-500">
            Optional suggestions, made from your choices. Nothing here promises an outcome.
          </p>
          <div className="flex gap-2">
            {navButton("saved", `Saved plans (${saved.plans.length})`, <CalendarDays className="h-3.5 w-3.5" />)}
            {navButton("data", "Backup", <Download className="h-3.5 w-3.5" />)}
          </div>
        </div>
        {notice ? (
          <p role="status" className="mb-2 rounded-lg bg-emerald-50 px-3 py-2 text-[11.5px] text-emerald-800">
            {notice}
          </p>
        ) : null}
        <PlanEditor
          plan={plan}
          savedLabel={savedLabel}
          onPatch={patchPlan}
          onBack={() => setView("saved")}
          onSave={savePlan}
          onDuplicate={duplicate}
          onTemplate={saveTemplate}
          onDelete={deletePlan}
          onAdjust={adjust}
        />
      </div>
    );
  }

  return (
    <div>
      <AccountSaveBar slug="ritual-builder" toolName="Ritual Builder" status={status} error={error} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Ritual Builder</h1>
          <p className="mt-1 text-[12px] text-slate-500">
            Editable practices for the time and space you have.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {view !== "saved" ? navButton("saved", `Saved plans (${saved.plans.length})`, <CalendarDays className="h-3.5 w-3.5" />) : null}
          <button type="button" onClick={() => setView("setup")} className="btn-primary h-8 px-3 text-[11.5px]">
            <Plus className="h-3.5 w-3.5" /> New practice
          </button>
          {navButton("data", "Backup", <Download className="h-3.5 w-3.5" />)}
        </div>
      </div>

      {view === "saved" ? (
        <section className="card mt-3 p-4">
          <h2 className="text-[13px] font-semibold text-slate-800">Saved plans</h2>
          <p className="mt-1 text-[11.5px] text-slate-500">
            {saved.plans.length} plan{saved.plans.length === 1 ? "" : "s"} saved to your account. Templates
            save without an intention or reflection.
          </p>
          {saved.plans.length === 0 ? (
            <div className="mt-3">
              <p className="text-[11.5px] text-slate-400">Nothing saved yet.</p>
              <button type="button" onClick={() => setView("setup")} className="btn-primary mt-2 h-8 px-3 text-[11.5px]">
                <Plus className="h-3.5 w-3.5" /> Build a practice
              </button>
            </div>
          ) : (
            <ul className="mt-2 space-y-2">
              {saved.plans.map((item) => {
                const total = totalMinutes(item.steps);
                const done = item.steps.filter((step) => step.status === "done").length;
                return (
                  <li key={item.id} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
                        {formatDay(item.createdAt)}
                      </span>
                      <span className="text-[12.5px] font-semibold text-slate-900">
                        {item.title || "Untitled practice"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {themeLabel(item.themeId)} · {total} min · {done}/{item.steps.length} done
                      {item.intention ? ` · ${item.intention}` : ""}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openPlan(item.id)}
                        className="btn-secondary h-7 px-2 text-[11px]"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPlan(duplicatePlan(item));
                          setPlanSaved(false);
                          setView("plan");
                        }}
                        className="btn-ghost h-7 px-2 text-[11px]"
                      >
                        Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPlan(blankTemplate(item));
                          setPlanSaved(false);
                          setView("plan");
                        }}
                        className="btn-ghost h-7 px-2 text-[11px]"
                      >
                        Use as template
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSaved(item.id)}
                        className="btn-ghost h-7 px-2 text-[11px] text-rose-700"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      {view === "data" ? (
        <section className="card mt-3 p-4">
          <h2 className="text-[13px] font-semibold text-slate-800">Backup and privacy</h2>
          <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
            Plans, intentions and reflections are stored in your account. The server keeps them so they load
            on any device. They are not sent to analytics or AI services. Export a backup to keep your own
            copy.
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-[11.5px] text-slate-600">
            <div>
              <dt className="text-slate-400">Saved plans</dt>
              <dd>{saved.plans.length}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Saved data size</dt>
              <dd>{Math.round(bytes / 1024)} KB</dd>
            </div>
            <div>
              <dt className="text-slate-400">Last backup</dt>
              <dd>{saved.lastBackupAt ? formatDateTime(saved.lastBackupAt) : "Never"}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Supplies required</dt>
              <dd>None</dd>
            </div>
          </dl>
          {sizeWarning ? (
            <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[11.5px] text-amber-900">{sizeWarning}</p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={exportBackup} className="btn-primary h-8 px-3 text-[11.5px]">
              <Download className="h-3.5 w-3.5" /> Export JSON backup
            </button>
            <button type="button" onClick={exportMarkdown} className="btn-secondary h-8 px-3 text-[11.5px]">
              <FileDown className="h-3.5 w-3.5" /> Export Markdown plans
            </button>
          </div>
          <div className="mt-4 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={clearAll}
              className="text-[11.5px] font-medium text-rose-700 hover:underline"
            >
              Delete all saved plans
            </button>
          </div>
        </section>
      ) : null}

      <p className="mt-4 text-[11px] leading-5 text-slate-400">
        <ShieldCheck className="mr-1 inline h-3 w-3" /> Saved to your account, not to analytics. No special
        supplies, purchase or belief is required. Sign-in is needed before any plan is saved.{" "}
        <Flame className="mx-1 inline h-3 w-3" /> No open flame is needed.
      </p>
    </div>
  );
}
