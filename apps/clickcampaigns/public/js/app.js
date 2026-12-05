import { api } from "./api.js";
import { hydrateIcons, toast, esc } from "./ui.js";

export const state = {
  agents: [],
  catalog: { funnels: [], tasks: [] },
  brands: [],
  health: null,
  campaigns: [],
};

const ctx = { api, state, toast, esc, refresh: () => loadCore(false) };

async function loadCore(showErrors = true) {
  try {
    const [health, agents, catalog, brands, campaigns] = await Promise.all([
      api.health().catch(() => null),
      api.agents(),
      api.catalog(),
      api.brands(),
      api.campaigns(),
    ]);
    Object.assign(state, { health, agents, catalog, brands, campaigns });
    paintEngine();
  } catch (err) {
    if (showErrors) toast(`Could not reach the local server: ${err.message}`, "err");
  }
}

function paintEngine() {
  const node = document.getElementById("engine-status");
  const note = document.getElementById("engine-note");
  if (!node) return;
  const health = state.health;
  if (!health) {
    node.className = "engine-status bad";
    node.innerHTML = '<span class="dot"></span> Server offline';
    note.textContent = "Start the app with npm start.";
    return;
  }
  if (health.apiKeySet === false) {
    node.className = "engine-status bad";
    node.innerHTML = '<span class="dot"></span> OpenRouter key missing';
    note.textContent = "Add OPENROUTER_API_KEY to .env on the server and restart the app.";
  } else if (health.aiReady ?? health.ollama) {
    node.className = "engine-status ok";
    node.innerHTML = `<span class="dot"></span> OpenRouter ready`;
    const model = health.defaultModel || "no model selected";
    note.textContent = `${model}${health.n8nConfigured ? " · n8n connected" : " · built-in engine"}`;
  } else {
    node.className = "engine-status bad";
    node.innerHTML = '<span class="dot"></span> OpenRouter not reachable';
    note.textContent = "Check the API key and that the server can reach openrouter.ai, then refresh.";
  }
}

/* ------------------------------------------------------------------- routing */

const ROUTES = [
  { name: "dashboard", pattern: /^#\/dashboard$/, view: () => import("./views/dashboard.js") },
  { name: "new", pattern: /^#\/new$/, view: () => import("./views/wizard.js") },
  { name: "campaign", pattern: /^#\/campaign\/([\w-]+)$/, view: () => import("./views/workspace.js"), params: (m) => ({ id: m[1] }) },
  { name: "files", pattern: /^#\/campaign\/([\w-]+)\/files$/, view: () => import("./views/files.js"), params: (m) => ({ id: m[1] }) },
  { name: "bible", pattern: /^#\/bible$/, view: () => import("./views/bible.js") },
  { name: "bible-project", pattern: /^#\/bible\/([\w-]+)$/, view: () => import("./views/bible.js"), params: (m) => ({ id: m[1] }) },
  { name: "builder", pattern: /^#\/builder$/, view: () => import("./views/builder.js") },
  { name: "builder-project", pattern: /^#\/builder\/([\w-]+)$/, view: () => import("./views/builder.js"), params: (m) => ({ id: m[1] }) },
  { name: "articles", pattern: /^#\/articles$/, view: () => import("./views/articles.js") },
  { name: "article-batch", pattern: /^#\/articles\/([\w-]+)$/, view: () => import("./views/articles.js"), params: (m) => ({ id: m[1] }) },
  { name: "books", pattern: /^#\/books$/, view: () => import("./views/books.js") },
  { name: "book-new", pattern: /^#\/books\/new$/, view: () => import("./views/books.js"), params: () => ({ create: true }) },
  { name: "book", pattern: /^#\/book\/([\w-]+)$/, view: () => import("./views/books.js"), params: (m) => ({ id: m[1] }) },
  { name: "brands", pattern: /^#\/brands$/, view: () => import("./views/brands.js") },
  { name: "agents", pattern: /^#\/agents$/, view: () => import("./views/agents.js") },
  { name: "prompts", pattern: /^#\/prompts$/, view: () => import("./views/prompts.js") },
  { name: "research", pattern: /^#\/research$/, view: () => import("./views/research.js") },
  { name: "pinterest", pattern: /^#\/pinterest$/, view: () => import("./views/pinterest.js") },
  { name: "invoke", pattern: /^#\/invoke$/, view: () => import("./views/invoke.js") },
  { name: "audio", pattern: /^#\/audio$/, view: () => import("./views/audio.js") },
  { name: "studio", pattern: /^#\/audio\/([\w-]+)$/, view: () => import("./views/studio.js"), params: (m) => ({ id: m[1] }) },
];

let currentCleanup = null;

async function route() {
  const fullHash = window.location.hash || "#/dashboard";
  const hash = fullHash.split("?")[0];
  const view = document.getElementById("view");
  const match = ROUTES.map((r) => ({ route: r, m: hash.match(r.pattern) })).find((x) => x.m);
  document.querySelectorAll("[data-nav]").forEach((node) => {
    const nav = node.getAttribute("data-nav");
    node.classList.toggle(
      "active",
      (nav === "dashboard" && /^#\/(dashboard)?$/.test(hash)) ||
        (nav === "new" && hash.startsWith("#/new")) ||
        (nav === "agents" && hash.startsWith("#/agents")) ||
        (nav === "books" && hash.startsWith("#/book")) ||
        (nav === "builder" && hash.startsWith("#/builder")) ||
        (nav === "articles" && hash.startsWith("#/articles")) ||
        (nav === "bible" && hash.startsWith("#/bible")) ||
        (nav === "prompts" && hash.startsWith("#/prompts")) ||
        (nav === "research" && hash.startsWith("#/research")) ||
        (nav === "pinterest" && hash.startsWith("#/pinterest")) ||
        (nav === "invoke" && hash.startsWith("#/invoke")) ||
        (nav === "audio" && hash.startsWith("#/audio")) ||
        (nav === "brands" && hash.startsWith("#/brands")) ||
        (nav === "dashboard" && hash.startsWith("#/campaign"))
    );
  });

  if (!match) {
    window.location.hash = "#/dashboard";
    return;
  }

  if (typeof currentCleanup === "function") {
    currentCleanup();
    currentCleanup = null;
  }

  view.innerHTML = `<div class="loading"><div class="spinner"></div><span>Loading…</span></div>`;
  try {
    const module = await match.route.view();
    const params = match.route.params ? match.route.params(match.m) : {};
    const cleanup = await module.default(view, { ...ctx, params });
    if (typeof cleanup === "function") currentCleanup = async () => cleanup();
  } catch (err) {
    console.error(err);
    view.innerHTML = `<div class="empty"><div class="empty-art">!</div><h3>Something went wrong</h3><p>${esc(err.message)}</p></div>`;
  }
  hydrateIcons(document);
  window.scrollTo({ top: 0, behavior: "instant" });
}

window.addEventListener("hashchange", route);
window.addEventListener("DOMContentLoaded", async () => {
  hydrateIcons(document);
  await loadCore();
  route();
});
