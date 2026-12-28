import test from "node:test";
import assert from "node:assert/strict";
import {
  BIBLE_LIMITS,
  BOOK_BIBLE_VERSION,
  MAX_BIBLES,
  MAX_CHARACTERS,
  MAX_OUTLINE_CARDS,
  addCharacter,
  addOutlineCard,
  bibleForBook,
  createBible,
  deleteBibleForBook,
  emptyBibleWorkspace,
  emptyWorld,
  mergeBibles,
  moveCharacter,
  moveOutlineCard,
  outlineForBook,
  parseBibleWorkspace,
  removeCharacter,
  removeOutlineCard,
  updateCharacter,
  updateOutlineCard,
  updateWorld,
} from "../src/lib/book-bible/engine.ts";
import { migrateLegacyStudioData } from "../src/lib/book-bible/migrate.ts";
import { BOOK_STUDIO_VERSION, createBook, emptyBookStudioWorkspace } from "../src/lib/book-studio/engine.ts";

test("bibles are created once per book, merged, and deleted by book id", () => {
  const empty = emptyBibleWorkspace();
  assert.deepEqual(empty, { version: BOOK_BIBLE_VERSION, bibles: [] });
  assert.deepEqual(emptyWorld(), { places: "", rules: "", timeline: "", terms: "" });
  assert.equal(bibleForBook(empty, "book-1"), undefined);
  assert.deepEqual(outlineForBook(empty, "book-1"), []);

  let workspace = createBible(empty, "  book-1  ", new Date("2026-02-03T04:05:06Z"));
  assert.equal(workspace.bibles.length, 1);
  const bible = workspace.bibles[0];
  assert.equal(bible.bookId, "book-1");
  assert.deepEqual(bible.characters, []);
  assert.deepEqual(bible.world, emptyWorld());
  assert.deepEqual(bible.outline, []);
  assert.equal(bible.createdAt, "2026-02-03T04:05:06.000Z");
  assert.equal(bible.updatedAt, bible.createdAt);
  assert.equal(bibleForBook(workspace, "book-1"), bible);

  assert.equal(createBible(workspace, "book-1"), workspace);
  assert.equal(createBible(workspace, "   "), workspace);

  let many = empty;
  for (let i = 0; i < MAX_BIBLES + 2; i += 1) many = createBible(many, `book-${i}`);
  assert.equal(many.bibles.length, MAX_BIBLES);
  assert.equal(createBible(many, "one-more"), many);

  workspace = addCharacter(workspace, "book-1");
  const characterId = bibleForBook(workspace, "book-1").characters[0].id;
  workspace = updateCharacter(workspace, "book-1", characterId, { name: "Mara" });
  const custom = bibleForBook(workspace, "book-1");
  assert.equal(custom.characters[0].name, "Mara");

  /* Merge replaces a Bible with the same book id and adds a new one. */
  const replacement = { ...custom, characters: [], outline: [{ id: "x", title: "Replaced", summary: "", pov: "", place: "" }] };
  const incoming = [
    replacement,
    { ...custom, bookId: "book-2", characters: [], outline: [] },
  ];
  const merged = mergeBibles(workspace, incoming);
  assert.equal(merged.bibles.length, 2);
  assert.equal(bibleForBook(merged, "book-1").outline[0].title, "Replaced");
  assert.equal(bibleForBook(merged, "book-1").characters.length, 0);
  assert.equal(bibleForBook(merged, "book-2").bookId, "book-2");
  assert.equal(mergeBibles(merged, []), merged);
  assert.equal(mergeBibles(merged, [bibleForBook(merged, "book-2")]), merged);

  const deleted = deleteBibleForBook(merged, "book-1");
  assert.deepEqual(deleted.bibles.map((item) => item.bookId), ["book-2"]);
  assert.equal(deleteBibleForBook(deleted, "missing"), deleted);
});

