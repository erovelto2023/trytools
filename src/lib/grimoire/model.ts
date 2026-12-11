/**
 * Grimoire data model, search, export and import.
 *
 * Provenance labels record what the user says about the origin of a note.
 * They do not verify a claim, a tradition or a source.
 */

export type EntryType = "note" | "ritual" | "journal" | "reference" | "collection";

export const ENTRY_TYPES: { id: EntryType; label: string }[] = [
  { id: "note", label: "Note" },
  { id: "ritual", label: "Ritual" },
  { id: "journal", label: "Journal" },
  { id: "reference", label: "Reference note" },
  { id: "collection", label: "Collection" },
];

export type ProvenanceId = "personal" | "tradition" | "cited" | "unclassified" | string;

export const PROVENANCE: { id: ProvenanceId; label: string; description: string }[] = [
  {
    id: "personal",
    label: "Personal experience",
    description: "This records what I observed, practiced, or concluded.",
  },
  {
    id: "tradition",
    label: "Tradition or teaching",
    description:
      "I am recording this as something taught or associated with a named tradition, community, or teacher.",
  },
  {
    id: "cited",
    label: "Cited source",
    description: "This note refers to a source I can identify.",
  },
  {
    id: "unclassified",
    label: "Unclassified",
    description: "I have not assigned an origin label yet.",
  },
];

export const SOURCE_TYPES = [
  "Book",
  "Article",
  "Website",
  "Video",
  "Oral account",
  "Personal communication",
  "Other",
];

export type Section = {
  id: string;
  heading: string;
  body: string;
  provenance: string[];
};

export type Ritual = {
  intention: string;
  context: string;
  materials: string;
  noMaterials: boolean;
  steps: string;
  minutes: string;
  adaptations: string;
  reflection: string;
};

export type Entry = {
  id: string;
  title: string;
  type: EntryType;
  body: string;
  sections: Section[];
  provenance: string[];
  tags: string[];
  collections: string[];
  entryDate: string;
  traditionLabel: string;
  locationNote: string;
  referenceIds: string[];
  relatedEntryIds: string[];
  archived: boolean;
  ritual: Ritual;
  createdAt: string;
  updatedAt: string;
};

