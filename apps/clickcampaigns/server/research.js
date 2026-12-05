// Research notebooks: gather sources (searched, linked or pasted), keep their
// text next to the app, and turn them into a brief a campaign or a book can use.
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import dns from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";
import { DATA_DIR, id } from "./store.js";
import { chat } from "./ai.js";

const FILE = path.join(DATA_DIR, "research.json");
const SOURCE_DIR = path.join(DATA_DIR, "research");
const MAX_SOURCE = 200000;
const MAX_BRIEF = 60000;
const MAX_NOTE = 40000;
const USER_AGENT = "ClickCampaignsLocalResearch/1.0 (+local app)";

let notebooks = [];

const now = () => new Date().toISOString();
const fail = (status, message) => Object.assign(new Error(message), { status });
const clip = (text = "", n = 8000) => (String(text).length > n ? `${String(text).slice(0, n)}…` : String(text));

const sourceDir = (notebookId) => path.join(SOURCE_DIR, String(notebookId).replace(/[^a-zA-Z0-9-]/g, ""));

// Writes are queued: toggling several sources at once fires several saves, and
// they must not race over the same temp file.
let writeQueue = Promise.resolve();

function persist() {
  const run = writeQueue.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmp = `${FILE}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(notebooks, null, 2), "utf8");
    await fs.rename(tmp, FILE);
  });
  writeQueue = run.catch(() => {});
  return run;
}

export async function initResearch() {
  try {
    const parsed = JSON.parse(await fs.readFile(FILE, "utf8"));
    notebooks = Array.isArray(parsed) ? parsed : [];
  } catch {
    notebooks = [];
  }
}

const summary = (notebook) => ({
  id: notebook.id,
  title: notebook.title,
  description: notebook.description,
  createdAt: notebook.createdAt,
  updatedAt: notebook.updatedAt,
  sourceCount: notebook.sources.length,
  noteCount: (notebook.notes || []).length,
  briefChars: String(notebook.brief || "").length,
  briefUpdatedAt: notebook.briefUpdatedAt || null,
});

const detail = (notebook) => ({
  ...summary(notebook),
  sources: notebook.sources,
  brief: notebook.brief || "",
  chat: notebook.chat || [],
  notes: notebook.notes || [],
});

export async function listNotebooks() {
  return [...notebooks]
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .map(summary);
}

export function getNotebook(notebookId) {
  return notebooks.find((notebook) => notebook.id === notebookId) || null;
}

export async function readNotebook(notebookId) {
  const notebook = getNotebook(notebookId);
  return notebook ? detail(notebook) : null;
}

export async function createNotebook({ title = "", description = "" } = {}) {
  const name = String(title || "").trim().slice(0, 160);
  if (!name) throw fail(400, "Give this notebook a title.");
  const notebook = {
    id: id(),
    title: name,
    description: String(description || "").trim().slice(0, 600),
    sources: [],
    chat: [],
    notes: [],
    brief: "",
    briefUpdatedAt: null,
    createdAt: now(),
    updatedAt: now(),
  };
  notebooks.push(notebook);
  await persist();
  return detail(notebook);
}

export async function updateNotebook(notebookId, body = {}) {
  const notebook = getNotebook(notebookId);
  if (!notebook) throw fail(404, "Notebook not found.");
  if ("title" in body) {
    const title = String(body.title || "").trim().slice(0, 160);
    if (!title) throw fail(400, "Give this notebook a title.");
    notebook.title = title;
  }
  if ("description" in body) notebook.description = String(body.description || "").trim().slice(0, 600);
  if ("brief" in body) {
    notebook.brief = String(body.brief || "").slice(0, MAX_BRIEF);
    notebook.briefUpdatedAt = now();
  }
  notebook.updatedAt = now();
  await persist();
  return detail(notebook);
}

export async function deleteNotebook(notebookId) {
  const index = notebooks.findIndex((notebook) => notebook.id === notebookId);
  if (index === -1) return false;
  notebooks.splice(index, 1);
  await persist();
  await fs.rm(sourceDir(notebookId), { recursive: true, force: true });
  return true;
}

/* ------------------------------------------------------------------ sources */

export async function addSource(notebookId, { title = "", text = "", kind = "text", url = "" } = {}) {
  const notebook = getNotebook(notebookId);
  if (!notebook) throw fail(404, "Notebook not found.");
  const content = String(text || "").trim();
  if (!content) throw fail(400, "That source has no readable text.");
  if (content.length < 40) throw fail(400, "Add a little more text — under 40 characters is not a usable source.");
  const limited = content.slice(0, MAX_SOURCE);
  const source = {
    id: crypto.randomUUID(),
    title: String(title || url || "Untitled source").trim().slice(0, 200) || "Untitled source",
    kind: ["text", "url", "wikipedia", "book", "reddit"].includes(kind) ? kind : "text",
    url: String(url || "").slice(0, 2000),
    included: true,
    chars: limited.length,
    words: limited.split(/\s+/).filter(Boolean).length,
    chunks: Math.max(1, Math.ceil(limited.length / 1400)),
    excerpt: limited.replace(/\s+/g, " ").trim().slice(0, 240),
    addedAt: now(),
  };
  const dir = sourceDir(notebookId);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, `${source.id}.txt`), limited, "utf8");
  notebook.sources.push(source);
  notebook.updatedAt = now();
  await persist();
  return source;
}

async function sourceText(notebookId, sourceId) {
  return fs.readFile(path.join(sourceDir(notebookId), `${path.basename(sourceId)}.txt`), "utf8");
}

export async function readSource(notebookId, sourceId) {
  const notebook = getNotebook(notebookId);
  if (!notebook) throw fail(404, "Notebook not found.");
  const source = notebook.sources.find((item) => item.id === sourceId);
  if (!source) throw fail(404, "Source not found.");
  try {
    return { ...source, text: await sourceText(notebookId, sourceId) };
  } catch {
    throw fail(404, "That source's text is no longer on disk.");
  }
}

export async function removeSource(notebookId, sourceId) {
  const notebook = getNotebook(notebookId);
  if (!notebook) throw fail(404, "Notebook not found.");
  const before = notebook.sources.length;
  notebook.sources = notebook.sources.filter((source) => source.id !== sourceId);
  if (notebook.sources.length === before) return false;
  notebook.updatedAt = now();
  await persist();
  await fs.rm(path.join(sourceDir(notebookId), `${path.basename(sourceId)}.txt`), { force: true });
  return true;
}

// Sources can be switched off without deleting them: only checked sources feed
// the brief and the campaign context.
export async function setSourceIncluded(notebookId, sourceId, included = true) {
  const notebook = getNotebook(notebookId);
  if (!notebook) throw fail(404, "Notebook not found.");
  const source = notebook.sources.find((item) => item.id === sourceId);
  if (!source) throw fail(404, "Source not found.");
  source.included = included !== false;
  notebook.updatedAt = now();
  await persist();
  return source;
}

/* ------------------------------------------------------------- web fetching */

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decodeEntities = (value) =>
  value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code) => {
    if (code.startsWith("#x") || code.startsWith("#X")) return String.fromCharCode(parseInt(code.slice(2), 16));
    if (code.startsWith("#")) return String.fromCharCode(Number(code.slice(1)));
    return ENTITIES[code.toLowerCase()] ?? match;
  });

const MAX_DOWNLOAD = 3000000;
const MAX_REDIRECTS = 5;
const FETCH_TIMEOUT = 15000;
const MAX_RESOLVED_ADDRESSES = 8;
const REDIRECT_CODES = new Set([301, 302, 303, 307, 308]);
const TEXT_TYPES = /text\/html|text\/plain|application\/(xhtml|xml)|text\/xml/i;

const bareHost = (host = "") => String(host).replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();

const blockedHostname = (host = "") => {
  const name = bareHost(host);
  return (
    !name ||
    name === "localhost" ||
    name.endsWith(".localhost") ||
    name.endsWith(".local") ||
    name.endsWith(".localdomain") ||
    name.endsWith(".internal") ||
    name.endsWith(".home.arpa") ||
    name.endsWith(".lan") ||
    name.endsWith(".invalid") ||
    name.endsWith(".test")
  );
};

function isPublicIpv4(address) {
  const parts = String(address).split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127) return false; // this-network, private, loopback
  if (a === 100 && b >= 64 && b <= 127) return false; // carrier-grade NAT
  if (a === 169 && b === 254) return false; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return false; // private
  if (a === 192 && b === 168) return false; // private
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return false; // special purpose, TEST-NET-1
  if (a === 192 && b === 88 && c === 99) return false; // 6to4 relay anycast
  if (a === 198 && (b === 18 || b === 19)) return false; // benchmarking
  if (a === 198 && b === 51 && c === 100) return false; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return false; // TEST-NET-3
  if (a >= 224) return false; // multicast, reserved, broadcast
  return true;
}

function ipv6Groups(address) {
  let value = String(address).toLowerCase().split("%")[0];
  if (!net.isIPv6(value)) return null;
  if (value.includes(".")) {
    const tail = value.slice(value.lastIndexOf(":") + 1);
    const octets = tail.split(".").map(Number);
    if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
    value = `${value.slice(0, value.lastIndexOf(":"))}:${((octets[0] << 8) | octets[1]).toString(16)}:${(
      (octets[2] << 8) |
      octets[3]
    ).toString(16)}`;
  }
  const halves = value.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - tail.length;
  if (!halves.length || (halves.length === 1 && missing !== 0) || missing < 0) return null;
  const groups = [...head, ...Array(missing).fill("0"), ...tail].map((group) => parseInt(group, 16));
  return groups.length === 8 && groups.every((group) => Number.isInteger(group) && group >= 0 && group <= 0xffff)
    ? groups
    : null;
}

function isPublicIpv6(address) {
  const groups = ipv6Groups(address);
  if (!groups) return false;
  const zeros = (list) => list.every((group) => group === 0);
  if (zeros(groups)) return false; // ::
  if (zeros(groups.slice(0, 7)) && groups[7] === 1) return false; // ::1
  if (zeros(groups.slice(0, 5)) && groups[5] === 0xffff) {
    return isPublicIpv4(`${groups[6] >> 8}.${groups[6] & 255}.${groups[7] >> 8}.${groups[7] & 255}`);
  }
  if ((groups[0] & 0xe000) !== 0x2000) return false; // only global unicast 2000::/3
  if (groups[0] === 0x2001 && groups[1] === 0x0db8) return false; // documentation
  if (groups[0] === 0x2001 && groups[1] === 0x0000) return false; // Teredo
  if (groups[0] === 0x2002) return false; // 6to4
  if (groups[0] === 0x2001 && groups[1] === 0x0002 && groups[2] === 0) return false; // benchmarking
  if (groups[0] === 0x2001 && ((groups[1] & 0xfff0) === 0x0010 || (groups[1] & 0xfff0) === 0x0020)) return false; // ORCHID
  if (groups[0] === 0x3fff && (groups[1] & 0xf000) === 0) return false; // documentation
  return true;
}

export function isPublicIp(address) {
  const host = bareHost(address);
  const version = net.isIP(host);
  if (version === 4) return isPublicIpv4(host);
  if (version === 6) return isPublicIpv6(host);
  return false;
}

function parseImportUrl(raw) {
  let url;
  try {
    url = new URL(String(raw || "").trim());
  } catch {
    throw fail(400, "Enter a full http(s) URL.");
  }
  if (!/^https?:$/.test(url.protocol)) throw fail(400, "Only http and https links can be imported.");
  if (url.username || url.password) throw fail(400, "Links with a username or password cannot be imported.");
  if (String(url.hostname).includes("%")) throw fail(400, "That link's host is not valid.");
  if (blockedHostname(url.hostname)) {
    throw fail(400, "That looks like a local or private address — import a public web page instead.");
  }
  return url;
}

async function resolvePublicHost(rawHost) {
  const host = bareHost(rawHost);
  if (blockedHostname(host)) {
    throw fail(400, "That looks like a local or private address — import a public web page instead.");
  }
  const literal = net.isIP(host);
  if (literal) {
    if (!isPublicIp(host)) {
      throw fail(400, "That looks like a local or private address — import a public web page instead.");
    }
    return { address: host, family: literal };
  }
  let records;
  try {
    records = await dns.lookup(host, { all: true, verbatim: true });
  } catch {
    throw fail(400, `Could not resolve ${host}. Check the link.`);
  }
  if (!Array.isArray(records) || !records.length) throw fail(400, `Could not resolve ${host}. Check the link.`);
  records = records.slice(0, MAX_RESOLVED_ADDRESSES);
  // A name that returns even one internal address is refused outright: the
  // pinned lookup must never have a private fallback to rebind onto.
  if (records.some((record) => !isPublicIp(record.address))) {
    throw fail(400, "That hostname resolves to a local or private address — import a public web page instead.");
  }
  return { address: records[0].address, family: records[0].family };
}

function readCapped(stream, cap) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let settled = false;
    const finish = (error, truncated = false) => {
      if (settled) return;
      settled = true;
      stream.removeListener("data", onData);
      if (error) reject(error);
      else resolve({ buffer: Buffer.concat(chunks), truncated });
    };
    const onData = (chunk) => {
      const remaining = cap - size;
      if (chunk.length >= remaining) {
        if (remaining > 0) {
          chunks.push(chunk.subarray(0, remaining));
          size = cap;
        }
        // Stop pulling bytes off the network the moment the cap is reached.
        stream.destroy();
        finish(null, true);
        return;
      }
      chunks.push(chunk);
      size += chunk.length;
    };
    stream.on("data", onData);
    stream.on("end", () => finish(null, false));
    stream.on("error", (error) => finish(error));
    stream.on("close", () => finish(null, size >= cap));
  });
}

function decodedBody(response, encoding) {
  const value = String(encoding || "").toLowerCase().split(",")[0].trim();
  if (!value || value === "identity") return response;
  if (value === "gzip" || value === "x-gzip") return response.pipe(zlib.createGunzip());
  if (value === "deflate") return response.pipe(zlib.createInflate());
  if (value === "br") return response.pipe(zlib.createBrotliDecompress());
  throw fail(400, "That page used an unsupported compression format. Paste the text instead.");
}

function requestPage(url, pinned, timeoutMs) {
  return new Promise((resolve, reject) => {
    const secure = url.protocol === "https:";
    const host = bareHost(url.hostname);
    const options = {
      method: "GET",
      hostname: host,
      port: url.port || undefined,
      path: `${url.pathname}${url.search}`,
      agent: false,
      signal: AbortSignal.timeout(Math.max(1, timeoutMs)),
      headers: {
        "user-agent": USER_AGENT,
        accept: "text/html,text/plain;q=0.9,*/*;q=0.5",
        "accept-encoding": "identity",
      },
      // Resolve through the exact address already validated above so a second
      // DNS answer cannot swap in an internal host between check and connect.
      lookup: (_name, lookupOptions, callback) => {
        if (lookupOptions && lookupOptions.all) {
          callback(null, [{ address: pinned.address, family: pinned.family }]);
        } else {
          callback(null, pinned.address, pinned.family);
        }
      },
    };
    if (secure && !net.isIP(host)) options.servername = host;
    let request;
    try {
      request = (secure ? https : http).request(options, (response) => {
        const status = response.statusCode || 0;
        const type = String(response.headers["content-type"] || "");
        const location = response.headers.location || "";
        if (REDIRECT_CODES.has(status)) {
          response.destroy();
          resolve({ status, type, location, url, buffer: null, truncated: false });
          return;
        }
        if (status < 200 || status >= 300) {
          response.destroy();
          resolve({ status, type, location: "", url, buffer: null, truncated: false });
          return;
        }
        if (!TEXT_TYPES.test(type)) {
          response.destroy();
          reject(fail(400, "That link is not a readable text page. Paste the text instead."));
          return;
        }
        let stream;
        try {
          stream = decodedBody(response, response.headers["content-encoding"]);
        } catch (error) {
          response.destroy();
          reject(error);
          return;
        }
        readCapped(stream, MAX_DOWNLOAD)
          .then(({ buffer, truncated }) => {
            // The cap stops the decoded stream; close the socket too when the
            // body was compressed and the decoder was a separate stream.
            if (truncated) response.destroy();
            resolve({ status, type, location: "", url, buffer, truncated });
          })
          .catch((error) => reject(fail(400, `Could not read that page: ${error.message || error}`)));
      });
    } catch (error) {
      reject(fail(400, `Could not fetch that page: ${error.message || error}`));
      return;
    }
    request.setTimeout(Math.max(1, timeoutMs), () => {
      request.destroy(fail(400, "That page took too long to respond."));
    });
    request.on("error", (error) => {
      if (error.status) return reject(error);
      if (error.name === "TimeoutError" || error.name === "AbortError") {
        return reject(fail(400, "That page took too long to respond."));
      }
      reject(fail(400, `Could not fetch that page: ${error.message || error}`));
    });
    request.end();
  });
}

export async function fetchPublicPage(rawUrl) {
  let url = parseImportUrl(rawUrl);
  const started = Date.now();
  let redirects = 0;
  for (;;) {
    const pinned = await resolvePublicHost(url.hostname);
    const remaining = FETCH_TIMEOUT - (Date.now() - started);
    if (remaining <= 0) throw fail(400, "That page took too long to respond.");
    const page = await requestPage(url, pinned, remaining);
    if (REDIRECT_CODES.has(page.status)) {
      redirects += 1;
      if (redirects > MAX_REDIRECTS) throw fail(400, "That link redirected too many times.");
      if (!page.location) throw fail(400, `That page redirected without a destination (${page.status}).`);
      let next;
      try {
        next = new URL(page.location, url);
      } catch {
        throw fail(400, "That page redirected to an invalid address.");
      }
      if (!/^https?:$/.test(next.protocol)) throw fail(400, "That redirect left http(s).");
      // Every hop is re-parsed and, at the top of the loop, re-resolved and
      // re-validated before its own pinned connection is opened.
      url = parseImportUrl(next.href);
      continue;
    }
    if (page.status < 200 || page.status >= 300) throw fail(400, `That page returned ${page.status}.`);
    return page;
  }
}

function htmlToText(html) {
  return decodeEntities(
    String(html || "")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h[1-6]|tr|section|article|header|footer|blockquote|pre)>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const pageTitle = (html, fallback) => {
  const match = String(html).match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = match ? decodeEntities(match[1]).replace(/\s+/g, " ").trim() : "";
  return title.slice(0, 200) || fallback;
};

export async function importUrl(notebookId, rawUrl) {
  if (!getNotebook(notebookId)) throw fail(404, "Notebook not found.");
  const page = await fetchPublicPage(rawUrl);
  const raw = page.buffer.toString("utf8");
  const text = /text\/plain/i.test(page.type) ? raw.trim() : htmlToText(raw);
  if (text.length < 200) throw fail(400, "That page had almost no readable text. Paste the text instead.");
  return addSource(notebookId, {
    title: pageTitle(raw, bareHost(page.url.hostname).replace(/^www\./, "")),
    text,
    kind: "url",
    url: page.url.href,
  });
}

/* ------------------------------------------------------------ topic search */

// A topic like "grumpy billionaire romance" is a phrase a person would type, not
// a phrase an encyclopedia indexes well: Wikipedia's own ranking answers it with
// Tulsa King and Superman. So a topic is not sent to full-text search as-is.
//
// When the topic names a genre, its background comes from that genre's Wikipedia
// categories ("Romance genres", "Romance novels"), which only contain articles
// about the genre and its subgenres. Everything else uses strict searches where
// a result must carry the topic's own words in its title.

const SEARCH_PLAN_TIMEOUT = 9000;
const MAX_ARTICLES = 5;
const MAX_BOOKS = 8;

const SEARCH_STOPWORDS = new Set([
  "the", "and", "for", "with", "about", "into", "from", "that", "this", "your", "you",
  "are", "was", "how", "what", "why", "when", "best", "top", "new", "guide", "tips",
  "fiction", "novel", "novels", "books", "book", "stories", "writing",
]);

// Multi-word genres first so "science fiction" wins over "science".
const GENRES = [
  "science fiction", "romantasy", "romance", "erotica", "fantasy", "mystery", "thriller",
  "horror", "suspense", "western", "historical", "paranormal", "dystopian", "literary",
  "young adult", "crime", "comedy", "satire", "memoir", "biography",
];

const detectGenre = (term) => {
  const lower = ` ${String(term || "").toLowerCase()} `;
  return GENRES.find((genre) => lower.includes(` ${genre} `)) || "";
};

const topicWords = (topic) =>
  String(topic || "")
    .toLowerCase()
    .split(/[^a-z0-9'-]+/)
    .map((word) => word.replace(/^[-']+|[-']+$/g, ""))
    .filter((word) => word.length >= 3 && !SEARCH_STOPWORDS.has(word))
    .slice(0, 10);

// Wikipedia's API rejects bursts, so searches run one at a time, respect
// Retry-After, and keep answers for a few minutes.
const wikiCache = new Map();
const WIKI_CACHE_MS = 10 * 60 * 1000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function wikiSearchOnce(query) {
  try {
    const url = new URL("https://en.wikipedia.org/w/api.php");
    url.search = new URLSearchParams({
      action: "query",
      list: "search",
      srsearch: query,
      srlimit: "6",
      format: "json",
      origin: "*",
    }).toString();
    const response = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { "user-agent": USER_AGENT } });
    if (!response.ok) {
      return { results: null, status: response.status, retryAfter: Number(response.headers.get("retry-after")) || 0 };
    }
    const data = await response.json();
    return {
      results: (data?.query?.search || []).map((item) => ({
        pageid: item.pageid,
        title: item.title,
        snippet: htmlToText(item.snippet || "").slice(0, 220),
      })),
      status: 200,
      retryAfter: 0,
    };
  } catch {
    return { results: null, status: 0, retryAfter: 0 };
  }
}

async function wikiSearch(query) {
  const hit = wikiCache.get(query);
  if (hit && Date.now() - hit.at < WIKI_CACHE_MS) return hit.results;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const result = await wikiSearchOnce(query);
    if (result.results) {
      if (wikiCache.size > 200) wikiCache.clear();
      wikiCache.set(query, { at: Date.now(), results: result.results });
      return result.results;
    }
    if (result.status !== 429) break;
    await sleep(Math.min(result.retryAfter || 1200, 4000));
  }
  return [];
}

const articleScore = (article, words) => {
  const title = String(article.title || "").toLowerCase();
  const text = `${title} ${String(article.snippet || "").toLowerCase()}`;
  return words.reduce((score, word) => score + (title.includes(word) ? 3 : text.includes(word) ? 1 : 0), 0);
};

// A search result is only shown when it shares at least two of the topic's own
// words, or when the topic appears in its title. That is what keeps "Software as
// a service" for a SaaS topic and drops unrelated articles whose text happens to
// contain one word.
const isOnTopic = (article, words) => {
  const title = String(article.title || "").toLowerCase();
  const text = `${title} ${String(article.snippet || "").toLowerCase()}`;
  if (words.some((word) => title.includes(word))) return true;
  const matched = words.filter((word) => text.includes(word)).length;
  return matched >= Math.min(3, words.length);
};

async function searchComparableBooks(term) {
  try {
    const url = new URL("https://openlibrary.org/search.json");
    url.search = new URLSearchParams({
      q: term,
      limit: "20",
      fields: "key,title,author_name,first_publish_year,subject",
    }).toString();
    const response = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { "user-agent": USER_AGENT } });
    if (!response.ok) return [];
    const data = await response.json();
    const seen = new Set();
    const books = [];
    for (const doc of data?.docs || []) {
      const key = String(doc?.key || "");
      if (!/^\/works\/OL\d+W$/.test(key)) continue;
      const title = String(doc.title || "").trim();
      const norm = title
        .toLowerCase()
        .replace(/\s*[:\-–]\s*(large print|large type|large print edition).*$/, "")
        .trim();
      if (!norm || seen.has(norm)) continue;
      seen.add(norm);
      const authors = (doc.author_name || []).filter(Boolean).join(", ");
      const subjects = (doc.subject || []).map(String).slice(0, 4);
      books.push({
        kind: "book",
        key,
        pageid: null,
        title,
        author: authors,
        year: doc.first_publish_year || null,
        subjects,
        provider: "Open Library",
        snippet: [authors, doc.first_publish_year ? String(doc.first_publish_year) : "", subjects.join(", ")]
          .filter(Boolean)
          .join(" · "),
        url: `https://openlibrary.org${key}`,
      });
      if (books.length >= MAX_BOOKS) break;
    }
    return books;
  } catch {
    return [];
  }
}

