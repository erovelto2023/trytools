"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Download, FileText, Loader2, Save, Upload, X } from "lucide-react";
import {
  downloadTextFile,
  MAX_LIST_WORD_LENGTH,
  MAX_UPLOAD_BYTES,
  MAX_WORD_LIST_ENTRIES,
  MIN_LIST_WORD_LENGTH,
  slugifyFile,
  validateList,
} from "@/lib/word-guess/parse";
import { newListId, readList, writeList } from "@/lib/word-guess/storage";
import type { WordList } from "@/lib/word-guess/types";

const LENGTHS = Array.from(
  { length: MAX_LIST_WORD_LENGTH - MIN_LIST_WORD_LENGTH + 1 },
  (_, index) => MIN_LIST_WORD_LENGTH + index
);

export default function ListEditor({ listId }: { listId?: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [source, setSource] = useState("");
  const [format, setFormat] = useState<"txt" | "csv">("txt");
  const [column, setColumn] = useState(0);
  const [hasHeader, setHasHeader] = useState(false);
  const [lengthFilter, setLengthFilter] = useState<number | "any">("any");
  const [removed, setRemoved] = useState<string[]>([]);
  const [reviewed, setReviewed] = useState(false);
  const [fileName, setFileName] = useState("");
  const [fileError, setFileError] = useState("");
  const [loading, setLoading] = useState(Boolean(listId));
  const [missing, setMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [createdAt, setCreatedAt] = useState<number | null>(null);
  const [archived, setArchived] = useState(false);

  useEffect(() => {
    if (!listId) return;
    let cancelled = false;
    readList(listId)
      .then((found: WordList | null) => {
        if (cancelled) return;
        if (!found) {
          setMissing(true);
          return;
        }
        setTitle(found.title);
        setDescription(found.description ?? "");
        setSource(found.words.join("\n"));
        setCreatedAt(found.createdAt);
        setArchived(Boolean(found.archived));
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : "The list could not be read.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [listId]);

  useEffect(() => {
    setReviewed(false);
  }, [source, format, column, hasHeader, lengthFilter]);

  useEffect(() => {
    setRemoved([]);
  }, [source, format, column, hasHeader]);

  const validation = useMemo(
    () =>
      validateList({
        text: source,
        format,
        column,
        hasHeader,
        lengths: lengthFilter === "any" ? null : [lengthFilter],
        removed,
      }),
    [source, format, column, hasHeader, lengthFilter, removed]
  );

  const accepted = validation.accepted;
  const canSave =
    reviewed &&
    title.trim().length > 0 &&
    accepted.length > 0 &&
    !validation.overLimit &&
    !validation.tooLong &&
    !saving;

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setFileError("");
    const dot = file.name.lastIndexOf(".");
    const extension = dot >= 0 ? file.name.slice(dot).toLowerCase() : "";
    if (extension !== ".txt" && extension !== ".csv") {
      setFileError("Choose a .txt or .csv file. Other file types are not accepted.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setFileError("That file is larger than 1 MB. Use a smaller file.");
      return;
    }

    try {
      const text = await file.text();
      if (text.includes("\u0000")) {
        setFileError("That file is not plain text. Choose a text or CSV file.");
        return;
      }
      setSource(text);
      setFormat(extension === ".csv" ? "csv" : "txt");
      setFileName(file.name);
      setColumn(0);
      setRemoved([]);
    } catch {
      setFileError("The file could not be read. Try another file.");
    }
  }

  function removeWord(word: string) {
    setRemoved((current) => [...current, word]);
    setReviewed(false);
  }

  function restoreWord(word: string) {
    setRemoved((current) => current.filter((item) => item !== word));
    setReviewed(false);
  }

  function template() {
    if (format === "csv") {
      downloadTextFile("word-list-template.csv", "word\nAPPLE\nBREAD\nCHAIR\n", "text/csv");
    } else {
      downloadTextFile("word-list-template.txt", "APPLE\nBREAD\nCHAIR\nDANCE\n");
    }
  }

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setError("");
    try {
      const now = Date.now();
      const list: WordList = {
        id: listId ?? newListId(),
        title: title.trim(),
        description: description.trim(),
        words: accepted,
        createdAt: createdAt ?? now,
        updatedAt: now,
        ...(archived ? { archived: true } : {}),
      };
      await writeList(list);
      router.push("/word-guess/lists");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? `${caught.message} Download the accepted words before you leave.`
          : "The list could not be saved."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <p className="inline-flex items-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Reading the list…
      </p>
    );
  }

  if (missing) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm font-semibold text-slate-800">This list was not found.</p>
        <p className="mt-1.5 text-[12.5px] text-slate-500">
          It may have been deleted, or it was saved in another browser.
        </p>
        <Link href="/word-guess/lists" className="btn-primary mt-4">
          Back to my lists
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-[10.5px] font-semibold tracking-[0.18em] text-brand-600 uppercase">
        {listId ? "Edit list" : "Create or import"}
      </p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
        {listId ? "Edit your word list" : "Make a word list"}
      </h1>
      <p className="mt-2 max-w-2xl text-[13px] leading-6 text-slate-600">
        Paste words, type them, or import a .txt or .csv file. You will see every accepted and
        rejected entry before anything is saved. Files are read in your browser and never uploaded.
      </p>

      <div className="mt-6 grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="label">List title</span>
            <input
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                setReviewed(false);
              }}
              maxLength={80}
              placeholder="Friday night words"
              className="field"
            />
          </label>
          <label className="block">
            <span className="label">Description (optional)</span>
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={160}
              placeholder="A short note about this list"
              className="field"
            />
          </label>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="label !mb-1">Words</span>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-700">
                  <input
                    type="radio"
                    name="format"
                    checked={format === "txt"}
                    onChange={() => setFormat("txt")}
                  />
                  Paste or text
                </label>
                <label className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-700">
                  <input
                    type="radio"
                    name="format"
                    checked={format === "csv"}
                    onChange={() => setFormat("csv")}
                  />
                  CSV column
                </label>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="btn-secondary !px-3 !py-1.5 cursor-pointer text-[12px]">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" /> Import file
                <input
                  type="file"
                  accept=".txt,.csv,text/plain,text/csv"
                  onChange={onFile}
                  className="sr-only"
                />
              </label>
              <button type="button" onClick={template} className="btn-secondary !px-3 !py-1.5 text-[12px]">
                <Download className="h-3.5 w-3.5" aria-hidden="true" /> Template
              </button>
            </div>
          </div>

          {fileName && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-[11.5px] text-slate-500">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" /> {fileName}
            </p>
          )}
          {fileError && (
            <p role="alert" className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-800">
              {fileError}
            </p>
          )}

          <textarea
            value={source}
            onChange={(event) => setSource(event.target.value)}
            rows={8}
            spellCheck={false}
            aria-describedby="parse-rule"
            placeholder={format === "csv" ? "word\nAPPLE\nBREAD" : "APPLE\nBREAD\nCHAIR"}
            className="field mt-3 resize-y font-mono text-[13px]"
          />
          <p id="parse-rule" className="mt-2 text-[11.5px] leading-5 text-slate-500">
            {format === "csv"
              ? "CSV is read as plain text. Choose one column below. Formulas are never run."
              : "Line breaks, commas, tabs and semicolons separate words. One word per entry."}{" "}
            A–Z letters only, {MIN_LIST_WORD_LENGTH}–{MAX_LIST_WORD_LENGTH} letters, up to{" "}
            {MAX_WORD_LIST_ENTRIES.toLocaleString()} words and 1 MB.
          </p>

          {format === "csv" && (
            <div className="mt-3 grid items-end gap-3 sm:grid-cols-2">
              {validation.columnCount > 1 && (
                <label className="block">
                  <span className="label">Word column</span>
                  <select
                    value={Math.min(column, validation.columnCount - 1)}
                    onChange={(event) => setColumn(Number(event.target.value))}
                    className="field"
                  >
                    {Array.from({ length: validation.columnCount }, (_, index) => (
                      <option key={index} value={index}>
                        Column {index + 1}
                        {validation.headers[index] ? `: ${validation.headers[index]}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="inline-flex items-center gap-2 pb-2 text-[12px] font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={hasHeader}
                  onChange={(event) => setHasHeader(event.target.checked)}
                />
                First row is a header
              </label>
            </div>
          )}

          <label className="mt-3 block max-w-xs">
            <span className="label">Only keep words of one length</span>
            <select
              value={lengthFilter}
              onChange={(event) =>
                setLengthFilter(event.target.value === "any" ? "any" : Number(event.target.value))
              }
              className="field"
            >
              <option value="any">Any length</option>
              {LENGTHS.map((length) => (
                <option key={length} value={length}>
                  {length} letters
                </option>
              ))}
            </select>
          </label>
        </div>

        {(validation.tooLong || validation.overLimit) && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-[12.5px] leading-5 text-rose-800">
            <p className="inline-flex items-center gap-1.5 font-semibold">
              <AlertCircle className="h-4 w-4" aria-hidden="true" /> This list is too large.
            </p>
            <p className="mt-1">
              {validation.tooLong && "The text is over 1 MB. "}
              {validation.overLimit &&
                `Only the first ${MAX_WORD_LIST_ENTRIES.toLocaleString()} entries were checked. `}
              Remove some words or use a smaller file.
            </p>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Check before you save</h2>
            <p className="text-[11.5px] text-slate-500">Live result from the words above</p>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["Detected", validation.total],
              ["Keep", accepted.length],
              ["Duplicates", validation.duplicates.length],
              ["Rejected", validation.rejected.length],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg bg-slate-50 px-3 py-2">
                <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">{label}</p>
                <p className="mt-0.5 text-lg font-semibold text-slate-900">{value}</p>
              </div>
            ))}
          </div>

          <p className="mt-3 text-[11.5px] leading-5 text-slate-600">
            {accepted.length === 0
              ? "No words will be saved yet."
              : `Lengths in this list: ${Object.entries(validation.byLength)
                  .map(([length, count]) => `${length} letters (${count})`)
                  .join(", ")}.`}
          </p>
          {accepted.length === 1 && (
            <p className="mt-1 text-[11.5px] text-amber-700">
              One word works, but the answer is predictable. Two or more is better.
            </p>
          )}
          {accepted.length >= 2 && (
            <p className="mt-1 inline-flex items-center gap-1 text-[11.5px] text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Enough words for a random
              answer.
            </p>
          )}

          {validation.duplicates.length > 0 && (
            <details className="mt-3 text-[11.5px] text-slate-600">
              <summary className="cursor-pointer font-medium text-slate-700">
                Duplicates removed ({validation.duplicates.length})
              </summary>
              <p className="mt-1 leading-5 break-words">
                {validation.duplicates
                  .slice(0, 20)
                  .map((item) => `${item.raw} (line ${item.line})`)
                  .join(", ")}
                {validation.duplicates.length > 20 ? " …" : ""}
              </p>
            </details>
          )}

          {validation.rejected.length > 0 && (
            <details className="mt-2 text-[11.5px] text-slate-600" open>
              <summary className="cursor-pointer font-medium text-slate-700">
                Rejected entries ({validation.rejected.length})
              </summary>
              <ul className="mt-1 max-h-40 space-y-1 overflow-y-auto pr-1">
                {validation.rejected.slice(0, 30).map((item, index) => (
                  <li key={`${item.line}-${index}`} className="break-words">
                    <span className="font-mono text-slate-800">{item.raw}</span> · line {item.line} ·{" "}
                    {item.reason}
                  </li>
                ))}
              </ul>
              {validation.rejected.length > 30 && (
                <p className="mt-1">…and {validation.rejected.length - 30} more.</p>
              )}
            </details>
          )}

          {accepted.length > 0 && (
            <div className="mt-4">
              <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Accepted words ({accepted.length})
              </p>
              <div className="mt-2 flex max-h-56 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-slate-100 bg-slate-50/60 p-2">
                {accepted.slice(0, 400).map((word) => (
                  <span
                    key={word}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-[11px] text-slate-700"
                  >
                    {word}
                    <button
                      type="button"
                      onClick={() => removeWord(word)}
                      aria-label={`Remove ${word}`}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
                {accepted.length > 400 && (
                  <span className="px-1 py-1 text-[11px] text-slate-500">
                    …and {accepted.length - 400} more. They will save too.
                  </span>
                )}
              </div>
            </div>
          )}

          {removed.length > 0 && (
            <div className="mt-3">
              <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Removed by you ({removed.length})
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {removed.map((word) => (
                  <button
                    key={word}
                    type="button"
                    onClick={() => restoreWord(word)}
                    className="inline-flex items-center gap-1 rounded-md border border-dashed border-slate-300 px-2 py-1 font-mono text-[11px] text-slate-500 hover:border-brand-300 hover:text-brand-700"
                  >
                    {word} <span className="text-[10px]">restore</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {validation.rejected.length > 0 && (
            <p className="mt-3 text-[11px] leading-5 text-slate-500">
              Accented letters, spaces, numbers and punctuation are rejected, not changed. This
              keeps every round clean.
            </p>
          )}
        </div>

        <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-[12.5px] leading-5 text-slate-700">
          <input
            type="checkbox"
            checked={reviewed}
            onChange={(event) => setReviewed(event.target.checked)}
            className="mt-0.5"
          />
          I checked the accepted words and want to save this list. It will be stored in this browser
          only.
        </label>

        {error && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-800">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={save} disabled={!canSave} className="btn-primary">
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            {listId ? "Save changes" : "Save list"}
          </button>
          <Link href="/word-guess/lists" className="btn-secondary">
            Cancel
          </Link>
          <button
            type="button"
            onClick={() => {
              const name = slugifyFile(title || "word-list");
              downloadTextFile(`${name}.txt`, `${accepted.join("\n")}\n`);
            }}
            disabled={accepted.length === 0}
            className="btn-secondary"
          >
            <Download className="h-4 w-4" aria-hidden="true" /> Export accepted
          </button>
          {!canSave && accepted.length > 0 && (!title.trim() || !reviewed) && (
            <span className="text-[11.5px] text-slate-500">
              {!title.trim() ? "Add a list title to save." : "Tick the review box to save."}
            </span>
          )}
        </div>
        <p className="text-[11px] leading-5 text-slate-400">
          Anyone who uses this browser profile may see saved lists. Clearing browser data removes
          them, so export a copy if you want to keep it.
        </p>
      </div>
    </div>
  );
}
