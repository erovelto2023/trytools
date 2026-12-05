// Campaign run engine.
// Two engines share one contract:
//   local -> this process calls OpenRouter directly, agent by agent
//   n8n   -> we hand the prepared agent jobs to an n8n webhook, which calls back
import { createHash } from "node:crypto";
import { AGENT_BY_SLUG } from "./agents.js";
import { FUNNELS, TASK_CATEGORIES } from "./catalog.js";
import { chat } from "./ai.js";
import { emit } from "./events.js";
import { getCampaign, updateCampaign, writeDeliverable, writePromptSnapshot } from "./store.js";
import { promptOverride } from "./prompts.js";

const activeRuns = new Map();

export const isRunning = (campaignId) => activeRuns.has(campaignId);

/* ------------------------------------------------------------------ prompts */

export function buildBrief(campaign) {
  const b = campaign.brief || {};
  const brand = campaign.brand || {};
  const lines = [
    `CAMPAIGN: ${campaign.name}`,
    `What this campaign is about: ${b.description || "(not supplied)"}`,
    `Business / product: ${b.product || "(not supplied)"}`,
    `What we sell: ${b.offer || "(not supplied)"}`,
    `Price / economics: ${b.price || "(not supplied)"}`,
    `Target audience: ${b.audience || "(not supplied)"}`,
    `Primary goal / KPI: ${b.goal || "(not supplied)"}`,
    `Budget: ${b.budget || "(not supplied)"}`,
    `Timeline: ${b.timeline || "(not supplied)"}`,
    `Brand voice / tone: ${b.tone || brand.voice || "confident, clear, human"}`,
    `Channels in play: ${(b.channels || []).join(", ") || "(not supplied)"}`,
    `Differentiators: ${b.differentiators || "(not supplied)"}`,
    `Notes: ${b.notes || "(none)"}`,
    `Language for every deliverable: ${b.language || "English (US)"}`,
    `Tone: ${b.tonePreset || "Match the brief"}`,
    `Reading level: ${b.readingLevel || "Default"}`,
  ];
  if (b.instructions) lines.push(`CAMPAIGN INSTRUCTIONS FROM THE CLIENT (follow these):\n${b.instructions}`);
  if (b.contextDoc?.text) {
    lines.push(
      `CONTEXT DOCUMENT "${b.contextDoc.name}" — grounding material, never contradict it:\n${clip(
        b.contextDoc.text,
        9000
      )}`
    );
  }
  if (brand.name || brand.colors?.length) {
    lines.push(
      `BRAND KIT "${brand.name || "Current brand"}": colors ${(brand.colors || []).join(", ") || "not set"}; fonts ${
        brand.fonts?.heading || "not set"
      } / ${brand.fonts?.body || "not set"}${
        brand.fonts?.mono ? ` / ${brand.fonts.mono} (mono)` : ""
      }; voice notes: ${brand.voice || "not set"}`
    );
    if (brand.description) lines.push(`Brand positioning notes: ${brand.description}`);
    if (brand.knowledge) lines.push(`BRAND KNOWLEDGE DOC (respect it):\n${clip(brand.knowledge, 6000)}`);
  }
  const funnels = (campaign.selections?.funnels || []).map((f) => {
    const tpl = FUNNELS.find((t) => t.slug === f.slug);
    const base = `${tpl?.name || f.slug} (pages: ${(f.pages || []).join(" → ") || "default"})`;
    const notes = Object.entries(f.pageNotes || {}).filter(
      ([page, text]) => (f.pages || []).includes(page) && String(text || "").trim()
    );
    if (!notes.length) return base;
    const lines = notes.map(([page, text]) => `  - ${page}: ${String(text).replace(/\s+/g, " ").trim()}`);
    return `${base}\n  PAGE-SPECIFIC INSTRUCTIONS:\n${lines.join("\n")}`;
  });
  if (funnels.length) lines.push(`FUNNELS TO BUILD:\n- ${funnels.join("\n- ")}`);
  const tasks = (campaign.selections?.tasks || []).map((t) => {
    const cat = TASK_CATEGORIES.find((c) => c.slug === t.category);
    const opt = cat?.options.find((o) => o.id === t.option);
    const detail = opt?.description ? ` — ${clip(opt.description, 220)}` : "";
    return `${cat?.name || t.category} → ${opt?.name || t.option}${detail}`;
  });
  if (tasks.length) lines.push(`TASKS TO DELIVER:\n- ${tasks.join("\n- ")}`);
  if (campaign.notes?.length) {
    lines.push(`CLIENT CHAT MESSAGES SO FAR:\n- ${campaign.notes.join("\n- ")}`);
  }
  return lines.join("\n");
}

