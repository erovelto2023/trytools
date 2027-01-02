"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  Download,
  Edit,
  ExternalLink,
  FileText,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import type { GlossaryTermDoc } from "@/lib/glossary-models";

export type GlossaryTermRow = GlossaryTermDoc & { _id?: string };

export type GlossaryGapRow = {
  _id: string;
  query: string;
  searchCount: number;
  lastSearchedAt: string;
  status: "pending" | "created" | "dismissed";
  createdTermSlug?: string;
};

const TEXT_FIELDS = [
  "term",
  "slug",
  "category",
  "subCategory",
  "entityType",
  "skillRequired",
  "startupCost",
  "timeToFirstDollar",
  "authorOrReviewer",
  "platformPreference",
  "niche",
  "shortDefinition",
  "definition",
  "aeoSummary",
  "whyItMatters",
  "expandedExplanation",
  "articleTitle",
  "articleContent",
  "videoUrl",
  "imagePrompt",
  "productPrompt",
  "socialPrompt",
  "howItWorks",
  "howItMakesMoney",
  "bestFor",
  "whoUsesIt",
  "useCases",
  "commonPractices",
  "realExamples",
  "beginnerExplanation",
  "advancedPerspective",
  "origin",
  "traditionalMeaning",
  "modernUsage",
  "misconceptions",
  "commonMistakes",
  "benefits",
  "warningsOrNotes",
  "metaTitle",
  "metaDescription",
  "sources",
  "parentTermSlug",
] as const;

const LIST_FIELDS = [
  "keywordPhrases",
  "toolSlugs",
  "dealSlugs",
  "tags",
  "keywords",
  "synonyms",
  "gettingStartedChecklist",
  "takeaways",
  "relatedTermIds",
  "childTermSlugs",
] as const;

type FormState = Record<string, string> & {
  faqs: string;
  status: string;
  contentLevel: string;
  lowPhysicalEffort: string;
  isFeatured: string;
};

function splitList(value: string | undefined): string[] {
  return String(value || "")
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

const BLOCK_FIELDS = ["moneyIdeas", "productIdeas", "trainingSteps", "videos", "aiPrompts"] as const;

export type SlugOption = { slug: string; name: string };

/* One item per line: Title | Description */
function parsePairLines(value: string | undefined): { title: string; description: string }[] {
  return String(value || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [title, ...rest] = line.split("|");
      return { title: (title || "").trim(), description: rest.join("|").trim() };
    })
    .filter((item) => item.title || item.description);
}

/* One item per line: Title | Format | Price | Description */
function parseProductLines(
  value: string | undefined
): { title: string; format: string; price: string; description: string }[] {
  return String(value || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split("|").map((part) => part.trim());
      return {
        title: parts[0] || "",
        format: parts[1] || "",
        price: parts[2] || "",
        description: parts.slice(3).join(" | ").trim(),
      };
    })
    .filter((item) => item.title || item.description);
}

/* One item per line: Title | URL | Source */
function parseVideoLines(value: string | undefined): { title: string; url: string; source: string }[] {
  return String(value || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split("|").map((part) => part.trim());
      const single = parts.length === 1 && /^https?:\/\//i.test(parts[0]);
      const title = single ? "" : parts[0] || "";
      const url = single ? parts[0] : parts[1] || "";
      return {
        title: title || url,
        url,
        source: single ? "" : parts.slice(2).join(" | ").trim(),
      };
    })
    .filter((item) => item.url);
}

/* One block per prompt: title on the first line, then the prompt. Put --- between prompts. */
function parsePromptBlocks(value: string | undefined): { title: string; prompt: string }[] {
  return String(value || "")
    .split(/\n\s*-{3,}\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const lines = block.split("\n");
      if (lines.length <= 1) return { title: "", prompt: block.trim() };
      return { title: (lines[0] || "").trim(), prompt: lines.slice(1).join("\n").trim() };
    })
    .filter((item) => item.prompt);
}

function formatPromptBlocks(value: unknown): string {
  return (Array.isArray(value) ? value : [])
    .map((item: unknown) => {
      if (!item) return "";
      if (typeof item === "string") return item.trim();
      const record = item as { title?: unknown; prompt?: unknown };
      const title = String(record.title || "").trim();
      const prompt = String(record.prompt || "").trim();
      return title ? `${title}\n${prompt}` : prompt;
    })
    .filter(Boolean)
    .join("\n---\n");
}

