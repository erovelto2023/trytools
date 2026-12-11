/**
 * Altar and Supply Inventory: a local catalogue of the items a user already
 * owns. It records what is there, where it lives and what the user wants to
 * review. It does not recommend purchases, rate safety or supply meanings.
 */

export type QuantityStatus = "in-stock" | "low" | "out" | "not-tracked";
export const QUANTITY_STATUSES: { id: QuantityStatus; label: string; short: string }[] = [
  { id: "in-stock", label: "In stock", short: "In stock" },
  { id: "low", label: "Low", short: "Low" },
  { id: "out", label: "Out", short: "Out" },
  { id: "not-tracked", label: "Not tracked", short: "Not tracked" },
];

export type Condition = "available" | "needs-review" | "used-up" | "set-aside" | "custom";
export const CONDITIONS: { id: Condition; label: string }[] = [
  { id: "available", label: "Available" },
  { id: "needs-review", label: "Needs review" },
  { id: "used-up", label: "Used up" },
  { id: "set-aside", label: "Set aside" },
  { id: "custom", label: "My own label" },
];

export type Category = {
  id: string;
  name: string;
  isCustom: boolean;
};

export const STARTER_CATEGORIES: Category[] = [
  { id: "tools", name: "Tools", isCustom: false },
  { id: "candles", name: "Candles", isCustom: false },
  { id: "herbs", name: "Herbs and botanicals", isCustom: false },
  { id: "crystals", name: "Crystals and stones", isCustom: false },
  { id: "incense", name: "Incense and resins", isCustom: false },
  { id: "books", name: "Books and references", isCustom: false },
  { id: "containers", name: "Containers and storage", isCustom: false },
  { id: "seasonal", name: "Seasonal items", isCustom: false },
  { id: "custom", name: "Custom", isCustom: false },
];

