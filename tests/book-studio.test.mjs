import test from "node:test";
import assert from "node:assert/strict";
import {
  BOOK_STUDIO_VERSION,
  FIELD_LIMITS,
  MAX_BOOKS,
  bookLabel,
  bookStats,
  chapterFor,
  clampTargetWords,
  countWords,
  createBook,
  deleteBook,
  emptyBookStudioWorkspace,
  ignoreWording,
  localTodayIso,
  parseBookStudioWorkspace,
  selectBook,
  startChapter,
  targetWordsFor,
  unignoreWording,
  updateActiveBook,
  updateChapter,
  updateTargetWords,
} from "../src/lib/book-studio/engine.ts";
import {
  BOOK_BACKUP_FORMAT,
  BOOK_BACKUP_VERSION,
  buildStudioBackup,
  parseStudioBackup,
} from "../src/lib/book-studio/backup.ts";
import {
  addOutlineCard as addBibleCard,
  bibleForBook,
  createBible,
  emptyBibleWorkspace,
  parseBibleWorkspace,
  updateOutlineCard as updateBibleCard,
} from "../src/lib/book-bible/engine.ts";
import {
  WORDING_LIMITS,
  checkWording,
  cleanIgnoreList,
  normalizeIgnoreEntry,
} from "../src/lib/book-studio/wording.ts";
import {
  buildBookPdf,
  buildEpub,
  buildMarkdown,
  buildPlainText,
  collectExportChapters,
  createBookExport,
  escapeXml,
  exportFileName,
} from "../src/lib/book-studio/export.ts";

function bookWithChapters() {
  let workspace = createBook(emptyBookStudioWorkspace(), { title: "The Small Bakery Handbook", author: "Sam Reed" });
  const bookId = workspace.activeBookId;
  workspace = updateTargetWords(workspace, "c1", 12);
  workspace = updateTargetWords(workspace, "c2", 8);
  workspace = updateTargetWords(workspace, "c3", 0);
  workspace = startChapter(workspace, "c1");
  workspace = updateChapter(workspace, "c1", { text: "One two three four.\nFive six seven eight nine ten." });
  workspace = startChapter(workspace, "c2");
  workspace = updateChapter(workspace, "c2", { text: "An extra chapter of words here.", status: "done" });
  workspace = startChapter(workspace, "orphan");
  workspace = updateChapter(workspace, "orphan", { text: "This chapter has no outline card in the Bible." });
  return { workspace, bookId };
}

test("empty workspace creates books with empty targets and caps the book list", () => {
  const empty = emptyBookStudioWorkspace();
  assert.deepEqual(empty, { version: BOOK_STUDIO_VERSION, books: [], activeBookId: "" });

  let workspace = createBook(empty, { title: "  My Book  ", author: "Sam" }, new Date("2026-01-02T10:00:00Z"));
  assert.equal(workspace.books.length, 1);
  const first = workspace.books[0];
  assert.equal(first.title, "My Book");
  assert.equal(first.author, "Sam");
  assert.equal(first.genre, "");
  assert.equal(first.reader, "");
  assert.equal(first.promise, "");
  assert.deepEqual(first.chapters, []);
  assert.deepEqual(first.targets, {});
  assert.equal("outline" in first, false);
  assert.equal(first.createdAt, "2026-01-02T10:00:00.000Z");
  assert.equal(first.updatedAt, first.createdAt);
  assert.equal(workspace.activeBookId, first.id);

  const untitled = createBook(empty);
  assert.equal(untitled.books[0].title, "");
  assert.equal(bookLabel(untitled.books[0]), "Untitled book");
  assert.equal(bookLabel({ title: "  " }), "Untitled book");

  let many = empty;
  for (let i = 0; i < MAX_BOOKS + 2; i += 1) many = createBook(many, { title: `Book ${i + 1}` });
  assert.equal(many.books.length, MAX_BOOKS);
  assert.equal(new Set(many.books.map((book) => book.id)).size, MAX_BOOKS);
});

test("books switch, update clamps fields, and delete picks the next book", () => {
  let workspace = emptyBookStudioWorkspace();
  workspace = createBook(workspace, { title: "Book A" });
  const a = workspace.activeBookId;
  workspace = createBook(workspace, { title: "Book B" });
  const b = workspace.activeBookId;

  assert.equal(selectBook(workspace, a).activeBookId, a);
  assert.equal(selectBook(workspace, "missing").activeBookId, b);
  assert.equal(selectBook(workspace, b), workspace);

  workspace = selectBook(workspace, a);
  workspace = updateActiveBook(workspace, {
    title: "My ",
    author: "x".repeat(200),
    genre: "Cozy mystery",
    reader: "New bakers",
    promise: "A calm start to baking bread.",
    bogus: "drop",
  });
  const updated = workspace.books.find((book) => book.id === a);
  assert.equal(updated.title, "My ");
  assert.equal(updated.author.length, FIELD_LIMITS.author);
  assert.equal(updated.genre, "Cozy mystery");
  assert.equal(updated.reader, "New bakers");
  assert.equal(updated.promise, "A calm start to baking bread.");
  assert.equal("bogus" in updated, false);
  assert.equal(workspace.books.find((book) => book.id === b).title, "Book B");

  const deletedInactive = deleteBook(workspace, b);
  assert.equal(deletedInactive.books.length, 1);
  assert.equal(deletedInactive.activeBookId, a);
  assert.equal(deleteBook(workspace, "missing"), workspace);

  const deletedActive = deleteBook(workspace, a);
  assert.deepEqual(deletedActive.books.map((book) => book.id), [b]);
  assert.equal(deletedActive.activeBookId, b);
  const noneLeft = deleteBook(deletedActive, b);
  assert.deepEqual(noneLeft.books, []);
  assert.equal(noneLeft.activeBookId, "");
});