const fingerprint = (system, user) =>
  createHash("sha256").update(`${system}\n---\n${user}`).digest("hex").slice(0, 16);

// The ledger record: the exact compiled prompt plus the knobs that shaped it.
function promptSnapshot(campaign, agent, job, engine) {
  return {
    agentSlug: agent.slug,
    agentName: agent.name,
    role: agent.role,
    runAt: new Date().toISOString(),
    engine,
    model: campaign.settings?.model || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
    temperature: Number(campaign.settings?.temperature ?? 0.7),
    maxTokens: Number(campaign.settings?.maxTokens ?? 4096),
    promptHash: fingerprint(job.system, job.user),
    customSystem: Boolean(promptOverride(agent.slug)?.system?.trim()),
    extraRules: Boolean(promptOverride(agent.slug)?.instructions?.trim()),
    deliverables: job.deliverables.map((d) => d.file),
    system: job.system,
    user: job.user,
  };
}

export function defaultSystemPrompt(agent, deliverables = agent.deliverables) {
  return [
    `You are ${agent.name}, the ${agent.role} on a senior marketing team staffed entirely by AI specialists.`,
    `YOUR MISSION: ${agent.goal}`,
    `YOUR BACKGROUND: ${agent.background}`,
    `HOW YOU WORK:\n- ${agent.method.join("\n- ")}`,
    "",
    "RULES",
    "- You are writing for one specific business. Use the details in the brief; never write generic filler.",
    "- Be specific and usable: real headlines, real copy, real numbers, real steps. No meta commentary, no apologies, no explaining what you are about to do.",
    "- Stay consistent with the brand voice and the other specialists' work given to you.",
    "- Do not invent legal, medical or financial guarantees. Mark placeholders as [PLACEHOLDER: what to insert] only when a fact is genuinely unknown.",
    "- Never wrap your whole answer in a code fence.",
    "",
    "OUTPUT FORMAT — emit each file exactly like this, and nothing outside these blocks:",
    "===FILE: <filename>===",
    "<file contents>",
    "===END FILE===",
    "",
    `FILES YOU MUST PRODUCE (use these exact filenames, in this order): ${deliverables
      .map((d) => `${d.file} — ${d.label}`)
      .join("; ")}`,
  ].join("\n");
}

// The studio owner can replace the standing prompt from the Prompts page.
function systemPrompt(agent, deliverables = agent.deliverables) {
  const custom = promptOverride(agent.slug)?.system;
  return custom && custom.trim() ? custom : defaultSystemPrompt(agent, deliverables);
}

// Alex's plan first, then the last four colleagues' work: exactly what a specialist is briefed with.
function teamBriefs(agentSlug, outputs) {
  const briefs = [];
  const plan = outputs.find((o) => o.agentSlug === "alex");
  if (plan && agentSlug !== "alex") {
    briefs.push({ agent: AGENT_BY_SLUG.alex, output: plan, plan: true, limit: 3000 });
  }
  const others = outputs.filter((o) => o.agentSlug !== agentSlug && o.agentSlug !== "alex").slice(-4);
  for (const o of others) briefs.push({ agent: AGENT_BY_SLUG[o.agentSlug], output: o, limit: 900 });
  return briefs;
}

function teamContext(agentSlug, outputs) {
  return teamBriefs(agentSlug, outputs)
    .map(({ agent, output, plan, limit }) =>
      plan
        ? `ALEX'S CAMPAIGN PLAN (follow it):\n${clip(output.content, limit)}`
        : `${agent?.name || output.agentSlug} (${agent?.role || "specialist"}) already delivered ${output.files.join(
            ", "
          )}:\n${clip(output.content, limit)}`
    )
    .join("\n\n");
}