async function wikiCategoryTitles(name) {
  const key = `cat:${name.toLowerCase()}`;
  const cached = wikiCache.get(key);
  if (cached && Date.now() - cached.at < WIKI_CACHE_MS) return cached.results;
  try {
    const url = new URL("https://en.wikipedia.org/w/api.php");
    url.search = new URLSearchParams({
      action: "query",
      list: "categorymembers",
      cmtitle: `Category:${name}`,
      cmlimit: "100",
      cmtype: "page",
      format: "json",
      origin: "*",
    }).toString();
    const response = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { "user-agent": USER_AGENT } });
    if (!response.ok) return [];
    const data = await response.json();
    const titles = (data?.query?.categorymembers || []).map((member) => member.title).filter(Boolean);
    if (wikiCache.size > 200) wikiCache.clear();
    wikiCache.set(key, { at: Date.now(), results: titles });
    return titles;
  } catch {
    return [];
  }
}

async function wikiSummaries(titles) {
  const list = titles.filter(Boolean).slice(0, 10);
  if (!list.length) return [];
  try {
    const url = new URL("https://en.wikipedia.org/w/api.php");
    url.search = new URLSearchParams({
      action: "query",
      prop: "extracts",
      exintro: "1",
      explaintext: "1",
      exlimit: "10",
      redirects: "1",
      titles: list.join("|"),
      format: "json",
      origin: "*",
    }).toString();
    const response = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { "user-agent": USER_AGENT } });
    if (!response.ok) return [];
    const data = await response.json();
    const order = new Map(list.map((title, index) => [title.toLowerCase(), index]));
    return Object.values(data?.query?.pages || {})
      .filter((page) => page?.pageid && !page.missing)
      .map((page) => ({
        kind: "article",
        pageid: page.pageid,
        key: null,
        title: page.title,
        snippet: String(page.extract || "").replace(/\s+/g, " ").slice(0, 260),
        provider: "Wikipedia",
        url: `https://en.wikipedia.org/?curid=${page.pageid}`,
      }))
      .sort(
        (a, b) =>
          (order.get(a.title.toLowerCase()) ?? 99) - (order.get(b.title.toLowerCase()) ?? 99)
      );
  } catch {
    return [];
  }
}

