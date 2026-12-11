import {
  buildChecklistPdfBlocks,
  buildInventoryPdfBlocks,
  categoryName,
  checklistProgress,
  conditionLabel,
  formatDay,
  groupByCategory,
  quantityText,
  reviewBadge,
  type Checklist,
  type Inventory,
  type Item,
} from "./model";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const STYLE = `:root { color-scheme: light; }
  body { font-family: Georgia, "Times New Roman", serif; color: #1e293b; margin: 32px auto; max-width: 48rem; padding: 0 1rem; line-height: 1.55; }
  h1 { font-size: 1.6rem; margin: 0 0 0.25rem; }
  h2 { font-size: 1.05rem; margin: 1.5rem 0 0.35rem; border-bottom: 1px solid #e2e8f0; padding-bottom: 0.2rem; }
  p { margin: 0.35rem 0; }
  .meta { color: #64748b; font-size: 0.8rem; }
  .row { margin: 0.45rem 0; }
  .row strong { font-weight: 600; }
  .flag { font-size: 0.78rem; color: #92400e; }
  ul.check { list-style: none; padding-left: 0; }
  ul.check li { margin: 0.45rem 0; }
  .box { display: inline-block; width: 0.85rem; height: 0.85rem; border: 1px solid #94a3b8; margin-right: 0.4rem; vertical-align: -0.1rem; }
  footer { margin-top: 2rem; border-top: 1px solid #e2e8f0; padding-top: 0.5rem; color: #64748b; font-size: 0.72rem; }
  @media print { body { margin: 0; } }`;

export function buildInventoryHtml(inventory: Inventory, items: Item[], title: string): string {
  const groups = groupByCategory(items, inventory.categories)
    .map(
      (group) => `<section>
<h2>${escapeHtml(group.category.name)}</h2>
${group.items
  .map((item) => {
    const meta = [quantityText(item), item.storageLocation.trim() || "No location", conditionLabel(item)];
    if (item.reviewDate) meta.push(reviewBadge(item));
    return `<div class="row"><strong>${escapeHtml(item.name || "Untitled item")}</strong><br>
<span class="meta">${meta.map(escapeHtml).join(" · ")}</span>
${item.tags.length ? `<br><span class="meta">${item.tags.map((tag) => `#${escapeHtml(tag)}`).join(" ")}</span>` : ""}
${item.intendedUse.trim() ? `<br><span class="meta">Intended use: ${escapeHtml(item.intendedUse)}</span>` : ""}
${item.notes.trim() ? `<br><span class="meta">Your note: ${escapeHtml(item.notes)}</span>` : ""}
</div>`;
  })
  .join("")}
${group.items.length === 0 ? `<p class="meta">No items.</p>` : ""}
</section>`
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>${STYLE}</style>
</head>
<body>
<h1>${escapeHtml(title)}</h1>
<p class="meta">${items.length} item${items.length === 1 ? "" : "s"} · Printed ${escapeHtml(formatDay(new Date().toISOString()))}</p>
<p class="meta">Your own inventory. No item is required or recommended, and safety is not assessed.</p>
${groups || `<p class="meta">No items match this list.</p>`}
<footer>Exported from TryTools Altar and Supply Inventory. Quantity and condition are your own records. This organizer does not recommend purchases.</footer>
</body>
</html>`;
}

export function buildChecklistHtml(inventory: Inventory, checklist: Checklist): string {
  const progress = checklistProgress(checklist);
  const lines = checklist.entries
    .map((entry) => {
      const item = inventory.items.find((candidate) => candidate.id === entry.itemId);
      if (!item) return "";
      const meta = [
        quantityText(item),
        item.storageLocation.trim() || "No location",
        categoryName(inventory.categories, item.categoryId),
      ];
      if (entry.setAside) meta.push("set aside");
      if (entry.checked) meta.push("done");
      return `<li><span class="box" aria-hidden="true">${entry.checked ? "✓" : ""}</span><strong>${escapeHtml(
        item.name
      )}</strong><br><span class="meta">${meta.map(escapeHtml).join(" · ")}</span>${
        entry.note ? `<br><span class="meta">${escapeHtml(entry.note)}</span>` : ""
      }</li>`;
    })
    .filter(Boolean)
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(checklist.title || "Checklist")}</title>
<style>${STYLE}</style>
</head>
<body>
<h1>${escapeHtml(checklist.title || "Checklist")}</h1>
<p class="meta">${progress.done} of ${progress.total} marked done · ${escapeHtml(formatDay(checklist.createdAt))}</p>
<p class="meta">Items come from your inventory. Completing this list does not change any quantity.</p>
${checklist.entries.length ? `<ul class="check">${lines}</ul>` : `<p class="meta">No items selected.</p>`}
${checklist.noItemNote.trim() ? `<section><h2>No item needed</h2><p>${escapeHtml(checklist.noItemNote)}</p></section>` : ""}
${checklist.note.trim() ? `<section><h2>Notes</h2><p>${escapeHtml(checklist.note)}</p></section>` : ""}
<footer>Exported from TryTools Altar and Supply Inventory. No item is required or recommended. This organizer does not assess safety.</footer>
</body>
</html>`;
}

function openPrint(html: string): void {
  const win = window.open("", "_blank", "width=820,height=900");
  if (!win) {
    window.print();
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 150);
}

export function printInventory(inventory: Inventory, items: Item[], title: string): void {
  openPrint(buildInventoryHtml(inventory, items, title));
}

export function printChecklist(inventory: Inventory, checklist: Checklist): void {
  openPrint(buildChecklistHtml(inventory, checklist));
}

export async function downloadInventoryPdf(inventory: Inventory, items: Item[], title: string): Promise<void> {
  const { downloadTextPdf } = await import("@/lib/print/textPdf");
  await downloadTextPdf(buildInventoryPdfBlocks(inventory, items, title), "supply-inventory.pdf", title);
}

export async function downloadChecklistPdf(inventory: Inventory, checklist: Checklist): Promise<void> {
  const { downloadTextPdf } = await import("@/lib/print/textPdf");
  await downloadTextPdf(
    buildChecklistPdfBlocks(inventory, checklist),
    "supply-checklist.pdf",
    checklist.title || "Checklist"
  );
}
