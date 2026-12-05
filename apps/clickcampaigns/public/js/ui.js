/* Small DOM + formatting kit. No framework, no build step. */

export const esc = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export const ICONS = {
  grid: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  users: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="9" cy="8" r="3.2"/><path d="M2.8 20c0-3.4 2.8-5.6 6.2-5.6s6.2 2.2 6.2 5.6"/><path d="M16.5 5.4a3 3 0 010 5.6M18.2 20c0-2.4-.8-4-2-5"/></svg>',
  palette: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 3a9 9 0 100 18c1.4 0 2-.8 2-1.8 0-1.4-1.2-1.7-1.2-3 0-1 .8-1.8 1.9-1.8H17a4 4 0 004-4c0-4-4-7.4-9-7.4z"/><circle cx="7.5" cy="11.5" r="1"/><circle cx="10" cy="7.5" r="1"/><circle cx="15" cy="8" r="1"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M18 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',
  back: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H6M11 6l-6 6 6 6"/></svg>',
  folder: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5A2 2 0 015 5.5h4l2 2.5h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/></svg>',
  file: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/></svg>',
  download: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 12l5 5 5-5M5 20h14"/></svg>',
  audio: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14v-2a8 8 0 0116 0v2"/><rect x="3" y="13" width="4" height="7" rx="1.6"/><rect x="17" y="13" width="4" height="7" rx="1.6"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M8 5.5l11 6.5-11 6.5z"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 10-2.4 5.7"/><path d="M20 5v6h-6"/></svg>',
  stop: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  chat: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-5A8 8 0 1121 12z"/></svg>',
  wand: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l9-9M14 4l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/><path d="M19 14l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/></svg>',
  copy: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5.5A1.5 1.5 0 0013.5 4H5.5A1.5 1.5 0 004 5.5v8A1.5 1.5 0 005.5 15"/></svg>',
  book: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 016.5 3H19v18H6.5A2.5 2.5 0 014 18.5z"/><path d="M8 3v18M11.5 8h4M11.5 12h4"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  image: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="9.5" r="1.6"/><path d="M4.5 17.5l5-4.2 3.5 2.8 3-2.3 3.5 3.2"/></svg>',
  pen: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>',
};

export function hydrateIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach((node) => {
    const name = node.getAttribute("data-icon");
    if (ICONS[name]) node.innerHTML = ICONS[name];
  });
}

export function el(html) {
  const template = document.createElement("template");
  template.innerHTML = String(html).trim();
  return template.content.firstElementChild;
}

export const fmtBytes = (bytes = 0) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

export const fmtDate = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) +
    " · " + d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
};

export const timeAgo = (iso) => {
  if (!iso) return "";
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 45) return "just now";
  if (diff < 3600) return `${Math.round(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.round(diff / 3600)}h ago`;
  return `${Math.round(diff / 86400)}d ago`;
};

export function toast(message, kind = "") {
  const node = el(`<div class="toast ${kind}">${esc(message)}</div>`);
  document.getElementById("toasts").appendChild(node);
  setTimeout(() => {
    node.style.transition = "opacity .3s ease, transform .3s ease";
    node.style.opacity = "0";
    node.style.transform = "translateY(6px)";
    setTimeout(() => node.remove(), 320);
  }, 3600);
}

export function avatar(agent, size = "") {
  const agentData = agent || { initials: "??", accent: "#7b3ff2", name: "?" };
  const accent = agentData.accent || "#7b3ff2";
  const bg = `background: linear-gradient(145deg, ${accent}, ${shade(accent, -22)})`;
  return `<div class="avatar ${size}" style="${bg}" title="${esc(agentData.name || "")}">${esc(
    agentData.initials || (agentData.name || "?").slice(0, 2).toUpperCase()
  )}</div>`;
}

