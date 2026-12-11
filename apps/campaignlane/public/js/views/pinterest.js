import { esc, hydrateIcons, toast, openModal, confirmDialog, fmtDate } from "../ui.js";

const STATUS_LABEL = { idea: "Idea", scheduled: "Scheduled", published: "Published" };

export default async function render(view, ctx) {
  const { api, state } = ctx;
  let data = await api.pinterest().catch((err) => ({
    pins: [],
    research: [],
    boards: [],
    pinterestBoards: [],
    boardsError: "",
    connection: { configured: false, ok: false, error: err.message, account: null },
    inspector: { exists: false, path: "" },
  }));
  const notebooks = await api.research().catch(() => []);
  let editingId = null;
  let filter = "all";

  view.innerHTML = `
    <div class="page-head">
      <div>
        <div class="eyebrow">Distribution</div>
        <h1>Pinterest</h1>
        <p>Write pins here, publish them straight to a board through the Pinterest API, then watch their saves and clicks.</p>
      </div>
      <div class="row">
        <button class="btn btn-outline" id="open-inspector">Open Pin Inspector 2</button>
        <a class="btn btn-primary" href="/campaignlane/api/pinterest/export.csv" download>Export pins CSV</a>
      </div>
    </div>

    <div class="card card-pad" id="connection-card" style="margin-bottom:16px"></div>

    <div class="pin-layout">
      <div class="stack">
        <section class="card card-pad">
          <div class="row-between" style="margin-bottom:8px">
            <div>
              <h3 style="margin:0;font-size:15px">Boards</h3>
              <div class="hint" id="board-note">Loading boards…</div>
            </div>
            <button class="btn btn-ghost btn-sm" id="refresh-boards">Refresh</button>
          </div>
          <div class="stack" style="gap:6px" id="board-list"></div>
          <div class="row" style="gap:6px;margin-top:10px">
            <input id="new-board-name" placeholder="New board name" style="flex:1;min-width:0" />
            <button class="btn btn-outline btn-sm" id="new-board">Create board</button>
          </div>
        </section>

        <section class="card card-pad">
          <div class="row-between" style="margin-bottom:8px">
            <div>
              <h3 style="margin:0;font-size:15px">Pin plan</h3>
              <div class="hint" id="pin-count">Loading…</div>
            </div>
            <div class="row" style="gap:4px" id="pin-filters">
              ${["all", "idea", "scheduled", "published"]
                .map(
                  (status) =>
                    `<button class="btn btn-ghost btn-sm ${status === "all" ? "active" : ""}" data-filter="${status}">${
                      status === "all" ? "All" : STATUS_LABEL[status]
                    }</button>`
                )
                .join("")}
            </div>
          </div>
          <div class="stack" style="gap:8px" id="pin-list"></div>
        </section>
      </div>

      <aside class="stack">
        <form class="card card-pad" id="pin-form">
          <div class="row-between" style="margin-bottom:6px">
            <h3 style="margin:0;font-size:15px" id="form-title">New pin</h3>
            <button type="button" class="btn btn-ghost btn-sm" id="cancel-edit" hidden>Cancel</button>
          </div>
          <div class="field"><label>Title</label><input id="pin-title" placeholder="A grumpy billionaire romance worth staying up for" /></div>
          <div class="field" style="margin-top:8px"><label>Description</label><textarea id="pin-description" placeholder="What the pin shows, who it is for, and why it is worth saving." style="min-height:96px"></textarea></div>
          <div class="field" style="margin-top:8px"><label>Destination link</label><input id="pin-link" placeholder="https://…" /></div>
          <div class="field" style="margin-top:8px"><label>Board</label><select id="pin-board-select"><option value="">Choose a board…</option></select></div>
          <div class="field" style="margin-top:8px">
            <label>Image <span class="hint">(public URL, or generate one here)</span></label>
            <input id="pin-image" placeholder="https://…/cover.jpg" />
            <input type="hidden" id="pin-image-asset" />
            <div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">
              <button type="button" class="btn btn-ghost btn-sm" id="pin-use-invoke">Use Invoke image</button>
              <button type="button" class="btn btn-ghost btn-sm" id="pin-gen-invoke"><span data-icon="sparkle"></span> Generate image</button>
            </div>
            <div id="pin-image-preview" class="pin-image-preview"></div>
          </div>
          <div class="field" style="margin-top:8px"><label>Alt text <span class="hint">(optional)</span></label><input id="pin-alt" placeholder="Describe the image" /></div>
          <div class="field" style="margin-top:8px"><label>Keywords <span class="hint">(comma separated)</span></label><input id="pin-keywords" placeholder="grumpy billionaire romance, romance books" /></div>
          <div class="row" style="gap:8px;margin-top:8px">
            <div class="field" style="flex:1"><label>Schedule</label><input id="pin-date" type="datetime-local" /></div>
            <div class="field" style="flex:1"><label>Notebook <span class="hint">(AI context)</span></label>
              <select id="pin-notebook">
                <option value="">None</option>
                ${notebooks.map((notebook) => `<option value="${notebook.id}">${esc(notebook.title)}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="field" style="margin-top:8px"><label>Tone <span class="hint">(optional)</span></label><input id="pin-tone" placeholder="warm and practical" /></div>
          <div class="row" style="gap:6px;margin-top:10px">
            <button type="button" class="btn btn-outline btn-sm" id="ai-copy">Write with AI</button>
            <button type="submit" class="btn btn-primary btn-sm" id="save-pin">Save draft</button>
          </div>
          <p class="hint" style="margin:8px 0 0">Saving keeps a draft here. Publish it from the plan when the image and board are ready.</p>
        </form>

        <section class="card card-pad">
          <h3 style="margin:0 0 4px;font-size:15px">Import from Pin Inspector</h3>
          <p class="hint" style="margin:0 0 8px">Export a data grid from Pin Inspector as CSV, then load it here. Keyword rows become research keywords; pin rows become drafts.</p>
          <input type="file" id="csv-file" accept=".csv,.txt" hidden />
          <div class="row" style="gap:6px">
            <button type="button" class="btn btn-outline btn-sm" id="pick-csv">Choose CSV</button>
            <button type="button" class="btn btn-ghost btn-sm" id="paste-csv">Paste instead</button>
          </div>
          <div class="field" style="margin-top:8px" id="csv-paste-wrap" hidden>
            <textarea id="csv-text" placeholder="Paste CSV rows here…" style="min-height:110px"></textarea>
            <button type="button" class="btn btn-primary btn-sm" id="import-csv" style="margin-top:6px">Import pasted CSV</button>
          </div>
        </section>
      </aside>
    </div>

    <section class="card card-pad" style="margin-top:16px">
      <div class="row-between" style="margin-bottom:8px;gap:10px;flex-wrap:wrap">
        <div>
          <h3 style="margin:0;font-size:15px">Pinterest keywords</h3>
          <div class="hint">Ideas straight from Pinterest's own terms API. Click one to add it to the pin form.</div>
        </div>
        <div class="row" style="gap:6px">
          <input id="kw-query" placeholder="grumpy billionaire romance" style="min-width:220px" />
          <button class="btn btn-outline btn-sm" id="kw-run">Get keywords</button>
        </div>
      </div>
      <div id="kw-status" class="hint" style="margin-bottom:6px"></div>
      <div class="row" style="gap:6px;flex-wrap:wrap" id="kw-list"></div>
      <div class="row-between" style="margin-top:14px;gap:10px;flex-wrap:wrap">
        <div class="hint" id="research-count">No imported keywords yet.</div>
        <div class="row" style="gap:6px">
          <a class="btn btn-ghost btn-sm" href="/campaignlane/api/pinterest/research.csv" download>Download imported</a>
          <button class="btn btn-ghost btn-sm" id="clear-research">Clear imported</button>
        </div>
      </div>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px" id="research-list"></div>
    </section>
  `;

  const form = view.querySelector("#pin-form");
  const listEl = view.querySelector("#pin-list");
  const countEl = view.querySelector("#pin-count");
  const boardListEl = view.querySelector("#board-list");
  const boardSelect = view.querySelector("#pin-board-select");
  const researchEl = view.querySelector("#research-list");
  const researchCountEl = view.querySelector("#research-count");
  const saveButton = view.querySelector("#save-pin");
  const formTitle = view.querySelector("#form-title");
  const cancelEdit = view.querySelector("#cancel-edit");
  const kwListEl = view.querySelector("#kw-list");
  const kwStatusEl = view.querySelector("#kw-status");

  const boards = () => data.pinterestBoards || [];
  const boardById = (id) => boards().find((board) => board.id === id);

  const paintConnection = () => {
    const connection = data.connection || {};
    const account = connection.account;
    view.querySelector("#connection-card").innerHTML = `
      <div class="row-between" style="gap:12px;flex-wrap:wrap">
        <div style="min-width:0">
          <h3 style="margin:0 0 3px;font-size:14.5px">Pinterest API</h3>
          ${
            connection.ok && account
              ? `<div class="hint">Connected as <strong>@${esc(account.username)}</strong>${
                  account.accountType ? ` · ${esc(account.accountType)} account` : ""
                }</div>
                 <div class="hint" style="font-size:11px;margin-top:2px">${Number(account.boardCount ?? 0)} boards · ${Number(
                  account.pinCount ?? 0
                )} pins · ${Number(account.followerCount ?? 0)} followers</div>`
              : `<div class="hint">${esc(connection.error || "Not connected.")}</div>
                 <div class="hint" style="font-size:11px;margin-top:2px">Set <code>PINTEREST_ACCESS_TOKEN</code> in <code>.env</code>, then restart the app. Drafts, AI copy and CSV keep working offline.</div>`
          }
        </div>
        <div class="row" style="gap:6px">
          <span class="chip ${connection.ok ? "chip-quiet" : ""}">${connection.ok ? "Connected" : "Not connected"}</span>
          <button class="btn btn-ghost btn-sm" id="refresh-connection">Test again</button>
        </div>
      </div>
      <p class="hint" style="margin:8px 0 0">Pin Inspector 2 is ${
        data.inspector?.exists ? "installed" : "not detected"
      } on this machine — it stays the research side; this page handles publishing.</p>
    `;
    view.querySelector("#refresh-connection").addEventListener("click", async () => {
      try {
        data.connection = await api.pinterestConnection(true);
        if (data.connection.ok) data.pinterestBoards = await api.pinterestBoards(true).catch(() => data.pinterestBoards);
        paintConnection();
        paintBoards();
        toast(data.connection.ok ? "Pinterest connected" : data.connection.error, data.connection.ok ? "ok" : "err");
      } catch (err) {
        toast(err.message, "err");
      }
    });
  };

  const paintBoards = () => {
    const live = boards();
    const note = view.querySelector("#board-note");
    if (!data.connection?.ok) {
      note.textContent = "Connect Pinterest to see your boards.";
    } else if (data.boardsError) {
      note.textContent = data.boardsError;
    } else {
      note.textContent = `${live.length} board${live.length === 1 ? "" : "s"} on this account`;
    }
    boardListEl.innerHTML =
      live
        .map(
          (board) => `<div class="board-row">
            <div style="min-width:0">
              <div class="nm">${esc(board.name)}</div>
              <div class="hint" style="font-size:10.5px">${esc(board.privacy || "public")} · ${board.pinCount} pin${
            board.pinCount === 1 ? "" : "s"
          }</div>
            </div>
            <button class="btn btn-ghost btn-sm" data-use-board="${board.id}">New pin</button>
          </div>`
        )
        .join("") || `<p class="hint" style="margin:0">${
        data.connection?.ok ? "No boards yet — create one below." : "Boards appear once the token works."
      }</p>`;
    boardSelect.innerHTML =
      '<option value="">Choose a board…</option>' +
      live.map((board) => `<option value="${board.id}">${esc(board.name)} (${board.pinCount})</option>`).join("");
    if (editingId) {
      const pin = (data.pins || []).find((item) => item.id === editingId);
      if (pin?.boardId) boardSelect.value = pin.boardId;
    }
  };

  const paintPins = () => {
    const pins = (data.pins || []).filter((pin) => filter === "all" || pin.status === filter);
    countEl.textContent = `${pins.length} of ${(data.pins || []).length} pin${(data.pins || []).length === 1 ? "" : "s"}`;
    listEl.innerHTML =
      pins
        .map((pin) => {
          const boardName = boardById(pin.boardId)?.name || pin.board || "No board";
          return `<div class="pin-row">
            ${pin.imageUrl ? `<img class="pin-thumb" src="${esc(pin.imageUrl)}" alt="" loading="lazy" />` : ""}
            <div style="min-width:0;flex:1">
              <div class="row" style="gap:6px;align-items:center;flex-wrap:wrap">
                <span class="pin-status ${esc(pin.status)}">${esc(STATUS_LABEL[pin.status] || pin.status)}</span>
                ${pin.scheduledAt ? `<span class="hint" style="font-size:11px">${esc(fmtDate(pin.scheduledAt))}</span>` : ""}
                <span class="hint" style="font-size:11px">${pin.scheduledAt ? "· " : ""}${esc(boardName)}</span>
                ${pin.remoteId ? `<a class="hint" style="font-size:11px" href="https://www.pinterest.com/pin/${esc(pin.remoteId)}/" target="_blank" rel="noreferrer">on Pinterest ↗</a>` : ""}
              </div>
              <div class="nm">${esc(pin.title)}</div>
              <div class="hint" style="font-size:11.5px">${esc((pin.description || "").slice(0, 180))}</div>
              ${
                pin.keywords?.length
                  ? `<div class="row" style="gap:4px;flex-wrap:wrap;margin-top:3px">${pin.keywords
                      .map((keyword) => `<span class="chip chip-quiet" style="font-size:10px">${esc(keyword)}</span>`)
                      .join("")}</div>`
                  : ""
              }
              ${pin.lastError ? `<div class="hint" style="color:#a33;font-size:11px">${esc(pin.lastError)}</div>` : ""}
            </div>
            <div class="row" style="gap:4px;flex:none;flex-wrap:wrap;justify-content:flex-end">
              ${
                pin.remoteId
                  ? `<button class="btn btn-ghost btn-sm" data-analytics="${pin.id}">Analytics</button>`
                  : `<button class="btn btn-outline btn-sm" data-publish="${pin.id}">Publish</button>`
              }
              <button class="btn btn-ghost btn-sm" data-edit="${pin.id}">Edit</button>
              <button class="icon-btn" data-del="${pin.id}" title="Delete pin">✕</button>
            </div>
          </div>`;
        })
        .join("") || '<p class="hint" style="margin:0">No pins yet. Create one on the right, or import a CSV.</p>';
  };

  const paintResearch = () => {
    const research = data.research || [];
    researchCountEl.textContent = research.length
      ? `${research.length} imported keyword${research.length === 1 ? "" : "s"}`
      : "No imported keywords yet.";
    researchEl.innerHTML = research
      .slice(0, 120)
      .map(
        (item) =>
          `<button class="chip chip-quiet" data-add-keyword="${esc(item.keyword)}" title="Add to the pin form">${esc(
            item.keyword
          )}</button>`
      )
      .join("");
  };

  const refresh = async () => {
    data = await api.pinterest();
    paintConnection();
    paintBoards();
    paintPins();
    paintResearch();
  };

  const openPublishModal = (pin) => {
    const body = document.createElement("div");
    body.className = "stack";
    const options = boards()
      .map(
        (board) =>
          `<option value="${board.id}" ${board.id === pin.boardId ? "selected" : ""}>${esc(board.name)} (${board.pinCount})</option>`
      )
      .join("");
    body.innerHTML = `
      <div class="field"><label>Board</label><select id="publish-board">${options || '<option value="">No boards available</option>'}</select></div>
      <p class="hint" style="margin:6px 0 0">Pinterest creates the pin immediately on the selected board.</p>
      ${
        pin.imageAssetId
          ? '<p class="hint" style="margin:6px 0 0">The generated image is uploaded with this pin, so it does not need a public URL.</p>'
          : ""
      }
      ${pin.imageUrl ? "" : '<p class="hint" style="color:#a33;margin:6px 0 0">This pin has no image yet — add one or generate it in Image Creator.</p>'}
    `;
    const footer = document.createElement("div");
    footer.className = "row";
    footer.innerHTML = `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" data-confirm>Publish to Pinterest</button>`;
    const modal = openModal({ title: pin.title, subtitle: "Publish this pin", body, footer });
    footer.querySelector("[data-close]").addEventListener("click", () => modal.close());
    const confirm = footer.querySelector("[data-confirm]");
    confirm.addEventListener("click", async () => {
      const boardId = body.querySelector("#publish-board").value;
      if (!boardId) return toast("Choose a board", "err");
      confirm.disabled = true;
      confirm.textContent = "Publishing…";
      try {
        await api.publishPin(pin.id, { boardId });
        modal.close();
        await refresh();
        toast("Pin published to Pinterest", "ok");
      } catch (err) {
        confirm.disabled = false;
        confirm.textContent = "Publish to Pinterest";
        toast(err.message, "err");
        await refresh();
      }
    });
  };

  const openAnalytics = async (pin) => {
    const body = document.createElement("div");
    body.className = "stack";
    body.innerHTML = '<p class="hint" style="margin:0">Loading Pinterest analytics…</p>';
    const footer = document.createElement("div");
    footer.className = "row";
    footer.innerHTML = `<button class="btn btn-ghost" data-close>Close</button><a class="btn btn-outline" href="https://www.pinterest.com/pin/${esc(pin.remoteId)}/" target="_blank" rel="noreferrer">Open pin</a>`;
    const modal = openModal({ title: pin.title, subtitle: "Last 30 days", body, footer });
    footer.querySelector("[data-close]").addEventListener("click", () => modal.close());
    try {
      const stats = await api.pinAnalytics(pin.id);
      const entries = Object.entries(stats.summary || {}).filter(([, value]) => typeof value === "number");
      body.innerHTML = entries.length
        ? `<div class="kw-grid">${entries
            .map(
              ([key, value]) =>
                `<div class="kw-col"><div class="kw-head">${esc(key.replace(/_/g, " "))}</div><div class="card-pad" style="font-size:20px;font-weight:650">${Number(
                  value
                ).toLocaleString()}</div></div>`
            )
            .join("")}</div>`
        : '<p class="hint" style="margin:0">Pinterest returned no metrics for this pin yet.</p>';
    } catch (err) {
      body.innerHTML = `<p class="hint" style="margin:0">${esc(err.message)}</p>`;
    }
  };

  const paintImagePreview = () => {
    const box = view.querySelector("#pin-image-preview");
    if (!box) return;
    const url = view.querySelector("#pin-image").value.trim();
    if (!/^(\/media\/|https?:\/\/)/i.test(url)) {
      box.innerHTML = "";
      return;
    }
    box.innerHTML = `<img src="${esc(url)}" alt="" loading="lazy" />${
      url.startsWith("/campaignlane/media/")
        ? '<span class="hint" style="font-size:10.5px">Generated here — uploaded to Pinterest when you publish.</span>'
        : ""
    }`;
  };

  const setPinImage = (asset) => {
    view.querySelector("#pin-image").value = asset.url;
    view.querySelector("#pin-image-asset").value = asset.id;
    paintImagePreview();
  };

  const openInvokePicker = async () => {
    let library;
    try {
      library = await api.invoke();
    } catch (err) {
      return toast(err.message, "err");
    }
    if (!library.reachable) return toast("The local image studio is not running. Start it from Image Creator and try again.", "err");
    const images = (library.assets || []).filter((asset) => asset.kind === "image");
    const body = document.createElement("div");
    body.innerHTML = images.length
      ? `<div class="inv-grid inv-grid-sm">${images
          .slice(0, 36)
          .map(
            (asset) => `<figure class="inv-card">
              <div class="inv-media"><img src="${esc(asset.url)}" alt="${esc((asset.prompt || "").slice(0, 80))}" loading="lazy" /></div>
              <figcaption><button class="btn btn-outline btn-sm" type="button" data-pick="${asset.id}">Use this</button></figcaption>
            </figure>`
          )
          .join("")}</div>`
      : '<p class="hint" style="margin:0">Nothing generated yet. Generate an image here or in Image Creator.</p>';
    const modal = openModal({ title: "Use a generated image", subtitle: "Pick a generated image for this pin", body, wide: true });
    body.addEventListener("click", (event) => {
      const pick = event.target.closest("[data-pick]");
      if (!pick) return;
      const asset = images.find((item) => item.id === pick.getAttribute("data-pick"));
      if (!asset) return;
      setPinImage(asset);
      modal.close();
      toast("Image attached — save the pin to keep it", "ok");
    });
  };

  const openPinImageGenerator = async () => {
    const title = view.querySelector("#pin-title").value.trim();
    if (!title) return toast("Write the pin title first", "err");
    let invoke;
    try {
      invoke = await api.invoke();
    } catch (err) {
      return toast(err.message, "err");
    }
    if (!invoke.reachable) return toast("The local image studio is not running. Start it from Image Creator and try again.", "err");
    const models = invoke.models?.image || [];
    if (!models.length) return toast("No image model is installed in the local studio.", "err");
    const known = new Set((invoke.assets || []).map((asset) => asset.id));
    const seedPrompt = [
      title,
      view.querySelector("#pin-description").value.trim().slice(0, 200),
      "vertical 2:3 composition, one focal subject, clear space for a headline, no text",
    ]
      .filter(Boolean)
      .join(". ");

    const body = document.createElement("div");
    body.className = "stack";
    body.innerHTML = `
      <div class="field"><label>Prompt</label><textarea id="pin-gen-prompt" style="min-height:110px">${esc(seedPrompt)}</textarea></div>
      <div class="field"><label>Model</label><select id="pin-gen-model">${models
        .map((model) => `<option value="${esc(model.key)}">${esc(model.label)}</option>`)
        .join("")}</select></div>
      <p class="hint" style="margin:0">Renders at 1000×1500 (Pinterest's 2:3), then attaches to this pin.</p>`;
    const footer = document.createElement("div");
    footer.className = "row";
    footer.innerHTML = `<button class="btn btn-ghost" type="button" data-cancel>Cancel</button><button class="btn btn-primary" type="button" data-go>Generate</button>`;
    const modal = openModal({ title: "Generate a pin image", subtitle: title, body, footer });
    footer.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
    const go = footer.querySelector("[data-go]");
    go.addEventListener("click", async () => {
      const prompt = body.querySelector("#pin-gen-prompt").value.trim();
      if (!prompt) return toast("Write a prompt first", "err");
      go.disabled = true;
      go.textContent = "Queuing…";
      try {
        await api.invokeGenerate({
          kind: "image",
          prompt,
          modelKey: body.querySelector("#pin-gen-model").value,
          width: 1000,
          height: 1500,
          steps: 30,
          cfgScale: 6,
        });
        modal.close();
        toast("Pin image queued — it attaches when it finishes", "ok");
        for (let attempt = 0; attempt < 30; attempt += 1) {
          await new Promise((resolve) => setTimeout(resolve, 4000));
          const latest = await api.invoke().catch(() => null);
          const fresh = latest?.assets?.find((asset) => !known.has(asset.id) && asset.kind === "image");
          if (fresh) {
            setPinImage(fresh);
            toast("Pin image ready — save the pin to keep it", "ok");
            return;
          }
        }
        toast("Still rendering — use \"Use Invoke image\" when it is done.");
      } catch (err) {
        go.disabled = false;
        go.textContent = "Generate";
        toast(err.message, "err");
      }
    });
  };

  const resetForm = () => {
    editingId = null;
    form.reset();
    formTitle.textContent = "New pin";
    saveButton.textContent = "Save draft";
    cancelEdit.hidden = true;
    boardSelect.value = "";
    paintImagePreview();
  };

  const loadPin = (pin) => {
    editingId = pin.id;
    view.querySelector("#pin-title").value = pin.title || "";
    view.querySelector("#pin-description").value = pin.description || "";
    view.querySelector("#pin-link").value = pin.link || "";
    boardSelect.value = pin.boardId || "";
    view.querySelector("#pin-image").value = pin.imageUrl || "";
    view.querySelector("#pin-image-asset").value = pin.imageAssetId || "";
    paintImagePreview();
    view.querySelector("#pin-alt").value = pin.altText || "";
    view.querySelector("#pin-keywords").value = (pin.keywords || []).join(", ");
    view.querySelector("#pin-date").value = pin.scheduledAt ? String(pin.scheduledAt).slice(0, 16) : "";
    formTitle.textContent = "Edit pin";
    saveButton.textContent = "Update draft";
    cancelEdit.hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  boardListEl.addEventListener("click", (event) => {
    const use = event.target.closest("[data-use-board]");
    if (!use) return;
    resetForm();
    boardSelect.value = use.getAttribute("data-use-board");
    view.querySelector("#pin-title").focus();
  });

  view.querySelector("#pin-filters").addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    filter = button.getAttribute("data-filter");
    view.querySelectorAll("[data-filter]").forEach((node) => node.classList.toggle("active", node === button));
    paintPins();
  });

  listEl.addEventListener("click", async (event) => {
    const publish = event.target.closest("[data-publish]");
    if (publish) {
      const pin = (data.pins || []).find((item) => item.id === publish.getAttribute("data-publish"));
      if (pin) openPublishModal(pin);
      return;
    }
    const stats = event.target.closest("[data-analytics]");
    if (stats) {
      const pin = (data.pins || []).find((item) => item.id === stats.getAttribute("data-analytics"));
      if (pin) openAnalytics(pin);
      return;
    }
    const edit = event.target.closest("[data-edit]");
    if (edit) {
      const pin = (data.pins || []).find((item) => item.id === edit.getAttribute("data-edit"));
      if (pin) loadPin(pin);
      return;
    }
    const del = event.target.closest("[data-del]");
    if (!del) return;
    const pin = (data.pins || []).find((item) => item.id === del.getAttribute("data-del"));
    const ok = await confirmDialog({
      title: "Delete this pin?",
      message: pin?.remoteId ? "It is deleted from Pinterest as well as this plan." : "It is removed from the plan.",
    });
    if (!ok) return;
    try {
      await api.deletePin(del.getAttribute("data-del"));
      if (editingId === del.getAttribute("data-del")) resetForm();
      await refresh();
      toast("Pin deleted");
    } catch (err) {
      toast(err.message, "err");
    }
  });

  cancelEdit.addEventListener("click", resetForm);
  view.querySelector("#pin-use-invoke").addEventListener("click", openInvokePicker);
  view.querySelector("#pin-gen-invoke").addEventListener("click", openPinImageGenerator);
  view.querySelector("#pin-image").addEventListener("input", paintImagePreview);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const boardId = boardSelect.value;
    const payload = {
      title: view.querySelector("#pin-title").value.trim(),
      description: view.querySelector("#pin-description").value.trim(),
      link: view.querySelector("#pin-link").value.trim(),
      boardId,
      board: boardId ? boardById(boardId)?.name || "" : "",
      imageUrl: view.querySelector("#pin-image").value.trim(),
      imageAssetId: view.querySelector("#pin-image-asset").value,
      altText: view.querySelector("#pin-alt").value.trim(),
      keywords: view.querySelector("#pin-keywords").value.trim(),
      scheduledAt: view.querySelector("#pin-date").value,
      notes: view.querySelector("#pin-tone").value.trim(),
    };
    if (!payload.title) return toast("Give the pin a title", "err");
    saveButton.disabled = true;
    const wasEditing = Boolean(editingId);
    try {
      if (wasEditing) await api.updatePin(editingId, payload);
      else await api.createPin(payload);
      await refresh();
      resetForm();
      toast(wasEditing ? "Pin updated" : "Draft saved", "ok");
    } catch (err) {
      toast(err.message, "err");
    } finally {
      saveButton.disabled = false;
    }
  });

  view.querySelector("#ai-copy").addEventListener("click", async () => {
    const button = view.querySelector("#ai-copy");
    const title = view.querySelector("#pin-title").value.trim();
    const keywords = view.querySelector("#pin-keywords").value.trim();
    if (!title && !keywords) return toast("Add a title or keywords first", "err");
    button.disabled = true;
    button.textContent = "Writing…";
    try {
      const copy = await api.pinterestCopy({
        topic: title,
        link: view.querySelector("#pin-link").value.trim(),
        keywords,
        notebookId: view.querySelector("#pin-notebook").value,
        tone: view.querySelector("#pin-tone").value.trim(),
        model: state.health?.defaultModel,
      });
      if (copy.title) view.querySelector("#pin-title").value = copy.title;
      if (copy.description) view.querySelector("#pin-description").value = copy.description;
      if (copy.keywords?.length) view.querySelector("#pin-keywords").value = copy.keywords.join(", ");
      toast(copy.title || copy.description ? "Pin copy written" : "The model returned no usable copy", copy.title || copy.description ? "ok" : "err");
    } catch (err) {
      toast(err.message, "err");
    } finally {
      button.disabled = false;
      button.textContent = "Write with AI";
    }
  });

  view.querySelector("#new-board").addEventListener("click", async () => {
    const input = view.querySelector("#new-board-name");
    const name = input.value.trim();
    if (!name) return toast("Name the board first", "err");
    const button = view.querySelector("#new-board");
    button.disabled = true;
    try {
      await api.createPinterestBoard({ name });
      input.value = "";
      data = await api.pinterest();
      paintConnection();
      paintBoards();
      paintPins();
      toast(`Board "${name}" created`, "ok");
    } catch (err) {
      toast(err.message, "err");
    } finally {
      button.disabled = false;
    }
  });

  view.querySelector("#refresh-boards").addEventListener("click", async () => {
    try {
      data.pinterestBoards = await api.pinterestBoards(true);
      data.boardsError = "";
      paintBoards();
      toast("Boards refreshed", "ok");
    } catch (err) {
      data.boardsError = err.message;
      paintBoards();
      toast(err.message, "err");
    }
  });

  const importCsvText = async (csv) => {
    if (!csv.trim()) return toast("The CSV is empty", "err");
    try {
      const result = await api.importPinterest(csv);
      await refresh();
      toast(
        `${result.pinsAdded} pin${result.pinsAdded === 1 ? "" : "s"} · ${result.keywordsAdded} keyword${
          result.keywordsAdded === 1 ? "" : "s"
        } imported${result.skipped ? ` · ${result.skipped} already in the plan` : ""}`,
        "ok"
      );
    } catch (err) {
      toast(err.message, "err");
    }
  };

  const csvFile = view.querySelector("#csv-file");
  view.querySelector("#pick-csv").addEventListener("click", () => csvFile.click());
  csvFile.addEventListener("change", async () => {
    const file = csvFile.files?.[0];
    if (!file) return;
    try {
      await importCsvText(await file.text());
    } catch (err) {
      toast(err.message, "err");
    }
    csvFile.value = "";
  });
  view.querySelector("#paste-csv").addEventListener("click", () => {
    const wrap = view.querySelector("#csv-paste-wrap");
    wrap.hidden = !wrap.hidden;
  });
  view.querySelector("#import-csv").addEventListener("click", () => importCsvText(view.querySelector("#csv-text").value));

  const addKeyword = (keyword) => {
    const input = view.querySelector("#pin-keywords");
    const existing = input.value
      .split(",")
      .map((word) => word.trim().toLowerCase())
      .filter(Boolean);
    if (existing.includes(keyword.toLowerCase())) return;
    input.value = [...input.value.split(",").map((word) => word.trim()).filter(Boolean), keyword].join(", ");
  };

  kwListEl.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-add-keyword]");
    if (chip) addKeyword(chip.getAttribute("data-add-keyword"));
  });
  researchEl.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-add-keyword]");
    if (chip) addKeyword(chip.getAttribute("data-add-keyword"));
  });

  view.querySelector("#kw-run").addEventListener("click", async () => {
    const input = view.querySelector("#kw-query");
    const query = input.value.trim();
    if (!query) return toast("Type a topic first", "err");
    const button = view.querySelector("#kw-run");
    button.disabled = true;
    button.textContent = "Asking Pinterest…";
    kwStatusEl.textContent = "Pulling Pinterest keyword ideas…";
    try {
      const result = await api.pinterestKeywords(query);
      kwStatusEl.textContent = `${result.items.length} ideas from Pinterest for "${result.term}"`;
      kwListEl.innerHTML = result.items
        .map(
          (item) =>
            `<button class="chip chip-quiet" data-add-keyword="${esc(item.keyword)}" title="${esc(
              item.source
            )}">${esc(item.keyword)}</button>`
        )
        .join("");
    } catch (err) {
      kwStatusEl.textContent = "";
      kwListEl.innerHTML = "";
      toast(err.message, "err");
    } finally {
      button.disabled = false;
      button.textContent = "Get keywords";
    }
  });

  view.querySelector("#clear-research").addEventListener("click", async () => {
    const ok = await confirmDialog({ title: "Clear imported keywords?", message: "Pins and their copy are not touched." });
    if (!ok) return;
    try {
      await api.clearPinterestResearch();
      await refresh();
      toast("Keywords cleared");
    } catch (err) {
      toast(err.message, "err");
    }
  });

  view.querySelector("#open-inspector").addEventListener("click", async () => {
    const button = view.querySelector("#open-inspector");
    button.disabled = true;
    try {
      await api.launchPinInspector();
      toast("Opening Pin Inspector 2", "ok");
    } catch (err) {
      toast(err.message, "err");
    } finally {
      button.disabled = false;
    }
  });

  paintConnection();
  paintBoards();
  paintPins();
  paintResearch();
  hydrateIcons(view);
}
