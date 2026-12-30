"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, BookOpen, ChevronLeft, ChevronRight, Download, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { ErrorNote, Hint, Input, Segmented, Select, TextArea, Toggle, ToolPanel } from "./ui";
import CardSheetArt from "./cards/CardSheetArt";
import PagePreview from "./wordsearch/PagePreview";
import { BORDERS, FONTS, PAGE_PRESETS, PATTERNS, defaultDesign } from "@/lib/word-search/presets";
import type { DecorativePattern, DesignSpec } from "@/lib/word-search/types";
import { downloadPdf } from "@/lib/word-search/pdf";
import { configForCard, CARD_TOOL_CONFIGS, cardSizeFor } from "@/lib/cards/tools";
import { CARD_TOOLS } from "@/lib/cards/catalog";
import { defaultCardSpec } from "@/lib/cards/sheet";
import { buildDeckPages } from "@/lib/cards/layout";
import { downloadCardPdf } from "@/lib/cards/pdf";
import { cardBookToPdfPages } from "@/lib/cards/book";
import { saveCardDeck } from "@/lib/cards/decks";
import type { CardBookPage, CardBookPageKind, CardBookSpec, CardField, CardSpec } from "@/lib/cards/types";

function fileBase(title: string) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "cards";
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div>
      <label className="label">{label}</label>
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-1.5">
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
          aria-label={label}
        />
        <span className="text-[12px] text-slate-500">{value}</span>
      </div>
    </div>
  );
}

function cardDesign(extra?: Partial<DesignSpec>): DesignSpec {
  return {
    ...defaultDesign(),
    border: "rounded",
    titleColor: "#1d4ed8",
    gridColor: "#0f172a",
    pageNumbers: true,
    ...extra,
  };
}