const pickGenreArticles = async (term, candidates) => {
  if (!candidates.length) return [];
  try {
    const raw = await chat({
      model: process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: "You choose reference articles for a topic. Reply with JSON only: an array of titles copied from the list.",
        },
        {
          role: "user",
          content:
            `Topic: ${term}\n\nCandidate Wikipedia articles:\n${candidates.map((title) => `- ${title}`).join("\n")}\n\n` +
            "Choose up to 3 that someone researching this exact topic would find most useful (closest subgenres, related conventions or audiences). " +
            'Reply like ["Title one","Title two"].',
        },
      ],
      temperature: 0,
      numPredict: 160,
      signal: AbortSignal.timeout(SEARCH_PLAN_TIMEOUT),
    });
    const byLower = new Map(candidates.map((title) => [title.toLowerCase(), title]));
    return (String(raw).match(/"[^"]{3,90}"/g) || [])
      .map((quoted) => byLower.get(quoted.slice(1, -1).toLowerCase()))
      .filter(Boolean)
      .slice(0, 3);
  } catch {
    return [];
  }
};

// Background for a genre topic comes from the genre's own categories, so every
// article returned is about that genre or one of its subgenres.
async function genreArticles(term, genre) {
  const label = `${genre.charAt(0).toUpperCase()}${genre.slice(1)}`;
  const [genreTitles, fictionTitles, novelTitles] = await Promise.all([
    wikiCategoryTitles(`${label} genres`),
    wikiCategoryTitles(`${label} fiction`),
    wikiCategoryTitles(`${label} novels`),
  ]);
  const main = [`${label} novel`, ...novelTitles.filter((title) => title.toLowerCase().includes(genre))];
  const subgenres = [...new Set([...genreTitles, ...fictionTitles])].filter((title) => {
    const lower = title.toLowerCase();
    return lower.startsWith(`${genre} `) || lower.endsWith(` ${genre}`) || lower === genre;
  });
  const picked = await pickGenreArticles(term, subgenres);
  const chosen = [
    ...new Set([main[0], ...picked, ...(picked.length ? [] : subgenres.slice(0, 3))]),
  ].slice(0, MAX_ARTICLES);
  return wikiSummaries(chosen);
}