test("targets and chapter drafts key off outline card ids from the Book Bible", () => {
  const { workspace } = bookWithChapters();
  const book = workspace.books[0];
  assert.deepEqual(book.targets, { c1: 12, c2: 8 });
  assert.equal(targetWordsFor(book, "c1"), 12);
  assert.equal(targetWordsFor(book, "missing"), 0);
  assert.equal(book.chapters.length, 3);
  assert.equal(chapterFor(book, "c1").text, "One two three four.\nFive six seven eight nine ten.");
  assert.equal(chapterFor(book, "c2").status, "done");
  assert.equal(chapterFor(book, "missing"), undefined);

  /* Only chapters whose cards are in the Book Bible outline count. */
  assert.deepEqual(bookStats(book, [{ id: "c1" }, { id: "c2" }, { id: "c3" }, { id: "c4" }]), {
    cards: 4,
    started: 2,
    done: 1,
    words: 16,
    targetWords: 20,
  });
  assert.deepEqual(bookStats(book), { cards: 0, started: 0, done: 0, words: 0, targetWords: 0 });
  assert.equal(chapterFor(book, "orphan").text, "This chapter has no outline card in the Bible.");

  /* Target words clamp and remove the key at zero. */
  let next = updateTargetWords(workspace, "c1", 999999);
  assert.equal(targetWordsFor(next.books[0], "c1"), FIELD_LIMITS.targetWords);
  next = updateTargetWords(next, "c9", 450.4);
  assert.equal(targetWordsFor(next.books[0], "c9"), 450);
  next = updateTargetWords(next, "c1", 0);
  assert.equal("c1" in next.books[0].targets, false);
  assert.equal(updateTargetWords(next, "   ", 100), next);
  assert.equal(clampTargetWords("1200"), 1200);
  assert.equal(clampTargetWords("bad"), 0);

  /* Chapter edits keep text as typed, clamp limits, and ignore bad status values. */
  let edited = updateChapter(workspace, "c1", { notes: "n".repeat(5000), text: "t".repeat(FIELD_LIMITS.text + 50), status: "bogus" });
  let chapter = chapterFor(edited.books[0], "c1");
  assert.equal(chapter.notes.length, FIELD_LIMITS.notes);
  assert.equal(chapter.text.length, FIELD_LIMITS.text);
  assert.equal(chapter.status, "draft");
  edited = updateChapter(edited, "c1", { status: "done" });
  assert.equal(chapterFor(edited.books[0], "c1").status, "done");
  assert.equal(updateChapter(edited, "missing", { text: "No" }), edited);
  assert.equal(startChapter(edited, "c1"), edited);
  assert.equal(startChapter(edited, "  "), edited);

  assert.equal(countWords(""), 0);
  assert.equal(countWords("   \n\t "), 0);
  assert.equal(countWords("Hello world"), 2);
  assert.equal(countWords("  one\n two   three  "), 3);
  assert.equal(countWords("don’t stop well-known 1984"), 4);
  assert.equal(countWords("word — word ... word"), 3);
  assert.equal(countWords("**Bold** title"), 2);
  assert.equal(localTodayIso(new Date(2026, 11, 28)), "2026-12-28");
  assert.equal(localTodayIso(new Date(2027, 0, 5)), "2027-01-05");
});

test("workspace parsing converts old outlines to targets, drops bad data and round-trips", () => {
  assert.deepEqual(parseBookStudioWorkspace(null), emptyBookStudioWorkspace());
  assert.deepEqual(parseBookStudioWorkspace("not json"), emptyBookStudioWorkspace());
  assert.deepEqual(parseBookStudioWorkspace(JSON.stringify({ books: [], version: 3 })), emptyBookStudioWorkspace());

  /* Version 1 book: the outline moves to the Book Bible, target words stay. */
  const legacy = parseBookStudioWorkspace(
    JSON.stringify({
      version: 1,
      books: [
        {
          id: "book-1",
          title: "  Clean   Title  ",
          author: "A".repeat(200),
          reader: 42,
          promise: "Learn to bake.",
          outline: [
            { id: "c1", title: "Old opening", targetWords: 1500 },
            { id: "c2", title: "Old second", targetWords: "bad" },
          ],
          chapters: [
            { id: "c1", text: "  Hello\r\nworld  ", notes: "  note  ", status: "done", updatedAt: "2026-01-01T00:00:00.000Z", extra: 1 },
            { id: "c1", text: "duplicate chapter" },
            { id: "gone", text: "Orphan draft is kept." },
            { id: "", text: "No id" },
          ],
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-02T00:00:00.000Z",
          unknown: true,
        },
      ],
      activeBookId: "missing",
    })
  );
  assert.equal(legacy.version, BOOK_STUDIO_VERSION);
  const first = legacy.books[0];
  assert.equal(first.title, "Clean Title");
  assert.equal(first.author.length, FIELD_LIMITS.author);
  assert.equal(first.reader, "");
  assert.equal("outline" in first, false);
  assert.deepEqual(first.targets, { c1: 1500 });
  assert.equal(first.chapters.length, 2);
  assert.equal(first.chapters[0].text, "Hello\nworld");
  assert.equal(first.chapters[0].notes, "note");
  assert.equal(first.chapters[0].status, "done");
  assert.equal("extra" in first.chapters[0], false);
  assert.equal(first.chapters[1].id, "gone");
  assert.equal(legacy.activeBookId, "book-1");
  assert.deepEqual(parseBookStudioWorkspace(JSON.stringify(legacy)), legacy);

  /* Version 2: explicit targets win, bad books and duplicate ids are handled. */
  const v2 = parseBookStudioWorkspace(
    JSON.stringify({
      version: 2,
      books: [
        {
          id: "book-1",
          title: "Second",
          outline: [{ id: "old", targetWords: 500 }],
          targets: { c1: 300, c2: 0, c3: "bad", "": 100, c4: -5 },
          chapters: [{ id: "c1", text: " Keep " }],
        },
        "bad book",
        { id: "book-1", title: "Duplicate book id" },
        { id: "book-3", title: "Third", targets: [], chapters: "bad" },
      ],
      activeBookId: "book-3",
    })
  );
  assert.equal(v2.books.length, 3);
  assert.equal(v2.books[0].id, "book-1");
  assert.notEqual(v2.books[2].id, "book-1");
  assert.deepEqual(v2.books[0].targets, { old: 500, c1: 300 });
  assert.deepEqual(v2.books[0].chapters.map((chapter) => chapter.text), ["Keep"]);
  assert.deepEqual(v2.books[2].targets, {});
  assert.deepEqual(v2.books[2].chapters, []);
  assert.equal(v2.activeBookId, "book-3");
  assert.deepEqual(parseBookStudioWorkspace(JSON.stringify(v2)), v2);
});

