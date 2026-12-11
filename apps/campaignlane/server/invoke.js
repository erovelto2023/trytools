// InvokeAI bridge: runs generations on the local Invoke server through its
// HTTP queue API and keeps the results inside this app. The Invoke process is
// separate (started by you or by the launcher); nothing here needs a token.
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { DATA_DIR } from "./store.js";
import { appKey } from "./app-keys.js";
import { HOSTED_PROVIDERS, hostedImage, isHosted } from "./hosted-images.js";

const FILE = path.join(DATA_DIR, "invoke.json");
export const MEDIA_DIR = path.join(DATA_DIR, "invoke");

// Nothing here assumes a particular install location: the executable, the
// Invoke root and the API address come from settings saved in the app, then
// from INVOKE_BIN / INVOKE_ROOT / INVOKE_API_URL, then from a PATH lookup.
const DEFAULT_API_URL = "http://127.0.0.1:9090";
const DEFAULT_BIN = "invokeai-web";
const DEFAULT_ROOT = path.join(DATA_DIR, "..", ".invoke");
const SETTING_KEYS = ["bin", "root", "apiUrl"];
const unquote = (value) =>
  String(value ?? "")
    .trim()
    .replace(/^"(.*)"$/, "$1")
    .trim();

const base = () => {
  const configured = [store.settings?.apiUrl, process.env.INVOKE_API_URL].map(unquote).find(Boolean);
  return (configured || DEFAULT_API_URL).replace(/\/+$/, "");
};
const QUEUE = "default";
const MAX_JOBS = 40;
const IMAGE_TIMEOUT = 12 * 60 * 1000;
const VIDEO_TIMEOUT = 40 * 60 * 1000;

const now = () => new Date().toISOString();
const fail = (status, message) => Object.assign(new Error(message), { status });
const clean = (value, size = 2000) => String(value == null ? "" : value).trim().slice(0, size);
const int = (value, fallback, min, max) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
};

let store = { jobs: [], assets: [], settings: {} };
let writeQueue = Promise.resolve();

// Other parts of the app (campaigns, books, pins) register here so a finished
// generation is filed where it was requested without importing each other.
const assetHandlers = new Set();

export function onAssetReady(handler) {
  assetHandlers.add(handler);
  return () => assetHandlers.delete(handler);
}

export const getAsset = (assetId) => store.assets.find((asset) => asset.id === assetId) || null;

export const assetPath = (asset) => path.join(MEDIA_DIR, path.basename(String(asset?.file || "")));

const TARGET_TYPES = new Set(["campaign", "book", "pin"]);
const targetOf = (value) => {
  const type = String(value?.type || "");
  const targetId = clean(value?.id, 80);
  return TARGET_TYPES.has(type) && targetId ? { type, id: targetId } : null;
};

