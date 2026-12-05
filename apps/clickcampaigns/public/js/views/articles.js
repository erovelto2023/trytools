import { esc, hydrateIcons, toast, fmtDate, timeAgo, markdown, openModal, confirmDialog } from "../ui.js";

const ROW_STATE = {
  queued: { label: "Queued", className: "chip chip-quiet" },
  writing: { label: "Writing…", className: "chip chip-amber" },
  done: { label: "Written", className: "chip chip-green" },
  failed: { label: "Failed", className: "chip chip-red" },
};

const BATCH_STATE = {
  draft: { label: "Ready", className: "chip" },
  running: { label: "Writing", className: "chip chip-amber" },
  completed: { label: "Complete", className: "chip chip-green" },
  cancelled: { label: "Stopped", className: "chip chip-quiet" },
  failed: { label: "Failed", className: "chip chip-red" },
};

const batchChip = (status) =>
  `<span class="${(BATCH_STATE[status] || { className: "chip chip-quiet" }).className}">${
    (BATCH_STATE[status] || { label: status }).label
  }</span>`;

const rowChip = (status) =>
  `<span class="${(ROW_STATE[status] || { className: "chip chip-quiet" }).className}">${
    (ROW_STATE[status] || { label: status }).label
  }</span>`;

const countLine = (counts = {}) =>
  `${counts.done || 0}/${counts.total || 0} written${counts.failed ? ` · ${counts.failed} failed` : ""}${
    counts.words ? ` · ${counts.words.toLocaleString()} words` : ""
  }`;

const stripFrontMatter = (text) => String(text || "").replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");

// What the check step found, in one line plus the problems worth fixing.
function checksLine(row) {
  const checks = row.checks;
  if (!checks) return "";
  const bits = [`${(checks.words || 0).toLocaleString()} words`];
  if (checks.gradeLevel !== null && checks.gradeLevel !== undefined) bits.push(`grade ${checks.gradeLevel}`);
  const flags = [];
  if (!checks.wordsOk) flags.push(`short of ${checks.target}`);
  if (!checks.hasH1) flags.push("no H1");
  if (!checks.hasCta) flags.push("no CTA slot");
  if (!checks.mainInHeadings) flags.push("keyword not in subheads");
  if (!checks.mainInBody) flags.push("keyword thin in body");
  if (checks.supportingMissing?.length) flags.push(`missing: ${checks.supportingMissing.join(", ")}`);
  if (checks.duplicates?.length) flags.push(`${checks.duplicates.length} repeated sentence(s)`);
  if (checks.gradeLevel && checks.gradeLevel > 13) flags.push("reads above grade 13");
  return `<div class="ar-soft">${esc(bits.join(" · "))}</div>${
    flags.length ? `<div class="ar-flags">${flags.map((flag) => `<span class="ar-flag">${esc(flag)}</span>`).join("")}</div>` : ""
  }`;
}

const readFileBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });

async function previewArticle(api, batchId, file, title) {
  try {
    const text = await fetch(api.articleFileUrl(batchId, file)).then((response) => response.text());
    openModal({
      title: title || file,
      subtitle: file,
      wide: true,
      body: `<div class="md" style="max-height:65vh;overflow:auto">${markdown(stripFrontMatter(text))}</div>`,
      footer: `<a class="btn btn-outline btn-sm" href="${api.articleFileUrl(batchId, file, true)}">
          <span data-icon="download"></span> Download .md</a>`,
    });
    hydrateIcons(document.getElementById("modal-root"));
  } catch (error) {
    toast(error.message, "err");
  }
}

/* ------------------------------------------------------------------- listing */