export default function CardMaker({ card }: { card: string }) {
  const config = configForCard(card);
  const catalog = CARD_TOOLS.find((tool) => tool.cardSlug === card);
  const title = (catalog?.name ?? config?.slug ?? "Cards").replace(/ Maker$/, "");
  const draftKey = `trytools-cards-${card}-draft-v1`;

  const defaults = useMemo<CardSpec>(
    () => ({
      ...defaultCardSpec(),
      title,
      ...config?.defaults,
    }),
    [config, title]
  );

  const [spec, setSpec] = useState<CardSpec>(defaults);
  const [design, setDesign] = useState<DesignSpec>(() => cardDesign(config?.design));
  const [book, setBook] = useState<CardBookSpec>(() => ({ title: defaults.title, subtitle: "", author: "", pages: [] }));
  const [previewBookPageId, setPreviewBookPageId] = useState<string | null>(null);
  const [tab, setTab] = useState<"deck" | "design" | "book">("deck");
  const [backView, setBackView] = useState<"fronts" | "backs">("fronts");
  const [includeBacks, setIncludeBacks] = useState(true);
  const [cutMarks, setCutMarks] = useState(true);
  const [pageIndex, setPageIndex] = useState(0);
  const [status, setStatus] = useState<{ message: string; kind: "ok" | "error" | "info" }>({ message: "", kind: "info" });
  const [busy, setBusy] = useState<string | null>(null);
  const statusTimer = useRef<number | null>(null);
  const hydrated = useRef(false);

  const build = useMemo(() => {
    if (!config) return null;
    try {
      return config.build(spec);
    } catch {
      return null;
    }
  }, [config, spec]);

  const deckExtras = config?.hideDeckExtras !== true;
  const tabIds = (deckExtras ? ["deck", "design", "book"] : ["deck", "design"]) as readonly ("deck" | "design" | "book")[];
  const activeTab = tabIds.includes(tab) ? tab : "deck";
  const twoSided = Boolean(build?.deck.backs?.length);
  const withBacks = twoSided && includeBacks;
  const cardSize = config ? cardSizeFor(config, spec) : "poker";

  const deck = useMemo(
    () =>
      buildDeckPages({
        faces: build?.deck.faces ?? [],
        backs: build?.deck.backs,
        cardSize,
        design,
        includeBacks: withBacks,
        cutMarks,
      }),
    [build, cardSize, design, withBacks, cutMarks]
  );

  // Book pages never carry the standalone sheet footer: the book renderer
  // prints one footer for the whole book instead.
  const bookDeck = useMemo(
    () =>
      buildDeckPages({
        faces: build?.deck.faces ?? [],
        backs: build?.deck.backs,
        cardSize,
        design,
        includeBacks: twoSided,
        cutMarks,
        sheetFooter: false,
      }),
    [build, cardSize, design, twoSided, cutMarks]
  );

  const bookPages = useMemo(() => cardBookToPdfPages(book, bookDeck), [book, bookDeck]);
  const bookIndex = previewBookPageId ? book.pages.findIndex((page) => page.id === previewBookPageId) : -1;
  const bookPreviewIndex = bookIndex >= 0 ? bookIndex : activeTab === "book" && book.pages.length ? 0 : -1;
  const bookPreviewPage = bookPreviewIndex >= 0 ? bookPages[bookPreviewIndex] : null;

  const view = backView === "backs" && withBacks ? "backs" : "fronts";
  const pages = view === "backs" ? deck.backs : deck.fronts;
  const sheet = pages[Math.min(pageIndex, pages.length - 1)];

  useEffect(() => {
    if (!config) return;
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const draft = JSON.parse(raw) as { spec?: CardSpec; design?: DesignSpec; book?: CardBookSpec };
        if (draft.spec) setSpec({ ...defaults, ...draft.spec, title: draft.spec.title || defaults.title });
        if (draft.design) setDesign({ ...cardDesign(config?.design), ...draft.design });
        if (draft.book) setBook((current) => ({ ...current, ...draft.book, pages: Array.isArray(draft.book?.pages) ? draft.book.pages : [] }));
      }
    } catch {
      // A corrupt draft is not worth interrupting the tool for.
    } finally {
      hydrated.current = true;
    }
  }, [config, defaults, draftKey]);

  useEffect(() => {
    if (!hydrated.current) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ spec, design, book }));
      } catch {
        // Drafts are a convenience only.
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [spec, design, book, draftKey]);

  function flash(message: string, kind: "ok" | "error" | "info" = "ok") {
    setStatus({ message, kind });
    if (statusTimer.current) window.clearTimeout(statusTimer.current);
    statusTimer.current = window.setTimeout(() => setStatus({ message: "", kind }), 6000);
  }

  function patchSpec(patch: Partial<CardSpec>) {
    setSpec((current) => ({ ...current, ...patch }));
    setPageIndex(0);
  }

  function patchDesign(patch: Partial<DesignSpec>) {
    setDesign((current) => ({ ...current, ...patch }));
  }

  function uid() {
    return `card-page-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function addSheetPages(side: "cards" | "backs") {
    if (!build?.deck.faces.length) {
      flash("Add card content to the deck before adding sheets to the book.", "info");
      return;
    }
    const sheets = side === "cards" ? bookDeck.fronts : bookDeck.backs;
    if (!sheets.length) {
      flash(side === "backs" ? "This deck has no back sheets." : "There are no card sheets to add.", "info");
      return;
    }
    const label = spec.title || title;
    const added: CardBookPage[] = sheets.map((_, index) => ({
      id: uid(),
      kind: side,
      title: sheets.length > 1 ? `${label} — ${side === "cards" ? "sheet" : "back"} ${index + 1}` : label,
      subtitle: "",
      note: "",
      sheet: index,
    }));
    setBook((current) => ({ ...current, pages: [...current.pages, ...added] }));
    setPreviewBookPageId(added[0].id);
    flash(`Added ${added.length} ${side === "cards" ? "card" : "back"} sheet${added.length === 1 ? "" : "s"}.`, "ok");
  }

  function addBookPage(kind: Exclude<CardBookPageKind, "cards" | "backs">) {
    const page: CardBookPage = {
      id: uid(),
      kind,
      title: "",
      subtitle: "",
      note: "",
      pattern: kind === "decorate" ? ("mandala" as DecorativePattern) : undefined,
    };
    if (kind === "cover") {
      page.title = book.title || spec.title || title;
      page.subtitle = book.subtitle;
    } else if (kind === "title") {
      page.title = book.title || spec.title || title;
      page.subtitle = catalog?.name ?? "Card deck";
    } else if (kind === "toc") {
      page.title = "Contents";
    } else if (kind === "decorate") {
      page.title = "Decorative page";
    }
    setBook((current) => ({ ...current, pages: [...current.pages, page] }));
    setPreviewBookPageId(page.id);
    flash(`Added a ${kind} page.`, "ok");
  }

  function moveBookPage(index: number, delta: number) {
    setBook((current) => {
      const pages = [...current.pages];
      const target = index + delta;
      if (target < 0 || target >= pages.length) return current;
      [pages[index], pages[target]] = [pages[target], pages[index]];
      return { ...current, pages };
    });
  }

  function removeBookPage(id: string) {
    setBook((current) => ({ ...current, pages: current.pages.filter((page) => page.id !== id) }));
    setPreviewBookPageId((current) => (current === id ? null : current));
  }

  function saveDeckForBooks() {
    if (!build?.deck.faces.length) {
      flash("Add card content before saving the deck.", "info");
      return;
    }
    saveCardDeck({ name: spec.title || title, tool: card, spec });
    flash("Deck saved. Open a puzzle book's Book tab to add its card sheets.", "ok");
  }

  async function downloadBook() {
    if (!book.pages.length) {
      flash("Add at least one page to the book first.", "info");
      return;
    }
    setBusy("book");
    try {
      const pages = cardBookToPdfPages(book, bookDeck);
      const bookTitle = book.title || spec.title || title;
      await downloadPdf({ design, pages, title: bookTitle, fileName: `${fileBase(bookTitle)}-book.pdf` });
      flash(`Book PDF downloaded — ${pages.length} page${pages.length === 1 ? "" : "s"}.`, "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not build the book PDF.", "error");
    } finally {
      setBusy(null);
    }
  }

  async function downloadCurrent() {
    if (!build || !build.deck.faces.length) {
      flash("There are no cards to print yet — add some content first.", "error");
      return;
    }
    setBusy("pdf");
    try {
      await downloadCardPdf({
        deck,
        design,
        title: spec.title || title,
        fileName: `${fileBase(spec.title || title)}.pdf`,
      });
      const total = deck.fronts.length + deck.backs.length;
      flash(`PDF downloaded — ${total} sheet${total === 1 ? "" : "s"}${withBacks ? ", fronts and backs" : ""}.`, "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not build the PDF.", "error");
    } finally {
      setBusy(null);
    }
  }

  function renderField(field: CardField) {
    if (field.key === "lines") {
      return (
        <div key={field.key}>
          <TextArea
            label={field.label}
            rows={field.rows ?? 8}
            value={spec.lines}
            placeholder={field.placeholder}
            onChange={(event) => patchSpec({ lines: event.target.value })}
            className="font-mono text-[12px]"
          />
          {field.hint ? (
            <div className="mt-1">
              <Hint>{field.hint}</Hint>
            </div>
          ) : null}
        </div>
      );
    }
    if (field.key === "text") {
      if (field.rows) {
        return (
          <div key={field.key}>
            <TextArea
              label={field.label}
              rows={field.rows}
              value={spec.text}
              placeholder={field.placeholder}
              onChange={(event) => patchSpec({ text: event.target.value })}
            />
            {field.hint ? (
              <div className="mt-1">
                <Hint>{field.hint}</Hint>
              </div>
            ) : null}
          </div>
        );
      }
      return (
        <Input
          key={field.key}
          label={field.label}
          value={spec.text}
          placeholder={field.placeholder}
          hint={field.hint}
          onChange={(event) => patchSpec({ text: event.target.value })}
        />
      );
    }
    if (field.key === "number") {
      return (
        <div key={field.key}>
          <Input
            label={field.label}
            type="number"
            min={field.min}
            max={field.max}
            step={field.step ?? 1}
            value={spec.number}
            onChange={(event) => patchSpec({ number: Number(event.target.value) })}
            onBlur={() => {
              const min = field.min ?? 0;
              const max = field.max ?? 100;
              patchSpec({ number: Math.min(max, Math.max(min, Math.round(spec.number) || min)) });
            }}
          />
          {field.hint ? (
            <div className="mt-1">
              <Hint>{field.hint}</Hint>
            </div>
          ) : null}
        </div>
      );
    }
    if (field.key === "option") {
      return (
        <div key={field.key}>
          <Select
            label={field.label}
            value={spec.option}
            options={field.options}
            onChange={(event) => patchSpec({ option: event.target.value })}
          />
          {field.hint ? (
            <div className="mt-1">
              <Hint>{field.hint}</Hint>
            </div>
          ) : null}
        </div>
      );
    }
    if (field.key === "choice") {
      return (
        <div key={field.key}>
          <Select
            label={field.label}
            value={spec.choice}
            options={field.options}
            onChange={(event) => patchSpec({ choice: event.target.value })}
          />
          {field.hint ? (
            <div className="mt-1">
              <Hint>{field.hint}</Hint>
            </div>
          ) : null}
        </div>
      );
    }
    return (
      <div key={field.key}>
        <Toggle label={field.label} checked={spec.flag} onChange={(value) => patchSpec({ flag: value })} />
        {field.hint ? (
          <div className="mt-1">
            <Hint>{field.hint}</Hint>
          </div>
        ) : null}
      </div>
    );
  }

  if (!config) {
    return (
      <div className="card p-6 text-sm text-slate-600">
        This card maker could not be loaded. Available: {CARD_TOOL_CONFIGS.map((item) => item.slug).join(", ")}.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ToolPanel>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{catalog?.name ?? title}</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-500">{config.tagline}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => void downloadCurrent()} disabled={busy === "pdf"} className="btn-primary">
              {busy === "pdf" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Download PDF
            </button>
            {deckExtras ? (
              <>
                <button type="button" onClick={() => patchSpec({ seed: Math.floor(Math.random() * 1_000_000) })} className="btn-secondary">
                  <RefreshCw className="h-4 w-4" /> Reshuffle
                </button>
                <button type="button" onClick={saveDeckForBooks} className="btn-secondary">
                  <BookOpen className="h-4 w-4" /> Save for books
                </button>
              </>
            ) : null}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-slate-500">
          <span>
            {deck.perPage} per sheet · {deck.fronts.length} front sheet{deck.fronts.length === 1 ? "" : "s"}
            {withBacks ? ` + ${deck.backs.length} back sheet${deck.backs.length === 1 ? "" : "s"}` : ""}
          </span>
          {build?.stats.map((stat) => (
            <span key={stat.label}>
              {stat.label}: <span className="font-medium text-slate-700">{stat.value}</span>
            </span>
          ))}
        </div>

        {status.message ? (
          <div className="mt-3">
            {status.kind === "error" ? (
              <ErrorNote message={status.message} />
            ) : (
              <p
                className={`rounded-xl px-3.5 py-2.5 text-[12px] ${
                  status.kind === "ok" ? "bg-emerald-50 text-emerald-700" : "bg-slate-50 text-slate-600"
                }`}
              >
                {status.message}
              </p>
            )}
          </div>
        ) : null}
      </ToolPanel>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-white p-1.5">
            {tabIds.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  if (id === "book" && !previewBookPageId && book.pages[0]) setPreviewBookPageId(book.pages[0].id);
                }}
                className={`rounded-xl px-3.5 py-2 text-[13px] font-medium capitalize transition ${
                  tab === id ? "bg-slate-900 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {id === "design" ? "Design" : id === "book" ? "Book" : (config.deckLabel ?? "Deck")}
              </button>
            ))}
          </div>

          <div className="card p-5">
            {activeTab === "deck" ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label={config.titleLabel ?? (config.size === "recipe" ? "Recipe name" : "Deck title")}
                    value={spec.title}
                    onChange={(event) => patchSpec({ title: event.target.value })}
                  />
                  <Input
                    label={config.subtitleLabel ?? "Subtitle"}
                    value={spec.subtitle}
                    onChange={(event) => patchSpec({ subtitle: event.target.value })}
                    placeholder="Optional line under the title"
                  />
                </div>

                <p className="rounded-xl bg-slate-50 px-3 py-2 text-[12px] leading-5 text-slate-600">{config.instructions}</p>

                {config.fields.map((field) => renderField(field))}

                {build?.warning ? (
                  <p className="rounded-xl bg-amber-50 px-3 py-2 text-[12px] text-amber-700">{build.warning}</p>
                ) : null}

                {config.examples?.length ? (
                  <div>
                    <p className="label">Try an example</p>
                    <div className="flex flex-wrap gap-1.5">
                      {config.examples.map((example) => (
                        <button
                          key={example.label}
                          type="button"
                          onClick={() => {
                            setSpec((current) => ({
                              ...current,
                              ...defaults,
                              ...example.spec,
                              title: example.spec.title ?? current.title,
                              seed: Math.floor(Math.random() * 1_000_000),
                            }));
                            setPageIndex(0);
                            flash(`${example.label} example loaded.`, "ok");
                          }}
                          className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-500 transition hover:border-brand-300 hover:text-brand-700"
                        >
                          {example.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {build?.note ? <Hint>{build.note}</Hint> : null}
              </div>
            ) : activeTab === "design" ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Select
                    label="Page size"
                    value={design.pagePreset}
                    options={PAGE_PRESETS.map((preset) => ({ value: preset.id, label: preset.label }))}
                    onChange={(event) => patchDesign({ pagePreset: event.target.value as DesignSpec["pagePreset"] })}
                  />
                  <Select
                    label="Card border"
                    value={design.border}
                    options={BORDERS.map((border) => ({ value: border.value, label: border.label }))}
                    onChange={(event) => patchDesign({ border: event.target.value as DesignSpec["border"] })}
                  />
                  <Select
                    label="Font"
                    value={design.font}
                    options={FONTS.map((font) => ({ value: font.value, label: font.label }))}
                    onChange={(event) => patchDesign({ font: event.target.value as DesignSpec["font"] })}
                  />
                  <ColorField label="Accent colour" value={design.titleColor} onChange={(value) => patchDesign({ titleColor: value })} />
                  <ColorField label="Ink colour" value={design.gridColor} onChange={(value) => patchDesign({ gridColor: value })} />
                  <Input
                    label="Footer text"
                    value={design.footerText}
                    onChange={(event) => patchDesign({ footerText: event.target.value })}
                    placeholder="Printed with TryTools"
                  />
                  <Toggle label="Cut guides" checked={cutMarks} onChange={setCutMarks} />
                  <Toggle label="Page numbers" checked={design.pageNumbers} onChange={(value) => patchDesign({ pageNumbers: value })} />
                  <Toggle label="Landscape pages" checked={design.landscape} onChange={(value) => patchDesign({ landscape: value })} />
                  {twoSided ? <Toggle label="Print back sheets" checked={includeBacks} onChange={setIncludeBacks} /> : null}
                </div>

                <p className="rounded-xl bg-slate-50 px-3 py-2 text-[12px] leading-5 text-slate-600">
                  Cards keep their real print size on each page. A sheet that is too small for the chosen card size scales the whole card —
                  type included — rather than clipping it.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Book title"
                    value={book.title}
                    onChange={(event) => setBook((current) => ({ ...current, title: event.target.value }))}
                  />
                  <Input
                    label="Book subtitle"
                    value={book.subtitle}
                    onChange={(event) => setBook((current) => ({ ...current, subtitle: event.target.value }))}
                    placeholder="A deck to cut out and play"
                  />
                </div>
                <Input
                  label="Author / imprint"
                  value={book.author}
                  onChange={(event) => setBook((current) => ({ ...current, author: event.target.value }))}
                  placeholder="Your name"
                />

                <div>
                  <p className="label">Add pages</p>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => addBookPage("cover")} className="chip">
                      <Plus className="h-3 w-3" /> Cover
                    </button>
                    <button type="button" onClick={() => addBookPage("title")} className="chip">
                      <Plus className="h-3 w-3" /> Title page
                    </button>
                    <button type="button" onClick={() => addBookPage("toc")} className="chip">
                      <Plus className="h-3 w-3" /> Contents
                    </button>
                    <button
                      type="button"
                      onClick={() => addSheetPages("cards")}
                      className="chip"
                      disabled={!build?.deck.faces.length}
                    >
                      <Plus className="h-3 w-3" /> All card sheets ({bookDeck.fronts.length})
                    </button>
                    {twoSided ? (
                      <button
                        type="button"
                        onClick={() => addSheetPages("backs")}
                        className="chip"
                        disabled={!bookDeck.backs.length}
                      >
                        <Plus className="h-3 w-3" /> All backs ({bookDeck.backs.length})
                      </button>
                    ) : null}
                    <button type="button" onClick={() => addBookPage("decorate")} className="chip">
                      <Plus className="h-3 w-3" /> Decorative page
                    </button>
                    <button type="button" onClick={() => addBookPage("blank")} className="chip">
                      <Plus className="h-3 w-3" /> Blank
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Select
                      label="Decorative pattern"
                      value={book.pages.find((page) => page.kind === "decorate" && page.pattern)?.pattern ?? "mandala"}
                      options={PATTERNS}
                      onChange={(event) => {
                        const pattern = event.target.value as DecorativePattern;
                        setBook((current) => ({
                          ...current,
                          pages: current.pages.map((page) => (page.kind === "decorate" ? { ...page, pattern } : page)),
                        }));
                      }}
                      className="!py-2 text-[12px]"
                    />
                    <Hint>Card pages use the current deck, so changing the deck updates every card page in the book.</Hint>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Pages · {book.pages.length}</p>
                    <span className="text-[11px] text-slate-400">{bookDeck.fronts.length + bookDeck.backs.length} card sheets available</span>
                  </div>

                  {book.pages.length === 0 ? (
                    <div className="mt-2">
                      <Hint>Add a cover and “All card sheets” to turn this deck into a book, or mix in decorative and blank pages.</Hint>
                    </div>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {book.pages.map((page, index) => (
                        <li
                          key={page.id}
                          className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ring-1 ring-inset transition ${
                            previewBookPageId === page.id ? "bg-brand-50/60 ring-brand-200" : "bg-white ring-slate-200"
                          }`}
                        >
                          <button type="button" onClick={() => setPreviewBookPageId(page.id)} className="min-w-0 flex-1 text-left">
                            <span className="block truncate text-[12px] font-medium text-slate-700">{page.title || page.kind}</span>
                            <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                              {page.kind}
                              {page.sheet !== undefined ? ` · sheet ${page.sheet + 1}` : ""} · page {index + 1}
                            </span>
                          </button>
                          <button
                            type="button"
                            aria-label="Move up"
                            onClick={() => moveBookPage(index, -1)}
                            className="text-slate-400 hover:text-slate-700"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Move down"
                            onClick={() => moveBookPage(index, 1)}
                            className="text-slate-400 hover:text-slate-700"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Remove page"
                            onClick={() => removeBookPage(page.id)}
                            className="text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => void downloadBook()} disabled={busy === "book"} className="btn-primary !py-2 text-[12px]">
                      {busy === "book" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                      Download book PDF
                    </button>
                    <button type="button" onClick={saveDeckForBooks} className="btn-secondary !py-2 text-[12px]">
                      Save for puzzle books
                    </button>
                    <span className="self-center text-[11px] text-slate-400">
                      Covers, contents and card sheets share the book’s page size and footer. “Save for puzzle books” stores this deck
                      locally so a puzzle book can add its sheets.
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="card p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              {activeTab === "book" ? (
                <>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Book preview</span>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <button
                      type="button"
                      onClick={() => {
                        const index = Math.max(0, bookPreviewIndex - 1);
                        if (book.pages[index]) setPreviewBookPageId(book.pages[index].id);
                      }}
                      disabled={bookPreviewIndex <= 0}
                      className="rounded-md border border-slate-200 p-1 disabled:opacity-40"
                      aria-label="Previous book page"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-16 text-center">
                      Page {bookPreviewIndex >= 0 ? bookPreviewIndex + 1 : 0} / {book.pages.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const index = Math.min(book.pages.length - 1, bookPreviewIndex + 1);
                        if (book.pages[index]) setPreviewBookPageId(book.pages[index].id);
                      }}
                      disabled={bookPreviewIndex < 0 || bookPreviewIndex >= book.pages.length - 1}
                      className="rounded-md border border-slate-200 p-1 disabled:opacity-40"
                      aria-label="Next book page"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {twoSided ? (
                    <Segmented
                      options={[
                        { value: "fronts", label: "Fronts" },
                        { value: "backs", label: "Backs" },
                      ]}
                      value={view}
                      onChange={(value) => {
                        setBackView(value as "fronts" | "backs");
                        setPageIndex(0);
                      }}
                    />
                  ) : (
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Print preview</span>
                  )}
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <button
                      type="button"
                      onClick={() => setPageIndex((current) => Math.max(0, current - 1))}
                      disabled={pageIndex <= 0}
                      className="rounded-md border border-slate-200 p-1 disabled:opacity-40"
                      aria-label="Previous sheet"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-14 text-center">
                      Sheet {Math.min(pageIndex + 1, pages.length)} / {pages.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPageIndex((current) => Math.min(pages.length - 1, current + 1))}
                      disabled={pageIndex >= pages.length - 1}
                      className="rounded-md border border-slate-200 p-1 disabled:opacity-40"
                      aria-label="Next sheet"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </>
              )}
            </div>

            <div className="mx-auto max-w-[430px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              {activeTab === "book" ? (
                bookPreviewPage ? (
                  <PagePreview
                    design={design}
                    page={bookPreviewPage}
                    pageNumber={bookPreviewIndex + 1}
                    totalPages={book.pages.length}
                  />
                ) : (
                  <div className="grid min-h-40 place-items-center p-6 text-center text-[12px] text-slate-400">
                    Add a page to the book to see it here.
                  </div>
                )
              ) : sheet ? (
                <CardSheetArt sheet={sheet} design={design} />
              ) : null}
            </div>

            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
              <span>
                {PAGE_PRESETS.find((preset) => preset.id === design.pagePreset)?.label}
                {design.landscape ? " · landscape" : ""}
              </span>
              <span>
                {activeTab === "book"
                  ? "Card pages print inside the book"
                  : view === "backs"
                    ? "Mirrored for duplex"
                    : `${deck.perPage} ${deck.perPage === 1 ? "card" : "cards"} per sheet`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