function persist() {
  const run = writeQueue.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmp = `${FILE}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(store, null, 2), "utf8");
    await fs.rename(tmp, FILE);
  });
  writeQueue = run.catch(() => {});
  return run;
}

export async function initInvoke() {
  try {
    const parsed = JSON.parse(await fs.readFile(FILE, "utf8"));
    const settings = {};
    for (const key of SETTING_KEYS) {
      const value = unquote(parsed?.settings?.[key]);
      if (value) settings[key] = value;
    }
    store = {
      jobs: Array.isArray(parsed?.jobs) ? parsed.jobs : [],
      assets: Array.isArray(parsed?.assets) ? parsed.assets : [],
      settings,
    };
  } catch {
    store = { jobs: [], assets: [], settings: {} };
  }
  // A job that was running when the app stopped can never finish now.
  for (const job of store.jobs) {
    if (job.status === "queued" || job.status === "running") {
      job.status = "error";
      job.error = "The app restarted before Invoke finished this job.";
    }
  }
}

/* ---------------------------------------------------------------- API client */

async function api(route, { method = "GET", body, raw = false } = {}) {
  let response;
  try {
    response = await fetch(`${base()}${route}`, {
      method,
      headers: {
        accept: "application/json",
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(raw ? 60000 : 20000),
    });
  } catch (error) {
    const hint = error.name === "TimeoutError" ? "the request timed out" : error.message;
    throw fail(
      502,
      `InvokeAI is not answering at ${base()} (${hint}). Start it with the command below, or change the API address under Connection settings.`
    );
  }
  if (raw) {
    if (!response.ok) throw fail(response.status === 404 ? 404 : 502, `InvokeAI returned ${response.status} for ${route}`);
    return Buffer.from(await response.arrayBuffer());
  }
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text.slice(0, 300) };
  }
  if (!response.ok) {
    const detail = data?.detail || data?.message || `InvokeAI returned ${response.status}`;
    throw fail(response.status === 404 ? 404 : 502, typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 400));
  }
  return data;
}

/* ----------------------------------------------------------- configuration */

const fileExists = (file) => fs.access(file).then(() => true, () => false);
const BIN_EXTENSIONS = process.platform === "win32" ? ["", ".exe", ".cmd", ".bat"] : [""];

function pathEntries() {
  return String(process.env.PATH || process.env.Path || "")
    .split(path.delimiter)
    .map(unquote)
    .filter(Boolean);
}

async function findOnPath(name) {
  for (const dir of pathEntries()) {
    for (const ext of BIN_EXTENSIONS) {
      const candidate = path.join(dir, `${name}${ext}`);
      if (await fileExists(candidate)) return candidate;
    }
  }
  return "";
}

// PATH scans are cheaper to cache than to repeat on every status poll.
let binaryCache = { key: null, at: 0, value: null };

async function locateBinary(configured) {
  const wanted = unquote(configured);
  const key = `${process.platform}:${wanted}`;
  if (binaryCache.key === key && Date.now() - binaryCache.at < 60000) return binaryCache.value;

  let value;
  if (!wanted) {
    const found = await findOnPath(DEFAULT_BIN);
    value = { bin: found || DEFAULT_BIN, exists: Boolean(found), found: Boolean(found) };
  } else if (wanted.includes("/") || wanted.includes("\\")) {
    const resolved = path.resolve(wanted);
    value = { bin: resolved, exists: await fileExists(resolved), found: true };
  } else {
    const found = await findOnPath(wanted);
    value = { bin: found || wanted, exists: Boolean(found), found: Boolean(found) };
  }
  binaryCache = { key, at: Date.now(), value };
  return value;
}

const shellArg = (value) => {
  const text = String(value ?? "");
  return /[\s"']/.test(text) ? `"${text.replace(/"/g, '\\"')}"` : text;
};

export async function resolveConfig() {
  const saved = store.settings || {};
  const savedBin = unquote(saved.bin);
  const savedRoot = unquote(saved.root);
  const savedUrl = unquote(saved.apiUrl);
  const envBin = unquote(process.env.INVOKE_BIN);
  const envRoot = unquote(process.env.INVOKE_ROOT);
  const envUrl = unquote(process.env.INVOKE_API_URL);

  const binary = await locateBinary(savedBin || envBin);
  const root = path.resolve(savedRoot || envRoot || DEFAULT_ROOT);
  const apiUrl = base();

  return {
    bin: binary.bin,
    binExists: binary.exists,
    binSource: savedBin ? "saved setting" : envBin ? "INVOKE_BIN" : binary.exists ? "PATH" : "not set",
    root,
    rootSource: savedRoot ? "saved setting" : envRoot ? "INVOKE_ROOT" : "project default",
    apiUrl,
    apiUrlSource: savedUrl ? "saved setting" : envUrl ? "INVOKE_API_URL" : "default",
    command: `${shellArg(binary.bin || DEFAULT_BIN)} --root ${shellArg(root)}`,
  };
}