async function searchArticles(term, words) {
  const queries = [term];
  if (words.length >= 2) queries.push(words.slice(0, 2).join(" "));
  if (words.length >= 3) queries.push(words.slice(1, 3).join(" "));
  if (words.length) queries.push(`${words.slice(0, 2).join(" ")} genre`);

  const batches = [];
  for (const planned of queries.slice(0, 4)) {
    if (batches.length) await sleep(150);
    batches.push(await wikiSearch(planned));
  }
  const seen = new Set();
  const scored = [];
  for (const article of batches.flat()) {
    if (!article.pageid || seen.has(article.pageid)) continue;
    seen.add(article.pageid);
    if (/disambiguation/i.test(article.title)) continue;
    const score = articleScore(article, words);
    if (score <= 0) continue;
    scored.push({ ...article, score });
  }
  scored.sort((a, b) => b.score - a.score || String(a.title).localeCompare(String(b.title)));
  const onTopic = scored.filter((article) => isOnTopic(article, words));
  return onTopic.slice(0, MAX_ARTICLES).map(({ score, ...article }) => ({
    kind: "article",
    key: null,
    provider: "Wikipedia",
    url: `https://en.wikipedia.org/?curid=${article.pageid}`,
    ...article,
  }));
}

export async function searchWeb(query) {
  const term = String(query || "").trim();
  if (!term) throw fail(400, "Type something to search for.");
  if (term.length > 200) throw fail(400, "Keep the topic under 200 characters.");

  const words = topicWords(term);
  const genre = detectGenre(term);
  const [background, books, web, threads] = await Promise.all([
    genre ? genreArticles(term, genre) : Promise.resolve([]),
    searchComparableBooks(term),
    webResults(term, 8),
    redditThreads(term, 20),
  ]);
  const articles = background.length ? background : await searchArticles(term, words);
  const titledBooks = books.filter((book) =>
    words.some((word) => String(book.title || "").toLowerCase().includes(word))
  );

  // Reddit has its own group, so web results skip reddit.com and keep at most
  // two pages per site to stay varied.
  const perDomain = new Map();
  const sites = web.filter((result) => {
    if (/reddit\.com$/i.test(result.domain)) return false;
    const count = (perDomain.get(result.domain) || 0) + 1;
    perDomain.set(result.domain, count);
    return count <= 2;
  });
  const discussions = threads
    .filter((thread) => !words.length || words.some((word) => String(thread.title).toLowerCase().includes(word)))
    .slice(0, 8);

  return [
    ...articles.slice(0, MAX_ARTICLES),
    ...(titledBooks.length ? titledBooks : books.slice(0, 4)).slice(0, MAX_BOOKS),
    ...sites.slice(0, 8),
    ...discussions,
  ];
}

async function importBook(notebookId, { key = "", title = "", author = "", year = null, subjects = [] } = {}) {
  const workId = String(key || "").match(/^\/works\/(OL\d+W)$/)?.[1];
  if (!workId) throw fail(400, "Pick a book result to import.");
  const response = await fetch(`https://openlibrary.org/works/${workId}.json`, {
    signal: AbortSignal.timeout(12000),
    headers: { "user-agent": USER_AGENT },
  });
  if (!response.ok) throw fail(502, `Could not import that book record (${response.status}).`);
  const work = await response.json();
  const description =
    typeof work?.description === "string" ? work.description : String(work?.description?.value || "");
  const topics = [...new Set([...(work?.subjects || []), ...(Array.isArray(subjects) ? subjects : [])].map(String))].slice(
    0,
    15
  );
  const name = String(work?.title || title || "Book record").trim();
  const published = work?.first_publish_date || (year ? String(year) : "");
  const lines = [
    `${name}${author ? ` — ${author}` : ""}${published ? ` (${published})` : ""}`,
    "Comparable title found in Open Library for this topic.",
    topics.length ? `Subjects: ${topics.join("; ")}` : "",
    description ? `\nDescription: ${description}` : "",
    `\nOpen Library record: https://openlibrary.org/works/${workId}`,
  ].filter(Boolean);
  return addSource(notebookId, {
    title: name.slice(0, 200),
    text: lines.join("\n"),
    kind: "book",
    url: `https://openlibrary.org/works/${workId}`,
  });
}

export async function importSearchResult(notebookId, { pageid, key = "", title = "", author = "", year = null, subjects = [] } = {}) {
  if (!getNotebook(notebookId)) throw fail(404, "Notebook not found.");
  if (key) return importBook(notebookId, { key, title, author, year, subjects });
  const numeric = Number(pageid);
  if (!Number.isFinite(numeric)) throw fail(400, "Pick a search result to import.");
  const url = new URL("https://en.wikipedia.org/w/api.php");
  url.search = new URLSearchParams({
    action: "query",
    prop: "extracts",
    explaintext: "1",
    redirects: "1",
    pageids: String(numeric),
    format: "json",
    origin: "*",
  }).toString();
  const response = await fetch(url, {
    signal: AbortSignal.timeout(15000),
    headers: { "user-agent": USER_AGENT },
  });
  if (!response.ok) throw fail(502, `Could not import that article (${response.status}).`);
  const data = await response.json();
  const page = Object.values(data?.query?.pages || {})[0];
  const text = String(page?.extract || "").trim();
  if (!text) throw fail(400, "That article has no readable extract.");
  return addSource(notebookId, {
    title: page?.title || String(title) || "Wikipedia article",
    text,
    kind: "wikipedia",
    url: `https://en.wikipedia.org/?curid=${numeric}`,
  });
}

/* ------------------------------------------------------- web & reddit search */

// DuckDuckGo's HTML endpoint serves the Bing-backed index and needs no key; it
// is the only general web search reachable here (Google and Bing block scraping
// and their APIs need keys). It rate limits and sometimes answers with a bot
// challenge, so answers are cached and an empty list just means no web results.
const BROWSER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const SEARCH_CACHE_MS = 10 * 60 * 1000;
const searchCache = new Map();

function cacheSearch(key, loader) {
  const hit = searchCache.get(key);
  if (hit && Date.now() - hit.at < SEARCH_CACHE_MS) return hit.promise;
  const promise = loader().catch(() => []);
  if (searchCache.size > 80) searchCache.clear();
  searchCache.set(key, { at: Date.now(), promise });
  return promise;
}

