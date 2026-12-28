"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Globe,
  ListTree,
  NotebookPen,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import {
  BOOK_STUDIO_KEY,
  bookLabel,
  chapterFor,
  countWords,
  emptyBookStudioWorkspace,
  parseBookStudioWorkspace,
  type BookStudioWorkspace,
} from "@/lib/book-studio/engine";
import {
  BIBLE_LIMITS,
  BOOK_BIBLE_KEY,
  addCharacter,
  addOutlineCard,
  bibleForBook,
  createBible,
  emptyBibleWorkspace,
  moveCharacter,
  moveOutlineCard,
  parseBibleWorkspace,
  removeCharacter,
  removeOutlineCard,
  updateCharacter,
  updateOutlineCard,
  updateWorld,
  type BibleWorkspace,
  type CharacterPatch,
  type OutlineCardPatch,
  type World,
} from "@/lib/book-bible/engine";
import { migrateLegacyStudioData } from "@/lib/book-bible/migrate";
import { ErrorNote, Hint, Input, TextArea, ToolPanel } from "./ui";

type TabId = "characters" | "world" | "outline";

const SMALL_SECONDARY = "btn-secondary !px-4 !py-2 text-[13px]";
const ICON_BUTTON =
  "inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 shadow-xs transition hover:bg-slate-50 focus-visible:ring-4 focus-visible:ring-slate-100 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40";
const SMALL_REMOVE =
  "inline-flex items-center justify-center gap-1.5 rounded-full border border-rose-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-rose-700 shadow-xs transition hover:bg-rose-50 focus-visible:ring-4 focus-visible:ring-rose-100 focus-visible:outline-none";

