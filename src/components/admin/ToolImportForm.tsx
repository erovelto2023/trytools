"use client";

import { useState } from "react";
import { Check, ClipboardCheck, Copy, Loader2, TriangleAlert } from "lucide-react";

type ImportRow = {
  slug: string;
  name: string;
  description: string;
  about: string;
  category: string;
  icon: string;
  keywords: string[];
  popular?: boolean;
};

type ImportError = { line: number; message: string };

type Report = {
  rows: ImportRow[];
  errors: ImportError[];
  duplicates: string[];
};

const JSON_EXAMPLE = `[
  {
    "name": "Markdown Table Maker",
    "description": "Turn a list of rows into a clean Markdown table.",
    "about": "Paste rows separated by commas or tabs and get a Markdown table you can drop into a README.",
    "category": "Text",
    "icon": "Table",
    "keywords": ["markdown table", "table generator", "readme"],
    "popular": false
  }
]`;

const CSV_EXAMPLE = `slug,name,description,about,category,icon,keywords,popular
markdown-table-maker,Markdown Table Maker,Turn rows into a Markdown table.,Paste rows and get a table for your README.,Text,Table,"markdown table, table generator, readme",false`;

function toSnippet(rows: ImportRow[]): string {
  return rows
    .map((row) => {
      const lines = [
        "  {",
        `    slug: ${JSON.stringify(row.slug)},`,
        `    name: ${JSON.stringify(row.name)},`,
        `    description: ${JSON.stringify(row.description)},`,
        `    about: ${JSON.stringify(row.about)},`,
        `    category: ${JSON.stringify(row.category)},`,
        `    icon: ${JSON.stringify(row.icon)},`,
        `    keywords: [${row.keywords.map((keyword) => JSON.stringify(keyword)).join(", ")}],`,
      ];
      if (row.popular) lines.push("    popular: true,");
      lines.push("  },");
      return lines.join("\n");
    })
    .join("\n");
}

export default function ToolImportForm() {
  const [format, setFormat] = useState<"json" | "csv">("json");
  const [text, setText] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  async function check() {
    setLoading(true);
    setError("");
    setCopied(false);

    try {
      const response = await fetch("/api/admin/tools/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format, text }),
      });
      const data = await response.json();

      if (!response.ok) {
        setReport(null);
        setError(data.error ?? "Could not check the rows.");
        return;
      }

      setReport(data as Report);
    } catch {
      setReport(null);
      setError("Network error while checking the rows. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copySnippet() {
    if (!report || report.rows.length === 0) return;
    try {
      await navigator.clipboard.writeText(toSnippet(report.rows));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy. Select the code and copy it by hand.");
    }
  }

  const snippet = report && report.rows.length > 0 ? toSnippet(report.rows) : "";

  return (
    <div className="mt-6 space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            {(["json", "csv"] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setFormat(value)}
                className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
                  format === value
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {value.toUpperCase()}
              </button>
            ))}
          </div>
          <p className="text-[12px] text-slate-500">
            Slugs are made from the name. Existing slugs are reported as duplicates.
          </p>
        </div>

        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={14}
          spellCheck={false}
          placeholder={format === "json" ? JSON_EXAMPLE : CSV_EXAMPLE}
          className="mt-4 w-full resize-y rounded-xl border border-slate-200 bg-white p-4 font-mono text-[12.5px] leading-6 text-slate-800 outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
        />

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={check} disabled={loading} className="btn-primary">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ClipboardCheck className="h-4 w-4" />}
            {loading ? "Checking…" : "Check rows"}
          </button>
          <button
            type="button"
            onClick={() => {
              setText("");
              setReport(null);
              setError("");
            }}
            className="btn-secondary"
          >
            Clear
          </button>
        </div>

        <details className="mt-4 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3">
          <summary className="cursor-pointer text-[12px] font-medium text-slate-600">
            Show the expected format
          </summary>
          <div className="mt-3 space-y-3">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">JSON</p>
              <pre className="mt-1.5 overflow-x-auto rounded-lg bg-white p-3 text-[11.5px] leading-5 text-slate-700">
                {JSON_EXAMPLE}
              </pre>
            </div>
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">CSV</p>
              <pre className="mt-1.5 overflow-x-auto rounded-lg bg-white p-3 text-[11.5px] leading-5 text-slate-700">
                {CSV_EXAMPLE}
              </pre>
              <p className="mt-1.5 text-[11px] text-slate-400">
                The header row is required. Put commas inside quotes. The slug column is optional.
              </p>
            </div>
          </div>
        </details>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {report && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
              <p className="text-[11px] font-semibold tracking-wider text-emerald-700 uppercase">Ready</p>
              <p className="mt-1 text-2xl font-semibold text-emerald-800">{report.rows.length}</p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
              <p className="text-[11px] font-semibold tracking-wider text-amber-700 uppercase">Errors</p>
              <p className="mt-1 text-2xl font-semibold text-amber-800">{report.errors.length}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Duplicates</p>
              <p className="mt-1 text-2xl font-semibold text-slate-800">{report.duplicates.length}</p>
            </div>
          </div>

          {report.errors.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-white p-4">
              <p className="text-[11px] font-semibold tracking-wider text-amber-700 uppercase">
                Rows to fix
              </p>
              <ul className="mt-2 space-y-1.5">
                {report.errors.map((item, index) => (
                  <li key={`${item.line}-${index}`} className="text-[12.5px] leading-5 text-slate-600">
                    <span className="font-medium text-slate-800">Line {item.line}:</span> {item.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {report.duplicates.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Slugs already in use
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {report.duplicates.map((slug) => (
                  <span
                    key={slug}
                    className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[11px] text-slate-600"
                  >
                    {slug}
                  </span>
                ))}
              </div>
            </div>
          )}

          {report.rows.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Paste into src/lib/tools.ts
                </p>
                <button type="button" onClick={copySnippet} className="btn-secondary !py-1.5 !text-[12px]">
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy code"}
                </button>
              </div>
              <pre className="mt-3 max-h-96 overflow-auto rounded-xl bg-slate-950 p-4 text-[11.5px] leading-5 text-slate-100">
                {snippet}
              </pre>
              <p className="mt-2 text-[11px] leading-5 text-slate-400">
                Add the entries to the tools array, then add the tool component to the registry in
                src/components/tools/ToolRunner.tsx.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