async function renderList(view, { api, state }) {
  const [batches, meta, brands, notebooks] = await Promise.all([
    api.articles().catch(() => []),
    api.articlesMeta().catch(() => ({ models: [], defaultModel: "", templates: [] })),
    api.brands().catch(() => []),
    api.research().catch(() => []),
  ]);

  const models = meta.models?.length ? meta.models : [meta.defaultModel || "qwen3.5:latest"].filter(Boolean);
  const defaultModel = meta.defaultModel && models.includes(meta.defaultModel) ? meta.defaultModel : models[0];
  const templates = meta.templates || [];
  let pendingRows = [];
  let parsedFrom = "";

  view.innerHTML = `
    <div class="page-head">
      <div>
        <div class="eyebrow">Content engine</div>
        <h1>Bulk articles</h1>
        <p>Feed in a keyword sheet and get one finished SEO article per row — written by your chosen model, checked against the brief, and saved as Markdown. This is the “Ollama Bulk SEO Article Writer” workflow, built into the app.</p>
      </div>
      <div class="row">
        <span class="chip chip-quiet">${models.length} model${models.length === 1 ? "" : "s"} available</span>
      </div>
    </div>

    <div class="card" id="ar-composer">
      <div class="card-head">
        <div>
          <strong>New batch</strong>
          <div class="hint">Upload the sheet or paste rows. Columns are matched by header: <code>Article Title</code>, <code>Keyword</code>, <code>Supporting Keyword 1…3</code>. A title-only sheet works too.</div>
        </div>
      </div>
      <div class="card-pad stack">
        <div class="grid grid-2">
          <div class="field">
            <label for="ar-name">Batch name</label>
            <input id="ar-name" type="text" placeholder="e.g. Kettlebell SEO — December" />
          </div>
          <div class="field">
            <label for="ar-file">Spreadsheet</label>
            <input id="ar-file" type="file" accept=".xlsx,.xlsm,.csv,.tsv,.txt" />
            <span class="help">.xlsx, .csv, .tsv or .txt — up to 200 articles per batch.</span>
          </div>
        </div>

        <div class="field">
          <label for="ar-paste">…or paste rows</label>
          <textarea id="ar-paste" class="mono-area" style="min-height:118px" spellcheck="false"
            placeholder="Article Title,Keyword,Supporting Keyword 1,Supporting Keyword 2,Supporting Keyword 3"></textarea>
          <span class="help">Comma, tab, semicolon or pipe separated. Include a header row to be safe.</span>
        </div>

        <div class="grid grid-2">
          <div class="field">
            <label for="ar-template">Article type</label>
            <select id="ar-template">
              ${templates
                .map(
                  (template, index) =>
                    `<option value="${esc(template.slug)}" ${index === 0 ? "selected" : ""}>${esc(
                      template.name
                    )} · ~${template.words} words</option>`
                )
                .join("")}
            </select>
            <span class="help" id="ar-template-note">${esc(templates[0]?.structure || "")}</span>
          </div>
          <div class="field">
            <label for="ar-model">Model</label>
            <select id="ar-model">
              ${models
                .map((model) => `<option value="${esc(model)}" ${model === defaultModel ? "selected" : ""}>${esc(model)}</option>`)
                .join("")}
            </select>
          </div>
        </div>

        <div class="grid grid-2">
          <div class="field">
            <label for="ar-brand">Brand kit (optional)</label>
            <select id="ar-brand">
              <option value="">No brand kit — generic voice</option>
              ${brands.map((brand) => `<option value="${esc(brand.id)}">${esc(brand.name || "Untitled brand")}</option>`).join("")}
            </select>
            <span class="help">Grounds every article in the kit's voice, positioning and knowledge doc.</span>
          </div>
          <div class="field">
            <label for="ar-notebook">Research notebook (optional)</label>
            <select id="ar-notebook">
              <option value="">No notebook</option>
              ${notebooks
                .map((notebook) => `<option value="${esc(notebook.id)}">${esc(notebook.title)} · ${notebook.sourceCount || 0} sources</option>`)
                .join("")}
            </select>
            <span class="help">Uses the notebook brief and its included sources as facts for every article.</span>
          </div>
        </div>

        <div class="grid grid-3">
          <div class="field">
            <label for="ar-words">Minimum words</label>
            <input id="ar-words" type="number" min="300" max="3000" step="100" value="${templates[0]?.words || 1000}" />
          </div>
          <div class="field">
            <label for="ar-temp">Creativity</label>
            <input id="ar-temp" type="number" min="0" max="1.5" step="0.1" value="0.7" />
          </div>
          <div class="field">
            <label for="ar-concurrency">Articles at once</label>
            <select id="ar-concurrency">
              <option value="1" selected>1 — one at a time</option>
              <option value="2">2 in parallel</option>
              <option value="3">3 in parallel</option>
              <option value="4">4 in parallel</option>
            </select>
            <span class="help">OpenRouter runs them in parallel, subject to your rate limits.</span>
          </div>
        </div>

        <div class="grid grid-2">
          <div class="field">
            <label for="ar-cta">Call to action (optional)</label>
            <input id="ar-cta" type="text" placeholder="Leave empty for a [CTA] slot at the midpoint" />
          </div>
          <div class="field">
            <label for="ar-extra">Extra instructions (optional)</label>
            <input id="ar-extra" type="text" placeholder="e.g. Mention the 12-week programme. Never use the word 'unlock'." />
          </div>
        </div>

        <label class="check-row" style="display:flex;gap:8px;align-items:center;font-size:13px">
          <input id="ar-frontmatter" type="checkbox" checked style="width:auto" />
          <span>Add SEO front matter to every file (title, slug, keywords, description, word count)</span>
        </label>

        <div class="row-between">
          <div class="hint" id="ar-parse-note">Nothing parsed yet.</div>
          <div class="row">
            <button class="btn btn-ghost btn-sm" id="ar-parse">Parse pasted rows</button>
            <button class="btn btn-primary btn-sm" id="ar-create" disabled>Create batch</button>
          </div>
        </div>

        <div id="ar-preview"></div>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <div><strong>Your batches</strong><div class="hint">Newest first. A batch keeps writing while you browse the rest of the app.</div></div>
      </div>
      <div id="ar-batches"></div>
    </div>
  `;

  const previewEl = view.querySelector("#ar-preview");
  const noteEl = view.querySelector("#ar-parse-note");
  const createBtn = view.querySelector("#ar-create");
  const templateSelect = view.querySelector("#ar-template");
  const wordsInput = view.querySelector("#ar-words");

  templateSelect.addEventListener("change", () => {
    const template = templates.find((item) => item.slug === templateSelect.value);
    if (!template) return;
    view.querySelector("#ar-template-note").textContent = template.structure;
    wordsInput.value = template.words;
  });

  function paintPreview() {
    createBtn.disabled = !pendingRows.length;
    if (!pendingRows.length) {
      previewEl.innerHTML = "";
      noteEl.textContent = "Nothing parsed yet.";
      return;
    }
    noteEl.textContent = `${pendingRows.length} article${pendingRows.length === 1 ? "" : "s"} ready${
      parsedFrom ? ` · from ${parsedFrom}` : ""
    }`;
    previewEl.innerHTML = `
      <div class="ar-table-wrap">
        <table class="ar-table">
          <thead><tr><th>#</th><th>Article title</th><th>Main keyword</th><th>Supporting keywords</th><th></th></tr></thead>
          <tbody>
            ${pendingRows
              .map(
                (row, index) => `<tr>
                  <td class="ar-num">${index + 1}</td>
                  <td>${esc(row.title)}</td>
                  <td>${esc(row.keyword || "—")}</td>
                  <td class="ar-soft">${esc((row.supporting || []).join(", ") || "—")}</td>
                  <td><button class="icon-btn" data-remove="${row.id}" aria-label="Remove row">✕</button></td>
                </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>`;
    previewEl.querySelectorAll("[data-remove]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.getAttribute("data-remove");
        pendingRows = pendingRows.filter((row) => row.id !== id);
        paintPreview();
      });
    });
  }

  function paintBatches(list) {
    const host = view.querySelector("#ar-batches");
    if (!list.length) {
      host.innerHTML = `<div class="empty"><div class="empty-art">✎</div><h3>No batches yet</h3><p>Upload a keyword sheet above to write your first set of articles.</p></div>`;
      return;
    }
    host.innerHTML = list
      .map(
        (batch) => `<div class="list-row">
          <div class="list-main">
            <a class="list-title" href="#/articles/${batch.id}">${esc(batch.name)}</a>
            <div class="list-sub">${esc(countLine(batch.counts))}${
              batch.counts.needingWork ? ` · ${batch.counts.needingWork} need a look` : ""
            } · ${esc(timeAgo(batch.updatedAt || batch.createdAt))}</div>
          </div>
          <div class="list-actions">
            ${batchChip(batch.status)}
            <a class="btn btn-outline btn-sm" href="#/articles/${batch.id}">Open</a>
          </div>
        </div>`
      )
      .join("");
  }

  paintBatches(batches);
  paintPreview();

  const parse = async (payload, label) => {
    try {
      noteEl.textContent = "Reading rows…";
      const result = await api.parseArticleSheet(payload);
      pendingRows = result.rows || [];
      parsedFrom = label || "";
      if (!view.querySelector("#ar-name").value.trim() && label) {
        view.querySelector("#ar-name").value = label.replace(/\.[a-z0-9]+$/i, "");
      }
      paintPreview();
      toast(`Found ${pendingRows.length} article${pendingRows.length === 1 ? "" : "s"}`, "ok");
    } catch (error) {
      noteEl.textContent = "Nothing parsed yet.";
      toast(error.message, "err");
    }
  };

  view.querySelector("#ar-file").addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      toast("Keep the spreadsheet under 12 MB", "err");
      return;
    }
    try {
      await parse({ name: file.name, base64: await readFileBase64(file) }, file.name);
    } catch (error) {
      toast(error.message, "err");
    }
  });

  view.querySelector("#ar-parse").addEventListener("click", () => {
    const text = view.querySelector("#ar-paste").value;
    if (!text.trim()) {
      toast("Paste some rows first", "err");
      return;
    }
    parse({ text, name: "pasted rows" }, "pasted rows");
  });

  createBtn.addEventListener("click", async () => {
    createBtn.disabled = true;
    try {
      const batch = await api.createArticleBatch({
        name: view.querySelector("#ar-name").value,
        rows: pendingRows,
        settings: {
          model: view.querySelector("#ar-model").value,
          wordTarget: Number(wordsInput.value),
          temperature: Number(view.querySelector("#ar-temp").value),
          concurrency: Number(view.querySelector("#ar-concurrency").value),
          frontMatter: view.querySelector("#ar-frontmatter").checked,
          template: templateSelect.value,
          brandId: view.querySelector("#ar-brand").value,
          notebookId: view.querySelector("#ar-notebook").value,
          ctaText: view.querySelector("#ar-cta").value,
          extra: view.querySelector("#ar-extra").value,
        },
      });
      window.location.hash = `#/articles/${batch.id}`;
    } catch (error) {
      createBtn.disabled = false;
      toast(error.message, "err");
    }
  });

  hydrateIcons(view);
}

