"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Download, Search } from "lucide-react";
import { formatDate, formatDuration } from "@/lib/reel-signal/format";
import AddToProject, { type ProjectItemInput } from "./AddToProject";

export type GridColumn = {
  key: string;
  label: string;
  type?: "text" | "number" | "duration" | "date" | "link" | "image" | "project";
  align?: "left" | "right";
  /** Extra classes for the cell, for example a width cap. */
  className?: string;
  /** Set false for an actions column that has no sort value. */
  sortable?: boolean;
  /** Set false to keep a column out of the CSV file. */
  export?: boolean;
};

export type GridRow = Record<string, string | number>;

function cellText(column: GridColumn, row: GridRow): string {
  const value = row[column.key];
  if (column.type === "number") return Number(value ?? 0).toLocaleString("en");
  if (column.type === "duration") return formatDuration(Number(value ?? 0));
  if (column.type === "date") return formatDate(String(value ?? ""));
  return String(value ?? "");
}

function projectItem(row: GridRow): ProjectItemInput | null {
  try {
    const parsed = JSON.parse(String(row.projectPayload ?? "")) as ProjectItemInput;
    return parsed && typeof parsed === "object" && "kind" in parsed ? parsed : null;
  } catch {
    return null;
  }
}

function csvText(column: GridColumn, row: GridRow): string {
  const value = row[column.key];
  if (column.type === "date") return formatDate(String(value ?? ""));
  if (column.type === "duration") return formatDuration(Number(value ?? 0));
  return String(value ?? "");
}

