// Pinterest: official API v5 integration (boards, pins, analytics, keyword
// ideas) plus local drafts, AI pin copy and CSV round-tripping with Pin
// Inspector. The access token lives in .env and never reaches the browser.
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { DATA_DIR } from "./store.js";
import { getAsset, assetPath } from "./invoke.js";
import { chat } from "./ai.js";
import { notebookContext } from "./research.js";

const FILE = path.join(DATA_DIR, "pinterest.json");
const MAX_FIELD = 4000;
const MAX_RESEARCH = 300;
const INSPECTOR_PATH =
  process.env.PIN_INSPECTOR_PATH || "C:\\Program Files (x86)\\Pin Inspector 2\\PinInspector2.exe";

const now = () => new Date().toISOString();
const fail = (status, message) => Object.assign(new Error(message), { status });
const clip = (text = "", size = 6000) => (String(text).length > size ? `${String(text).slice(0, size)}…` : String(text));
const clean = (value, size = 500) => String(value == null ? "" : value).trim().slice(0, size);

const apiBase = () => (process.env.PINTEREST_API_BASE || "https://api.pinterest.com/v5").replace(/\/+$/, "");
const accessToken = () => String(process.env.PINTEREST_ACCESS_TOKEN || "").trim();

let store = { pins: [], research: [] };

let writeQueue = Promise.resolve();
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

export async function initPinterest() {
  try {
    const parsed = JSON.parse(await fs.readFile(FILE, "utf8"));
    store = {
      pins: Array.isArray(parsed?.pins) ? parsed.pins : [],
      research: Array.isArray(parsed?.research) ? parsed.research : [],
    };
  } catch {
    store = { pins: [], research: [] };
  }
}

/* --------------------------------------------------------------- API client */

async function apiFetch(route, { method = "GET", body } = {}) {
  const token = accessToken();
  if (!token) {
    throw fail(400, "No Pinterest token. Add PINTEREST_ACCESS_TOKEN to .env and restart the app.");
  }
  let response;
  try {
    response = await fetch(`${apiBase()}${route}`, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/json",
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20000),
    });
  } catch (error) {
    throw fail(502, `Could not reach Pinterest: ${error.name === "TimeoutError" ? "request timed out" : error.message}`);
  }
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text.slice(0, 300) };
  }
  if (!response.ok) {
    const message = data?.message || `Pinterest returned ${response.status}`;
    if (response.status === 401) {
      throw fail(
        401,
        `${message} The access token was rejected — it has probably expired or been revoked. Generate a new sandbox token and update PINTEREST_ACCESS_TOKEN in .env.`
      );
    }
    if (response.status === 403) {
      throw fail(403, `${message} This token is missing a scope this call needs (boards:read/write, pins:read/write).`);
    }
    if (response.status === 429) throw fail(429, "Pinterest rate limit reached. Try again in a minute.");
    throw fail(response.status === 404 ? 404 : 502, message);
  }
  return data;
}

/* --------------------------------------------------------------- connection */

let connectionCache = { at: 0, value: null };

export async function connectionStatus(force = false) {
  if (!accessToken()) {
    return {
      configured: false,
      ok: false,
      error: "No PINTEREST_ACCESS_TOKEN in .env — the workspace still saves drafts and exports CSV.",
      account: null,
    };
  }
  if (!force && connectionCache.value && Date.now() - connectionCache.at < 60000) return connectionCache.value;
  try {
    const account = await apiFetch("/user_account");
    const value = {
      configured: true,
      ok: true,
      error: "",
      account: {
        username: account?.username || "",
        name: account?.business_name || account?.username || "",
        accountType: account?.account_type || "",
        pinCount: account?.pin_count ?? null,
        boardCount: account?.board_count ?? null,
        followerCount: account?.follower_count ?? null,
        monthlyViews: account?.monthly_views ?? null,
      },
    };
    connectionCache = { at: Date.now(), value };
    return value;
  } catch (error) {
    const value = { configured: true, ok: false, error: error.message, account: null };
    connectionCache = { at: Date.now(), value };
    return value;
  }
}

let boardCache = { at: 0, items: [] };