// Names only, for the Prompts page: whose work this specialist is actually briefed with.
export const teamWorkNames = (agentSlug, outputs) =>
  teamBriefs(agentSlug, outputs).map(({ agent, output, plan }) => ({
    name: plan ? "Alex" : agent?.name || output.agentSlug,
    plan: Boolean(plan),
  }));

// Extra files a custom task asks of one specialist, on top of their standard set.
// The task's first assigned specialist who actually runs owns them, so two
// teammates never write the same filename over each other.
export function taskDeliverables(campaign, agent) {
  const roster = campaign.agents?.length ? campaign.agents : ["alex"];
  const extras = [];
  for (const task of campaign.selections?.tasks || []) {
    const option = TASK_CATEGORIES.find((c) => c.slug === task.category)?.options.find((o) => o.id === task.option);
    if (!option?.deliverables?.length) continue;
    const owner = roster.find((slug) => (option.agents || []).includes(slug));
    if (owner !== agent.slug) continue;
    for (const item of option.deliverables) {
      if (!extras.some((extra) => extra.file === item.file)) extras.push(item);
    }
  }
  return extras;
}

const clip = (text = "", n = 900) => (text.length > n ? `${text.slice(0, n)}…` : text);

export function buildAgentJob(campaign, agent, outputs) {
  const agentNote = campaign.agentNotes?.[agent.slug];
  const extraRules = promptOverride(agent.slug)?.instructions;
  const extras = taskDeliverables(campaign, agent);
  const deliverables = [...agent.deliverables, ...extras];
  const user = [
    "Here is the campaign brief:",
    buildBrief(campaign),
    "",
    agentNote ? `A DIRECT INSTRUCTION FOR YOU FROM THE CLIENT:\n${agentNote}\n` : "",
    extraRules ? `EXTRA RULES FOR YOU FROM THE STUDIO OWNER:\n${extraRules}\n` : "",
    extras.length
      ? `THIS TASK ALSO ASKS YOU FOR THESE FILES:\n- ${extras.map((d) => `${d.file} — ${d.label}`).join("\n- ")}\n`
      : "",
    teamContext(agent.slug, outputs),
    "",
    `Now produce your ${deliverables.length} file(s) for this campaign. Write the complete contents of each file.`,
  ]
    .filter(Boolean)
    .join("\n");

  return {
    slug: agent.slug,
    name: agent.name,
    role: agent.role,
    accent: agent.accent,
    system: systemPrompt(agent, deliverables),
    user,
    deliverables,
  };
}

/* -------------------------------------------------------------- file parsing */

const BLOCK = /===FILE:\s*([^\n=]+?)\s*===\r?\n([\s\S]*?)(?=\n*===END FILE===|\n*===FILE:|$)/gi;

function stripOuterFence(text) {
  const trimmed = text.trim();
  if (!trimmed.startsWith("```")) return trimmed;
  const firstNewline = trimmed.indexOf("\n");
  if (firstNewline === -1) return trimmed;
  const body = trimmed.slice(firstNewline + 1);
  const lastFence = body.lastIndexOf("```");
  return (lastFence === -1 ? body : body.slice(0, lastFence)).trim();
}