test("backup and restore keep books, chapters, targets and Book Bibles", () => {
  let studio = emptyBookStudioWorkspace();
  studio = createBook(studio, { title: "Book A", author: "Sam" });
  const a = studio.activeBookId;
  studio = createBook(studio, { title: "Book B" });
  const b = studio.activeBookId;

  let bible = emptyBibleWorkspace();
  bible = createBible(bible, a);
  bible = addBibleCard(bible, a);
  const cardId = bibleForBook(bible, a).outline[0].id;
  bible = updateBibleCard(bible, a, cardId, {
    title: "Opening",
    summary: "Mara opens the shop.",
    pov: "Mara",
    place: "River Street",
  });
  bible = createBible(bible, "ghost-book");
  bible = updateBibleCard(bible, "ghost-book", "ghost-card", { title: "Not a Studio book" });

  studio = selectBook(studio, a);
  studio = updateTargetWords(studio, cardId, 500);
  studio = startChapter(studio, cardId);
  studio = updateChapter(studio, cardId, { text: "Four little words here.", notes: "Keep this.", status: "done" });
  studio = selectBook(studio, b);

  const raw = buildStudioBackup(studio, bible, new Date("2026-03-04T05:06:07Z"));
  const envelope = JSON.parse(raw);
  assert.equal(envelope.format, BOOK_BACKUP_FORMAT);
  assert.equal(envelope.version, BOOK_BACKUP_VERSION);
  assert.equal(envelope.exportedAt, "2026-03-04T05:06:07.000Z");
  assert.equal(envelope.workspace.books.length, 2);
  assert.equal(envelope.bibles.length, 1);
  assert.equal(envelope.bibles[0].bookId, a);
  assert.equal("targetWords" in envelope.bibles[0].outline[0], false);

  const restored = parseStudioBackup(raw);
  assert.equal(restored.ok, true);
  assert.deepEqual(restored.workspace, studio);
  assert.equal(restored.workspace.activeBookId, b);
  assert.equal(restored.bibles.length, 1);
  assert.deepEqual(restored.bibles[0], bibleForBook(bible, a));
  assert.equal(restored.workspace.books.find((book) => book.id === a).targets[cardId], 500);
  assert.equal(restored.workspace.books.find((book) => book.id === a).chapters[0].text, "Four little words here.");

  const emptyBackup = parseStudioBackup(buildStudioBackup(emptyBookStudioWorkspace(), emptyBibleWorkspace()));
  assert.equal(emptyBackup.ok, true);
  assert.deepEqual(emptyBackup.workspace, emptyBookStudioWorkspace());
  assert.deepEqual(emptyBackup.bibles, []);

  const badJson = parseStudioBackup("not json");
  assert.equal(badJson.ok, false);
  assert.match(badJson.error, /not valid JSON/);
  const wrongFormat = parseStudioBackup(JSON.stringify({ format: "other", version: 2, workspace: studio }));
  assert.equal(wrongFormat.ok, false);
  assert.match(wrongFormat.error, /not a Book Studio backup/);
  const wrongVersion = parseStudioBackup(JSON.stringify({ ...envelope, version: 99 }));
  assert.equal(wrongVersion.ok, false);
  assert.match(wrongVersion.error, /version is not supported/);
  const noBooks = parseStudioBackup(JSON.stringify({ format: BOOK_BACKUP_FORMAT, version: 2, workspace: { books: "x" } }));
  assert.equal(noBooks.ok, false);
  assert.match(noBooks.error, /no book data/);
  const noWorkspace = parseStudioBackup(JSON.stringify({ format: BOOK_BACKUP_FORMAT, version: 2 }));
  assert.equal(noWorkspace.ok, false);

  /* A version 2 backup drops dirty Bible data and Bibles for books that are not in the backup. */
  const dirty = parseStudioBackup(
    JSON.stringify({
      format: BOOK_BACKUP_FORMAT,
      version: 2,
      workspace: {
        version: 2,
        activeBookId: "nope",
        books: [{ id: "b1", title: "  Dirty  ", targets: { c1: 150 }, chapters: [{ id: "c1", text: " One  word ", status: "done" }], junk: true }],
      },
      bibles: [
        { bookId: "b1", outline: [{ id: "c1", title: " Card ", pov: "P", extra: true }], characters: [{ name: " Ann ", traits: 5 }], world: { places: "  Town  ", junk: 1 }, junk: true },
        { bookId: "other-book", outline: [{ id: "c9", title: "Gone" }] },
        "bad bible",
      ],
    })
  );
  assert.equal(dirty.ok, true);
  assert.equal(dirty.workspace.activeBookId, "b1");
  assert.equal(dirty.workspace.books[0].title, "Dirty");
  assert.equal(dirty.workspace.books[0].chapters[0].text, "One  word");
  assert.equal("junk" in dirty.workspace.books[0], false);
  assert.equal(dirty.bibles.length, 1);
  assert.equal(dirty.bibles[0].bookId, "b1");
  assert.equal(dirty.bibles[0].outline[0].title, "Card");
  assert.equal(dirty.bibles[0].outline[0].pov, "P");
  assert.equal("extra" in dirty.bibles[0].outline[0], false);
  assert.equal(dirty.bibles[0].characters[0].name, "Ann");
  assert.equal(dirty.bibles[0].characters[0].traits, "");
  assert.equal(dirty.bibles[0].world.places, "Town");
  assert.equal("junk" in dirty.bibles[0], false);
  assert.equal(parseBibleWorkspace(JSON.stringify({ version: 1, bibles: dirty.bibles })).bibles.length, 1);

  /* A version 1 backup (outline inside the book) still restores and makes a Book Bible. */
  const oldBackup = parseStudioBackup(
    JSON.stringify({
      format: BOOK_BACKUP_FORMAT,
      version: 1,
      workspace: {
        version: 1,
        activeBookId: "old-book",
        books: [
          {
            id: "old-book",
            title: "Old Book",
            outline: [
              { id: "old-card", title: "Old Opening", summary: "Old summary", pov: "Mara", place: "Shop", targetWords: 1500 },
              { id: "old-card-2", title: "Old Second", targetWords: 0 },
            ],
            chapters: [{ id: "old-card", text: "Old draft text.", status: "done" }],
          },
        ],
      },
    })
  );
  assert.equal(oldBackup.ok, true);
  assert.equal(oldBackup.workspace.version, BOOK_STUDIO_VERSION);
  assert.equal("outline" in oldBackup.workspace.books[0], false);
  assert.deepEqual(oldBackup.workspace.books[0].targets, { "old-card": 1500 });
  assert.equal(oldBackup.workspace.books[0].chapters.length, 1);
  assert.equal(oldBackup.bibles.length, 1);
  assert.equal(oldBackup.bibles[0].bookId, "old-book");
  assert.deepEqual(
    oldBackup.bibles[0].outline.map((card) => ({ id: card.id, title: card.title, summary: card.summary, pov: card.pov, place: card.place })),
    [
      { id: "old-card", title: "Old Opening", summary: "Old summary", pov: "Mara", place: "Shop" },
      { id: "old-card-2", title: "Old Second", summary: "", pov: "", place: "" },
    ]
  );
  assert.equal("targetWords" in oldBackup.bibles[0].outline[0], false);

  const oldWithoutOutline = parseStudioBackup(
    JSON.stringify({
      format: BOOK_BACKUP_FORMAT,
      version: 1,
      workspace: { version: 1, activeBookId: "x", books: [{ id: "x", title: "No Outline", outline: [], chapters: [] }] },
    })
  );
  assert.equal(oldWithoutOutline.ok, true);
  assert.deepEqual(oldWithoutOutline.bibles, []);
});