export async function listBoards(force = false) {
  if (boardCache.items.length && !force && Date.now() - boardCache.at < 60000) return boardCache.items;
  const items = [];
  let bookmark = "";
  for (let page = 0; page < 3; page += 1) {
    const data = await apiFetch(`/boards?page_size=100${bookmark ? `&bookmark=${encodeURIComponent(bookmark)}` : ""}`);
    items.push(...(data?.items || []));
    bookmark = data?.bookmark || "";
    if (!bookmark) break;
  }
  const mapped = items.map((board) => ({
    id: String(board.id || ""),
    name: String(board.name || "Board"),
    description: String(board.description || ""),
    pinCount: Number(board.pin_count) || 0,
    privacy: String(board.privacy || ""),
  }));
  boardCache = { at: Date.now(), items: mapped };
  return mapped;
}

export async function createBoard({ name = "", description = "" } = {}) {
  const title = clean(name, 120);
  if (!title) throw fail(400, "Give the board a name.");
  const board = await apiFetch("/boards", {
    method: "POST",
    body: { name: title, description: clean(description, 500) },
  });
  boardCache = { at: 0, items: [] };
  return {
    id: String(board?.id || ""),
    name: String(board?.name || title),
    description: String(board?.description || ""),
    pinCount: Number(board?.pin_count) || 0,
    privacy: String(board?.privacy || ""),
  };
}

/* --------------------------------------------------------------- workspace */

export async function inspectorStatus() {
  const exists = await fs
    .access(INSPECTOR_PATH)
    .then(() => true)
    .catch(() => false);
  return { path: INSPECTOR_PATH, exists };
}

export async function listPinterest() {
  const connection = await connectionStatus();
  let boards = [];
  let boardsError = "";
  if (connection.ok) {
    try {
      boards = await listBoards();
    } catch (error) {
      boardsError = error.message;
    }
  }
  return {
    pins: [...store.pins].sort((a, b) =>
      String(a.scheduledAt || a.createdAt || "").localeCompare(String(b.scheduledAt || b.createdAt || ""))
    ),
    research: store.research,
    boards: [...new Set(store.pins.map((pin) => pin.board).filter(Boolean))].sort(),
    pinterestBoards: boards,
    boardsError,
    connection,
    inspector: await inspectorStatus(),
  };
}

const pinFields = (body = {}) => {
  const keywords = Array.isArray(body.keywords)
    ? body.keywords
    : String(body.keywords || "")
        .split(",")
        .map((word) => word.trim());
  return {
    title: clean(body.title, 200),
    description: clean(body.description, MAX_FIELD),
    link: clean(body.link, 1000),
    board: clean(body.board, 120),
    boardId: clean(body.boardId, 40),
    imageUrl: clean(body.imageUrl, 1000),
    imageAssetId: clean(body.imageAssetId, 80),
    altText: clean(body.altText, 500),
    keywords: [...new Set(keywords.map((word) => clean(word, 60)).filter(Boolean))].slice(0, 15),
    scheduledAt: clean(body.scheduledAt, 40),
    notes: clean(body.notes, 1000),
  };
};

const normaliseStatus = (value, scheduledAt) =>
  ["idea", "scheduled", "published"].includes(value) ? value : scheduledAt ? "scheduled" : "idea";

export async function createPin(body = {}) {
  const fields = pinFields(body);
  if (!fields.title) throw fail(400, "Give the pin a title.");
  const pin = {
    id: crypto.randomUUID(),
    ...fields,
    status: normaliseStatus(body.status, fields.scheduledAt),
    remoteId: "",
    publishedAt: "",
    lastError: "",
    createdAt: now(),
    updatedAt: now(),
  };
  store.pins.unshift(pin);
  await persist();
  return pin;
}

export async function updatePin(pinId, body = {}) {
  const pin = store.pins.find((item) => item.id === pinId);
  if (!pin) throw fail(404, "Pin not found.");
  Object.assign(pin, pinFields({ ...pin, ...body }));
  if (body.status !== undefined) pin.status = normaliseStatus(body.status, pin.scheduledAt);
  pin.updatedAt = now();
  await persist();
  return pin;
}