function sanitizeName(name, fallbackExt = "md") {
  const cleaned = String(name)
    .trim()
    .replace(/["'`]/g, "")
    .replace(/\\/g, "/")
    .split("/")
    .pop()
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-");
  if (!cleaned) return `deliverable.${fallbackExt}`;
  return cleaned.includes(".") ? cleaned : `${cleaned}.${fallbackExt}`;
}

export function parseDeliverables(text, agent) {
  const files = [];
  const source = text || "";
  BLOCK.lastIndex = 0;
  let match;
  while ((match = BLOCK.exec(source)) !== null) {
    const name = sanitizeName(match[1], agent.deliverables[0]?.ext || "md");
    const body = match[2].trim();
    if (!body) continue;
    files.push({ filename: name, content: body });
  }
  if (!files.length) {
    const fallback = agent.deliverables[0]?.file || `${agent.slug}-deliverable.md`;
    files.push({ filename: fallback, content: stripOuterFence(source) });
  }
  // De-duplicate names so a retry cannot clobber a sibling file silently.
  const seen = new Map();
  return files.map((f) => {
    const count = (seen.get(f.filename) || 0) + 1;
    seen.set(f.filename, count);
    if (count === 1) return f;
    const dot = f.filename.lastIndexOf(".");
    return {
      filename: `${f.filename.slice(0, dot)}-${count}${f.filename.slice(dot)}`,
      content: f.content,
    };
  });
}

const excerpt = (text = "") =>
  stripOuterFence(text)
    .replace(/===FILE:[^=\n]*===/g, "")
    .replace(/===END FILE===/g, "")
    .replace(/^#+\s*/gm, "")
    .replace(/[*_`>#]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 260);

function resolveRoster(campaign) {
  const slugs = campaign.agents?.length ? campaign.agents : ["alex"];
  return slugs.map((slug) => AGENT_BY_SLUG[slug]).filter(Boolean);
}

// The Prompts page preview has to brief a specialist exactly like a live run does:
// Alex's plan plus the work delivered by the specialists ahead of them in the roster,
// never the output of someone who runs later.
export function outputsBefore(campaign, agent) {
  const roster = resolveRoster(campaign);
  const position = roster.findIndex((member) => member.slug === agent.slug);
  const outputs = campaign.outputs || [];
  if (position === -1) return outputs;
  const earlier = new Set(roster.slice(0, position).map((member) => member.slug));
  return outputs.filter((output) => earlier.has(output.agentSlug));
}

/* ------------------------------------------------------------------ runners */

export async function startRun(campaign, { engine = "local" } = {}) {
  if (activeRuns.has(campaign.id)) throw new Error("This campaign is already running.");

  const settings = campaign.settings || {};
  const usedEngine = engine === "n8n" || settings.engine === "n8n" ? "n8n" : "local";

  activeRuns.set(campaign.id, { cancelled: false, engine: usedEngine });
  await updateCampaign(campaign.id, {
    status: "running",
    engine: usedEngine,
    startedAt: new Date().toISOString(),
    error: null,
    outputs: [],
    events: [],
  });

  const fresh = await getCampaign(campaign.id);
  await emit(campaign.id, {
    type: "run.started",
    message: `Campaign run started with ${resolveRoster(fresh).length} specialists (${usedEngine} engine).`,
  });

  if (usedEngine === "n8n") {
    dispatchToN8n(fresh).catch(async (err) => {
      activeRuns.delete(campaign.id);
      await updateCampaign(campaign.id, { status: "failed", error: String(err.message || err) });
      await emit(campaign.id, {
        type: "run.failed",
        message: `Could not reach the n8n workflow: ${err.message || err}. Is n8n running and is N8N_WEBHOOK_URL set?`,
      });
    });
  } else {
    runLocal(fresh).catch(async (err) => {
      activeRuns.delete(campaign.id);
      await updateCampaign(campaign.id, { status: "failed", error: String(err.message || err) });
      await emit(campaign.id, { type: "run.failed", message: `Run failed: ${err.message || err}` });
    });
  }

  return { engine: usedEngine };
}

// Re-run one specialist (used by the workspace chat) using the notes captured so far.
export async function startAgentRun(campaign, agentSlug) {
  if (activeRuns.has(campaign.id)) throw new Error("This campaign is already running.");
  const agent = AGENT_BY_SLUG[agentSlug];
  if (!agent) throw new Error("Unknown specialist");
  activeRuns.set(campaign.id, { cancelled: false, engine: "local" });
  await updateCampaign(campaign.id, { status: "running", error: null });
  runLocal(campaign, [agent]).catch(async (err) => {
    activeRuns.delete(campaign.id);
    await updateCampaign(campaign.id, { status: "failed", error: String(err.message || err) });
    await emit(campaign.id, { type: "run.failed", message: `Run failed: ${err.message || err}` });
  });
}

export async function cancelRun(campaignId) {
  const run = activeRuns.get(campaignId);
  if (!run) return false;
  run.cancelled = true;
  run.abort?.abort();
  n8nWaiters.get(campaignId)?.resolve({ ok: false, reported: true });
  return true;
}

async function runLocal(campaign, rosterOverride) {
  const run = activeRuns.get(campaign.id) || { cancelled: false };
  const roster = rosterOverride || resolveRoster(campaign);
  run.failures = 0;
  const settings = campaign.settings || {};
  const model = settings.model || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini";
  const temperature = Number(settings.temperature ?? 0.7);
  const numPredict = Number(settings.maxTokens ?? 4096);
  const outputs = [];

  for (const agent of roster) {
    if (run.cancelled) break;
    await emit(campaign.id, {
      type: "agent.started",
      agent: agent.slug,
      name: agent.name,
      role: agent.role,
      accent: agent.accent,
      message: `${agent.name} is working on ${agent.deliverables.map((d) => d.file).join(", ")}…`,
    });

    const job = buildAgentJob(campaign, agent, outputs);
    const snapshot = promptSnapshot(campaign, agent, job, "local");
    const controller = new AbortController();
    run.abort = controller;
    let text;
    for (let attempt = 1; attempt <= 2 && !text; attempt += 1) {
      try {
        text = await chat({
          model,
          messages: [
            { role: "system", content: job.system },
            { role: "user", content: job.user },
          ],
          temperature,
          numPredict,
          signal: controller.signal,
        });
      } catch (err) {
        if (run.cancelled) break;
        if (attempt === 1) {
          await emit(campaign.id, {
            type: "system",
            message: `${agent.name} didn't finish (${err.message || err}) — retrying once.`,
          });
          continue;
        }
        run.failures += 1;
        await emit(campaign.id, {
          type: "agent.failed",
          agent: agent.slug,
          name: agent.name,
          message: `${agent.name} failed: ${err.message || err}`,
        });
      }
    }
    if (run.cancelled) break;
    if (!text) continue;

    const files = parseDeliverables(text, agent);
    const written = [];
    for (const file of files) {
      const saved = await writeDeliverable(campaign.id, file.filename, file.content);
      written.push(saved.filename);
      await emit(campaign.id, {
        type: "agent.file",
        agent: agent.slug,
        name: agent.name,
        accent: agent.accent,
        file: saved.filename,
        bytes: saved.bytes,
        message: `${agent.name} saved ${saved.filename}`,
      });
    }

    const promptFile = await writePromptSnapshot(campaign.id, agent.slug, {
      ...snapshot,
      files: written,
      finishedAt: new Date().toISOString(),
    }).catch(() => null);
    outputs.push({
      agentSlug: agent.slug,
      files: written,
      content: files.map((f) => f.content).join("\n\n"),
      promptFile,
      promptHash: snapshot.promptHash,
    });
    await emit(campaign.id, {
      type: "agent.finished",
      agent: agent.slug,
      name: agent.name,
      role: agent.role,
      accent: agent.accent,
      files: written,
      note: excerpt(text),
      message: `${agent.name} delivered ${written.join(", ")}`,
    });

    const current = await getCampaign(campaign.id);
    await updateCampaign(campaign.id, {
      outputs: mergeOutputs(current?.outputs, outputs),
    });
  }

  await finishRun(campaign.id, run);
}