export default function DataTable({
  columns,
  rows,
  csvName,
  filterPlaceholder = "Filter rows…",
  initialSort,
  initialDir = "desc",
  pageSize = 25,
  emptyText = "No rows.",
}: {
  columns: GridColumn[];
  rows: GridRow[];
  csvName: string;
  filterPlaceholder?: string;
  initialSort?: string;
  initialDir?: "asc" | "desc";
  pageSize?: number;
  emptyText?: string;
}) {
  const [sortKey, setSortKey] = useState(initialSort ?? columns[0]?.key ?? "");
  const [direction, setDirection] = useState<"asc" | "desc">(initialDir);
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const keyFor = (row: GridRow) => columns.map((column) => String(row[column.key] ?? "")).join("|");

  const filtered = useMemo(() => {
    const query = filter.trim().toLowerCase();
    if (!query) return rows;
    return rows.filter((row) =>
      columns.some((column) => String(row[column.key] ?? "").toLowerCase().includes(query))
    );
  }, [rows, columns, filter]);

  const sorted = useMemo(() => {
    const column = columns.find((entry) => entry.key === sortKey);
    const factor = direction === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (column?.type === "number" || column?.type === "duration") {
        return (Number(a[sortKey] ?? 0) - Number(b[sortKey] ?? 0)) * factor;
      }
      return (
        String(a[sortKey] ?? "").localeCompare(String(b[sortKey] ?? ""), undefined, {
          sensitivity: "base",
        }) * factor
      );
    });
  }, [filtered, sortKey, direction, columns]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const current = Math.min(page, pages - 1);
  const start = current * pageSize;
  const visible = sorted.slice(start, start + pageSize);
  const allVisibleSelected =
    visible.length > 0 && visible.every((row) => selected.has(keyFor(row)));

  function toggleSort(key: string) {
    setPage(0);
    if (key === sortKey) setDirection(direction === "asc" ? "desc" : "asc");
    else {
      setSortKey(key);
      setDirection("desc");
    }
  }

  function toggleRow(row: GridRow) {
    const key = keyFor(row);
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleVisible() {
    setSelected((previous) => {
      const next = new Set(previous);
      for (const row of visible) {
        const key = keyFor(row);
        if (allVisibleSelected) next.delete(key);
        else next.add(key);
      }
      return next;
    });
  }

  function download() {
    const source =
      selected.size > 0 ? sorted.filter((row) => selected.has(keyFor(row))) : sorted;

    const exported = columns.filter((column) => column.export !== false);
    const header = exported.map((column) => column.label);
    const body = source.map((row) => exported.map((column) => csvText(column, row)));
    const csv = [header, ...body]
      .map((cells) => cells.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
      .join("\r\n");

    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${csvName}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3">
        <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value);
              setPage(0);
            }}
            placeholder={filterPlaceholder}
            aria-label={filterPlaceholder}
            className="field h-9 pl-9 text-sm"
          />
        </div>
        <span className="text-xs text-slate-500">
          {filtered.length} {filtered.length === 1 ? "row" : "rows"}
        </span>
        <span className="flex-1" />
        <button
          type="button"
          onClick={download}
          disabled={sorted.length === 0}
          className="btn-secondary h-9 px-3 text-xs"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          CSV{selected.size > 0 ? ` (${selected.size})` : ""}
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-[13px]">
          <thead className="bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            <tr>
              <th scope="col" className="w-10 px-3 py-2.5">
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-brand-600"
                  checked={allVisibleSelected}
                  onChange={toggleVisible}
                  aria-label="Select all visible rows"
                />
              </th>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={
                    sortKey === column.key
                      ? direction === "asc"
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                  className={`px-3 py-2.5 whitespace-nowrap ${
                    column.align === "right" ? "text-right" : ""
                  }`}
                >
                  {column.sortable === false ? (
                    <span>{column.label}</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleSort(column.key)}
                      className={`inline-flex items-center gap-1 transition hover:text-slate-900 ${
                        column.align === "right" ? "flex-row-reverse" : ""
                      }`}
                    >
                      {column.label}
                      {sortKey === column.key &&
                        (direction === "asc" ? (
                          <ArrowUp className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <ArrowDown className="h-3 w-3" aria-hidden="true" />
                        ))}
                    </button>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visible.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} className="px-4 py-10 text-center text-sm text-slate-500">
                  {emptyText}
                </td>
              </tr>
            )}

            {visible.map((row, index) => {
              const key = keyFor(row);
              const checked = selected.has(key);
              return (
                <tr
                  key={`${key}-${start + index}`}
                  className={checked ? "bg-brand-50/60" : "transition hover:bg-slate-50"}
                >
                  <td className="px-3 py-2.5">
                    <input
                      type="checkbox"
                      className="h-3.5 w-3.5 accent-brand-600"
                      checked={checked}
                      onChange={() => toggleRow(row)}
                      aria-label={`Select row ${start + index + 1}`}
                    />
                  </td>
                  {columns.map((column) => {
                    const text = cellText(column, row);
                    const projectValue = column.type === "project" ? projectItem(row) : null;
                    const cell = column.className ? (
                      <span className={column.className} title={text}>
                        {text}
                      </span>
                    ) : (
                      text
                    );
                    return (
                      <td
                        key={column.key}
                        className={`px-3 py-2.5 ${
                          column.align === "right" ? "text-right whitespace-nowrap" : ""
                        } ${column.type === "date" ? "whitespace-nowrap" : ""}`}
                      >
                        {column.type === "project" ? (
                          projectValue ? <AddToProject item={projectValue} /> : null
                        ) : column.type === "image" ? (
                          text ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={text}
                              alt=""
                              loading="lazy"
                              className="h-9 w-16 rounded-md object-cover"
                            />
                          ) : (
                            <span className="text-slate-400">—</span>
                          )
                        ) : column.type === "link" ? (
                          <Link
                            href={String(row.href ?? "#")}
                            className="font-medium text-brand-700 hover:underline"
                          >
                            {cell}
                          </Link>
                        ) : (
                          cell
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-3 py-2 text-xs text-slate-500">
        <span>
          {sorted.length === 0
            ? "No rows"
            : `Showing ${start + 1}–${Math.min(start + pageSize, sorted.length)} of ${sorted.length}`}
          {selected.size > 0 && ` · ${selected.size} selected`}
        </span>
        <div className="flex items-center gap-2">
          <span>
            Page {current + 1} of {pages}
          </span>
          <button
            type="button"
            onClick={() => setPage(Math.max(0, current - 1))}
            disabled={current === 0}
            className="btn-secondary h-8 px-3 text-xs"
          >
            Prev
          </button>
          <button
            type="button"
            onClick={() => setPage(Math.min(pages - 1, current + 1))}
            disabled={current >= pages - 1}
            className="btn-secondary h-8 px-3 text-xs"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
