"use client";

import { useMemo, useState } from "react";
import { Info, MoonStar, Plus, Search, Trash2 } from "lucide-react";
import {
  DREAM_SYMBOLS,
  findSymbolsInText,
  searchSymbols,
  type DreamSymbol,
} from "@/lib/wellness/dream-symbols";
import { ErrorNote, Hint, Input, TextArea, ToolPanel } from "./ui";
import { dateLabel, newId, todayKey, useLocalValue } from "./wellness-shared";

type DreamEntry = {
  id: string;
  date: string;
  title: string;
  text: string;
  feelings: string;
  symbols: string[];
};

const STORAGE_KEY = "trytools-dream-journal";
const SUGGESTED = ["water", "falling", "flying", "teeth", "house", "snake"];

function parseEntries(raw: string | null): DreamEntry[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw) as unknown;
    if (!Array.isArray(value)) return [];
    return value.filter(
      (item): item is DreamEntry =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as DreamEntry).id === "string" &&
        typeof (item as DreamEntry).date === "string" &&
        typeof (item as DreamEntry).text === "string" &&
        Array.isArray((item as DreamEntry).symbols)
    );
  } catch {
    return [];
  }
}

export default function DreamJournal() {
  const [entries, setEntries] = useLocalValue<DreamEntry[]>(STORAGE_KEY, [], parseEntries);

  // New dream form
  const [date, setDate] = useState(() => todayKey());
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [feelings, setFeelings] = useState("");
  const [extra, setExtra] = useState("");
  const [formError, setFormError] = useState("");

  // Symbol finder
  const [query, setQuery] = useState("");

  const autoSymbols = useMemo(() => findSymbolsInText(text), [text]);
  const searchResults = useMemo(() => searchSymbols(query), [query]);
  const sorted = useMemo(
    () => [...entries].sort((a, b) => b.date.localeCompare(a.date)),
    [entries]
  );

  const symbolCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) {
      for (const label of entry.symbols) counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [entries]);
  const repeated = useMemo(() => symbolCounts.filter(([, count]) => count > 1), [symbolCounts]);

  function saveDream() {
    if (text.trim().length === 0) {
      setFormError("Write what happened in the dream first.");
      return;
    }
    if (!date) {
      setFormError("Pick the date of the dream.");
      return;
    }
    const manual = extra
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const symbols = Array.from(new Set([...autoSymbols.map((symbol) => symbol.label), ...manual]));
    const entry: DreamEntry = {
      id: newId(),
      date,
      title: title.trim(),
      text: text.trim(),
      feelings: feelings.trim(),
      symbols,
    };
    setEntries((current) => [...current, entry]);
    setTitle("");
    setText("");
    setFeelings("");
    setExtra("");
    setFormError("");
  }

  function removeEntry(id: string) {
    if (!window.confirm("Delete this dream? This cannot be undone.")) return;
    setEntries((current) => current.filter((entry) => entry.id !== id));
  }

  async function downloadJournal() {
    const { downloadTextPdf } = await import("@/lib/print/textPdf");
    const blocks: Parameters<typeof downloadTextPdf>[0] = [
      { kind: "title", text: "Dream journal" },
      {
        kind: "meta",
        text: `${entries.length} ${entries.length === 1 ? "dream" : "dreams"} · saved on this device`,
      },
    ];
    if (sorted.length === 0) {
      blocks.push({ kind: "paragraph", text: "No dreams written yet.", muted: true });
    }
    for (const entry of sorted) {
      blocks.push({ kind: "heading", text: `${dateLabel(entry.date, true)}${entry.title ? ` — ${entry.title}` : ""}` });
      blocks.push({ kind: "paragraph", text: entry.text });
      const metaParts: string[] = [];
      if (entry.feelings) metaParts.push(`Feelings: ${entry.feelings}`);
      if (entry.symbols.length) metaParts.push(`Symbols: ${entry.symbols.join(", ")}`);
      if (metaParts.length) blocks.push({ kind: "meta", text: metaParts.join("  ·  ") });
    }
    if (repeated.length > 0) {
      blocks.push({ kind: "heading", text: "Repeated symbols" });
      blocks.push({ kind: "list", items: repeated.map(([label, count]) => `${label} — ${count} dreams`) });
    }
    blocks.push({
      kind: "footer",
      text: "Dream symbols are ideas to reflect on, not fixed answers. Your dreams stay on this device.",
    });
    await downloadTextPdf(blocks, "dream-journal.pdf", "Dream journal");
  }

  function lookup(symbol: DreamSymbol | string) {
    setQuery(typeof symbol === "string" ? symbol : symbol.label);
  }

  return (
    <ToolPanel>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
          <MoonStar className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">
            Dream Journal &amp; Symbol Finder
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Write down a dream, see the symbols our dictionary spots in it, and find the ones that
            keep coming back.
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section>
          <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">New dream</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Input label="Date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            <Input
              label="Title (optional)"
              placeholder="e.g. House by the sea"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <div className="mt-3">
            <TextArea
              label="What happened in the dream?"
              rows={6}
              placeholder="I was walking along the sea when the water began to rise…"
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Input
              label="Feelings in the dream (optional)"
              placeholder="Calm, curious, uneasy"
              value={feelings}
              onChange={(event) => setFeelings(event.target.value)}
            />
            <Input
              label="Other symbols (optional)"
              placeholder="Comma separated"
              value={extra}
              onChange={(event) => setExtra(event.target.value)}
            />
          </div>

          {autoSymbols.length > 0 && (
            <div className="mt-3">
              <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Symbols found in your dream
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {autoSymbols.map((symbol) => (
                  <button
                    key={symbol.key}
                    type="button"
                    onClick={() => lookup(symbol)}
                    title="Show this symbol in the finder"
                    className="rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-100 ring-inset transition hover:bg-indigo-100"
                  >
                    {symbol.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {formError && (
            <div className="mt-3">
              <ErrorNote message={formError} />
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" className="btn-primary" onClick={saveDream}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Save dream
            </button>
            <button type="button" className="btn-secondary" onClick={() => void downloadJournal()}>
              Download journal PDF
            </button>
          </div>
        </section>

        <section>
          <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Symbol finder</h3>
          <div className="mt-3">
            <Input
              aria-label="Search dream symbols"
              placeholder="Search a symbol: water, falling, teeth…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>

          {query.trim().length >= 2 ? (
            searchResults.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {searchResults.slice(0, 8).map((symbol) => (
                  <li key={symbol.key} className="rounded-xl border border-slate-200 bg-white p-3.5">
                    <p className="text-[13px] font-semibold text-slate-900">{symbol.label}</p>
                    <p className="mt-1 text-[12.5px] leading-6 text-slate-600">{symbol.meaning}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[13px] text-slate-500">
                No match in the dictionary. Try water, falling, flying, teeth or house.
              </p>
            )
          ) : (
            <>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {SUGGESTED.map((word) => (
                  <button
                    key={word}
                    type="button"
                    onClick={() => setQuery(word)}
                    className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-200"
                  >
                    {word}
                  </button>
                ))}
              </div>
              {repeated.length > 0 && (
                <div className="mt-4">
                  <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Symbols that keep coming back
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {repeated.map(([label, count]) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setQuery(label)}
                        className="rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-100 ring-inset transition hover:bg-indigo-100"
                      >
                        {label} × {count}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          <p className="mt-3 text-[11px] leading-5 text-slate-400">
            The dictionary has {DREAM_SYMBOLS.length} common symbols with a question to reflect on.
            Meanings are ideas to explore, not fixed answers.
          </p>
        </section>
      </div>

      <section className="mt-7">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Your dreams</h3>
          {entries.length > 0 && (
            <button
              type="button"
              className="text-[12px] font-semibold text-indigo-600 hover:underline"
              onClick={() => void downloadJournal()}
            >
              Download all ({entries.length})
            </button>
          )}
        </div>
        {sorted.length === 0 ? (
          <p className="mt-2 text-[13px] text-slate-500">
            No dreams yet. Write one on the left and it will appear here.
          </p>
        ) : (
          <ul className="mt-2 grid gap-3 sm:grid-cols-2">
            {sorted.map((entry) => (
              <li key={entry.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium tracking-wide text-slate-500 uppercase">
                      {dateLabel(entry.date, true)}
                    </p>
                    <p className="mt-0.5 text-[13.5px] font-semibold text-slate-900">
                      {entry.title || "Untitled dream"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeEntry(entry.id)}
                    aria-label={`Delete dream from ${dateLabel(entry.date, true)}`}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <p className="mt-2 line-clamp-4 text-[12.5px] leading-6 whitespace-pre-wrap text-slate-600">
                  {entry.text}
                </p>
                {(entry.feelings || entry.symbols.length > 0) && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {entry.feelings && (
                      <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700 ring-1 ring-amber-100 ring-inset">
                        {entry.feelings}
                      </span>
                    )}
                    {entry.symbols.map((label) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => lookup(label)}
                        className="rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-100 ring-inset transition hover:bg-indigo-100"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-5 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-5 text-slate-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Dreams are personal. Use the symbol ideas and questions as a starting point for your own
          meaning. Try a word in the finder to see its entry.
        </span>
      </div>
      <div className="mt-2">
        <Hint>
          Your dreams stay on this device only. Nothing is sent to a server. Use the search box with
          the <Search className="inline h-3 w-3" aria-hidden="true" /> word list above.
        </Hint>
      </div>
    </ToolPanel>
  );
}