export type Item = {
  id: string;
  name: string;
  categoryId: string;
  description: string;
  quantityValue: string;
  quantityUnit: string;
  quantityStatus: QuantityStatus;
  storageLocation: string;
  condition: Condition;
  customCondition: string;
  tags: string[];
  intendedUse: string;
  notes: string;
  reviewDate: string;
  replacementNote: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ChecklistEntry = {
  itemId: string;
  setAside: boolean;
  checked: boolean;
  note: string;
};

export type Checklist = {
  id: string;
  title: string;
  note: string;
  noItemNote: string;
  entries: ChecklistEntry[];
  createdAt: string;
  updatedAt: string;
};

export type Inventory = {
  items: Item[];
  categories: Category[];
  checklists: Checklist[];
  lastBackupAt: string;
};

export type Filters = {
  query: string;
  categoryId: string;
  quantity: QuantityStatus | "all";
  condition: Condition | "all";
  location: string;
  archived: boolean;
  sort: "name" | "updated" | "status" | "location";
};

export const EMPTY_FILTERS: Filters = {
  query: "",
  categoryId: "all",
  quantity: "all",
  condition: "all",
  location: "",
  archived: false,
  sort: "name",
};

export const EMPTY_INVENTORY: Inventory = {
  items: [],
  categories: STARTER_CATEGORIES,
  checklists: [],
  lastBackupAt: "",
};

export const MAX_ITEMS = 3000;
export const MAX_CHECKLISTS = 300;
export const MAX_TEXT = 20_000;
export const MAX_BACKUP_BYTES = 8 * 1024 * 1024;

const nowIso = () => new Date().toISOString();

export function newItem(patch: Partial<Item> = {}): Item {
  const stamp = nowIso();
  return {
    id: crypto.randomUUID(),
    name: "",
    categoryId: "",
    description: "",
    quantityValue: "",
    quantityUnit: "",
    quantityStatus: "not-tracked",
    storageLocation: "",
    condition: "available",
    customCondition: "",
    tags: [],
    intendedUse: "",
    notes: "",
    reviewDate: "",
    replacementNote: "",
    archived: false,
    createdAt: stamp,
    updatedAt: stamp,
    ...patch,
  };
}

export function newCategory(name: string): Category {
  return { id: crypto.randomUUID(), name: name.trim().slice(0, 80) || "My category", isCustom: true };
}

export function newChecklist(title = ""): Checklist {
  const stamp = nowIso();
  return {
    id: crypto.randomUUID(),
    title: title.trim().slice(0, 200),
    note: "",
    noItemNote: "",
    entries: [],
    createdAt: stamp,
    updatedAt: stamp,
  };
}

export function categoryName(categories: Category[], id: string): string {
  return categories.find((category) => category.id === id)?.name ?? "Uncategorized";
}

export function quantityStatusLabel(id: QuantityStatus): string {
  return QUANTITY_STATUSES.find((status) => status.id === id)?.label ?? "Not tracked";
}

export function quantityText(item: Item): string {
  const value = item.quantityValue.trim();
  const unit = item.quantityUnit.trim();
  if (value) return `${value}${unit ? ` ${unit}` : ""}`;
  return quantityStatusLabel(item.quantityStatus);
}

export function conditionLabel(item: Item): string {
  if (item.condition === "custom") return item.customCondition.trim() || "My own label";
  return CONDITIONS.find((condition) => condition.id === item.condition)?.label ?? "Available";
}

export function isCounted(item: Item): boolean {
  return Boolean(item.quantityValue.trim());
}

/** Days until the review date. Negative means the date has passed. */
export function daysUntil(value: string): number | null {
  if (!value) return null;
  const target = new Date(`${value}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function reviewBadge(item: Item): string {
  const days = daysUntil(item.reviewDate);
  if (days === null) return "";
  if (days < 0) return `Review date passed (${formatDay(item.reviewDate)})`;
  if (days === 0) return "Review today";
  if (days <= 30) return `Review in ${days} day${days === 1 ? "" : "s"}`;
  return `Review by ${formatDay(item.reviewDate)}`;
}

export function reviewSoon(item: Item): boolean {
  const days = daysUntil(item.reviewDate);
  return days !== null && days <= 30;
}

export function allLocations(items: Item[]): string[] {
  return [...new Set(items.map((item) => item.storageLocation.trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b)
  );
}

export function allTags(items: Item[]): string[] {
  return [...new Set(items.flatMap((item) => item.tags))].sort((a, b) => a.localeCompare(b));
}

export function filterItems(items: Item[], filters: Filters): Item[] {
  const query = filters.query.trim().toLowerCase();
  const result = items.filter((item) => {
    if (!filters.archived && item.archived) return false;
    if (filters.archived && !item.archived) return false;
    if (filters.categoryId !== "all" && item.categoryId !== filters.categoryId) return false;
    if (filters.quantity !== "all" && item.quantityStatus !== filters.quantity) return false;
    if (filters.condition !== "all" && item.condition !== filters.condition) return false;
    if (filters.location && item.storageLocation.trim() !== filters.location) return false;
    if (!query) return true;
    const haystack = [
      item.name,
      item.description,
      item.storageLocation,
      item.intendedUse,
      item.notes,
      item.replacementNote,
      item.quantityUnit,
      item.tags.join(" "),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });

  const rank: Record<QuantityStatus, number> = { out: 0, low: 1, "not-tracked": 2, "in-stock": 3 };
  return result.sort((a, b) => {
    if (filters.sort === "updated") return b.updatedAt.localeCompare(a.updatedAt);
    if (filters.sort === "status") {
      const diff = rank[a.quantityStatus] - rank[b.quantityStatus];
      return diff !== 0 ? diff : a.name.localeCompare(b.name);
    }
    if (filters.sort === "location") {
      const left = a.storageLocation.trim().toLowerCase() || "\uffff";
      const right = b.storageLocation.trim().toLowerCase() || "\uffff";
      return left.localeCompare(right) || a.name.localeCompare(b.name);
    }
    return a.name.localeCompare(b.name);
  });
}

export function summary(items: Item[]) {
  const active = items.filter((item) => !item.archived);
  const lowOrOut = active.filter((item) => item.quantityStatus === "low" || item.quantityStatus === "out");
  const review = active.filter((item) => reviewSoon(item));
  const categoriesInUse = new Set(active.map((item) => item.categoryId).filter(Boolean));
  return {
    total: active.length,
    lowOrOut: lowOrOut.length,
    review: review.length,
    categories: categoriesInUse.size,
    archived: items.length - active.length,
    lowItems: lowOrOut,
    reviewItems: review,
  };
}

export function groupByCategory(items: Item[], categories: Category[]): { category: Category; items: Item[] }[] {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const key = item.categoryId || "";
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.entries()]
    .map(([id, list]) => ({
      category:
        categories.find((category) => category.id === id) ??
        ({ id: "", name: "Uncategorized", isCustom: false } as Category),
      items: [...list].sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => a.category.name.localeCompare(b.category.name));
}

export function categoryInUse(inventory: Inventory, id: string): number {
  return inventory.items.filter((item) => item.categoryId === id).length;
}

export function removeCategory(inventory: Inventory, id: string): Inventory {
  return {
    ...inventory,
    categories: inventory.categories.filter((category) => category.id !== id),
    items: inventory.items.map((item) => (item.categoryId === id ? { ...item, categoryId: "" } : item)),
  };
}

export function duplicateItem(item: Item): Item {
  return {
    ...item,
    id: crypto.randomUUID(),
    name: `Copy of ${item.name || "item"}`.slice(0, 200),
    tags: [...item.tags],
    archived: false,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
}

export function checklistProgress(checklist: Checklist): { done: number; total: number } {
  return {
    done: checklist.entries.filter((entry) => entry.checked).length,
    total: checklist.entries.length,
  };
}

export function formatDay(value: string): string {
  if (!value) return "No date";
  const date = new Date(value.length <= 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function formatDateTime(value: string): string {
  if (!value) return "Never";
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

/* ---------- Export ---------- */

const CSV_COLUMNS = [
  "name",
  "category",
  "quantity",
  "quantity_unit",
  "quantity_status",
  "storage_location",
  "condition",
  "tags",
  "intended_use",
  "notes",
  "review_date",
  "replacement_note",
  "archived",
  "created",
  "updated",
] as const;

export const CSV_FIELDS = [
  "Name",
  "Category",
  "Quantity",
  "Quantity unit",
  "Quantity status",
  "Storage location",
  "Condition",
  "Tags",
  "Intended use",
  "Your notes",
  "Review date",
  "Replacement note",
  "Archived",
  "Created",
  "Updated",
];

function csvCell(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function toCsv(items: Item[], categories: Category[]): string {
  const rows = [CSV_COLUMNS.join(",")];
  for (const item of items) {
    rows.push(
      [
        item.name,
        categoryName(categories, item.categoryId),
        item.quantityValue,
        item.quantityUnit,
        quantityStatusLabel(item.quantityStatus),
        item.storageLocation,
        conditionLabel(item),
        item.tags.join("; "),
        item.intendedUse,
        item.notes,
        item.reviewDate,
        item.replacementNote,
        item.archived ? "yes" : "no",
        item.createdAt,
        item.updatedAt,
      ]
        .map((value) => csvCell(String(value)))
        .join(",")
    );
  }
  return rows.join("\r\n");
}

export function buildBackup(inventory: Inventory): string {
  return JSON.stringify(
    {
      schema: "trytools-altar-inventory",
      version: 1,
      exportedAt: nowIso(),
      items: inventory.items,
      categories: inventory.categories,
      checklists: inventory.checklists,
    },
    null,
    2
  );
}

export function toMarkdown(inventory: Inventory): string {
  const groups = groupByCategory(inventory.items, inventory.categories);
  const lines = [
    "# Altar and Supply Inventory",
    "",
    "Exported from TryTools. This is your own inventory. Keep the file private.",
    "",
    "The inventory does not recommend purchases or assess item safety.",
    "",
  ];
  for (const group of groups) {
    lines.push(`## ${group.category.name}`, "");
    for (const item of group.items) {
      lines.push(`### ${item.name || "Untitled item"}`);
      lines.push(`- Quantity: ${quantityText(item)}`);
      if (item.storageLocation) lines.push(`- Location: ${item.storageLocation}`);
      lines.push(`- Condition: ${conditionLabel(item)}`);
      if (item.tags.length) lines.push(`- Tags: ${item.tags.join(", ")}`);
      if (item.reviewDate) lines.push(`- Review date: ${formatDay(item.reviewDate)}`);
      if (item.description) lines.push("", item.description);
      if (item.intendedUse) lines.push("", `Intended use: ${item.intendedUse}`);
      if (item.notes) lines.push("", `Your note: ${item.notes}`);
      if (item.replacementNote) lines.push("", `My replacement or substitute note: ${item.replacementNote}`);
      if (item.archived) lines.push("", "*Archived*");
      lines.push("");
    }
  }
  if (inventory.checklists.length) {
    lines.push("# Checklists", "");
    for (const checklist of inventory.checklists) {
      lines.push(`## ${checklist.title || "Untitled checklist"}`, "");
      for (const entry of checklist.entries) {
        const item = inventory.items.find((candidate) => candidate.id === entry.itemId);
        if (!item) continue;
        lines.push(`- [${entry.checked ? "x" : " "}] ${item.name}${entry.setAside ? " (set aside)" : ""}`);
      }
      if (checklist.noItemNote) lines.push("", checklist.noItemNote);
      if (checklist.note) lines.push("", checklist.note);
      lines.push("");
    }
  }
  lines.push("---", "No item is required or recommended. The inventory does not assess safety.");
  return lines.join("\n");
}

export type PdfBlock =
  | { kind: "title"; text: string }
  | { kind: "meta"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string; muted?: boolean }
  | { kind: "list"; items: string[] }
  | { kind: "footer"; text: string };

function itemLine(item: Item): string {
  const parts = [quantityText(item), item.storageLocation.trim() || "No location", conditionLabel(item)];
  if (item.reviewDate) parts.push(`Review ${formatDay(item.reviewDate)}`);
  if (item.tags.length) parts.push(item.tags.map((tag) => `#${tag}`).join(" "));
  return `${item.name || "Untitled item"} — ${parts.join(" · ")}`;
}

export function buildInventoryPdfBlocks(inventory: Inventory, items: Item[], title: string): PdfBlock[] {
  const blocks: PdfBlock[] = [{ kind: "title", text: title }];
  blocks.push({
    kind: "meta",
    text: `${items.length} item${items.length === 1 ? "" : "s"} · Exported ${formatDay(nowIso())}`,
  });
  blocks.push({
    kind: "meta",
    text: "Your inventory. No item is required or recommended, and safety is not assessed.",
  });
  for (const group of groupByCategory(items, inventory.categories)) {
    blocks.push({ kind: "heading", text: group.category.name });
    blocks.push({ kind: "list", items: group.items.map(itemLine) });
  }
  blocks.push({
    kind: "footer",
    text: "Exported from TryTools Altar and Supply Inventory. Quantity and condition are your own records.",
  });
  return blocks;
}

export function buildChecklistPdfBlocks(inventory: Inventory, checklist: Checklist): PdfBlock[] {
  const blocks: PdfBlock[] = [{ kind: "title", text: checklist.title || "Checklist" }];
  blocks.push({ kind: "meta", text: `Plan with what I have · ${formatDay(checklist.createdAt)}` });
  blocks.push({
    kind: "meta",
    text: "Items come from your inventory. Completing this list does not change any quantity.",
  });
  const lines = checklist.entries.flatMap((entry) => {
    const item = inventory.items.find((candidate) => candidate.id === entry.itemId);
    if (!item) return [];
    const flags = [entry.setAside ? "set aside" : "", entry.checked ? "done" : ""].filter(Boolean).join(", ");
    return [`[${entry.checked ? "x" : " "}] ${item.name} — ${quantityText(item)} · ${item.storageLocation || "No location"}${flags ? ` · ${flags}` : ""}`];
  });
  blocks.push({ kind: "list", items: lines.length ? lines : ["No items selected."] });
  if (checklist.noItemNote.trim()) blocks.push({ kind: "paragraph", text: checklist.noItemNote });
  if (checklist.note.trim()) blocks.push({ kind: "paragraph", text: checklist.note });
  blocks.push({
    kind: "footer",
    text: "Exported from TryTools Altar and Supply Inventory. No item is required or recommended.",
  });
  return blocks;
}

/* ---------- Parsing a backup ---------- */

export type ParsedBackup = {
  items: Item[];
  categories: Category[];
  checklists: Checklist[];
  exportedAt: string;
};

export type ImportMode = "merge" | "skip" | "duplicate";

export function readItem(value: unknown): Item | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const name = typeof raw.name === "string" ? raw.name.slice(0, 200) : "";
  if (!name.trim()) return null;
  const stamp = nowIso();
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : crypto.randomUUID(),
    name,
    categoryId: typeof raw.categoryId === "string" ? raw.categoryId.slice(0, 100) : "",
    description: typeof raw.description === "string" ? raw.description.slice(0, MAX_TEXT) : "",
    quantityValue: typeof raw.quantityValue === "string" ? raw.quantityValue.slice(0, 100) : "",
    quantityUnit: typeof raw.quantityUnit === "string" ? raw.quantityUnit.slice(0, 40) : "",
    quantityStatus: (QUANTITY_STATUSES.some((status) => status.id === raw.quantityStatus)
      ? raw.quantityStatus
      : "not-tracked") as QuantityStatus,
    storageLocation: typeof raw.storageLocation === "string" ? raw.storageLocation.slice(0, 200) : "",
    condition: (CONDITIONS.some((condition) => condition.id === raw.condition)
      ? raw.condition
      : "available") as Condition,
    customCondition: typeof raw.customCondition === "string" ? raw.customCondition.slice(0, 80) : "",
    tags: Array.isArray(raw.tags)
      ? [...new Set(raw.tags.filter((tag): tag is string => typeof tag === "string").map((tag) => tag.slice(0, 40)))].slice(0, 30)
      : [],
    intendedUse: typeof raw.intendedUse === "string" ? raw.intendedUse.slice(0, MAX_TEXT) : "",
    notes: typeof raw.notes === "string" ? raw.notes.slice(0, MAX_TEXT) : "",
    reviewDate: typeof raw.reviewDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.reviewDate) ? raw.reviewDate : "",
    replacementNote: typeof raw.replacementNote === "string" ? raw.replacementNote.slice(0, MAX_TEXT) : "",
    archived: raw.archived === true,
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : stamp,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : stamp,
  };
}

