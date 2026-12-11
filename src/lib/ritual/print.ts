import {
  buildPlanPdfBlocks,
  formatDay,
  planExplanation,
  setupSummary,
  themeLabel,
  type Plan,
} from "./model";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** A printable plan. No scripts and no site chrome. */
export function buildPrintHtml(plan: Plan): string {
  const steps = plan.steps
    .map(
      (step) => `<section>
  <h2>${escapeHtml(step.title || "Step")} <span class="meta">— ${step.minutes} min${
        step.status !== "todo" ? ` · ${escapeHtml(step.status)}` : ""
      }</span></h2>
  ${step.text ? `<p class="body">${escapeHtml(step.text)}</p>` : ""}
  ${step.why ? `<p class="meta">Why this step: ${escapeHtml(step.why)}</p>` : ""}
</section>`
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Ritual plan</title>
<style>
  :root { color-scheme: light; }
  body { font-family: Georgia, "Times New Roman", serif; color: #1e293b; margin: 32px auto; max-width: 46rem; padding: 0 1rem; line-height: 1.55; }
  h1 { font-size: 1.6rem; margin: 0 0 0.25rem; }
  h2 { font-size: 1.05rem; margin: 1.4rem 0 0.3rem; }
  p { margin: 0.35rem 0; }
  .meta { color: #64748b; font-size: 0.8rem; font-weight: normal; }
  .body { white-space: pre-wrap; }
  footer { margin-top: 2rem; border-top: 1px solid #e2e8f0; padding-top: 0.5rem; color: #64748b; font-size: 0.72rem; }
  @media print { body { margin: 0; } }
</style>
</head>
<body>
<h1>${escapeHtml(plan.title || "Ritual plan")}</h1>
<p class="meta">${escapeHtml(themeLabel(plan.themeId))} · ${plan.setup.minutes} minutes · ${escapeHtml(
    setupSummary(plan.setup).join(", ")
  )}</p>
${plan.intention.trim() ? `<p class="meta">Intention: ${escapeHtml(plan.intention)}</p>` : ""}
<p>${escapeHtml(planExplanation(plan.themeId, plan.setup))}</p>
${steps}
${
    plan.reflection.trim()
      ? `<section><h2>Reflection</h2><p class="body">${escapeHtml(plan.reflection)}</p></section>`
      : ""
  }
<footer>Exported from TryTools Ritual Builder on ${escapeHtml(formatDay(new Date().toISOString()))}. Optional, editable suggestions. No outcome is promised. No special supplies or beliefs are required.</footer>
</body>
</html>`;
}

export function printPlan(plan: Plan): void {
  const html = buildPrintHtml(plan);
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

export async function downloadPlanPdf(plan: Plan): Promise<void> {
  const { downloadTextPdf } = await import("@/lib/print/textPdf");
  await downloadTextPdf(buildPlanPdfBlocks(plan), "ritual-plan.pdf", "Ritual plan");
}