test("whole-book wording check flags repeated words and phrases with match positions", () => {
  const c1 = "The old lantern glowed. She set the old lantern down. The old lantern was quiet.";
  const c2 =
    "The old lantern burned. He did not trust the old lantern. A lantern can fail. The room felt quiet. The mill stood quiet. The street lay quiet. The night grew quiet.";
  const chapters = [
    { id: "c1", text: c1 },
    { id: "c2", text: c2 },
  ];
  const report = checkWording(chapters);
  assert.equal(report.chaptersChecked, 2);
  assert.equal(report.wordsChecked, countWords(c1) + countWords(c2));

  /* Repeated words, most repeated first. Short words and grammar words stay out. */
  assert.deepEqual(
    report.words.map((flag) => [flag.key, flag.count, flag.chapterIds]),
    [
      ["lantern", 6, ["c1", "c2"]],
      ["quiet", 5, ["c1", "c2"]],
    ]
  );
  assert.equal(report.words.some((flag) => flag.key === "the" || flag.key === "old"), false);

  /* Each match keeps a position in its own chapter so the editor can select it. */
  const lantern = report.words[0];
  assert.equal(lantern.kind, "word");
  assert.equal(lantern.matches.length, 6);
  assert.deepEqual(lantern.matches[0], {
    chapterId: "c1",
    start: c1.indexOf("lantern"),
    end: c1.indexOf("lantern") + "lantern".length,
    snippet: lantern.matches[0].snippet,
  });
  assert.match(lantern.matches[0].snippet, /old lantern/);
  assert.equal(c1.slice(lantern.matches[0].start, lantern.matches[0].end), "lantern");
  assert.equal(c2.slice(lantern.matches[3].start, lantern.matches[3].end), "lantern");
  assert.equal(lantern.matches[3].chapterId, "c2");
  assert.equal(lantern.matches[5].chapterId, "c2");

  /* Repeated phrases: the longer phrase is kept and its shorter inner phrase is dropped. */
  assert.deepEqual(report.phrases.map((flag) => [flag.key, flag.count, flag.chapterIds]), [
    ["the old lantern", 5, ["c1", "c2"]],
  ]);
  const phrase = report.phrases[0];
  assert.equal(phrase.kind, "phrase");
  assert.equal(phrase.text, "The old lantern");
  assert.equal(phrase.matches.length, 5);
  assert.equal(c1.slice(phrase.matches[0].start, phrase.matches[0].end), "The old lantern");
  assert.equal(c2.slice(phrase.matches[3].start, phrase.matches[3].end), "The old lantern");

  /* The ignore list drops matches before the result is built. */
  const ignored = checkWording(chapters, {
    ignore: { words: ["LANTERN"], phrases: ["The  Old Lantern"] },
  });
  assert.deepEqual(ignored.words.map((flag) => flag.key), ["quiet"]);
  assert.deepEqual(ignored.phrases, []);
  const allIgnored = checkWording(chapters, {
    ignore: { words: ["lantern", "quiet"], phrases: ["the old lantern"] },
  });
  assert.deepEqual(allIgnored.words, []);
  assert.deepEqual(allIgnored.phrases, []);

  /* Ignoring a longer phrase lets the shorter phrase inside it show up again. */
  const mill = [{ id: "c1", text: "in the old mill. in the old mill. the old mill." }];
  assert.deepEqual(checkWording(mill).phrases.map((flag) => [flag.key, flag.count]), [["in the old mill", 2]]);
  assert.deepEqual(
    checkWording(mill, { ignore: { phrases: ["in the old mill", "in the old"] } }).phrases.map((flag) => [
      flag.key,
      flag.count,
    ]),
    [["the old mill", 3]]
  );

  /* Names passed in are skipped; otherwise a repeated name is flagged like any word. */
  const nameText = "Mara ran. Mara hid. Mara slept. Mara woke.";
  const named = checkWording([{ id: "c1", text: nameText }], { excludeWords: ["Mara Venn"] });
  assert.deepEqual(named.words, []);
  assert.deepEqual(named.phrases, []);
  const unnamed = checkWording([{ id: "c1", text: nameText }]);
  assert.deepEqual(unnamed.words.map((flag) => [flag.key, flag.count]), [["mara", 4]]);

  /* Thresholds: a word needs four uses, a phrase needs two and three to six words. */
  const below = checkWording([{ id: "c1", text: "Spark. Spark. Spark. Two words here. Two words here." }]);
  assert.equal(below.words.some((flag) => flag.key === "spark"), false);
  assert.deepEqual(below.phrases.map((flag) => flag.key), ["two words here"]);
  const shortPhrase = checkWording([{ id: "c1", text: "go home. go home." }]);
  assert.deepEqual(shortPhrase.phrases, []);
  const stopOnly = checkWording([{ id: "c1", text: "in the of. in the of." }]);
  assert.deepEqual(stopOnly.phrases, []);

  /* Blank chapters are skipped, and match lists cap while the count stays exact. */
  const blank = checkWording([{ id: "c1", text: "   \n " }, { id: "c2", text: "Spark spark spark." }]);
  assert.equal(blank.chaptersChecked, 1);
  const many = checkWording([{ id: "c1", text: Array.from({ length: 150 }, () => "thunder").join(" ") }]);
  const thunder = many.words.find((flag) => flag.key === "thunder");
  assert.equal(thunder.count, 150);
  assert.equal(thunder.matches.length, WORDING_LIMITS.maxMatchesPerFlag);
});