function mergeOutputs(existing = [], fresh = []) {
  const map = new Map(existing.map((o) => [o.agentSlug, o]));
  for (const o of fresh) map.set(o.agentSlug, o);
  return [...map.values()];
}

async function finishRun(campaignId, run) {
  activeRuns.delete(campaignId);
  n8nWaiters.delete(campaignId);
  const campaign = await getCampaign(campaignId);
  if (!campaign) return;
  if (run.cancelled) {
    await updateCampaign(campaignId, { status: "cancelled", finishedAt: new Date().toISOString() });
    await emit(campaignId, { type: "run.cancelled", message: "Run cancelled. Finished files are kept." });
    return;
  }
  const delivered = campaign.outputs?.length || 0;
  if (!delivered && run.failures) {
    await updateCampaign(campaignId, {
      status: "failed",
      error: "No specialist produced output. Check the OpenRouter model in Settings, then run again.",
      finishedAt: new Date().toISOString(),
    });
    await emit(campaignId, {
      type: "run.failed",
      message: "No specialist produced output. Open Settings, confirm the model is pulled and responding, then run again.",
    });
    return;
  }
  await updateCampaign(campaignId, { status: "completed", finishedAt: new Date().toISOString() });
  await emit(campaignId, {
    type: "run.completed",
    message: `Run complete. ${delivered} specialists delivered files to outputs/${campaignId}/.${run.failures ? ` ${run.failures} skipped — see the errors above.` : ""}`,
  });
}

