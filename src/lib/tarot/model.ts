/**
 * Tarot Reflection Journal: readings, spreads, reflections, search, export.
 *
 * The journal records what the user drew and what they think. It does not
 * predict outcomes, score a reading, or supply authoritative card meanings.
 * Reference meanings stay separate from the user's own interpretation.
 */

export type Orientation = "upright" | "reversed" | "not-used" | "custom";

export const ORIENTATIONS: { id: Orientation; label: string }[] = [
  { id: "upright", label: "Upright" },
  { id: "reversed", label: "Reversed" },
  { id: "not-used", label: "Not used" },
  { id: "custom", label: "Custom" },
];

export type CardPosition = {
  id: string;
  positionName: string;
  positionPrompt: string;
  cardName: string;
  orientation: Orientation;
  orientationNote: string;
  keywords: string[];
  interpretation: string;
  referenceMeaning: string;
  referenceSource: string;
};

export type Reflection = {
  id: string;
  date: string;
  text: string;
  action: string;
  createdAt: string;
  updatedAt: string;
};

export type Reading = {
  id: string;
  dateTime: string;
  questionOrTheme: string;
  context: string;
  deckName: string;
  spreadId: string;
  spreadName: string;
  positions: CardPosition[];
  overallInterpretation: string;
  tags: string[];
  followUpDate: string;
  reflections: Reflection[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
};

export type SpreadPosition = { name: string; prompt: string };

export type Spread = {
  id: string;
  name: string;
  description: string;
  positions: SpreadPosition[];
  builtIn: boolean;
};

export const BUILTIN_SPREADS: Spread[] = [
  {
    id: "builtin-one-card",
    name: "One-card reflection",
    description: "A single card to open a thought.",
    positions: [{ name: "What I'm noticing", prompt: "What comes to mind with this card?" }],
    builtIn: true,
  },
  {
    id: "builtin-three-card",
    name: "Three-card reflection",
    description: "Three neutral prompts, not a fixed past, present and future.",
    positions: [
      { name: "What I'm noticing", prompt: "What stands out right now?" },
      { name: "What I may be overlooking", prompt: "What have I not considered?" },
      { name: "A question to reflect on", prompt: "What would I like to ask myself?" },
    ],
    builtIn: true,
  },
  {
    id: "builtin-open",
    name: "Open reflection",
    description: "No question. One card and free writing.",
    positions: [{ name: "Open reflection", prompt: "Write what you notice, with no set question." }],
    builtIn: true,
  },
];

export type Journal = {
  readings: Reading[];
  spreads: Spread[];
  lastBackupAt: string;
};

export const EMPTY_JOURNAL: Journal = { readings: [], spreads: [], lastBackupAt: "" };

export const MAX_READINGS = 2000;
export const MAX_SPREADS = 200;
export const MAX_POSITIONS = 20;
export const MAX_TEXT = 200_000;
export const MAX_BACKUP_BYTES = 8 * 1024 * 1024;

/** Card names only: no meanings and no artwork, so nothing here is a claim. */
const SUITS = ["Wands", "Cups", "Swords", "Pentacles"];
const RANKS = [
  "Ace",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Page",
  "Knight",
  "Queen",
  "King",
];
const MAJOR = [
  "The Fool",
  "The Magician",
  "The High Priestess",
  "The Empress",
  "The Emperor",
  "The Hierophant",
  "The Lovers",
  "The Chariot",
  "Strength",
  "The Hermit",
  "Wheel of Fortune",
  "Justice",
  "The Hanged Man",
  "Death",
  "Temperance",
  "The Devil",
  "The Tower",
  "The Star",
  "The Moon",
  "The Sun",
  "Judgement",
  "The World",
];

export const CARD_NAMES: string[] = [
  ...MAJOR,
  ...SUITS.flatMap((suit) => RANKS.map((rank) => `${rank} of ${suit}`)),
];

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function nowIso(): string {
  return new Date().toISOString();
}

function localDateTime(): string {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function newPosition(name = "", prompt = ""): CardPosition {
  return {
    id: crypto.randomUUID(),
    positionName: name,
    positionPrompt: prompt,
    cardName: "",
    orientation: "upright",
    orientationNote: "",
    keywords: [],
    interpretation: "",
    referenceMeaning: "",
    referenceSource: "",
  };
}

export function positionsFromSpread(spread: Spread): CardPosition[] {
  return spread.positions.map((position) => newPosition(position.name, position.prompt));
}

export function newReflection(): Reflection {
  const stamp = nowIso();
  return {
    id: crypto.randomUUID(),
    date: todayIso(),
    text: "",
    action: "",
    createdAt: stamp,
    updatedAt: stamp,
  };
}

export function newReading(spread: Spread = BUILTIN_SPREADS[0]): Reading {
  const stamp = nowIso();
  return {
    id: crypto.randomUUID(),
    dateTime: localDateTime(),
    questionOrTheme: "",
    context: "",
    deckName: "",
    spreadId: spread.id,
    spreadName: spread.name,
    positions: positionsFromSpread(spread),
    overallInterpretation: "",
    tags: [],
    followUpDate: "",
    reflections: [],
    archived: false,
    createdAt: stamp,
    updatedAt: stamp,
  };
}

export function duplicateReading(reading: Reading): Reading {
  const stamp = nowIso();
  return {
    ...reading,
    id: crypto.randomUUID(),
    dateTime: localDateTime(),
    positions: reading.positions.map((position) => ({ ...position, id: crypto.randomUUID() })),
    reflections: reading.reflections.map((reflection) => ({
      ...reflection,
      id: crypto.randomUUID(),
      createdAt: stamp,
      updatedAt: stamp,
    })),
    tags: [...reading.tags],
    createdAt: stamp,
    updatedAt: stamp,
  };
}

export function newSpread(name = "", description = ""): Spread {
  return {
    id: crypto.randomUUID(),
    name,
    description,
    positions: [{ name: "", prompt: "" }],
    builtIn: false,
  };
}

export function orientationLabel(id: string, note = ""): string {
  if (id === "custom") return note.trim() ? `Custom: ${note.trim()}` : "Custom";
  return ORIENTATIONS.find((item) => item.id === id)?.label ?? "Upright";
}

export function spreadFor(reading: Reading, spreads: Spread[]): Spread | null {
  return [...BUILTIN_SPREADS, ...spreads].find((spread) => spread.id === reading.spreadId) ?? null;
}

export function formatDateTime(value: string): string {
  if (!value) return "No date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDay(value: string): string {
  if (!value) return "No date";
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function reflectionDue(reading: Reading): boolean {
  if (reading.reflections.length > 0) return false;
  if (!reading.followUpDate) return false;
  return reading.followUpDate <= todayIso();
}

export function hasCards(reading: Reading): number {
  return reading.positions.filter((position) => position.cardName.trim()).length;
}

export type SortKey = "date" | "edited";

export type Filters = {
  query: string;
  from: string;
  to: string;
  deck: string;
  spread: string;
  tag: string;
  awaiting: boolean;
  archived: boolean;
  sort: SortKey;
  showCounts: boolean;
};

function haystack(reading: Reading): string {
  return [
    reading.questionOrTheme,
    reading.context,
    reading.deckName,
    reading.spreadName,
    reading.tags.join(" "),
    reading.overallInterpretation,
    ...reading.positions.map((position) =>
      [
        position.positionName,
        position.positionPrompt,
        position.cardName,
        orientationLabel(position.orientation, position.orientationNote),
        position.keywords.join(" "),
        position.interpretation,
        position.referenceMeaning,
        position.referenceSource,
      ].join(" ")
    ),
    ...reading.reflections.map((reflection) => `${reflection.text} ${reflection.action}`),
  ]
    .join(" ")
    .toLowerCase();
}

export function filterReadings(readings: Reading[], filters: Filters): Reading[] {
  const words = filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return readings
    .filter((reading) => {
      if (filters.archived ? !reading.archived : reading.archived) return false;
      if (filters.awaiting && reading.reflections.length > 0) return false;
      if (filters.deck && reading.deckName !== filters.deck) return false;
      if (filters.spread && reading.spreadName !== filters.spread) return false;
      if (filters.tag && !reading.tags.includes(filters.tag)) return false;
      const day = reading.dateTime.slice(0, 10);
      if (filters.from && day < filters.from) return false;
      if (filters.to && day > filters.to) return false;
      if (words.length > 0) {
        const text = haystack(reading);
        if (!words.every((word) => text.includes(word))) return false;
      }
      return true;
    })
    .sort((a, b) =>
      filters.sort === "edited"
        ? b.updatedAt.localeCompare(a.updatedAt)
        : b.dateTime.localeCompare(a.dateTime)
    );
}

export function allDecks(readings: Reading[]): string[] {
  return [...new Set(readings.map((reading) => reading.deckName).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b)
  );
}

export function allTags(readings: Reading[]): string[] {
  return [...new Set(readings.flatMap((reading) => reading.tags))].sort((a, b) => a.localeCompare(b));
}

export function allSpreads(readings: Reading[]): string[] {
  return [...new Set(readings.map((reading) => reading.spreadName).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b)
  );
}

export type CardCount = { card: string; count: number };

/** Counts of saved card names. Descriptive only, never a claim about the future. */
export function cardCounts(readings: Reading[]): CardCount[] {
  const counts = new Map<string, { label: string; count: number }>();
  for (const reading of readings) {
    for (const position of reading.positions) {
      const name = position.cardName.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const current = counts.get(key);
      counts.set(key, { label: current?.label ?? name, count: (current?.count ?? 0) + 1 });
    }
  }
  return [...counts.values()]
    .map((entry) => ({ card: entry.label, count: entry.count }))
    .sort((a, b) => b.count - a.count || a.card.localeCompare(b.card));
}

/* ---------- Export ---------- */

export function buildBackup(journal: Journal): string {
  return JSON.stringify(
    {
      schema: "trytools-tarot-journal",
      version: 1,
      exportedAt: nowIso(),
      readings: journal.readings,
      spreads: journal.spreads,
    },
    null,
    2
  );
}

function mdText(value: string): string {
  return value.replace(/^#{1,6}\s/gm, (match) => `\\${match}`).trim();
}

export function toMarkdownArchive(readings: Reading[], spreads: Spread[]): string {
  const lines: string[] = [
    "# Tarot reflection journal archive",
    "",
    "Exported from TryTools Tarot Reflection Journal. Private notes. Keep this file safe.",
    "",
    `Readings: ${readings.length} · Custom spreads: ${spreads.length}`,
    "",
    "Interpretations are personal. The journal does not predict outcomes or guarantee what will happen.",
    "",
  ];

  for (const reading of readings) {
    lines.push(`## ${reading.questionOrTheme || "Open reflection"}`, "");
    lines.push(`- Date: ${reading.dateTime || "not set"}`);
    if (reading.deckName) lines.push(`- Deck: ${reading.deckName}`);
    if (reading.spreadName) lines.push(`- Spread: ${reading.spreadName}`);
    if (reading.context) lines.push(`- Context: ${mdText(reading.context)}`);
    if (reading.tags.length) lines.push(`- Tags: ${reading.tags.join(", ")}`);
    if (reading.followUpDate) lines.push(`- Follow-up: ${reading.followUpDate}`);
    lines.push(`- Archived: ${reading.archived ? "yes" : "no"}`, "");

    for (const position of reading.positions) {
      lines.push(`### ${position.positionName || "Position"}`, "");
      if (position.positionPrompt) lines.push(`*${mdText(position.positionPrompt)}*`, "");
      if (position.cardName) {
        lines.push(
          `**Card:** ${mdText(position.cardName)} — ${orientationLabel(
            position.orientation,
            position.orientationNote
          )}`
        );
      } else {
        lines.push("**Card:** not recorded");
      }
      if (position.keywords.length) lines.push(`**Keywords:** ${position.keywords.join(", ")}`);
      if (position.interpretation.trim()) {
        lines.push("", "**My interpretation**", "", mdText(position.interpretation));
      }
      if (position.referenceMeaning.trim() || position.referenceSource.trim()) {
        lines.push("", "**Reference meaning (not my words)**", "");
        if (position.referenceMeaning.trim()) lines.push(mdText(position.referenceMeaning));
        if (position.referenceSource.trim()) lines.push(`Source: ${mdText(position.referenceSource)}`);
      }
      lines.push("");
    }

    if (reading.overallInterpretation.trim()) {
      lines.push("### Overall reflection", "", mdText(reading.overallInterpretation), "");
    }

    if (reading.reflections.length) {
      lines.push("### Later reflections", "");
      for (const reflection of reading.reflections) {
        lines.push(`#### ${reflection.date || "No date"}`, "");
        if (reflection.text.trim()) lines.push(mdText(reflection.text), "");
        if (reflection.action.trim()) lines.push(`**Practical action:** ${mdText(reflection.action)}`, "");
      }
    }
  }

  if (spreads.length) {
    lines.push("## Custom spreads", "");
    for (const spread of spreads) {
      lines.push(`### ${spread.name || "Untitled spread"}`, "");
      if (spread.description) lines.push(mdText(spread.description), "");
      for (const position of spread.positions) {
        lines.push(`- ${position.name || "Position"}${position.prompt ? `: ${mdText(position.prompt)}` : ""}`);
      }
      lines.push("");
    }
  }

  lines.push("---");
  lines.push("Card interpretations vary by reader, deck and practice. Counts and notes are descriptive only.");
  return lines.join("\n");
}

/* ---------- Import ---------- */

function text(value: unknown, limit = MAX_TEXT): string {
  return typeof value === "string" ? value.slice(0, limit) : "";
}

function stringList(value: unknown, limit = 50): string[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(value.filter((item): item is string => typeof item === "string" && item.trim() !== "")),
  ].slice(0, limit);
}

function readPosition(value: unknown): CardPosition | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : crypto.randomUUID(),
    positionName: text(raw.positionName, 200),
    positionPrompt: text(raw.positionPrompt, 500),
    cardName: text(raw.cardName, 200),
    orientation: (ORIENTATIONS.some((item) => item.id === raw.orientation)
      ? raw.orientation
      : "upright") as Orientation,
    orientationNote: text(raw.orientationNote, 200),
    keywords: stringList(raw.keywords, 20),
    interpretation: text(raw.interpretation),
    referenceMeaning: text(raw.referenceMeaning),
    referenceSource: text(raw.referenceSource, 500),
  };
}

function readReflection(value: unknown): Reflection | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const stamp = nowIso();
  const reflection: Reflection = {
    id: typeof raw.id === "string" && raw.id ? raw.id : crypto.randomUUID(),
    date: text(raw.date, 40),
    text: text(raw.text),
    action: text(raw.action, 4000),
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : stamp,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : stamp,
  };
  return reflection.text.trim() || reflection.action.trim() ? reflection : null;
}