test("wording ignore list saves per book, cleans saved data and survives backup", () => {
  let workspace = createBook(emptyBookStudioWorkspace(), { title: "Book A" });
  assert.deepEqual(workspace.books[0].wordingIgnore, { words: [], phrases: [] });

  workspace = ignoreWording(workspace, "word", "  Lantern ");
  workspace = ignoreWording(workspace, "phrase", "The  Old Lantern");
  workspace = ignoreWording(workspace, "word", "   ");
  assert.deepEqual(workspace.books[0].wordingIgnore, { words: ["lantern"], phrases: ["the old lantern"] });
  assert.equal(ignoreWording(workspace, "word", "LANTERN"), workspace);

  /* A second book keeps its own ignore list. */
  const firstBookId = workspace.activeBookId;
  workspace = createBook(workspace, { title: "Book B" });
  workspace = ignoreWording(workspace, "word", "Quiet");
  assert.deepEqual(workspace.books.find((book) => book.id === firstBookId).wordingIgnore, {
    words: ["lantern"],
    phrases: ["the old lantern"],
  });
  assert.deepEqual(workspace.books.find((book) => book.id !== firstBookId).wordingIgnore, {
    words: ["quiet"],
    phrases: [],
  });

  workspace = selectBook(workspace, firstBookId);
  const removed = unignoreWording(workspace, "word", "LANTERN");
  assert.deepEqual(removed.books[0].wordingIgnore, { words: [], phrases: ["the old lantern"] });
  assert.equal(unignoreWording(removed, "word", "lantern"), removed);
  assert.equal(unignoreWording(removed, "phrase", ""), removed);
  assert.equal(ignoreWording(removed, "word", "   "), removed);
  workspace = removed;

  /* Saved data keeps the list clean: version 2 books get an empty list, bad items are dropped. */
  const parsed = parseBookStudioWorkspace(
    JSON.stringify({
      version: 2,
      books: [
        {
          id: "b1",
          title: "Older v2 book",
          wordingIgnore: {
            words: [" The ", "the", "", 42, "x".repeat(150), "a’board"],
            phrases: ["Old   Mill", "old mill"],
          },
        },
        { id: "b2", title: "No ignore list" },
      ],
      activeBookId: "b1",
    })
  );
  assert.equal(parsed.version, BOOK_STUDIO_VERSION);
  assert.deepEqual(parsed.books[0].wordingIgnore.words, [
    "the",
    "x".repeat(WORDING_LIMITS.maxIgnoreEntryLength),
    "a'board",
  ]);
  assert.deepEqual(parsed.books[0].wordingIgnore.phrases, ["old mill"]);
  assert.deepEqual(parsed.books[1].wordingIgnore, { words: [], phrases: [] });
  assert.equal(normalizeIgnoreEntry("  A  ‘quote’ "), "a 'quote'");
  assert.deepEqual(cleanIgnoreList("bad"), []);
  assert.deepEqual(parseBookStudioWorkspace(JSON.stringify({ books: [], version: 99 })), emptyBookStudioWorkspace());

  /* Backup keeps the ignore list; a version 2 backup without it still restores. */
  workspace = ignoreWording(workspace, "phrase", "In the Shadow");
  const raw = buildStudioBackup(workspace, emptyBibleWorkspace(), new Date("2026-04-01T00:00:00Z"));
  const envelope = JSON.parse(raw);
  assert.equal(envelope.version, BOOK_BACKUP_VERSION);
  assert.equal(envelope.workspace.version, BOOK_STUDIO_VERSION);
  const restored = parseStudioBackup(raw);
  assert.equal(restored.ok, true);
  assert.deepEqual(restored.workspace.books.find((book) => book.id === firstBookId).wordingIgnore, {
    words: [],
    phrases: ["the old lantern", "in the shadow"],
  });
  assert.deepEqual(parseBookStudioWorkspace(JSON.stringify(restored.workspace)), restored.workspace);

  const oldV2 = JSON.parse(raw);
  oldV2.version = 2;
  oldV2.workspace.version = 2;
  for (const book of oldV2.workspace.books) delete book.wordingIgnore;
  const old = parseStudioBackup(JSON.stringify(oldV2));
  assert.equal(old.ok, true);
  assert.deepEqual(old.workspace.books.find((book) => book.id === firstBookId).wordingIgnore, {
    words: [],
    phrases: [],
  });
});