/* ---------------------------------------------------------------------- n8n */

// n8n executes one specialist per run and calls back when that specialist's files are in.
// The app drives the loop, so every specialist is briefed with Alex's plan and the work
// already delivered — the same collaboration the local runner gets.
const n8nWaiters = new Map();
const N8N_AGENT_TIMEOUT_MS = Number(process.env.N8N_AGENT_TIMEOUT_MS) || 20 * 60 * 1000;

function waitForAgent(campaignId, agentSlug) {
  let cancel = () => {};
  const promise = new Promise((resolve) => {
    const timer = setTimeout(() => {
      n8nWaiters.delete(campaignId);
      resolve({ ok: false, reported: false });
    }, N8N_AGENT_TIMEOUT_MS);
    cancel = (result) => {
      clearTimeout(timer);
      n8nWaiters.delete(campaignId);
      resolve(result);
    };
    n8nWaiters.set(campaignId, { agent: agentSlug, resolve: cancel });
  });
  return { promise, cancel };
}

function n8nPayload(campaign, jobs) {
  return {
    campaignId: campaign.id,
    campaignName: campaign.name,
    callbackBaseUrl: process.env.APP_URL || `http://127.0.0.1:${process.env.PORT || 4000}`,
    openRouterUrl: (process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1").replace(/\/$/, ""),
    openRouterKey: process.env.OPENROUTER_API_KEY || "",
    engine: "n8n",
    model: campaign.settings?.model || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
    temperature: Number(campaign.settings?.temperature ?? 0.7),
    numPredict: Number(campaign.settings?.maxTokens ?? 4096),
    agents: jobs,
  };
}

async function dispatchToN8n(campaign) {
  const url = process.env.N8N_WEBHOOK_URL;
  if (!url) throw new Error("N8N_WEBHOOK_URL is not configured");

  const run = activeRuns.get(campaign.id) || { cancelled: false, failures: 0 };
  const roster = resolveRoster(campaign);

  await emit(campaign.id, {
    type: "system",
    message: `n8n is running the team: ${roster.length} specialist(s) queued one at a time, each briefed with the team's work so far.`,
  });

  const outputs = [];
  for (const agent of roster) {
    if (run.cancelled) break;

    const job = buildAgentJob(campaign, agent, outputs);
    const snapshot = promptSnapshot(campaign, agent, job, "n8n");
    const promptFile = await writePromptSnapshot(campaign.id, agent.slug, {
      ...snapshot,
      dispatchedAt: new Date().toISOString(),
    }).catch(() => null);
    const waiter = waitForAgent(campaign.id, agent.slug);
    let res;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(n8nPayload(campaign, [job])),
        signal: AbortSignal.timeout(20000),
      });
    } catch (err) {
      waiter.cancel({ ok: false, reported: false });
      throw new Error(`Could not reach n8n at ${url}: ${err.message || err}`);
    }

    if (!res.ok) {
      waiter.cancel({ ok: false, reported: false });
      const detail = await res.text().catch(() => "");
      if (res.status === 404) {
        throw new Error(
          `n8n has no active workflow at ${url}. Import n8n/clickcampaigns-workflow.json, switch the workflow Active, then run again.`
        );
      }
      throw new Error(`n8n webhook returned ${res.status} ${detail.slice(0, 200)}`);
    }

    const result = await waiter.promise;
    if (run.cancelled) break;
    if (!result.ok) {
      run.failures = (run.failures || 0) + 1;
      if (!result.reported) {
        await emit(campaign.id, {
          type: "agent.failed",
          agent: agent.slug,
          name: agent.name,
          message: `${agent.name} never reported back from n8n within ${Math.round(
            N8N_AGENT_TIMEOUT_MS / 60000
          )} minutes. Check n8n → Executions, then run the specialist again.`,
        });
      }
      continue;
    }

    const fresh = await getCampaign(campaign.id);
    const delivered = (fresh.outputs || []).find((o) => o.agentSlug === agent.slug);
    if (delivered) {
      const withPrompt = promptFile ? { ...delivered, promptFile, promptHash: snapshot.promptHash } : delivered;
      if (promptFile) {
        const merged = (fresh.outputs || []).map((o) => (o.agentSlug === agent.slug ? withPrompt : o));
        await updateCampaign(campaign.id, { outputs: merged });
      }
      outputs.push(withPrompt);
    }
  }

  await finishRun(campaign.id, run);
}