function readReading(value: unknown): Reading | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const stamp = nowIso();
  const reading: Reading = {
    id: typeof raw.id === "string" && raw.id ? raw.id : crypto.randomUUID(),
    dateTime: text(raw.dateTime, 40),
    questionOrTheme: text(raw.questionOrTheme, 2000),
    context: text(raw.context, 8000),
    deckName: text(raw.deckName, 200),
    spreadId: text(raw.spreadId, 100),
    spreadName: text(raw.spreadName, 200),
    positions: Array.isArray(raw.positions)
      ? raw.positions
          .slice(0, MAX_POSITIONS)
          .map(readPosition)
          .filter((position): position is CardPosition => Boolean(position))
      : [],
    overallInterpretation: text(raw.overallInterpretation),
    tags: stringList(raw.tags),
    followUpDate: text(raw.followUpDate, 40),
    reflections: Array.isArray(raw.reflections)
      ? raw.reflections
          .slice(0, 50)
          .map(readReflection)
          .filter((reflection): reflection is Reflection => Boolean(reflection))
      : [],
    archived: raw.archived === true,
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : stamp,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : stamp,
  };
  const hasContent =
    reading.questionOrTheme.trim() ||
    reading.positions.some((position) => position.cardName.trim() || position.interpretation.trim()) ||
    reading.overallInterpretation.trim() ||
    reading.reflections.length > 0;
  return hasContent ? reading : null;
}