export async function saveSettings(patch = {}) {
  const next = { ...(store.settings || {}) };
  for (const key of SETTING_KEYS) {
    if (!(key in patch)) continue;
    const value = unquote(patch[key]);
    if (value) next[key] = value;
    else delete next[key];
  }
  store.settings = next;
  binaryCache = { key: null, at: 0, value: null };
  await persist();
  return resolveConfig();
}

/* ------------------------------------------------------------------- status */

export async function invokeStatus() {
  const config = await resolveConfig();
  const start = {
    command: config.command,
    bin: config.bin,
    binReady: config.binExists,
    binSource: config.binSource,
    root: config.root,
    rootSource: config.rootSource,
    apiUrl: config.apiUrl,
    apiUrlSource: config.apiUrlSource,
  };
  try {
    const version = await api("/api/v1/app/version");
    const models = await invokeModels();
    let queue = null;
    try {
      const status = await api(`/api/v1/queue/${QUEUE}/status`);
      const q = status?.queue || status || {};
      queue = {
        pending: Number(q.pending ?? 0),
        inProgress: Number(q.in_progress ?? 0),
        completed: Number(q.completed ?? 0),
        failed: Number(q.failed ?? 0),
      };
    } catch {
      queue = null;
    }
    return {
      reachable: true,
      url: base(),
      version: version?.version || "",
      models,
      imageReady: models.image.length > 0,
      videoReady: models.video.length > 0,
      queue,
      start,
      error: "",
    };
  } catch (error) {
    return {
      reachable: false,
      url: base(),
      version: "",
      models: { image: [], video: [] },
      imageReady: false,
      videoReady: false,
      queue: null,
      start,
      error: error.message,
    };
  }
}

export async function invokeModels() {
  const data = await api("/api/v2/models/?page_size=300");
  const items = Array.isArray(data?.models) ? data.models : Array.isArray(data?.items) ? data.items : [];
  const identifier = (model) => ({
    key: String(model.key || ""),
    hash: String(model.hash || ""),
    name: String(model.name || ""),
    base: String(model.base || ""),
    type: String(model.type || "main"),
  });
  const image = [];
  const video = [];
  for (const model of items) {
    const id = identifier(model);
    if (!id.key) continue;
    const baseName = id.base.toLowerCase();
    if (id.type === "main" && (baseName === "wan" || baseName.startsWith("wan"))) {
      video.push({ ...id, label: id.name, kind: "video" });
    } else if (id.type === "main" && !baseName.includes("refiner")) {
      image.push({ ...id, label: id.name, kind: "image" });
    } else if (id.type === "lora" && baseName === "wan") {
      video.push({ ...id, label: `${id.name} · LoRA`, kind: "video", lora: true });
    }
  }
  const byLabel = (a, b) => a.label.localeCompare(b.label);
  return { image: image.sort(byLabel), video: video.filter((m) => !m.lora).sort(byLabel) };
}

/* ------------------------------------------------------------------ graphs */

const edge = (fromNode, fromField, toNode, toField) => ({
  source: { node_id: fromNode, field: fromField },
  destination: { node_id: toNode, field: toField },
});