export async function deletePin(pinId, { remote = true } = {}) {
  const pin = store.pins.find((item) => item.id === pinId);
  if (!pin) return false;
  if (remote && pin.remoteId) {
    try {
      await apiFetch(`/pins/${encodeURIComponent(pin.remoteId)}`, { method: "DELETE" });
    } catch (error) {
      // A pin already gone from Pinterest should still be removable locally.
      if (error.status !== 404) throw error;
    }
  }
  store.pins = store.pins.filter((item) => item.id !== pinId);
  await persist();
  return true;
}

// A pin can use a public image URL or an image this app generated. Generated
// images are uploaded inline (image_base64) so they do not need a public host.
async function pinMediaSource(pin) {
  if (/^https?:\/\//i.test(pin.imageUrl || "")) {
    return { source_type: "image_url", url: pin.imageUrl };
  }
  const asset = pin.imageAssetId ? getAsset(pin.imageAssetId) : null;
  if (!asset) {
    throw fail(
      400,
      pin.imageUrl
        ? "That image lives on this machine. Generate it from Invoke (or paste a public URL) so Pinterest can receive the file."
        : "Pinterest needs an image — generate one from Invoke or paste a public image URL."
    );
  }
  let bytes;
  try {
    bytes = await fs.readFile(assetPath(asset));
  } catch {
    throw fail(400, "That generated image is no longer on disk. Generate it again.");
  }
  if (bytes.length > 12 * 1024 * 1024) {
    throw fail(400, "Pinterest accepts images up to about 20 MB; this one is larger.");
  }
  return {
    source_type: "image_base64",
    content_type: String(asset.file).toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg",
    data: bytes.toString("base64"),
  };
}

export async function attachPinImage(pinId, { assetId = "", url = "" } = {}) {
  const pin = store.pins.find((item) => item.id === pinId);
  if (!pin) return null;
  pin.imageAssetId = clean(assetId, 80);
  pin.imageUrl = clean(url, 1000);
  pin.updatedAt = now();
  await persist();
  return pin;
}

export async function publishPin(pinId, { boardId = "" } = {}) {
  const pin = store.pins.find((item) => item.id === pinId);
  if (!pin) throw fail(404, "Pin not found.");
  if (pin.remoteId) throw fail(400, "That pin is already on Pinterest.");
  const target = clean(boardId, 40) || pin.boardId;
  if (!target) throw fail(400, "Pick a Pinterest board to publish to.");
  const mediaSource = await pinMediaSource(pin);

  const created = await apiFetch("/pins", {
    method: "POST",
    body: {
      board_id: target,
      title: pin.title.slice(0, 100),
      description: pin.description.slice(0, 800),
      ...(pin.link ? { link: pin.link.slice(0, 2048) } : {}),
      ...(pin.altText ? { alt_text: pin.altText.slice(0, 500) } : {}),
      media_source: mediaSource,
    },
  });
  pin.remoteId = String(created?.id || "");
  pin.boardId = target;
  pin.publishedAt = now();
  pin.status = "published";
  pin.lastError = "";
  pin.updatedAt = now();
  await persist();
  return pin;
}

export async function pinAnalytics(pinId) {
  const pin = store.pins.find((item) => item.id === pinId);
  if (!pin) throw fail(404, "Pin not found.");
  if (!pin.remoteId) throw fail(400, "Publish the pin before asking for analytics.");
  const end = new Date();
  const start = new Date(end.getTime() - 29 * 86400000);
  const date = (value) => value.toISOString().slice(0, 10);
  const data = await apiFetch(
    `/pins/${encodeURIComponent(pin.remoteId)}/analytics?start_date=${date(start)}&end_date=${date(
      end
    )}&metric_types=IMPRESSION,SAVE,CLICK,OUTBOUND_CLICK,PIN_CLICK`
  );
  const all = data?.all || data || {};
  return {
    pinId,
    remoteId: pin.remoteId,
    start: date(start),
    end: date(end),
    summary: all.summary_metrics || {},
    days: Array.isArray(all.daily_metrics) ? all.daily_metrics.length : 0,
    url: `https://www.pinterest.com/pin/${pin.remoteId}/`,
  };
}

/* ------------------------------------------------------------- keyword ideas */