function readSpread(value: unknown): Spread | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const spread: Spread = {
    id: typeof raw.id === "string" && raw.id ? raw.id : crypto.randomUUID(),
    name: text(raw.name, 200),
    description: text(raw.description, 1000),
    positions: Array.isArray(raw.positions)
      ? raw.positions.slice(0, MAX_POSITIONS).map((item) => {
          const position = (item ?? {}) as Record<string, unknown>;
          return { name: text(position.name, 200), prompt: text(position.prompt, 500) };
        })
      : [],
    builtIn: false,
  };
  return spread.name.trim() ? spread : null;
}

export type ParsedBackup = {
  readings: Reading[];
  spreads: Spread[];
  exportedAt: string;
};

export function parseBackup(textValue: string): { backup?: ParsedBackup; error?: string } {
  if (textValue.length > MAX_BACKUP_BYTES) return { error: "The file is too large. The limit is 8 MB." };
  let json: unknown;
  try {
    json = JSON.parse(textValue);
  } catch {
    return { error: "This file is not valid JSON." };
  }
  if (!json || typeof json !== "object") return { error: "This file does not look like a journal backup." };
  const raw = json as Record<string, unknown>;
  if (raw.schema !== "trytools-tarot-journal") {
    return { error: "This is not a TryTools Tarot Reflection Journal backup." };
  }
  if (!Array.isArray(raw.readings) || !Array.isArray(raw.spreads)) {
    return { error: "The backup is missing readings or spreads." };
  }
  if (raw.readings.length > MAX_READINGS || raw.spreads.length > MAX_SPREADS) {
    return { error: "The backup has more readings than this journal can hold." };
  }
  return {
    backup: {
      readings: raw.readings
        .map(readReading)
        .filter((reading): reading is Reading => Boolean(reading))
        .slice(0, MAX_READINGS),
      spreads: raw.spreads
        .map(readSpread)
        .filter((spread): spread is Spread => Boolean(spread))
        .slice(0, MAX_SPREADS),
      exportedAt: typeof raw.exportedAt === "string" ? raw.exportedAt : "",
    },
  };
}