function imageGraph({ model, prompt, negativePrompt, width, height, steps, cfgScale, seed, scheduler }) {
  // SDXL models load two text encoders and need the SDXL prompt nodes; SD 1.5
  // (and other single-encoder bases) use the plain compel node.
  const sdxl = String(model.base || "").includes("sdxl");
  const promptNode = (id, text) =>
    sdxl
      ? {
          id,
          type: "sdxl_compel_prompt",
          prompt: text,
          original_width: width,
          original_height: height,
          target_width: width,
          target_height: height,
        }
      : { id, type: "compel", prompt: text };
  const edges = [
    edge("model", "clip", "positive", "clip"),
    edge("model", "clip", "negative", "clip"),
    ...(sdxl ? [edge("model", "clip2", "positive", "clip2"), edge("model", "clip2", "negative", "clip2")] : []),
    edge("model", "unet", "denoise", "unet"),
    edge("positive", "conditioning", "denoise", "positive_conditioning"),
    edge("negative", "conditioning", "denoise", "negative_conditioning"),
    edge("noise", "noise", "denoise", "noise"),
    edge("denoise", "latents", "l2i", "latents"),
    edge("model", "vae", "l2i", "vae"),
  ];
  return {
    id: crypto.randomUUID(),
    nodes: {
      model: { id: "model", type: sdxl ? "sdxl_model_loader" : "main_model_loader", model },
      positive: promptNode("positive", prompt),
      negative: promptNode("negative", negativePrompt || ""),
      noise: { id: "noise", type: "noise", width, height, seed },
      denoise: {
        id: "denoise",
        type: "denoise_latents",
        steps,
        cfg_scale: cfgScale,
        scheduler,
        denoising_start: 0,
        denoising_end: 1,
      },
      l2i: { id: "l2i", type: "l2i" },
    },
    edges,
  };
}

function videoGraph({ model, prompt, negativePrompt, width, height, frames, steps, cfgScale, seed, fps }) {
  return {
    id: crypto.randomUUID(),
    nodes: {
      model: { id: "model", type: "wan_model_loader", model },
      positive: { id: "positive", type: "wan_text_encoder", prompt },
      negative: { id: "negative", type: "wan_text_encoder", prompt: negativePrompt || "" },
      denoise: {
        id: "denoise",
        type: "wan_video_denoise",
        width,
        height,
        num_frames: frames,
        steps,
        seed,
        guidance_scale: cfgScale,
      },
      video: { id: "video", type: "wan_l2v", fps },
    },
    edges: [
      edge("model", "wan_t5_encoder", "positive", "wan_t5_encoder"),
      edge("model", "wan_t5_encoder", "negative", "wan_t5_encoder"),
      edge("model", "transformer", "denoise", "transformer"),
      edge("positive", "conditioning", "denoise", "positive_conditioning"),
      edge("negative", "conditioning", "denoise", "negative_conditioning"),
      edge("denoise", "latents", "video", "latents"),
      edge("model", "vae", "video", "vae"),
    ],
  };
}

/* -------------------------------------------------------------------- jobs */

const findJob = (id) => store.jobs.find((job) => job.id === id);
const assetById = (id) => store.assets.find((asset) => asset.id === id);
const modelFor = async (key, kind) => {
  const { image, video } = await invokeModels();
  const pool = kind === "video" ? video : image;
  const model = (key ? pool.find((item) => item.key === key) : null) || pool[0];
  if (!model) {
    throw fail(
      400,
      kind === "video"
        ? "No Wan video model is installed in InvokeAI. Install a Wan 2.2 base model, then try again."
        : "No image model is installed in InvokeAI. Install a main model, then try again."
    );
  }
  return model;
};

