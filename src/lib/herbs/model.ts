/**
 * Herb and Incense Reference Notebook: data, search, export, import.
 *
 * The notebook organizes user notes. It does not assess safety, diagnose,
 * recommend ingestion, or verify a source. Keep safety text separate from
 * spiritual and personal notes.
 */

export type Category = "herb" | "plant" | "incense" | "resin" | "essential-oil" | "blend" | "custom";

export const CATEGORIES: { id: Category; label: string }[] = [
  { id: "herb", label: "Herb" },
  { id: "plant", label: "Plant" },
  { id: "incense", label: "Incense" },
  { id: "resin", label: "Resin" },
  { id: "essential-oil", label: "Essential oil" },
  { id: "blend", label: "Blend" },
  { id: "custom", label: "Custom" },
];

export const SOURCE_CATEGORIES = [
  "Government or public health agency",
  "Medical institution",
  "Academic publication",
  "Book",
  "Cultural or community source",
  "Practitioner source",
  "Product label",
  "Website",
  "Other",
];

export type SafetyScope = "personal" | "source-reported" | "unreviewed";

export const SCOPES: { id: SafetyScope; label: string; description: string }[] = [
  { id: "personal", label: "Personal note", description: "This is my own note or avoidance." },
  {
    id: "source-reported",
    label: "Source says",
    description: "I recorded this from a source I link to it.",
  },
  {
    id: "unreviewed",
    label: "Needs review",
    description: "I have not checked this note against a source yet.",
  },
];

export type CautionType = "allergy" | "smoke-fragrance" | "handling" | "household" | "source-based" | "custom";

export const CAUTION_TYPES: { id: CautionType; label: string }[] = [
  { id: "allergy", label: "Allergy or sensitivity" },
  { id: "smoke-fragrance", label: "Smoke or fragrance concern" },
  { id: "handling", label: "Handling note" },
  { id: "household", label: "Home, pet or child caution" },
  { id: "source-based", label: "Source-based note" },
  { id: "custom", label: "Other" },
];

export type SubstitutionKind =
  | "none"
  | "smoke-free"
  | "fragrance-free"
  | "available"
  | "personal"
  | "custom";

export const SUBSTITUTION_KINDS: { id: SubstitutionKind; label: string }[] = [
  { id: "none", label: "No material needed" },
  { id: "smoke-free", label: "Smoke-free option" },
  { id: "fragrance-free", label: "Fragrance-free option" },
  { id: "available", label: "Already available item" },
  { id: "personal", label: "Personal or tradition-specific alternative" },
  { id: "custom", label: "Custom note" },
];

export type Caution = {
  id: string;
  description: string;
  type: CautionType;
  scope: SafetyScope;
  sourceId: string;
  recordedAt: string;
  reviewedAt: string;
  nextStep: string;
};

export type Substitution = {
  id: string;
  kind: SubstitutionKind;
  note: string;
};

