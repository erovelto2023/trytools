"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  FileDown,
  Hash,
  Lightbulb,
  Megaphone,
  RotateCcw,
  Search,
  Star,
  Wand2,
} from "lucide-react";
import {
  BRAND_KIT_FIELDS,
  POST_FIELD_KEYS,
  SMC_LAUNCH_DAYS,
  SMC_POST_COUNT,
  SMC_WORKSPACE_KEY,
  applyBrandTokens,
  applyHookToPost,
  brandKitIsEmpty,
  brandKitToText,
  buildPlanCsv,
  checkPostText,
  effectiveFields,
  emptySmcFilters,
  emptySmcWorkspace,
  filterSmcPosts,
  formatPostDate,
  hasPostEdit,
  launchProgress,
  launchToText,
  localTodayIso,
  originalFields,
  parseSmcWorkspace,
  postDateIso,
  postToText,
  resetPostEdit,
  selectDay,
  setBrandField,
  setPostEdit,
  setStartDate,
  toggleFavorite,
  toggleLaunchDay,
  togglePosted,
  uniquePostValues,
  type BrandKit,
  type PostFieldKey,
  type SmcFilters,
  type SmcView,
  type SmcWorkspace,
} from "@/lib/smc/engine";
import { SMC_CUSTOMIZATION_NOTE, SMC_HOOKS, SMC_POSTS, SMC_VISUAL_PROMPTS } from "@/lib/smc/data";
import { CopyButton, ErrorNote, Hint, Input, Segmented, Select, Stat, TextArea, ToolPanel } from "./ui";

