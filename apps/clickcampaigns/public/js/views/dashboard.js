import { esc, statusPill, avatar, hydrateIcons, fmtDate, toast, confirmDialog } from "../ui.js";

export default async function render(view, ctx) {
  const { api, state } = ctx;
  state.campaigns = await api.campaigns().catch(() => state.campaigns);

  const campaigns = state.campaigns;
  const files = campaigns.reduce((sum, c) => sum + (c.deliverables || 0), 0);
  const model = state.health?.defaultModel || "openrouter";

  view.innerHTML = `
    <section class="hero">
      <span class="chip chip-quiet" style="background:rgba(255,255,255,.16);color:#fff;border-color:rgba(255,255,255,.25)">
        openrouter · private workspace
      </span>
      <h1>Your whole marketing team, on this machine.</h1>
      <p>Brief a campaign, and ${state.agents.length} specialists plan it, write it and package the files for you. Nothing leaves your computer.</p>
      <div class="row">
        <a class="btn btn-primary btn-lg" href="#/new">${state.agents.length ? "Start a campaign" : "Start a campaign"} →</a>
        <a class="btn btn-outline btn-lg" href="#/agents">Meet the specialists</a>
      </div>
    </section>

    <div class="stats">
      <div class="stat"><div class="k">Campaigns</div><div class="v">${campaigns.length}</div><div class="s">${campaigns.filter((c) => c.status === "running").length} running now</div></div>
      <div class="stat"><div class="k">Files delivered</div><div class="v">${files}</div><div class="s">in outputs/</div></div>
      <div class="stat"><div class="k">Specialists</div><div class="v">${state.agents.length}</div><div class="s">ready to collaborate</div></div>
      <div class="stat"><div class="k">Model</div><div class="v" style="font-size:16px;margin-top:9px">${esc(model)}</div><div class="s">${state.health?.n8nConfigured ? "n8n connected" : "built-in runner"}</div></div>
    </div>

    <h2 class="section-title">Ways to start</h2>
    <div class="grid grid-3">
      ${quickStart("wizard", "Campaign wizard", "Answer a few questions, then every specialist works in parallel on one brief.", ["Strategy", "Copy", "Design", "Delivery"], "linear-gradient(135deg,#7b3ff2,#a855f7)")}
      ${quickStart("funnel", "Build a funnel", "Pick a proven funnel, choose the pages you want, and have the team write and build them.", ["Funnels", "Pages", "Copy"], "linear-gradient(135deg,#2f9e8f,#38bdf8)")}
      ${quickStart("single", "One specialist task", "Send a single brief to one expert — a VSL, a launch email, a keyword map.", ["Fast", "Focused"], "linear-gradient(135deg,#ff5f8f,#ffa45c)")}
      ${quickStart("books", "Build a KDP book", "Four market analyses, research, an outlined story and every chapter as its own file, plus the Amazon listing.", ["KDP", "Chapters", "Metadata"], "linear-gradient(135deg,#0f766e,#14b8a6)")}
    </div>

    <div class="row-between" style="margin:28px 0 12px">
      <h2 class="section-title" style="margin:0">Recent campaigns</h2>
      <a class="btn btn-outline btn-sm" href="#/new">New campaign ${""}</a>
    </div>
    <div class="card" id="campaign-list"></div>
  `;

  const list = view.querySelector("#campaign-list");
  if (!campaigns.length) {
    list.innerHTML = `<div class="empty" style="border:0;background:transparent">
      <div class="empty-art" data-icon="sparkle"></div>
      <h3>No campaigns yet</h3>
      <p>Your first campaign takes about two minutes to brief. The run itself happens in the background.</p>
      <a class="btn btn-primary" href="#/new" style="margin-top:12px">Create your first campaign</a>
    </div>`;
  } else {
    list.innerHTML = `<div class="list">${campaigns
      .map((c) => {
        const roster = (c.agents || []).slice(0, 5);
        const href = c.bookId ? `#/book/${c.bookId}` : `#/campaign/${c.id}`;
        return `<div class="list-row" data-open="${c.id}" data-href="${href}" style="cursor:pointer">
          <div class="avatar-stack">${roster
            .map((slug) => {
              const a = state.agents.find((x) => x.slug === slug);
              return avatar(a || { name: slug, initials: slug.slice(0, 2).toUpperCase() }, "sm");
            })
            .join("")}</div>
          <div class="list-main">
            <div class="list-title">${esc(c.name)} ${c.bookId ? '<span class="chip chip-quiet">Book</span>' : ""} ${statusPill(c.running ? "running" : c.status)}</div>
            <div class="list-sub">
              <span>${(c.agents || []).length} specialists</span>
              <span>${c.deliverables || 0} files</span>
              <span>${esc(c.settings?.model || "openrouter")}</span>
              <span>${fmtDate(c.createdAt)}</span>
            </div>
          </div>
          <div class="list-actions">
            <a class="btn btn-ghost btn-sm" href="${href}" data-stop>${c.bookId ? "Book files" : "Files"}</a>
            <a class="btn btn-outline btn-sm" href="${href}" data-stop>${c.bookId ? "Open book" : "Open"}</a>
            ${c.bookId ? "" : `<button class="icon-btn" data-delete="${c.id}" title="Delete campaign">✕</button>`}
          </div>
        </div>`;
      })
      .join("")}</div>`;
  }

  list.addEventListener("click", async (event) => {
    const del = event.target.closest("[data-delete]");
    if (del) {
      event.stopPropagation();
      const ok = await confirmDialog({
        title: "Delete this campaign?",
        message: "The campaign record and every file in its output folder will be removed. This cannot be undone.",
      });
      if (!ok) return;
      await api.deleteCampaign(del.getAttribute("data-delete"));
      toast("Campaign deleted");
      ctx.refresh().then(() => render(view, ctx));
      return;
    }
    if (event.target.closest("[data-stop]")) return;
    const row = event.target.closest("[data-open]");
    if (row)
      window.location.hash = row.getAttribute("data-href") || `#/campaign/${row.getAttribute("data-open")}`;
  });

  view.querySelectorAll("[data-start]").forEach((node) => {
    node.addEventListener("click", () => {
      const mode = node.getAttribute("data-start");
      window.location.hash =
        mode === "wizard" ? "#/new" : mode === "books" ? "#/books" : `#/new?mode=${mode}`;
    });
  });

  hydrateIcons(view);
}

function quickStart(mode, title, body, tags, gradient) {
  return `<button class="tile" data-start="${mode}" style="padding:0;text-align:left">
    <div class="tile-art" style="background:${gradient};border-radius:0;height:78px">
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2 5.5L19.5 10 14 12l-2 5.5L10 12 4.5 10 10 8.5z"/><path d="M18.5 16l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9z"/></svg>
    </div>
    <div style="padding:4px 16px 16px">
      <div class="tile-title" style="font-size:15px">${title}</div>
      <div class="tile-sub" style="margin-top:4px">${body}</div>
      <div class="row" style="margin-top:10px">${tags.map((t) => `<span class="chip chip-quiet">${t}</span>`).join("")}</div>
    </div>
  </button>`;
}