function emptyForm(): FormState {
  const form: Record<string, string> = {};
  for (const field of TEXT_FIELDS) form[field] = "";
  for (const field of LIST_FIELDS) form[field] = "";
  for (const field of BLOCK_FIELDS) form[field] = "";
  return {
    ...form,
    faqs: "",
    status: "Published",
    contentLevel: "Beginner",
    skillRequired: "Beginner",
    startupCost: "$0",
    authorOrReviewer: "TryTools Editorial Team",
    category: "General",
    lowPhysicalEffort: "",
    isFeatured: "",
  };
}

function termToForm(term: GlossaryTermRow): FormState {
  const form = emptyForm();
  for (const field of TEXT_FIELDS) {
    form[field] = String((term[field] as unknown) ?? "");
  }
  for (const field of LIST_FIELDS) {
    const value = term[field] as unknown;
    form[field] = Array.isArray(value) ? value.join("\n") : String(value ?? "");
  }
  form.faqs = (term.faqs || [])
    .map((faq) => `${faq?.question || ""} | ${faq?.answer || ""}`)
    .join("\n");
  const list = (value: unknown) => (Array.isArray(value) ? value : []);
  form.moneyIdeas = list(term.moneyIdeas)
    .map((idea: { title?: string; description?: string }) => `${idea?.title || ""} | ${idea?.description || ""}`)
    .join("\n");
  form.productIdeas = list(term.productIdeas)
    .map(
      (idea: { title?: string; format?: string; price?: string; description?: string }) =>
        `${idea?.title || ""} | ${idea?.format || ""} | ${idea?.price || ""} | ${idea?.description || ""}`
    )
    .join("\n");
  form.trainingSteps = list(term.trainingSteps)
    .map((step: { title?: string; description?: string }) => `${step?.title || ""} | ${step?.description || ""}`)
    .join("\n");
  form.videos = list(term.videos)
    .map(
      (video: { title?: string; url?: string; source?: string }) =>
        `${video?.title || ""} | ${video?.url || ""} | ${video?.source || ""}`
    )
    .join("\n");
  form.aiPrompts = formatPromptBlocks(term.aiPrompts);
  form.status = term.status || "Published";
  form.contentLevel = term.contentLevel || "Beginner";
  form.skillRequired = term.skillRequired || "Beginner";
  form.startupCost = term.startupCost || "$0";
  form.authorOrReviewer = term.authorOrReviewer || "TryTools Editorial Team";
  form.lowPhysicalEffort = term.lowPhysicalEffort ? "1" : "";
  form.isFeatured = term.isFeatured ? "1" : "";
  return form;
}

function formToPayload(form: FormState): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const field of TEXT_FIELDS) payload[field] = form[field] || "";
  for (const field of LIST_FIELDS) payload[field] = splitList(form[field]);
  payload.faqs = form.faqs
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [question, ...rest] = line.split("|");
      return { question: (question || "").trim(), answer: rest.join("|").trim() };
    })
    .filter((faq) => faq.question && faq.answer);
  payload.moneyIdeas = parsePairLines(form.moneyIdeas);
  payload.productIdeas = parseProductLines(form.productIdeas);
  payload.trainingSteps = parsePairLines(form.trainingSteps);
  payload.videos = parseVideoLines(form.videos);
  payload.aiPrompts = parsePromptBlocks(form.aiPrompts);
  payload.status = form.status;
  payload.contentLevel = form.contentLevel;
  payload.lowPhysicalEffort = Boolean(form.lowPhysicalEffort);
  payload.isFeatured = Boolean(form.isFeatured);
  return payload;
}

/* Parse plain JSON, a ```json code fence, or one term per line: Term | Category | Short | Definition. */
function parseImportText(raw: string): Record<string, unknown>[] {
  const text = raw.trim();
  if (!text) return [];

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const jsonText = (fenced ? fenced[1] : text).trim();
  if (jsonText.startsWith("[") || jsonText.startsWith("{")) {
    const parsed = JSON.parse(jsonText);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    return list.filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === "object" && Boolean((item as Record<string, unknown>).term)
    );
  }

  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [term, category, shortDefinition, definition, tags] = line
        .split("|")
        .map((part) => part.trim());
      return {
        term,
        category: category || "General",
        shortDefinition: shortDefinition || "",
        definition: definition || shortDefinition || "",
        tags: tags ? splitList(tags) : [],
        status: "Published",
      };
    })
    .filter((item) => Boolean(item.term));
}

