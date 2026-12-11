import {
  esc,
  hydrateIcons,
  avatar,
  statusPill,
  toast,
  timeAgo,
  fmtDate,
  fmtBytes,
  confirmDialog,
  openModal,
  openMediaViewer,
} from "../ui.js";
import { ratioOptions, ratioById } from "../aspects.js";

export default async function render(view, ctx) {
  const { api, state, params } = ctx;
  let campaign;
  try {
    campaign = await api.campaign(params.id);
  } catch (err) {
    view.innerHTML = `<div class="empty"><div class="empty-art">?</div><h3>Campaign not found</h3><p>It may have been deleted.</p><a class="btn btn-primary" href="#/dashboard" style="margin-top:12px">Back to campaigns</a></div>`;
    return;
  }

  if (campaign.bookId) {
    window.location.hash = `#/book/${campaign.bookId}`;
    return;
  }

  let source = null;
  let repaintTimer = null;
  const roster = (campaign.agents || []).map((slug) => state.agents.find((a) => a.slug === slug) || { slug, name: slug, initials: slug.slice(0, 2).toUpperCase() });

  const paint = () => {
    const c = campaign;
    const fileCount = (c.outputs || []).reduce((n, o) => n + (o.files?.length || 0), 0);
    const brand = c.brand;
    const running = c.running || c.status === "running";

    view.innerHTML = `
      <div class="row-between" style="margin-bottom:8px">
        <a class="btn btn-ghost btn-sm" href="#/dashboard">← Campaigns</a>
        <div class="row">
          <button class="btn btn-outline btn-sm" id="gen-image" type="button"><span data-icon="sparkle"></span> Image</button>
          <a class="btn btn-outline btn-sm" href="#/campaign/${c.id}/files"><span data-icon="folder"></span> Files (${fileCount})</a>
          ${
            running
              ? `<button class="btn btn-outline btn-sm" id="cancel-run"><span data-icon="stop"></span> Cancel run</button>`
              : `<button class="btn btn-primary btn-sm" id="run-again"><span data-icon="play"></span> ${c.status === "completed" ? "Run again" : "Start run"}</button>`
          }
          <button class="icon-btn" id="delete-campaign" title="Delete campaign"><span data-icon="trash"></span></button>
        </div>
      </div>

      <div class="page-head" style="margin-bottom:16px">
        <div>
          <div class="eyebrow">${esc(c.engine === "n8n" ? "n8n workflow" : "built-in runner")} · ${esc(c.settings?.model || "")}</div>
          <h1>${esc(c.name)}</h1>
          <div class="row" style="margin-top:8px">
            ${statusPill(running ? "running" : c.status)}
            <span class="hint">${roster.length} specialists · ${fileCount} files · created ${fmtDate(c.createdAt)}</span>
          </div>
        </div>
      </div>

      <div class="split">
        <section class="card">
          <div class="card-head" style="padding:16px 18px 0;margin-bottom:8px">
            <div>
              <h3>Live workspace</h3>
              <p>The team works in sequence — Alex sets direction, then specialists build from it.</p>
            </div>
          </div>
          <div style="padding:0 16px 14px">
            <div class="feed" id="feed"></div>
            <div class="composer">
              <div class="row" style="margin-bottom:8px">
                <select id="chat-agent" style="max-width:260px">
                  <option value="">All specialists (save as direction)</option>
                  ${roster.map((a) => `<option value="${a.slug}">${esc(a.name)} — ${esc(a.role)}</option>`).join("")}
                </select>
                <span class="hint" id="chat-hint">Send a note the whole team should follow.</span>
              </div>
              <div class="composer-row">
                <textarea id="chat-input" placeholder="e.g. The audience is skeptical of supplements — keep claims modest and lean on the 30-day guarantee."></textarea>
                <button class="btn btn-primary" id="chat-send"><span data-icon="chat"></span> Send</button>
              </div>
            </div>
          </div>
        </section>

        <aside class="stack">
          <div class="card card-pad">
            <div class="row-between" style="margin-bottom:10px">
              <h3 style="margin:0;font-size:14.5px">Team</h3>
              <span class="chip chip-quiet">${roster.length}</span>
            </div>
            <div id="team-list">${teamRows()}</div>
          </div>

          <div class="card card-pad">
            <h3 style="margin:0 0 10px;font-size:14.5px">Campaign</h3>
            <dl class="kv" style="grid-template-columns:104px 1fr">
              <dt>Offer</dt><dd>${esc(c.brief?.offer || "—")}</dd>
              <dt>Audience</dt><dd>${esc((c.brief?.audience || "—").slice(0, 120))}</dd>
              <dt>Goal</dt><dd>${esc(c.brief?.goal || "—")}</dd>
              <dt>Brand</dt><dd>${brand ? esc(brand.name) : "—"}</dd>
              <dt>Funnels</dt><dd>${(c.selections?.funnels || []).length || "—"}</dd>
              <dt>Tasks</dt><dd>${(c.selections?.tasks || []).length || "—"}</dd>
            </dl>
            ${
              brand?.colors?.length
                ? `<div class="swatches" style="margin-top:10px">${brand.colors
                    .map((col) => `<span class="swatch" style="width:22px;height:22px;border-radius:6px;background:${esc(col)}"></span>`)
                    .join("")}</div>`
                : ""
            }
          </div>

          <div class="card card-pad">
            <div class="row-between" style="margin-bottom:8px">
              <h3 style="margin:0;font-size:14.5px">Visuals</h3>
              <span class="chip chip-quiet">${(c.images || []).length}</span>
            </div>
            ${
              (c.images || []).length
                ? `<div class="inv-grid inv-grid-sm" id="visuals">${c.images
                    .map(
                      (image) => `<figure class="inv-card">
                        <div class="inv-media" data-open-visual="${esc(image.assetId)}" title="Open full size" role="button" tabindex="0">
                          <img src="${esc(image.url)}" alt="${esc((image.prompt || "").slice(0, 100))}" loading="lazy" />
                        </div>
                        <figcaption><a class="hint" style="font-size:11px" href="${esc(image.url)}" download>Download</a></figcaption>
                      </figure>`
                    )
                    .join("")}</div>`
                : `<p class="hint" style="margin:0">Blog heroes, pin art and post images for this campaign land here.</p>`
            }
            <button class="btn btn-outline btn-sm" type="button" id="gen-image-side" style="margin-top:10px"><span data-icon="sparkle"></span> Generate image</button>
          </div>

          ${
            c.brief?.notes || c.brief?.differentiators
              ? `<div class="card card-pad">
                  <h3 style="margin:0 0 8px;font-size:14.5px">Brief notes</h3>
                  <p class="hint" style="margin:0">${esc(c.brief?.differentiators || c.brief?.notes || "")}</p>
                </div>`
              : ""
          }
        </aside>
      </div>
    `;

    const feed = view.querySelector("#feed");
    feed.innerHTML = "";
    (c.events || []).slice(-120).forEach((event) => feed.appendChild(eventNode(event)));
    feed.scrollTop = feed.scrollHeight;

    hydrateIcons(view);
    bind();
  };

  function teamRows() {
    const outputs = campaign.outputs || [];
    return roster
      .map((a) => {
        const out = outputs.find((o) => o.agentSlug === a.slug);
        const working = !out && (campaign.events || []).some((e) => e.type === "agent.started" && e.agent === a.slug) && campaign.status === "running";
        const stateLabel = out ? "delivered" : working ? "working…" : "queued";
        return `<div class="specialist-row" data-agent-row="${a.slug}">
          ${avatar(a, "sm")}
          <div class="meta">
            <div class="nm">${esc(a.name)}</div>
            <div class="rl">${esc(a.role)}</div>
            ${
              out
                ? `<div class="row" style="gap:4px;margin-top:4px">${(out.files || [])
                    .map((f) => `<a class="file-pill" style="padding:2px 6px;font-size:10.5px" href="#/campaign/${campaign.id}/files?file=${encodeURIComponent(f)}">${esc(f)}</a>`)
                    .join("")}${
                    out.promptFile
                      ? `<button type="button" class="btn btn-ghost btn-sm" style="padding:2px 6px;font-size:10.5px" data-prompt-agent="${esc(a.slug)}" title="See the exact prompt this run used">Prompt used</button>`
                      : ""
                  }</div>`
                : ""
            }
          </div>
          <div class="state" style="color:${out ? "var(--green)" : working ? "var(--brand)" : "var(--muted)"}">${stateLabel}</div>
        </div>`;
      })
      .join("");
  }

  function eventNode(event) {
    const node = document.createElement("div");
    node.className = "event";
    const agent = roster.find((a) => a.slug === event.agent);
    const when = `<span class="when">${timeAgo(event.at)}</span>`;

    if (event.type === "note") {
      node.classList.add("note");
      node.innerHTML = `<div class="avatar sm" style="background:#2563eb">YOU</div>
        <div class="body"><div class="who">You ${when}</div><div class="text">${esc(event.message)}</div></div>`;
      return node;
    }
    if (event.type === "system") {
      node.classList.add("system");
      node.innerHTML = `<div class="avatar sm" style="background:#475569">CC</div>
        <div class="body"><div class="who">Workspace ${when}</div><div class="text">${esc(event.message)}</div></div>`;
      return node;
    }
    if (event.type === "run.started" || event.type === "run.completed" || event.type === "run.cancelled" || event.type === "run.failed") {
      node.classList.add("system");
      if (event.type === "run.failed") node.classList.add("failed");
      node.innerHTML = `<div class="avatar sm" style="background:${event.type === "run.completed" ? "#12a37b" : event.type === "run.failed" ? "#d93a3a" : "#7b3ff2"}">${event.type === "run.failed" ? "!" : event.type === "run.completed" ? "✓" : "▶"}</div>
        <div class="body"><div class="who">${event.type === "run.completed" ? "Run complete" : event.type === "run.failed" ? "Run failed" : event.type === "run.cancelled" ? "Run cancelled" : "Run started"} ${when}</div>
        <div class="text">${esc(event.message || "")}</div></div>`;
      return node;
    }

    if (event.type === "agent.file") {
      node.innerHTML = `<div class="avatar sm" style="background:${esc(event.accent || "#7b3ff2")}">${esc((event.name || "?")[0])}</div>
        <div class="body"><div class="who">${esc(event.name || "Specialist")} <span class="role">saved a file</span> ${when}</div>
          <div class="files"><a class="file-pill" href="#/campaign/${campaign.id}/files?file=${encodeURIComponent(event.file)}">${esc(event.file)} <span class="hint">${fmtBytes(event.bytes || 0)}</span></a></div>
        </div>`;
      return node;
    }

    if (event.type === "agent.started") {
      node.classList.add("agent");
      node.innerHTML = `${avatar(agent || { name: event.name, accent: event.accent }, "sm")}
        <div class="body"><div class="who">${esc(event.name || agent?.name || "Specialist")} <span class="role">${esc(event.role || agent?.role || "")}</span> ${when}</div>
          <div class="text">${esc(event.message || "Working…")}<span class="typing"><i></i><i></i><i></i></span></div></div>`;
      return node;
    }

    if (event.type === "agent.finished") {
      node.classList.add("agent");
      node.innerHTML = `${avatar(agent || { name: event.name, accent: event.accent }, "sm")}
        <div class="body"><div class="who">${esc(event.name || agent?.name || "Specialist")} <span class="role">delivered</span> ${when}</div>
          ${event.note ? `<div class="text">${esc(event.note)}</div>` : ""}
          <div class="files">${(event.files || [])
            .map((f) => `<a class="file-pill" href="#/campaign/${campaign.id}/files?file=${encodeURIComponent(f)}">${esc(f)}</a>`)
            .join("")}</div>
        </div>`;
      return node;
    }

    if (event.type === "agent.failed") {
      node.classList.add("failed");
      node.innerHTML = `<div class="avatar sm" style="background:#d93a3a">!</div>
        <div class="body"><div class="who">${esc(event.name || "Specialist")} <span class="role">hit an error</span> ${when}</div><div class="text">${esc(event.message)}</div></div>`;
      return node;
    }

    node.innerHTML = `<div class="body"><div class="who">${esc(event.type)} ${when}</div><div class="text">${esc(event.message || "")}</div></div>`;
    return node;
  }

  function appendEvent(event) {
    const feed = view.querySelector("#feed");
    if (!feed) return;
    feed.appendChild(eventNode(event));
    feed.scrollTop = feed.scrollHeight;

    // Update the specialist row state in place.
    if (event.agent && event.type === "agent.started") {
      const row = view.querySelector(`[data-agent-row="${event.agent}"] .state`);
      if (row) {
        row.textContent = "working…";
        row.style.color = "var(--brand)";
      }
    }
    if (event.type === "agent.finished" || event.type === "agent.file") {
      const row = view.querySelector(`[data-agent-row="${event.agent}"] .state`);
      if (row) {
        row.textContent = "delivered";
        row.style.color = "var(--green)";
      }
    }
  }

  async function reload() {
    try {
      campaign = await api.campaign(params.id);
      paint();
    } catch {
      /* ignore */
    }
  }

  function scheduleReload() {
    clearTimeout(repaintTimer);
    repaintTimer = setTimeout(reload, 900);
  }

  function connect() {
    source?.close();
    source = new EventSource(`/campaignlane/api/campaigns/${campaign.id}/stream`);
    source.addEventListener("update", (message) => {
      try {
        const event = JSON.parse(message.data);
        appendEvent(event);
        if (["run.completed", "run.failed", "run.cancelled"].includes(event.type)) {
          if (event.type === "run.completed") toast("Campaign run complete", "ok");
          if (event.type === "run.failed") toast(event.message || "Run failed", "err");
          scheduleReload();
        }
        if (event.type === "agent.file") scheduleReload();
      } catch (err) {
        console.warn("bad event", err);
      }
    });
    source.onerror = () => {
      /* browser retries automatically */
    };
  }

  async function openPromptUsed(slug) {
    let payload;
    try {
      payload = await api.agentPrompt(campaign.id, slug);
    } catch (err) {
      return toast(err.message, "err");
    }
    const snap = payload.snapshot || {};
    const files = snap.files || payload.files || [];
    const body = document.createElement("div");
    body.className = "stack";
    body.innerHTML = `
      <div class="row" style="gap:6px">
        <span class="chip chip-quiet">${esc(snap.model || "model")}</span>
        <span class="chip chip-quiet">${esc(snap.engine === "n8n" ? "n8n" : "built-in runner")}</span>
        <span class="chip chip-quiet">temp ${esc(String(snap.temperature ?? "—"))}</span>
        <span class="chip chip-quiet">${esc(snap.promptHash || "no hash")}</span>
        ${snap.customSystem ? '<span class="chip">Custom system prompt</span>' : ""}
        ${snap.extraRules ? '<span class="chip">Extra rules</span>' : ""}
      </div>
      <p class="hint" style="margin:0">Recorded ${esc(fmtDate(snap.finishedAt || snap.dispatchedAt || snap.runAt))} · files: ${esc(
        files.join(", ") || "—"
      )}</p>
      <div class="field"><label>System prompt</label><pre class="code" style="max-height:240px">${esc(snap.system || "")}</pre></div>
      <div class="field"><label>Task prompt</label><pre class="code" style="max-height:300px">${esc(snap.user || "")}</pre></div>
    `;
    const footer = document.createElement("div");
    footer.className = "row";
    footer.innerHTML = `<button class="btn btn-ghost" data-cancel>Close</button>
      <button class="btn btn-outline" data-copy-system>Copy system prompt</button>
      <button class="btn btn-primary" data-copy-user>Copy task prompt</button>`;
    const modal = openModal({
      title: `${snap.agentName || slug} — prompt used`,
      subtitle: "The exact text sent to the model, recorded with this run.",
      body,
      footer,
      wide: true,
    });

    const copy = async (text, label) => {
      try {
        await navigator.clipboard.writeText(text);
        toast(`${label} copied`, "ok");
      } catch {
        toast("Clipboard blocked — select the text and copy manually", "err");
      }
    };
    footer.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
    footer.querySelector("[data-copy-system]").addEventListener("click", () => copy(snap.system || "", "System prompt"));
    footer.querySelector("[data-copy-user]").addEventListener("click", () => copy(snap.user || "", "Task prompt"));
  }

  async function openImageGenerator() {
    let invoke;
    try {
      invoke = await api.invoke();
    } catch (err) {
      return toast(err.message, "err");
    }
    if (!invoke.reachable) return toast("The local image studio is not running. Start it from Image Creator and try again.", "err");
    const models = invoke.models?.image || [];
    if (!models.length) return toast("No image model is installed in the local studio.", "err");

    const brand = campaign.brand;
    const seedPrompt = [
      campaign.brief?.product || campaign.name,
      campaign.brief?.description,
      brand?.name ? `for ${brand.name}` : "",
      brand?.colors?.length ? `palette ${brand.colors.join(", ")}` : "",
      "editorial photography, soft directional light, high detail",
    ]
      .filter(Boolean)
      .join(". ");

    const body = document.createElement("div");
    body.className = "stack";
    body.innerHTML = `
      <div class="field"><label>Prompt</label><textarea id="camp-image-prompt" style="min-height:120px">${esc(seedPrompt)}</textarea></div>
      <div class="row" style="gap:8px;align-items:flex-end">
        <div class="field" style="flex:1"><label>Model</label><select id="camp-image-model">${models
          .map((model) => `<option value="${esc(model.key)}">${esc(model.label)}</option>`)
          .join("")}</select></div>
        <div class="field" style="flex:1"><label>Aspect ratio</label><select id="camp-image-size">${ratioOptions({
          selected: "16:9",
        })}</select></div>
      </div>
      <p class="hint" style="margin:0">Renders on your own GPU and is added to this campaign's Visuals when it finishes.</p>`;
    const footer = document.createElement("div");
    footer.className = "row";
    footer.innerHTML = `<button class="btn btn-ghost" type="button" data-cancel>Cancel</button><button class="btn btn-primary" type="button" data-go>Generate</button>`;
    const modal = openModal({ title: "Generate a campaign image", subtitle: campaign.name, body, footer });
    footer.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
    const go = footer.querySelector("[data-go]");
    go.addEventListener("click", async () => {
      const prompt = body.querySelector("#camp-image-prompt").value.trim();
      if (!prompt) return toast("Write a prompt first", "err");
      const { width, height } = ratioById(body.querySelector("#camp-image-size").value);
      go.disabled = true;
      go.textContent = "Queuing…";
      try {
        const before = (campaign.images || []).length;
        await api.invokeGenerate({
          kind: "image",
          prompt,
          modelKey: body.querySelector("#camp-image-model").value,
          width,
          height,
          steps: 30,
          cfgScale: 6,
          target: { type: "campaign", id: campaign.id },
          targetLabel: campaign.name,
        });
        modal.close();
        toast("Image queued — it lands in Visuals when it finishes", "ok");
        waitForImage(before);
      } catch (err) {
        go.disabled = false;
        go.textContent = "Generate";
        toast(err.message, "err");
      }
    });
  }

  async function waitForImage(before) {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 4000));
      try {
        const fresh = await api.campaign(campaign.id);
        if ((fresh.images || []).length > before) {
          campaign = fresh;
          paint();
          toast("Image added to Visuals", "ok");
          return;
        }
      } catch {
        // Keep polling; a transient error should not stop the wait.
      }
    }
    toast("Still rendering — it appears in Visuals when it finishes.");
  }

  function openVisual(image) {
    const images = campaign.images || [];
    const index = images.findIndex((item) => item.assetId === image.assetId);
    openMediaViewer({
      items: images.map((item) => ({
        url: item.url,
        downloadName: item.file || item.url.split("/").pop(),
        prompt: item.prompt || "",
      })),
      index: index < 0 ? 0 : index,
    });
  }

  function bind() {
    view.querySelector("#gen-image")?.addEventListener("click", openImageGenerator);
    view.querySelector("#gen-image-side")?.addEventListener("click", openImageGenerator);
    view.querySelector("#visuals")?.addEventListener("click", (event) => {
      const open = event.target.closest("[data-open-visual]");
      if (!open) return;
      const image = (campaign.images || []).find((item) => item.assetId === open.getAttribute("data-open-visual"));
      if (image) openVisual(image);
    });

    view.querySelector("#team-list")?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-prompt-agent]");
      if (button) openPromptUsed(button.getAttribute("data-prompt-agent"));
    });

    view.querySelector("#run-again")?.addEventListener("click", async () => {
      try {
        await api.run(campaign.id, campaign.settings?.engine);
        toast("Run started", "ok");
        await reload();
      } catch (err) {
        toast(err.message, "err");
      }
    });
    view.querySelector("#cancel-run")?.addEventListener("click", async () => {
      await api.cancel(campaign.id);
      toast("Stopping after the current step…");
      scheduleReload();
    });
    view.querySelector("#delete-campaign")?.addEventListener("click", async () => {
      const ok = await confirmDialog({
        title: "Delete campaign?",
        message: "The record and all delivered files will be removed from outputs/.",
      });
      if (!ok) return;
      await api.deleteCampaign(campaign.id);
      toast("Campaign deleted");
      window.location.hash = "#/dashboard";
    });

    const select = view.querySelector("#chat-agent");
    select?.addEventListener("change", () => {
      const hint = view.querySelector("#chat-hint");
      const agent = roster.find((a) => a.slug === select.value);
      hint.textContent = agent
        ? `Sends to ${agent.name} and re-runs only their files.`
        : "Send a note the whole team should follow.";
    });

    view.querySelector("#chat-send")?.addEventListener("click", async () => {
      const input = view.querySelector("#chat-input");
      const message = input.value.trim();
      if (!message) return toast("Write a note first", "err");
      const agent = select.value;
      input.value = "";
      try {
        if (agent) {
          await api.runAgent(campaign.id, agent, message);
          toast(`Re-running ${roster.find((a) => a.slug === agent)?.name || agent} with your note`, "ok");
          await reload();
        } else {
          await api.addNote(campaign.id, message);
          toast("Saved as campaign direction — it applies on the next run", "ok");
        }
      } catch (err) {
        toast(err.message, "err");
      }
    });

    view.querySelector("#chat-input")?.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        view.querySelector("#chat-send").click();
      }
    });
  }

  paint();
  connect();

  return () => {
    source?.close();
    clearTimeout(repaintTimer);
  };
}