/* -------------------------------------------------------------------- detail */

function openRewrite(api, batchId, row, onDone) {
  const modal = openModal({
    title: `Rewrite “${row.title}”`,
    subtitle: "The current file is kept in its version history.",
    wide: true,
    body: `
      <div class="field">
        <label for="ar-revise">What should change?</label>
        <textarea id="ar-revise" style="min-height:110px" placeholder="e.g. The intro is too generic — open with the 8-week result. Cut the section on chalk. Add the 12-week programme in the CTA."></textarea>
        <span class="help">Everything else in the article is kept as it is; the whole article is returned again.</span>
      </div>`,
    footer: `<div class="row">
      <button class="btn btn-ghost" data-cancel>Cancel</button>
      <button class="btn btn-primary" data-run>Rewrite</button>
    </div>`,
  });
  const button = modal.shell.querySelector("[data-run]");
  const cancel = modal.shell.querySelector("[data-cancel]");
  cancel.addEventListener("click", () => modal.close());
  button.addEventListener("click", async () => {
    const note = modal.shell.querySelector("#ar-revise").value.trim();
    if (!note) {
      toast("Say what should change", "err");
      return;
    }
    button.disabled = true;
    button.textContent = "Rewriting…";
    toast("Rewriting with the model — this takes a minute", "");
    try {
      await api.reviseArticle(batchId, row.id, note);
      modal.close();
      onDone();
      toast("Article rewritten", "ok");
    } catch (error) {
      button.disabled = false;
      button.textContent = "Rewrite";
      toast(error.message, "err");
    }
  });
}