export type ImportMode = "merge" | "skip" | "duplicate";

function remapIds(backup: ParsedBackup): ParsedBackup {
  const readingMap = new Map(backup.readings.map((reading) => [reading.id, crypto.randomUUID()]));
  const spreadMap = new Map(backup.spreads.map((spread) => [spread.id, crypto.randomUUID()]));
  return {
    readings: backup.readings.map((reading) => ({
      ...reading,
      id: readingMap.get(reading.id) ?? crypto.randomUUID(),
      spreadId: spreadMap.get(reading.spreadId) ?? reading.spreadId,
      positions: reading.positions.map((position) => ({ ...position, id: crypto.randomUUID() })),
      reflections: reading.reflections.map((reflection) => ({ ...reflection, id: crypto.randomUUID() })),
    })),
    spreads: backup.spreads.map((spread) => ({
      ...spread,
      id: spreadMap.get(spread.id) ?? crypto.randomUUID(),
    })),
    exportedAt: backup.exportedAt,
  };
}

export type ImportResult = {
  journal: Journal;
  added: number;
  updated: number;
  skipped: number;
};

export function applyImport(journal: Journal, backup: ParsedBackup, mode: ImportMode): ImportResult {
  const incoming = mode === "duplicate" ? remapIds(backup) : backup;
  const readings = new Map(journal.readings.map((reading) => [reading.id, reading]));
  const spreads = new Map(journal.spreads.map((spread) => [spread.id, spread]));
  let added = 0;
  let updated = 0;
  let skipped = 0;

  for (const reading of incoming.readings) {
    if (readings.has(reading.id)) {
      if (mode === "merge") {
        readings.set(reading.id, reading);
        updated += 1;
      } else {
        skipped += 1;
      }
    } else {
      readings.set(reading.id, reading);
      added += 1;
    }
  }

  for (const spread of incoming.spreads) {
    if (spreads.has(spread.id)) {
      if (mode === "merge") spreads.set(spread.id, spread);
    } else {
      spreads.set(spread.id, spread);
    }
  }

  return {
    journal: {
      ...journal,
      readings: [...readings.values()].slice(0, MAX_READINGS),
      spreads: [...spreads.values()].slice(0, MAX_SPREADS),
    },
    added,
    updated,
    skipped,
  };
}