function csvCell(value: unknown): string {
  const text = Array.isArray(value) ? value.join("; ") : String(value ?? "");
  return `"${text.replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
}

function downloadFile(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

const PAGE_SIZE = 20;

export default function GlossaryManager({
  initialTerms,
  initialGaps,
  toolOptions = [],
  dealOptions = [],
}: {
  initialTerms: GlossaryTermRow[];
  initialGaps: GlossaryGapRow[];
  toolOptions?: SlugOption[];
  dealOptions?: SlugOption[];
  categories: string[];
}) {
  const [terms, setTerms] = useState<GlossaryTermRow[]>(initialTerms);
  const [gaps, setGaps] = useState<GlossaryGapRow[]>(initialGaps);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [editing, setEditing] = useState<GlossaryTermRow | null>(null);
  const [prefillTerm, setPrefillTerm] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [gapsOpen, setGapsOpen] = useState(false);
  const [brokenTerms, setBrokenTerms] = useState<{ id: string; term: string; reason: string }[]>([]);
  const autoOpened = useRef(false);

  const categories = useMemo(
    () => [...new Set(terms.map((term) => term.category || "General"))].sort(),
    [terms]
  );

  const refresh = async () => {
    try {
      const res = await fetch("/api/admin/glossary", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not reload.");
      setTerms(data.terms || []);
      setGaps(data.gaps || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reload the list.");
    }
  };

  /* Open a term from a link such as /admin/glossary?edit=<id>. */
  useEffect(() => {
    if (autoOpened.current) return;
    autoOpened.current = true;
    const editId = new URLSearchParams(window.location.search).get("edit");
    if (!editId) return;
    const term = terms.find((item) => item.id === editId);
    if (term) {
      setEditing(term);
      setFormOpen(true);
    }
  }, [terms]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return terms.filter((term) => {
      const matchesQuery =
        !q ||
        term.term.toLowerCase().includes(q) ||
        (term.shortDefinition || "").toLowerCase().includes(q) ||
        (term.category || "").toLowerCase().includes(q);
      const matchesCategory = categoryFilter === "all" || (term.category || "General") === categoryFilter;
      const matchesStatus = statusFilter === "all" || (term.status || "Published") === statusFilter;
      return matchesQuery && matchesCategory && matchesStatus;
    });
  }, [terms, query, categoryFilter, statusFilter]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const stats = useMemo(() => {
    const published = terms.filter((term) => (term.status || "Published") === "Published").length;
    const drafts = terms.length - published;
    const views = terms.reduce((sum, term) => sum + (term.views || 0), 0);
    const pendingGaps = gaps.filter((gap) => gap.status === "pending").length;
    return { published, drafts, views, pendingGaps };
  }, [terms, gaps]);

  const allOnPageSelected =
    pageItems.length > 0 && pageItems.every((term) => selected.has(term.id));

  const toggleSelected = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const togglePage = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) pageItems.forEach((term) => next.delete(term.id));
      else pageItems.forEach((term) => next.add(term.id));
      return next;
    });
  };

  const startCreate = (prefill = "") => {
    setEditing(null);
    setPrefillTerm(prefill);
    setFormOpen(true);
    setError("");
    setNotice("");
  };

  const openEdit = (term: GlossaryTermRow) => {
    setEditing(term);
    setPrefillTerm("");
    setFormOpen(true);
    setError("");
    setNotice("");
  };

  const deleteTerm = async (term: GlossaryTermRow) => {
    if (!window.confirm(`Delete "${term.term}"? This cannot be undone.`)) return;
    setBusy(`delete-${term.id}`);
    setError("");
    try {
      const res = await fetch(`/api/admin/glossary/${encodeURIComponent(term.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed.");
      setNotice(`Deleted "${term.term}".`);
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(term.id);
        return next;
      });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setBusy("");
    }
  };

  const deleteSelected = async () => {
    if (selected.size === 0) return;
    if (!window.confirm(`Delete ${selected.size} selected terms? This cannot be undone.`)) return;
    setBusy("bulk-delete");
    setError("");
    try {
      const res = await fetch("/api/admin/glossary/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", ids: Array.from(selected) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed.");
      setNotice(`Deleted ${data.removed} terms.`);
      setSelected(new Set());
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setBusy("");
    }
  };

  const runMaintenance = async (action: string, buttonKey: string) => {
    setBusy(buttonKey);
    setError("");
    setNotice("");
    setBrokenTerms([]);
    try {
      const res = await fetch("/api/admin/glossary/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed.");
      setNotice(
        data.message ||
          (action === "seed"
            ? `Seed done. Added ${data.added} terms, skipped ${data.skipped}.`
            : "Done.")
      );
      if (Array.isArray(data.brokenTerms)) setBrokenTerms(data.brokenTerms);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy("");
    }
  };

  const updateGap = async (gap: GlossaryGapRow, action: "gap-status" | "gap-delete", status?: string) => {
    setBusy(`${action}-${gap._id}`);
    try {
      const res = await fetch("/api/admin/glossary/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id: gap._id, status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy("");
    }
  };

  const exportJson = () => {
    downloadFile(
      `trytools-glossary-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(terms, null, 2),
      "application/json"
    );
  };

  const exportCsv = () => {
    const columns: (keyof GlossaryTermRow)[] = [
      "id",
      "term",
      "slug",
      "category",
      "subCategory",
      "contentLevel",
      "status",
      "shortDefinition",
      "definition",
      "aeoSummary",
      "tags",
      "keywords",
      "views",
    ];
    const header = columns.join(",");
    const rows = terms.map((term) => columns.map((column) => csvCell(term[column])).join(","));
    downloadFile(
      `trytools-glossary-${new Date().toISOString().slice(0, 10)}.csv`,
      [header, ...rows].join("\n"),
      "text/csv"
    );
  };

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Terms</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{terms.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Published</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.published}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Drafts</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.drafts}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Views</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.views}</p>
        </div>
      </div>

      {notice && (
        <div className="mt-4 flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {notice}
        </div>
      )}
      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {error}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button onClick={() => startCreate()} className="btn-primary">
          <Plus className="h-4 w-4" aria-hidden="true" /> New term
        </button>
        <button onClick={() => setImportOpen(true)} className="btn-secondary">
          <Upload className="h-4 w-4" aria-hidden="true" /> Import
        </button>
        <button onClick={exportJson} className="btn-secondary">
          <Download className="h-4 w-4" aria-hidden="true" /> Export JSON
        </button>
        <button onClick={exportCsv} className="btn-secondary">
          <Download className="h-4 w-4" aria-hidden="true" /> Export CSV
        </button>
        <button
          onClick={() => setGapsOpen((value) => !value)}
          className="btn-secondary"
        >
          <Search className="h-4 w-4" aria-hidden="true" /> Missing searches ({stats.pendingGaps})
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          onClick={() => runMaintenance("seed", "seed")}
          disabled={busy === "seed"}
          className="btn-secondary !py-2 text-[12px]"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          {busy === "seed" ? "Seeding..." : "Seed starter terms"}
        </button>
        <button
          onClick={() => runMaintenance("remove-duplicates", "dupes")}
          disabled={busy === "dupes"}
          className="btn-secondary !py-2 text-[12px]"
        >
          Remove duplicates
        </button>
        <button
          onClick={() => runMaintenance("scrub-urls", "scrub")}
          disabled={busy === "scrub"}
          className="btn-secondary !py-2 text-[12px]"
        >
          Clean empty links
        </button>
        <button
          onClick={() => runMaintenance("backfill-prompts", "prompts")}
          disabled={busy === "prompts"}
          className="btn-secondary !py-2 text-[12px]"
        >
          Add AI prompts
        </button>
        <button
          onClick={() => runMaintenance("normalize", "normalize")}
          disabled={busy === "normalize"}
          className="btn-secondary !py-2 text-[12px]"
        >
          Normalize data
        </button>
        <button
          onClick={() => runMaintenance("verify-videos", "videos")}
          disabled={busy === "videos"}
          className="btn-secondary !py-2 text-[12px]"
        >
          <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
          {busy === "videos" ? "Checking..." : "Check video links"}
        </button>
      </div>

      {brokenTerms.length > 0 && (
        <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
          <p className="font-semibold">Possibly broken video links</p>
          <ul className="mt-1 list-disc pl-5">
            {brokenTerms.map((item) => (
              <li key={item.id}>
                {item.term}: {item.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {gapsOpen && (
        <div className="card mt-4 p-5">
          <h2 className="text-sm font-semibold text-slate-900">Searches with no results</h2>
          <p className="mt-1 text-xs text-slate-500">
            These searches came from the public glossary. Add the term or dismiss the row.
          </p>
          {gaps.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No missing searches yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {gaps.map((gap) => (
                <li key={gap._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <span className="text-sm font-medium text-slate-800">{gap.query}</span>
                    <span className="ml-2 text-xs text-slate-400">
                      {gap.searchCount} {gap.searchCount === 1 ? "search" : "searches"} · {gap.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        startCreate(gap.query);
                        void updateGap(gap, "gap-status", "created");
                      }}
                      className="chip hover:border-brand-300 hover:text-brand-700"
                    >
                      Create term
                    </button>
                    {gap.status !== "dismissed" && (
                      <button
                        onClick={() => updateGap(gap, "gap-status", "dismissed")}
                        className="chip hover:border-slate-300"
                      >
                        Dismiss
                      </button>
                    )}
                    <button
                      onClick={() => updateGap(gap, "gap-delete")}
                      aria-label={`Delete search gap ${gap.query}`}
                      className="text-slate-300 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_170px_150px_auto] sm:items-end">
        <div>
          <label className="label" htmlFor="glossary-admin-search">
            Search
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="glossary-admin-search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Term, category or meaning..."
              className="field !pl-10"
            />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="glossary-admin-category">
            Category
          </label>
          <select
            id="glossary-admin-category"
            value={categoryFilter}
            onChange={(event) => {
              setCategoryFilter(event.target.value);
              setPage(1);
            }}
            className="field"
          >
            <option value="all">All</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="glossary-admin-status">
            Status
          </label>
          <select
            id="glossary-admin-status"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
            className="field"
          >
            <option value="all">All</option>
            <option value="Published">Published</option>
            <option value="Reviewed">Reviewed</option>
            <option value="Draft">Draft</option>
          </select>
        </div>
        <button
          onClick={() => void refresh()}
          disabled={busy === "refresh"}
          className="btn-secondary !py-2.5"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> Reload
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          Showing <strong className="text-slate-800">{filtered.length}</strong> of {terms.length} terms
        </span>
        {selected.size > 0 && (
          <button
            onClick={deleteSelected}
            disabled={busy === "bulk-delete"}
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete {selected.size} selected
          </button>
        )}
      </div>

      <div className="card mt-3 overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-slate-100 text-[11px] tracking-wider text-slate-500 uppercase">
            <tr>
              <th className="w-10 px-4 py-3">
                <input
                  type="checkbox"
                  checked={allOnPageSelected}
                  onChange={togglePage}
                  aria-label="Select all terms on this page"
                />
              </th>
              <th className="px-3 py-3">Term</th>
              <th className="px-3 py-3">Category</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3 text-right">Views</th>
              <th className="px-3 py-3">Updated</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pageItems.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                  No terms match these filters.
                </td>
              </tr>
            ) : (
              pageItems.map((term) => (
                <tr key={term.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selected.has(term.id)}
                      onChange={() => toggleSelected(term.id)}
                      aria-label={`Select ${term.term}`}
                    />
                  </td>
                  <td className="max-w-[320px] px-3 py-3">
                    <button
                      onClick={() => openEdit(term)}
                      className="block truncate text-left font-semibold text-slate-900 hover:text-brand-700"
                    >
                      {term.term}
                    </button>
                    <span className="block truncate text-xs text-slate-400">/glossary/{term.slug}</span>
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-600">{term.category || "General"}</td>
                  <td className="px-3 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        (term.status || "Published") === "Published"
                          ? "bg-emerald-50 text-emerald-700"
                          : (term.status || "Published") === "Draft"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {term.status || "Published"}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right text-xs text-slate-600">{term.views || 0}</td>
                  <td className="px-3 py-3 text-xs text-slate-500">
                    {term.updatedAt
                      ? new Date(term.updatedAt).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/glossary/${term.slug}`}
                        target="_blank"
                        aria-label={`Open ${term.term}`}
                        className="text-slate-400 hover:text-brand-700"
                      >
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </Link>
                      <button
                        onClick={() => openEdit(term)}
                        aria-label={`Edit ${term.term}`}
                        className="text-slate-400 hover:text-brand-700"
                      >
                        <Edit className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        onClick={() => deleteTerm(term)}
                        disabled={busy === `delete-${term.id}`}
                        aria-label={`Delete ${term.term}`}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((value) => Math.max(value - 1, 1))}
            disabled={page === 1}
            className="btn-secondary !py-2 text-[13px]"
          >
            Previous
          </button>
          <span className="chip">
            {page} / {totalPages}
          </span>
          <button
            onClick={() => setPage((value) => Math.min(value + 1, totalPages))}
            disabled={page === totalPages}
            className="btn-secondary !py-2 text-[13px]"
          >
            Next
          </button>
        </div>
      )}

      {formOpen && (
        <GlossaryFormPanel
          term={editing}
          prefillTerm={prefillTerm}
          toolOptions={toolOptions}
          dealOptions={dealOptions}
          onClose={() => setFormOpen(false)}
          onSaved={async (message) => {
            setFormOpen(false);
            setNotice(message);
            await refresh();
          }}
        />
      )}

      {importOpen && (
        <ImportPanel
          onClose={() => setImportOpen(false)}
          onImported={async (message) => {
            setImportOpen(false);
            setNotice(message);
            await refresh();
          }}
        />
      )}
    </div>
  );
}