test("characters add, edit with limits, reorder and remove", () => {
  let workspace = createBible(emptyBibleWorkspace(), "book-1");
  workspace = addCharacter(workspace, "book-1");
  workspace = addCharacter(workspace, "book-1");
  workspace = addCharacter(workspace, "book-1");
  const [first, second, third] = bibleForBook(workspace, "book-1").characters;
  assert.equal(workspace.bibles[0].characters.length, 3);
  assert.equal(new Set([first.id, second.id, third.id]).size, 3);
  assert.deepEqual(
    { name: first.name, role: first.role, traits: first.traits, voice: first.voice, arc: first.arc },
    { name: "", role: "", traits: "", voice: "", arc: "" }
  );

  workspace = updateCharacter(workspace, "book-1", first.id, {
    name: "Mara",
    role: "Baker",
    traits: "Tall and calm",
    voice: "Short sentences",
    arc: "Wants to save the shop",
  });
  let character = bibleForBook(workspace, "book-1").characters[0];
  assert.equal(character.name, "Mara");
  assert.equal(character.role, "Baker");
  assert.equal(character.traits, "Tall and calm");
  assert.equal(character.voice, "Short sentences");
  assert.equal(character.arc, "Wants to save the shop");

  workspace = updateCharacter(workspace, "book-1", first.id, {
    name: "n".repeat(200),
    role: "r".repeat(200),
    traits: "t".repeat(900),
    voice: "v".repeat(900),
    arc: "a".repeat(900),
    bogus: "drop",
  });
  character = bibleForBook(workspace, "book-1").characters[0];
  assert.equal(character.name.length, BIBLE_LIMITS.name);
  assert.equal(character.role.length, BIBLE_LIMITS.role);
  assert.equal(character.traits.length, BIBLE_LIMITS.traits);
  assert.equal(character.voice.length, BIBLE_LIMITS.voice);
  assert.equal(character.arc.length, BIBLE_LIMITS.arc);
  assert.equal("bogus" in character, false);
  assert.equal(updateCharacter(workspace, "book-1", "missing", { name: "No" }), workspace);
  assert.equal(updateCharacter(workspace, "no-book", first.id, { name: "No" }), workspace);

  workspace = moveCharacter(workspace, "book-1", second.id, 1);
  assert.deepEqual(bibleForBook(workspace, "book-1").characters.map((item) => item.id), [first.id, third.id, second.id]);
  assert.equal(moveCharacter(workspace, "book-1", first.id, -1), workspace);
  assert.equal(moveCharacter(workspace, "book-1", second.id, 1), workspace);
  workspace = moveCharacter(workspace, "book-1", second.id, -1);
  assert.deepEqual(bibleForBook(workspace, "book-1").characters.map((item) => item.id), [first.id, second.id, third.id]);

  workspace = removeCharacter(workspace, "book-1", second.id);
  assert.deepEqual(bibleForBook(workspace, "book-1").characters.map((item) => item.id), [first.id, third.id]);
  assert.equal(removeCharacter(workspace, "book-1", "missing"), workspace);

  let full = createBible(emptyBibleWorkspace(), "book-1");
  for (let i = 0; i < MAX_CHARACTERS + 1; i += 1) full = addCharacter(full, "book-1");
  assert.equal(full.bibles[0].characters.length, MAX_CHARACTERS);
});

test("world notes update with limits and stay in the book", () => {
  let workspace = createBible(emptyBibleWorkspace(), "book-1");
  workspace = createBible(workspace, "book-2");
  workspace = updateWorld(workspace, "book-1", {
    places: "River Street and the old mill.",
    rules: "No magic. Bread takes a full day.",
    timeline: "Ten years ago the mill closed.",
    terms: "The Long Rise: the overnight proof.",
    bogus: "drop",
  });
  const world = bibleForBook(workspace, "book-1").world;
  assert.equal(world.places, "River Street and the old mill.");
  assert.equal(world.rules, "No magic. Bread takes a full day.");
  assert.equal(world.timeline, "Ten years ago the mill closed.");
  assert.equal(world.terms, "The Long Rise: the overnight proof.");
  assert.equal("bogus" in world, false);
  assert.deepEqual(bibleForBook(workspace, "book-2").world, emptyWorld());

  workspace = updateWorld(workspace, "book-1", {
    places: "p".repeat(9000),
    rules: "r".repeat(9000),
    timeline: "t".repeat(9000),
    terms: "w".repeat(9000),
  });
  const big = bibleForBook(workspace, "book-1").world;
  assert.equal(big.places.length, BIBLE_LIMITS.places);
  assert.equal(big.rules.length, BIBLE_LIMITS.rules);
  assert.equal(big.timeline.length, BIBLE_LIMITS.timeline);
  assert.equal(big.terms.length, BIBLE_LIMITS.terms);
  assert.equal(updateWorld(workspace, "book-1", {}), workspace);
  assert.equal(updateWorld(workspace, "missing", { places: "No" }), workspace);
});

