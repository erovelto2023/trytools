import { buildEntryPdfBlocks, type MaterialEntry, type Source } from "./model";
import {
  cautionTypeLabel,
  categoryLabel,
  linkedSources,
  scopeLabel,
  substitutionLabel,
} from "./model";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** A printable document for one material entry. No scripts and no site chrome. */
export function buildPrintHtml(entry: MaterialEntry, sources: Source[]): string {
  const linked = linkedSources(entry, sources);
  const cautions = entry.cautions.filter((caution) => caution.description.trim() || caution.nextStep.trim());
  const blocks: string[] = [];

  if (entry.spiritualNotes.trim()) {
    blocks.push(
      `<section><h2>Spiritual associations</h2><p class="body">${escapeHtml(entry.spiritualNotes)}</p></section>`
    );
  }
  if (entry.culturalNotes.trim()) {
    blocks.push(
      `<section><h2>Cultural or historical notes</h2><p class="body">${escapeHtml(entry.culturalNotes)}</p></section>`
    );
  }
  if (entry.personalExperience.trim()) {
    blocks.push(
      `<section><h2>Personal experience</h2><p class="body">${escapeHtml(entry.personalExperience)}</p></section>`
    );
  }
  if (cautions.length) {
    blocks.push(`<section><h2>Health and safety notes (your notes, not assessed)</h2><ul>${cautions
      .map((caution) => {
        const source = sources.find((item) => item.id === caution.sourceId);
        const meta = [
          cautionTypeLabel(caution.type),
          scopeLabel(caution.scope),
          caution.reviewedAt && `reviewed ${caution.reviewedAt}`,
          source && `source: ${source.title}`,
        ]
          .filter(Boolean)
          .join(", ");
        return `<li><p>${escapeHtml(caution.description)}</p><p class="meta">${escapeHtml(meta)}</p>${
          caution.nextStep ? `<p class="body">Next step: ${escapeHtml(caution.nextStep)}</p>` : ""
        }</li>`;
      })
      .join("")}</ul></section>`);
  }
  if (entry.allergySensitivityNotes.trim()) {
    blocks.push(
      `<section><h2>Allergies and sensitivities (private note)</h2><p class="body">${escapeHtml(
        entry.allergySensitivityNotes
      )}</p></section>`
    );
  }
  if (entry.substitutions.length) {
    blocks.push(`<section><h2>Substitutions and alternatives</h2><ul>${entry.substitutions
      .map(
        (item) =>
          `<li>${escapeHtml(substitutionLabel(item.kind))}${
            item.note ? ` — ${escapeHtml(item.note)}` : ""
          }</li>`
      )
      .join("")}</ul></section>`);
  }
  if (linked.length) {
    blocks.push(`<section><h2>Sources</h2><ul>${linked
      .map((source) => {
        const details = [
          source.authorOrOrganization,
          source.publisher,
          source.publicationDate,
          source.locator,
          source.urlOrIdentifier,
        ]
          .filter(Boolean)
          .join(", ");
        return `<li><strong>${escapeHtml(source.title || "Untitled source")}</strong><p class="meta">${escapeHtml(
          source.sourceCategory
        )}${details ? ` — ${escapeHtml(details)}` : ""}</p>${
          source.supports ? `<p class="meta">Supports: ${escapeHtml(source.supports)}</p>` : ""
        }</li>`;
      })
      .join("")}</ul></section>`);
  }

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Herb and incense note</title>
<style>
  :root { color-scheme: light; }
  body { font-family: Georgia, "Times New Roman", serif; color: #1e293b; margin: 32px auto; max-width: 46rem; padding: 0 1rem; line-height: 1.55; }
  h1 { font-size: 1.6rem; margin: 0 0 0.25rem; }
  h2 { font-size: 1.05rem; margin: 1.4rem 0 0.3rem; }
  p { margin: 0.35rem 0; }
  .meta { color: #64748b; font-size: 0.8rem; }
  .body { white-space: pre-wrap; }
  ul { padding-left: 1.1rem; }
  li { margin-bottom: 0.55rem; }
  footer { margin-top: 2rem; border-top: 1px solid #e2e8f0; padding-top: 0.5rem; color: #64748b; font-size: 0.72rem; }
  @media print { body { margin: 0; } }
</style>
</head>
<body>
<h1>${escapeHtml(entry.commonName || "Untitled material")}</h1>
<p class="meta">${escapeHtml(categoryLabel(entry.category))}${
    entry.botanicalName ? ` · ${escapeHtml(entry.botanicalName)}` : ""
  }${entry.materialForm ? ` · ${escapeHtml(entry.materialForm)}` : ""}${
    entry.lastReviewedAt ? ` · Last reviewed ${escapeHtml(entry.lastReviewedAt)}` : ""
  }</p>
${entry.tags.length ? `<p class="meta">${entry.tags.map((tag) => `#${escapeHtml(tag)}`).join(" · ")}</p>` : ""}
${blocks.join("\n")}
<footer>Exported from TryTools Herb and Incense Reference Notebook. These are your notes. The notebook does not assess safety or give medical advice. For exposure or suspected poisoning, contact local emergency services or a poison control centre.</footer>
</body>
</html>`;
}

export function printEntry(entry: MaterialEntry, sources: Source[]): void {
  const html = buildPrintHtml(entry, sources);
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

export async function downloadEntryPdf(entry: MaterialEntry, sources: Source[]): Promise<void> {
  const { downloadTextPdf } = await import("@/lib/print/textPdf");
  await downloadTextPdf(buildEntryPdfBlocks(entry, sources), "herb-notebook-entry.pdf", "Herb and incense note");
}
