// Editable prompt overrides, stored next to the other data files.
// A specialist can have a full system-prompt replacement and/or extra rules
// appended to the task prompt. Empty overrides are deleted, so "reset" is real.
import fs from "node:fs/promises";
import path from "node:path";
import { DATA_DIR } from "./store.js";

const FILE = path.join(DATA_DIR, "prompts.json");

let overrides = {};

export async function initPrompts() {
  try {
    const raw = await fs.readFile(FILE, "utf8");
    const parsed = JSON.parse(raw);
    overrides = parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    overrides = {};
  }
}

export const promptOverride = (slug) => overrides[slug] || {};

export const listPromptOverrides = () => ({ ...overrides });

export async function savePromptOverride(slug, { system = "", instructions = "" } = {}) {
  const nextSystem = String(system);
  const nextInstructions = String(instructions);
  const next = { ...overrides };
  if (!nextSystem.trim() && !nextInstructions.trim()) {
    delete next[slug];
  } else {
    next[slug] = {
      system: nextSystem,
      instructions: nextInstructions,
      updatedAt: new Date().toISOString(),
    };
  }
  overrides = next;
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(overrides, null, 2));
  await fs.rename(tmp, FILE);
  return next[slug] || null;
}