test("outline cards add, edit with limits, reorder and remove", () => {
  let workspace = createBible(emptyBibleWorkspace(), "book-1");
  workspace = addOutlineCard(workspace, "book-1");
  workspace = addOutlineCard(workspace, "book-1");
  workspace = addOutlineCard(workspace, "book-1");
  const [c1, c2, c3] = bibleForBook(workspace, "book-1").outline;
  assert.equal(workspace.bibles[0].outline.length, 3);
  assert.equal(new Set([c1.id, c2.id, c3.id]).size, 3);
  assert.ok(workspace.bibles[0].outline.every((card) => card.title === "" && card.summary === "" && card.pov === "" && card.place === "" && !("targetWords" in card)));

  workspace = updateOutlineCard(workspace, "book-1", c1.id, {
    title: "The Empty Shop",
    summary: "Mara opens the shop and finds no flour.",
    pov: "Mara",
    place: "River Street",
  });
  let card = bibleForBook(workspace, "book-1").outline[0];
  assert.equal(card.title, "The Empty Shop");
  assert.equal(card.summary, "Mara opens the shop and finds no flour.");
  assert.equal(card.pov, "Mara");
  assert.equal(card.place, "River Street");

  workspace = updateOutlineCard(workspace, "book-1", c1.id, {
    title: "x".repeat(300),
    summary: "y".repeat(900),
    pov: "z".repeat(200),
    place: "p".repeat(200),
    targetWords: 1500,
  });
  card = bibleForBook(workspace, "book-1").outline[0];
  assert.equal(card.title.length, BIBLE_LIMITS.title);
  assert.equal(card.summary.length, BIBLE_LIMITS.summary);
  assert.equal(card.pov.length, BIBLE_LIMITS.pov);
  assert.equal(card.place.length, BIBLE_LIMITS.place);
  assert.equal("targetWords" in card, false);
  assert.equal(updateOutlineCard(workspace, "book-1", "missing", { title: "No" }), workspace);

  workspace = moveOutlineCard(workspace, "book-1", c1.id, 1);
  assert.deepEqual(bibleForBook(workspace, "book-1").outline.map((item) => item.id), [c2.id, c1.id, c3.id]);
  assert.equal(moveOutlineCard(workspace, "book-1", c2.id, -1), workspace);
  assert.equal(moveOutlineCard(workspace, "book-1", c3.id, 1), workspace);
  workspace = moveOutlineCard(workspace, "book-1", c3.id, -1);
  assert.deepEqual(bibleForBook(workspace, "book-1").outline.map((item) => item.id), [c2.id, c3.id, c1.id]);

  workspace = removeOutlineCard(workspace, "book-1", c2.id);
  assert.deepEqual(bibleForBook(workspace, "book-1").outline.map((item) => item.id), [c3.id, c1.id]);
  assert.equal(removeOutlineCard(workspace, "book-1", "missing"), workspace);

  let full = createBible(emptyBibleWorkspace(), "book-1");
  for (let i = 0; i < MAX_OUTLINE_CARDS + 1; i += 1) full = addOutlineCard(full, "book-1");
  assert.equal(full.bibles[0].outline.length, MAX_OUTLINE_CARDS);
  assert.equal(addOutlineCard(full, "book-1"), full);
});

test("Bible parsing cleans bad data and round-trips", () => {
  assert.deepEqual(parseBibleWorkspace(null), emptyBibleWorkspace());
  assert.deepEqual(parseBibleWorkspace("not json"), emptyBibleWorkspace());
  assert.deepEqual(parseBibleWorkspace(JSON.stringify({ bibles: [], version: 2 })), emptyBibleWorkspace());
  assert.deepEqual(parseBibleWorkspace(JSON.stringify({ version: 1, bibles: "x" })), emptyBibleWorkspace());

  const parsed = parseBibleWorkspace(
    JSON.stringify({
      version: 1,
      bibles: [
        {
          bookId: " b1 ",
          characters: [
            { id: "ch1", name: "  Mara   Venn  ", role: "Baker", traits: "Tall\r\nCalm", voice: 42, arc: "a".repeat(900), extra: true },
            { id: "ch1", name: "Duplicate id" },
            { name: "No id" },
            "bad character",
          ],
          world: { places: "  River Street  ", rules: 5, timeline: "t".repeat(9000), terms: null, extra: true },
          outline: [
            { id: "c1", title: "  Start   here  ", summary: "Line one\r\nLine two", pov: "Mara", place: "Shop", targetWords: 500, extra: true },
            { id: "c1", title: "Duplicate id" },
            { title: "No id" },
            { id: "c2", title: "x".repeat(300) },
          ],
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-02T00:00:00.000Z",
          unknown: true,
        },
        { bookId: "b1", characters: [] },
        { bookId: "   " },
        "bad bible",
      ],
      unknown: true,
    })
  );
  assert.equal(parsed.version, BOOK_BIBLE_VERSION);
  assert.equal(parsed.bibles.length, 1);
  const bible = parsed.bibles[0];
  assert.equal(bible.bookId, "b1");
  assert.equal("unknown" in bible, false);
  assert.equal(bible.createdAt, "2026-01-01T00:00:00.000Z");
  assert.equal(bible.updatedAt, "2026-01-02T00:00:00.000Z");

  assert.equal(bible.characters.length, 3);
  const first = bible.characters[0];
  assert.equal(first.name, "Mara Venn");
  assert.equal(first.role, "Baker");
  assert.equal(first.traits, "Tall\nCalm");
  assert.equal(first.voice, "");
  assert.equal(first.arc.length, BIBLE_LIMITS.arc);
  assert.equal("extra" in first, false);
  assert.notEqual(bible.characters[1].id, "ch1");
  assert.equal(bible.characters[1].name, "Duplicate id");
  assert.ok(bible.characters[2].id.length > 0);
  assert.equal(new Set(bible.characters.map((item) => item.id)).size, 3);

  assert.equal(bible.world.places, "River Street");
  assert.equal(bible.world.rules, "");
  assert.equal(bible.world.timeline.length, BIBLE_LIMITS.timeline);
  assert.equal(bible.world.terms, "");
  assert.equal("extra" in bible.world, false);

  assert.equal(bible.outline.length, 4);
  const card = bible.outline[0];
  assert.equal(card.title, "Start here");
  assert.equal(card.summary, "Line one\nLine two");
  assert.equal(card.pov, "Mara");
  assert.equal(card.place, "Shop");
  assert.equal("targetWords" in card, false);
  assert.equal("extra" in card, false);
  assert.notEqual(bible.outline[1].id, "c1");
  assert.ok(bible.outline[2].id.length > 0);
  assert.equal(bible.outline[3].title.length, BIBLE_LIMITS.title);
  assert.equal(new Set(bible.outline.map((item) => item.id)).size, 4);
  assert.deepEqual(parseBibleWorkspace(JSON.stringify(parsed)), parsed);
});

