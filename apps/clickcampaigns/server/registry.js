// Custom specialists and custom tasks, persisted next to the rest of the data.
// Built-in specialists stay read-only (clone them to change them); custom ones
// can be edited and deleted. Registration mutates the live agent/catalog arrays,
// so every consumer (UI, prompts, runner, n8n) sees changes immediately.
import fs from "node:fs/promises";
import path from "node:path";
import { DATA_DIR, id } from "./store.js";
import { AGENT_BY_SLUG, registerAgent, removeAgent } from "./agents.js";
import { registerCustomTask, unregisterCustomTask } from "./catalog.js";
import { savePromptOverride } from "./prompts.js";

const AGENTS_FILE = path.join(DATA_DIR, "agents.json");
const TASKS_FILE = path.join(DATA_DIR, "tasks.json");
const EXTENSIONS = ["md", "txt", "csv", "json", "html", "css"];

let customAgents = [];
let customTasks = [];

const fail = (status, message) => Object.assign(new Error(message), { status });
const text = (value, max) => String(value ?? "").trim().slice(0, max);

const slugify = (value, fallback = "specialist") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || fallback;

function uniqueSlug(name) {
  const base = slugify(name);
  let slug = base;
  for (let n = 2; AGENT_BY_SLUG[slug]; n += 1) slug = `${base}-${n}`;
  return slug;
}

function toLines(value) {
  if (Array.isArray(value)) return value.map((line) => text(line, 500)).filter(Boolean).slice(0, 10);
  return String(value ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 10);
}

function toCategories(value, base) {
  const raw = Array.isArray(value) ? value : String(value ?? "").split(",");
  const list = raw.map((item) => text(item, 40)).filter(Boolean).slice(0, 4);
  if (list.length) return list;
  return base?.categories?.length ? base.categories : ["Custom"];
}

function cleanDeliverable(row) {
  const rawFile = String(row?.file || "").trim();
  if (!rawFile) return null;
  const fromName = rawFile.includes(".") ? rawFile.split(".").pop().toLowerCase() : "";
  const requested = String(row?.ext || "").toLowerCase();
  const ext = EXTENSIONS.includes(requested) ? requested : EXTENSIONS.includes(fromName) ? fromName : "md";
  const stem = rawFile
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 60);
  return { file: `${stem || "deliverable"}.${ext}`, ext, label: text(row?.label, 120) || stem || "Deliverable" };
}

function normalizeDeliverables(rows, base, { required = true } = {}) {
  const source = Array.isArray(rows) && rows.length ? rows : base?.deliverables || [];
  const out = [];
  for (const row of source) {
    if (out.length >= 4) break;
    const clean = cleanDeliverable(row);
    if (clean && !out.some((item) => item.file === clean.file)) out.push(clean);
  }
  if (!out.length && required) throw fail(400, "Add at least one deliverable file.");
  return out;
}

function normalizeAgent(input = {}, base = null) {
  const name = text(input.name ?? base?.name, 60);
  if (!name) throw fail(400, "Give the specialist a name.");
  const role = text(input.role ?? base?.role, 90) || "Marketing Specialist";
  const goal = text(input.goal ?? base?.goal, 1400);
  if (!goal) throw fail(400, "Describe what this specialist is for (their goal).");
  const background =
    text(input.background ?? base?.background, 1400) || `${name} is a ${role} on this campaign team.`;
  const method = toLines(input.method ?? base?.method);
  const accent = /^#[0-9a-fA-F]{6}$/.test(String(input.accent || ""))
    ? String(input.accent)
    : base?.accent || "#7b3ff2";

  return {
    name,
    role,
    goal,
    background,
    method: method.length ? method : [goal],
    categories: toCategories(input.categories ?? base?.categories, base),
    accent,
    deliverables: normalizeDeliverables(input.deliverables ?? base?.deliverables, base),
  };
}

async function writeJson(file, value) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${file}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(value, null, 2));
  await fs.rename(tmp, file);
}

