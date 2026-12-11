// Tiny JSON file store. Everything lives under data/ next to the app.
// CAMPAIGNLANE_DATA moves data/ and outputs/ to another folder, which a hosted
// deploy needs because it replaces the app folder at each deploy.
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

export const ROOT = process.env.CAMPAIGNLANE_DATA
  ? path.resolve(process.env.CAMPAIGNLANE_DATA)
  : process.cwd();
export const DATA_DIR = path.join(ROOT, "data");
export const OUTPUT_DIR = path.join(ROOT, "outputs");

const cache = new Map();

async function ensure(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function readJson(name, fallback) {
  if (cache.has(name)) return cache.get(name);
  try {
    const raw = await fs.readFile(path.join(DATA_DIR, name), "utf8");
    const value = JSON.parse(raw);
    cache.set(name, value);
    return value;
  } catch {
    cache.set(name, fallback);
    return fallback;
  }
}

async function writeJson(name, value) {
  await ensure(DATA_DIR);
  cache.set(name, value);
  const tmp = path.join(DATA_DIR, `${name}.tmp`);
  await fs.writeFile(tmp, JSON.stringify(value, null, 2));
  await fs.rename(tmp, path.join(DATA_DIR, name));
}

export const id = () => crypto.randomUUID();

export async function listCampaigns() {
  const all = await readJson("campaigns.json", []);
  return [...all].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function getCampaign(campaignId) {
  const all = await readJson("campaigns.json", []);
  return all.find((c) => c.id === campaignId) || null;
}

export async function saveCampaign(campaign) {
  const all = await readJson("campaigns.json", []);
  const i = all.findIndex((c) => c.id === campaign.id);
  if (i === -1) all.push(campaign);
  else all[i] = campaign;
  await writeJson("campaigns.json", all);
  return campaign;
}

export async function updateCampaign(campaignId, patch) {
  const all = await readJson("campaigns.json", []);
  const i = all.findIndex((c) => c.id === campaignId);
  if (i === -1) return null;
  all[i] = { ...all[i], ...patch };
  await writeJson("campaigns.json", all);
  return all[i];
}

export async function deleteCampaign(campaignId) {
  const all = await readJson("campaigns.json", []);
  const next = all.filter((c) => c.id !== campaignId);
  await writeJson("campaigns.json", next);
  return all.length !== next.length;
}

export async function listBrands() {
  return readJson("brandkits.json", []);
}

export async function saveBrand(brand) {
  const all = await readJson("brandkits.json", []);
  const i = all.findIndex((b) => b.id === brand.id);
  if (i === -1) all.unshift(brand);
  else all[i] = brand;
  await writeJson("brandkits.json", all);
  return brand;
}

export async function deleteBrand(brandId) {
  const all = await readJson("brandkits.json", []);
  const next = all.filter((b) => b.id !== brandId);
  await writeJson("brandkits.json", next);
  return all.length !== next.length;
}

export function campaignDir(campaignId) {
  const safe = String(campaignId).replace(/[^a-zA-Z0-9-]/g, "");
  if (!safe) throw new Error("Invalid campaign id");
  return path.join(OUTPUT_DIR, safe);
}

const safeName = (filename) =>
  String(filename)
    .replace(/\\/g, "/")
    .split("/")
    .map((part) => part.replace(/[^a-zA-Z0-9._-]/g, "-"))
    .filter(Boolean)
    .join("/");

const VERSION_LIMIT = 10;
const historyDir = (campaignId, safe) => path.join(campaignDir(campaignId), ".history", safe.replace(/\//g, "__"));

// Keep the previous contents before a file is overwritten, capped per file.
async function snapshot(campaignId, safe, content) {
  const dir = historyDir(campaignId, safe);
  await ensure(dir);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  await fs.writeFile(path.join(dir, `${stamp}.txt`), content, "utf8");
  const entries = (await fs.readdir(dir)).filter((name) => name.endsWith(".txt")).sort().reverse();
  for (const stale of entries.slice(VERSION_LIMIT)) await fs.rm(path.join(dir, stale), { force: true });
}

export async function writeDeliverable(campaignId, filename, content) {
  const dir = campaignDir(campaignId);
  await ensure(dir);
  const safe = safeName(filename);
  const target = path.join(dir, safe);
  await ensure(path.dirname(target));
  try {
    const existing = await fs.readFile(target, "utf8");
    if (existing !== content) await snapshot(campaignId, safe, existing);
  } catch {
    // No previous version — nothing to snapshot.
  }
  await fs.writeFile(target, content, "utf8");
  const stat = await fs.stat(target);
  return { filename: safe, bytes: stat.size, writtenAt: new Date().toISOString() };
}

export async function listVersions(campaignId, filename) {
  const dir = historyDir(campaignId, safeName(filename));
  let entries = [];
  try {
    entries = await fs.readdir(dir);
  } catch {
    return [];
  }
  const out = [];
  for (const name of entries.filter((entry) => entry.endsWith(".txt"))) {
    const stat = await fs.stat(path.join(dir, name));
    out.push({ version: name, bytes: stat.size, savedAt: stat.mtime.toISOString() });
  }
  return out.sort((a, b) => b.version.localeCompare(a.version));
}

export async function readVersion(campaignId, filename, version) {
  const name = path.basename(String(version || ""));
  if (!name.endsWith(".txt")) throw new Error("Invalid version");
  return fs.readFile(path.join(historyDir(campaignId, safeName(filename)), name), "utf8");
}

export async function restoreVersion(campaignId, filename, version) {
  const content = await readVersion(campaignId, filename, version);
  return writeDeliverable(campaignId, filename, content);
}

// Prompt ledger: keep the exact prompt a run used, next to the deliverables but
// outside the file listing (dot directory) so it never shows up as an output.
export async function writePromptSnapshot(campaignId, agentSlug, snapshot) {
  const dir = path.join(campaignDir(campaignId), ".prompts");
  await ensure(dir);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const safeAgent = String(agentSlug).replace(/[^a-zA-Z0-9_-]/g, "-") || "agent";
  const name = `${safeAgent}-${stamp}.json`;
  await fs.writeFile(path.join(dir, name), JSON.stringify(snapshot, null, 2), "utf8");
  return name;
}

export async function readPromptSnapshot(campaignId, file) {
  const name = path.basename(String(file || ""));
  if (!name.endsWith(".json")) throw new Error("Invalid prompt snapshot");
  return JSON.parse(await fs.readFile(path.join(campaignDir(campaignId), ".prompts", name), "utf8"));
}

export async function listDeliverables(campaignId) {
  const dir = campaignDir(campaignId);
  const out = [];
  async function walk(current, prefix = "") {
    let entries = [];
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith(".")) continue;
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walk(path.join(current, entry.name), rel);
      else {
        const stat = await fs.stat(path.join(current, entry.name));
        out.push({ filename: rel, bytes: stat.size, modifiedAt: stat.mtime.toISOString() });
      }
    }
  }
  await walk(dir);
  return out.sort((a, b) => a.filename.localeCompare(b.filename));
}

export async function readDeliverable(campaignId, filename) {
  const safe = path.join(campaignDir(campaignId), filename);
  const resolved = path.resolve(safe);
  if (!resolved.startsWith(path.resolve(campaignDir(campaignId)))) {
    throw new Error("Invalid path");
  }
  return fs.readFile(resolved, "utf8");
}

export async function removeCampaignDir(campaignId) {
  await fs.rm(campaignDir(campaignId), { recursive: true, force: true });
}