export default function BookBibleBuilder() {
  const [studio, setStudio] = useState<BookStudioWorkspace | null>(null);
  const [bibleWorkspace, setBibleWorkspace] = useState<BibleWorkspace | null>(null);
  const [selectedBookId, setSelectedBookId] = useState("");
  const [tab, setTab] = useState<TabId>("characters");
  const [saveError, setSaveError] = useState("");
  const [removeCardId, setRemoveCardId] = useState<string | null>(null);
  const savedBibleRef = useRef<string | null>(null);

  useEffect(() => {
    let studioState: BookStudioWorkspace;
    let bibleState: BibleWorkspace;
    let initialBook = "";
    try {
      const rawBible = localStorage.getItem(BOOK_BIBLE_KEY);
      const migrated = migrateLegacyStudioData(localStorage.getItem(BOOK_STUDIO_KEY), rawBible);
      studioState = migrated.studio;
      bibleState = migrated.bible;
      savedBibleRef.current = rawBible;
      const wanted = new URLSearchParams(window.location.search).get("book") ?? "";
      initialBook = studioState.books.find((book) => book.id === wanted)?.id ?? studioState.books[0]?.id ?? "";
      if (wanted && wanted === initialBook && !bibleForBook(bibleState, initialBook)) {
        bibleState = createBible(bibleState, initialBook);
      }
    } catch {
      studioState = emptyBookStudioWorkspace();
      bibleState = emptyBibleWorkspace();
    }
    setStudio(studioState);
    setBibleWorkspace(bibleState);
    setSelectedBookId(initialBook);
  }, []);

  useEffect(() => {
    if (!bibleWorkspace) return;
    const raw = JSON.stringify(bibleWorkspace);
    if (raw === savedBibleRef.current) return;
    try {
      localStorage.setItem(BOOK_BIBLE_KEY, raw);
      savedBibleRef.current = raw;
      setSaveError("");
    } catch {
      setSaveError("This browser could not save your changes. Keep this tab open while you work.");
    }
  }, [bibleWorkspace]);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === BOOK_BIBLE_KEY) {
        savedBibleRef.current = event.newValue;
        setBibleWorkspace(parseBibleWorkspace(event.newValue));
        return;
      }
      if (event.key !== BOOK_STUDIO_KEY) return;
      const next = parseBookStudioWorkspace(event.newValue);
      const bookIds = new Set(next.books.map((book) => book.id));
      setStudio(next);
      setSelectedBookId((current) => (bookIds.has(current) ? current : next.books[0]?.id ?? ""));
      setRemoveCardId(null);
      /* Drop Bibles whose book was deleted in Book Studio so they are not saved back. */
      setBibleWorkspace((current) => {
        if (!current) return current;
        const bibles = current.bibles.filter((bible) => bookIds.has(bible.bookId));
        return bibles.length === current.bibles.length ? current : { ...current, bibles };
      });
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  if (!studio || !bibleWorkspace) {
    return (
      <ToolPanel>
        <p className="text-sm text-slate-500">Loading your book Bibles…</p>
      </ToolPanel>
    );
  }

  const bibleState = bibleWorkspace;
  const books = studio.books;
  const activeBook = books.find((book) => book.id === selectedBookId) ?? books[0] ?? null;
  const activeBible = activeBook ? bibleForBook(bibleState, activeBook.id) : undefined;
  const characters = activeBible?.characters ?? [];
  const outlineCards = activeBible?.outline ?? [];
  const tabs: { id: TabId; label: string }[] = [
    { id: "characters", label: activeBible ? `Characters (${characters.length})` : "Characters" },
    { id: "world", label: "World" },
    { id: "outline", label: activeBible ? `Outline (${outlineCards.length})` : "Outline" },
  ];

  function chooseBook(bookId: string) {
    setSelectedBookId(bookId);
    setRemoveCardId(null);
    const url = new URL(window.location.href);
    url.searchParams.set("book", bookId);
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  }

  function updateWithBook(action: (current: BibleWorkspace, bookId: string) => BibleWorkspace) {
    if (!activeBook) return;
    const bookId = activeBook.id;
    setBibleWorkspace((current) => (current ? action(current, bookId) : current));
  }

  function startBible() {
    if (!activeBook) return;
    updateWithBook((current, bookId) => createBible(current, bookId));
    setTab("characters");
    setRemoveCardId(null);
  }

  function addChar() {
    updateWithBook((current, bookId) => addCharacter(current, bookId));
  }

  function editChar(characterId: string, patch: CharacterPatch) {
    updateWithBook((current, bookId) => updateCharacter(current, bookId, characterId, patch));
  }

  function moveChar(characterId: string, direction: -1 | 1) {
    updateWithBook((current, bookId) => moveCharacter(current, bookId, characterId, direction));
  }

  function removeChar(characterId: string) {
    updateWithBook((current, bookId) => removeCharacter(current, bookId, characterId));
  }

  function editWorld(field: keyof World, value: string) {
    const patch: Partial<Record<keyof World, string>> = {};
    patch[field] = value;
    updateWithBook((current, bookId) => updateWorld(current, bookId, patch));
  }

  function addCard() {
    updateWithBook((current, bookId) => addOutlineCard(current, bookId));
    setRemoveCardId(null);
  }

  function editCard(cardId: string, patch: OutlineCardPatch) {
    updateWithBook((current, bookId) => updateOutlineCard(current, bookId, cardId, patch));
  }

  function moveCard(cardId: string, direction: -1 | 1) {
    updateWithBook((current, bookId) => moveOutlineCard(current, bookId, cardId, direction));
  }

  function requestRemoveCard(cardId: string) {
    if (!activeBook) return;
    const chapter = chapterFor(activeBook, cardId);
    if (chapter && (chapter.text.trim() || chapter.notes.trim())) {
      setRemoveCardId(cardId);
      return;
    }
    removeCard(cardId);
  }

  function removeCard(cardId: string) {
    updateWithBook((current, bookId) => removeOutlineCard(current, bookId, cardId));
    setRemoveCardId(null);
  }

  return (
    <div className="space-y-4">
      <section aria-label="Books and save status" className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4">
        <div className="space-y-3">
          <div className="min-w-0">
            <p role="status" aria-live="polite" className="flex items-center gap-2 text-[13px] font-medium text-slate-800">
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${saveError ? "bg-rose-500" : "bg-emerald-500"}`}
              />
              {saveError ? "Not saved in this browser" : "Saved in this browser"}
            </p>
            <p className="mt-0.5 text-[11px] leading-5 text-slate-500">
              Characters, world notes and outline cards save in this browser for each book. Book Studio reads this
              outline when you write.
            </p>
          </div>

          {books.length > 0 && (
            <div role="group" aria-label="Your books" className="flex flex-wrap gap-2">
              {books.map((book) => {
                const isActive = activeBook?.id === book.id;
                const cards = bibleForBook(bibleState, book.id)?.outline.length ?? 0;
                return (
                  <button
                    key={book.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => chooseBook(book.id)}
                    className={`inline-flex max-w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-[13px] transition ${
                      isActive
                        ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <span className="max-w-[220px] truncate font-medium">{bookLabel(book)}</span>
                    <span className={`text-[11px] ${isActive ? "text-slate-300" : "text-slate-400"}`}>
                      {cards} {cards === 1 ? "card" : "cards"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {activeBook && (
            <div className="flex flex-wrap gap-2">
              <Link href={`/tools/book-studio?book=${activeBook.id}`} className={SMALL_SECONDARY}>
                <BookOpen className="h-4 w-4" /> Open Book Studio
              </Link>
            </div>
          )}

          {saveError && <ErrorNote message={saveError} />}
        </div>
      </section>

      {!activeBook ? (
        <ToolPanel>
          <div className="mx-auto max-w-xl space-y-3 py-2 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
              <BookOpen className="h-6 w-6" />
            </span>
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">Create a book first</h2>
            <p className="text-sm leading-6 text-slate-500">
              Each Book Bible belongs to a book in Book Studio. Create a book there, then come back here to build its
              characters, world and outline.
            </p>
            <Link href="/tools/book-studio" className="btn-primary">
              <BookOpen className="h-4 w-4" /> Open Book Studio
            </Link>
          </div>
        </ToolPanel>
      ) : !activeBible ? (
        <ToolPanel>
          <div className="mx-auto max-w-xl space-y-3 py-2 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
              <BookOpen className="h-6 w-6" />
            </span>
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              Start the Book Bible for “{bookLabel(activeBook)}”
            </h2>
            <p className="text-sm leading-6 text-slate-500">
              Add characters, world notes and an outline of chapter cards. Book Studio then reads the outline when you
              write chapters and shows the matching point-of-view character beside your draft.
            </p>
            <button type="button" className="btn-primary" onClick={startBible}>
              <BookOpen className="h-4 w-4" /> Create Book Bible
            </button>
          </div>
        </ToolPanel>
      ) : (
        <>
          <nav
            aria-label="Book Bible Builder sections"
            className="flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-white p-1.5"
          >
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={tab === item.id ? "page" : undefined}
                onClick={() => {
                  setTab(item.id);
                  setRemoveCardId(null);
                }}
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

          {tab === "characters" && (
            <ToolPanel>
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                      <Users className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-lg font-semibold tracking-tight text-slate-900">Characters</h2>
                      <p className="mt-1 text-sm leading-6 text-slate-500">
                        Who is in the book. Names you add here are suggested for the point-of-view character on each
                        outline card.
                      </p>
                    </div>
                  </div>
                  <button type="button" className="btn-primary !px-4 !py-2 text-[13px]" onClick={addChar}>
                    <Plus className="h-4 w-4" /> Add character
                  </button>
                </div>

                {characters.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-5 text-center">
                    <p className="text-sm font-medium text-slate-700">No characters yet.</p>
                    <p className="mx-auto mt-1 max-w-md text-[12px] leading-5 text-slate-500">
                      Add the people who matter in the book. A short note on role, look, voice and change is enough to
                      keep them steady across chapters.
                    </p>
                    <button type="button" className="btn-primary mt-3" onClick={addChar}>
                      <Plus className="h-4 w-4" /> Add character
                    </button>
                  </div>
                ) : (
                  <ol className="space-y-3">
                    {characters.map((character, index) => (
                      <li key={character.id}>
                        <article className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-50 text-[12px] font-semibold text-brand-700">
                                {index + 1}
                              </span>
                              <h3 className="truncate text-sm font-semibold text-slate-900">
                                {character.name.trim() || `Character ${index + 1}`}
                              </h3>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                className={ICON_BUTTON}
                                onClick={() => moveChar(character.id, -1)}
                                disabled={index === 0}
                                aria-label={`Move character ${index + 1} up`}
                                title="Move up"
                              >
                                <ArrowUp className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                className={ICON_BUTTON}
                                onClick={() => moveChar(character.id, 1)}
                                disabled={index === characters.length - 1}
                                aria-label={`Move character ${index + 1} down`}
                                title="Move down"
                              >
                                <ArrowDown className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                className={SMALL_REMOVE}
                                onClick={() => removeChar(character.id)}
                                aria-label={`Remove character ${index + 1}: ${character.name.trim() || "Unnamed character"}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Remove
                              </button>
                            </div>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <Input
                              label="Name"
                              value={character.name}
                              onChange={(event) => editChar(character.id, { name: event.target.value })}
                              placeholder="For example: Mara Venn"
                              maxLength={BIBLE_LIMITS.name}
                            />
                            <Input
                              label="Role in the story"
                              value={character.role}
                              onChange={(event) => editChar(character.id, { role: event.target.value })}
                              placeholder="For example: Baker and owner of the shop"
                              maxLength={BIBLE_LIMITS.role}
                            />
                          </div>
                          <div className="grid gap-3 sm:grid-cols-2">
                            <TextArea
                              label="Traits and look"
                              value={character.traits}
                              onChange={(event) => editChar(character.id, { traits: event.target.value })}
                              rows={2}
                              maxLength={BIBLE_LIMITS.traits}
                              placeholder="What they look like, what they want, how they act."
                            />
                            <TextArea
                              label="Voice and mannerisms"
                              value={character.voice}
                              onChange={(event) => editChar(character.id, { voice: event.target.value })}
                              rows={2}
                              maxLength={BIBLE_LIMITS.voice}
                              placeholder="Words they use, how they speak, habits to keep steady."
                            />
                          </div>
                          <TextArea
                            label="Goal and change"
                            value={character.arc}
                            onChange={(event) => editChar(character.id, { arc: event.target.value })}
                            rows={2}
                            maxLength={BIBLE_LIMITS.arc}
                            placeholder="What they want at the start, and what changes by the end."
                          />
                        </article>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </ToolPanel>
          )}

          {tab === "world" && (
            <ToolPanel>
              <div className="space-y-4">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                    <Globe className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold tracking-tight text-slate-900">World</h2>
                    <p className="mt-1 text-sm leading-6 text-slate-500">
                      The places, rules, history and words that hold the book together. Keep notes here so every
                      chapter stays true to the same world.
                    </p>
                  </div>
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                  <TextArea
                    label="Places"
                    value={activeBible.world.places}
                    onChange={(event) => editWorld("places", event.target.value)}
                    rows={6}
                    maxLength={BIBLE_LIMITS.places}
                    placeholder="Towns, buildings, rooms and landscapes. What does each place look, sound and smell like?"
                    hint="Where scenes happen and what makes each place distinct."
                  />
                  <TextArea
                    label="Rules"
                    value={activeBible.world.rules}
                    onChange={(event) => editWorld("rules", event.target.value)}
                    rows={6}
                    maxLength={BIBLE_LIMITS.rules}
                    placeholder="How this world works. Laws, magic, technology, customs or limits readers should trust."
                    hint="What can and cannot happen in this world."
                  />
                  <TextArea
                    label="Timeline"
                    value={activeBible.world.timeline}
                    onChange={(event) => editWorld("timeline", event.target.value)}
                    rows={6}
                    maxLength={BIBLE_LIMITS.timeline}
                    placeholder="Key events in order, with dates or notes like “ten years before the story”."
                    hint="What happened before the book starts and what happens during it."
                  />
                  <TextArea
                    label="Terms and names"
                    value={activeBible.world.terms}
                    onChange={(event) => editWorld("terms", event.target.value)}
                    rows={6}
                    maxLength={BIBLE_LIMITS.terms}
                    placeholder="Words, titles, factions and names a reader may not know yet."
                    hint="Spellings and meanings to keep consistent across the book."
                  />
                </div>
                <Hint>World notes stay with this book and do not count toward any chapter word count.</Hint>
              </div>
            </ToolPanel>
          )}

          {tab === "outline" && (
            <ToolPanel>
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                      <ListTree className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-lg font-semibold tracking-tight text-slate-900">Outline</h2>
                      <p className="mt-1 text-sm leading-6 text-slate-500">
                        Book Studio reads this outline. Each card becomes a chapter there. Target words and chapter
                        drafts stay in Book Studio.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/tools/book-studio?book=${activeBook.id}`} className={SMALL_SECONDARY}>
                      <BookOpen className="h-4 w-4" /> Open Book Studio
                    </Link>
                    <button type="button" className="btn-primary !px-4 !py-2 text-[13px]" onClick={addCard}>
                      <Plus className="h-4 w-4" /> Add chapter card
                    </button>
                  </div>
                </div>

                <datalist id="book-bible-character-names">
                  {characters
                    .filter((character) => character.name.trim())
                    .map((character) => (
                      <option key={character.id} value={character.name.trim()} />
                    ))}
                </datalist>

                {outlineCards.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-5 text-center">
                    <p className="text-sm font-medium text-slate-700">No chapter cards yet.</p>
                    <p className="mx-auto mt-1 max-w-md text-[12px] leading-5 text-slate-500">
                      Add one card for each chapter, then fill in a title, point-of-view character, main place and
                      summary. Book Studio shows the same cards in its Outline tab.
                    </p>
                    <button type="button" className="btn-primary mt-3" onClick={addCard}>
                      <Plus className="h-4 w-4" /> Add chapter card
                    </button>
                  </div>
                ) : (
                  <ol className="space-y-3">
                    {outlineCards.map((card, index) => {
                      const chapter = chapterFor(activeBook, card.id);
                      const words = chapter ? countWords(chapter.text) : 0;
                      return (
                        <li key={card.id}>
                          <article className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-50 text-[12px] font-semibold text-brand-700">
                                  {index + 1}
                                </span>
                                <h3 className="truncate text-sm font-semibold text-slate-900">
                                  {card.title.trim() || `Untitled chapter ${index + 1}`}
                                </h3>
                              </div>
                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  className={ICON_BUTTON}
                                  onClick={() => moveCard(card.id, -1)}
                                  disabled={index === 0}
                                  aria-label={`Move chapter ${index + 1} up`}
                                  title="Move up"
                                >
                                  <ArrowUp className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  className={ICON_BUTTON}
                                  onClick={() => moveCard(card.id, 1)}
                                  disabled={index === outlineCards.length - 1}
                                  aria-label={`Move chapter ${index + 1} down`}
                                  title="Move down"
                                >
                                  <ArrowDown className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  className={SMALL_REMOVE}
                                  onClick={() => requestRemoveCard(card.id)}
                                  aria-label={`Remove chapter ${index + 1}: ${card.title.trim() || "Untitled chapter"}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" /> Remove
                                </button>
                              </div>
                            </div>

                            <Input
                              label="Chapter title"
                              value={card.title}
                              onChange={(event) => editCard(card.id, { title: event.target.value })}
                              placeholder="For example: The empty shop"
                              maxLength={BIBLE_LIMITS.title}
                            />
                            <div className="grid gap-3 sm:grid-cols-2">
                              <Input
                                label="Point-of-view character"
                                value={card.pov}
                                onChange={(event) => editCard(card.id, { pov: event.target.value })}
                                placeholder="Pick a character or type a name"
                                list="book-bible-character-names"
                                maxLength={BIBLE_LIMITS.pov}
                              />
                              <Input
                                label="Main place"
                                value={card.place}
                                onChange={(event) => editCard(card.id, { place: event.target.value })}
                                placeholder="Where does it happen?"
                                maxLength={BIBLE_LIMITS.place}
                              />
                            </div>
                            <TextArea
                              label="Summary"
                              value={card.summary}
                              onChange={(event) => editCard(card.id, { summary: event.target.value })}
                              rows={2}
                              maxLength={BIBLE_LIMITS.summary}
                              placeholder="A few lines about what happens in this chapter."
                            />

                            {removeCardId === card.id && (
                              <div
                                role="group"
                                aria-label="Confirm remove chapter card"
                                className="flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[12px] leading-5 text-amber-900 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <p className="min-w-0 flex-1">
                                  Remove this chapter card? It has a chapter draft in Book Studio ({words}{" "}
                                  {words === 1 ? "word" : "words"}). That draft will no longer show in Book Studio.
                                  You cannot undo this.
                                </p>
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => removeCard(card.id)}
                                    className="inline-flex items-center justify-center gap-2 rounded-full bg-rose-600 px-3.5 py-1.5 text-[12px] font-semibold text-white shadow-xs transition hover:bg-rose-700 focus-visible:ring-4 focus-visible:ring-rose-200 focus-visible:outline-none"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" /> Yes, remove card
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-secondary !px-3.5 !py-1.5 text-[12px]"
                                    onClick={() => setRemoveCardId(null)}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                              <p className="text-[12px] text-slate-500">
                                {chapter
                                  ? `Book Studio draft: ${words.toLocaleString("en-US")} ${words === 1 ? "word" : "words"} · ${chapter.status === "done" ? "Done" : "Draft"}`
                                  : "No chapter draft in Book Studio yet"}
                              </p>
                              <Link
                                href={`/tools/book-studio?book=${activeBook.id}`}
                                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-brand-700 hover:text-brand-800"
                              >
                                <NotebookPen className="h-3.5 w-3.5" /> Write in Book Studio
                              </Link>
                            </div>
                          </article>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </ToolPanel>
          )}
        </>
      )}
    </div>
  );
}