/* ---------- PDF ---------- */

export type PdfBlock =
  | { kind: "title"; text: string }
  | { kind: "meta"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string; muted?: boolean }
  | { kind: "list"; items: string[] }
  | { kind: "footer"; text: string };

export function buildReadingPdfBlocks(reading: Reading): PdfBlock[] {
  const blocks: PdfBlock[] = [];
  blocks.push({ kind: "title", text: reading.questionOrTheme || "Open reflection" });
  blocks.push({
    kind: "meta",
    text: [formatDateTime(reading.dateTime), reading.deckName && `Deck: ${reading.deckName}`, reading.spreadName]
      .filter(Boolean)
      .join("  ·  "),
  });
  if (reading.context.trim()) blocks.push({ kind: "meta", text: reading.context });
  if (reading.tags.length) blocks.push({ kind: "meta", text: reading.tags.map((tag) => `#${tag}`).join("  ·  ") });

  for (const position of reading.positions) {
    blocks.push({ kind: "heading", text: position.positionName || "Position" });
    if (position.positionPrompt) blocks.push({ kind: "paragraph", text: position.positionPrompt, muted: true });
    blocks.push({
      kind: "meta",
      text: [
        position.cardName || "No card recorded",
        orientationLabel(position.orientation, position.orientationNote),
        position.keywords.length ? `Keywords: ${position.keywords.join(", ")}` : "",
      ]
        .filter(Boolean)
        .join("  ·  "),
    });
    if (position.interpretation.trim()) blocks.push({ kind: "paragraph", text: position.interpretation });
    if (position.referenceMeaning.trim() || position.referenceSource.trim()) {
      blocks.push({ kind: "heading", text: "Reference meaning (not my words)" });
      if (position.referenceMeaning.trim()) blocks.push({ kind: "paragraph", text: position.referenceMeaning, muted: true });
      if (position.referenceSource.trim()) blocks.push({ kind: "paragraph", text: `Source: ${position.referenceSource}`, muted: true });
    }
  }

  if (reading.overallInterpretation.trim()) {
    blocks.push({ kind: "heading", text: "Overall reflection" });
    blocks.push({ kind: "paragraph", text: reading.overallInterpretation });
  }

  if (reading.reflections.length) {
    blocks.push({ kind: "heading", text: "Later reflections" });
    for (const reflection of reading.reflections) {
      blocks.push({ kind: "meta", text: formatDay(reflection.date) });
      if (reflection.text.trim()) blocks.push({ kind: "paragraph", text: reflection.text });
      if (reflection.action.trim()) blocks.push({ kind: "paragraph", text: `Practical action: ${reflection.action}`, muted: true });
    }
  }

  blocks.push({
    kind: "footer",
    text: "Exported from TryTools Tarot Reflection Journal. Interpretations are personal and open-ended. The journal does not predict or guarantee outcomes.",
  });
  return blocks;
}