export async function generate(body = {}, token = "") {
  const kind = body.kind === "video" ? "video" : "image";
  const prompt = clean(body.prompt, 1500);
  // Where the finished file belongs, if anywhere (a campaign, book or pin).
  const target = targetOf(body.target);
  if (!prompt)     throw fail(400, "Describe the image you want first.");

  const provider = isHosted(clean(body.provider, 40)) ? clean(body.provider, 40) : "invoke";
  if (provider !== "invoke") {
    if (kind === "video") throw fail(400, "Hosted providers make images only.");
    const key = await appKey(provider, token);
    if (!key) {
      throw fail(400, `Add a ${HOSTED_PROVIDERS[provider].name} key on your TryTools dashboard first.`);
    }

    const job = {
      id: crypto.randomUUID(),
      provider,
      kind: "image",
      status: "queued",
      prompt,
      negativePrompt: "",
      modelKey: provider,
      modelName: HOSTED_PROVIDERS[provider].model,
      seed: 0,
      width: int(body.width, 1024, 256, 2048),
      height: int(body.height, 1024, 256, 2048),
      steps: 0,
      cfgScale: 0,
      scheduler: "",
      frames: 0,
      fps: 0,
      itemId: "",
      batchId: "",
      target,
      targetLabel: target ? clean(body.targetLabel, 160) : "",
      assetId: "",
      error: "",
      createdAt: now(),
      updatedAt: now(),
    };
    store.jobs.unshift(job);
    store.jobs = store.jobs.slice(0, MAX_JOBS);
    await persist();
    runHosted(job, key).catch(async (error) => {
      job.status = "error";
      job.error = error.message;
      job.updatedAt = now();
      await persist();
    });
    return job;
  }

  const model = await modelFor(clean(body.modelKey, 80), kind);
  const seed = int(body.seed, Math.floor(Math.random() * 2 ** 31), 0, 2 ** 31 - 1);

  const image = {
    width: int(body.width, 1024, 256, 2048),
    height: int(body.height, 1024, 256, 2048),
    steps: int(body.steps, 30, 1, 100),
    cfgScale: Math.min(20, Math.max(0, Number(body.cfgScale) || 6)),
    scheduler: ["euler", "euler_ancestral", "dpmpp_2m", "dpmpp_2m_sde", "unipc", "ddim"].includes(body.scheduler)
      ? body.scheduler
      : "euler",
  };
  const video = {
    width: int(body.width, 832, 256, 1280),
    height: int(body.height, 480, 256, 1280),
    frames: int(body.frames, 49, 9, 121),
    steps: int(body.steps, 40, 1, 60),
    cfgScale: Math.min(10, Math.max(1, Number(body.cfgScale) || 5)),
    fps: int(body.fps, 16, 4, 30),
  };

  const graph =
    kind === "video"
      ? videoGraph({ model, prompt, negativePrompt: clean(body.negativePrompt, 800), seed, ...video })
      : imageGraph({ model, prompt, negativePrompt: clean(body.negativePrompt, 800), seed, ...image });

  const queued = await api(`/api/v1/queue/${QUEUE}/enqueue_batch`, {
    method: "POST",
    body: { batch: { graph, runs: 1, origin: "campaignlane" } },
  });
  const itemIds = queued?.item_ids || queued?.queue_item_ids || [];
  const itemId = String(itemIds[0] || "");
  if (!itemId) throw fail(502, "InvokeAI accepted the job but returned no queue item.");

  const job = {
    id: crypto.randomUUID(),
    provider: "invoke",
    kind,
    status: "queued",
    prompt,
    negativePrompt: clean(body.negativePrompt, 800),
    modelKey: model.key,
    modelName: model.label,
    seed,
    width: kind === "video" ? video.width : image.width,
    height: kind === "video" ? video.height : image.height,
    steps: kind === "video" ? video.steps : image.steps,
    cfgScale: kind === "video" ? video.cfgScale : image.cfgScale,
    scheduler: kind === "video" ? "" : image.scheduler,
    frames: kind === "video" ? video.frames : 0,
    fps: kind === "video" ? video.fps : 0,
    itemId,
    batchId: String(queued?.batch?.batch_id || queued?.batch_id || ""),
    target,
    targetLabel: target ? clean(body.targetLabel, 160) : "",
    assetId: "",
    error: "",
    createdAt: now(),
    updatedAt: now(),
  };
  store.jobs.unshift(job);
  store.jobs = store.jobs.slice(0, MAX_JOBS);
  await persist();
  watch(job);
  return job;
}

const watching = new Set();