export function readCategory(value: unknown): Category | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const name = typeof raw.name === "string" ? raw.name.trim().slice(0, 80) : "";
  if (!name) return null;
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : crypto.randomUUID(),
    name,
    isCustom: raw.isCustom !== false,
  };
}

export function readChecklist(value: unknown, knownItemIds: Set<string>): Checklist | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const stamp = nowIso();
  const entries: ChecklistEntry[] = Array.isArray(raw.entries)
    ? (raw.entries
        .map((entry) => {
          const candidate = (entry ?? {}) as Record<string, unknown>;
          const itemId = typeof candidate.itemId === "string" ? candidate.itemId : "";
          if (!itemId || !knownItemIds.has(itemId)) return null;
          return {
            itemId,
            setAside: candidate.setAside === true,
            checked: candidate.checked === true,
            note: typeof candidate.note === "string" ? candidate.note.slice(0, 1000) : "",
          };
        })
        .filter((entry): entry is ChecklistEntry => Boolean(entry))
        .slice(0, 500) as ChecklistEntry[])
    : [];
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : crypto.randomUUID(),
    title: typeof raw.title === "string" ? raw.title.slice(0, 200) : "",
    note: typeof raw.note === "string" ? raw.note.slice(0, MAX_TEXT) : "",
    noItemNote: typeof raw.noItemNote === "string" ? raw.noItemNote.slice(0, MAX_TEXT) : "",
    entries,
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : stamp,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : stamp,
  };
}