test("old Book Studio outlines move into the Book Bible once", () => {
  const legacy = JSON.stringify({
    version: 1,
    activeBookId: "book-1",
    books: [
      {
        id: "book-1",
        title: "Old Book",
        outline: [
          { id: "card-1", title: "Old Opening", summary: "Old summary", pov: "Mara", place: "Shop", targetWords: 1500 },
          { id: "card-2", title: "Old Second", summary: "", pov: "", place: "", targetWords: 0 },
        ],
        chapters: [{ id: "card-1", text: "Draft text here.", status: "done" }],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-02T00:00:00.000Z",
      },
      { id: "book-2", title: "No Outline Book", outline: [], chapters: [] },
    ],
  });

  const migrated = migrateLegacyStudioData(legacy, null);
  assert.equal(migrated.bibleChanged, true);
  assert.equal(migrated.studio.version, BOOK_STUDIO_VERSION);
  const oldBook = migrated.studio.books.find((book) => book.id === "book-1");
  assert.equal("outline" in oldBook, false);
  assert.deepEqual(oldBook.targets, { "card-1": 1500 });
  assert.equal(oldBook.chapters.length, 1);
  assert.equal(oldBook.chapters[0].id, "card-1");

  assert.equal(migrated.bible.bibles.length, 1);
  const bible = migrated.bible.bibles[0];
  assert.equal(bible.bookId, "book-1");
  assert.deepEqual(bible.characters, []);
  assert.deepEqual(bible.world, emptyWorld());
  assert.deepEqual(
    bible.outline.map((card) => ({ id: card.id, title: card.title, summary: card.summary, pov: card.pov, place: card.place })),
    [
      { id: "card-1", title: "Old Opening", summary: "Old summary", pov: "Mara", place: "Shop" },
      { id: "card-2", title: "Old Second", summary: "", pov: "", place: "" },
    ]
  );
  assert.ok(bible.outline.every((card) => !("targetWords" in card)));
  assert.equal(bibleForBook(migrated.bible, "book-2"), undefined);

  /* A second run finds nothing left to move. */
  const second = migrateLegacyStudioData(JSON.stringify(migrated.studio), JSON.stringify(migrated.bible));
  assert.equal(second.bibleChanged, false);
  assert.deepEqual(second.bible, migrated.bible);
  assert.deepEqual(second.studio, migrated.studio);

  /* An existing Book Bible is never overwritten by old outline data. */
  let existing = createBible(emptyBibleWorkspace(), "book-1");
  existing = addCharacter(existing, "book-1");
  const kept = migrateLegacyStudioData(legacy, JSON.stringify(existing));
  assert.equal(kept.bibleChanged, false);
  assert.equal(kept.bible.bibles[0].characters.length, 1);
  assert.deepEqual(kept.bible.bibles[0].outline, []);

  /* Version 2 Book Studio data has no old outline to move. */
  const v2Studio = createBook(emptyBookStudioWorkspace(), { title: "Fresh Book" });
  const fresh = migrateLegacyStudioData(JSON.stringify(v2Studio), null);
  assert.equal(fresh.bibleChanged, false);
  assert.deepEqual(fresh.bible, emptyBibleWorkspace());
  assert.equal(fresh.studio.books.length, 1);

  assert.equal(migrateLegacyStudioData(null, null).bibleChanged, false);
  assert.equal(migrateLegacyStudioData("not json", "not json").bibleChanged, false);
});
