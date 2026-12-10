"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight, Code2, Loader2, RotateCcw, Search } from "lucide-react";
import { CopyButton, ErrorNote, Input, Segmented, Select } from "@/components/tools/ui";
import { PLAN_IDS, plans, type PlanId } from "@/lib/plans";
import { lowestPlanFor } from "@/lib/tool-permissions";
import { isExportLimited, type ExportRule } from "@/lib/tool-exports";

export type ToolAccessRow = {
  slug: string;
  name: string;
  description: string;
  category: string;
  plans: PlanId[];
  defaultPlans: PlanId[];
  exports: ExportRule;
  defaultExports: ExportRule;
  overridden: boolean;
  exportOverridden: boolean;
};

type Filter = "all" | "not-free" | "disabled" | "overridden" | "saving-limited";
type Format = "html" | "markdown" | "link";

const PAGE_SIZE = 25;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "saving-limited", label: "Saving limited" },
  { value: "overridden", label: "Customised" },
  { value: "not-free", label: "Paid only" },
  { value: "disabled", label: "Off for everyone" },
];

/** Page numbers with gaps, e.g. 1 … 4 5 6 … 20. */
function pageItems(page: number, pageCount: number): (number | "gap")[] {
  const numbers = new Set<number>([1, pageCount]);
  for (let n = page - 1; n <= page + 1; n += 1) {
    if (n >= 1 && n <= pageCount) numbers.add(n);
  }

  const sorted = [...numbers].sort((a, b) => a - b);
  const items: (number | "gap")[] = [];

  sorted.forEach((n, index) => {
    const previous = sorted[index - 1];
    if (previous !== undefined && n - previous > 1) items.push("gap");
    items.push(n);
  });

  return items;
}

const PAGER_BASE =
  "inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-full border px-3 text-[12.5px] font-medium transition";

const PLAN_ON_STYLES: Record<PlanId, string> = {
  free: "bg-slate-900 text-white border-slate-900",
  pro: "bg-brand-600 text-white border-brand-600",
  premium: "bg-violet-600 text-white border-violet-600",
};

function promoUrl(siteUrl: string, slug: string): string {
  return `${siteUrl.replace(/\/+$/, "")}/tools/${slug}?utm_source=partner&utm_medium=referral&utm_campaign=tool-share`;
}

/** Wording that matches who can open the tool, so a paid tool is never called free. */
function promoLabel(row: ToolAccessRow): string {
  const required = lowestPlanFor(row.plans);
  if (required === null) return `Open ${row.name}`;
  if (required === "free") return `Try ${row.name} free`;
  return `Unlock ${row.name} with ${plans[required].name}`;
}

function promoText(row: ToolAccessRow, siteUrl: string, format: Format): string {
  const url = promoUrl(siteUrl, row.slug);

  if (format === "markdown") {
    return `[**${promoLabel(row)}** — ${row.description}](${url})`;
  }
  if (format === "link") {
    return url;
  }

  return `<a href="${url}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:8px;padding:12px 20px;border-radius:999px;background:#4f46e5;color:#ffffff;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;font-size:15px;font-weight:600;text-decoration:none">${promoLabel(row)} &rarr;</a>`;
}