async function mapLimit(items, limit, worker) {
  const out = new Array(items.length);
  let cursor = 0;
  const run = async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      out[index] = await worker(items[index], index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return out;
}

const domainOf = (raw) => {
  try {
    return new URL(raw).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
};

const unwrapDuckLink = (href) => {
  try {
    const url = new URL(String(href || ""), "https://duckduckgo.com");
    const target = url.searchParams.get("uddg");
    if (target) return decodeURIComponent(target);
    return /^https?:$/.test(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
};

async function duckSearchOnce(query, limit) {
  const url = new URL("https://html.duckduckgo.com/html/");
  url.search = new URLSearchParams({ q: query, kl: "us-en" }).toString();
  const response = await fetch(url, {
    signal: AbortSignal.timeout(12000),
    headers: { "user-agent": BROWSER_AGENT, accept: "text/html" },
  });
  if (!response.ok) return [];
  const html = await response.text();
  if (/anomaly-modal|challenge-form|captcha/i.test(html)) return [];
  const results = [];
  for (const block of html.split(/class="result results_links/).slice(1)) {
    const href = unwrapDuckLink(block.match(/class="result__a"[^>]*href="([^"]+)"/)?.[1] || "");
    const title = htmlToText(block.match(/class="result__a"[^>]*>([\s\S]*?)<\/a>/)?.[1] || "").trim();
    if (!href || !title || !/^https?:/i.test(href)) continue;
    const domain = domainOf(href);
    if (!domain) continue;
    results.push({
      kind: "web",
      title: title.slice(0, 200),
      url: href,
      domain,
      snippet: htmlToText(block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/)?.[1] || "").slice(0, 240),
      provider: "DuckDuckGo",
    });
    if (results.length >= limit) break;
  }
  return results;
}

const webResults = (query, limit = 8) =>
  cacheSearch(`web:${query.toLowerCase()}`, () => duckSearchOnce(query, limit));

// Reddit answers 403 to this machine, but PullPush mirrors public threads.
async function redditSearchOnce(query, size) {
  const url = new URL("https://api.pullpush.io/reddit/search/submission/");
  url.search = new URLSearchParams({ title: query, size: String(size), sort: "desc" }).toString();
  const response = await fetch(url, {
    signal: AbortSignal.timeout(12000),
    headers: { "user-agent": USER_AGENT, accept: "application/json" },
  });
  if (!response.ok) return [];
  const data = await response.json();
  return (data?.data || [])
    .map((post) => {
      const title = String(post?.title || "").replace(/\s+/g, " ").trim();
      const permalink = String(post?.permalink || "");
      if (!title || !permalink) return null;
      const subreddit = String(post?.subreddit || "");
      const body = String(post?.selftext || "").replace(/\s+/g, " ").trim();
      return {
        kind: "reddit",
        id: String(post.id || ""),
        title: title.slice(0, 200),
        subreddit,
        url: `https://www.reddit.com${permalink}`,
        domain: "reddit.com",
        snippet: `${subreddit ? `r/${subreddit} · ` : ""}${body ? body.slice(0, 200) : "Discussion thread"}`,
        provider: "Reddit",
      };
    })
    .filter(Boolean);
}

const redditThreads = (query, size = 20) =>
  cacheSearch(`reddit:${query.toLowerCase()}`, () => redditSearchOnce(query, size));

async function redditComments(threadId) {
  return cacheSearch(`reddit-comments:${threadId}`, async () => {
    const url = new URL("https://api.pullpush.io/reddit/search/comment/");
    url.search = new URLSearchParams({ link_id: `t3_${threadId}`, size: "40", sort: "desc" }).toString();
    const response = await fetch(url, {
      signal: AbortSignal.timeout(12000),
      headers: { "user-agent": USER_AGENT, accept: "application/json" },
    });
    if (!response.ok) return [];
    const data = await response.json();
    return (data?.data || [])
      .map((comment) => String(comment?.body || "").replace(/\s+/g, " ").trim())
      .filter((body) => body.length > 40)
      .slice(0, 25);
  });
}

async function importReddit(notebookId, { id = "", title = "", subreddit = "", permalink = "" } = {}) {
  const threadId = String(id || "").match(/^[a-z0-9]{3,12}$/i)?.[0] || "";
  if (!threadId) throw fail(400, "Pick a Reddit thread to import.");
  const comments = await redditComments(threadId);
  const link = String(permalink || "").startsWith("http")
    ? String(permalink)
    : `https://www.reddit.com/comments/${threadId}`;
  const lines = [
    `Reddit thread: ${title || "Untitled thread"}`,
    subreddit ? `Community: r/${subreddit}` : "",
    `Link: ${link}`,
    comments.length ? `Top comments:\n${comments.map((body, index) => `${index + 1}. ${clip(body, 700)}`).join("\n")}` : "",
  ].filter(Boolean);
  const content = lines.join("\n");
  if (content.length < 120) throw fail(400, "That thread had almost no readable text.");
  return addSource(notebookId, {
    title: String(title || "Reddit thread").slice(0, 200),
    text: content,
    kind: "reddit",
    url: link,
  });
}

/* ----------------------------------------------------------------- keywords */

const KEYWORD_BANDS = ["<10", "10–100", "100–1k", "1k–10k", "10k–100k"];
const KEYWORD_CACHE_MS = 10 * 60 * 1000;
const keywordCache = new Map();

// Seeds cover buying, browsing and reference angles so the list holds both
// keywords worth bidding on and keywords worth excluding.
const KEYWORD_SEEDS = [
  (term) => term,
  (term) => `${term} books`,
  (term) => `best ${term}`,
  (term) => `${term} recommendations`,
  (term) => `${term} series`,
  (term) => `${term} goodreads`,
  (term) => `free ${term}`,
  (term) => `${term} pdf`,
  (term) => `${term} audiobook`,
  (term) => `${term} movie`,
  (term) => `how to write ${term}`,
  (term) => `how to ${term}`,
  (term) => `what is ${term}`,
  (term) => `why ${term}`,
  (term) => `${term} meaning`,
];

// Autocomplete repeats only what people already type, so the exclusions that
// protect a campaign are generated from the topic and labelled as guardrails.
const BOOK_NEGATIVES = [
  (term) => `${term} free`,
  (term) => `${term} free pdf`,
  (term) => `${term} read online free`,
  (term) => `${term} epub download`,
  (term) => `${term} pdf`,
  (term) => `${term} torrent`,
  (term) => `${term} movie`,
  (term) => `${term} audiobook`,
  (term) => `${term} meaning`,
  (term) => `${term} wikipedia`,
  (term) => `${term} goodreads`,
  (term) => `${term} jobs`,
  (term) => `${term} wattpad`,
  (term) => `${term} fanfiction`,
  (term) => `${term} quiz`,
];

const GENERIC_NEGATIVES = [
  (term) => `${term} free`,
  (term) => `${term} free download`,
  (term) => `${term} pdf`,
  (term) => `${term} template`,
  (term) => `${term} jobs`,
  (term) => `${term} salary`,
  (term) => `${term} meaning`,
  (term) => `${term} wikipedia`,
  (term) => `${term} login`,
  (term) => `${term} reddit`,
  (term) => `${term} course`,
];

const bookishTopic = (term) =>
  /\b(book|books|novel|novels|romance|fiction|story|stories|series|author|kindle|reading)\b/i.test(term);

const negativeCandidates = (term) => (bookishTopic(term) ? BOOK_NEGATIVES : GENERIC_NEGATIVES);

const NEGATIVE_RULES = [
  { reason: "free or pirated copies", words: ["free", "pdf", "epub", "torrent", "download", "read online", "libgen"] },
  { reason: "another format or medium", words: ["movie", "movies", "film", "tv show", "audiobook", "audiobooks", "podcast", "trailer"] },
  { reason: "reference lookup, not buyers", words: ["meaning", "definition", "synonym", "synonyms", "wikipedia", "wiki", "summary", "spoilers", "quotes", "analysis", "essay"] },
  { reason: "jobs and careers", words: ["job", "jobs", "salary", "career", "hiring", "internship"] },
  { reason: "browsing another platform", words: ["goodreads", "amazon", "reddit", "wattpad", "ao3", "fanfic", "fanfiction", "tiktok", "youtube", "audible"] },
  { reason: "tool or generator", words: ["generator", "quiz", "template", "maker"] },
];

const INTENT_RULES = [
  { intent: "transactional", words: ["buy", "price", "cheap", "deal", "coupon", "discount", "sale", "order", "box set", "kindle unlimited"] },
  { intent: "commercial", words: ["best", "top", "review", "reviews", "vs", "comparison", "alternative", "recommendations", "recommended", "worth reading", "must read", "books", "book"] },
  { intent: "navigational", words: ["goodreads", "amazon", "reddit", "wattpad", "audible", "kindle", "login", "app", "official", "website"] },
  { intent: "informational", words: ["how", "what", "why", "when", "meaning", "definition", "guide", "ideas", "examples", "summary", "spoilers", "tropes"] },
];

const normalizeKeyword = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 90);

const hasTerm = (keyword, word) =>
  word.includes(" ") ? ` ${keyword} `.includes(` ${word} `) : new RegExp(`(^|[^a-z])${word}([^a-z]|$)`, "i").test(keyword);

const matchRule = (keyword, rules) => rules.find((rule) => rule.words.some((word) => hasTerm(keyword, word)));

const intentOf = (keyword) => matchRule(keyword, INTENT_RULES)?.intent || "informational";

const negativeReason = (keyword, words) => {
  const rule = matchRule(keyword, NEGATIVE_RULES);
  if (rule) return rule.reason;
  if (words.length && !words.some((word) => keyword.includes(word))) return "does not repeat the topic";
  return "";
};

const signalOf = (entry) => {
  const parts = [];
  if (entry.googleRank !== null) parts.push(`Google #${entry.googleRank + 1}`);
  if (entry.youtubeRank !== null) parts.push(`YouTube #${entry.youtubeRank + 1}`);
  if (entry.amazonRank !== null) parts.push(`Amazon #${entry.amazonRank + 1}`);
  if (entry.redditHits) parts.push(`${entry.redditHits} Reddit title${entry.redditHits === 1 ? "" : "s"}`);
  return parts.join(" · ") || "topic phrase";
};

// An order-of-magnitude band, not a Google Ads figure: autocomplete only answers
// real queries, and a term that appears first for Google, YouTube and Amazon is
// plainly asked more often than a long tail that only one engine repeats.
function volumeBand(entry, term) {
  const rank = entry.googleRank;
  let band = 1;
  if (entry.keyword === term || rank === 0) band = 3;
  else if (rank !== null && rank <= 3) band = 2;
  else if (entry.youtubeRank === 0 || entry.amazonRank === 0) band = 2;
  const breadth =
    (entry.googleRank !== null ? 1 : 0) +
    (entry.youtubeRank !== null ? 1 : 0) +
    (entry.amazonRank !== null ? 1 : 0) +
    (entry.redditHits ? 1 : 0);
  if (breadth >= 4 && band < 4) band += 1;
  if (entry.keyword.split(" ").length >= 7) band -= 1;
  return KEYWORD_BANDS[Math.max(0, Math.min(KEYWORD_BANDS.length - 1, band))];
}

const QUESTION_STARTERS = new Set([
  "who", "what", "when", "where", "why", "how", "can", "is", "are", "should", "does", "do", "will", "which",
]);

const isQuestionKeyword = (keyword) => QUESTION_STARTERS.has(String(keyword).split(" ")[0]);

// A single 1-100 number so the table can be sorted by what is actually worth
// writing first: demand band, how close to buying the intent is, and how
// specific the phrase is.
const OPPORTUNITY_INTENT = { transactional: 30, commercial: 24, informational: 12, navigational: 4 };

function opportunityScore(volume, intent, question, keyword) {
  const band = Math.max(0, KEYWORD_BANDS.indexOf(volume));
  const lengthPenalty = Math.min(10, Math.max(0, String(keyword).split(" ").length - 6) * 3);
  return Math.max(
    1,
    Math.min(100, Math.round(band * 14 + (OPPORTUNITY_INTENT[intent] ?? 10) + (question ? 2 : 0) - lengthPenalty))
  );
}

// Pillars group keywords by their distinguishing words, not by the topic words
// every keyword shares: for "grumpy billionaire romance" the pillars are the
// modifiers (books, sunshine, dads), so each one can become an article.
function clusterKeywords(rows) {
  if (rows.length < 3) return [];
  const tokenRows = rows.map((row) => ({ row, tokens: new Set(queryTerms(row.keyword)) }));
  const counts = new Map();
  for (const { tokens } of tokenRows) {
    for (const token of tokens) counts.set(token, (counts.get(token) || 0) + 1);
  }
  const head = new Set(
    [...counts.entries()]
      .filter(([, count]) => count >= Math.max(3, Math.round(rows.length * 0.6)))
      .map(([token]) => token)
  );
  const groups = [];
  for (const { row, tokens } of tokenRows) {
    const distinctive = [...tokens].filter((token) => !head.has(token));
    const target = distinctive.length
      ? groups.find((group) => distinctive.some((token) => group.tokens.has(token)))
      : null;
    const group = target || { tokens: new Set(), rows: [] };
    if (!target) groups.push(group);
    group.rows.push(row);
    for (const token of distinctive.length ? distinctive : tokens) group.tokens.add(token);
  }
  return groups
    .filter((group) => group.rows.length > 1)
    .sort((a, b) => b.rows.length - a.rows.length)
    .slice(0, 8)
    .map((group) => ({
      label: [...group.rows].sort((a, b) => a.keyword.length - b.keyword.length)[0].keyword,
      count: group.rows.length,
      keywords: group.rows.map((row) => row.keyword).slice(0, 12),
    }));
}

const keywordScore = (entry) =>
  (entry.googleRank === null ? 0 : 40 - Math.min(entry.googleRank, 12) * 2) +
  (entry.youtubeRank !== null ? 6 : 0) +
  (entry.amazonRank !== null ? 8 : 0) +
  Math.min(entry.redditHits || 0, 3) * 4;

async function suggestGoogle(term) {
  try {
    const url = `https://suggestqueries.google.com/complete/search?client=firefox&hl=en&q=${encodeURIComponent(term)}`;
    const response = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: { "user-agent": BROWSER_AGENT, accept: "application/json" },
    });
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data?.[1]) ? data[1].map((value) => String(value).trim()).filter(Boolean) : [];
  } catch {
    return [];
  }
}