export function parseBackup(text: string): { backup: ParsedBackup | null; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { backup: null, error: "This file is not valid JSON." };
  }
  if (!parsed || typeof parsed !== "object") {
    return { backup: null, error: "This file does not contain an inventory backup." };
  }
  const data = parsed as Record<string, unknown>;
  if (data.schema !== "trytools-altar-inventory") {
    return { backup: null, error: "This is not an Altar and Supply Inventory backup." };
  }
  if (!Array.isArray(data.items)) {
    return { backup: null, error: "The backup has no item list." };
  }
  const items = data.items
    .slice(0, MAX_ITEMS)
    .map(readItem)
    .filter((item): item is Item => Boolean(item));
  const itemIds = new Set(items.map((item) => item.id));
  const categories = [
    ...STARTER_CATEGORIES,
    ...(Array.isArray(data.categories)
      ? (data.categories
          .map(readCategory)
          .filter((category): category is Category => Boolean(category))
          .slice(0, 200) as Category[])
      : []),
  ].filter((category, index, all) => all.findIndex((candidate) => candidate.id === category.id) === index);
  const checklists = Array.isArray(data.checklists)
    ? (data.checklists
        .slice(0, MAX_CHECKLISTS)
        .map((checklist) => readChecklist(checklist, itemIds))
        .filter((checklist): checklist is Checklist => Boolean(checklist)) as Checklist[])
    : [];
  if (items.length === 0) {
    return { backup: null, error: "The backup has no items with a name." };
  }
  return {
    backup: {
      items,
      categories,
      checklists,
      exportedAt: typeof data.exportedAt === "string" ? data.exportedAt : "",
    },
    error: "",
  };
}