export type MaterialEntry = {
  id: string;
  commonName: string;
  botanicalName: string;
  category: Category;
  materialForm: string;
  regionalNames: string[];
  spiritualNotes: string;
  culturalNotes: string;
  personalExperience: string;
  allergySensitivityNotes: string;
  cautions: Caution[];
  substitutions: Substitution[];
  tags: string[];
  sourceIds: string[];
  lastReviewedAt: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Source = {
  id: string;
  title: string;
  authorOrOrganization: string;
  sourceCategory: string;
  publisher: string;
  urlOrIdentifier: string;
  publicationDate: string;
  accessDate: string;
  locator: string;
  supports: string;
  limitations: string;
  createdAt: string;
  updatedAt: string;
};

export type Notebook = {
  entries: MaterialEntry[];
  sources: Source[];
  lastBackupAt: string;
};

export const EMPTY_NOTEBOOK: Notebook = { entries: [], sources: [], lastBackupAt: "" };

export const MAX_ENTRIES = 2000;
export const MAX_SOURCES = 2000;
export const MAX_TEXT = 200_000;
export const MAX_BACKUP_BYTES = 8 * 1024 * 1024;

function nowIso(): string {
  return new Date().toISOString();
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function newEntry(category: Category = "herb"): MaterialEntry {
  const stamp = nowIso();
  return {
    id: crypto.randomUUID(),
    commonName: "",
    botanicalName: "",
    category,
    materialForm: "",
    regionalNames: [],
    spiritualNotes: "",
    culturalNotes: "",
    personalExperience: "",
    allergySensitivityNotes: "",
    cautions: [],
    substitutions: [],
    tags: [],
    sourceIds: [],
    lastReviewedAt: "",
    archived: false,
    createdAt: stamp,
    updatedAt: stamp,
  };
}

export function newCaution(): Caution {
  return {
    id: crypto.randomUUID(),
    description: "",
    type: "handling",
    scope: "personal",
    sourceId: "",
    recordedAt: todayIso(),
    reviewedAt: "",
    nextStep: "",
  };
}

export function newSubstitution(): Substitution {
  return { id: crypto.randomUUID(), kind: "smoke-free", note: "" };
}

export function newSource(): Source {
  const stamp = nowIso();
  return {
    id: crypto.randomUUID(),
    title: "",
    authorOrOrganization: "",
    sourceCategory: "Website",
    publisher: "",
    urlOrIdentifier: "",
    publicationDate: "",
    accessDate: "",
    locator: "",
    supports: "",
    limitations: "",
    createdAt: stamp,
    updatedAt: stamp,
  };
}

export function categoryLabel(id: string): string {
  return CATEGORIES.find((item) => item.id === id)?.label ?? "Custom";
}

export function scopeLabel(id: string): string {
  return SCOPES.find((item) => item.id === id)?.label ?? "Needs review";
}

export function cautionTypeLabel(id: string): string {
  return CAUTION_TYPES.find((item) => item.id === id)?.label ?? "Other";
}

export function substitutionLabel(id: string): string {
  return SUBSTITUTION_KINDS.find((item) => item.id === id)?.label ?? "Custom note";
}

export function linkedSources(entry: MaterialEntry, sources: Source[]): Source[] {
  return entry.sourceIds
    .map((id) => sources.find((source) => source.id === id))
    .filter((source): source is Source => Boolean(source));
}

export function hasAllergyNote(entry: MaterialEntry): boolean {
  return (
    entry.allergySensitivityNotes.trim() !== "" ||
    entry.cautions.some((caution) => caution.type === "allergy" && caution.description.trim() !== "")
  );
}

export function hasAlternative(entry: MaterialEntry): boolean {
  return entry.substitutions.some((item) => ["none", "smoke-free", "fragrance-free"].includes(item.kind));
}

export function cautionCount(entry: MaterialEntry): number {
  return entry.cautions.filter((caution) => caution.description.trim() !== "").length;
}

export function sourceSummary(source: Source): string {
  return [source.authorOrOrganization, source.publisher || source.sourceCategory].filter(Boolean).join(" · ");
}

function entryHaystack(entry: MaterialEntry, sources: Source[]): string {
  const sourceText = linkedSources(entry, sources)
    .map((source) =>
      [
        source.title,
        source.authorOrOrganization,
        source.publisher,
        source.sourceCategory,
        source.supports,
        source.limitations,
        source.urlOrIdentifier,
      ].join(" ")
    )
    .join(" ");
  return [
    entry.commonName,
    entry.botanicalName,
    categoryLabel(entry.category),
    entry.materialForm,
    entry.regionalNames.join(" "),
    entry.spiritualNotes,
    entry.culturalNotes,
    entry.personalExperience,
    entry.allergySensitivityNotes,
    entry.tags.join(" "),
    ...entry.cautions.map((caution) => `${caution.description} ${caution.nextStep} ${cautionTypeLabel(caution.type)}`),
    ...entry.substitutions.map((item) => `${substitutionLabel(item.kind)} ${item.note}`),
    sourceText,
  ]
    .join(" ")
    .toLowerCase();
}

export type SortKey = "edited" | "title" | "reviewed";

export type Filters = {
  query: string;
  category: Category | "all";
  cautionOnly: boolean;
  allergyOnly: boolean;
  alternativeOnly: boolean;
  sourceCategory: string;
  sort: SortKey;
  archived: boolean;
};

export function filterEntries(entries: MaterialEntry[], sources: Source[], filters: Filters): MaterialEntry[] {
  const words = filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return entries
    .filter((entry) => {
      if (filters.archived ? !entry.archived : entry.archived) return false;
      if (filters.category !== "all" && entry.category !== filters.category) return false;
      if (filters.cautionOnly && cautionCount(entry) === 0) return false;
      if (filters.allergyOnly && !hasAllergyNote(entry)) return false;
      if (filters.alternativeOnly && !hasAlternative(entry)) return false;
      if (filters.sourceCategory) {
        const matches = linkedSources(entry, sources).some(
          (source) => source.sourceCategory === filters.sourceCategory
        );
        if (!matches) return false;
      }
      if (words.length > 0) {
        const haystack = entryHaystack(entry, sources);
        if (!words.every((word) => haystack.includes(word))) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (filters.sort === "title") {
        return (a.commonName || "Untitled").localeCompare(b.commonName || "Untitled");
      }
      if (filters.sort === "reviewed") {
        return (b.lastReviewedAt || "").localeCompare(a.lastReviewedAt || "");
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

export function allTags(entries: MaterialEntry[]): string[] {
  return [...new Set(entries.flatMap((entry) => entry.tags))].sort((a, b) => a.localeCompare(b));
}

export function formatDay(iso: string): string {
  if (!iso) return "No date";
  const date = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

/* ---------- Export ---------- */

export function buildBackup(notebook: Notebook): string {
  return JSON.stringify(
    {
      schema: "trytools-herb-notebook",
      version: 1,
      exportedAt: nowIso(),
      entries: notebook.entries,
      sources: notebook.sources,
    },
    null,
    2
  );
}

function mdText(value: string): string {
  return value.replace(/^#{1,6}\s/gm, (match) => `\\${match}`).trim();
}

export function toMarkdownArchive(entries: MaterialEntry[], sources: Source[]): string {
  const lines: string[] = [
    "# Herb and Incense notebook archive",
    "",
    "Exported from TryTools Herb and Incense Reference Notebook. Private notes. Keep this file safe.",
    "",
    `Entries: ${entries.length} · Sources: ${sources.length}`,
    "",
    "This notebook organizes user notes. It does not assess whether a material is safe.",
    "",
  ];

  for (const entry of entries) {
    lines.push(`## ${entry.commonName || "Untitled material"}`, "");
    if (entry.botanicalName) lines.push(`- Botanical name: ${entry.botanicalName}`);
    lines.push(`- Category: ${categoryLabel(entry.category)}`);
    if (entry.materialForm) lines.push(`- Form or plant part: ${entry.materialForm}`);
    if (entry.regionalNames.length) lines.push(`- Regional names: ${entry.regionalNames.join(", ")}`);
    if (entry.tags.length) lines.push(`- Tags: ${entry.tags.join(", ")}`);
    if (entry.lastReviewedAt) lines.push(`- Last reviewed: ${entry.lastReviewedAt}`);
    lines.push(`- Archived: ${entry.archived ? "yes" : "no"}`);
    lines.push("");

    if (entry.spiritualNotes.trim()) {
      lines.push("### Spiritual associations", "", mdText(entry.spiritualNotes), "");
    }
    if (entry.culturalNotes.trim()) {
      lines.push("### Cultural or historical notes", "", mdText(entry.culturalNotes), "");
    }
    if (entry.personalExperience.trim()) {
      lines.push("### Personal experience", "", mdText(entry.personalExperience), "");
    }

    const cautions = entry.cautions.filter((caution) => caution.description.trim());
    if (cautions.length) {
      lines.push("### Health and safety notes (user notes)", "");
      for (const caution of cautions) {
        const source = sources.find((item) => item.id === caution.sourceId);
        lines.push(
          `- ${mdText(caution.description)} — ${cautionTypeLabel(caution.type)}; ${scopeLabel(caution.scope)}${
            caution.reviewedAt ? `; reviewed ${caution.reviewedAt}` : ""
          }${source ? `; source: ${source.title}` : ""}`
        );
        if (caution.nextStep) lines.push(`  - Next step: ${caution.nextStep}`);
      }
      lines.push("");
    }

    if (entry.allergySensitivityNotes.trim()) {
      lines.push(
        "### Allergies and sensitivities (private)",
        "",
        mdText(entry.allergySensitivityNotes),
        ""
      );
    }

    if (entry.substitutions.length) {
      lines.push("### Substitutions and alternatives", "");
      for (const item of entry.substitutions) {
        lines.push(`- ${substitutionLabel(item.kind)}${item.note ? `: ${mdText(item.note)}` : ""}`);
      }
      lines.push("");
    }

    const entrySources = linkedSources(entry, sources);
    if (entrySources.length) {
      lines.push("### Sources", "");
      for (const source of entrySources) {
        const bits = [
          source.authorOrOrganization,
          source.publisher,
          source.publicationDate && `(${source.publicationDate})`,
          source.locator,
          source.urlOrIdentifier,
        ].filter(Boolean);
        lines.push(`- ${source.title || "Untitled source"} — ${source.sourceCategory}${bits.length ? `, ${bits.join(", ")}` : ""}`);
        if (source.supports) lines.push(`  - Supports: ${source.supports}`);
      }
      lines.push("");
    }
  }

  lines.push("---");
  lines.push(
    "User-maintained notes. Sources and categories are descriptive, not a quality rating. This tool does not assess safety."
  );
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

function readCaution(value: unknown): Caution | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const caution: Caution = {
    id: typeof raw.id === "string" && raw.id ? raw.id : crypto.randomUUID(),
    description: text(raw.description, 4000),
    type: (CAUTION_TYPES.some((item) => item.id === raw.type) ? raw.type : "custom") as CautionType,
    scope: (SCOPES.some((item) => item.id === raw.scope) ? raw.scope : "unreviewed") as SafetyScope,
    sourceId: text(raw.sourceId, 100),
    recordedAt: text(raw.recordedAt, 40),
    reviewedAt: text(raw.reviewedAt, 40),
    nextStep: text(raw.nextStep, 2000),
  };
  return caution.description.trim() || caution.nextStep.trim() ? caution : null;
}

function readSubstitution(value: unknown): Substitution | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const substitution: Substitution = {
    id: typeof raw.id === "string" && raw.id ? raw.id : crypto.randomUUID(),
    kind: (SUBSTITUTION_KINDS.some((item) => item.id === raw.kind) ? raw.kind : "custom") as SubstitutionKind,
    note: text(raw.note, 4000),
  };
  return substitution.note.trim() || substitution.kind !== "custom" ? substitution : null;
}

function readEntry(value: unknown): MaterialEntry | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const stamp = nowIso();
  const entry: MaterialEntry = {
    id: typeof raw.id === "string" && raw.id ? raw.id : crypto.randomUUID(),
    commonName: text(raw.commonName, 200),
    botanicalName: text(raw.botanicalName, 200),
    category: (CATEGORIES.some((item) => item.id === raw.category) ? raw.category : "custom") as Category,
    materialForm: text(raw.materialForm, 200),
    regionalNames: stringList(raw.regionalNames, 20),
    spiritualNotes: text(raw.spiritualNotes),
    culturalNotes: text(raw.culturalNotes),
    personalExperience: text(raw.personalExperience),
    allergySensitivityNotes: text(raw.allergySensitivityNotes),
    cautions: Array.isArray(raw.cautions)
      ? raw.cautions.slice(0, 50).map(readCaution).filter((item): item is Caution => Boolean(item))
      : [],
    substitutions: Array.isArray(raw.substitutions)
      ? raw.substitutions
          .slice(0, 50)
          .map(readSubstitution)
          .filter((item): item is Substitution => Boolean(item))
      : [],
    tags: stringList(raw.tags),
    sourceIds: stringList(raw.sourceIds),
    lastReviewedAt: text(raw.lastReviewedAt, 40),
    archived: raw.archived === true,
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : stamp,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : stamp,
  };
  const hasContent =
    entry.commonName.trim() ||
    entry.spiritualNotes.trim() ||
    entry.culturalNotes.trim() ||
    entry.personalExperience.trim() ||
    entry.allergySensitivityNotes.trim() ||
    entry.cautions.length ||
    entry.substitutions.length ||
    entry.sourceIds.length;
  return hasContent ? entry : null;
}

function readSource(value: unknown): Source | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const source: Source = {
    id: typeof raw.id === "string" && raw.id ? raw.id : crypto.randomUUID(),
    title: text(raw.title, 300),
    authorOrOrganization: text(raw.authorOrOrganization, 300),
    sourceCategory: text(raw.sourceCategory, 100) || "Other",
    publisher: text(raw.publisher, 200),
    urlOrIdentifier: text(raw.urlOrIdentifier, 2000),
    publicationDate: text(raw.publicationDate, 40),
    accessDate: text(raw.accessDate, 40),
    locator: text(raw.locator, 200),
    supports: text(raw.supports, 4000),
    limitations: text(raw.limitations, 4000),
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : nowIso(),
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : nowIso(),
  };
  return source.title.trim() || source.urlOrIdentifier.trim() || source.authorOrOrganization.trim() ? source : null;
}

export type ParsedBackup = {
  entries: MaterialEntry[];
  sources: Source[];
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
  if (!json || typeof json !== "object") return { error: "This file does not look like a notebook backup." };
  const raw = json as Record<string, unknown>;
  if (raw.schema !== "trytools-herb-notebook") {
    return { error: "This is not a TryTools Herb and Incense notebook backup." };
  }
  if (!Array.isArray(raw.entries) || !Array.isArray(raw.sources)) {
    return { error: "The backup is missing entries or sources." };
  }
  if (raw.entries.length > MAX_ENTRIES || raw.sources.length > MAX_SOURCES) {
    return { error: "The backup has more entries than this notebook can hold." };
  }
  return {
    backup: {
      entries: raw.entries
        .map(readEntry)
        .filter((entry): entry is MaterialEntry => Boolean(entry))
        .slice(0, MAX_ENTRIES),
      sources: raw.sources
        .map(readSource)
        .filter((source): source is Source => Boolean(source))
        .slice(0, MAX_SOURCES),
      exportedAt: typeof raw.exportedAt === "string" ? raw.exportedAt : "",
    },
  };
}

export type ImportMode = "merge" | "skip" | "duplicate";

function remapIds(backup: ParsedBackup): ParsedBackup {
  const entryMap = new Map(backup.entries.map((entry) => [entry.id, crypto.randomUUID()]));
  const sourceMap = new Map(backup.sources.map((source) => [source.id, crypto.randomUUID()]));
  return {
    ...backup,
    entries: backup.entries.map((entry) => ({
      ...entry,
      id: entryMap.get(entry.id) ?? crypto.randomUUID(),
      sourceIds: entry.sourceIds.map((id) => sourceMap.get(id) ?? id),
      cautions: entry.cautions.map((caution) => ({
        ...caution,
        id: crypto.randomUUID(),
        sourceId: caution.sourceId ? sourceMap.get(caution.sourceId) ?? caution.sourceId : "",
      })),
      substitutions: entry.substitutions.map((item) => ({ ...item, id: crypto.randomUUID() })),
    })),
    sources: backup.sources.map((source) => ({
      ...source,
      id: sourceMap.get(source.id) ?? crypto.randomUUID(),
    })),
  };
}

export type ImportResult = {
  notebook: Notebook;
  added: number;
  updated: number;
  skipped: number;
};

export function applyImport(notebook: Notebook, backup: ParsedBackup, mode: ImportMode): ImportResult {
  const incoming = mode === "duplicate" ? remapIds(backup) : backup;
  const entries = new Map(notebook.entries.map((entry) => [entry.id, entry]));
  const sources = new Map(notebook.sources.map((source) => [source.id, source]));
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

  for (const source of incoming.sources) {
    if (sources.has(source.id)) {
      if (mode === "merge") {
        sources.set(source.id, source);
        updated += 1;
      }
    } else {
      sources.set(source.id, source);
    }
  }

  return {
    notebook: {
      ...notebook,
      entries: [...entries.values()].slice(0, MAX_ENTRIES),
      sources: [...sources.values()].slice(0, MAX_SOURCES),
    },
    added,
    updated,
    skipped,
  };
}

export type PdfBlock =
  | { kind: "title"; text: string }
  | { kind: "meta"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string; muted?: boolean }
  | { kind: "list"; items: string[] }
  | { kind: "footer"; text: string };

export function buildEntryPdfBlocks(entry: MaterialEntry, sources: Source[]): PdfBlock[] {
  const blocks: PdfBlock[] = [];
  blocks.push({ kind: "title", text: entry.commonName || "Untitled material" });
  blocks.push({
    kind: "meta",
    text: [categoryLabel(entry.category), entry.botanicalName, entry.materialForm, entry.lastReviewedAt && `Last reviewed ${entry.lastReviewedAt}`]
      .filter(Boolean)
      .join("  ·  "),
  });
  if (entry.regionalNames.length) {
    blocks.push({ kind: "meta", text: `Also called: ${entry.regionalNames.join(", ")}` });
  }
  if (entry.tags.length) blocks.push({ kind: "meta", text: entry.tags.map((tag) => `#${tag}`).join("  ·  ") });

  if (entry.spiritualNotes.trim()) {
    blocks.push({ kind: "heading", text: "Spiritual associations" });
    blocks.push({ kind: "paragraph", text: entry.spiritualNotes });
  }
  if (entry.culturalNotes.trim()) {
    blocks.push({ kind: "heading", text: "Cultural or historical notes" });
    blocks.push({ kind: "paragraph", text: entry.culturalNotes });
  }
  if (entry.personalExperience.trim()) {
    blocks.push({ kind: "heading", text: "Personal experience" });
    blocks.push({ kind: "paragraph", text: entry.personalExperience });
  }

  const cautions = entry.cautions.filter((caution) => caution.description.trim() || caution.nextStep.trim());
  if (cautions.length) {
    blocks.push({ kind: "heading", text: "Health and safety notes (user notes, not assessed)" });
    blocks.push({
      kind: "list",
      items: cautions.map((caution) => {
        const source = sources.find((item) => item.id === caution.sourceId);
        const meta = [
          cautionTypeLabel(caution.type),
          scopeLabel(caution.scope),
          caution.reviewedAt && `reviewed ${caution.reviewedAt}`,
          source && `source: ${source.title}`,
        ]
          .filter(Boolean)
          .join(", ");
        return `${caution.description || "No description"} (${meta})${caution.nextStep ? ` — ${caution.nextStep}` : ""}`;
      }),
    });
  }

  if (entry.allergySensitivityNotes.trim()) {
    blocks.push({ kind: "heading", text: "Allergies and sensitivities (private note)" });
    blocks.push({ kind: "paragraph", text: entry.allergySensitivityNotes });
  }

  if (entry.substitutions.length) {
    blocks.push({ kind: "heading", text: "Substitutions and alternatives" });
    blocks.push({
      kind: "list",
      items: entry.substitutions.map(
        (item) => `${substitutionLabel(item.kind)}${item.note ? `: ${item.note}` : ""}`
      ),
    });
  }

  const entrySources = linkedSources(entry, sources);
  if (entrySources.length) {
    blocks.push({ kind: "heading", text: "Sources" });
    blocks.push({
      kind: "list",
      items: entrySources.map((source) => {
        const details = [
          source.authorOrOrganization,
          source.publisher,
          source.publicationDate,
          source.locator,
          source.urlOrIdentifier,
        ]
          .filter(Boolean)
          .join(", ");
        return `${source.title || "Untitled source"} — ${source.sourceCategory}${details ? ` (${details})` : ""}${
          source.supports ? ` Supports: ${source.supports}` : ""
        }`;
      }),
    });
  }

  blocks.push({
    kind: "footer",
    text: "Exported from TryTools Herb and Incense Reference Notebook. These are user-maintained notes. The notebook does not assess whether a material is safe for you, and it gives no medical advice. Not connected to poisoning advice: for exposure or suspected poisoning, contact local emergency services or a poison control centre.",
  });
  return blocks;
}
