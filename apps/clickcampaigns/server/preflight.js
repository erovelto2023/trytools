// Preflight: catch the problems that otherwise surface only as missing files
// after a long local run — broken custom prompts, clashing filenames, overlong
// context, empty pages or a vague brief.
import { AGENT_BY_SLUG } from "./agents.js";
import { FUNNELS } from "./catalog.js";
import { buildAgentJob } from "./orchestrator.js";
import { promptOverride } from "./prompts.js";

const FILE_BLOCK = /===FILE:[^=\n]*===/;
const END_BLOCK = /===END FILE===/;

export function runPreflight({ brief = {}, brand = null, selections = {}, agents = [], settings = {} } = {}) {
  const checks = [];
  const add = (level, title, detail, id = title) => checks.push({ id, level, title, detail });

  const funnelSel = Array.isArray(selections.funnels) ? selections.funnels : [];
  const taskSel = Array.isArray(selections.tasks) ? selections.tasks : [];
  const slugs = Array.isArray(agents) && agents.length ? agents : ["alex"];
  const roster = slugs.map((slug) => AGENT_BY_SLUG[slug]).filter(Boolean);

  if (!String(brief.product || "").trim()) {
    add("error", "What you sell is missing", "The brief has no product or business description, so every specialist would write generic copy.", "brief-product");
  }
  if (!String(brief.audience || "").trim()) {
    add("warn", "No audience in the brief", "Specialists will guess who the copy is for. Add a target audience on the Brief step.", "brief-audience");
  }
  if (!String(brief.offer || "").trim()) {
    add("warn", "No offer described", "Add what the visitor gets and what it costs so calls to action can be specific.", "brief-offer");
  }
  if (brand && !String(brand.knowledge || "").trim()) {
    add(
      "warn",
      "Brand kit has no knowledge doc",
      `“${brand.name || "This kit"}” has colours and fonts but no knowledge doc, so the team only gets its voice note. Add one on Brand kits.`,
      "brand-knowledge"
    );
  }

  if (!funnelSel.length && !taskSel.length) {
    add("error", "Nothing selected to build", "Pick at least one funnel or task on the first step.", "no-selection");
  }

  for (const funnel of funnelSel) {
    const tpl = FUNNELS.find((t) => t.slug === funnel.slug);
    const pages = Array.isArray(funnel.pages) ? funnel.pages : [];
    if (!pages.length) {
      add(
        "warn",
        `${tpl?.name || funnel.slug} has no pages ticked`,
        "The funnel is selected but no page will be listed in the brief, so the team has nothing concrete to build.",
        `funnel-empty-${funnel.slug}`
      );
    }
    for (const [page, text] of Object.entries(funnel.pageNotes || {})) {
      if (String(text || "").trim() && !pages.includes(page)) {
        add(
          "warn",
          "Page instruction not applied",
          `“${page}” has an instruction but is not ticked in ${tpl?.name || funnel.slug}, so it won't reach the brief.`,
          `page-note-${funnel.slug}-${page}`
        );
      }
    }
  }

  for (const agent of roster) {
    const override = promptOverride(agent.slug) || {};
    if (!String(override.system || "").trim()) continue;
    const missing = [];
    if (!FILE_BLOCK.test(override.system)) missing.push("===FILE: filename===");
    if (!END_BLOCK.test(override.system)) missing.push("===END FILE===");
    if (missing.length) {
      add(
        "error",
        `${agent.name}'s custom prompt breaks the file format`,
        `Its system prompt is missing ${missing.join(" and ")}. Without both markers the runner cannot save the files it writes.`,
        `format-${agent.slug}`
      );
    }
  }

  const campaignShape = { brief, brand, selections, agents: slugs, settings, notes: [], outputs: [], agentNotes: {} };
  const jobs = new Map();
  for (const agent of roster) {
    try {
      jobs.set(agent.slug, buildAgentJob(campaignShape, agent, []));
    } catch {
      /* a broken custom agent should not break preflight itself */
    }
  }

  // Two specialists writing the same filename means the later run silently wins.
  const owners = new Map();
  for (const [slug, job] of jobs) {
    for (const deliverable of job.deliverables) {
      const list = owners.get(deliverable.file) || [];
      list.push(AGENT_BY_SLUG[slug]?.name || slug);
      owners.set(deliverable.file, list);
    }
  }
  for (const [file, names] of owners) {
    if (names.length > 1) {
      add(
        "warn",
        "Two specialists claim the same file",
        `${file} is written by ${names.join(" and ")}. The later run overwrites the earlier one — rename the deliverable or drop one specialist.`,
        `dup-${file}`
      );
    }
  }

  // Conservative context estimate: ~4 characters per token plus the output budget.
  let largest = null;
  for (const [slug, job] of jobs) {
    const tokens = Math.ceil((job.system.length + job.user.length) / 4);
    if (!largest || tokens > largest.tokens) largest = { slug, tokens };
  }
  if (largest) {
    const output = Number(settings.maxTokens || 4096);
    const total = largest.tokens + output;
    const who = AGENT_BY_SLUG[largest.slug]?.name || largest.slug;
    if (total > 32000) {
      add(
        "error",
        "Prompt may exceed the model's context window",
        `${who}'s prompt is about ${largest.tokens.toLocaleString()} tokens and the output budget is ${output.toLocaleString()}. Shorten the context document or lower max output.`,
        "context"
      );
    } else if (total > 16000) {
      add(
        "warn",
        "Large prompt",
        `${who}'s prompt is about ${largest.tokens.toLocaleString()} tokens plus ${output.toLocaleString()} output. A smaller context document or output budget keeps the run reliable.`,
        "context-large"
      );
    }
  }

  add(
    "info",
    "Roster",
    `${roster.length} specialist${roster.length === 1 ? "" : "s"} will run${
      funnelSel.length ? ` across ${funnelSel.length} funnel${funnelSel.length === 1 ? "" : "s"}` : ""
    }.`,
    "roster"
  );

  const summary = {
    errors: checks.filter((c) => c.level === "error").length,
    warnings: checks.filter((c) => c.level === "warn").length,
    info: checks.filter((c) => c.level === "info").length,
  };
  return { checks, summary, blocking: checks.filter((c) => c.level === "error").map((c) => c.title) };
}