function shade(hex, amount) {
  const raw = hex.replace("#", "");
  const num = parseInt(raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw, 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp(((num >> 16) & 255) + amount);
  const g = clamp(((num >> 8) & 255) + amount);
  const b = clamp((num & 255) + amount);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

export const statusPill = (status = "draft") =>
  `<span class="status ${esc(status)}">${esc(
    { draft: "Draft", running: "Working", completed: "Complete", failed: "Failed", cancelled: "Cancelled" }[status] || status
  )}</span>`;

/* --------------------------------------------------------------------- modal */

export function openModal({ title, subtitle = "", body, footer, wide = false, onClose }) {
  const backdrop = el(`<div class="modal-backdrop"></div>`);
  const shell = el(`
    <div class="modal" style="${wide ? "width:min(820px,100%)" : ""}">
      <div class="modal-head">
        <div><h3>${esc(title)}</h3>${subtitle ? `<p>${esc(subtitle)}</p>` : ""}</div>
        <button class="icon-btn" data-close aria-label="Close">${ICONS.x}</button>
      </div>
      <div class="modal-body"></div>
      ${footer ? '<div class="modal-foot"></div>' : ""}
    </div>
  `);
  const bodyEl = shell.querySelector(".modal-body");
  if (typeof body === "string") bodyEl.innerHTML = body;
  else if (body) bodyEl.appendChild(body);
  if (footer) {
    const foot = shell.querySelector(".modal-foot");
    if (typeof footer === "string") foot.innerHTML = footer;
    else foot.appendChild(footer);
  }
  backdrop.appendChild(shell);
  document.getElementById("modal-root").appendChild(backdrop);

  const close = () => {
    backdrop.remove();
    document.removeEventListener("keydown", onKey);
    onClose?.();
  };
  const onKey = (event) => event.key === "Escape" && close();
  document.addEventListener("keydown", onKey);
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) close();
  });
  shell.querySelector("[data-close]").addEventListener("click", close);
  return { close, body: bodyEl, shell };
}

/* Full-screen media viewer: the image (or video) alone on a dark backdrop,
   with the actions floating above it instead of a card and metadata around it.
   Pass `items` plus `index` to step through a gallery with the arrow keys and
   the on-screen prev/next buttons; a single `url` still works. */
export function openMediaViewer({ items, index = 0, url = "", kind = "image", downloadName = "", prompt = "" } = {}) {
  const list = Array.isArray(items) && items.length ? items : [{ url, kind, downloadName, prompt }];
  const multi = list.length > 1;
  let current = Math.min(Math.max(Number(index) || 0, 0), list.length - 1);

  const viewer = el(`<div class="media-viewer" role="dialog" aria-modal="true" aria-label="Media viewer"></div>`);
  viewer.innerHTML = `
    <div class="media-viewer-actions">
      ${multi ? '<span class="mv-count" data-count></span>' : ""}
      ${multi ? '<button class="mv-btn mv-step" type="button" data-prev aria-label="Previous image" title="Previous (←)">‹</button>' : ""}
      ${multi ? '<button class="mv-btn mv-step" type="button" data-next aria-label="Next image" title="Next (→)">›</button>' : ""}
      <button class="mv-btn" type="button" data-copy ${list.every((item) => !item.prompt) ? "hidden" : ""}>Copy prompt</button>
      <a class="mv-btn mv-btn-primary" data-download download>Download</a>
      <button class="mv-btn mv-close" type="button" data-close aria-label="Close">${ICONS.x}</button>
    </div>
    <div class="media-viewer-stage"></div>`;
  document.getElementById("modal-root").appendChild(viewer);

  const stage = viewer.querySelector(".media-viewer-stage");
  const downloadEl = viewer.querySelector("[data-download]");
  const copyEl = viewer.querySelector("[data-copy]");
  const countEl = viewer.querySelector("[data-count]");
  const prevEl = viewer.querySelector("[data-prev]");
  const nextEl = viewer.querySelector("[data-next]");

  function paint() {
    const item = list[current];
    stage.innerHTML =
      item.kind === "video"
        ? `<video src="${esc(item.url)}" controls autoplay loop muted playsinline></video>`
        : `<img src="${esc(item.url)}" alt="" />`;
    downloadEl.href = item.url;
    downloadEl.setAttribute("download", item.downloadName || "");
    copyEl.hidden = !item.prompt;
    if (countEl) countEl.textContent = `${current + 1} / ${list.length}`;
    if (prevEl) prevEl.disabled = current === 0;
    if (nextEl) nextEl.disabled = current === list.length - 1;
  }

  function step(delta) {
    const next = current + delta;
    if (next < 0 || next >= list.length) return;
    current = next;
    paint();
  }

  const close = () => {
    viewer.remove();
    document.removeEventListener("keydown", onKey);
  };
  const onKey = (event) => {
    if (event.key === "Escape") return close();
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    }
  };
  document.addEventListener("keydown", onKey);
  viewer.addEventListener("click", async (event) => {
    if (event.target.closest("[data-close]") || event.target.classList.contains("media-viewer-stage")) return close();
    if (event.target.closest("[data-prev]")) return step(-1);
    if (event.target.closest("[data-next]")) return step(1);
    if (!event.target.closest("[data-copy]")) return;
    try {
      await navigator.clipboard.writeText(list[current].prompt || "");
      toast("Prompt copied", "ok");
    } catch {
      toast("Could not copy", "err");
    }
  });
  paint();
  return { close };
}