export async function pinKeywords(query = "") {
  const term = clean(query, 120);
  if (!term) throw fail(400, "Type a topic to get Pinterest keyword ideas.");
  const items = [];
  let lastError = null;
  for (const route of [
    `/terms/suggested?term=${encodeURIComponent(term)}`,
    `/terms/related?term=${encodeURIComponent(term)}&limit=25`,
  ]) {
    try {
      const data = await apiFetch(route);
      const rows = Array.isArray(data) ? data : data?.items || [];
      for (const row of rows) {
        const keyword = typeof row === "string" ? row : String(row?.term || row?.keyword || row?.name || "").trim();
        if (keyword) items.push({ keyword, source: route.includes("related") ? "Related" : "Suggested" });
      }
    } catch (error) {
      lastError = error;
    }
  }
  const seen = new Set();
  const unique = items.filter((item) => {
    const key = item.keyword.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (!unique.length) {
    if (lastError) throw lastError;
    throw fail(502, "Pinterest returned no keyword ideas for that term.");
  }
  return { term, items: unique.slice(0, 60) };
}

/* --------------------------------------------------------------------- copy */

export async function generatePinCopy({ topic = "", link = "", keywords = [], notebookId = "", tone = "", model = "" } = {}) {
  const subject = clean(topic, 200);
  const terms = (Array.isArray(keywords) ? keywords : String(keywords || "").split(","))
    .map((word) => clean(word, 60))
    .filter(Boolean)
    .slice(0, 12);
  if (!subject && !terms.length) throw fail(400, "Give the pin a topic or a keyword first.");

  let background = "";
  if (notebookId) {
    try {
      background = clip((await notebookContext(notebookId)).text, 6000);
    } catch {
      background = "";
    }
  }

  const raw = await chat({
    model: model || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
    messages: [
      {
        role: "system",
        content:
          "You write Pinterest pins that rank in Pinterest search. Reply with JSON only: " +
          '{"title":"...","description":"...","keywords":["..."]}. Never invent facts, prices or numbers; ' +
          "use only the background when one is supplied.",
      },
      {
        role: "user",
        content:
          `TOPIC: ${subject || terms[0]}\n` +
          `LINK: ${link || "(none yet)"}\n` +
          `TARGET KEYWORDS: ${terms.join(", ") || "(none)"}\n` +
          `TONE: ${clean(tone, 60) || "warm, practical, search-friendly"}\n` +
          (background ? `\nBACKGROUND:\n${background}\n` : "") +
          "\nRules: title under 90 characters with the main keyword near the front; description 200-450 characters " +
          "in natural sentences that repeat 3-5 target keywords without stuffing; no hashtag spam.",
      },
    ],
    temperature: 0.55,
    numPredict: 500,
    numCtx: 6144,
  });

  let parsed = {};
  const match = String(raw).match(/\{[\s\S]*\}/);
  if (match) {
    try {
      parsed = JSON.parse(match[0]);
    } catch {
      parsed = {};
    }
  }
  return {
    title: clean(parsed.title || "", 200),
    description: clean(parsed.description || "", 1200),
    keywords: (Array.isArray(parsed.keywords) ? parsed.keywords : [])
      .map((word) => clean(word, 60))
      .filter(Boolean)
      .slice(0, 10),
    text: parsed.title || parsed.description ? "" : String(raw).slice(0, 2000),
  };
}

/* ---------------------------------------------------------------------- CSV */

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  const input = String(text || "").replace(/\r\n?/g, "\n").replace(/^\uFEFF/, "");
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => String(cell).trim()));
}

const HEADER_FIELDS = [
  ["keyword", /^(keyword|keywords|query|search term|keyword phrase|annotation|annotations|tag|tags)$/i],
  ["title", /^(title|pin title|name|headline)$/i],
  ["description", /^(description|caption|annotation text|pin description|text)$/i],
  ["link", /^(link|url|destination|website|source|pin url)$/i],
  ["board", /^(board|board name)$/i],
  ["imageUrl", /^(image|image url|media|media url|thumbnail|thumbnail url|photo|pin image)$/i],
  ["scheduledAt", /^(date|publish date|publish date \(utc\)|scheduled|schedule|time|created at)$/i],
  ["saves", /^(saves|save count|repins|repin count|reactions|clicks|impressions)$/i],
];

