"use client";

import { useRef, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Boxes,
  CalendarDays,
  Download,
  FileDown,
  FileUp,
  ListChecks,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import {
  CSV_FIELDS,
  EMPTY_FILTERS,
  EMPTY_INVENTORY,
  MAX_BACKUP_BYTES,
  QUANTITY_STATUSES,
  allLocations,
  applyImport,
  buildBackup,
  categoryInUse,
  categoryName,
  checklistProgress,
  conditionLabel,
  duplicateItem as copyItem,
  filterItems,
  formatDateTime,
  newCategory,
  newChecklist,
  newItem,
  parseBackup,
  quantityText,
  reviewBadge,
  reviewSoon,
  removeCategory,
  summary,
  toCsv,
  toMarkdown,
  type Category,
  type Checklist,
  type Condition,
  type Filters,
  type ImportMode,
  type Inventory,
  type Item,
  type ParsedBackup,
  type QuantityStatus,
} from "@/lib/inventory/model";
import {
  clearInventory,
  downloadText,
  loadInventory,
  markBackup,
  readInventoryStore,
  storageBytes,
} from "@/lib/inventory/storage";
import { useAccountSave } from "@/lib/use-account-save";
import { AccountLoadError, AccountSaveBar } from "./AccountSaveBar";
import {
  downloadChecklistPdf,
  downloadInventoryPdf,
  printChecklist,
  printInventory,
} from "@/lib/inventory/print";
import { ItemEditor } from "./inventory/ItemEditor";
import { ChecklistEditor } from "./inventory/ChecklistEditor";

type View = "welcome" | "inventory" | "editor" | "checklists" | "checklist" | "categories" | "data";

type ImportPreview = { backup: ParsedBackup; name: string; bytes: number };

export default function AltarInventory() {
  const {
    store: inventory,
    setStore: setInventory,
    signedIn,
    loading,
    loadFailed,
    reload,
    status,
    error,
    saveNow,
    clearRemote,
  } = useAccountSave<Inventory>({
    slug: "altar-inventory",
    empty: EMPTY_INVENTORY,
    parse: readInventoryStore,
    hasData: (value) => value.items.length > 0 || value.checklists.length > 0,
    legacyLoad: loadInventory,
    clearLegacy: clearInventory,
  });
  const [view, setView] = useState<View>("welcome");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [checklistId, setChecklistId] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newChecklistTitle, setNewChecklistTitle] = useState("");
  const [exportCategoryId, setExportCategoryId] = useState("all");
  const [exportArchived, setExportArchived] = useState(false);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>("merge");
  const [importError, setImportError] = useState("");
  const [importMessage, setImportMessage] = useState("");
  const [notice, setNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const editing = editingId ? inventory.items.find((item) => item.id === editingId) ?? null : null;
  const checklist = checklistId ? inventory.checklists.find((item) => item.id === checklistId) ?? null : null;
  const visible = filterItems(inventory.items, filters);
  const counts = summary(inventory.items);
  const locations = allLocations(inventory.items);
  const bytes = storageBytes(inventory);
  const sizeWarning =
    bytes > 3.5 * 1024 * 1024
      ? "Your saved data is large. Export a backup and remove items or shorten long notes."
      : "";

  function openItem(id: string) {
    setEditingId(id);
    setNotice("");
    setView("editor");
  }

  function addItem() {
    const item = newItem({ categoryId: filters.categoryId === "all" ? "" : filters.categoryId });
    setInventory((previous) => ({ ...previous, items: [item, ...previous.items] }));
    setEditingId(item.id);
    setNotice("");
    setView("editor");
  }

  function patchItem(patch: Partial<Item>) {
    if (!editingId) return;
    setInventory((previous) => ({
      ...previous,
      items: previous.items.map((item) =>
        item.id === editingId ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item
      ),
    }));
  }

  async function saveItem() {
    if (!editing) return;
    if (!signedIn) {
      window.alert("Sign in to save. Nothing has been saved to an account yet.");
      return;
    }
    if (!editing.name.trim()) {
      window.alert("Add an item name before you save.");
      return;
    }
    const saved = await saveNow();
    setNotice(saved ? "Saved to your account." : "Could not save. Check your connection.");
  }

  function duplicateEditing() {
    if (!editing) return;
    const copy = copyItem(editing);
    setInventory((previous) => ({ ...previous, items: [copy, ...previous.items] }));
    setEditingId(copy.id);
    setNotice("Copy made.");
  }

  function toggleArchive(item: Item) {
    setInventory((previous) => ({
      ...previous,
      items: previous.items.map((candidate) =>
        candidate.id === item.id
          ? { ...candidate, archived: !candidate.archived, updatedAt: new Date().toISOString() }
          : candidate
      ),
    }));
  }

  function deleteItem(item: Item) {
    if (
      !window.confirm(
        `Delete “${item.name || "this item"}”? It is removed from the inventory and from any checklist.`
      )
    ) {
      return;
    }
    setInventory((previous) => ({
      ...previous,
      items: previous.items.filter((candidate) => candidate.id !== item.id),
      checklists: previous.checklists.map((list) => ({
        ...list,
        entries: list.entries.filter((entry) => entry.itemId !== item.id),
      })),
    }));
    setEditingId(null);
    setView("inventory");
  }

  function startChecklist() {
    const list = newChecklist(newChecklistTitle.trim() || `Checklist for ${new Date().toLocaleDateString()}`);
    setInventory((previous) => ({ ...previous, checklists: [list, ...previous.checklists] }));
    setChecklistId(list.id);
    setNewChecklistTitle("");
    setView("checklist");
  }

  function patchChecklist(patch: Partial<Checklist>) {
    if (!checklistId) return;
    setInventory((previous) => ({
      ...previous,
      checklists: previous.checklists.map((list) =>
        list.id === checklistId ? { ...list, ...patch, updatedAt: new Date().toISOString() } : list
      ),
    }));
  }

  function deleteChecklist(id: string) {
    const list = inventory.checklists.find((candidate) => candidate.id === id);
    if (!window.confirm(`Delete “${list?.title || "this checklist"}”? Your inventory and quantities do not change.`)) {
      return;
    }
    setInventory((previous) => ({
      ...previous,
      checklists: previous.checklists.filter((candidate) => candidate.id !== id),
    }));
    setChecklistId(null);
    setView("checklists");
  }

  function addCategory() {
    const name = newCategoryName.trim();
    if (!name) return;
    if (inventory.categories.some((category) => category.name.toLowerCase() === name.toLowerCase())) {
      window.alert("A category with this name already exists.");
      return;
    }
    setInventory((previous) => ({ ...previous, categories: [...previous.categories, newCategory(name)] }));
    setNewCategoryName("");
  }

  function renameCategory(id: string, name: string) {
    setInventory((previous) => ({
      ...previous,
      categories: previous.categories.map((category) =>
        category.id === id && category.isCustom ? { ...category, name: name.slice(0, 80) } : category
      ),
    }));
  }

  function deleteCategory(category: Category) {
    const used = categoryInUse(inventory, category.id);
    const message = used
      ? `Delete “${category.name}”? ${used} item${used === 1 ? "" : "s"} will stay in your inventory and become Uncategorized.`
      : `Delete “${category.name}”?`;
    if (!window.confirm(message)) return;
    setInventory((previous) => removeCategory(previous, category.id));
    if (filters.categoryId === category.id) setFilters({ ...filters, categoryId: "all" });
  }

  function listTitle(): string {
    if (filters.categoryId === "all") return "Supply inventory";
    return `${categoryName(inventory.categories, filters.categoryId)} inventory`;
  }

  function printList() {
    if (visible.length === 0) {
      window.alert("There are no items to print with these filters.");
      return;
    }
    printInventory(inventory, visible, listTitle());
  }

  function pdfList() {
    if (visible.length === 0) {
      window.alert("There are no items to save with these filters.");
      return;
    }
    void downloadInventoryPdf(inventory, visible, listTitle());
  }

  function exportBackup() {
    downloadText("altar-supply-inventory-backup.json", buildBackup(inventory), "application/json");
    setInventory((previous) => ({ ...previous, lastBackupAt: markBackup() }));
    setImportMessage("Complete JSON backup downloaded.");
  }

  function exportCsv() {
    const items = inventory.items
      .filter((item) => (exportCategoryId === "all" ? true : item.categoryId === exportCategoryId))
      .filter((item) => (exportArchived ? true : !item.archived));
    if (items.length === 0) {
      window.alert("No items match this export choice.");
      return;
    }
    downloadText("altar-supply-inventory.csv", toCsv(items, inventory.categories), "text/csv;charset=utf-8");
    setInventory((previous) => ({ ...previous, lastBackupAt: markBackup() }));
    setImportMessage(`CSV downloaded with ${items.length} items.`);
  }

  function exportMarkdown() {
    downloadText("altar-supply-inventory.md", toMarkdown(inventory), "text/markdown;charset=utf-8");
    setInventory((previous) => ({ ...previous, lastBackupAt: markBackup() }));
    setImportMessage("Markdown list downloaded.");
  }

  async function readBackup(file: File) {
    setImportError("");
    setImportMessage("");
    if (file.size > MAX_BACKUP_BYTES) {
      setImportError("The file is too large. The limit is 8 MB.");
      return;
    }
    const text = await file.text();
    const { backup, error } = parseBackup(text);
    if (!backup) {
      setImportError(error);
      setPreview(null);
      return;
    }
    setPreview({ backup, name: file.name, bytes: file.size });
    setImportMode("merge");
  }

  function commitImport() {
    if (!preview) return;
    const result = applyImport(inventory, preview.backup, importMode);
    setInventory(result.inventory);
    setImportMessage(
      `Import done. Added ${result.added} items, updated ${result.updated}, skipped ${result.skipped}. Your categories and checklists were merged.`
    );
    setPreview(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function clearAll() {
    if (
      !window.confirm(
        "Delete all inventory data in your account? This removes every item, category you added, checklist and note. It cannot be undone without a backup."
      )
    ) {
      return;
    }
    clearInventory();
    void clearRemote();
    setInventory(EMPTY_INVENTORY);
    setEditingId(null);
    setChecklistId(null);
    setFilters(EMPTY_FILTERS);
    setView("inventory");
    setImportMessage("");
    setImportError("");
  }

  const savedLabel = status === "saving" ? "Saving to your account…" : status === "saved" ? "Saved to your account" : "";

  function navButton(target: View, label: string, icon: React.ReactNode) {
    return (
      <button type="button" onClick={() => setView(target)} className="btn-secondary h-8 px-2.5 text-[11.5px]">
        {icon} {label}
      </button>
    );
  }

  function header() {
    return (
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Altar and Supply Inventory</h1>
          <p className="mt-1 text-[12px] text-slate-500">
            Track what you already have, where it is and what you may want to review.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {view !== "inventory" ? navButton("inventory", "Inventory", <Boxes className="h-3.5 w-3.5" />) : null}
          <button type="button" onClick={addItem} className="btn-primary h-8 px-3 text-[11.5px]">
            <Plus className="h-3.5 w-3.5" /> Add an item
          </button>
          {navButton("checklists", `Checklists (${inventory.checklists.length})`, <ListChecks className="h-3.5 w-3.5" />)}
          {navButton("categories", "Categories", <Tag className="h-3.5 w-3.5" />)}
          {navButton("data", "Backup", <Download className="h-3.5 w-3.5" />)}
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div>
        <AccountSaveBar slug="altar-inventory" toolName="Altar and Supply Inventory" status={status} error={error} />
        <div className="card p-8 text-center">
          <p className="text-sm text-slate-500">Loading your saved data…</p>
        </div>
      </div>
    );
  }

  if (loadFailed) {
    return <AccountLoadError toolName="Altar and Supply Inventory" error={error} onRetry={reload} />;
  }

  if (view === "welcome") {
    return (
      <div>
        <AccountSaveBar slug="altar-inventory" toolName="Altar and Supply Inventory" status={status} error={error} />
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          <span className="chip">Planner</span>
          <span className="chip">New</span>
          <span className="chip">Free tool</span>
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">Altar and Supply Inventory</h1>
        <p className="mt-2 max-w-2xl text-[13.5px] leading-6 text-slate-600">
          Track the tools and supplies you already have, where they are, and what may need attention. Use
          your own categories, quantities and labels.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="card p-4">
            <h2 className="text-[12.5px] font-semibold text-slate-800">Know what you have</h2>
            <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
              Record quantity, condition, location and a private note. Count it, mark a status, or leave it
              untracked.
            </p>
          </div>
          <div className="card p-4">
            <h2 className="text-[12.5px] font-semibold text-slate-800">Find it fast</h2>
            <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
              Search and filter by category, status and storage location. See the location without opening
              each item.
            </p>
          </div>
          <div className="card p-4">
            <h2 className="text-[12.5px] font-semibold text-slate-800">Plan with what you have</h2>
            <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
              Build a checklist for a season or task from items you already own. No item is required.
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-[11.5px] leading-5 text-slate-600">
          This is an organizer, not a shopping list. It does not recommend products, brands or purchases,
          and it does not assess whether an item is safe to use. Category names and meanings are yours to
          change.
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => setView("inventory")} className="btn-primary h-10 px-4 text-xs">
            <Boxes className="h-4 w-4" /> Browse inventory
          </button>
          <button type="button" onClick={addItem} className="btn-secondary h-10 px-4 text-xs">
            <Plus className="h-4 w-4" /> Add an item
          </button>
          <button type="button" onClick={() => setView("checklists")} className="btn-secondary h-10 px-4 text-xs">
            <ListChecks className="h-4 w-4" /> Plan with what I have
          </button>
        </div>

        <p className="mt-5 text-[11px] leading-5 text-slate-400">
          <ShieldCheck className="mr-1 inline h-3 w-3" /> Your inventory is saved to your account, so it can
          load on another device. Nothing is saved until you sign in. You can export a backup at any time.
        </p>
      </div>
    );
  }

  if (view === "editor" && editing) {
    return (
      <div>
        <AccountSaveBar slug="altar-inventory" toolName="Altar and Supply Inventory" status={status} error={error} />
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11.5px] text-slate-500">
            This is an organizer. It does not assess safety or recommend purchases.
          </p>
          <div className="flex gap-2">
            {navButton("inventory", "Inventory", <Boxes className="h-3.5 w-3.5" />)}
            {navButton("data", "Backup", <Download className="h-3.5 w-3.5" />)}
          </div>
        </div>
        {notice ? (
          <p role="status" className="mb-2 rounded-lg bg-emerald-50 px-3 py-2 text-[11.5px] text-emerald-800">
            {notice}
          </p>
        ) : null}
        <ItemEditor
          item={editing}
          categories={inventory.categories}
          savedLabel={savedLabel}
          onPatch={patchItem}
          onBack={() => setView("inventory")}
          onSave={saveItem}
          onDuplicate={duplicateEditing}
          onArchive={() => toggleArchive(editing)}
          onDelete={() => deleteItem(editing)}
        />
      </div>
    );
  }

  if (view === "checklist" && checklist) {
    return (
      <div>
        <AccountSaveBar slug="altar-inventory" toolName="Altar and Supply Inventory" status={status} error={error} />
        <div className="mb-2">{header()}</div>
        <ChecklistEditor
          inventory={inventory}
          checklist={checklist}
          onPatch={patchChecklist}
          onBack={() => setView("checklists")}
          onDelete={() => deleteChecklist(checklist.id)}
          onPrint={() => printChecklist(inventory, checklist)}
          onPdf={() => void downloadChecklistPdf(inventory, checklist)}
        />
      </div>
    );
  }

  if (view === "checklists") {
    return (
      <div>
        <AccountSaveBar slug="altar-inventory" toolName="Altar and Supply Inventory" status={status} error={error} />
        {header()}
        <section className="card mt-3 p-4">
          <h2 className="text-[13px] font-semibold text-slate-800">Plan with what I have</h2>
          <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
            A checklist is a selection from your inventory for an activity, season or personal plan. It is
            separate from the inventory, and marking an item done does not change its quantity.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              value={newChecklistTitle}
              onChange={(event) => setNewChecklistTitle(event.target.value.slice(0, 200))}
              placeholder="Checklist title, for example Winter observance"
              className="field h-9 min-w-56 flex-1 text-[12px]"
              aria-label="New checklist title"
            />
            <button type="button" onClick={startChecklist} className="btn-primary h-9 px-3 text-[11.5px]">
              <Plus className="h-3.5 w-3.5" /> Create checklist
            </button>
          </div>

          {inventory.checklists.length === 0 ? (
            <p className="mt-3 text-[11.5px] text-slate-400">
              No checklists yet. Create one, then add items you already own.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {inventory.checklists.map((list) => {
                const progress = checklistProgress(list);
                return (
                  <li key={list.id} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[12.5px] font-semibold text-slate-900">
                          {list.title || "Untitled checklist"}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {progress.done}/{progress.total} marked done · {list.entries.length} item
                          {list.entries.length === 1 ? "" : "s"} · Updated {formatDateTime(list.updatedAt)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setChecklistId(list.id);
                            setView("checklist");
                          }}
                          className="btn-secondary h-7 px-2 text-[11px]"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteChecklist(list.id)}
                          className="btn-ghost h-7 px-2 text-[11px] text-rose-700"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    );
  }

  if (view === "categories") {
    return (
      <div>
        <AccountSaveBar slug="altar-inventory" toolName="Altar and Supply Inventory" status={status} error={error} />
        {header()}
        <section className="card mt-3 p-4">
          <h2 className="text-[13px] font-semibold text-slate-800">Categories</h2>
          <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
            Starter categories can stay as they are. Add your own category, or rename and delete the ones
            you created. Deleting a category never deletes its items: they become Uncategorized until you
            move them.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              value={newCategoryName}
              onChange={(event) => setNewCategoryName(event.target.value.slice(0, 80))}
              placeholder="New category name"
              aria-label="New category name"
              className="field h-9 min-w-56 flex-1 text-[12px]"
            />
            <button type="button" onClick={addCategory} className="btn-primary h-9 px-3 text-[11.5px]">
              <Plus className="h-3.5 w-3.5" /> Add category
            </button>
          </div>

          <ul className="mt-3 space-y-2">
            {inventory.categories.map((category) => {
              const used = categoryInUse(inventory, category.id);
              return (
                <li key={category.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
                  {category.isCustom ? (
                    <input
                      value={category.name}
                      onChange={(event) => renameCategory(category.id, event.target.value)}
                      aria-label={`Rename ${category.name}`}
                      className="field h-8 min-w-0 flex-1 text-[12px]"
                    />
                  ) : (
                    <span className="min-w-0 flex-1 text-[12.5px] font-medium text-slate-800">{category.name}</span>
                  )}
                  <span className="text-[11px] text-slate-400">
                    {used} item{used === 1 ? "" : "s"}
                  </span>
                  {category.isCustom ? (
                    <button
                      type="button"
                      onClick={() => deleteCategory(category)}
                      className="btn-ghost h-7 px-2 text-[11px] text-rose-700"
                    >
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                  ) : (
                    <span className="text-[10.5px] text-slate-400">Starter</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    );
  }

  if (view === "data") {
    return (
      <div>
        <AccountSaveBar slug="altar-inventory" toolName="Altar and Supply Inventory" status={status} error={error} />
        {header()}
        <section className="card mt-3 p-4">
          <h2 className="text-[13px] font-semibold text-slate-800">Backup and privacy</h2>
          <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
            Items, categories, checklists, locations and notes are stored in your account. The server keeps
            them so they load on any device. They are not sent to analytics or AI services. Export a backup
            to keep your own copy.
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-[11.5px] text-slate-600 sm:grid-cols-4">
            <div>
              <dt className="text-slate-400">Items</dt>
              <dd>{inventory.items.length}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Checklists</dt>
              <dd>{inventory.checklists.length}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Saved data size</dt>
              <dd>{Math.round(bytes / 1024)} KB</dd>
            </div>
            <div>
              <dt className="text-slate-400">Last backup</dt>
              <dd>{inventory.lastBackupAt ? formatDateTime(inventory.lastBackupAt) : "Never"}</dd>
            </div>
          </dl>
          {sizeWarning ? (
            <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[11.5px] text-amber-900">{sizeWarning}</p>
          ) : null}

          <div className="mt-4 border-t border-slate-100 pt-3">
            <h3 className="text-[12px] font-semibold text-slate-800">Export</h3>
            <p className="mt-1 text-[11px] leading-5 text-slate-500">
              The JSON backup includes every item, category and checklist. It is the file to import later.
              CSV and Markdown are for reading and spreadsheets.
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <label className="block">
                <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                  CSV and print category
                </span>
                <select
                  value={exportCategoryId}
                  onChange={(event) => setExportCategoryId(event.target.value)}
                  className="field mt-1 h-8 w-full text-[11.5px]"
                >
                  <option value="all">All categories</option>
                  {inventory.categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="mt-5 flex items-center gap-1.5 text-[11.5px] text-slate-600">
                <input
                  type="checkbox"
                  checked={exportArchived}
                  onChange={(event) => setExportArchived(event.target.checked)}
                  className="h-3.5 w-3.5 accent-brand-600"
                />
                Include archived items in the CSV
              </label>
            </div>
            <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                CSV fields
              </p>
              <p className="mt-1 text-[11px] leading-5 text-slate-600">{CSV_FIELDS.join(" · ")}</p>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={exportBackup} className="btn-primary h-8 px-3 text-[11.5px]">
                <Download className="h-3.5 w-3.5" /> Export JSON backup
              </button>
              <button type="button" onClick={exportCsv} className="btn-secondary h-8 px-3 text-[11.5px]">
                <FileDown className="h-3.5 w-3.5" /> Export CSV
              </button>
              <button type="button" onClick={exportMarkdown} className="btn-secondary h-8 px-3 text-[11.5px]">
                <FileDown className="h-3.5 w-3.5" /> Export Markdown
              </button>
              <button
                type="button"
                onClick={() => {
                  if (inventory.items.length === 0) {
                    window.alert("Add an item before you print.");
                    return;
                  }
                  printInventory(inventory, inventory.items, "Supply inventory");
                }}
                className="btn-secondary h-8 px-3 text-[11.5px]"
              >
                <Printer className="h-3.5 w-3.5" /> Print all items
              </button>
            </div>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3">
            <h3 className="text-[12px] font-semibold text-slate-800">Import a backup</h3>
            <p className="mt-1 text-[11px] leading-5 text-slate-500">
              Choose a JSON backup. You will see what it holds before anything changes. The current
              inventory is never replaced without your confirmation.
            </p>
            <label className="btn-secondary mt-2 h-8 w-fit cursor-pointer px-3 text-[11.5px]">
              <FileUp className="h-3.5 w-3.5" /> Choose a backup file
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void readBackup(file);
                }}
              />
            </label>
            {importError ? (
              <p role="alert" className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-[11.5px] text-rose-800">
                {importError}
              </p>
            ) : null}
            {preview ? (
              <div className="mt-2 rounded-lg border border-slate-200 p-3">
                <p className="text-[12px] font-semibold text-slate-800">Preview: {preview.name}</p>
                <p className="mt-1 text-[11.5px] leading-5 text-slate-600">
                  {preview.backup.items.length} items, {preview.backup.categories.length} categories and{" "}
                  {preview.backup.checklists.length} checklists.{" "}
                  {
                    preview.backup.items.filter((incoming) =>
                      inventory.items.some((current) => current.id === incoming.id)
                    ).length
                  }{" "}
                  item(s) share an identifier with your inventory. Nothing has changed yet.
                </p>
                <label className="mt-2 block">
                  <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                    If an item already exists
                  </span>
                  <select
                    value={importMode}
                    onChange={(event) => setImportMode(event.target.value as ImportMode)}
                    className="field mt-1 h-8 w-full text-[11.5px]"
                  >
                    <option value="merge">Update my copy with the file</option>
                    <option value="skip">Keep my copy and skip the file</option>
                    <option value="duplicate">Add the file item as a new item</option>
                  </select>
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" onClick={commitImport} className="btn-primary h-8 px-3 text-[11.5px]">
                    Import now
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreview(null);
                      if (fileRef.current) fileRef.current.value = "";
                    }}
                    className="btn-ghost h-8 px-3 text-[11.5px]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}
            {importMessage ? (
              <p role="status" className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-[11.5px] text-emerald-800">
                {importMessage}
              </p>
            ) : null}
          </div>

          <div className="mt-4 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={clearAll}
              className="text-[11.5px] font-medium text-rose-700 hover:underline"
            >
              Delete all inventory data
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div>
      <AccountSaveBar slug="altar-inventory" toolName="Altar and Supply Inventory" status={status} error={error} />
      {header()}

      {notice ? (
        <p role="status" className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-[11.5px] text-emerald-800">
          {notice}
        </p>
      ) : null}

      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-3">
          <p className="text-[10.5px] font-semibold tracking-wide text-slate-400 uppercase">Tracked items</p>
          <p className="mt-0.5 text-xl font-semibold text-slate-900">{counts.total}</p>
        </div>
        <div className="card p-3">
          <p className="text-[10.5px] font-semibold tracking-wide text-slate-400 uppercase">Low or out</p>
          <p className="mt-0.5 text-xl font-semibold text-slate-900">{counts.lowOrOut}</p>
          <p className="text-[10.5px] text-slate-400">Your own status labels</p>
        </div>
        <div className="card p-3">
          <p className="text-[10.5px] font-semibold tracking-wide text-slate-400 uppercase">Review coming up</p>
          <p className="mt-0.5 text-xl font-semibold text-slate-900">{counts.review}</p>
          <p className="text-[10.5px] text-slate-400">Within 30 days or past due</p>
        </div>
        <div className="card p-3">
          <p className="text-[10.5px] font-semibold tracking-wide text-slate-400 uppercase">Categories in use</p>
          <p className="mt-0.5 text-xl font-semibold text-slate-900">{counts.categories}</p>
        </div>
      </div>

      <section className="card mt-3 p-4">
        <label className="relative block">
          <span className="sr-only">Search the inventory</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={filters.query}
            onChange={(event) => setFilters({ ...filters, query: event.target.value })}
            placeholder="Search names, notes, tags, locations and meanings"
            className="field h-9 w-full pl-9 text-[12px]"
          />
        </label>

        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="sr-only">Category</span>
            <select
              aria-label="Category filter"
              value={filters.categoryId}
              onChange={(event) => setFilters({ ...filters, categoryId: event.target.value })}
              className="field h-9 w-full text-[12px]"
            >
              <option value="all">Any category</option>
              {inventory.categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="sr-only">Quantity status</span>
            <select
              aria-label="Quantity filter"
              value={filters.quantity}
              onChange={(event) => setFilters({ ...filters, quantity: event.target.value as QuantityStatus | "all" })}
              className="field h-9 w-full text-[12px]"
            >
              <option value="all">Any quantity status</option>
              {QUANTITY_STATUSES.map((status) => (
                <option key={status.id} value={status.id}>
                  {status.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="sr-only">Condition</span>
            <select
              aria-label="Condition filter"
              value={filters.condition}
              onChange={(event) => setFilters({ ...filters, condition: event.target.value as Condition | "all" })}
              className="field h-9 w-full text-[12px]"
            >
              <option value="all">Any condition</option>
              <option value="available">Available</option>
              <option value="needs-review">Needs review</option>
              <option value="used-up">Used up</option>
              <option value="set-aside">Set aside</option>
              <option value="custom">My own label</option>
            </select>
          </label>
          <label className="block">
            <span className="sr-only">Storage location</span>
            <select
              aria-label="Location filter"
              value={filters.location}
              onChange={(event) => setFilters({ ...filters, location: event.target.value })}
              className="field h-9 w-full text-[12px]"
            >
              <option value="">Any location</option>
              {locations.map((location) => (
                <option key={location} value={location}>
                  {location}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <label className="sr-only" htmlFor="inventory-sort">
            Sort items
          </label>
          <select
            id="inventory-sort"
            value={filters.sort}
            onChange={(event) => setFilters({ ...filters, sort: event.target.value as Filters["sort"] })}
            className="field h-8 w-fit text-[11.5px]"
          >
            <option value="name">Sort by name</option>
            <option value="updated">Recently updated</option>
            <option value="status">Low or out first</option>
            <option value="location">Location</option>
          </select>
          <label className="flex items-center gap-1.5 text-[11.5px] text-slate-600">
            <input
              type="checkbox"
              checked={filters.archived}
              onChange={(event) => setFilters({ ...filters, archived: event.target.checked })}
              className="h-3.5 w-3.5 accent-brand-600"
            />
            Archived only ({counts.archived})
          </label>
          <button
            type="button"
            onClick={() => setFilters(EMPTY_FILTERS)}
            className="text-[11.5px] text-slate-500 hover:underline"
          >
            Reset filters
          </button>
          <span className="ml-auto text-[11px] text-slate-400" aria-live="polite">
            {savedLabel}
          </span>
        </div>
      </section>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11.5px] text-slate-500" aria-live="polite">
          {visible.length} {visible.length === 1 ? "item" : "items"}
          {filters.categoryId !== "all" ? ` in ${categoryName(inventory.categories, filters.categoryId)}` : ""}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={printList} className="btn-secondary h-8 px-2.5 text-[11.5px]">
            <Printer className="h-3.5 w-3.5" /> Print list
          </button>
          <button type="button" onClick={pdfList} className="btn-secondary h-8 px-2.5 text-[11.5px]">
            <Download className="h-3.5 w-3.5" /> Save PDF
          </button>
          <button type="button" onClick={() => setView("checklists")} className="btn-secondary h-8 px-2.5 text-[11.5px]">
            <ListChecks className="h-3.5 w-3.5" /> Plan with what I have
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="card mt-2 p-6 text-center">
          <p className="text-[13px] text-slate-600">
            {inventory.items.length === 0
              ? "No items yet. Add the first thing you already own."
              : filters.archived
                ? "No archived items."
                : "No items match these filters."}
          </p>
          <button type="button" onClick={addItem} className="btn-primary mt-3 h-8 px-3 text-[11.5px]">
            <Plus className="h-3.5 w-3.5" /> Add an item
          </button>
        </div>
      ) : (
        <ul className="mt-2 space-y-2">
          {visible.map((item) => (
            <li key={item.id} className="card p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[13px] font-semibold text-slate-900">{item.name || "Untitled item"}</p>
                    <span className="chip text-[10px]">{categoryName(inventory.categories, item.categoryId)}</span>
                    {item.archived ? <span className="chip text-[10px]">Archived</span> : null}
                    {item.quantityStatus === "low" || item.quantityStatus === "out" ? (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                        {item.quantityStatus === "low" ? "Low" : "Out"}
                      </span>
                    ) : null}
                    {reviewSoon(item) ? (
                      <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-800">
                        Review due
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-slate-600">
                    {quantityText(item)} · {item.storageLocation.trim() || "No location"} ·{" "}
                    {conditionLabel(item)}
                    {item.reviewDate ? ` · ${reviewBadge(item)}` : ""}
                  </p>
                  {item.description ? (
                    <p className="mt-0.5 text-[11px] text-slate-500">{item.description}</p>
                  ) : null}
                  {item.tags.length ? (
                    <p className="mt-1 text-[10.5px] text-slate-400">
                      {item.tags.map((tag) => `#${tag}`).join(" ")}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => openItem(item.id)} className="btn-secondary h-7 px-2 text-[11px]">
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const copy = copyItem(item);
                      setInventory((previous) => ({ ...previous, items: [copy, ...previous.items] }));
                    }}
                    className="btn-ghost h-7 px-2 text-[11px]"
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleArchive(item)}
                    className="btn-ghost h-7 px-2 text-[11px]"
                  >
                    {item.archived ? (
                      <ArchiveRestore className="h-3 w-3" />
                    ) : (
                      <Archive className="h-3 w-3" />
                    )}{" "}
                    {item.archived ? "Restore" : "Archive"}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteItem(item)}
                    className="btn-ghost h-7 px-2 text-[11px] text-rose-700"
                  >
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {counts.lowItems.length > 0 ? (
          <div className="card p-4">
            <h2 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-800">
              <X className="h-3.5 w-3.5" /> Marked low or out
            </h2>
            <ul className="mt-1 space-y-1 text-[11.5px] text-slate-600">
              {counts.lowItems.slice(0, 5).map((item) => (
                <li key={item.id}>
                  {item.name || "Untitled item"} — {quantityText(item)}
                  {item.storageLocation ? ` · ${item.storageLocation}` : ""}
                </li>
              ))}
            </ul>
            <p className="mt-1 text-[10.5px] text-slate-400">
              These are your labels. The app does not suggest a purchase.
            </p>
          </div>
        ) : null}
        {counts.reviewItems.length > 0 ? (
          <div className="card p-4">
            <h2 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-800">
              <CalendarDays className="h-3.5 w-3.5" /> Review dates
            </h2>
            <ul className="mt-1 space-y-1 text-[11.5px] text-slate-600">
              {counts.reviewItems.slice(0, 5).map((item) => (
                <li key={item.id}>
                  {item.name || "Untitled item"} — {reviewBadge(item)}
                </li>
              ))}
            </ul>
            <p className="mt-1 text-[10.5px] text-slate-400">Dates are reminders you set. The app does not send notifications.</p>
          </div>
        ) : null}
      </div>

      <p className="mt-4 text-[11px] leading-5 text-slate-400">
        <ShieldCheck className="mr-1 inline h-3 w-3" /> Saved to your account, not to analytics. No item is
        required or recommended, and safety is not assessed. Sign-in is needed before any data is saved.
      </p>
    </div>
  );
}
