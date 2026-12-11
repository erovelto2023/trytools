import type { PdfBlock } from "@/lib/print/textPdf";
import { PHASE_META, totalMinutes, type RitualPlan } from "./ritual";

export function buildPlanPdfBlocks(plan: RitualPlan): PdfBlock[] {
  const blocks: PdfBlock[] = [];
  blocks.push({ kind: "title", text: plan.title || "Moon ritual plan" });
  blocks.push({
    kind: "meta",
    text: `${PHASE_META[plan.phase].label}  \u00b7  ${totalMinutes(plan)} min  \u00b7  ${new Date(
      plan.createdAt
    ).toLocaleDateString()}`,
  });
  if (plan.intention) blocks.push({ kind: "meta", text: `Intention: ${plan.intention}` });
  if (plan.phaseNote) blocks.push({ kind: "paragraph", text: plan.phaseNote });

  if (plan.steps.length) {
    blocks.push({ kind: "heading", text: "Steps" });
    blocks.push({
      kind: "list",
      items: plan.steps.map(
        (step, index) =>
          `${index + 1}. ${step.title} (${step.minutes} min${step.skipped ? ", skipped" : ""}) \u2014 ${step.instruction}`
      ),
    });
  }

  if (plan.journal.trim()) {
    blocks.push({ kind: "heading", text: "Journal" });
    blocks.push({ kind: "paragraph", text: plan.journal });
  }

  blocks.push({
    kind: "footer",
    text: "Moon-phase meanings vary. This plan is a suggestion you can change. Your plan and journal stay in your browser.",
  });
  return blocks;
}

export async function downloadPlanPdf(plan: RitualPlan): Promise<void> {
  const { downloadTextPdf } = await import("@/lib/print/textPdf");
  await downloadTextPdf(buildPlanPdfBlocks(plan), "moon-ritual-plan.pdf", "Moon ritual plan");
}