export function confirmDialog({ title, message, confirmLabel = "Delete", danger = true }) {
  return new Promise((resolve) => {
    const footer = el(`<div class="row">
      <button class="btn btn-ghost" data-cancel>Cancel</button>
      <button class="btn ${danger ? "btn-danger" : "btn-primary"}" data-ok>${esc(confirmLabel)}</button>
    </div>`);
    const modal = openModal({ title, body: `<p style="margin:0;color:var(--ink-soft)">${esc(message)}</p>`, footer, onClose: () => resolve(false) });
    footer.querySelector("[data-cancel]").addEventListener("click", () => { modal.close(); resolve(false); });
    footer.querySelector("[data-ok]").addEventListener("click", () => { resolve(true); modal.close(); });
  });
}

/* -------------------------------------------------------------------- drawer */

export function openDrawer({ title, subtitle = "", art = "", body, footer }) {
  const backdrop = el(`<div class="drawer-backdrop"></div>`);
  const shell = el(`
    <aside class="drawer" role="dialog" aria-modal="true">
      <div class="drawer-head">
        ${art ? `<div class="tile-art" style="width:64px;height:64px;flex:0 0 auto;${art.style || ""}">${art.inner || ""}</div>` : ""}
        <div style="flex:1"><h3>${esc(title)}</h3><p>${esc(subtitle)}</p></div>
        <button class="icon-btn" data-close aria-label="Close">${ICONS.x}</button>
      </div>
      <div class="drawer-body"></div>
      <div class="drawer-foot"></div>
    </aside>
  `);
  const bodyEl = shell.querySelector(".drawer-body");
  if (typeof body === "string") bodyEl.innerHTML = body;
  else if (body) bodyEl.appendChild(body);
  const foot = shell.querySelector(".drawer-foot");
  if (typeof footer === "string") foot.innerHTML = footer;
  else if (footer) foot.appendChild(footer);
  backdrop.appendChild(shell);
  document.getElementById("modal-root").appendChild(backdrop);
  const close = () => {
    backdrop.remove();
    document.removeEventListener("keydown", onKey);
  };
  const onKey = (event) => event.key === "Escape" && close();
  document.addEventListener("keydown", onKey);
  backdrop.addEventListener("click", (event) => event.target === backdrop && close());
  shell.querySelector("[data-close]").addEventListener("click", close);
  return { close, body: bodyEl, foot, shell };
}

/* ------------------------------------------------------------- mini markdown */

export function markdown(source = "") {
  const lines = esc(source).replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let inCode = false;
  let listType = null;
  let paragraph = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      out.push(`<p>${inline(paragraph.join(" "))}</p>`);
      paragraph = [];
    }
  };
  const closeList = () => {
    if (listType) {
      out.push(`</${listType}>`);
      listType = null;
    }
  };

  for (const line of lines) {
    if (/^```/.test(line.trim())) {
      flushParagraph(); closeList();
      out.push(inCode ? "</code></pre>" : "<pre><code>");
      inCode = !inCode;
      continue;
    }
    if (inCode) {
      out.push(line);
      continue;
    }
    if (!line.trim()) { flushParagraph(); closeList(); continue; }
    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      flushParagraph(); closeList();
      out.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`);
      continue;
    }
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) { flushParagraph(); closeList(); out.push("<hr>"); continue; }
    if (/^&gt;\s?/.test(line)) { flushParagraph(); closeList(); out.push(`<blockquote>${inline(line.replace(/^&gt;\s?/, ""))}</blockquote>`); continue; }
    const ul = line.match(/^\s*[-*+]\s+(.*)$/);
    if (ul) {
      flushParagraph();
      if (listType !== "ul") { closeList(); out.push("<ul>"); listType = "ul"; }
      out.push(`<li>${inline(ul[1])}</li>`);
      continue;
    }
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ol) {
      flushParagraph();
      if (listType !== "ol") { closeList(); out.push("<ol>"); listType = "ol"; }
      out.push(`<li>${inline(ol[1])}</li>`);
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line)) {
      flushParagraph(); closeList();
      const cells = line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      if (cells.every((c) => /^:?-{2,}:?$/.test(c))) { out.push("</thead><tbody>"); continue; }
      const row = `<tr>${cells.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`;
      out.push(out[out.length - 1]?.startsWith("<table") ? row : `<table>${row}`);
      continue;
    }
    paragraph.push(line.trim());
  }
  flushParagraph();
  closeList();
  if (inCode) out.push("</code></pre>");
  return out
    .join("\n")
    .replace(/<table><tr>/g, "<table><thead><tr>")
    .replace(/<\/table>/g, "</tbody></table>")
    .replace(/<tbody><\/tbody>/g, "");
}

export function inline(text) {
  return text
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|\W)\*([^*]+)\*/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
}

export const fileExt = (name) => (name.includes(".") ? name.split(".").pop().toLowerCase() : "txt");

export const extLabel = { md: "md", html: "html", css: "css", txt: "txt", csv: "csv", json: "json" };
