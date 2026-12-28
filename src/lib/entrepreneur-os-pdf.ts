import {
  BRAND_BRIEF_FIELDS,
  BRAND_INTAKE_QUESTIONS,
  CHECKLISTS,
  brandIntakeProgress,
  buildPrompt,
  buildTemplateMarkdown,
  checklistKey,
  checklistProgress,
  chosenWorkbookPrompts,
  emptyPromptDraft,
  filledWorkbookTemplates,
  formatMinutesLabel,
  localTodayIso,
  planChecklistLines,
  planProgress,
  trackerInsights,
  trackerRowMath,
  trackerTotals,
  type EntrepreneurWorkspace,
} from "./entrepreneur-os";
import { downloadTextPdf, type PdfBlock } from "./print/textPdf";

export type WorkbookOptions = { whiteLabel?: boolean };

export function buildWorkbookPdfBlocks(
  workspace: EntrepreneurWorkspace,
  options: WorkbookOptions = {},
  now: Date = new Date()
): PdfBlock[] {
  const business = workspace.brief.businessName.trim() || "My business";
  const blocks: PdfBlock[] = [];
  blocks.push({ kind: "title", text: `${business} — Entrepreneur OS workbook` });
  blocks.push({
    kind: "meta",
    text: `Created ${localTodayIso(now)}${options.whiteLabel ? ` for ${business}` : " · Built with The Entrepreneur OS"}`,
  });

  blocks.push({ kind: "heading", text: "Brand brief" });
  blocks.push({
    kind: "meta",
    text: `${BRAND_BRIEF_FIELDS.filter((field) => workspace.brief[field.key].trim()).length} of ${BRAND_BRIEF_FIELDS.length} fields filled`,
  });
  blocks.push({
    kind: "list",
    items: BRAND_BRIEF_FIELDS.map((field) => {
      const value = workspace.brief[field.key].trim();
      return `${field.label}: ${value || "[Not filled]"}`;
    }),
  });

  const intakeProgress = brandIntakeProgress(workspace.intake);
  blocks.push({ kind: "heading", text: "Brand intake" });
  blocks.push({
    kind: "meta",
    text: `${intakeProgress.answered} of ${intakeProgress.total} questions answered`,
  });
  if (intakeProgress.answered === 0) {
    blocks.push({
      kind: "paragraph",
      text: "No brand intake answers yet. Open the Brand intake tab and answer the 20 questions to include them here.",
      muted: true,
    });
  } else {
    for (const item of BRAND_INTAKE_QUESTIONS) {
      const answer = (workspace.intake[item.id] ?? "").trim();
      if (!answer) continue;
      blocks.push({ kind: "paragraph", text: `Q${item.number} — ${item.question}\n${answer}` });
    }
  }

  const chosenPrompts = chosenWorkbookPrompts(workspace);
  blocks.push({ kind: "heading", text: "Chosen prompts" });
  blocks.push({
    kind: "meta",
    text:
      chosenPrompts.length > 0
        ? `${chosenPrompts.length} favorite or filled prompt${chosenPrompts.length === 1 ? "" : "s"}`
        : "No chosen prompts",
  });
  if (chosenPrompts.length === 0) {
    blocks.push({
      kind: "paragraph",
      text: "No prompts chosen yet. Star a prompt or fill its inputs to include it in the workbook.",
      muted: true,
    });
  } else {
    for (const item of chosenPrompts) {
      const stored = workspace.promptDrafts[item.id];
      const draft = stored ?? emptyPromptDraft();
      blocks.push({ kind: "heading", text: `Prompt: ${item.task}` });
      blocks.push({
        kind: "meta",
        text: `${item.category}${stored ? " · saved inputs" : ""}`,
      });
      blocks.push({
        kind: "list",
        items: [
          `Goal: ${draft.goal.trim() || "[Not set]"}`,
          `Channel: ${draft.channel.trim() || "[Not set]"}`,
          `Length: ${draft.length.trim() || "[Not set]"}`,
          `Verified inputs: ${draft.facts.trim() || "[Not set]"}`,
        ],
      });
      blocks.push({
        kind: "paragraph",
        text: buildPrompt(item, workspace.brief, draft),
      });
    }
  }

  const filledTemplates = filledWorkbookTemplates(workspace);
  blocks.push({ kind: "heading", text: "Filled templates" });
  blocks.push({
    kind: "meta",
    text:
      filledTemplates.length > 0
        ? `${filledTemplates.length} filled template${filledTemplates.length === 1 ? "" : "s"}`
        : "No filled templates",
  });
  if (filledTemplates.length === 0) {
    blocks.push({
      kind: "paragraph",
      text: "No template drafts saved yet. Open a template and fill its fields to include it here.",
      muted: true,
    });
  } else {
    for (const { template, draft } of filledTemplates) {
      blocks.push({ kind: "heading", text: `Template: ${template.name}` });
      blocks.push({ kind: "meta", text: template.category });
      const lines = buildTemplateMarkdown(template, workspace.brief, draft)
        .split("\n")
        .map((line) => line.replace(/^#\s+/, "").trim())
        .filter(Boolean);
      blocks.push({ kind: "paragraph", text: lines.join("\n") });
    }
  }

  const progress = planProgress(workspace.completedDays);
  blocks.push({ kind: "heading", text: "30-day plan" });
  blocks.push({ kind: "meta", text: `${progress.done} of ${progress.total} days done` });
  blocks.push({ kind: "list", items: planChecklistLines(workspace.completedDays) });

  const totals = trackerTotals(workspace.tracker);
  const insights = trackerInsights(workspace.tracker);
  blocks.push({ kind: "heading", text: "Time tracker summary" });
  blocks.push({
    kind: "meta",
    text: `${totals.count} row${totals.count === 1 ? "" : "s"} · ${formatMinutesLabel(totals.baseline)} baseline · ${formatMinutesLabel(totals.assisted)} AI-assisted · ${formatMinutesLabel(totals.saved)} net saved${
      totals.averageQuality === null ? "" : ` · average quality ${totals.averageQuality}/5`
    }`,
  });
  if (workspace.tracker.length === 0) {
    blocks.push({
      kind: "paragraph",
      text: "No tracker rows yet.",
      muted: true,
    });
  } else {
    if (insights.length > 0) {
      blocks.push({ kind: "paragraph", text: "Workflow ranking and advice:" });
      blocks.push({
        kind: "list",
        items: insights.map(
          (insight, index) =>
            `${index + 1}. ${insight.workflow} — ${insight.advice}: ${insight.count} run${insight.count === 1 ? "" : "s"}, ${insight.saved} min net saved, ${insight.averageSaved} min per run, quality ${insight.averageQuality}/5. ${insight.reason}`
        ),
      });
    }
    blocks.push({
      kind: "list",
      items: workspace.tracker.map((entry) => {
        const { assisted, saved } = trackerRowMath(entry);
        return `${entry.date} — ${entry.workflow} — baseline ${entry.baseline} min, AI-assisted ${assisted} min, net saved ${saved} min, quality ${entry.quality}/5${entry.notes ? ` — ${entry.notes}` : ""}`;
      }),
    });
  }

  blocks.push({ kind: "heading", text: "Approved checks" });
  for (const list of CHECKLISTS) {
    const listProgress = checklistProgress(list, workspace.checks);
    blocks.push({ kind: "meta", text: `${list.title}: ${listProgress.done} of ${listProgress.total} checks ticked` });
    blocks.push({
      kind: "list",
      items: list.items.map(
        (item, index) => `[${workspace.checks[checklistKey(list.id, index)] === true ? "x" : " "}] ${item}`
      ),
    });
  }

  blocks.push({ kind: "heading", text: "Approved assets" });
  if (workspace.assets.length === 0) {
    blocks.push({
      kind: "paragraph",
      text: "No approved assets saved yet. Review an AI draft and save it as approved to include it here.",
      muted: true,
    });
  } else {
    for (const asset of workspace.assets) {
      blocks.push({ kind: "heading", text: `Asset: ${asset.title}` });
      blocks.push({
        kind: "meta",
        text: `${asset.source || "No source noted"} · approved ${asset.approvedAt.slice(0, 10)}`,
      });
      blocks.push({ kind: "paragraph", text: asset.text });
    }
  }

  return blocks;
}

export async function downloadWorkbookPdf(
  workspace: EntrepreneurWorkspace,
  options: WorkbookOptions = {}
): Promise<void> {
  const business = workspace.brief.businessName.trim() || "My business";
  const slug =
    business
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "business";
  const blocks = buildWorkbookPdfBlocks(workspace, options);
  const fileName = options.whiteLabel ? `${slug}-workbook.pdf` : `entrepreneur-os-workbook-${slug}.pdf`;
  await downloadTextPdf(
    blocks,
    fileName,
    `${business} — Entrepreneur OS workbook`,
    options.whiteLabel ? { footerText: business, creator: business } : undefined
  );
}