export default function ToolAccessManager({
  initialRows,
  siteUrl,
}: {
  initialRows: ToolAccessRow[];
  siteUrl: string;
}) {
  const [rows, setRows] = useState(initialRows);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(1);
  const [savingSlug, setSavingSlug] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [promoSlug, setPromoSlug] = useState<string | null>(null);
  const [format, setFormat] = useState<Format>("html");

  const categories = useMemo(
    () => Array.from(new Set(initialRows.map((row) => row.category))).sort(),
    [initialRows]
  );

  const counts = useMemo(
    () => ({
      total: rows.length,
      free: rows.filter((row) => row.plans.includes("free")).length,
      paid: rows.filter((row) => row.plans.length > 0 && !row.plans.includes("free")).length,
      disabled: rows.filter((row) => row.plans.length === 0).length,
      limited: rows.filter((row) => isExportLimited(row.exports)).length,
      overridden: rows.filter((row) => row.overridden || row.exportOverridden).length,
    }),
    [rows]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    return rows.filter((row) => {
      if (category !== "all" && row.category !== category) return false;
      if (filter === "not-free" && row.plans.includes("free")) return false;
      if (filter === "disabled" && row.plans.length > 0) return false;
      if (filter === "overridden" && !row.overridden && !row.exportOverridden) return false;
      if (filter === "saving-limited" && !isExportLimited(row.exports)) return false;
      if (!q) return true;
      return `${row.name} ${row.slug} ${row.category} ${row.description}`.toLowerCase().includes(q);
    });
  }, [rows, query, category, filter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const start = (current - 1) * PAGE_SIZE;
  const shown = filtered.slice(start, start + PAGE_SIZE);

  async function persist(row: ToolAccessRow, nextPlans: PlanId[] | "reset") {
    const previous = row;
    setSavingSlug(row.slug);
    setError("");
    setMessage("");

    setRows((list) =>
      list.map((item) =>
        item.slug === row.slug
          ? {
              ...item,
              plans: nextPlans === "reset" ? item.defaultPlans : nextPlans,
              exports: nextPlans === "reset" ? item.defaultExports : item.exports,
              overridden: nextPlans !== "reset",
              exportOverridden: nextPlans === "reset" ? false : item.exportOverridden,
            }
          : item
      )
    );

    try {
      const response = await fetch("/api/admin/tools/access", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          nextPlans === "reset" ? { slug: row.slug, reset: true } : { slug: row.slug, plans: nextPlans }
        ),
      });
      const data = (await response.json().catch(() => ({}))) as { plans?: PlanId[] | null; error?: string };

      if (!response.ok) {
        setError(data.error ?? "Could not save this tool.");
        setRows((list) => list.map((item) => (item.slug === row.slug ? previous : item)));
        return;
      }

      setRows((list) =>
        list.map((item) =>
          item.slug === row.slug
            ? {
                ...item,
                plans: nextPlans === "reset" ? item.defaultPlans : (data.plans ?? (nextPlans as PlanId[])),
                exports: nextPlans === "reset" ? item.defaultExports : item.exports,
                overridden: nextPlans !== "reset",
                exportOverridden: nextPlans === "reset" ? false : item.exportOverridden,
              }
            : item
        )
      );
      setMessage(nextPlans === "reset" ? `${row.name} is back on its defaults.` : `${row.name} updated.`);
    } catch {
      setError("Network error while saving.");
      setRows((list) => list.map((item) => (item.slug === row.slug ? previous : item)));
    } finally {
      setSavingSlug(null);
    }
  }

  function togglePlan(row: ToolAccessRow, plan: PlanId) {
    const next = PLAN_IDS.filter((item) => item === plan || row.plans.includes(item));
    const without = row.plans.filter((item) => item !== plan);
    void persist(row, row.plans.includes(plan) ? without : next);
  }

  /** Turns saving on or off for guests or for Free members. Pro and Premium always save. */
  async function persistExports(row: ToolAccessRow, next: ExportRule) {
    const previous = row;
    setSavingSlug(row.slug);
    setError("");
    setMessage("");
    setRows((list) =>
      list.map((item) => (item.slug === row.slug ? { ...item, exports: next, exportOverridden: true } : item))
    );

    try {
      const response = await fetch("/api/admin/tools/access", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: row.slug, exports: next }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        exports?: ExportRule | null;
        error?: string;
      };

      if (!response.ok) {
        setError(data.error ?? "Could not save this rule.");
        setRows((list) => list.map((item) => (item.slug === row.slug ? previous : item)));
        return;
      }

      setRows((list) =>
        list.map((item) =>
          item.slug === row.slug
            ? { ...item, exports: data.exports ?? next, exportOverridden: true }
            : item
        )
      );
      setMessage(`${row.name}: saving rule updated.`);
    } catch {
      setError("Network error while saving.");
      setRows((list) => list.map((item) => (item.slug === row.slug ? previous : item)));
    } finally {
      setSavingSlug(null);
    }
  }

  return (
    <div className="mt-6 space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: "All tools", value: counts.total },
          { label: "Open to free members", value: counts.free },
          { label: "Paid only", value: counts.paid },
          { label: "Off for everyone", value: counts.disabled },
          { label: "Saving limited", value: counts.limited },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">{stat.label}</p>
            <p className="mt-1 text-xl font-semibold tracking-tight text-slate-900">{stat.value}</p>
          </div>
        ))}
      </div>

      {error && <ErrorNote message={error} />}
      {message && <p className="text-[11px] font-medium text-emerald-600">{message}</p>}

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
          <Input
            aria-label="Search tools"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search by name, slug or category"
            className="pl-9"
          />
        </div>
        <Select
          aria-label="Category"
          value={category}
          onChange={(event) => {
            setCategory(event.target.value);
            setPage(1);
          }}
          options={[{ value: "all", label: "All categories" }, ...categories.map((name) => ({ value: name, label: name }))]}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((item) => {
          const active = filter === item.value;
          const count =
            item.value === "saving-limited"
              ? counts.limited
              : item.value === "overridden"
                ? counts.overridden
                : item.value === "not-free"
                  ? counts.paid
                  : item.value === "disabled"
                    ? counts.disabled
                    : counts.total;

          return (
            <button
              key={item.value}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setFilter(item.value);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition ${
                active
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              {item.label}
              <span className={active ? "text-white/70" : "text-slate-400"}>{count}</span>
            </button>
          );
        })}
      </div>

      <p className="text-[11px] leading-5 text-slate-400">
        Toggles apply to the tool page immediately. Opening and saving are separate: a tool can stay free
        to try while saving is limited. &ldquo;No account&rdquo; controls guests, &ldquo;Free account&rdquo;
        controls signed-in Free members; Pro and Premium always save. {counts.overridden} tool
        {counts.overridden === 1 ? "" : "s"} customised. Admins always keep access.
      </p>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[940px] text-left">
          <thead className="bg-slate-50/70 text-[10px] tracking-wider text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Tool</th>
              <th className="px-3 py-2.5 font-semibold">Category</th>
              <th className="px-3 py-2.5 font-semibold">Who can open it</th>
              <th className="px-3 py-2.5 font-semibold">Can save PDF / image</th>
              <th className="px-3 py-2.5 text-right font-semibold">Share</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map((row) => (
              <Fragment key={row.slug}>
                <tr className={row.plans.length === 0 ? "bg-amber-50/40" : undefined}>
                  <td className="px-4 py-2.5">
                    <Link href={`/tools/${row.slug}`} target="_blank" rel="noreferrer" className="group inline-flex items-center gap-1">
                      <span className="text-[12.5px] font-medium text-slate-800 group-hover:text-brand-600">{row.name}</span>
                      <ArrowUpRight className="h-3 w-3 text-slate-300 group-hover:text-brand-500" />
                    </Link>
                    <p className="font-mono text-[10.5px] text-slate-400">{row.slug}</p>
                  </td>
                  <td className="px-3 py-2.5 text-[11.5px] text-slate-500">{row.category}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-1">
                      {PLAN_IDS.map((plan) => {
                        const active = row.plans.includes(plan);
                        return (
                          <button
                            key={plan}
                            type="button"
                            aria-pressed={active}
                            aria-label={`${plans[plan].name} can open ${row.name}`}
                            disabled={savingSlug === row.slug}
                            onClick={() => togglePlan(row, plan)}
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition disabled:opacity-60 ${
                              active
                                ? PLAN_ON_STYLES[plan]
                                : "border-slate-200 bg-white text-slate-400 hover:border-slate-300 hover:text-slate-600"
                            }`}
                          >
                            {plans[plan].name}
                          </button>
                        );
                      })}
                      {savingSlug === row.slug && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
                      {row.plans.length === 0 && (
                        <span className="text-[10px] font-semibold tracking-wide text-amber-700 uppercase">Off</span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-1">
                      {(
                        [
                          ["guest", "No account", "Guests without an account can save PDFs and images"],
                          ["free", "Free account", "Free members can save PDFs and images"],
                        ] as const
                      ).map(([key, label, title]) => {
                        const on = row.exports[key];
                        return (
                          <button
                            key={key}
                            type="button"
                            aria-pressed={on}
                            aria-label={`${title} — ${row.name}`}
                            title={title}
                            disabled={savingSlug === row.slug}
                            onClick={() => void persistExports(row, { ...row.exports, [key]: !on })}
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition disabled:opacity-60 ${
                              on
                                ? "border-emerald-600 bg-emerald-600 text-white"
                                : "border-slate-200 bg-white text-slate-400 hover:border-slate-300 hover:text-slate-600"
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                      {!row.exports.guest && !row.exports.free && (
                        <span className="text-[10px] font-semibold tracking-wide text-amber-700 uppercase">
                          Save off
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-1">
                      {(row.overridden || row.exportOverridden) && (
                        <button
                          type="button"
                          disabled={savingSlug === row.slug}
                          onClick={() => void persist(row, "reset")}
                          title="Reset access and saving to defaults"
                          aria-label={`Reset access for ${row.name}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPromoSlug(promoSlug === row.slug ? null : row.slug)}
                        aria-expanded={promoSlug === row.slug}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                      >
                        <Code2 className="h-3.5 w-3.5" /> Promo code
                      </button>
                    </div>
                  </td>
                </tr>

                {promoSlug === row.slug && (
                  <tr className="bg-slate-50/70">
                    <td colSpan={5} className="px-4 py-4">
                      <div className="rounded-xl border border-slate-200 bg-white p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-[12px] font-semibold text-slate-900">Promote “{row.name}”</p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              Paste this anywhere you can add HTML, Markdown or a link. It includes a UTM tag so clicks
                              from the placement are traceable.
                            </p>
                          </div>
                          <Segmented
                            value={format}
                            onChange={(value) => setFormat(value as Format)}
                            options={[
                              { value: "html", label: "HTML button" },
                              { value: "markdown", label: "Markdown" },
                              { value: "link", label: "Link" },
                            ]}
                          />
                        </div>

                        <pre className="mt-3 max-h-40 overflow-auto rounded-lg bg-slate-900 p-3 font-mono text-[11px] leading-5 break-all whitespace-pre-wrap text-slate-100">
                          {promoText(row, siteUrl, format)}
                        </pre>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <CopyButton value={promoText(row, siteUrl, format)} label="Copy snippet" />
                          <a
                            href={promoUrl(siteUrl, row.slug)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] font-medium text-slate-500 hover:text-brand-600"
                          >
                            Preview link →
                          </a>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>

        {shown.length === 0 && (
          <p className="px-4 py-10 text-center text-[12px] text-slate-500">No tools match those filters.</p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[11px] text-slate-500">
          {filtered.length === 0
            ? `0 of ${rows.length} tools`
            : `Showing ${start + 1}–${start + shown.length} of ${filtered.length} ${
                filtered.length === 1 ? "tool" : "tools"
              }`}
          {filtered.length !== rows.length && ` (filtered from ${rows.length})`}
        </p>

        {pageCount > 1 && (
          <nav aria-label="Tool pages" className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage(current - 1)}
              disabled={current === 1}
              className={`${PAGER_BASE} border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 disabled:text-slate-300 disabled:hover:border-slate-200`}
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </button>

            {pageItems(current, pageCount).map((item, index) =>
              item === "gap" ? (
                <span key={`gap-${index}`} className="px-1 text-[12.5px] text-slate-400">
                  …
                </span>
              ) : item === current ? (
                <span
                  key={item}
                  aria-current="page"
                  className={`${PAGER_BASE} border-brand-600 bg-brand-600 text-white`}
                >
                  {item}
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  aria-label={`Page ${item}`}
                  onClick={() => setPage(item)}
                  className={`${PAGER_BASE} border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900`}
                >
                  {item}
                </button>
              )
            )}

            <button
              type="button"
              onClick={() => setPage(current + 1)}
              disabled={current === pageCount}
              className={`${PAGER_BASE} border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 disabled:text-slate-300 disabled:hover:border-slate-200`}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