export type Reference = {
  id: string;
  title: string;
  author: string;
  sourceType: string;
  publisher: string;
  url: string;
  publicationDate: string;
  accessDate: string;
  locator: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type Library = {
  entries: Entry[];
  references: Reference[];
  customProvenance: string[];
  hideTitles: boolean;
  lastBackupAt: string;
};

export type SortKey = "edited" | "created" | "title";

export const EMPTY_LIBRARY: Library = {
  entries: [],
  references: [],
  customProvenance: [],
  hideTitles: false,
  lastBackupAt: "",
};

export const EMPTY_RITUAL: Ritual = {
  intention: "",
  context: "",
  materials: "",
  noMaterials: false,
  steps: "",
  minutes: "",
  adaptations: "",
  reflection: "",
};

export const MAX_ENTRIES = 2000;
export const MAX_REFERENCES = 2000;
export const MAX_BODY = 200_000;
export const MAX_BACKUP_BYTES = 8 * 1024 * 1024;

function nowIso(): string {
  return new Date().toISOString();
}

export function newEntry(type: EntryType = "note"): Entry {
  const stamp = nowIso();
  return {
    id: crypto.randomUUID(),
    title: "",
    type,
    body: "",
    sections: [],
    provenance: ["personal"],
    tags: [],
    collections: [],
    entryDate: "",
    traditionLabel: "",
    locationNote: "",
    referenceIds: [],
    relatedEntryIds: [],
    archived: false,
    ritual: { ...EMPTY_RITUAL },
    createdAt: stamp,
    updatedAt: stamp,
  };
}

export function newReference(): Reference {
  const stamp = nowIso();
  return {
    id: crypto.randomUUID(),
    title: "",
    author: "",
    sourceType: "Book",
    publisher: "",
    url: "",
    publicationDate: "",
    accessDate: "",
    locator: "",
    notes: "",
    createdAt: stamp,
    updatedAt: stamp,
  };
}

export function duplicateEntry(entry: Entry): Entry {
  return {
    ...entry,
    id: crypto.randomUUID(),
    title: `${entry.title || "Untitled"} (copy)`,
    sections: entry.sections.map((section) => ({ ...section, id: crypto.randomUUID() })),
    ritual: { ...entry.ritual },
    tags: [...entry.tags],
    collections: [...entry.collections],
    provenance: [...entry.provenance],
    referenceIds: [...entry.referenceIds],
    relatedEntryIds: [...entry.relatedEntryIds],
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
}

export function provenanceLabel(id: string, custom: string[] = []): string {
  const known = PROVENANCE.find((item) => item.id === id);
  if (known) return known.label;
  return custom.includes(id) ? id : "Unclassified";
}

export function referenceSummary(reference: Reference): string {
  return [reference.author, reference.publisher || reference.sourceType].filter(Boolean).join(" · ");
}

export function linkedReferences(entry: Entry, references: Reference[]): Reference[] {
  return entry.referenceIds
    .map((id) => references.find((reference) => reference.id === id))
    .filter((reference): reference is Reference => Boolean(reference));
}

function entryHaystack(entry: Entry, references: Reference[]): string {
  const refs = linkedReferences(entry, references)
    .map((reference) =>
      [reference.title, reference.author, reference.publisher, reference.notes, reference.url].join(" ")
    )
    .join(" ");
  return [
    entry.title,
    entry.body,
    entry.tags.join(" "),
    entry.collections.join(" "),
    entry.traditionLabel,
    entry.locationNote,
    entry.ritual.intention,
    entry.ritual.context,
    entry.ritual.materials,
    entry.ritual.steps,
    entry.ritual.adaptations,
    entry.ritual.reflection,
    ...entry.sections.map((section) => `${section.heading} ${section.body}`),
    refs,
  ]
    .join(" ")
    .toLowerCase();
}

export type Filters = {
  query: string;
  type: EntryType | "all";
  provenance: string;
  tag: string;
  archived: boolean;
  sort: SortKey;
};

export function filterEntries(entries: Entry[], references: Reference[], filters: Filters): Entry[] {
  const query = filters.query.trim().toLowerCase();
  const words = query.split(/\s+/).filter(Boolean);

  const result = entries.filter((entry) => {
    if (filters.archived ? !entry.archived : entry.archived) return false;
    if (filters.type !== "all" && entry.type !== filters.type) return false;
    if (filters.provenance && !entry.provenance.includes(filters.provenance)) return false;
    if (filters.tag && !entry.tags.includes(filters.tag)) return false;
    if (words.length > 0) {
      const haystack = entryHaystack(entry, references);
      if (!words.every((word) => haystack.includes(word))) return false;
    }
    return true;
  });

  return result.sort((a, b) => {
    if (filters.sort === "title") return (a.title || "Untitled").localeCompare(b.title || "Untitled");
    if (filters.sort === "created") return b.createdAt.localeCompare(a.createdAt);
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export function allTags(entries: Entry[]): string[] {
  return [...new Set(entries.flatMap((entry) => entry.tags))].sort((a, b) => a.localeCompare(b));
}

export function allCollections(entries: Entry[]): string[] {
  return [...new Set(entries.flatMap((entry) => entry.collections))].sort((a, b) => a.localeCompare(b));
}

export function formatDay(iso: string): string {
  if (!iso) return "No date";
  const date = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

/* ---------- Export ---------- */

export function buildBackup(library: Library): string {
  return JSON.stringify(
    {
      schema: "trytools-grimoire",
      version: 1,
      exportedAt: nowIso(),
      entries: library.entries,
      references: library.references,
      customProvenance: library.customProvenance,
    },
    null,
    2
  );
}

function mdEscape(text: string): string {
  return text.replace(/^#{1,6}\s/gm, (match) => `\\${match}`);
}

export function toMarkdownArchive(entries: Entry[], references: Reference[], custom: string[]): string {
  const lines: string[] = [
    "# Grimoire archive",
    "",
    "Exported from TryTools Grimoire. Private notes. Keep this file safe.",
    "",
    `Entries: ${entries.length} · References: ${references.length}`,
    "",
  ];

  for (const entry of entries) {
    lines.push(`## ${entry.title || "Untitled"}`, "");
    lines.push(`- Type: ${ENTRY_TYPES.find((item) => item.id === entry.type)?.label ?? entry.type}`);
    lines.push(
      `- Provenance: ${entry.provenance.map((id) => provenanceLabel(id, custom)).join(", ") || "None"}`
    );
    if (entry.entryDate) lines.push(`- Date: ${entry.entryDate}`);
    if (entry.traditionLabel) lines.push(`- Tradition or community: ${entry.traditionLabel}`);
    if (entry.locationNote) lines.push(`- Location note: ${entry.locationNote}`);
    if (entry.tags.length) lines.push(`- Tags: ${entry.tags.join(", ")}`);
    if (entry.collections.length) lines.push(`- Collections: ${entry.collections.join(", ")}`);
    lines.push(`- Last edited: ${entry.updatedAt.slice(0, 10)}`, "");

    if (entry.body.trim()) lines.push(mdEscape(entry.body.trim()), "");

    for (const section of entry.sections) {
      lines.push(
        `### ${section.heading || "Section"}`,
        `Provenance: ${section.provenance.map((id) => provenanceLabel(id, custom)).join(", ") || "None"}`,
        "",
        mdEscape(section.body.trim()),
        ""
      );
    }

    if (entry.type === "ritual") {
      const ritual = entry.ritual;
      const rows: [string, string][] = [
        ["Intention", ritual.intention],
        ["Context", ritual.context],
        ["Materials", ritual.noMaterials ? "No materials needed" : ritual.materials],
        ["Estimated time", ritual.minutes],
        ["Steps", ritual.steps],
        ["Adaptations", ritual.adaptations],
        ["Reflection", ritual.reflection],
      ];
      const filled = rows.filter(([, value]) => value.trim());
      if (filled.length) {
        lines.push("### Ritual", "");
        for (const [label, value] of filled) lines.push(`**${label}:** ${mdEscape(value.trim())}`, "");
      }
    }

    const refs = linkedReferences(entry, references);
    if (refs.length) {
      lines.push("### References", "");
      for (const reference of refs) {
        const bits = [
          reference.author,
          reference.publisher,
          reference.publicationDate && `(${reference.publicationDate})`,
          reference.locator,
          reference.url,
        ].filter(Boolean);
        lines.push(`- ${reference.title || "Untitled reference"}${bits.length ? ` — ${bits.join(", ")}` : ""}`);
        if (reference.notes) lines.push(`  - Note: ${reference.notes}`);
      }
      lines.push("");
    }
  }

  const usedRefs = references.filter((reference) =>
    entries.some((entry) => entry.referenceIds.includes(reference.id))
  );
  if (usedRefs.length) {
    lines.push("## All references", "");
    for (const reference of usedRefs) {
      lines.push(`### ${reference.title || "Untitled reference"}`, "");
      if (reference.author) lines.push(`- Author or creator: ${reference.author}`);
      if (reference.sourceType) lines.push(`- Source type: ${reference.sourceType}`);
      if (reference.publisher) lines.push(`- Publisher or site: ${reference.publisher}`);
      if (reference.url) lines.push(`- URL or identifier: ${reference.url}`);
      if (reference.publicationDate) lines.push(`- Published: ${reference.publicationDate}`);
      if (reference.accessDate) lines.push(`- Accessed: ${reference.accessDate}`);
      if (reference.locator) lines.push(`- Page, chapter or timestamp: ${reference.locator}`);
      if (reference.notes) lines.push(`- Note: ${reference.notes}`);
      lines.push("");
    }
  }

  lines.push("---", "Labels record the user's attribution. They do not verify a claim or a source.");
  return lines.join("\n");
}

/* ---------- Import ---------- */

function text(value: unknown, limit = MAX_BODY): string {
  return typeof value === "string" ? value.slice(0, limit) : "";
}

function stringList(value: unknown, limit = 50): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string => typeof item === "string" && item.trim() !== ""))].slice(
    0,
    limit
  );
}

function readRitual(value: unknown): Ritual {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    intention: text(raw.intention, 2000),
    context: text(raw.context, 2000),
    materials: text(raw.materials, 2000),
    noMaterials: raw.noMaterials === true,
    steps: text(raw.steps, 20000),
    minutes: text(raw.minutes, 20),
    adaptations: text(raw.adaptations, 4000),
    reflection: text(raw.reflection, 20000),
  };
}

function readSection(value: unknown): Section {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    id: crypto.randomUUID(),
    heading: text(raw.heading, 120),
    body: text(raw.body),
    provenance: stringList(raw.provenance),
  };
}

function readEntry(value: unknown): Entry | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const type = (ENTRY_TYPES.some((item) => item.id === raw.type) ? raw.type : "note") as EntryType;
  const stamp = nowIso();
  const entry: Entry = {
    id: typeof raw.id === "string" && raw.id ? raw.id : crypto.randomUUID(),
    title: text(raw.title, 200),
    type,
    body: text(raw.body),
    sections: Array.isArray(raw.sections) ? raw.sections.slice(0, 30).map(readSection) : [],
    provenance: stringList(raw.provenance),
    tags: stringList(raw.tags),
    collections: stringList(raw.collections),
    entryDate: text(raw.entryDate, 40),
    traditionLabel: text(raw.traditionLabel, 200),
    locationNote: text(raw.locationNote, 200),
    referenceIds: stringList(raw.referenceIds),
    relatedEntryIds: stringList(raw.relatedEntryIds),
    archived: raw.archived === true,
    ritual: readRitual(raw.ritual),
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : stamp,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : stamp,
  };
  if (!entry.title && !entry.body && entry.sections.length === 0) return null;
  return entry;
}