const fieldFor = (header) => HEADER_FIELDS.find(([, pattern]) => pattern.test(String(header).trim()))?.[0] || "";
const csvCell = (value) => `"${String(value == null ? "" : value).replace(/"/g, '""')}"`;

export async function importCsv(text = "") {
  const rows = parseCsv(text);
  if (rows.length < 2) throw fail(400, "That CSV needs a header row and at least one data row.");
  const headers = rows[0].map((header) => String(header).trim());
  const mapped = headers.map(fieldFor);
  if (!mapped.some(Boolean)) {
    throw fail(400, "No recognisable columns. Expected headers like keyword, title, description, link, board or date.");
  }

  let pinsAdded = 0;
  let skipped = 0;
  const keywords = [];
  const seenPins = new Set(store.pins.map((pin) => `${pin.title.toLowerCase()}|${pin.link.toLowerCase()}`));

  for (const row of rows.slice(1, 501)) {
    const record = {};
    row.forEach((cell, index) => {
      const field = mapped[index];
      if (field) record[field] = String(cell).trim();
    });
    const title = record.title || "";
    const link = record.link || "";
    const keyword = record.keyword || "";

    if (title && !keyword) {
      const key = `${title.toLowerCase()}|${link.toLowerCase()}`;
      if (seenPins.has(key)) {
        skipped += 1;
      } else {
        seenPins.add(key);
        store.pins.unshift({
          id: crypto.randomUUID(),
          title: clean(title, 200),
          description: clean(record.description, MAX_FIELD),
          link: clean(link, 1000),
          board: clean(record.board, 120),
          boardId: "",
          imageUrl: clean(record.imageUrl, 1000),
          altText: "",
          keywords: [],
          scheduledAt: clean(record.scheduledAt, 40),
          status: "idea",
          notes: clean(record.saves ? `Imported metric: ${record.saves}` : "", 1000),
          remoteId: "",
          publishedAt: "",
          lastError: "",
          createdAt: now(),
          updatedAt: now(),
        });
        pinsAdded += 1;
      }
    }
    if (keyword) keywords.push(keyword);
  }

  const seenKeywords = new Set(store.research.map((item) => item.keyword.toLowerCase()));
  let keywordsAdded = 0;
  for (const keyword of keywords) {
    const key = keyword.toLowerCase();
    if (seenKeywords.has(key)) continue;
    seenKeywords.add(key);
    store.research.unshift({
      id: crypto.randomUUID(),
      keyword: clean(keyword, 120),
      source: "Pin Inspector import",
      createdAt: now(),
    });
    keywordsAdded += 1;
  }
  store.research = store.research.slice(0, MAX_RESEARCH);
  await persist();
  return { pinsAdded, keywordsAdded, skipped };
}

export function pinsCsv(pins = []) {
  const header = ["Title", "Description", "Link", "Board", "Publish date (UTC)", "Media URL", "Alt text", "Board section", "Note"];
  const formatDate = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toISOString().slice(0, 16).replace("T", " ");
  };
  const rows = pins.map((pin) => [
    pin.title,
    pin.description,
    pin.link,
    pin.board,
    formatDate(pin.scheduledAt) || formatDate(pin.createdAt),
    pin.imageUrl,
    pin.altText || "",
    "",
    (pin.keywords || []).join(", "),
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
}

export async function clearResearch() {
  store.research = [];
  await persist();
  return true;
}

export function researchCsv() {
  const header = ["Keyword", "Source", "Added"];
  const rows = store.research.map((item) => [item.keyword, item.source, item.createdAt]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
}

/* ---------------------------------------------------------------- inspector */

export async function launchInspector() {
  const status = await inspectorStatus();
  if (!status.exists) {
    throw fail(400, `Pin Inspector was not found at ${INSPECTOR_PATH}. Set PIN_INSPECTOR_PATH if it moved.`);
  }
  const child = spawn(INSPECTOR_PATH, [], { detached: true, stdio: "ignore" });
  child.unref();
  return { launched: true, path: INSPECTOR_PATH };
}
