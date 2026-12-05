import { esc, markdown, hydrateIcons, fmtBytes, fmtDate, fileExt, toast, statusPill, openModal } from "../ui.js";

export default async function render(view, ctx) {
  const { api, state, params } = ctx;
  let campaign;
  try {
    campaign = await api.campaign(params.id);
  } catch {
    view.innerHTML = `<div class="empty"><h3>Campaign not found</h3></div>`;
    return;
  }

  if (campaign.bookId) {
    window.location.hash = `#/book/${campaign.bookId}`;
    return;
  }
  let files = await api.files(campaign.id).catch(() => []);
  let editing = false;

  const agentForFile = (filename) => {
    for (const out of campaign.outputs || []) {
      if ((out.files || []).includes(filename)) return state.agents.find((a) => a.slug === out.agentSlug);
    }
    return null;
  };

  const selectedQuery = new URLSearchParams((location.hash.split("?")[1] || "").toString()).get("file");
  let active = files.find((f) => f.filename === selectedQuery)?.filename || files[0]?.filename || null;

  view.innerHTML = `
    <div class="row-between" style="margin-bottom:10px">
      <a class="btn btn-ghost btn-sm" href="#/campaign/${campaign.id}">← Back to workspace</a>
      <div class="row">
        <a class="btn btn-outline btn-sm" href="${api.exportZipUrl(campaign.id)}"><span data-icon="download"></span> Download all (.zip)</a>
        ${statusPill(campaign.running ? "running" : campaign.status)}
        <span class="hint">${files.length} files · outputs/${campaign.id.slice(0, 8)}…</span>
      </div>
    </div>
    <div class="page-head" style="margin-bottom:16px">
      <div>
        <div class="eyebrow">Deliverables</div>
        <h1>${esc(campaign.name)}</h1>
        <p>Every file is saved on disk under <code>outputs/${campaign.id}/</code>. Download individually, as Word, or take the whole campaign as a zip with the brief and every file.</p>
      </div>
    </div>
    <div id="files-root"></div>
  `;

  const root = view.querySelector("#files-root");
  const paint = () => {
    if (!files.length) {
      root.innerHTML = `<div class="empty"><div class="empty-art" data-icon="folder"></div>
        <h3>No files yet</h3>
        <p>${campaign.status === "running" ? "The team is working — files appear here as each specialist finishes." : "Run the campaign to generate deliverables."}</p>
        <a class="btn btn-primary" href="#/campaign/${campaign.id}" style="margin-top:12px">${campaign.status === "running" ? "Watch the workspace" : "Start the run"}</a>
      </div>`;
      hydrateIcons(root);
      return;
    }
    root.innerHTML = `
      <div class="files-layout">
        <aside class="card card-pad file-list" style="padding:10px">
          ${files
            .map(
              (f) => `<div class="file-item ${f.filename === active ? "active" : ""}" data-file="${esc(f.filename)}">
                <span class="ext">${esc(fileExt(f.filename))}</span>
                <span class="nm" title="${esc(f.filename)}">${esc(f.filename)}</span>
              </div>`
            )
            .join("")}
        </aside>
        <section class="card preview-wrap" id="preview"></section>
      </div>`;
    hydrateIcons(root);
    root.querySelectorAll("[data-file]").forEach((item) =>
      item.addEventListener("click", () => {
        active = item.getAttribute("data-file");
        history.replaceState(null, "", `#/campaign/${campaign.id}/files?file=${encodeURIComponent(active)}`);
        paint();
      })
    );
    paintPreview();
  };

  async function paintPreview() {
    const panel = root.querySelector("#preview");
    if (!panel) return;
    if (!active) return;
    const meta = files.find((f) => f.filename === active);
    const ext = fileExt(active);
    const agent = agentForFile(active);
    const url = api.fileUrl(campaign.id, active);
    const downloadUrl = api.fileUrl(campaign.id, active, true);

    panel.innerHTML = `
      <div class="preview-head">
        <div>
          <div style="font-weight:650">${esc(active)}</div>
          <div class="hint" style="font-size:11.5px">${esc(agent ? `${agent.name} · ${agent.role}` : "Deliverable")} · ${fmtBytes(meta?.bytes || 0)} · ${fmtDate(meta?.modifiedAt)}</div>
        </div>
        <div class="row" style="flex-wrap:wrap;justify-content:flex-end">
          <button class="btn btn-ghost btn-sm" id="file-history">History</button>
          <button class="btn btn-outline btn-sm" id="edit-file">${editing ? "Close editor" : "Edit"}</button>
          <button class="btn btn-outline btn-sm" id="copy-file"><span data-icon="copy"></span> Copy</button>
          <a class="btn btn-outline btn-sm" href="${api.docxUrl(campaign.id, active)}">Word</a>
          <a class="btn btn-outline btn-sm" href="${url}" target="_blank" rel="noreferrer">Open raw</a>
          <a class="btn btn-primary btn-sm" href="${downloadUrl}"><span data-icon="download"></span> Download</a>
        </div>
      </div>
      <div class="preview-body" id="preview-body"></div>`;

    const body = panel.querySelector("#preview-body");
    if (editing) {
      const text = await api.fileText(campaign.id, active).catch(() => "");
      body.innerHTML = `<textarea id="file-editor" class="mono-area" style="min-height:420px;width:100%;box-sizing:border-box">${esc(text)}</textarea>
        <div class="row" style="justify-content:flex-end;margin-top:10px">
          <button class="btn btn-ghost btn-sm" id="edit-cancel">Cancel</button>
          <button class="btn btn-primary btn-sm" id="edit-save">Save file</button>
        </div>`;
      body.querySelector("#edit-cancel").addEventListener("click", () => {
        editing = false;
        paintPreview();
      });
      body.querySelector("#edit-save").addEventListener("click", async () => {
        try {
          await api.saveFile(campaign.id, active, body.querySelector("#file-editor").value);
          files = await api.files(campaign.id).catch(() => files);
          editing = false;
          paint();
          toast("File saved — the previous version is in History", "ok");
        } catch (err) {
          toast(err.message, "err");
        }
      });
    } else {
      try {
        if (ext === "html") {
          body.innerHTML = `<iframe src="${url}" sandbox="allow-same-origin" title="${esc(active)}"></iframe>`;
        } else {
          const text = await api.fileText(campaign.id, active);
          if (ext === "md") body.innerHTML = `<div class="md">${markdown(text)}</div>`;
          else if (ext === "csv") body.innerHTML = csvTable(text);
          else if (ext === "json") body.innerHTML = `<pre class="code">${esc(prettyJson(text))}</pre>`;
          else body.innerHTML = `<pre class="code">${esc(text)}</pre>`;
        }
      } catch (err) {
        body.innerHTML = `<div class="empty">Could not read this file: ${esc(err.message)}</div>`;
      }
    }

    panel.querySelector("#edit-file").addEventListener("click", () => {
      editing = !editing;
      paintPreview();
    });
    panel.querySelector("#file-history").addEventListener("click", openHistory);

    panel.querySelector("#copy-file").addEventListener("click", async () => {
      try {
        const text = ext === "html" ? await api.fileText(campaign.id, active) : await fetch(url).then((r) => r.text());
        await navigator.clipboard.writeText(text);
        toast("Copied to clipboard", "ok");
      } catch {
        toast("Clipboard blocked by the browser", "err");
      }
    });
    hydrateIcons(panel);
  }

  async function openHistory() {
    const versions = await api.versions(campaign.id, active).catch(() => []);
    const body = document.createElement("div");
    body.innerHTML = versions.length
      ? `<div class="stack">${versions
          .map(
            (v) => `<div class="row-between" style="border-bottom:1px solid var(--line);padding:9px 0">
              <div><div>${fmtDate(v.savedAt)}</div><div class="hint">${fmtBytes(v.bytes)}</div></div>
              <button class="btn btn-outline btn-sm" data-restore="${esc(v.version)}">Restore</button>
            </div>`
          )
          .join("")}</div>`
      : `<p class="hint" style="margin:0">No earlier versions yet. One is saved every time this file is overwritten — by a re-run, an edit or a restore.</p>`;
    const modal = openModal({
      title: `History · ${active}`,
      subtitle: "Restoring replaces the current file; the current version is kept too.",
      body,
    });
    body.querySelectorAll("[data-restore]").forEach((button) =>
      button.addEventListener("click", async () => {
        try {
          await api.restoreVersion(campaign.id, active, button.getAttribute("data-restore"));
          modal.close();
          files = await api.files(campaign.id).catch(() => files);
          editing = false;
          paint();
          toast("Earlier version restored", "ok");
        } catch (err) {
          toast(err.message, "err");
        }
      })
    );
  }

  paint();
}

function prettyJson(text) {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

function csvTable(text) {
  const rows = parseCsv(text).filter((r) => r.some((cell) => cell.trim() !== ""));
  if (!rows.length) return `<pre class="code">${esc(text)}</pre>`;
  const [head, ...body] = rows;
  return `<div class="md"><table><thead><tr>${head.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>
    <tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") cell += char;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