async function readArray(file) {
  try {
    const parsed = JSON.parse(await fs.readFile(file, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/* -------------------------------------------------------------------- agents */

export const listCustomAgents = () => [...customAgents];
export const listCustomTasks = () => [...customTasks];

export async function initRegistry() {
  customAgents = await readArray(AGENTS_FILE);
  customTasks = await readArray(TASKS_FILE);

  const registered = [];
  for (const stored of customAgents) {
    try {
      if (!stored?.slug || AGENT_BY_SLUG[stored.slug]) {
        console.warn(`[registry] skipping custom specialist with taken slug: ${stored?.slug}`);
        continue;
      }
      const agent = { ...normalizeAgent(stored, null), slug: stored.slug, custom: true, clonedFrom: stored.clonedFrom || null };
      registerAgent(agent);
      registered.push(agent);
    } catch (err) {
      console.warn(`[registry] skipping custom specialist ${stored?.slug}: ${err.message}`);
    }
  }
  customAgents = registered;

  for (const stored of customTasks) {
    try {
      if (!stored?.id || !stored?.name) continue;
      registerCustomTask({ ...stored, custom: true });
    } catch (err) {
      console.warn(`[registry] skipping custom task ${stored?.id}: ${err.message}`);
    }
  }
}

export async function createAgent(body = {}) {
  const clone = body.cloneOf ? AGENT_BY_SLUG[body.cloneOf] : null;
  if (body.cloneOf && !clone) throw fail(404, "That specialist no longer exists.");
  const fields = normalizeAgent(
    { ...body, name: body.name || (clone ? `${clone.name} copy` : "") },
    clone
  );
  const agent = {
    ...fields,
    slug: uniqueSlug(fields.name),
    custom: true,
    clonedFrom: clone?.slug || null,
    createdAt: new Date().toISOString(),
  };
  customAgents.push(agent);
  await writeJson(AGENTS_FILE, customAgents);
  registerAgent(agent);
  return agent;
}

export async function updateAgent(slug, body = {}) {
  const index = customAgents.findIndex((agent) => agent.slug === slug);
  if (index === -1) {
    if (AGENT_BY_SLUG[slug]) throw fail(403, "Built-in specialists are read-only — duplicate one to change it.");
    throw fail(404, "Specialist not found.");
  }
  const agent = { ...customAgents[index], ...normalizeAgent(body, customAgents[index]), updatedAt: new Date().toISOString() };
  customAgents[index] = agent;
  await writeJson(AGENTS_FILE, customAgents);
  registerAgent(agent);
  return agent;
}

export async function deleteAgent(slug) {
  const index = customAgents.findIndex((agent) => agent.slug === slug);
  if (index === -1) {
    if (AGENT_BY_SLUG[slug]) throw fail(403, "Built-in specialists cannot be deleted.");
    throw fail(404, "Specialist not found.");
  }
  customAgents.splice(index, 1);
  await writeJson(AGENTS_FILE, customAgents);
  removeAgent(slug);
  await savePromptOverride(slug, {});
  return true;
}

/* --------------------------------------------------------------------- tasks */

function normalizeTask(input = {}) {
  const name = text(input.name, 90);
  if (!name) throw fail(400, "Give the task a name.");
  const agents = [...new Set((Array.isArray(input.agents) ? input.agents : []).filter((slug) => AGENT_BY_SLUG[slug]))];
  if (!agents.length) throw fail(400, "Pick at least one specialist for this task.");
  return {
    name,
    description: text(input.description, 1600),
    agents,
    deliverables: normalizeDeliverables(input.deliverables, null, { required: false }),
  };
}

export async function createTask(body = {}) {
  const task = {
    id: `task-${id().slice(0, 8)}`,
    ...normalizeTask(body),
    custom: true,
    createdAt: new Date().toISOString(),
  };
  customTasks.push(task);
  await writeJson(TASKS_FILE, customTasks);
  registerCustomTask(task);
  return task;
}

export async function updateTask(taskId, body = {}) {
  const index = customTasks.findIndex((task) => task.id === taskId);
  if (index === -1) throw fail(404, "Custom task not found.");
  const task = { ...customTasks[index], ...normalizeTask({ ...customTasks[index], ...body }), updatedAt: new Date().toISOString() };
  customTasks[index] = task;
  await writeJson(TASKS_FILE, customTasks);
  registerCustomTask(task);
  return task;
}

export async function deleteTask(taskId) {
  const index = customTasks.findIndex((task) => task.id === taskId);
  if (index === -1) throw fail(404, "Custom task not found.");
  customTasks.splice(index, 1);
  await writeJson(TASKS_FILE, customTasks);
  unregisterCustomTask(taskId);
  return true;
}