export async function n8nProgress({ campaignId, agent, message, type = "agent.started" }) {
  const campaign = await getCampaign(campaignId);
  if (!campaign) throw new Error("Unknown campaign");
  if (campaign.status === "cancelled" || activeRuns.get(campaignId)?.cancelled) {
    throw Object.assign(new Error("Campaign was cancelled — ignoring late n8n progress"), { status: 409 });
  }
  const meta = AGENT_BY_SLUG[agent] || {};
  const run = activeRuns.get(campaignId);
  if (run && type === "agent.failed") run.failures = (run.failures || 0) + 1;
  if (type === "agent.failed") n8nWaiters.get(campaignId)?.resolve({ ok: false, reported: true });
  await updateCampaign(campaignId, { status: "running" });
  await emit(campaignId, {
    type,
    agent,
    name: meta.name,
    role: meta.role,
    accent: meta.accent,
    message: message || `${meta.name || agent} is working…`,
  });
}

export async function n8nIngest({ campaignId, agent, files = [], text }) {
  const campaign = await getCampaign(campaignId);
  if (!campaign) throw new Error("Unknown campaign");
  if (campaign.status === "cancelled" || activeRuns.get(campaignId)?.cancelled) {
    throw Object.assign(new Error("Campaign was cancelled — ignoring late n8n files"), { status: 409 });
  }
  const meta = AGENT_BY_SLUG[agent];
  if (!meta) throw new Error(`Unknown specialist: ${agent}`);
  const parsed = files.length
    ? files.map((f) => ({
        filename: sanitizeName(f.filename || meta.deliverables[0].file, "md"),
        content: String(f.content || ""),
      }))
    : parseDeliverables(text || "", meta);

  const written = [];
  for (const file of parsed) {
    const saved = await writeDeliverable(campaignId, file.filename, file.content);
    written.push(saved.filename);
    await emit(campaignId, {
      type: "agent.file",
      agent,
      name: meta.name,
      accent: meta.accent,
      file: saved.filename,
      bytes: saved.bytes,
      message: `${meta.name} saved ${saved.filename}`,
    });
  }

  const current = await getCampaign(campaignId);
  const outputs = mergeOutputs(current?.outputs, [
    { agentSlug: agent, files: written, content: parsed.map((f) => f.content).join("\n\n") },
  ]);
  await updateCampaign(campaignId, { outputs, status: "running" });
  await emit(campaignId, {
    type: "agent.finished",
    agent,
    name: meta.name,
    role: meta.role,
    accent: meta.accent,
    files: written,
    note: excerpt(parsed[0]?.content || ""),
    message: `${meta.name} delivered ${written.join(", ")}`,
  });
  n8nWaiters.get(campaignId)?.resolve({ ok: true });
  return written;
}

export async function n8nComplete({ campaignId, ok = true, error, final = false }) {
  const campaign = await getCampaign(campaignId);
  if (!campaign) throw new Error("Unknown campaign");
  const run = activeRuns.get(campaignId) || { cancelled: false };
  if (!ok) {
    activeRuns.delete(campaignId);
    await updateCampaign(campaignId, { status: "failed", error: error || "n8n reported a failure" });
    await emit(campaignId, { type: "run.failed", message: `n8n workflow failed: ${error || "unknown error"}` });
    return;
  }
  // dispatchToN8n owns the loop, so a per-execution "complete" is only an acknowledgement.
  // Pass { final: true } to close the run from a custom workflow.
  if (!final) return;
  await finishRun(campaignId, run);
}