function readReference(value: unknown): Reference | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const reference: Reference = {
    id: typeof raw.id === "string" && raw.id ? raw.id : crypto.randomUUID(),
    title: text(raw.title, 300),
    author: text(raw.author, 200),
    sourceType: text(raw.sourceType, 60) || "Other",
    publisher: text(raw.publisher, 200),
    url: text(raw.url, 2000),
    publicationDate: text(raw.publicationDate, 40),
    accessDate: text(raw.accessDate, 40),
    locator: text(raw.locator, 200),
    notes: text(raw.notes, 4000),
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : nowIso(),
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : nowIso(),
  };
  if (!reference.title && !reference.author && !reference.url) return null;
  return reference;
}

export type ParsedBackup = {
  entries: Entry[];
  references: Reference[];
  customProvenance: string[];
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
  if (!json || typeof json !== "object") return { error: "This file does not look like a Grimoire backup." };
  const raw = json as Record<string, unknown>;
  if (raw.schema !== "trytools-grimoire") {
    return { error: "This is not a TryTools Grimoire backup." };
  }
  if (!Array.isArray(raw.entries) || !Array.isArray(raw.references)) {
    return { error: "The backup is missing entries or references." };
  }
  if (raw.entries.length > MAX_ENTRIES || raw.references.length > MAX_REFERENCES) {
    return { error: "The backup has more entries than this Grimoire can hold." };
  }

  return {
    backup: {
      entries: raw.entries
        .map(readEntry)
        .filter((entry): entry is Entry => Boolean(entry))
        .slice(0, MAX_ENTRIES),
      references: raw.references
        .map(readReference)
        .filter((reference): reference is Reference => Boolean(reference))
        .slice(0, MAX_REFERENCES),
      customProvenance: stringList(raw.customProvenance, 40),
      exportedAt: typeof raw.exportedAt === "string" ? raw.exportedAt : "",
    },
  };
}