const TABS = [
  { id: "planner", label: "365-day planner" },
  { id: "hooks", label: "Hooks (155)" },
  { id: "visuals", label: "Visual prompts (50)" },
  { id: "launch", label: "28-day launch" },
  { id: "brand", label: "Brand kit" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const PAGE_SIZE = 12;
const FALLBACK_WORKSPACE = emptySmcWorkspace("2026-01-01");

const FIELD_LABELS: Record<PostFieldKey, string> = {
  hook: "Hook or headline",
  caption: "Caption",
  visual: "Visual brief",
  video: "Short video script",
  alt: "Alt text",
  cta: "Call to action",
  hashtags: "Hashtags",
};

const FIELD_ROWS: Record<PostFieldKey, number> = {
  hook: 1,
  caption: 4,
  visual: 2,
  video: 3,
  alt: 2,
  cta: 1,
  hashtags: 1,
};

const FIELD_MAX: Record<PostFieldKey, number> = {
  hook: 300,
  caption: 4000,
  visual: 2000,
  video: 2000,
  alt: 1000,
  cta: 300,
  hashtags: 400,
};

const VIEW_OPTIONS: { value: SmcView; label: string }[] = [
  { value: "all", label: "All posts" },
  { value: "favorites", label: "Favorites" },
  { value: "posted", label: "Posted" },
  { value: "unposted", label: "Not posted" },
];

function selectOptions(label: string, values: string[]): { value: string; label: string }[] {
  return [{ value: "all", label }, ...values.map((value) => ({ value, label: value }))];
}

const THEME_OPTIONS = selectOptions("All month themes", uniquePostValues(SMC_POSTS, "theme"));
const PILLAR_OPTIONS = selectOptions("All content pillars", uniquePostValues(SMC_POSTS, "pillar"));
const FORMAT_OPTIONS = selectOptions("All formats", uniquePostValues(SMC_POSTS, "format"));
const PLATFORM_OPTIONS = selectOptions("All platforms", uniquePostValues(SMC_POSTS, "platform"));
const POST_TYPE_OPTIONS = selectOptions("All post types", uniquePostValues(SMC_POSTS, "postType"));

const HOOK_LIBRARY = SMC_HOOKS.map((text, index) => ({ number: index + 1, text }));
const PROMPT_LIBRARY = SMC_VISUAL_PROMPTS.map((text, index) => ({
  number: index + 1,
  text,
  shape: /9:16|vertical/i.test(text) ? "Vertical 9:16" : /1:1|square/i.test(text) ? "Square 1:1" : "Other",
}));

function SuccessNote({ text }: { text: string }) {
  return (
    <p
      role="status"
      className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[12px] leading-5 text-emerald-800"
    >
      {text}
    </p>
  );
}

function ProgressBar({ value, total }: { value: number; total: number }) {
  const percent = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={value}
    >
      <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${percent}%` }} />
    </div>
  );
}

function CheckRow({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: React.ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm leading-6 text-slate-700 transition hover:border-slate-300">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="mt-1 h-4 w-4 shrink-0 accent-brand-600"
      />
      <span className="min-w-0 flex-1">{label}</span>
    </label>
  );
}

function saveCsv(csv: string, filename: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function SocialMediaContentMachine() {
  const [workspace, setWorkspace] = useState<SmcWorkspace | null>(null);
  const [saveError, setSaveError] = useState("");
  const [tab, setTab] = useState<TabId>("planner");
  const [filters, setFilters] = useState<SmcFilters>(emptySmcFilters);
  const [page, setPage] = useState(0);
  const [hookQuery, setHookQuery] = useState("");
  const [promptQuery, setPromptQuery] = useState("");
  const [promptShape, setPromptShape] = useState("all");
  const [hookNotice, setHookNotice] = useState("");

  useEffect(() => {
    let initial: SmcWorkspace;
    try {
      initial = parseSmcWorkspace(localStorage.getItem(SMC_WORKSPACE_KEY));
    } catch {
      initial = emptySmcWorkspace();
    }
    setWorkspace(initial);
  }, []);

  useEffect(() => {
    if (!workspace) return;
    try {
      localStorage.setItem(SMC_WORKSPACE_KEY, JSON.stringify(workspace));
      setSaveError("");
    } catch {
      setSaveError(
        "This browser could not save your changes. Keep this tab open, or copy your text before you close it."
      );
    }
  }, [workspace]);

  const active = workspace ?? FALLBACK_WORKSPACE;

  const filtered = useMemo(
    () =>
      filterSmcPosts(SMC_POSTS, filters, {
        favorites: active.favorites,
        posted: active.posted,
      }),
    [filters, active.favorites, active.posted]
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visiblePosts = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const selectedPost = SMC_POSTS.find((post) => post.day === active.selectedDay) ?? SMC_POSTS[0];
  const selectedDate = postDateIso(active.startDate, selectedPost.day);
  const fields = effectiveFields(selectedPost, active);
  const original = originalFields(selectedPost, active.brand);
  const edited = hasPostEdit(active, selectedPost.day);
  const favorite = active.favorites.includes(selectedPost.day);
  const posted = active.posted.includes(selectedPost.day);
  const selectedText = postToText(selectedPost, fields, selectedDate);
  const postCheck = useMemo(
    () =>
      checkPostText(
        [fields.hook, fields.caption, fields.visual, fields.video, fields.alt, fields.cta].join("\n")
      ),
    [fields.hook, fields.caption, fields.visual, fields.video, fields.alt, fields.cta]
  );
  const editedCount = Object.keys(active.edits).length;
  const launchStats = useMemo(() => launchProgress(active.launch), [active.launch]);

  const filteredHooks = useMemo(() => {
    const query = hookQuery.trim().toLowerCase();
    return HOOK_LIBRARY.filter((item) => !query || item.text.toLowerCase().includes(query));
  }, [hookQuery]);

  const filteredPrompts = useMemo(() => {
    const query = promptQuery.trim().toLowerCase();
    return PROMPT_LIBRARY.filter((item) => {
      if (promptShape !== "all" && item.shape !== promptShape) return false;
      return !query || item.text.toLowerCase().includes(query);
    });
  }, [promptQuery, promptShape]);

  const filtersActive =
    filters.query.trim().length > 0 ||
    filters.theme !== "all" ||
    filters.pillar !== "all" ||
    filters.format !== "all" ||
    filters.platform !== "all" ||
    filters.postType !== "all" ||
    filters.view !== "all";

  function update(action: (current: SmcWorkspace) => SmcWorkspace) {
    setWorkspace((current) => (current ? action(current) : current));
  }

  function changeFilter(patch: Partial<SmcFilters>) {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(0);
  }

  function clearFilters() {
    setFilters(emptySmcFilters());
    setPage(0);
  }

  function openDay(day: number) {
    update((current) => selectDay(current, day));
    setTab("planner");
  }

  function chooseFromList(day: number) {
    update((current) => selectDay(current, day));
    window.setTimeout(() => {
      document.getElementById("smc-post-detail")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  }

  function editField(key: PostFieldKey, value: string) {
    if (!workspace) return;
    update((current) => setPostEdit(current, selectedPost, key, value));
  }

  function useHook(text: string) {
    if (!workspace) return;
    update((current) => applyHookToPost(current, selectedPost, text));
    setHookNotice(`Hook added to Day ${selectedPost.day}. Open the planner to edit the caption and check the post.`);
  }

  function downloadCsv() {
    if (!workspace) return;
    saveCsv(buildPlanCsv(SMC_POSTS, workspace), `social-content-plan-${workspace.startDate}.csv`);
  }

  if (!workspace) {
    return (
      <ToolPanel>
        <p className="text-sm text-slate-500">Loading your saved content plan…</p>
      </ToolPanel>
    );
  }

  return (
    <div className="space-y-4">
      <section className="card space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-[170px]">
              <Input
                type="date"
                label="Day 1 start date"
                value={active.startDate}
                onChange={(event) => update((current) => setStartDate(current, event.target.value))}
              />
            </div>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => update((current) => setStartDate(current, localTodayIso()))}
            >
              <CalendarDays className="h-4 w-4" /> Use today
            </button>
          </div>
          <button type="button" className="btn-primary" onClick={downloadCsv}>
            <FileDown className="h-4 w-4" /> Download plan CSV
          </button>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Posts customized" value={`${editedCount} / ${SMC_POST_COUNT}`} />
          <Stat label="Favorites" value={active.favorites.length} />
          <Stat label="Marked as posted" value={active.posted.length} />
          <Stat label="28-day launch" value={`${launchStats.done} / ${launchStats.total} done`} />
        </div>

        <Hint>
          Every post gets a real date from your start date. Your edits, favorites, posted marks, launch ticks and brand
          kit save in this browser. The CSV includes all 365 posts with your dates, brand text and edits.
        </Hint>
        {brandKitIsEmpty(active.brand) && (
          <Hint>
            Tip: open the Brand kit tab and add your business details. The tool then replaces [PRODUCT/SERVICE],
            [LINK] and other placeholders in every post for you.
          </Hint>
        )}
        {saveError && <ErrorNote message={saveError} />}
      </section>

      <nav aria-label="Social Media Content Machine sections" className="flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-white p-1.5">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-current={tab === item.id ? "page" : undefined}
            onClick={() => setTab(item.id)}
            className={`rounded-xl px-3 py-2 text-[13px] font-medium transition ${
              tab === item.id
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {tab === "planner" && (
        <ToolPanel>
          <div className="space-y-4">
            <div className="flex flex-wrap items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                <Megaphone className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">365-day planner</h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  Pick a day, edit the post for your business, then copy it into your scheduler or post it natively.
                  Filter by theme, pillar, format, platform or post type.
                </p>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <Input
                label="Search posts"
                type="search"
                placeholder="Try: short video, objections, weekly routine, FAQ"
                value={filters.query}
                onChange={(event) => changeFilter({ query: event.target.value })}
              />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Select
                  label="Month theme"
                  options={THEME_OPTIONS}
                  value={filters.theme}
                  onChange={(event) => changeFilter({ theme: event.target.value })}
                />
                <Select
                  label="Content pillar"
                  options={PILLAR_OPTIONS}
                  value={filters.pillar}
                  onChange={(event) => changeFilter({ pillar: event.target.value })}
                />
                <Select
                  label="Post type"
                  options={POST_TYPE_OPTIONS}
                  value={filters.postType}
                  onChange={(event) => changeFilter({ postType: event.target.value })}
                />
                <Select
                  label="Primary format"
                  options={FORMAT_OPTIONS}
                  value={filters.format}
                  onChange={(event) => changeFilter({ format: event.target.value })}
                />
                <Select
                  label="Suggested platform"
                  options={PLATFORM_OPTIONS}
                  value={filters.platform}
                  onChange={(event) => changeFilter({ platform: event.target.value })}
                />
                <div>
                  <p className="label">Show</p>
                  <Segmented
                    label="Show posts"
                    options={VIEW_OPTIONS}
                    value={filters.view}
                    onChange={(value) => changeFilter({ view: value as SmcView })}
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12px] text-slate-500">
                  {filtered.length} of {SMC_POST_COUNT} posts match
                </p>
                {filtersActive && (
                  <button type="button" className="btn-secondary !px-4 !py-2 text-[13px]" onClick={clearFilters}>
                    <RotateCcw className="h-4 w-4" /> Clear filters
                  </button>
                )}
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-5 text-center">
                <p className="text-sm text-slate-600">No posts match these filters.</p>
                <button type="button" className="btn-secondary mt-3" onClick={clearFilters}>
                  Clear filters
                </button>
              </div>
            ) : (
              <>
                <ul className="space-y-1.5">
                  {visiblePosts.map((post) => {
                    const isSelected = post.day === selectedPost.day;
                    const dateIso = postDateIso(active.startDate, post.day);
                    return (
                      <li key={post.day}>
                        <button
                          type="button"
                          onClick={() => chooseFromList(post.day)}
                          aria-current={isSelected ? "true" : undefined}
                          className={`flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                            isSelected
                              ? "border-brand-300 bg-brand-50/60 ring-2 ring-brand-100"
                              : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <span className="mt-0.5 grid h-8 w-10 shrink-0 place-items-center rounded-lg bg-slate-900 text-[12px] font-semibold text-white">
                            {post.day}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[13px] font-medium text-slate-900">{post.hook}</span>
                            <span className="mt-0.5 block text-[11.5px] text-slate-500">
                              {formatPostDate(dateIso)} · {post.theme} · {post.format} · {post.platform}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5 pt-0.5">
                            {hasPostEdit(active, post.day) && (
                              <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700 ring-1 ring-sky-200">
                                Edited
                              </span>
                            )}
                            {active.favorites.includes(post.day) && (
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-label="Favorite" />
                            )}
                            {active.posted.includes(post.day) && (
                              <Check className="h-4 w-4 text-emerald-600" aria-label="Posted" />
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    className="btn-secondary !px-4 !py-2 text-[13px]"
                    onClick={() => setPage(Math.max(0, safePage - 1))}
                    disabled={safePage === 0}
                  >
                    <ChevronLeft className="h-4 w-4" /> Previous
                  </button>
                  <p className="text-[12px] text-slate-500">
                    Page {safePage + 1} of {pageCount}
                  </p>
                  <button
                    type="button"
                    className="btn-secondary !px-4 !py-2 text-[13px]"
                    onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))}
                    disabled={safePage >= pageCount - 1}
                  >
                    Next <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </>
            )}

            <section
              id="smc-post-detail"
              tabIndex={-1}
              aria-label={`Day ${selectedPost.day} post`}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 outline-none sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold tracking-wide text-brand-700 uppercase">
                    Day {selectedPost.day} of {SMC_POST_COUNT} · {formatPostDate(selectedDate)}
                  </p>
                  <h3 className="mt-1 text-base font-semibold tracking-tight text-slate-900">{selectedPost.hook}</h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {[selectedPost.theme, selectedPost.pillar, selectedPost.postType, selectedPost.format, selectedPost.platform].map(
                      (tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600"
                        >
                          {tag}
                        </span>
                      )
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="btn-secondary !px-4 !py-2 text-[13px]"
                    aria-pressed={favorite}
                    onClick={() => update((current) => toggleFavorite(current, selectedPost.day))}
                  >
                    <Star className={`h-4 w-4 ${favorite ? "fill-amber-400 text-amber-500" : ""}`} />
                    {favorite ? "Favorite" : "Add to favorites"}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary !px-4 !py-2 text-[13px]"
                    aria-pressed={posted}
                    onClick={() => update((current) => togglePosted(current, selectedPost.day))}
                  >
                    <Check className={`h-4 w-4 ${posted ? "text-emerald-600" : ""}`} />
                    {posted ? "Posted" : "Mark as posted"}
                  </button>
                </div>
              </div>

              {(postCheck.placeholders.length > 0 || postCheck.risky.length > 0) && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12px] leading-5 text-amber-900">
                  <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    Check before you publish:{" "}
                    {postCheck.placeholders.length > 0 && (
                      <>replace {postCheck.placeholders.join(", ")}. </>
                    )}
                    {postCheck.risky.length > 0 && (
                      <>Make sure you can prove these words: {postCheck.risky.join(", ")}.</>
                    )}
                  </span>
                </div>
              )}

              <div className="space-y-3">
                {POST_FIELD_KEYS.map((key) => {
                  const changed = edited && workspace.edits[String(selectedPost.day)]?.[key] !== undefined;
                  return (
                    <TextArea
                      key={key}
                      id={`smc-field-${key}`}
                      label={`${FIELD_LABELS[key]}${changed ? " (edited)" : ""}`}
                      rows={FIELD_ROWS[key]}
                      maxLength={FIELD_MAX[key]}
                      value={fields[key]}
                      onChange={(event) => editField(key, event.target.value)}
                    />
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <CopyButton value={selectedText} label="Copy full post" variant="primary" />
                <CopyButton value={fields.caption} label="Copy caption" />
                <CopyButton value={fields.hashtags} label="Copy hashtags" />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => openDay(selectedPost.day === SMC_POST_COUNT ? 1 : selectedPost.day + 1)}
                >
                  Next day <ArrowRight className="h-4 w-4" />
                </button>
                {edited && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => update((current) => resetPostEdit(current, selectedPost.day))}
                  >
                    <RotateCcw className="h-4 w-4" /> Reset to original
                  </button>
                )}
              </div>

              <Hint>{SMC_CUSTOMIZATION_NOTE}</Hint>
              <Hint>
                Original hook: {original.hook}. Use the Hooks tab to swap the hook for another line from the library.
              </Hint>
            </section>

            <Hint>
              The planner works offline in this browser. Statuses are your own notes; the tool does not post to social
              networks.
            </Hint>
          </div>
        </ToolPanel>
      )}

      {tab === "hooks" && (
        <ToolPanel>
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">Hook library</h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  155 opening lines from the bundle. Copy one, or use it on the selected day to replace that post&apos;s
                  hook.
                </p>
              </div>
              <CopyButton
                value={HOOK_LIBRARY.map((item) => `${item.number}. ${item.text}`).join("\n")}
                label="Copy all hooks"
              />
            </div>

            <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="min-w-[220px] flex-1">
                <Input
                  label="Search hooks"
                  type="search"
                  placeholder="Try: caption, offer, weekly plan"
                  value={hookQuery}
                  onChange={(event) => setHookQuery(event.target.value)}
                />
              </div>
              <p className="pb-3 text-[12px] text-slate-500">
                Selected day: <strong>Day {selectedPost.day}</strong> — {selectedPost.hook}
              </p>
            </div>

            {hookNotice && <SuccessNote text={hookNotice} />}

            {filteredHooks.length === 0 ? (
              <p className="rounded-xl border border-slate-200 bg-white p-5 text-center text-sm text-slate-600">
                No hooks match your search.
              </p>
            ) : (
              <ol className="max-h-[560px] space-y-1.5 overflow-y-auto pr-1">
                {filteredHooks.map((item) => (
                  <li
                    key={item.number}
                    className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2"
                  >
                    <span className="w-8 shrink-0 text-[11px] font-semibold text-slate-400">
                      {String(item.number).padStart(3, "0")}
                    </span>
                    <span className="min-w-0 flex-1 text-[13px] leading-5 text-slate-800">{item.text}</span>
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        className="rounded-full border border-slate-200 px-3 py-1.5 text-[12px] font-medium text-slate-700 transition hover:border-brand-300 hover:text-brand-700"
                        onClick={() => useHook(item.text)}
                      >
                        Use on Day {selectedPost.day}
                      </button>
                      <CopyButton value={item.text} label="Copy" />
                    </div>
                  </li>
                ))}
              </ol>
            )}
            <Hint>
              A swapped hook saves as an edit on Day {selectedPost.day}. Use &ldquo;Reset to original&rdquo; in the
              planner to undo it.
            </Hint>
          </div>
        </ToolPanel>
      )}

      {tab === "visuals" && (
        <ToolPanel>
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">Visual prompts</h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  50 image prompts from the bundle. Copy one into your image tool, then add your own text in a design
                  editor.
                </p>
              </div>
              <CopyButton value={PROMPT_LIBRARY.map((item) => `${item.number}. ${item.text}`).join("\n\n")} label="Copy all prompts" />
            </div>

            <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
              <Input
                label="Search visual prompts"
                type="search"
                placeholder="Try: audience, support, comparison"
                value={promptQuery}
                onChange={(event) => setPromptQuery(event.target.value)}
              />
              <Select
                label="Shape"
                options={[
                  { value: "all", label: "All shapes" },
                  { value: "Square 1:1", label: "Square 1:1" },
                  { value: "Vertical 9:16", label: "Vertical 9:16" },
                ]}
                value={promptShape}
                onChange={(event) => setPromptShape(event.target.value)}
              />
            </div>

            <p className="text-[12px] text-slate-500">{filteredPrompts.length} of 50 prompts match</p>

            {filteredPrompts.length === 0 ? (
              <p className="rounded-xl border border-slate-200 bg-white p-5 text-center text-sm text-slate-600">
                No visual prompts match your search.
              </p>
            ) : (
              <ul className="space-y-2">
                {filteredPrompts.map((item) => (
                  <li key={item.number} className="rounded-xl border border-slate-200 bg-white p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-[12px] font-semibold text-slate-700">
                        <Wand2 className="h-3.5 w-3.5 text-brand-600" /> Prompt {String(item.number).padStart(2, "0")}
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          {item.shape}
                        </span>
                      </span>
                      <CopyButton value={item.text} label="Copy prompt" />
                    </div>
                    <p className="mt-2 text-[13px] leading-6 text-slate-700">{item.text}</p>
                  </li>
                ))}
              </ul>
            )}
            <Hint>
              These prompts ask for images with no text or logos. Add your headline later so you can keep it readable
              and on-brand.
            </Hint>
          </div>
        </ToolPanel>
      )}

      {tab === "launch" && (
        <ToolPanel>
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">28-day launch plan</h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  A simple four-week routine: set up, teach, start conversations, then make a clear offer and review.
                </p>
              </div>
              <CopyButton value={launchToText(active.launch)} label="Copy launch plan" />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[12px] text-slate-500">
                <span>{launchStats.done} of {launchStats.total} days done</span>
                <span>{Math.round((launchStats.done / launchStats.total) * 100)}%</span>
              </div>
              <ProgressBar value={launchStats.done} total={launchStats.total} />
            </div>

            <div className="space-y-4">
              {[1, 2, 3, 4].map((week) => {
                const days = SMC_LAUNCH_DAYS.filter((item) => item.week === week);
                const weekTitle = days[0]?.weekTitle ?? "";
                return (
                  <section key={week} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Week {week}: {weekTitle}
                    </h3>
                    <div className="mt-3 space-y-1.5">
                      {days.map((item) => {
                        const checked = active.launch[String(item.day)] === true;
                        return (
                          <CheckRow
                            key={item.day}
                            checked={checked}
                            onChange={() => update((current) => ({ ...current, launch: toggleLaunchDay(current.launch, item.day) }))}
                            label={
                              <span>
                                <span className={`font-medium ${checked ? "text-slate-400 line-through" : "text-slate-800"}`}>
                                  Day {item.day}: {item.title}
                                </span>
                                <span className="mt-0.5 block text-[12px] leading-5 text-slate-500">{item.guidance}</span>
                              </span>
                            }
                          />
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>

            <Hint>
              Tick a day when the step is done. For best results, publish on one or two platforms first, reply to
              comments, and review real numbers each week.
            </Hint>
          </div>
        </ToolPanel>
      )}

      {tab === "brand" && (
        <ToolPanel>
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">Brand kit</h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  Add your business details once. The planner then replaces placeholders in posts and adds your
                  hashtags. Your own edits always stay as you wrote them.
                </p>
              </div>
              <CopyButton value={brandKitToText(active.brand)} label="Copy brand kit" />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {BRAND_KIT_FIELDS.map((field) => (
                <Input
                  key={field.key}
                  id={`smc-brand-${field.key}`}
                  label={field.label}
                  placeholder={field.placeholder}
                  hint={field.hint}
                  maxLength={field.max}
                  value={active.brand[field.key]}
                  onChange={(event) =>
                    update((current) => setBrandField(current, field.key as keyof BrandKit, event.target.value))
                  }
                />
              ))}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <p className="flex items-center gap-2 text-[12px] font-semibold text-slate-700">
                <Hash className="h-3.5 w-3.5 text-brand-600" /> Preview
              </p>
              <p className="mt-2 text-[13px] leading-6 text-slate-700">
                {applyBrandTokens(
                  "New: [PRODUCT/SERVICE] for [AUDIENCE]. Order here: [LINK]. From [BUSINESS NAME].",
                  active.brand
                )}
              </p>
              <p className="mt-1 text-[12px] text-slate-500">
                Blank fields keep their [TOKEN] so you can see what is still needed.
              </p>
            </div>

            <Hint>
              Your brand kit saves in this browser with your edits. Clear [LINK] and other placeholders before you
              publish, and check every price, date and claim.
            </Hint>
          </div>
        </ToolPanel>
      )}

      <section
        aria-label="Next steps on TryTools"
        className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-3"
      >
        <Link
          href="/tools/entrepreneur-os"
          className="rounded-xl border border-slate-200 bg-white p-3.5 transition hover:border-brand-300 hover:shadow-sm"
        >
          <span className="block text-[13px] font-semibold text-slate-900">The Entrepreneur OS</span>
          <span className="mt-1 block text-[12px] leading-5 text-slate-500">
            Write your brand brief, review drafts and follow a 30-day business plan.
          </span>
          <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600">
            Open The Entrepreneur OS <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </Link>
        <Link
          href="/tools/social-media-image-maker"
          className="rounded-xl border border-slate-200 bg-white p-3.5 transition hover:border-brand-300 hover:shadow-sm"
        >
          <span className="block text-[13px] font-semibold text-slate-900">Social Media Image Maker</span>
          <span className="mt-1 block text-[12px] leading-5 text-slate-500">
            Turn a visual prompt into a square or vertical post image.
          </span>
          <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600">
            Open the image maker <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </Link>
        <Link
          href="/tools/product-description-generator"
          className="rounded-xl border border-slate-200 bg-white p-3.5 transition hover:border-brand-300 hover:shadow-sm"
        >
          <span className="block text-[13px] font-semibold text-slate-900">Product Description Generator</span>
          <span className="mt-1 block text-[12px] leading-5 text-slate-500">
            Write matching product copy for your offer.
          </span>
          <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600">
            Open the description generator <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </Link>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <Hint>
          Social Media Content Machine · saved in this browser · {editedCount}/{SMC_POST_COUNT} posts edited ·{" "}
          {active.favorites.length} favorites · {active.posted.length} posted · {launchStats.done}/{launchStats.total}{" "}
          launch days
        </Hint>
        <Hint>Start date: {formatPostDate(active.startDate)}</Hint>
      </div>
    </div>
  );
}
