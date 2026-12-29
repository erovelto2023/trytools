import { createServer } from "node:http";
import { createHash, createPublicKey, randomUUID, verify } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { homedir, hostname } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "public");
const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT) || 4310;
const DATA_DIR = process.env.LICENSE_SAMPLE_DATA || path.join(homedir(), ".trytools-license-sample");
const DATA_FILE = path.join(DATA_DIR, "data.json");
const DEFAULT_SERVER_URL = cleanBaseUrl(process.env.LICENSE_SERVER_URL || "http://127.0.0.1:3000");
const DEFAULT_APP_KEY = String(process.env.LICENSE_APP_KEY || "").trim();
const DEVICE_NAME = String(process.env.LICENSE_SAMPLE_DEVICE_NAME || hostname() || "This device").slice(0, 80);
const MAX_BODY_BYTES = 65_536;
const NOTE_LIMIT = 20_000;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function cleanBaseUrl(value) {
  return String(value ?? "")
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/api\/licensing\/v1$/i, "")
    .replace(/\/+$/, "");
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function defaultStore() {
  return {
    deviceId: randomUUID(),
    serverUrl: DEFAULT_SERVER_URL,
    appKey: DEFAULT_APP_KEY,
    licenseKey: "",
    note: "",
    offlineToken: "",
    offlinePublicKey: "",
    offlineUntil: "",
    cachedLicense: null,
  };
}

let store = null;

async function loadStore() {
  try {
    const raw = await readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return {
      ...defaultStore(),
      ...parsed,
      deviceId: typeof parsed.deviceId === "string" && parsed.deviceId ? parsed.deviceId : randomUUID(),
    };
  } catch {
    return null;
  }
}

async function saveStore() {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(DATA_FILE, JSON.stringify(store, null, 2), "utf8");
}