test("exports pick chapters with text in outline order and build Markdown, text and file names", () => {
  let workspace = createBook(emptyBookStudioWorkspace(), { title: "The Small Bakery Handbook", author: "Sam Reed" });
  workspace = startChapter(workspace, "c1");
  workspace = updateChapter(workspace, "c1", {
    text: "Mara opened the shop.\r\nShe found no flour.",
    notes: "Secret note",
  });
  workspace = startChapter(workspace, "c3");
  workspace = updateChapter(workspace, "c3", { text: "   \n  " });
  workspace = startChapter(workspace, "c2");
  workspace = updateChapter(workspace, "c2", { text: "  The mill was quiet.  " });
  workspace = startChapter(workspace, "orphan");
  workspace = updateChapter(workspace, "orphan", { text: "Not in the outline." });
  const book = workspace.books[0];
  const cards = [
    { id: "c1", title: " The Empty Shop " },
    { id: "c3", title: "Empty Card" },
    { id: "c2", title: "   " },
  ];

  /* Only outline cards with text are exported, in outline order. Notes stay out. */
  const chapters = collectExportChapters(book, cards);
  assert.deepEqual(chapters, [
    {
      id: "c1",
      number: 1,
      title: "The Empty Shop",
      heading: "The Empty Shop",
      text: "Mara opened the shop.\nShe found no flour.",
    },
    { id: "c2", number: 3, title: "", heading: "Chapter 3", text: "The mill was quiet." },
  ]);

  const whole = createBookExport(book, cards, { kind: "book" });
  assert.equal(whole.scope, "book");
  assert.equal(whole.bookId, book.id);
  assert.equal(whole.title, "The Small Bakery Handbook");
  assert.equal(whole.author, "Sam Reed");
  assert.equal(whole.words, 12);
  assert.equal(whole.chapters.length, 2);

  assert.equal(
    buildMarkdown(whole),
    "# The Small Bakery Handbook\n\nBy Sam Reed\n\n## The Empty Shop\n\nMara opened the shop.\nShe found no flour.\n\n## Chapter 3\n\nThe mill was quiet.\n"
  );
  assert.equal(
    buildPlainText(whole),
    "The Small Bakery Handbook\n\nBy Sam Reed\n\nThe Empty Shop\n\nMara opened the shop.\nShe found no flour.\n\nChapter 3\n\nThe mill was quiet.\n"
  );
  assert.equal(buildMarkdown(whole).includes("Secret note"), false);
  assert.equal(buildPlainText(whole).includes("Not in the outline."), false);
  assert.equal(buildMarkdown(whole).includes("Empty Card"), false);

  /* One chapter: standalone heading and a line that names the book and author. */
  const one = createBookExport(book, cards, { kind: "chapter", chapterId: "c2" });
  assert.equal(one.scope, "chapter");
  assert.equal(one.words, 4);
  assert.deepEqual(one.chapters.map((chapter) => chapter.id), ["c2"]);
  assert.equal(buildMarkdown(one), "# Chapter 3\n\nFrom The Small Bakery Handbook by Sam Reed\n\nThe mill was quiet.\n");
  assert.equal(
    buildPlainText(one),
    "Chapter 3\n\nFrom The Small Bakery Handbook by Sam Reed\n\nThe mill was quiet.\n"
  );
  const titledOne = createBookExport(book, cards, { kind: "chapter", chapterId: "c1" });
  assert.equal(buildMarkdown(titledOne), "# The Empty Shop\n\nFrom The Small Bakery Handbook by Sam Reed\n\nMara opened the shop.\nShe found no flour.\n");

  /* An untitled book and a missing author still export cleanly. */
  let untitled = createBook(emptyBookStudioWorkspace());
  untitled = startChapter(untitled, "p1");
  untitled = updateChapter(untitled, "p1", { text: "Once." });
  const untitledDoc = createBookExport(untitled.books[0], [{ id: "p1", title: "Prologue" }], { kind: "book" });
  assert.equal(untitledDoc.title, "Untitled book");
  assert.equal(untitledDoc.author, "");
  assert.equal(untitledDoc.chapters[0].heading, "Prologue");
  assert.equal(buildMarkdown(untitledDoc), "# Untitled book\n\n## Prologue\n\nOnce.\n");
  const untitledOne = createBookExport(untitled.books[0], [{ id: "p1", title: "Prologue" }], {
    kind: "chapter",
    chapterId: "p1",
  });
  assert.equal(buildMarkdown(untitledOne), "# Prologue\n\nFrom Untitled book\n\nOnce.\n");

  /* Nothing to export: no chapter text, missing chapter, or no outline cards. */
  assert.equal(createBookExport(book, [{ id: "c3", title: "Empty" }], { kind: "book" }), null);
  assert.equal(createBookExport(book, cards, { kind: "chapter", chapterId: "c3" }), null);
  assert.equal(createBookExport(book, cards, { kind: "chapter", chapterId: "missing" }), null);
  assert.equal(createBookExport(book, [], { kind: "book" }), null);
  assert.deepEqual(collectExportChapters(book, []), []);

  /* File names come from the book and chapter titles. */
  assert.equal(exportFileName(whole, "markdown"), "the-small-bakery-handbook.md");
  assert.equal(exportFileName(whole, "text"), "the-small-bakery-handbook.txt");
  assert.equal(exportFileName(whole, "pdf"), "the-small-bakery-handbook.pdf");
  assert.equal(exportFileName(whole, "epub"), "the-small-bakery-handbook.epub");
  assert.equal(exportFileName(one, "markdown"), "the-small-bakery-handbook-chapter-3.md");
  assert.equal(exportFileName(titledOne, "epub"), "the-small-bakery-handbook-the-empty-shop.epub");
  assert.equal(exportFileName(untitledDoc, "pdf"), "untitled-book.pdf");
  assert.equal(exportFileName(untitledOne, "text"), "untitled-book-prologue.txt");
  const accent = { ...whole, title: "Café & Crème!" };
  assert.equal(exportFileName(accent, "pdf"), "cafe-creme.pdf");
  const longName = exportFileName({ ...whole, title: "A ".repeat(50) + "Very Long Book Title" }, "markdown");
  assert.ok(longName.length <= 64);
  assert.match(longName, /^[a-z0-9-]+\.md$/);
  assert.equal(longName.endsWith("-.md"), false);
});