function watch(job) {
  if (watching.has(job.id)) return;
  watching.add(job.id);
  const started = Date.now();
  const limit = job.kind === "video" ? VIDEO_TIMEOUT : IMAGE_TIMEOUT;

  const tick = async () => {
    if (!findJob(job.id) || !["queued", "running"].includes(job.status)) {
      watching.delete(job.id);
      return;
    }
    if (Date.now() - started > limit) {
      job.status = "error";
      job.error = `InvokeAI did not finish this job within ${Math.round(limit / 60000)} minutes.`;
      job.updatedAt = now();
      watching.delete(job.id);
      await persist();
      return;
    }
    try {
      const item = await api(`/api/v1/queue/${QUEUE}/i/${encodeURIComponent(job.itemId)}`);
      const status = String(item?.status || "");
      if (status === "completed") {
        await collect(job, item);
        watching.delete(job.id);
        return;
      }
      if (status === "failed" || status === "canceled") {
        job.status = "error";
        job.error =
          item?.session?.error_message ||
          item?.error_message ||
          `InvokeAI ${status === "canceled" ? "cancelled" : "failed"} this job.`;
        job.updatedAt = now();
        watching.delete(job.id);
        await persist();
        return;
      }
      if (job.status !== "running") {
        job.status = "running";
        job.updatedAt = now();
        await persist();
      }
    } catch (error) {
      job.status = "error";
      job.error = error.message;
      job.updatedAt = now();
      watching.delete(job.id);
      await persist();
      return;
    }
    setTimeout(tick, 2000);
  };

  setTimeout(tick, 1200);
}

async function collect(job, item) {
  const results = item?.session?.results || {};
  const image = Object.values(results).find((r) => r?.type === "image_output" && r?.image?.image_name);
  const video = Object.values(results).find((r) => r?.type === "video_output" && r?.video?.video_name);

  const source = image
    ? { route: `/api/v1/images/i/${encodeURIComponent(image.image.image_name)}/full`, ext: "png", width: image.image.width, height: image.image.height }
    : video
    ? { route: `/api/v1/videos/i/${encodeURIComponent(video.video.video_name)}/full`, ext: "mp4", width: job.width, height: job.height }
    : null;

  if (!source) {
    job.status = "error";
    job.error = "InvokeAI finished the job but returned no image or video.";
    job.updatedAt = now();
    await persist();
    return;
  }

  const bytes = await api(source.route, { raw: true });
  await saveAsset(job, {
    buffer: bytes,
    ext: source.ext,
    width: source.width,
    height: source.height,
    model: job.modelName,
    kind: image ? "image" : "video",
  });
}

// One place that writes a finished image or video and files it where it was
// asked for. InvokeAI and the hosted providers both end up here.
async function saveAsset(job, { buffer, ext, width, height, model, kind = "image" }) {
  const assetId = crypto.randomUUID();
  await fs.mkdir(MEDIA_DIR, { recursive: true });
  const file = `${assetId}.${ext}`;
  await fs.writeFile(path.join(MEDIA_DIR, file), buffer);

  const asset = {
    id: assetId,
    kind,
    file,
    url: `/media/invoke/${file}`,
    prompt: job.prompt,
    negativePrompt: job.negativePrompt,
    model: model || job.modelName,
    modelKey: job.modelKey,
    seed: job.seed,
    width: Number(width) || job.width,
    height: Number(height) || job.height,
    steps: job.steps,
    cfgScale: job.cfgScale,
    scheduler: job.scheduler,
    frames: job.frames,
    fps: job.fps,
    bytes: buffer.length,
    createdAt: now(),
  };
  store.assets.unshift(asset);
  store.assets = store.assets.slice(0, 200);
  job.status = "done";
  job.assetId = asset.id;
  job.updatedAt = now();
  await persist();

  // File the image where it was asked for. A failing attach must not lose the
  // generation itself, so it is reported on the job instead of thrown.
  for (const handler of assetHandlers) {
    try {
      await handler(asset, job);
    } catch (error) {
      job.attachError = error.message;
      await persist();
    }
  }
}