function SlugPicker({
  id,
  label,
  hint,
  options,
  value,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  options: SlugOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  const [search, setSearch] = useState("");
  const chosen = useMemo(() => splitList(value), [value]);
  const names = useMemo(() => {
    const map = new Map<string, string>();
    for (const option of options) map.set(option.slug, option.name);
    return map;
  }, [options]);
  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    const picked = new Set(chosen);
    return options
      .filter((option) => !picked.has(option.slug))
      .filter((option) => !q || option.name.toLowerCase().includes(q) || option.slug.includes(q))
      .slice(0, 30);
  }, [options, chosen, search]);

  const add = (slug: string) => onChange([...chosen, slug].join("\n"));
  const remove = (slug: string) => onChange(chosen.filter((item) => item !== slug).join("\n"));

  return (
    <div>
      <label className="label" htmlFor={`glossary-${id}`}>
        {label}
      </label>
      {chosen.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {chosen.map((slug) => (
            <span
              key={slug}
              className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-medium text-brand-700 ring-1 ring-brand-100 ring-inset"
            >
              {names.get(slug) || slug}
              <button
                type="button"
                onClick={() => remove(slug)}
                aria-label={`Remove ${names.get(slug) || slug}`}
                className="text-brand-400 hover:text-rose-600"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}
      <input
        id={`glossary-${id}`}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search by name or slug..."
        className="field"
      />
      <div className="mt-2 max-h-40 overflow-y-auto rounded-xl border border-slate-200">
        {matches.length === 0 ? (
          <p className="px-3 py-2 text-xs text-slate-400">
            {options.length === 0 ? "No options yet." : "No more matches."}
          </p>
        ) : (
          matches.map((option) => (
            <button
              type="button"
              key={option.slug}
              onClick={() => add(option.slug)}
              className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50"
            >
              <span className="truncate">{option.name}</span>
              <span className="truncate font-mono text-[10px] text-slate-400">{option.slug}</span>
            </button>
          ))
        )}
      </div>
      {hint && <p className="mt-1 text-[11px] text-slate-400">{hint}</p>}
    </div>
  );
}

function PanelShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 sm:p-8">
      <div className="w-full max-w-3xl rounded-3xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-700">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

function GlossaryFormPanel({
  term,
  prefillTerm = "",
  toolOptions = [],
  dealOptions = [],
  onClose,
  onSaved,
}: {
  term: GlossaryTermRow | null;
  prefillTerm?: string;
  toolOptions?: SlugOption[];
  dealOptions?: SlugOption[];
  onClose: () => void;
  onSaved: (message: string) => void | Promise<void>;
}) {
  const [form, setForm] = useState<FormState>(() => {
    if (term) return termToForm(term);
    const blank = emptyForm();
    if (prefillTerm) {
      blank.term = prefillTerm;
      blank.definition = `Definition of ${prefillTerm} coming soon.`;
      blank.shortDefinition = `Learn what ${prefillTerm} means.`;
    }
    return blank;
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (field: string, value: string) => setForm((prev) => ({ ...prev, [field]: value }));

  const save = async () => {
    if (!form.term.trim()) {
      setError("Term name is required.");
      return;
    }
    if (!form.definition.trim()) {
      setError("Definition is required.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = formToPayload(form);
      const res = await fetch(
        term ? `/api/admin/glossary/${encodeURIComponent(term.id)}` : "/api/admin/glossary",
        {
          method: term ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(term ? { ...payload, id: term.id } : payload),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save the term.");
      await onSaved(term ? `Saved "${form.term}".` : `Created "${form.term}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the term.");
    } finally {
      setSaving(false);
    }
  };

  const input = (field: string, label: string, placeholder = "") => (
    <div>
      <label className="label" htmlFor={`glossary-${field}`}>
        {label}
      </label>
      <input
        id={field === "term" ? "glossary-term-name" : `glossary-${field}`}
        value={form[field] || ""}
        onChange={(event) => set(field, event.target.value)}
        placeholder={placeholder}
        className="field"
      />
    </div>
  );

  const textarea = (field: string, label: string, rows = 3, hint?: string) => (
    <div>
      <label className="label" htmlFor={`glossary-${field}`}>
        {label}
      </label>
      <textarea
        id={`glossary-${field}`}
        value={form[field] || ""}
        onChange={(event) => set(field, event.target.value)}
        rows={rows}
        className="field"
      />
      {hint && <p className="mt-1 text-[11px] text-slate-400">{hint}</p>}
    </div>
  );

  return (
    <PanelShell title={term ? `Edit: ${term.term}` : "New glossary term"} onClose={onClose}>
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {error}
        </div>
      )}

      <div className="space-y-5">
        <section>
          <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Core</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {input("term", "Term name", "Value Ladder")}
            {input("slug", "Slug", "Leave empty to make it from the name")}
            {input("category", "Category", "Marketing Strategies")}
            {input("subCategory", "Sub category")}
            {input("entityType", "Entity type", "Core Concept")}
            {input("niche", "Niche")}
            <div>
              <label className="label" htmlFor="glossary-status">
                Status
              </label>
              <select
                id="glossary-status"
                value={form.status}
                onChange={(event) => set("status", event.target.value)}
                className="field"
              >
                <option value="Published">Published</option>
                <option value="Reviewed">Reviewed</option>
                <option value="Draft">Draft</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="glossary-contentLevel">
                Reading level
              </label>
              <select
                id="glossary-contentLevel"
                value={form.contentLevel}
                onChange={(event) => set("contentLevel", event.target.value)}
                className="field"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="glossary-skillRequired">
                Skill required
              </label>
              <select
                id="glossary-skillRequired"
                value={form.skillRequired}
                onChange={(event) => set("skillRequired", event.target.value)}
                className="field"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="glossary-startupCost">
                Startup cost
              </label>
              <select
                id="glossary-startupCost"
                value={form.startupCost}
                onChange={(event) => set("startupCost", event.target.value)}
                className="field"
              >
                <option value="$0">$0</option>
                <option value="<$100">&lt;$100</option>
                <option value="$100+">$100+</option>
              </select>
            </div>
            {input("timeToFirstDollar", "Time to get started", "1-3 months")}
            {input("platformPreference", "Tools and places")}
            {input("authorOrReviewer", "Author or reviewer")}
            {input("sources", "Sources")}
          </div>
          <div className="mt-3 flex flex-wrap gap-5 text-sm text-slate-700">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean(form.lowPhysicalEffort)}
                onChange={(event) => set("lowPhysicalEffort", event.target.checked ? "1" : "")}
              />
              Low physical effort
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean(form.isFeatured)}
                onChange={(event) => set("isFeatured", event.target.checked ? "1" : "")}
              />
              Featured
            </label>
          </div>
        </section>

        <section>
          <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Definitions
          </h3>
          <div className="mt-3 space-y-3">
            {textarea("shortDefinition", "Short definition (one line)", 2)}
            {textarea("definition", "Full definition (markdown is fine)", 6)}
            {textarea("aeoSummary", "Direct answer for search and AI (about 50 words)", 3)}
            {textarea("whyItMatters", "Why it matters", 2)}
            {textarea("expandedExplanation", "Deeper explanation", 3)}
          </div>
        </section>

        <section>
          <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Practical use
          </h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {textarea("howItWorks", "How it works", 2)}
            {textarea("howItMakesMoney", "How it makes money", 2)}
            {textarea("bestFor", "Best for", 2)}
            {textarea("whoUsesIt", "Who uses it", 2)}
            {textarea("useCases", "Use cases", 2)}
            {textarea("commonPractices", "Common practices", 2)}
            {textarea("realExamples", "Real examples", 2)}
            {textarea("beginnerExplanation", "In simple words", 2)}
            {textarea("advancedPerspective", "For advanced readers", 2)}
            {textarea("origin", "Origin", 2)}
            {textarea("traditionalMeaning", "Old meaning", 2)}
            {textarea("modernUsage", "Modern use", 2)}
            {textarea("misconceptions", "Misconceptions", 2)}
            {textarea("commonMistakes", "Common mistakes", 2)}
            {textarea("benefits", "Benefits", 2)}
            {textarea("warningsOrNotes", "Warnings or notes", 2)}
          </div>
        </section>

        <section>
          <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Lists and links
          </h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {textarea("tags", "Tags", 2, "One per line or comma separated.")}
            {textarea("keywords", "Keywords", 2, "One per line or comma separated.")}
            {textarea("synonyms", "Synonyms", 2, "One per line.")}
            {textarea("relatedTermIds", "Related term ids", 2, "One id or slug per line.")}
            {textarea("gettingStartedChecklist", "Getting started checklist", 3, "One step per line.")}
            {textarea("takeaways", "Key points", 3, "One point per line.")}
            {input("parentTermSlug", "Parent term slug")}
            {textarea("childTermSlugs", "Child term slugs", 2, "One slug per line.")}
          </div>
          <div className="mt-3">
            {textarea("faqs", "FAQs", 3, "One per line: Question | Answer")}
          </div>
        </section>

        <section>
          <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Keyword page blocks
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            These blocks fill the extra sections on the public keyword page.
          </p>
          <div className="mt-3 space-y-3">
            {textarea("keywordPhrases", "Keyword phrases people search", 3, "One per line or comma separated.")}
            {textarea("moneyIdeas", "Ways to make money", 4, "One per line: Title | Description")}
            {textarea("productIdeas", "Product ideas to create", 4, "One per line: Title | Format | Price | Description")}
            {textarea("trainingSteps", "Mini training steps", 4, "One per line in order: Step title | What to do")}
            {textarea(
              "videos",
              "Videos to watch",
              3,
              "One per line: Title | URL | Source (source is optional). Use a full https:// link."
            )}
            {textarea(
              "aiPrompts",
              "Custom AI prompts",
              6,
              "One block per prompt. Put the title on the first line, then the prompt. Put --- on its own line between prompts."
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <SlugPicker
                id="toolSlugs"
                label="Tools on TryTools (picked)"
                hint="These tools show on this page. When no tools are picked, tools match by keyword."
                options={toolOptions}
                value={form.toolSlugs || ""}
                onChange={(value) => set("toolSlugs", value)}
              />
              <SlugPicker
                id="dealSlugs"
                label="Deals and products (picked)"
                hint="These deals show on this page. When no deals are picked, deals match by keyword."
                options={dealOptions}
                value={form.dealSlugs || ""}
                onChange={(value) => set("dealSlugs", value)}
              />
            </div>
          </div>
        </section>

        <section>
          <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Article, media and SEO
          </h3>
          <div className="mt-3 space-y-3">
            {input("articleTitle", "Article title")}
            {textarea("articleContent", "Article content (markdown is fine)", 5)}
            {input("videoUrl", "Video link", "https://youtu.be/...")}
            {textarea("imagePrompt", "AI image prompt", 2)}
            {textarea("productPrompt", "AI product prompt", 2)}
            {textarea("socialPrompt", "AI social prompt", 2)}
            <div className="grid gap-3 sm:grid-cols-2">
              {input("metaTitle", "Meta title")}
              {input("metaDescription", "Meta description")}
            </div>
          </div>
        </section>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
        <button onClick={onClose} className="btn-secondary">
          Cancel
        </button>
        <button onClick={save} disabled={saving} className="btn-primary">
          <FileText className="h-4 w-4" aria-hidden="true" />
          {saving ? "Saving..." : term ? "Save changes" : "Create term"}
        </button>
      </div>
    </PanelShell>
  );
}

function ImportPanel({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: (message: string) => void | Promise<void>;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const [skipped, setSkipped] = useState<string[]>([]);

  const runImport = async () => {
    setError("");
    setResult("");
    setSkipped([]);
    let parsed: Record<string, unknown>[] = [];
    try {
      parsed = parseImportText(text);
    } catch {
      setError("The text is not valid JSON. Check the format and try again.");
      return;
    }
    if (parsed.length === 0) {
      setError("No terms found in the text.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/glossary/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "import", terms: parsed }),
      });
      const data = await res.json();
      if (!res.ok && !data.count) throw new Error(data.error || "Import failed.");
      if (data.error) setError(data.error);
      setSkipped(Array.isArray(data.skipped) ? data.skipped : []);
      setResult(`Added ${data.count || 0} terms.`);
      if (data.count > 0) {
        await onImported(`Imported ${data.count} terms.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <PanelShell title="Import glossary terms" onClose={onClose}>
      <p className="text-sm leading-6 text-slate-600">
        Paste a JSON array of terms, or one term per line in this format:
      </p>
      <pre className="mt-2 overflow-x-auto rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
        Term name | Category | Short definition | Full definition | tag1, tag2
      </pre>
      <p className="mt-2 text-xs text-slate-500">
        A term that already exists (same name) is skipped, so you can import the same list again.
      </p>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={10}
        placeholder='[{"term":"Value Ladder","category":"Marketing Strategies","shortDefinition":"...","definition":"..."}]'
        className="field mt-4 font-mono text-xs"
      />
      {error && (
        <div className="mt-3 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {error}
        </div>
      )}
      {result && (
        <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {result}
        </div>
      )}
      {skipped.length > 0 && (
        <div className="mt-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
          <p className="font-semibold">Skipped rows</p>
          <ul className="mt-1 list-disc pl-5">
            {skipped.slice(0, 12).map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
        <button onClick={onClose} className="btn-secondary">
          Close
        </button>
        <button onClick={runImport} disabled={busy || !text.trim()} className="btn-primary">
          <Upload className="h-4 w-4" aria-hidden="true" /> {busy ? "Importing..." : "Import terms"}
        </button>
      </div>
    </PanelShell>
  );
}