async function licenseCall(serverUrl, action, appKey, body) {
  const base = cleanBaseUrl(serverUrl);
  if (!isHttpUrl(base)) {
    return { ok: false, networkError: true, error: "Enter a valid server URL starting with http:// or https://." };
  }
  try {
    const response = await fetch(`${base}/api/licensing/v1/${action}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-App-Key": String(appKey ?? "").trim(),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    const data = await response.json().catch(() => null);
    if (!data || typeof data !== "object") {
      return { ok: false, networkError: true, error: "The licensing server sent an unexpected response." };
    }
    return { ok: response.ok, status: response.status, data };
  } catch (error) {
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    return {
      ok: false,
      networkError: true,
      error: timedOut
        ? "The licensing server did not answer in time. Try again."
        : "Cannot reach the licensing server. Check the server URL and your connection.",
    };
  }
}

function pickLicense(license) {
  if (!license || typeof license !== "object") return null;
  return {
    app: String(license.app ?? ""),
    key: String(license.key ?? ""),
    plan: String(license.plan ?? "Standard"),
    status: String(license.status ?? ""),
    customerName: String(license.customerName ?? ""),
    expiresAt: license.expiresAt ? String(license.expiresAt) : null,
    activationsUsed: Number(license.activationsUsed) || 0,
    activationsLimit: Number(license.activationsLimit) || 1,
  };
}

function pickActivation(activation) {
  if (!activation || typeof activation !== "object") return null;
  return {
    deviceId: String(activation.deviceId ?? ""),
    deviceName: String(activation.deviceName ?? ""),
    activatedAt: activation.activatedAt ? String(activation.activatedAt) : null,
    lastSeenAt: activation.lastSeenAt ? String(activation.lastSeenAt) : null,
  };
}

function licenseBinding(licenseKey) {
  const normalized = String(licenseKey ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return createHash("sha256").update(normalized, "utf8").digest("hex").slice(0, 16);
}

function appBinding(appKey) {
  return createHash("sha256").update(String(appKey ?? ""), "utf8").digest("hex").slice(0, 16);
}

/* Checks the compact JWS signature (EdDSA / Ed25519) with the saved public key. */
function verifyOfflineToken(token, publicKey) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
  const rawKey = Buffer.from(String(publicKey || ""), "base64");
  if (rawKey.length !== 32) return null;
  let header;
  let claims;
  try {
    header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (!header || header.alg !== "EdDSA" || !claims || typeof claims !== "object") return null;
  const key = createPublicKey({
    key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), rawKey]),
    format: "der",
    type: "spki",
  });
  const ok = verify(null, Buffer.from(`${parts[0]}.${parts[1]}`), key, Buffer.from(parts[2], "base64url"));
  return ok ? claims : null;
}

/* Offline check used only when the licensing server cannot be reached. */
function offlineCheck() {
  const claims = verifyOfflineToken(store.offlineToken, store.offlinePublicKey);
  if (!claims) {
    return {
      ok: false,
      error: store.offlineToken
        ? "The saved offline check is not valid. Connect to the internet and try again."
        : "The licensing server cannot be reached, and no saved offline check is available. Connect to the internet and try again.",
    };
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (!claims.exp || claims.exp <= nowSec) {
    return {
      ok: false,
      error: `The licensing server cannot be reached, and the saved offline check ended on ${new Date(claims.exp * 1000).toLocaleDateString()}. Connect to the internet and try again.`,
    };
  }
  if (claims.did !== store.deviceId) {
    return { ok: false, error: "The saved offline check belongs to another device. Activate this device again when the server is available." };
  }
  if (claims.app !== appBinding(store.appKey)) {
    return { ok: false, error: "The saved offline check does not match this app key. Check the app key and try again." };
  }
  if (claims.lic !== licenseBinding(store.licenseKey)) {
    return { ok: false, error: "The saved offline check does not match this license key." };
  }
  const license = pickLicense(store.cachedLicense);
  if (!license) {
    return { ok: false, error: "The licensing server cannot be reached, and no saved license details were found. Connect to the internet and try again." };
  }
  return { ok: true, license, until: new Date(claims.exp * 1000) };
}

function applyOffline(offline, license) {
  if (!offline || typeof offline.token !== "string" || typeof offline.publicKey !== "string") return;
  const parts = offline.token.split(".");
  let exp = 0;
  try {
    exp = Number(JSON.parse(Buffer.from(parts[1] || "", "base64url").toString("utf8")).exp) || 0;
  } catch {}
  store.offlineToken = offline.token;
  store.offlinePublicKey = offline.publicKey;
  store.offlineUntil = exp ? new Date(exp * 1000).toISOString() : String(offline.expiresAt || "");
  store.cachedLicense = pickLicense(license);
}

function clearOffline() {
  store.offlineToken = "";
  store.offlinePublicKey = "";
  store.offlineUntil = "";
  store.cachedLicense = null;
}

function baseState() {
  return {
    serverUrl: store.serverUrl || DEFAULT_SERVER_URL,
    appKey: store.appKey || "",
    deviceId: store.deviceId,
    deviceName: DEVICE_NAME,
    license: null,
    activation: null,
    offline: false,
    offlineUntil: store.offlineUntil || "",
    note: store.note ?? "",
    error: "",
    code: "",
  };
}

async function getState() {
  const base = baseState();
  if (!store.licenseKey) {
    return { ...base, state: "unlicensed" };
  }
  if (!isHttpUrl(store.serverUrl) || !store.appKey) {
    return {
      ...base,
      state: "invalid",
      code: "invalid_request",
      error: "The local app setup is incomplete. Enter the server URL, app key and license key.",
    };
  }

  const result = await licenseCall(store.serverUrl, "validate", store.appKey, {
    licenseKey: store.licenseKey,
    deviceId: store.deviceId,
    deviceName: DEVICE_NAME,
  });

  if (result.networkError) {
    const offline = offlineCheck();
    if (offline.ok) {
      return {
        ...base,
        state: "active",
        offline: true,
        license: offline.license,
        message: `The licensing server cannot be reached. This device stays active with the saved offline check until ${offline.until.toLocaleDateString()}.`,
      };
    }
    return { ...base, state: "unreachable", code: "server_unreachable", error: offline.error || result.error };
  }

  if (result.ok && result.data.valid) {
    if (result.data.offline) {
      applyOffline(result.data.offline, result.data.license);
      await saveStore().catch(() => {});
    }
    return {
      ...base,
      state: "active",
      license: pickLicense(result.data.license),
      activation: pickActivation(result.data.activation),
    };
  }

  const code = String(result.data.code || "license_check_failed");
  const error = String(result.data.error || "The license could not be validated.");
  /* The server answered and the license is not valid: drop the saved offline check. */
  if (store.offlineToken || store.cachedLicense) {
    clearOffline();
    await saveStore().catch(() => {});
  }

  /* The status endpoint still returns the plan and state for a revoked or expired key. */
  let summary = null;
  if (code === "license_revoked" || code === "license_expired") {
    const status = await licenseCall(store.serverUrl, "status", store.appKey, {
      licenseKey: store.licenseKey,
    });
    if (!status.networkError) summary = pickLicense(status.data.license);
  }

  return { ...base, state: "invalid", code, error, license: summary };
}

async function activateDevice(body) {
  const has = (key) => body && Object.prototype.hasOwnProperty.call(body, key);
  const serverUrl = cleanBaseUrl(has("serverUrl") ? body.serverUrl : store.serverUrl || DEFAULT_SERVER_URL);
  const appKey = String(has("appKey") ? body.appKey : store.appKey || "").trim();
  const licenseKey = String(has("licenseKey") ? body.licenseKey : store.licenseKey || "").trim();

  if (!isHttpUrl(serverUrl)) {
    return { status: 400, body: { error: "Enter a valid server URL starting with http:// or https://." } };
  }
  if (!appKey) {
    return { status: 400, body: { error: "Enter the app key for this software." } };
  }
  if (licenseKey.length < 8) {
    return { status: 400, body: { error: "Enter a valid license key." } };
  }

  const result = await licenseCall(serverUrl, "activate", appKey, {
    licenseKey,
    deviceId: store.deviceId,
    deviceName: DEVICE_NAME,
  });
  if (result.networkError) return { status: 502, body: { error: result.error } };
  if (!result.ok || !result.data.valid) {
    return {
      status: result.status && result.status >= 400 ? result.status : 400,
      body: {
        error: String(result.data.error || "The license key could not be activated."),
        code: String(result.data.code || "license_check_failed"),
      },
    };
  }

  store.serverUrl = serverUrl;
  store.appKey = appKey;
  store.licenseKey = licenseKey;
  if (result.data.offline) applyOffline(result.data.offline, result.data.license);
  await saveStore();

  return {
    status: 200,
    body: {
      ...baseState(),
      state: "active",
      license: pickLicense(result.data.license),
      activation: pickActivation(result.data.activation),
    },
  };
}

async function deactivateDevice() {
  if (!store.licenseKey) {
    return { status: 200, body: { ...baseState(), state: "unlicensed" } };
  }

  const result = await licenseCall(store.serverUrl, "deactivate", store.appKey, {
    licenseKey: store.licenseKey,
    deviceId: store.deviceId,
    deviceName: DEVICE_NAME,
  });
  if (result.networkError) return { status: 502, body: { error: result.error } };

  if (!result.ok) {
    const code = String(result.data.code || "");
    /* If the server no longer knows the key or device, it is already free on this device. */
    if (code !== "license_not_found" && code !== "device_not_activated") {
      return {
        status: 400,
        body: { error: String(result.data.error || "Could not deactivate this device."), code },
      };
    }
  }

  clearOffline();
  store.licenseKey = "";
  await saveStore();
  return {
    status: 200,
    body: {
      ...baseState(),
      state: "unlicensed",
      message: "This device is deactivated. Enter a license key to activate it again.",
    },
  };
}

async function forgetLicense() {
  clearOffline();
  store.licenseKey = "";
  await saveStore();
  return {
    status: 200,
    body: {
      ...baseState(),
      state: "unlicensed",
      message: "Stored license key cleared. Enter a license key to activate this device.",
    },
  };
}

async function saveNote(body) {
  if (typeof body.note !== "string") {
    return { status: 400, body: { error: "Send the note as text." } };
  }
  if (body.note.length > NOTE_LIMIT) {
    return { status: 400, body: { error: `The note is too long. Keep it under ${NOTE_LIMIT} characters.` } };
  }
  store.note = body.note;
  await saveStore();
  return { status: 200, body: { ok: true, note: store.note } };
}

function sendJson(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(body));
}

function sendText(res, status, text) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
  res.end(text);
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

async function serveStatic(res, pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname === "/" ? "/index.html" : pathname);
  } catch {
    return sendText(res, 400, "Bad request.");
  }
  if (rel.includes("\0")) return sendText(res, 400, "Bad request.");
  const filePath = path.resolve(PUBLIC_DIR, `.${rel.startsWith("/") ? rel : `/${rel}`}`);
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) {
    return sendText(res, 403, "Forbidden.");
  }
  try {
    const data = await readFile(filePath);
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(data);
  } catch {
    sendText(res, 404, "Not found.");
  }
}

async function handleApi(req, res, pathname) {
  if (pathname === "/api/local/state" && req.method === "GET") {
    return sendJson(res, 200, await getState());
  }
  if (pathname === "/api/local/check" && req.method === "POST") {
    return sendJson(res, 200, await getState());
  }

  if (req.method === "POST" && ["/api/local/activate", "/api/local/note"].includes(pathname)) {
    const body = await readJson(req);
    if (!body) return sendJson(res, 400, { error: "Send a JSON object." });
    if (pathname === "/api/local/activate") {
      const result = await activateDevice(body);
      return sendJson(res, result.status, result.body);
    }
    const result = await saveNote(body);
    return sendJson(res, result.status, result.body);
  }

  if (pathname === "/api/local/deactivate" && req.method === "POST") {
    const result = await deactivateDevice();
    return sendJson(res, result.status, result.body);
  }
  if (pathname === "/api/local/forget" && req.method === "POST") {
    const result = await forgetLicense();
    return sendJson(res, result.status, result.body);
  }

  return sendJson(res, 404, { error: "Unknown local API route." });
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${HOST}:${PORT}`);
    if (url.pathname.startsWith("/api/")) {
      return await handleApi(req, res, url.pathname);
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      return sendText(res, 405, "Method not allowed.");
    }
    return await serveStatic(res, url.pathname);
  } catch (error) {
    console.error("[license-sample]", error);
    if (!res.headersSent) sendJson(res, 500, { error: "The local app server ran into an error." });
    else res.end();
  }
});

async function start() {
  store = await loadStore();
  let needsSave = false;
  if (!store) {
    store = defaultStore();
    needsSave = true;
  }
  if (!store.deviceId) {
    store.deviceId = randomUUID();
    needsSave = true;
  }
  if (needsSave) {
    try {
      await saveStore();
    } catch (error) {
      console.error("[license-sample] Could not save local data:", error.message);
    }
  }

  server.on("error", (error) => {
    if (error?.code === "EADDRINUSE") {
      console.error(`[license-sample] Port ${PORT} is already in use. Set PORT to another port and try again.`);
      process.exit(1);
    }
    console.error("[license-sample] Server error:", error);
    process.exit(1);
  });

  server.listen(PORT, HOST, () => {
    console.log(`[license-sample] Quick Notes is ready at http://${HOST}:${PORT}`);
    console.log(`[license-sample] Local data file: ${DATA_FILE}`);
  });
}

await start();