test("PDF export is a readable A4 PDF with a title page and page breaks", async () => {
  const { PDFDocument } = await import("pdf-lib");
  let workspace = createBook(emptyBookStudioWorkspace(), {
    title: "The Small Bakery Handbook",
    author: "Sam Reed",
  });
  workspace = startChapter(workspace, "c1");
  workspace = updateChapter(workspace, "c1", { text: "Chapter one text." });
  workspace = startChapter(workspace, "c2");
  workspace = updateChapter(workspace, "c2", { text: "Chapter two text." });
  workspace = startChapter(workspace, "c3");
  workspace = updateChapter(workspace, "c3", {
    text: Array.from(
      { length: 160 },
      (_, index) => `Paragraph ${index + 1} of the long chapter with enough words to wrap across a line of the page.`
    ).join("\n"),
  });
  const book = workspace.books[0];
  const cards = [
    { id: "c1", title: "The Empty Shop" },
    { id: "c2", title: "The Old Mill" },
    { id: "c3", title: "" },
  ];

  const whole = createBookExport(book, cards, { kind: "book" });
  const bytes = await buildBookPdf(whole);
  assert.equal(new TextDecoder().decode(bytes.slice(0, 5)), "%PDF-");
  const pdf = await PDFDocument.load(bytes);
  assert.equal(pdf.getTitle(), "The Small Bakery Handbook");
  assert.equal(pdf.getAuthor(), "Sam Reed");
  assert.equal(pdf.getCreator(), "TryTools Book Studio");

  /* Two short chapters: title page plus one page for each chapter. */
  const two = createBookExport(book, cards.slice(0, 2), { kind: "book" });
  assert.equal((await PDFDocument.load(await buildBookPdf(two))).getPageCount(), 3);

  /* One chapter has no title page and starts on page 1. */
  const single = createBookExport(book, cards.slice(0, 2), { kind: "chapter", chapterId: "c2" });
  assert.equal((await PDFDocument.load(await buildBookPdf(single))).getPageCount(), 1);

  /* A long chapter carries on across pages; an untitled chapter gets its own page. */
  const long = createBookExport(book, cards, { kind: "chapter", chapterId: "c3" });
  const longPages = (await PDFDocument.load(await buildBookPdf(long))).getPageCount();
  assert.ok(longPages >= 3);
  const wholePages = (await PDFDocument.load(await buildBookPdf(whole))).getPageCount();
  assert.equal(wholePages, 1 + 1 + 1 + longPages);

  /* No author: the PDF still builds and has no author metadata. */
  const noAuthor = { ...two, author: "" };
  const noAuthorPdf = await PDFDocument.load(await buildBookPdf(noAuthor));
  assert.equal(noAuthorPdf.getAuthor(), undefined);
});

