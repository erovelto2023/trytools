import { buildReadingPdfBlocks, formatDateTime, formatDay, orientationLabel, type Reading } from "./model";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** A printable document for one reading. No scripts and no site chrome. */
export function buildPrintHtml(reading: Reading): string {
  const positions = reading.positions
    .map((position) => {
      const meta = [
        position.cardName || "No card recorded",
        orientationLabel(position.orientation, position.orientationNote),
        position.keywords.length ? `Keywords: ${position.keywords.join(", ")}` : "",
      ]
        .filter(Boolean)
        .join(" · ");
      return `<section>
  <h2>${escapeHtml(position.positionName || "Position")}</h2>
  ${position.positionPrompt ? `<p class="meta">${escapeHtml(position.positionPrompt)}</p>` : ""}
  <p class="meta"><strong>${escapeHtml(meta)}</strong></p>
  ${position.interpretation.trim() ? `<p class="body">${escapeHtml(position.interpretation)}</p>` : ""}
  ${
    position.referenceMeaning.trim() || position.referenceSource.trim()
      ? `<div class="ref"><p class="meta">Reference meaning (not my words)</p>
         ${position.referenceMeaning.trim() ? `<p class="body">${escapeHtml(position.referenceMeaning)}</p>` : ""}
         ${position.referenceSource.trim() ? `<p class="meta">Source: ${escapeHtml(position.referenceSource)}</p>` : ""}</div>`
      : ""
  }
</section>`;
    })
    .join("");

  const reflections = reading.reflections
    .map(
      (reflection) => `<section>
  <h2>${escapeHtml(formatDay(reflection.date))}</h2>
  ${reflection.text.trim() ? `<p class="body">${escapeHtml(reflection.text)}</p>` : ""}
  ${reflection.action.trim() ? `<p class="meta">Practical action: ${escapeHtml(reflection.action)}</p>` : ""}
</section>`
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Tarot reading</title>
<style>
  :root { color-scheme: light; }
  body { font-family: Georgia, "Times New Roman", serif; color: #1e293b; margin: 32px auto; max-width: 46rem; padding: 0 1rem; line-height: 1.55; }
  h1 { font-size: 1.6rem; margin: 0 0 0.25rem; }
  h2 { font-size: 1.05rem; margin: 1.4rem 0 0.3rem; }
  p { margin: 0.35rem 0; }
  .meta { color: #64748b; font-size: 0.8rem; }
  .body { white-space: pre-wrap; }
  .ref { border-left: 2px solid #e2e8f0; padding-left: 0.7rem; margin-top: 0.5rem; }
  footer { margin-top: 2rem; border-top: 1px solid #e2e8f0; padding-top: 0.5rem; color: #64748b; font-size: 0.72rem; }
  @media print { body { margin: 0; } }
</style>
</head>
<body>
<h1>${escapeHtml(reading.questionOrTheme || "Open reflection")}</h1>
<p class="meta">${escapeHtml(formatDateTime(reading.dateTime))}${
    reading.deckName ? ` · ${escapeHtml(reading.deckName)}` : ""
  }${reading.spreadName ? ` · ${escapeHtml(reading.spreadName)}` : ""}</p>
${reading.context.trim() ? `<p class="meta">${escapeHtml(reading.context)}</p>` : ""}
${reading.tags.length ? `<p class="meta">${reading.tags.map((tag) => `#${escapeHtml(tag)}`).join(" · ")}</p>` : ""}
${positions}
${
    reading.overallInterpretation.trim()
      ? `<section><h2>Overall reflection</h2><p class="body">${escapeHtml(reading.overallInterpretation)}</p></section>`
      : ""
  }
${reading.reflections.length ? `<h2>Later reflections</h2>${reflections}` : ""}
<footer>Exported from TryTools Tarot Reflection Journal. Interpretations are personal and open-ended. The journal does not predict or guarantee outcomes.</footer>
</body>
</html>`;
}

export function printReading(reading: Reading): void {
  const html = buildPrintHtml(reading);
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

export async function downloadReadingPdf(reading: Reading): Promise<void> {
  const { downloadTextPdf } = await import("@/lib/print/textPdf");
  await downloadTextPdf(buildReadingPdfBlocks(reading), "tarot-reading.pdf", "Tarot reading");
}