async function suggestYouTube(term) {
  try {
    const url = `https://suggestqueries.google.com/complete/search?client=youtube&ds=yt&hl=en&q=${encodeURIComponent(term)}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { "user-agent": BROWSER_AGENT } });
    if (!response.ok) return [];
    const text = await response.text();
    const start = text.indexOf("(");
    const end = text.lastIndexOf(")");
    if (start === -1 || end <= start) return [];
    const payload = JSON.parse(text.slice(start + 1, end));
    return (payload?.[1] || [])
      .map((row) => String(Array.isArray(row) ? row[0] : row).trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

async function suggestAmazon(term) {
  try {
    const url = `https://completion.amazon.com/api/2017/suggestions?mid=ATVPDKIKX0DER&alias=stripbooks&prefix=${encodeURIComponent(
      term
    )}`;
    const response = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: { "user-agent": BROWSER_AGENT, accept: "application/json" },
    });
    if (!response.ok) return [];
    const data = await response.json();
    return (data?.suggestions || []).map((item) => String(item?.value || "").trim()).filter(Boolean);
  } catch {
    return [];
  }
}

// Repeated phrases in Reddit titles are demand in the readers' own words.
function redditPhrases(title, words) {
  const tokens = String(title || "")
    .toLowerCase()
    .split(/[^a-z0-9']+/)
    .filter(Boolean);
  const phrases = new Set();
  const leading = new Set([
    "a", "an", "the", "for", "to", "of", "in", "on", "my", "his", "her",
    "and", "with", "is", "are", "this", "that", "so",
  ]);
  const trailing = new Set([...leading, "not", "no", "or", "but", "if", "than", "then"]);
  for (let size = 2; size <= 4; size += 1) {
    for (let index = 0; index + size <= tokens.length; index += 1) {
      const slice = tokens.slice(index, index + size);
      // A phrase that starts mid-sentence ("for billionaire romance") is an
      // artifact of the title, not a query someone types.
      if (leading.has(slice[0])) continue;
      if (trailing.has(slice[slice.length - 1])) continue;
      if (slice.filter((word) => words.includes(word)).length >= 2) phrases.add(slice.join(" "));
    }
  }
  return [...phrases];
}

async function buildKeywords(term, words) {
  const [googleLists, youtubeList, amazonList, threads] = await Promise.all([
    mapLimit(KEYWORD_SEEDS.map((seed) => seed(term)), 5, suggestGoogle),
    suggestYouTube(term),
    suggestAmazon(term),
    redditThreads(term, 30),
  ]);
  const found = new Map();
  const track = (value, source, rank) => {
    const keyword = normalizeKeyword(value);
    if (!keyword || keyword.length < 3) return;
    const entry = found.get(keyword) || { keyword, googleRank: null, youtubeRank: null, amazonRank: null };
    if (rank !== null) {
      const key = `${source}Rank`;
      entry[key] = entry[key] === null ? rank : Math.min(entry[key], rank);
    }
    found.set(keyword, entry);
  };
  googleLists.forEach((list) => (list || []).forEach((value, rank) => track(value, "google", rank)));
  track(term, "google", null);
  youtubeList.forEach((value, rank) => track(value, "youtube", rank));
  amazonList.forEach((value, rank) => track(value, "amazon", rank));

  const phraseCounts = new Map();
  for (const thread of threads) {
    for (const phrase of redditPhrases(thread.title, words)) {
      phraseCounts.set(phrase, (phraseCounts.get(phrase) || 0) + 1);
    }
  }
  const repeated = [...phraseCounts.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  for (const [phrase] of repeated) {
    const key = normalizeKeyword(phrase);
    if (key && !found.has(key)) found.set(key, { keyword: key, googleRank: null, youtubeRank: null, amazonRank: null });
  }

  for (const make of negativeCandidates(term)) {
    const keyword = normalizeKeyword(make(term));
    if (!keyword || found.has(keyword)) continue;
    found.set(keyword, { keyword, googleRank: null, youtubeRank: null, amazonRank: null, generated: true });
  }

  for (const entry of found.values()) {
    const wordsInKeyword = entry.keyword.split(" ").filter((word) => word.length >= 3);
    entry.redditHits = threads.filter((thread) => {
      const title = String(thread.title || "").toLowerCase();
      return title.includes(entry.keyword) || (wordsInKeyword.length >= 2 && wordsInKeyword.every((word) => title.includes(word)));
    }).length;
  }

  const rows = [...found.values()].map((entry) => {
    const reason = negativeReason(entry.keyword, words);
    const volume = entry.generated ? "<10" : volumeBand(entry, term);
    const intent = intentOf(entry.keyword);
    const question = isQuestionKeyword(entry.keyword);
    return {
      keyword: entry.keyword,
      volume,
      intent,
      question,
      negative: Boolean(reason),
      reason,
      signal: entry.generated ? "guardrail phrase" : signalOf(entry),
      score: keywordScore(entry),
      opportunity: opportunityScore(volume, intent, question, entry.keyword),
    };
  });
  const byScore = (a, b) => b.score - a.score || a.keyword.localeCompare(b.keyword);
  const strip = ({ score, ...row }) => row;
  const positiveRows = rows.filter((row) => !row.negative).sort(byScore);
  const providers = [];
  if (googleLists.some((list) => list?.length)) providers.push("Google autocomplete");
  if (youtubeList.length) providers.push("YouTube autocomplete");
  if (amazonList.length) providers.push("Amazon suggestions");
  if (threads.length) providers.push("Reddit thread titles");

  return {
    topic: term,
    generatedAt: now(),
    positive: positiveRows.slice(0, 40).map(strip),
    negative: rows.filter((row) => row.negative).sort(byScore).slice(0, 30).map(strip),
    clusters: clusterKeywords(positiveRows.slice(0, 40)),
    sources: providers,
  };
}

export async function keywordBrief({ topic = "", keywords = [], model = "", notebookId = "" } = {}) {
  const term = String(topic || "").trim().slice(0, 120);
  const list = (Array.isArray(keywords) ? keywords : [])
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .slice(0, 20);
  if (!term && !list.length) throw fail(400, "Pick a topic or some keywords first.");
  let context = "";
  if (notebookId) {
    const notebook = getNotebook(notebookId);
    if (notebook) {
      const blocks = [];
      for (const source of notebook.sources.filter((item) => item.included !== false).slice(0, 3)) {
        try {
          blocks.push(`SOURCE: ${source.title}\n${clip(await sourceText(notebook.id, source.id), 3000)}`);
        } catch {
          // A missing source file should not stop the brief.
        }
      }
      context = blocks.join("\n\n");
    }
  }
  const text = (
    await chat({
      model: model || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You write content briefs for a writer. Work from the supplied keywords and, when given, the notebook " +
            "context. Do not invent facts or statistics; if the context lacks a number, ask for it instead.",
        },
        {
          role: "user",
          content:
            `TOPIC: ${term || list[0]}\nTARGET KEYWORDS: ${list.join(", ") || term}\n` +
            (context ? `\nNOTEBOOK CONTEXT:\n${context}\n` : "") +
            "\nWrite the brief with exactly these sections:\n" +
            `# Content brief: ${term || list[0]}\n` +
            "## Search intent and angle\n## Suggested title\n## Outline (H2/H3)\n## Questions the page must answer\n" +
            "## Entities and terms to include\n## Data points to use\n## Format and length\n\nStay under 700 words.",
        },
      ],
      temperature: 0.45,
      numPredict: 1000,
      numCtx: 8192,
    })
  ).trim();
  if (!text) throw fail(502, "The model returned an empty brief. Try again.");
  return {
    topic: term,
    title: `Content brief — ${term || list[0]}`.slice(0, 140),
    keywords: list,
    text: text.slice(0, MAX_NOTE),
  };
}

