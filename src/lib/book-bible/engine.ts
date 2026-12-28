/**
 * Book Bible Builder: local-first characters, world and outline for each book.
 * Pure helpers with no React, browser or server imports so the same code
 * runs in the page and in node tests.
 */

export const BOOK_BIBLE_KEY = "trytools-book-bible-builder-v1";
export const BOOK_BIBLE_VERSION = 1;
export const MAX_BIBLES = 12;
export const MAX_CHARACTERS = 100;
export const MAX_OUTLINE_CARDS = 200;

export const BIBLE_LIMITS = {
  name: 80,
  role: 80,
  traits: 500,
  voice: 400,
  arc: 500,
  places: 4000,
  rules: 4000,
  timeline: 4000,
  terms: 4000,
  title: 120,
  summary: 600,
  pov: 80,
  place: 80,
} as const;

export type Character = {
  id: string;
  name: string;
  role: string;
  traits: string;
  voice: string;
  arc: string;
};

export type World = {
  places: string;
  rules: string;
  timeline: string;
  terms: string;
};

export type OutlineCard = {
  id: string;
  title: string;
  summary: string;
  pov: string;
  place: string;
};

export type Bible = {
  bookId: string;
  characters: Character[];
  world: World;
  outline: OutlineCard[];
  createdAt: string;
  updatedAt: string;
};

export type BibleWorkspace = {
  version: number;
  bibles: Bible[];
};

export type CharacterPatch = Partial<Pick<Character, "name" | "role" | "traits" | "voice" | "arc">>;
export type OutlineCardPatch = Partial<Pick<OutlineCard, "title" | "summary" | "pov" | "place">>;

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

let idSequence = 0;