export type ImportMode = "merge" | "skip" | "duplicate";

function remapIds(backup: ParsedBackup): ParsedBackup {
  const entryMap = new Map(backup.entries.map((entry) => [entry.id, crypto.randomUUID()]));
  const refMap = new Map(backup.references.map((reference) => [reference.id, crypto.randomUUID()]));
  return {
    ...backup,
    entries: backup.entries.map((entry) => ({
      ...entry,
      id: entryMap.get(entry.id) ?? crypto.randomUUID(),
      referenceIds: entry.referenceIds.map((id) => refMap.get(id) ?? id),
      relatedEntryIds: entry.relatedEntryIds.map((id) => entryMap.get(id) ?? id),
    })),
    references: backup.references.map((reference) => ({
      ...reference,
      id: refMap.get(reference.id) ?? crypto.randomUUID(),
    })),
  };
}

export type ImportResult = {
  library: Library;
  added: number;
  updated: number;
  skipped: number;
  alreadyPresent: number;
};

export function applyImport(library: Library, backup: ParsedBackup, mode: ImportMode): ImportResult {
  let incoming = backup;
  if (mode === "duplicate") incoming = remapIds(backup);

  const entries = new Map(library.entries.map((entry) => [entry.id, entry]));
  const references = new Map(library.references.map((reference) => [reference.id, reference]));
  let added = 0;
  let updated = 0;
  let skipped = 0;

  for (const entry of incoming.entries) {
    if (entries.has(entry.id)) {
      if (mode === "merge") {
        entries.set(entry.id, entry);
        updated += 1;
      } else {
        skipped += 1;
      }
    } else {
      entries.set(entry.id, entry);
      added += 1;
    }
  }

  for (const reference of incoming.references) {
    if (references.has(reference.id)) {
      if (mode === "merge") {
        references.set(reference.id, reference);
        updated += 1;
      }
    } else {
      references.set(reference.id, reference);
    }
  }

  return {
    library: {
      ...library,
      entries: [...entries.values()].slice(0, MAX_ENTRIES),
      references: [...references.values()].slice(0, MAX_REFERENCES),
      customProvenance: [
        ...new Set([...library.customProvenance, ...backup.customProvenance]),
      ].slice(0, 40),
    },
    added,
    updated,
    skipped,
    alreadyPresent: 0,
  };
}

export function librarySizeWarning(byteLength: number): string {
  if (byteLength > 3.5 * 1024 * 1024) {
    return "This browser storage is nearly full. Export a backup and remove entries you no longer need.";
  }
  return "";
}