async function openVersions(api, batchId, row, onDone) {
  let versions = [];
  try {
    versions = await api.articleVersions(batchId, row.file);
  } catch (error) {
    toast(error.message, "err");
    return;
  }
  const modal = openModal({
    title: `Versions of “${row.title}”`,
    subtitle: row.file,
    wide: true,
    body: versions.length
      ? `<div class="list">${versions
          .map(
            (version) => `<div class="list-row">
              <div class="list-main">
                <div class="list-title">${esc(fmtDate(version.savedAt))}</div>
                <div class="list-sub">${Math.round(version.bytes / 1024)} KB</div>
              </div>
              <div class="list-actions">
                <button class="btn btn-outline btn-sm" data-restore="${esc(version.version)}">Restore</button>
              </div>
            </div>`
          )
          .join("")}</div>`
      : `<p class="hint" style="margin:0">No earlier versions yet. A version is saved every time this article is rewritten or regenerated.</p>`,
  });
  modal.shell.querySelectorAll("[data-restore]").forEach((button) => {
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        await api.restoreArticleVersion(batchId, row.file, button.getAttribute("data-restore"));
        modal.close();
        onDone();
        toast("Version restored", "ok");
      } catch (error) {
        button.disabled = false;
        toast(error.message, "err");
      }
    });
  });
}