export async function keywordResearch(query) {
  const term = normalizeKeyword(query);
  if (!term) throw fail(400, "Type a topic to research keywords for.");
  if (term.length > 120) throw fail(400, "Keep the topic under 120 characters.");
  const hit = keywordCache.get(term);
  if (hit && Date.now() - hit.at < KEYWORD_CACHE_MS) return hit.promise;
  const promise = buildKeywords(term, topicWords(term));
  if (keywordCache.size > 40) keywordCache.clear();
  keywordCache.set(term, { at: Date.now(), promise });
  return promise;
}

/* ------------------------------------------------------- selected importing */

export async function importResults(notebookId, results = []) {
  if (!getNotebook(notebookId)) throw fail(404, "Notebook not found.");
  const list = (Array.isArray(results) ? results : []).filter(Boolean).slice(0, 15);
  if (!list.length) throw fail(400, "Pick at least one result to add.");
  const added = [];
  const failed = [];
  for (const result of list) {
    try {
      if (result.kind === "book" && result.key) added.push(await importBook(notebookId, result));
      else if (result.kind === "article" && result.pageid) added.push(await importSearchResult(notebookId, result));
      else if (result.kind === "reddit" && result.id) added.push(await importReddit(notebookId, result));
      else if (result.url) added.push(await importUrl(notebookId, result.url));
      else throw fail(400, "That result has no link to import.");
    } catch (error) {
      failed.push({
        title: String(result.title || result.url || "Result").slice(0, 120),
        error: error.message || String(error),
      });
    }
  }
  return { added, failed };
}

/* ------------------------------------------------------------ grounded chat */

// NotebookLM's promise is that answers come only from the notebook. The local
// model has no embedding model behind it, so retrieval is lexical (term overlap
// with a title boost) over overlapping character chunks. That is enough to point
// the model at the right passages and to cite them by number.
const CHAT_CHUNK = 1400;
const CHAT_OVERLAP = 200;
const CHAT_TOP = 6;
const CHAT_HISTORY = 6;
const CHAT_LIMIT = 40;
const NOTE_LIMIT = 30;

const chunkText = (text) => {
  const clean = String(text || "")
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  const chunks = [];
  let start = 0;
  while (start < clean.length && chunks.length < 300) {
    const end = Math.min(clean.length, start + CHAT_CHUNK);
    const slice = clean.slice(start, end).trim();
    if (slice) chunks.push(slice);
    if (end >= clean.length) break;
    start = Math.max(start + 1, end - CHAT_OVERLAP);
  }
  return chunks;
};

const CHAT_STOPWORDS = new Set([
  "the", "and", "for", "with", "about", "into", "from", "that", "this", "what", "when",
  "where", "which", "who", "why", "how", "are", "was", "were", "does", "did", "has",
  "have", "you", "your", "his", "her", "its", "their", "they", "them", "can", "could",
  "should", "would", "there", "here", "not", "but", "any", "all", "our", "out",
  // A two-letter filler like "is" otherwise matches almost every passage and
  // makes an off-topic question look grounded.
  "is", "of", "to", "in", "on", "at", "by", "as", "an", "a", "it", "be", "or", "if",
  "we", "my", "me", "no", "so", "up", "do", "than", "then", "also", "more", "most",
  "much", "many", "some", "such", "only", "just", "very", "will", "may", "might", "must",
  "been", "being", "these", "those", "each", "other",
]);