export function applyImport(
  inventory: Inventory,
  backup: ParsedBackup,
  mode: ImportMode
): { inventory: Inventory; added: number; updated: number; skipped: number } {
  const items = new Map(inventory.items.map((item) => [item.id, item]));
  let added = 0;
  let updated = 0;
  let skipped = 0;

  for (const incoming of backup.items) {
    const existing = items.get(incoming.id);
    if (!existing) {
      items.set(incoming.id, incoming);
      added += 1;
    } else if (mode === "merge") {
      items.set(incoming.id, { ...incoming, updatedAt: nowIso() });
      updated += 1;
    } else if (mode === "duplicate") {
      const copy = { ...incoming, id: crypto.randomUUID(), name: `${incoming.name} (imported)`.slice(0, 200) };
      items.set(copy.id, copy);
      added += 1;
    } else {
      skipped += 1;
    }
  }

  const categories = [...inventory.categories];
  for (const category of backup.categories) {
    if (!categories.some((candidate) => candidate.id === category.id)) categories.push(category);
  }

  const checklists = new Map(inventory.checklists.map((checklist) => [checklist.id, checklist]));
  for (const incoming of backup.checklists) {
    const existing = checklists.get(incoming.id);
    if (!existing) {
      checklists.set(incoming.id, incoming);
    } else if (mode === "merge") {
      checklists.set(incoming.id, incoming);
    } else if (mode === "duplicate") {
      const copy = {
        ...incoming,
        id: crypto.randomUUID(),
        title: `${incoming.title} (imported)`.slice(0, 200),
      };
      checklists.set(copy.id, copy);
    }
  }

  return {
    inventory: {
      ...inventory,
      items: [...items.values()],
      categories,
      checklists: [...checklists.values()],
    },
    added,
    updated,
    skipped,
  };
}