async function renderBatch(view, { api }, batchId) {
  const [initial, meta] = await Promise.all([
    api.articleBatch(batchId),
    api.articlesMeta().catch(() => ({ templates: [], models: [] })),
  ]);
  let batch = initial;
  let timer = null;

  const templateName = (slug) =>
    (meta.templates || []).find((template) => template.slug === slug)?.name || slug || "Guide";

  const paint = () => {
    const running = batch.status === "running";
    const total = batch.counts?.total || 0;
    const progress = total ? Math.round(((batch.counts.done + batch.counts.failed) / total) * 100) : 0;
    const needsKeywords = batch.rows.some((row) => !row.supporting?.length);
    const conflicts = batch.keywords?.conflicts || [];
    const duplicates = batch.duplicates;

    view.innerHTML = `
      <div class="page-head">
        <div>
          <a class="hint" href="#/articles">← All bulk batches</a>
          <h1>${esc(batch.name)}</h1>
          <p>${esc(countLine(batch.counts))} · ${esc(templateName(batch.settings?.template))} · ${esc(
            batch.settings?.model || ""
          )} · ${esc(String(batch.settings?.wordTarget || 1000))}+ words each${
            batch.settings?.concurrency > 1 ? ` · ${batch.settings.concurrency} at a time` : ""
          }${batch.startedAt ? ` · started ${esc(fmtDate(batch.startedAt))}` : ""}</p>
        </div>
        <div class="row">
          ${batchChip(batch.status)}
          ${
            running
              ? `<button class="btn btn-danger btn-sm" id="ar-cancel"><span data-icon="stop"></span> Stop</button>`
              : `<button class="btn btn-primary btn-sm" id="ar-start"><span data-icon="play"></span> ${
                  batch.counts?.done ? "Write remaining" : "Write articles"
                }</button>`
          }
          ${
            needsKeywords && !running
              ? `<button class="btn btn-outline btn-sm" id="ar-keywords">Find missing keywords</button>`
              : ""
          }
          ${
            batch.counts?.done
              ? `<a class="btn btn-outline btn-sm" href="${api.articleZipUrl(batch.id)}"><span data-icon="download"></span> All (.zip)</a>`
              : ""
          }
          <button class="btn btn-ghost btn-sm" id="ar-delete"><span data-icon="trash"></span></button>
        </div>
      </div>

      ${
        running || batch.status === "failed"
          ? `<div class="card card-pad">
              <div class="row-between" style="margin-bottom:8px">
                <strong>${
                  running
                    ? `Writing article ${Math.min(batch.counts.done + batch.counts.failed + 1, total)} of ${total}`
                    : "Stopped"
                }</strong>
                <span class="hint">${progress}%</span>
              </div>
              <div class="ar-bar"><span style="width:${progress}%"></span></div>
              ${batch.error ? `<div class="hint" style="margin-top:10px;color:var(--red)">${esc(batch.error)}</div>` : ""}
            </div>`
          : ""
      }

      ${
        conflicts.length
          ? `<div class="card card-pad" style="border-color:#f0d9a8;background:var(--amber-soft)">
              <strong style="font-size:13px">Two rows target the same keyword</strong>
              <div class="hint" style="margin-top:6px">${conflicts
                .map((item) => `${esc(item.keyword)} — ${esc(item.titles.join(" / "))}`)
                .join("<br>")}</div>
              <div class="hint" style="margin-top:6px">They will compete for the same search result. Reword one title or change its keyword.</div>
            </div>`
          : ""
      }

      <div class="card">
        <div class="card-head">
          <div><strong>Articles</strong><div class="hint">One row per article. Files land in <code>outputs/articles/${esc(
            batch.id
          )}</code>${batch.settings?.brandId ? " · grounded in a brand kit" : ""}${
            batch.settings?.notebookId ? " · grounded in a research notebook" : ""
          }.</div></div>
        </div>
        <div class="ar-table-wrap">
          <table class="ar-table">
            <thead>
              <tr><th>#</th><th>Article</th><th>Status</th><th>Words</th><th>File</th></tr>
            </thead>
            <tbody>
              ${batch.rows
                .map(
                  (row, index) => `<tr>
                    <td class="ar-num">${index + 1}</td>
                    <td>
                      <div class="ar-title">${esc(row.title)}</div>
                      <div class="ar-soft">${esc(row.keyword || "")}${
                        row.supporting?.length ? ` · ${esc(row.supporting.join(", "))}` : " · no supporting keywords"
                      }</div>
                      ${checksLine(row)}
                      ${row.error ? `<div class="ar-error">${esc(row.error)}</div>` : ""}
                    </td>
                    <td>${rowChip(row.status)}</td>
                    <td class="ar-num">${row.words ? row.words.toLocaleString() : "—"}</td>
                    <td>
                      ${
                        row.file
                          ? `<div class="row" style="gap:4px;flex-wrap:wrap">
                              <button class="btn btn-ghost btn-sm" data-view="${esc(row.file)}" data-title="${esc(
                                row.title
                              )}">View</button>
                              <a class="btn btn-outline btn-sm" href="${api.articleFileUrl(batch.id, row.file, true)}">.md</a>
                              <button class="btn btn-ghost btn-sm" data-rewrite="${row.id}">Rewrite</button>
                              <button class="btn btn-ghost btn-sm" data-versions="${row.id}">Versions</button>
                            </div>`
                          : running
                          ? "—"
                          : `<button class="btn btn-ghost btn-sm" data-rewrite="${row.id}">Write this one</button>`
                      }
                    </td>
                  </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <strong>Duplicates across the batch</strong>
            <div class="hint">Phrases and sentences that turned up in more than one article — the usual way a bulk set gets penalised.</div>
          </div>
          <button class="btn btn-outline btn-sm" id="ar-recheck" ${running ? "disabled" : ""}>
            <span data-icon="refresh"></span> Recheck
          </button>
        </div>
        <div class="card-pad">
          ${
            !duplicates
              ? `<p class="hint" style="margin:0">Run the batch to compare the articles it writes.</p>`
              : duplicates.phrases.length || duplicates.sentences.length
              ? `<div class="stack">
                  ${duplicates.sentences
                    .map(
                      (item) => `<div class="ar-dup">
                        <div>“${esc(item.text)}”</div>
                        <div class="ar-soft">${item.count}× · ${esc(item.articles.filter(Boolean).join(", "))}</div>
                      </div>`
                    )
                    .join("")}
                  ${duplicates.phrases
                    .map(
                      (item) => `<div class="ar-dup">
                        <div>“${esc(item.text)}”</div>
                        <div class="ar-soft">${item.count}× · ${esc(item.articles.filter(Boolean).join(", "))}</div>
                      </div>`
                    )
                    .join("")}
                </div>`
              : `<p class="hint" style="margin:0">No phrase appears in more than one of the ${duplicates.articles} articles. Clean.</p>`
          }
        </div>
      </div>
    `;

    view.querySelector("#ar-start")?.addEventListener("click", async (event) => {
      event.currentTarget.disabled = true;
      try {
        batch = await api.startArticleBatch(batch.id, { restart: false });
        paint();
        watch();
      } catch (error) {
        toast(error.message, "err");
        paint();
      }
    });

    view.querySelector("#ar-cancel")?.addEventListener("click", async () => {
      try {
        await api.cancelArticleBatch(batch.id);
        toast("Stopping after the articles in flight", "ok");
      } catch (error) {
        toast(error.message, "err");
      }
    });

    view.querySelector("#ar-keywords")?.addEventListener("click", async (event) => {
      event.currentTarget.disabled = true;
      event.currentTarget.textContent = "Finding keywords…";
      try {
        const result = await api.suggestArticleKeywords(batch.id);
        batch = result.batch;
        paint();
        toast(`Suggested keywords for ${result.updated} article(s)`, "ok");
      } catch (error) {
        toast(error.message, "err");
        paint();
      }
    });

    view.querySelector("#ar-recheck")?.addEventListener("click", async (event) => {
      event.currentTarget.disabled = true;
      try {
        const result = await api.articleDuplicates(batch.id);
        batch = result.batch;
        paint();
        toast("Duplicate check updated", "ok");
      } catch (error) {
        toast(error.message, "err");
        paint();
      }
    });

    view.querySelector("#ar-delete")?.addEventListener("click", async () => {
      const ok = await confirmDialog({
        title: "Delete this batch?",
        message: "The batch and its written articles are removed from disk. This cannot be undone.",
        confirmLabel: "Delete batch",
      });
      if (!ok) return;
      try {
        await api.deleteArticleBatch(batch.id);
        window.location.hash = "#/articles";
      } catch (error) {
        toast(error.message, "err");
      }
    });

    view.querySelectorAll("[data-view]").forEach((button) => {
      button.addEventListener("click", () =>
        previewArticle(api, batch.id, button.getAttribute("data-view"), button.getAttribute("data-title"))
      );
    });

    view.querySelectorAll("[data-rewrite]").forEach((button) => {
      button.addEventListener("click", () => {
        const row = batch.rows.find((item) => item.id === button.getAttribute("data-rewrite"));
        if (!row) return;
        openRewrite(api, batch.id, row, refresh);
      });
    });

    view.querySelectorAll("[data-versions]").forEach((button) => {
      button.addEventListener("click", () => {
        const row = batch.rows.find((item) => item.id === button.getAttribute("data-versions"));
        if (!row?.file) {
          toast("This article has no file yet", "err");
          return;
        }
        openVersions(api, batch.id, row, refresh);
      });
    });

    hydrateIcons(view);
  };

  const refresh = async () => {
    try {
      batch = await api.articleBatch(batch.id);
      paint();
    } catch (error) {
      toast(error.message, "err");
    }
  };

  const watch = () => {
    clearInterval(timer);
    if (batch.status !== "running") return;
    timer = setInterval(async () => {
      try {
        const fresh = await api.articleBatch(batch.id);
        const changed =
          fresh.counts?.done !== batch.counts?.done ||
          fresh.counts?.failed !== batch.counts?.failed ||
          fresh.status !== batch.status;
        batch = fresh;
        if (changed) paint();
        if (fresh.status !== "running") {
          clearInterval(timer);
          timer = null;
          if (fresh.status === "completed") toast("Batch finished", "ok");
        }
      } catch {
        // Keep polling; a transient error should not stop the view updating.
      }
    }, 2500);
  };

  paint();
  watch();

  return () => clearInterval(timer);
}

export default async function render(view, ctx) {
  const { params = {} } = ctx;
  try {
    if (params.id) return await renderBatch(view, ctx, params.id);
    return await renderList(view, ctx);
  } catch (error) {
    // A link to a batch that was deleted (or that lives in the other copy of
    // the app) is a dead end, not a crash: say so and offer the way back.
    if (params.id && /not found/i.test(error.message || "")) {
      view.innerHTML = `<div class="empty"><div class="empty-art">✎</div><h3>This batch is no longer here</h3><p>It was deleted, or the link came from a different copy of the app. Your other batches are unaffected.</p><a class="btn btn-primary" href="#/articles">Back to bulk articles</a></div>`;
      return;
    }
    view.innerHTML = `<div class="empty"><div class="empty-art">!</div><h3>Could not load bulk articles</h3><p>${esc(
      error.message
    )}</p></div>`;
  }
}