// A hosted provider answers once, so there is no queue to watch.
async function runHosted(job, key) {
  job.status = "running";
  job.updatedAt = now();
  await persist();

  try {
    const result = await hostedImage(job.provider, key, job);
    await saveAsset(job, { ...result, kind: "image" });
  } catch (error) {
    job.status = "error";
    job.error = error.message;
    job.updatedAt = now();
    await persist();
  }
}

// Clearing history never touches a job InvokeAI is still working on.
export async function clearJobs() {
  const before = store.jobs.length;
  store.jobs = store.jobs.filter((job) => ["queued", "running"].includes(job.status));
  const cleared = before - store.jobs.length;
  if (cleared) await persist();
  return { cleared, remaining: store.jobs.length };
}

export async function cancelJob(jobId) {
  const job = findJob(jobId);
  if (!job) return false;
  if (job.itemId && ["queued", "running"].includes(job.status)) {
    try {
      await api(`/api/v1/queue/${QUEUE}/i/${encodeURIComponent(job.itemId)}/cancel`, { method: "PUT" });
    } catch {
      // The item may already be finished; still stop tracking it here.
    }
  }
  job.status = "error";
  job.error = "Cancelled.";
  job.updatedAt = now();
  watching.delete(job.id);
  await persist();
  return true;
}

export async function deleteAsset(assetId) {
  const asset = assetById(assetId);
  if (!asset) return false;
  store.assets = store.assets.filter((item) => item.id !== assetId);
  for (const job of store.jobs) if (job.assetId === assetId) job.assetId = "";
  await persist();
  try {
    await fs.unlink(path.join(MEDIA_DIR, asset.file));
  } catch {
    // Already gone on disk; the record is what matters.
  }
  return true;
}

// The Invoke process is independent of this app. When it is down we can start
// it detached with the same root this integration uses, so the model registry
// and outputs line up.
export async function startServer() {
  const status = await invokeStatus();
  if (status.reachable) return { started: false, already: true, url: status.url };
  const config = await resolveConfig();
  if (!config.binExists) {
    throw fail(
      400,
      `The InvokeAI command ${config.bin || DEFAULT_BIN} was not found. Set the full path to invokeai-web (for example <InvokeAI install>/.venv/Scripts/invokeai-web.exe on Windows) under Connection settings or in INVOKE_BIN, then press Start again.`
    );
  }
  // .cmd/.bat launchers need a shell on Windows; executables are spawned directly.
  const viaShell = process.platform === "win32" && /\.(cmd|bat)$/i.test(config.bin);
  const child = spawn(config.bin, ["--root", config.root], {
    detached: true,
    stdio: "ignore",
    windowsHide: true,
    shell: viaShell,
  });
  child.unref();
  return { started: true, url: base(), pid: child.pid, command: config.command, root: config.root };
}

/**
 * The local InvokeAI studio is optional. The hosted site makes images with
 * hosted services only, so its controls stay hidden unless an install is set
 * up on purpose (INVOKE_LOCAL_STUDIO=1) or configured through INVOKE_* values.
 */
function localStudioEnabled() {
  if (process.env.INVOKE_LOCAL_STUDIO === "1") return true;
  if (store.settings?.apiUrl) return true;
  return Boolean(unquote(process.env.INVOKE_API_URL) || unquote(process.env.INVOKE_BIN));
}

export async function library(token = "") {
  const status = await invokeStatus();
  const providers = {};
  for (const id of Object.keys(HOSTED_PROVIDERS)) {
    providers[id] = Boolean(await appKey(id, token));
  }
  const localStudio = localStudioEnabled();
  return {
    ...status,
    localStudio,
    // Without a local studio, keep install paths and command details off the wire.
    start: localStudio ? status.start : null,
    url: localStudio ? status.url : "",
    error: localStudio ? status.error : "",
    providers,
    jobs: store.jobs.slice(0, 12),
    assets: store.assets,
  };
}