test("EPUB export is a zipped EPUB 3 book with chapters, nav and escaped text", async () => {
  const JSZip = (await import("jszip")).default;
  let workspace = createBook(emptyBookStudioWorkspace(), {
    title: "The Small Bakery Handbook",
    author: "Sam Reed",
  });
  workspace = startChapter(workspace, "c1");
  workspace = updateChapter(workspace, "c1", {
    text: 'Mara & Sam <b>met</b> "quietly".\nShe found no flour.',
  });
  workspace = startChapter(workspace, "c2");
  workspace = updateChapter(workspace, "c2", { text: "The mill was quiet." });
  const book = workspace.books[0];
  const cards = [
    { id: "c1", title: "The Empty Shop" },
    { id: "c2", title: "   " },
  ];
  const whole = createBookExport(book, cards, { kind: "book" });
  const bytes = await buildEpub(whole, new Date("2026-03-04T05:06:07.999Z"));

  /* The ZIP starts with the mimetype entry, stored without compression. */
  assert.deepEqual([...bytes.slice(0, 2)], [0x50, 0x4b]);
  assert.equal(bytes[8] | (bytes[9] << 8), 0);
  assert.equal(new TextDecoder().decode(bytes.slice(30, 38)), "mimetype");

  const zip = await JSZip.loadAsync(bytes);
  const names = Object.keys(zip.files)
    .filter((name) => !zip.files[name].dir)
    .sort();
  assert.deepEqual(names, [
    "META-INF/container.xml",
    "OEBPS/chapter-1.xhtml",
    "OEBPS/chapter-2.xhtml",
    "OEBPS/content.opf",
    "OEBPS/nav.xhtml",
    "OEBPS/style.css",
    "OEBPS/title.xhtml",
    "mimetype",
  ]);
  const read = (name) => zip.file(name).async("string");
  assert.equal(await read("mimetype"), "application/epub+zip");
  assert.match(await read("META-INF/container.xml"), /full-path="OEBPS\/content\.opf"/);

  const opf = await read("OEBPS/content.opf");
  assert.match(opf, /<dc:identifier id="book-id">urn:trytools:book-studio:book_/);
  assert.match(opf, /<dc:title>The Small Bakery Handbook<\/dc:title>/);
  assert.match(opf, /<dc:creator>Sam Reed<\/dc:creator>/);
  assert.match(opf, /<dc:language>en<\/dc:language>/);
  assert.match(opf, /<meta property="dcterms:modified">2026-03-04T05:06:07Z<\/meta>/);
  assert.match(opf, /properties="nav"/);
  assert.match(opf, /<item id="titlepage" href="title\.xhtml" media-type="application\/xhtml\+xml" \/>/);
  assert.match(opf, /<itemref idref="titlepage" \/>/);
  assert.equal((opf.match(/<itemref /g) ?? []).length, 3);

  const nav = await read("OEBPS/nav.xhtml");
  assert.match(nav, /epub:type="toc"/);
  assert.match(nav, /<a href="chapter-1\.xhtml">The Empty Shop<\/a>/);
  assert.match(nav, /<a href="chapter-2\.xhtml">Chapter 2<\/a>/);

  const chapterOne = await read("OEBPS/chapter-1.xhtml");
  assert.match(chapterOne, /<p class="chapter-number">Chapter 1<\/p>/);
  assert.match(chapterOne, /<h1>The Empty Shop<\/h1>/);
  assert.ok(chapterOne.includes('Mara &amp; Sam &lt;b&gt;met&lt;/b&gt; &quot;quietly&quot;.'));
  assert.equal((chapterOne.match(/<p class="first">/g) ?? []).length, 1);
  assert.equal((chapterOne.match(/<p(?: class="first")?>/g) ?? []).length, 2);
  const chapterTwo = await read("OEBPS/chapter-2.xhtml");
  assert.match(chapterTwo, /<h1>Chapter 2<\/h1>/);
  assert.equal(chapterTwo.includes("chapter-number"), false);
  assert.match(await read("OEBPS/title.xhtml"), /<h1>The Small Bakery Handbook<\/h1>/);
  assert.match(await read("OEBPS/style.css"), /font-family/);

  /* One chapter export: no title page, one chapter file, author kept and chapter in the identifier. */
  const single = createBookExport(book, cards, { kind: "chapter", chapterId: "c1" });
  const singleZip = await JSZip.loadAsync(await buildEpub(single, new Date("2026-03-04T05:06:07Z")));
  const singleNames = Object.keys(singleZip.files)
    .filter((name) => !singleZip.files[name].dir)
    .sort();
  assert.deepEqual(singleNames, [
    "META-INF/container.xml",
    "OEBPS/chapter-1.xhtml",
    "OEBPS/content.opf",
    "OEBPS/nav.xhtml",
    "OEBPS/style.css",
    "mimetype",
  ]);
  const singleOpf = await singleZip.file("OEBPS/content.opf").async("string");
  assert.match(singleOpf, /<dc:creator>Sam Reed<\/dc:creator>/);
  assert.equal(singleOpf.includes("title.xhtml"), false);
  assert.match(singleOpf, /:chapter:c1<\/dc:identifier>/);
  assert.equal((singleOpf.match(/<itemref /g) ?? []).length, 1);
  const singleChapter = await singleZip.file("OEBPS/chapter-1.xhtml").async("string");
  assert.match(singleChapter, /The Empty Shop/);
  assert.equal(singleChapter.includes("The mill was quiet."), false);

  /* An untitled book and missing author still make a valid package. */
  assert.equal(escapeXml(`a&b<c>"d"'e'`), "a&amp;b&lt;c&gt;&quot;d&quot;&apos;e&apos;");
  let untitled = createBook(emptyBookStudioWorkspace());
  untitled = startChapter(untitled, "p1");
  untitled = updateChapter(untitled, "p1", { text: "Once & twice." });
  const untitledDoc = createBookExport(untitled.books[0], [{ id: "p1", title: "Prologue" }], { kind: "book" });
  const untitledZip = await JSZip.loadAsync(await buildEpub(untitledDoc, new Date("2026-03-04T05:06:07Z")));
  const untitledOpf = await untitledZip.file("OEBPS/content.opf").async("string");
  assert.match(untitledOpf, /<dc:title>Untitled book<\/dc:title>/);
  assert.equal(untitledOpf.includes("<dc:creator>"), false);
  const untitledTitle = await untitledZip.file("OEBPS/title.xhtml").async("string");
  assert.equal(untitledTitle.includes("byline"), false);
});