export function newBibleId(prefix: string): string {
  idSequence += 1;
  const cryptoObj = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  const random =
    cryptoObj && typeof cryptoObj.randomUUID === "function"
      ? cryptoObj.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}${idSequence.toString(36)}_${random}`;
}

function editText(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function loadText(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\r\n?/g, "\n").slice(0, max).trim() : "";
}

function loadLine(value: unknown, max: number): string {
  return loadText(value, max).replace(/\s+/g, " ");
}

export function emptyWorld(): World {
  return { places: "", rules: "", timeline: "", terms: "" };
}

export function emptyBibleWorkspace(): BibleWorkspace {
  return { version: BOOK_BIBLE_VERSION, bibles: [] };
}

export function bibleForBook(workspace: BibleWorkspace, bookId: string): Bible | undefined {
  return workspace.bibles.find((bible) => bible.bookId === bookId);
}

export function outlineForBook(workspace: BibleWorkspace, bookId: string): OutlineCard[] {
  return bibleForBook(workspace, bookId)?.outline ?? [];
}

/* ------------------------------------------------------------------ */
/* Bibles                                                              */
/* ------------------------------------------------------------------ */

export function createBible(
  workspace: BibleWorkspace,
  bookId: string,
  now: Date = new Date()
): BibleWorkspace {
  const id = bookId.trim().slice(0, 80);
  if (!id) return workspace;
  if (workspace.bibles.some((bible) => bible.bookId === id)) return workspace;
  if (workspace.bibles.length >= MAX_BIBLES) return workspace;
  const iso = now.toISOString();
  const bible: Bible = {
    bookId: id,
    characters: [],
    world: emptyWorld(),
    outline: [],
    createdAt: iso,
    updatedAt: iso,
  };
  return { ...workspace, version: BOOK_BIBLE_VERSION, bibles: [...workspace.bibles, bible] };
}

export function deleteBibleForBook(workspace: BibleWorkspace, bookId: string): BibleWorkspace {
  const bibles = workspace.bibles.filter((bible) => bible.bookId !== bookId);
  if (bibles.length === workspace.bibles.length) return workspace;
  return { ...workspace, bibles };
}

/** Replaces Bible records with the same book id and adds new ones. */
export function mergeBibles(workspace: BibleWorkspace, incoming: Bible[]): BibleWorkspace {
  if (incoming.length === 0) return workspace;
  const bibles = [...workspace.bibles];
  let changed = false;
  for (const bible of incoming) {
    const index = bibles.findIndex((item) => item.bookId === bible.bookId);
    if (index >= 0) {
      if (JSON.stringify(bibles[index]) !== JSON.stringify(bible)) {
        bibles[index] = bible;
        changed = true;
      }
    } else if (bibles.length < MAX_BIBLES) {
      bibles.push(bible);
      changed = true;
    }
  }
  return changed ? { ...workspace, bibles } : workspace;
}

function mapBible(
  workspace: BibleWorkspace,
  bookId: string,
  change: (bible: Bible) => Bible
): BibleWorkspace {
  const index = workspace.bibles.findIndex((bible) => bible.bookId === bookId);
  if (index < 0) return workspace;
  const current = workspace.bibles[index];
  const next = change(current);
  if (next === current) return workspace;
  const bibles = [...workspace.bibles];
  bibles[index] = { ...next, updatedAt: new Date().toISOString() };
  return { ...workspace, bibles };
}

/* ------------------------------------------------------------------ */
/* Characters                                                          */
/* ------------------------------------------------------------------ */

export function addCharacter(workspace: BibleWorkspace, bookId: string): BibleWorkspace {
  return mapBible(workspace, bookId, (bible) => {
    if (bible.characters.length >= MAX_CHARACTERS) return bible;
    const character: Character = {
      id: newBibleId("char"),
      name: "",
      role: "",
      traits: "",
      voice: "",
      arc: "",
    };
    return { ...bible, characters: [...bible.characters, character] };
  });
}

export function updateCharacter(
  workspace: BibleWorkspace,
  bookId: string,
  characterId: string,
  patch: CharacterPatch
): BibleWorkspace {
  return mapBible(workspace, bookId, (bible) => {
    const index = bible.characters.findIndex((character) => character.id === characterId);
    if (index < 0) return bible;
    const character = bible.characters[index];
    const next: Character = {
      ...character,
      ...(typeof patch.name === "string" ? { name: editText(patch.name, BIBLE_LIMITS.name) } : {}),
      ...(typeof patch.role === "string" ? { role: editText(patch.role, BIBLE_LIMITS.role) } : {}),
      ...(typeof patch.traits === "string" ? { traits: editText(patch.traits, BIBLE_LIMITS.traits) } : {}),
      ...(typeof patch.voice === "string" ? { voice: editText(patch.voice, BIBLE_LIMITS.voice) } : {}),
      ...(typeof patch.arc === "string" ? { arc: editText(patch.arc, BIBLE_LIMITS.arc) } : {}),
    };
    const characters = [...bible.characters];
    characters[index] = next;
    return { ...bible, characters };
  });
}

export function moveCharacter(
  workspace: BibleWorkspace,
  bookId: string,
  characterId: string,
  direction: -1 | 1
): BibleWorkspace {
  return mapBible(workspace, bookId, (bible) => {
    const index = bible.characters.findIndex((character) => character.id === characterId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= bible.characters.length) return bible;
    const characters = [...bible.characters];
    characters[index] = bible.characters[target];
    characters[target] = bible.characters[index];
    return { ...bible, characters };
  });
}

export function removeCharacter(workspace: BibleWorkspace, bookId: string, characterId: string): BibleWorkspace {
  return mapBible(workspace, bookId, (bible) => {
    if (!bible.characters.some((character) => character.id === characterId)) return bible;
    return { ...bible, characters: bible.characters.filter((character) => character.id !== characterId) };
  });
}

/* ------------------------------------------------------------------ */
/* World                                                               */
/* ------------------------------------------------------------------ */

export type WorldPatch = Partial<Record<keyof World, string>>;

export function updateWorld(workspace: BibleWorkspace, bookId: string, patch: WorldPatch): BibleWorkspace {
  return mapBible(workspace, bookId, (bible) => {
    const next: World = { ...bible.world };
    let changed = false;
    for (const field of ["places", "rules", "timeline", "terms"] as const) {
      const value = patch[field];
      if (typeof value === "string") {
        const clipped = editText(value, BIBLE_LIMITS[field]);
        if (clipped !== bible.world[field]) {
          next[field] = clipped;
          changed = true;
        }
      }
    }
    return changed ? { ...bible, world: next } : bible;
  });
}

/* ------------------------------------------------------------------ */
/* Outline                                                             */
/* ------------------------------------------------------------------ */

export function addOutlineCard(workspace: BibleWorkspace, bookId: string): BibleWorkspace {
  return mapBible(workspace, bookId, (bible) => {
    if (bible.outline.length >= MAX_OUTLINE_CARDS) return bible;
    const card: OutlineCard = { id: newBibleId("card"), title: "", summary: "", pov: "", place: "" };
    return { ...bible, outline: [...bible.outline, card] };
  });
}

export function updateOutlineCard(
  workspace: BibleWorkspace,
  bookId: string,
  cardId: string,
  patch: OutlineCardPatch
): BibleWorkspace {
  return mapBible(workspace, bookId, (bible) => {
    const index = bible.outline.findIndex((card) => card.id === cardId);
    if (index < 0) return bible;
    const card = bible.outline[index];
    const next: OutlineCard = {
      ...card,
      ...(typeof patch.title === "string" ? { title: editText(patch.title, BIBLE_LIMITS.title) } : {}),
      ...(typeof patch.summary === "string" ? { summary: editText(patch.summary, BIBLE_LIMITS.summary) } : {}),
      ...(typeof patch.pov === "string" ? { pov: editText(patch.pov, BIBLE_LIMITS.pov) } : {}),
      ...(typeof patch.place === "string" ? { place: editText(patch.place, BIBLE_LIMITS.place) } : {}),
    };
    const outline = [...bible.outline];
    outline[index] = next;
    return { ...bible, outline };
  });
}

export function moveOutlineCard(
  workspace: BibleWorkspace,
  bookId: string,
  cardId: string,
  direction: -1 | 1
): BibleWorkspace {
  return mapBible(workspace, bookId, (bible) => {
    const index = bible.outline.findIndex((card) => card.id === cardId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= bible.outline.length) return bible;
    const outline = [...bible.outline];
    outline[index] = bible.outline[target];
    outline[target] = bible.outline[index];
    return { ...bible, outline };
  });
}

export function removeOutlineCard(workspace: BibleWorkspace, bookId: string, cardId: string): BibleWorkspace {
  return mapBible(workspace, bookId, (bible) => {
    if (!bible.outline.some((card) => card.id === cardId)) return bible;
    return { ...bible, outline: bible.outline.filter((card) => card.id !== cardId) };
  });
}

/* ------------------------------------------------------------------ */
/* Workspace parsing                                                   */
/* ------------------------------------------------------------------ */

function parseCharacters(value: unknown): Character[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const characters: Character[] = [];
  for (const item of value.slice(0, MAX_CHARACTERS)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const row = asRecord(item);
    let id = typeof row.id === "string" ? row.id.trim().slice(0, 80) : "";
    if (!id || seen.has(id)) id = newBibleId("char");
    seen.add(id);
    characters.push({
      id,
      name: loadLine(row.name, BIBLE_LIMITS.name),
      role: loadLine(row.role, BIBLE_LIMITS.role),
      traits: loadText(row.traits, BIBLE_LIMITS.traits),
      voice: loadText(row.voice, BIBLE_LIMITS.voice),
      arc: loadText(row.arc, BIBLE_LIMITS.arc),
    });
  }
  return characters;
}

function parseWorld(value: unknown): World {
  const row = asRecord(value);
  return {
    places: loadText(row.places, BIBLE_LIMITS.places),
    rules: loadText(row.rules, BIBLE_LIMITS.rules),
    timeline: loadText(row.timeline, BIBLE_LIMITS.timeline),
    terms: loadText(row.terms, BIBLE_LIMITS.terms),
  };
}

function parseOutline(value: unknown): OutlineCard[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const cards: OutlineCard[] = [];
  for (const item of value.slice(0, MAX_OUTLINE_CARDS)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const row = asRecord(item);
    let id = typeof row.id === "string" ? row.id.trim().slice(0, 80) : "";
    if (!id || seen.has(id)) id = newBibleId("card");
    seen.add(id);
    cards.push({
      id,
      title: loadLine(row.title, BIBLE_LIMITS.title),
      summary: loadText(row.summary, BIBLE_LIMITS.summary),
      pov: loadLine(row.pov, BIBLE_LIMITS.pov),
      place: loadLine(row.place, BIBLE_LIMITS.place),
    });
  }
  return cards;
}

function parseBible(value: unknown): Bible | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = asRecord(value);
  const bookId = typeof row.bookId === "string" ? row.bookId.trim().slice(0, 80) : "";
  if (!bookId) return null;
  return {
    bookId,
    characters: parseCharacters(row.characters),
    world: parseWorld(row.world),
    outline: parseOutline(row.outline),
    createdAt: typeof row.createdAt === "string" ? row.createdAt.slice(0, 40) : "",
    updatedAt: typeof row.updatedAt === "string" ? row.updatedAt.slice(0, 40) : "",
  };
}

export function parseBibleWorkspace(raw: string | null): BibleWorkspace {
  if (!raw) return emptyBibleWorkspace();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return emptyBibleWorkspace();
  }
  const data = asRecord(parsed);
  if (!Array.isArray(data.bibles)) return emptyBibleWorkspace();
  if (data.version !== undefined && data.version !== BOOK_BIBLE_VERSION) return emptyBibleWorkspace();
  const used = new Set<string>();
  const bibles: Bible[] = [];
  for (const item of data.bibles.slice(0, MAX_BIBLES)) {
    const bible = parseBible(item);
    if (!bible || used.has(bible.bookId)) continue;
    used.add(bible.bookId);
    bibles.push(bible);
  }
  return { version: BOOK_BIBLE_VERSION, bibles };
}