const queryTerms = (text) =>
  String(text || "")
    .toLowerCase()
    .split(/[^a-z0-9']+/)
    .filter((word) => word.length >= 2 && !CHAT_STOPWORDS.has(word));

async function notebookChunks(notebook) {
  const chunks = [];
  for (const source of notebook.sources) {
    if (source.included === false) continue;
    let text = "";
    try {
      text = await sourceText(notebook.id, source.id);
    } catch {
      continue;
    }
    chunkText(text).forEach((body, index) => {
      chunks.push({
        sourceId: source.id,
        title: source.title,
        kind: source.kind,
        url: source.url || "",
        index,
        body,
      });
    });
  }
  return chunks;
}

function rankChunks(chunks, question) {
  const terms = queryTerms(question);
  if (!terms.length) return chunks.slice(0, CHAT_TOP);
  const scored = [];
  for (const chunk of chunks) {
    const body = chunk.body.toLowerCase();
    const title = chunk.title.toLowerCase();
    let score = 0;
    for (const term of terms) {
      const hits = body.split(term).length - 1;
      if (hits > 0) score += 1 + Math.log(hits);
      if (title.includes(term)) score += 1.5;
    }
    if (score > 0) scored.push({ chunk, score });
  }
  scored.sort((a, b) => b.score - a.score);
  const picked = [];
  const perSource = new Map();
  for (const { chunk } of scored) {
    const used = perSource.get(chunk.sourceId) || 0;
    if (used >= 3) continue;
    perSource.set(chunk.sourceId, used + 1);
    picked.push(chunk);
    if (picked.length >= CHAT_TOP) break;
  }
  return picked;
}

const citationOf = (chunk, index) => ({
  n: index + 1,
  sourceId: chunk.sourceId,
  title: chunk.title,
  url: chunk.url,
  snippet: chunk.body.replace(/\s+/g, " ").slice(0, 220),
});

export async function chatNotebook(notebookId, { message = "", model = "" } = {}) {
  const notebook = getNotebook(notebookId);
  if (!notebook) throw fail(404, "Notebook not found.");
  const question = String(message || "").trim().slice(0, 1000);
  if (!question) throw fail(400, "Ask a question about this notebook.");
  if (!notebook.sources.length) throw fail(400, "Add sources before asking questions.");
  if (!notebook.sources.some((source) => source.included !== false)) {
    throw fail(400, "Every source is unchecked. Tick at least one source first.");
  }

  notebook.chat = Array.isArray(notebook.chat) ? notebook.chat : [];
  notebook.chat.push({ id: crypto.randomUUID(), role: "user", content: question, citations: [], at: now() });

  const chunks = rankChunks(await notebookChunks(notebook), question);
  if (!chunks.length) {
    const reply = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: "I cannot find that information in your provided sources.",
      citations: [],
      at: now(),
    };
    notebook.chat.push(reply);
    notebook.chat = notebook.chat.slice(-CHAT_LIMIT);
    notebook.updatedAt = now();
    await persist();
    return { reply, chat: notebook.chat };
  }

  const citations = chunks.map(citationOf);
  const context = chunks
    .map((chunk, index) => `[${index + 1}] ${chunk.title}${chunk.url ? ` — ${chunk.url}` : ""}\n${chunk.body}`)
    .join("\n\n");
  const history = notebook.chat
    .slice(-CHAT_HISTORY - 1, -1)
    .filter((entry) => entry.role && entry.content)
    .map((entry) => ({ role: entry.role, content: clip(entry.content, 700) }));

  const content = await chat({
    model: model || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
    messages: [
      {
        role: "system",
        content:
          "You answer strictly from the numbered passages supplied with the question. " +
          "Use only those passages: never add outside knowledge, never invent facts, numbers, names or quotes. " +
          "Cite the supporting passage after each factual sentence like [1] or [2][3]. " +
          'If the passages do not answer the question, reply with exactly: "I cannot find that information in your provided sources." ' +
          "Be concise and specific; at most 180 words unless the question asks for a list.",
      },
      ...history,
      { role: "user", content: `PASSAGES:\n\n${context}\n\nQUESTION: ${question}` },
    ],
    temperature: 0.2,
    numPredict: 700,
    numCtx: 8192,
  });

  const reply = { id: crypto.randomUUID(), role: "assistant", content, citations, at: now() };
  notebook.chat.push(reply);
  notebook.chat = notebook.chat.slice(-CHAT_LIMIT);
  notebook.updatedAt = now();
  await persist();
  return { reply, chat: notebook.chat };
}

export async function clearChat(notebookId) {
  const notebook = getNotebook(notebookId);
  if (!notebook) throw fail(404, "Notebook not found.");
  notebook.chat = [];
  notebook.updatedAt = now();
  await persist();
  return { chat: [] };
}

const FALLBACK_QUESTIONS = [
  "Summarise the main points across these sources.",
  "What do these sources disagree about?",
  "Which numbers or claims are repeated most often?",
  "What is missing that I would still need to research?",
];

export async function suggestQuestions(notebookId, { model = "" } = {}) {
  const notebook = getNotebook(notebookId);
  if (!notebook) throw fail(404, "Notebook not found.");
  const active = notebook.sources.filter((source) => source.included !== false);
  if (!active.length) return { questions: [] };
  const cached = notebook.questionCache;
  if (cached && cached.sources === active.length && Date.now() - Date.parse(cached.at) < 30 * 60 * 1000) {
    return { questions: cached.items };
  }
  try {
    const chunks = await notebookChunks(notebook);
    const spread = chunks.filter((_, index) => index % Math.max(1, Math.floor(chunks.length / 6)) === 0).slice(0, 6);
    const excerpt = spread
      .map((chunk, index) => `[${index + 1}] ${chunk.title}\n${clip(chunk.body, 900)}`)
      .join("\n\n");
    const raw = await chat({
      model: model || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
      messages: [
        { role: "system", content: "You write short reader questions. Reply with a JSON array of strings only." },
        {
          role: "user",
          content: `Passages:\n\n${excerpt}\n\nWrite 4 questions these passages can answer, each under 12 words. Reply like ["Question one","Question two"].`,
        },
      ],
      temperature: 0.3,
      numPredict: 220,
      numCtx: 6144,
    });
    const items = (String(raw).match(/"([^"]{8,90})"/g) || [])
      .map((quoted) => quoted.slice(1, -1).trim())
      .filter(Boolean)
      .slice(0, 4);
    const questions = items.length ? items : FALLBACK_QUESTIONS;
    notebook.questionCache = { at: now(), sources: active.length, items: questions };
    await persist();
    return { questions };
  } catch {
    return { questions: FALLBACK_QUESTIONS };
  }
}

/* ----------------------------------------------------------------- studio */

const NOTE_TASKS = {
  summary: {
    label: "Summary",
    ask:
      "Write a 4-bullet summary of these sources. One sentence per bullet, each with a citation. " +
      "Open with one sentence saying what the sources are about.",
  },
  faq: {
    label: "FAQ",
    ask:
      "Write the 7 questions these sources answer, each with a 1-3 sentence answer and a citation. " +
      "Format each as a bold question line, then the answer.",
  },
  timeline: {
    label: "Timeline",
    ask:
      "List the dated events the sources mention in chronological order as `- DATE — event [n]`. " +
      "Keep the source's own wording for vague dates. If the sources contain no dates, say so plainly.",
  },
  study: {
    label: "Study guide",
    ask:
      "Write 8 flashcards as `Q: ...` then `A: ...`, each answer two sentences or fewer with a citation.",
  },
};

export async function generateNote(notebookId, { kind = "summary", model = "" } = {}) {
  const notebook = getNotebook(notebookId);
  if (!notebook) throw fail(404, "Notebook not found.");
  const task = NOTE_TASKS[kind];
  if (!task) throw fail(400, "Pick a Studio output to generate.");
  const active = notebook.sources.filter((source) => source.included !== false);
  if (!active.length) throw fail(400, "Tick at least one source before generating.");
  const blocks = [];
  let index = 1;
  for (const source of active.slice(0, 8)) {
    let text = "";
    try {
      text = await sourceText(notebook.id, source.id);
    } catch {
      continue;
    }
    blocks.push(`[${index}] ${source.title}${source.url ? ` — ${source.url}` : ""}\n${clip(text, 6000)}`);
    index += 1;
  }
  if (!blocks.length) throw fail(400, "None of the checked sources could be read.");
  const text = (
    await chat({
      model: model || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You write study material strictly from supplied sources. Use only those sources; never invent facts, " +
            "numbers, dates or quotes. Cite claims with the source numbers, like [1].",
        },
        {
          role: "user",
          content: `SOURCES:\n\n${blocks.join("\n\n")}\n\nTASK: ${task.ask}\n\nNotebook: ${notebook.title}`,
        },
      ],
      temperature: 0.35,
      numPredict: 1000,
      numCtx: 8192,
    })
  ).trim();
  if (!text) throw fail(502, "The model returned an empty result. Try again.");
  const note = {
    id: crypto.randomUUID(),
    kind,
    title: `${task.label} — ${notebook.title}`.slice(0, 140),
    text: text.slice(0, MAX_NOTE),
    createdAt: now(),
  };
  notebook.notes = Array.isArray(notebook.notes) ? notebook.notes : [];
  notebook.notes.unshift(note);
  notebook.notes = notebook.notes.slice(0, NOTE_LIMIT);
  notebook.updatedAt = now();
  await persist();
  return note;
}

export async function addNote(notebookId, { title = "", text = "", kind = "note" } = {}) {
  const notebook = getNotebook(notebookId);
  if (!notebook) throw fail(404, "Notebook not found.");
  const body = String(text || "").trim();
  if (!body) throw fail(400, "That note has no text.");
  const note = {
    id: crypto.randomUUID(),
    kind: ["note", "brief", "summary", "faq", "timeline", "study"].includes(kind) ? kind : "note",
    title: String(title || "Note").trim().slice(0, 140) || "Note",
    text: body.slice(0, MAX_NOTE),
    createdAt: now(),
  };
  notebook.notes = Array.isArray(notebook.notes) ? notebook.notes : [];
  notebook.notes.unshift(note);
  notebook.notes = notebook.notes.slice(0, NOTE_LIMIT);
  notebook.updatedAt = now();
  await persist();
  return note;
}

export async function removeNote(notebookId, noteId) {
  const notebook = getNotebook(notebookId);
  if (!notebook) throw fail(404, "Notebook not found.");
  const before = (notebook.notes || []).length;
  notebook.notes = (notebook.notes || []).filter((note) => note.id !== noteId);
  if (notebook.notes.length === before) return false;
  notebook.updatedAt = now();
  await persist();
  return true;
}

/* -------------------------------------------------------------------- brief */

export async function notebookContext(notebookId) {
  const notebook = getNotebook(notebookId);
  if (!notebook) throw fail(404, "Notebook not found.");
  const parts = [`RESEARCH NOTEBOOK: ${notebook.title}`];
  if (notebook.description) parts.push(notebook.description);
  if (notebook.brief) parts.push(`RESEARCH BRIEF:\n${notebook.brief}`);
  for (const source of notebook.sources) {
    if (source.included === false) continue;
    let text = "";
    try {
      text = await sourceText(notebook.id, source.id);
    } catch {
      continue;
    }
    parts.push(`SOURCE: ${source.title}${source.url ? ` — ${source.url}` : ""}\n${clip(text, 7000)}`);
  }
  const text = parts.join("\n\n").trim();
  return { name: `Research — ${notebook.title}`.slice(0, 120), text: text.slice(0, 60000), chars: text.length };
}

export async function buildBrief(notebookId, { model = "" } = {}) {
  const notebook = getNotebook(notebookId);
  if (!notebook) throw fail(404, "Notebook not found.");
  if (!notebook.sources.length) throw fail(400, "Add at least one source before building a brief.");
  const active = notebook.sources.filter((source) => source.included !== false);
  if (!active.length) throw fail(400, "Every source is unchecked. Tick at least one before building a brief.");
  const share = Math.max(2000, Math.min(6000, Math.floor(32000 / active.length)));
  const blocks = [];
  let index = 1;
  for (const source of active.slice(0, 10)) {
    let text = "";
    try {
      text = await sourceText(notebook.id, source.id);
    } catch {
      continue;
    }
    blocks.push(`[${index}] ${source.title}${source.url ? ` — ${source.url}` : ""}\n${clip(text, share)}`);
    index += 1;
  }
  if (!blocks.length) throw fail(400, "None of this notebook's sources could be read.");
  const system =
    "You are a research analyst preparing a campaign research brief from supplied sources. " +
    "Use only facts present in those sources. Never invent statistics, quotes, companies or sources. " +
    "Cite claims inline like [1], [2] matching the source numbers. Write plainly and specifically, no filler.";
  const user = `NOTEBOOK: ${notebook.title}${notebook.description ? `\nFOCUS: ${notebook.description}` : ""}\n\nSOURCES:\n\n${blocks.join(
    "\n\n"
  )}\n\nWrite the brief with exactly these markdown sections:\n# Research brief: ${notebook.title}\n## Key findings\n## Audience and language\n## Objections and risks\n## Proof points and numbers\n## Content angles worth building\n## Open questions\n\nStay under 900 words.`;
  const text = (
    await chat({
      model: model || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0.4,
      numPredict: 1400,
    })
  ).trim();
  if (!text) throw fail(502, "The model returned an empty brief. Try again.");
  notebook.brief = text.slice(0, MAX_BRIEF);
  notebook.briefUpdatedAt = now();
  notebook.updatedAt = now();
  await persist();
  return detail(notebook);
}
