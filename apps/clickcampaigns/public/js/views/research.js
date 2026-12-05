import { esc, hydrateIcons, toast, openModal, confirmDialog, fmtDate } from "../ui.js";

const INTENT_TEXT = {
  informational: "Info",
  commercial: "Commercial",
  transactional: "Buy",
  navigational: "Navigational",
};

const BAND_INDEX = { "<10": 0, "10–100": 1, "100–1k": 2, "1k–10k": 3, "10k–100k": 4 };

const csvCell = (value) => `"${String(value == null ? "" : value).replace(/"/g, '""')}"`;

const citeMarkup = (text) => esc(text).replace(/\[(\d+)\]/g, '<span class="cite-mark">[$1]</span>');

const fileToBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || "").split(",")[1] || "");
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });

const slugify = (value) =>
  String(value || "note")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "note";

function downloadText(title, text) {
  const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slugify(title)}.md`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function keywordSourceText(data) {
  const block = (list, label) =>
    list.length
      ? `${label} (${list.length}):\n${list
          .map(
            (item) =>
              `- ${item.keyword} — est. ${item.volume}/mo · ${item.intent}${item.question ? " · question" : ""}${
                item.negative ? ` · exclude: ${item.reason}` : item.signal ? ` · ${item.signal}` : ""
              }`
          )
          .join("\n")}`
      : `${label}: none`;
  return [
    `Keyword research for "${data.topic}"`,
    data.generatedAt ? `Generated ${data.generatedAt}` : "",
    "",
    block(data.positive || [], "Positive keywords"),
    "",
    block(data.negative || [], "Negative keywords"),
    "",
    data.clusters?.length ? `Content pillars: ${data.clusters.map((cluster) => cluster.label).join(" · ")}` : "",
    `Sources: ${(data.sources || []).join(", ") || "Google autocomplete"}`,
    "Volumes are order-of-magnitude estimates from autocomplete coverage, not Google Ads data.",
  ]
    .filter((line) => line !== "")
    .join("\n");
}

function downloadKeywords(data) {
  const rows = [["keyword", "type", "intent", "est_monthly_searches", "opportunity", "question", "signal_or_reason"]];
  for (const item of data.positive || []) {
    rows.push([item.keyword, "positive", item.intent, item.volume, item.opportunity, item.question ? "yes" : "", item.signal || ""]);
  }
  for (const item of data.negative || []) {
    rows.push([item.keyword, "negative", item.intent, item.volume, item.opportunity, item.question ? "yes" : "", item.reason || ""]);
  }
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `keywords-${slugify(data.topic)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default async function render(view, ctx) {
  const { api, state } = ctx;
  let notebooks = await api.research().catch(() => []);
  let activeId = notebooks[0]?.id || null;
  let notebook = activeId ? await api.researchNotebook(activeId).catch(() => null) : null;

  let keywordData = null;
  let keywordTopic = "";
  let keywordFilter = { text: "", intent: "", volume: "" };
  let importReport = null;
  let chatBusy = false;
  let noteBusy = false;
  const questionsCache = new Map();

  view.innerHTML = `
    <div class="page-head">
      <div>
        <div class="eyebrow">Evidence</div>
        <h1>Research</h1>
        <p>Collect sources, ask questions grounded in them, and turn them into briefs and content. Campaigns can use it as their context document, and Book Studio can start from it.</p>
      </div>
      <button class="btn btn-primary" id="new-notebook">+ New notebook</button>
    </div>
    <div class="research-layout">
      <aside class="card research-list" id="notebook-list" aria-label="Research notebooks"></aside>
      <section id="research-main"></section>
    </div>
  `;

  const listEl = view.querySelector("#notebook-list");
  const mainEl = view.querySelector("#research-main");

  const paintList = () => {
    listEl.innerHTML =
      notebooks
        .map(
          (item) => `<button type="button" class="research-item ${item.id === activeId ? "active" : ""}" data-notebook="${item.id}">
            <span class="nm">${esc(item.title)}</span>
            <span class="rl">${item.sourceCount} source${item.sourceCount === 1 ? "" : "s"}${
              item.noteCount ? ` · ${item.noteCount} note${item.noteCount === 1 ? "" : "s"}` : ""
            }${item.briefChars ? " · brief" : ""}</span>
          </button>`
        )
        .join("") || '<p class="hint" style="margin:0;padding:10px">No notebooks yet.</p>';
  };

  const selectNotebook = async (id) => {
    activeId = id;
    notebook = await api.researchNotebook(id).catch(() => null);
    keywordData = null;
    keywordTopic = "";
    keywordFilter = { text: "", intent: "", volume: "" };
    importReport = null;
    questionsCache.delete(id);
    paintList();
    paintMain();
  };

  const paintMain = () => {
    if (!notebook) {
      mainEl.innerHTML = `<div class="empty">
        <div class="empty-art" data-icon="book"></div>
        <h3>Start a research notebook</h3>
        <p>One notebook per topic. Add sources by searching, uploading, pasting links or pasting text, then ask questions and build a brief your campaign can use.</p>
        <button class="btn btn-primary" data-new style="margin-top:12px">+ New notebook</button>
      </div>`;
      mainEl.querySelector("[data-new]")?.addEventListener("click", openNewNotebook);
      hydrateIcons(mainEl);
      return;
    }

    const nb = notebook;
    const chars = nb.sources.reduce((n, s) => n + (s.chars || 0), 0);
    const included = nb.sources.filter((source) => source.included !== false).length;
    const chat = nb.chat || [];
    const notes = nb.notes || [];

    mainEl.innerHTML = `
      <div class="stack">
        <div class="row-between">
          <div style="min-width:0">
            <h2 style="margin:0;font-size:21px;letter-spacing:-.4px">${esc(nb.title)}</h2>
            <div class="hint" style="margin-top:3px">${esc(nb.description || "No focus note yet.")}</div>
            <div class="hint" style="margin-top:4px;font-size:11.5px">${nb.sources.length} sources · ${chars.toLocaleString()} characters · updated ${fmtDate(
              nb.updatedAt
            )}</div>
          </div>
          <div class="row">
            <button class="btn btn-outline btn-sm" id="edit-notebook">Edit</button>
            <button class="btn btn-ghost btn-sm" id="delete-notebook"><span data-icon="trash"></span></button>
          </div>
        </div>

        <div class="research-grid">
          <section class="card card-pad">
            <div class="row-between" style="margin-bottom:2px">
              <h3 style="margin:0;font-size:15px">Sources</h3>
              <span class="chip chip-quiet">${included} of ${nb.sources.length} in use</span>
            </div>
            <p class="hint" style="margin:0 0 8px">Untick a source to keep it here but leave it out of chat, the brief and campaign context.</p>
            ${
              nb.sources.length
                ? `<div class="row" style="gap:4px;margin-bottom:8px">
                    <button class="btn btn-ghost btn-sm" id="include-all">Use all</button>
                    <button class="btn btn-ghost btn-sm" id="include-none">Use none</button>
                  </div>`
                : ""
            }
            <div class="stack" style="gap:8px" id="source-list"></div>
          </section>

          <aside class="stack">
            <div class="card card-pad">
              <h3 style="margin:0 0 4px;font-size:14.5px">Find sources</h3>
              <p class="hint" style="margin:0 0 8px">Articles, comparable books, websites and Reddit threads. Tick what you want and add them in one go.</p>
              <div class="row" style="gap:6px">
                <input id="rd-search" placeholder="e.g. grumpy billionaire romance" value="${esc(keywordTopic)}" style="flex:1;min-width:0" />
                <button class="btn btn-outline btn-sm" id="rd-search-btn">Search</button>
              </div>
              <div id="rd-results" class="stack" style="gap:6px;margin-top:8px"></div>
              <div class="row" style="gap:6px;margin-top:8px">
                <button class="btn btn-primary btn-sm" id="rd-add-selected" disabled>Add selected</button>
              </div>
              <div id="rd-report" class="stack" style="gap:4px;margin-top:6px"></div>
            </div>

            <div class="card card-pad">
              <h3 style="margin:0 0 4px;font-size:14.5px">Add websites</h3>
              <p class="hint" style="margin:0 0 8px">One URL per line. We fetch each page and save its readable text.</p>
              <textarea id="rd-url" placeholder="https://example.com/article&#10;https://another.site/post" style="min-height:76px"></textarea>
              <button class="btn btn-outline btn-sm" id="rd-url-btn" style="margin-top:8px">Import pages</button>
            </div>

            <div class="card card-pad">
              <h3 style="margin:0 0 4px;font-size:14.5px">Upload files</h3>
              <p class="hint" style="margin:0 0 8px">TXT, MD, CSV, JSON, HTML or DOCX. PDFs are not parsed locally — paste their text instead.</p>
              <input type="file" id="rd-file" accept=".txt,.md,.markdown,.csv,.json,.html,.htm,.docx" multiple hidden />
              <button class="btn btn-outline btn-sm" id="rd-file-btn">Choose files</button>
            </div>

            <div class="card card-pad">
              <h3 style="margin:0 0 4px;font-size:14.5px">Paste text</h3>
              <p class="hint" style="margin:0 0 8px">Notes, a transcript, a report — anything you already have.</p>
              <div class="field"><input id="rd-text-title" placeholder="Source title" /></div>
              <div class="field" style="margin-top:6px"><textarea id="rd-text" placeholder="Paste the source text here…" style="min-height:110px"></textarea></div>
              <button class="btn btn-outline btn-sm" id="rd-text-btn" style="margin-top:8px">Add text source</button>
            </div>
          </aside>
        </div>

        <section class="card card-pad">
          <div class="row-between" style="margin-bottom:6px">
            <div>
              <h3 style="margin:0;font-size:15px">Ask your sources</h3>
              <div class="hint">Answers use only the checked sources, and every claim links to the passage it came from.</div>
            </div>
            <button class="btn btn-ghost btn-sm" id="chat-clear" ${chat.length ? "" : "disabled"}>Clear chat</button>
          </div>
          <div class="chat-log" id="chat-log"></div>
          <div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap" id="chat-chips"></div>
          <div class="row" style="gap:6px;margin-top:8px">
            <input id="chat-input" placeholder="e.g. What numbers back the main claim?" style="flex:1;min-width:0" />
            <button class="btn btn-primary btn-sm" id="chat-send">Ask</button>
          </div>
        </section>

        <section class="card card-pad">
          <div class="row-between" style="margin-bottom:6px;gap:10px;flex-wrap:wrap">
            <div>
              <h3 style="margin:0;font-size:15px">Keyword ideas</h3>
              <div class="hint">Positive and negative keywords with estimated demand, intent and content pillars, from Google, Amazon, YouTube and Reddit signals.</div>
            </div>
            <div class="row" style="gap:6px">
              <input id="kw-topic" placeholder="Topic" value="${esc(keywordTopic || nb.title)}" style="min-width:220px" />
              <button class="btn btn-outline btn-sm" id="kw-run">Get keywords</button>
            </div>
          </div>
          <div id="kw-body"></div>
        </section>

        <section class="card card-pad">
          <div class="row-between" style="margin-bottom:6px">
            <div>
              <h3 style="margin:0;font-size:15px">Studio</h3>
              <div class="hint">Grounded outputs saved in this notebook: summary, FAQ, timeline and study guide.</div>
            </div>
          </div>
          <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">
            <button class="btn btn-outline btn-sm" data-note-kind="summary">Summary</button>
            <button class="btn btn-outline btn-sm" data-note-kind="faq">FAQ</button>
            <button class="btn btn-outline btn-sm" data-note-kind="timeline">Timeline</button>
            <button class="btn btn-outline btn-sm" data-note-kind="study">Study guide</button>
          </div>
          <div class="stack" style="gap:6px" id="note-list"></div>
        </section>

        <section class="card card-pad">
          <div class="row-between" style="margin-bottom:8px">
            <div>
              <h3 style="margin:0;font-size:15px">Research brief</h3>
              <div class="hint">A short, cited synthesis of the checked sources. Edit it freely — campaigns and Book Studio use what's here.</div>
            </div>
            <span class="hint" id="rd-brief-state">${nb.briefUpdatedAt ? `Built ${fmtDate(nb.briefUpdatedAt)}` : "Not built yet"}</span>
          </div>
          <textarea id="rd-brief" class="mono-area" style="min-height:230px" placeholder="Build a brief from your sources, or write one yourself.">${esc(
            nb.brief
          )}</textarea>
          <div class="row-between" style="margin-top:10px">
            <div class="row">
              <button class="btn btn-primary btn-sm" id="rd-build">Build with AI</button>
              <button class="btn btn-outline btn-sm" id="rd-save">Save brief</button>
              <button class="btn btn-ghost btn-sm" id="rd-copy"><span data-icon="copy"></span> Copy</button>
            </div>
            <div class="row">
              <button class="btn btn-outline btn-sm" id="rd-book">Use in Book Studio →</button>
              <button class="btn btn-primary btn-sm" id="rd-campaign">Use in a campaign →</button>
            </div>
          </div>
        </section>
      </div>
    `;

    const sourceList = mainEl.querySelector("#source-list");
    sourceList.innerHTML =
      nb.sources
        .map(
          (source) => `<div class="source-row${source.included === false ? " muted" : ""}">
            <input type="checkbox" class="src-check" data-toggle-source="${source.id}" ${
            source.included === false ? "" : "checked"
          } title="Use this source" />
            <span class="src-health ${source.chars > 400 ? "ok" : ""}" title="${
            source.chars > 400 ? "Parsed and searchable" : "Very short source"
          }"></span>
            <div style="min-width:0;flex:1">
              <div class="nm">${esc(source.title)}</div>
              <div class="hint" style="font-size:11px">${esc(source.kind)} · ${Number(source.chars || 0).toLocaleString()} chars${
            source.words ? ` · ${Number(source.words).toLocaleString()} words` : ""
          }${source.chunks ? ` · ${source.chunks} chunk${source.chunks === 1 ? "" : "s"}` : ""}${
            source.url ? ` · <a href="${esc(source.url)}" target="_blank" rel="noreferrer">link</a>` : ""
          }</div>
            </div>
            <div class="row" style="gap:4px;flex:none">
              <button class="btn btn-ghost btn-sm" data-view-source="${source.id}">View</button>
              <button class="icon-btn" data-del-source="${source.id}" title="Remove source">✕</button>
            </div>
          </div>`
        )
        .join("") || '<p class="hint" style="margin:0">No sources yet. Search on the right, add a website, upload a file or paste text.</p>';

    const refresh = async () => {
      notebook = await api.researchNotebook(nb.id).catch(() => notebook);
      notebooks = await api.research().catch(() => notebooks);
      paintList();
      paintMain();
    };

    const setAllSources = async (value) => {
      const button = mainEl.querySelector(value ? "#include-all" : "#include-none");
      if (button) button.disabled = true;
      try {
        await Promise.all(nb.sources.map((source) => api.updateResearchSource(nb.id, source.id, { included: value })));
        await refresh();
      } catch (err) {
        toast(err.message, "err");
      }
    };
    mainEl.querySelector("#include-all")?.addEventListener("click", () => setAllSources(true));
    mainEl.querySelector("#include-none")?.addEventListener("click", () => setAllSources(false));

    mainEl.querySelector("#edit-notebook").addEventListener("click", () => openNotebookEditor(nb));
    mainEl.querySelector("#delete-notebook").addEventListener("click", async () => {
      const ok = await confirmDialog({
        title: "Delete this notebook?",
        message: "The notebook, its sources, chat and Studio notes are removed from this machine.",
      });
      if (!ok) return;
      try {
        await api.deleteResearch(nb.id);
        notebooks = await api.research();
        activeId = notebooks[0]?.id || null;
        notebook = activeId ? await api.researchNotebook(activeId) : null;
        keywordData = null;
        keywordTopic = "";
        questionsCache.delete(nb.id);
        paintList();
        paintMain();
        toast("Notebook deleted");
      } catch (err) {
        toast(err.message, "err");
      }
    });

    sourceList.addEventListener("change", async (event) => {
      const box = event.target.closest("[data-toggle-source]");
      if (!box) return;
      try {
        await api.updateResearchSource(nb.id, box.getAttribute("data-toggle-source"), { included: box.checked });
        await refresh();
      } catch (err) {
        toast(err.message, "err");
      }
    });

    sourceList.addEventListener("click", async (event) => {
      const viewButton = event.target.closest("[data-view-source]");
      if (viewButton) {
        try {
          const source = await api.researchSource(nb.id, viewButton.getAttribute("data-view-source"));
          openSourceViewer(source);
        } catch (err) {
          toast(err.message, "err");
        }
        return;
      }
      const del = event.target.closest("[data-del-source]");
      if (!del) return;
      const ok = await confirmDialog({ title: "Remove this source?", message: "Its text is deleted from this notebook." });
      if (!ok) return;
      try {
        await api.deleteResearchSource(nb.id, del.getAttribute("data-del-source"));
        await refresh();
        toast("Source removed");
      } catch (err) {
        toast(err.message, "err");
      }
    });

    /* ---------------------------------------------------------- grounded chat */
    const chatLog = mainEl.querySelector("#chat-log");
    const chatInput = mainEl.querySelector("#chat-input");
    const chatSend = mainEl.querySelector("#chat-send");

    const paintChat = () => {
      const messages = notebook.chat || [];
      chatLog.innerHTML = messages.length
        ? messages
            .map(
              (message) => `<div class="chat-msg ${message.role}">
                <div class="chat-role">${message.role === "user" ? "You" : "Sources"}</div>
                <div class="chat-text">${citeMarkup(message.content || "")}</div>
                ${
                  message.citations?.length
                    ? `<div class="chat-cites">${message.citations
                        .map(
                          (citation) =>
                            `<button class="cite-chip" data-cite-source="${citation.sourceId}" title="${esc(
                              citation.snippet || ""
                            )}">[${citation.n}] ${esc(citation.title)}</button>`
                        )
                        .join("")}</div>`
                    : ""
                }
              </div>`
            )
            .join("")
        : '<p class="hint" style="margin:0">Ask a question and the answer will cite the passages it used. If the sources do not cover it, the answer says so.</p>';
      chatLog.scrollTop = chatLog.scrollHeight;
    };

    const paintQuestionChips = async () => {
      const chipsEl = mainEl.querySelector("#chat-chips");
      if (!chipsEl) return;
      if (!nb.sources.length) {
        chipsEl.innerHTML = "";
        return;
      }
      let questions = questionsCache.get(nb.id);
      if (!questions) {
        try {
          const data = await api.researchQuestions(nb.id);
          questions = data.questions || [];
        } catch {
          questions = [];
        }
        questionsCache.set(nb.id, questions);
      }
      chipsEl.innerHTML = (questions || [])
        .map((question) => `<button class="btn btn-ghost btn-sm chip-q" data-question="${esc(question)}">${esc(question)}</button>`)
        .join("");
    };

    const sendQuestion = async (raw) => {
      const question = String(raw || "").trim();
      if (!question || chatBusy) return;
      if (!nb.sources.length) return toast("Add sources first", "err");
      chatBusy = true;
      chatInput.value = "";
      chatSend.disabled = true;
      chatSend.textContent = "Thinking…";
      chatLog.insertAdjacentHTML(
        "beforeend",
        '<div class="chat-msg assistant pending"><div class="chat-role">Sources</div><div class="chat-text">Retrieving passages and answering…</div></div>'
      );
      chatLog.scrollTop = chatLog.scrollHeight;
      try {
        const data = await api.researchChat(nb.id, { message: question, model: state.health?.defaultModel });
        notebook.chat = data.chat || [];
        notebooks = await api.research().catch(() => notebooks);
        paintList();
        mainEl.querySelector("#chat-clear")?.removeAttribute("disabled");
        paintChat();
      } catch (err) {
        toast(err.message, "err");
        notebook = await api.researchNotebook(nb.id).catch(() => notebook);
        paintChat();
      } finally {
        chatBusy = false;
        chatSend.disabled = false;
        chatSend.textContent = "Ask";
      }
    };

    chatSend.addEventListener("click", () => sendQuestion(chatInput.value));
    chatInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        sendQuestion(chatInput.value);
      }
    });
    mainEl.querySelector("#chat-chips").addEventListener("click", (event) => {
      const chip = event.target.closest("[data-question]");
      if (chip) sendQuestion(chip.getAttribute("data-question"));
    });
    chatLog.addEventListener("click", async (event) => {
      const chip = event.target.closest("[data-cite-source]");
      if (!chip) return;
      try {
        openSourceViewer(await api.researchSource(nb.id, chip.getAttribute("data-cite-source")));
      } catch (err) {
        toast(err.message, "err");
      }
    });
    mainEl.querySelector("#chat-clear").addEventListener("click", async () => {
      const ok = await confirmDialog({ title: "Clear this chat?", message: "The questions and answers are removed from this notebook." });
      if (!ok) return;
      try {
        await api.clearResearchChat(nb.id);
        notebook.chat = [];
        paintChat();
        mainEl.querySelector("#chat-clear").setAttribute("disabled", "disabled");
        toast("Chat cleared");
      } catch (err) {
        toast(err.message, "err");
      }
    });

    /* ---------------------------------------------------------------- studio */
    const noteList = mainEl.querySelector("#note-list");
    const paintNotes = () => {
      const list = notebook.notes || [];
      noteList.innerHTML =
        list
          .map(
            (note) => `<div class="note-row">
              <div style="min-width:0">
                <div class="nm">${esc(note.title)}</div>
                <div class="hint" style="font-size:11px">${esc(note.kind)} · ${fmtDate(note.createdAt)}</div>
              </div>
              <div class="row" style="gap:4px;flex:none">
                <button class="btn btn-ghost btn-sm" data-note-view="${note.id}">View</button>
                <button class="icon-btn" data-note-del="${note.id}" title="Delete note">✕</button>
              </div>
            </div>`
          )
          .join("") || '<p class="hint" style="margin:0">Nothing yet. Generate a summary, FAQ, timeline or study guide.</p>';
    };

    noteList.addEventListener("click", async (event) => {
      const viewButton = event.target.closest("[data-note-view]");
      if (viewButton) {
        const note = (notebook.notes || []).find((item) => item.id === viewButton.getAttribute("data-note-view"));
        if (note) openNoteViewer(note);
        return;
      }
      const del = event.target.closest("[data-note-del]");
      if (!del) return;
      try {
        await api.deleteResearchNote(nb.id, del.getAttribute("data-note-del"));
        notebook = await api.researchNotebook(nb.id);
        notebooks = await api.research().catch(() => notebooks);
        paintList();
        paintNotes();
        toast("Note deleted");
      } catch (err) {
        toast(err.message, "err");
      }
    });

    mainEl.querySelectorAll("[data-note-kind]").forEach((button) => {
      button.addEventListener("click", async () => {
        if (noteBusy) return;
        if (!nb.sources.length) return toast("Add sources first", "err");
        noteBusy = true;
        const kind = button.getAttribute("data-note-kind");
        const original = button.textContent;
        const buttons = [...mainEl.querySelectorAll("[data-note-kind]")];
        buttons.forEach((item) => (item.disabled = true));
        button.textContent = "Writing…";
        try {
          await api.generateResearchNote(nb.id, { kind, model: state.health?.defaultModel });
          await refresh();
          toast("Saved to Studio", "ok");
        } catch (err) {
          buttons.forEach((item) => (item.disabled = false));
          button.textContent = original;
          toast(err.message, "err");
        } finally {
          noteBusy = false;
        }
      });
    });

    /* -------------------------------------------------------------- keywords */
    const matchFilter = (row) => {
      const text = keywordFilter.text.trim().toLowerCase();
      if (text) {
        const tokens = text.split(/\s+/).filter(Boolean);
        const include = tokens.filter((token) => !token.startsWith("-"));
        const exclude = tokens.filter((token) => token.startsWith("-")).map((token) => token.slice(1)).filter(Boolean);
        if (include.some((token) => !row.keyword.includes(token))) return false;
        if (exclude.some((token) => row.keyword.includes(token))) return false;
      }
      if (keywordFilter.intent && row.intent !== keywordFilter.intent) return false;
      if (keywordFilter.volume && (BAND_INDEX[row.volume] ?? 0) < Number(keywordFilter.volume)) return false;
      return true;
    };

    const draftClusterBrief = async (cluster) => {
      const modalBody = document.createElement("div");
      modalBody.className = "stack";
      modalBody.innerHTML = '<p class="hint" style="margin:0">Drafting a brief from these keywords…</p>';
      const footer = document.createElement("div");
      footer.className = "row";
      footer.innerHTML = `<button class="btn btn-ghost" data-close>Close</button><button class="btn btn-ghost" data-copy disabled>Copy</button><button class="btn btn-outline" data-download disabled>Download .md</button><button class="btn btn-primary" data-save disabled>Save to notebook</button>`;
      const modal = openModal({
        title: `Brief — ${cluster.label}`,
        subtitle: `${cluster.count} keyword${cluster.count === 1 ? "" : "s"}`,
        body: modalBody,
        footer,
        wide: true,
      });
      footer.querySelector("[data-close]").addEventListener("click", () => modal.close());
      try {
        const brief = await api.keywordBrief({
          topic: keywordTopic || nb.title,
          keywords: cluster.keywords,
          notebookId: nb.id,
          model: state.health?.defaultModel,
        });
        modalBody.innerHTML = `<pre class="code" style="white-space:pre-wrap;max-height:56vh">${esc(brief.text)}</pre>`;
        const copy = footer.querySelector("[data-copy]");
        const download = footer.querySelector("[data-download]");
        const save = footer.querySelector("[data-save]");
        [copy, download, save].forEach((button) => (button.disabled = false));
        copy.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(brief.text);
            toast("Brief copied", "ok");
          } catch {
            toast("Clipboard blocked — select the text and copy manually", "err");
          }
        });
        download.addEventListener("click", () => downloadText(brief.title, brief.text));
        save.addEventListener("click", async () => {
          try {
            await api.addResearchNote(nb.id, { title: brief.title, text: brief.text, kind: "brief" });
            await refresh();
            modal.close();
            toast("Brief saved to the notebook", "ok");
          } catch (err) {
            toast(err.message, "err");
          }
        });
      } catch (err) {
        modalBody.innerHTML = `<p class="hint" style="margin:0">${esc(err.message)}</p>`;
      }
    };

    const paintKeywords = () => {
      const body = mainEl.querySelector("#kw-body");
      if (!body) return;
      const data = keywordData;
      if (!data) {
        body.innerHTML =
          '<p class="hint" style="margin:6px 0 0">Run a topic to build positive and negative keyword lists with estimated demand, intent and content pillars.</p>';
        return;
      }
      const positive = (data.positive || []).filter(matchFilter);
      const negative = (data.negative || []).filter(matchFilter);
      const clusters = data.clusters || [];
      const rows = (list, withOpportunity) =>
        list
          .map(
            (item) => `<tr>
              <td class="kw-term">${item.question ? '<span class="kw-q" title="Question keyword">Q</span>' : ""}${esc(item.keyword)}</td>
              <td><span class="kw-vol">${esc(item.volume)}</span></td>
              <td><span class="intent intent-${esc(item.intent)}">${esc(INTENT_TEXT[item.intent] || item.intent)}</span></td>
              ${withOpportunity ? `<td><span class="kw-opp">${Number(item.opportunity) || 0}</span></td>` : ""}
              <td class="hint kw-signal">${esc(item.negative ? item.reason : item.signal)}</td>
            </tr>`
          )
          .join("") || '<tr><td colspan="5" class="hint" style="padding:10px">No keywords match the filter.</td></tr>';
      const clusterBlock = clusters.length
        ? `<div class="kw-clusters">${clusters
            .map(
              (cluster, index) => `<div class="kw-cluster">
                <div class="kw-cluster-head"><strong>${esc(cluster.label)}</strong><span class="chip chip-quiet">${cluster.count}</span></div>
                <div class="hint" style="font-size:11px">${esc(cluster.keywords.slice(0, 4).join(" · "))}</div>
                <button class="btn btn-ghost btn-sm" data-cluster="${index}" style="margin-top:4px">Draft a brief</button>
              </div>`
            )
            .join("")}</div>`
        : "";
      body.innerHTML = `
        <div class="kw-meta">
          <span class="chip chip-quiet">${(data.positive || []).length} positive</span>
          <span class="chip chip-quiet">${(data.negative || []).length} negative</span>
          <span class="hint" style="font-size:11px">${esc((data.sources || []).join(" · "))}</span>
        </div>
        <div class="row" style="gap:6px;margin-bottom:10px;flex-wrap:wrap">
          <button class="btn btn-outline btn-sm" data-kw-copy="positive">Copy positive</button>
          <button class="btn btn-outline btn-sm" data-kw-copy="negative">Copy negatives</button>
          <button class="btn btn-ghost btn-sm" data-kw-csv>Download CSV</button>
          <button class="btn btn-ghost btn-sm" data-kw-source>Save as source</button>
        </div>
        ${clusterBlock}
        <div class="row kw-filters" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">
          <input id="kw-filter" placeholder="Filter: best books -free" value="${esc(keywordFilter.text)}" style="min-width:190px" />
          <select id="kw-intent">
            <option value="">Any intent</option>
            ${["informational", "commercial", "transactional", "navigational"]
              .map(
                (intent) =>
                  `<option value="${intent}" ${keywordFilter.intent === intent ? "selected" : ""}>${INTENT_TEXT[intent]}</option>`
              )
              .join("")}
          </select>
          <select id="kw-volume">
            <option value="">Any volume</option>
            <option value="1" ${keywordFilter.volume === "1" ? "selected" : ""}>10+ / mo</option>
            <option value="2" ${keywordFilter.volume === "2" ? "selected" : ""}>100+ / mo</option>
            <option value="3" ${keywordFilter.volume === "3" ? "selected" : ""}>1k+ / mo</option>
          </select>
          <button class="btn btn-ghost btn-sm" id="kw-reset">Reset</button>
        </div>
        <div class="kw-grid">
          <div class="kw-col">
            <div class="kw-head">Positive — worth bidding on</div>
            <table class="kw-table">
              <thead><tr><th>Keyword</th><th>Est. monthly</th><th>Intent</th><th>Opp.</th><th>Signal</th></tr></thead>
              <tbody>${rows(positive, true)}</tbody>
            </table>
          </div>
          <div class="kw-col">
            <div class="kw-head">Negative — exclude</div>
            <table class="kw-table">
              <thead><tr><th>Keyword</th><th>Est. monthly</th><th>Intent</th><th>Why exclude</th></tr></thead>
              <tbody>${rows(negative, false)}</tbody>
            </table>
          </div>
        </div>
        <p class="hint" style="margin:8px 0 0">Volumes are order-of-magnitude estimates from autocomplete rank and cross-engine coverage, not Google Ads figures. Opportunity combines demand, intent and specificity.</p>
      `;
      body.querySelector("[data-kw-csv]")?.addEventListener("click", () => downloadKeywords(data));
      body.querySelectorAll("[data-kw-copy]").forEach((button) => {
        button.addEventListener("click", async () => {
          const type = button.getAttribute("data-kw-copy");
          const text = (data[type] || []).map((item) => item.keyword).join("\n");
          try {
            await navigator.clipboard.writeText(text);
            toast(`${type === "positive" ? "Positive" : "Negative"} keywords copied`, "ok");
          } catch {
            toast("Clipboard blocked — select the table and copy manually", "err");
          }
        });
      });
      body.querySelector("[data-kw-source]")?.addEventListener("click", async () => {
        try {
          await api.addResearchSource(nb.id, {
            title: `Keyword research — ${data.topic}`.slice(0, 120),
            text: keywordSourceText(data),
            kind: "text",
          });
          await refresh();
          toast("Keyword list saved as a source", "ok");
        } catch (err) {
          toast(err.message, "err");
        }
      });
      body.querySelectorAll("[data-cluster]").forEach((button) => {
        button.addEventListener("click", () => {
          const cluster = clusters[Number(button.getAttribute("data-cluster"))];
          if (cluster) draftClusterBrief(cluster);
        });
      });
      body.querySelector("#kw-filter")?.addEventListener("change", (event) => {
        keywordFilter.text = event.target.value;
        paintKeywords();
      });
      body.querySelector("#kw-intent")?.addEventListener("change", (event) => {
        keywordFilter.intent = event.target.value;
        paintKeywords();
      });
      body.querySelector("#kw-volume")?.addEventListener("change", (event) => {
        keywordFilter.volume = event.target.value;
        paintKeywords();
      });
      body.querySelector("#kw-reset")?.addEventListener("click", () => {
        keywordFilter = { text: "", intent: "", volume: "" };
        paintKeywords();
      });
    };

    const runKeywords = async (topic) => {
      const value = String(topic || "").trim();
      if (!value) return;
      keywordTopic = value;
      const input = mainEl.querySelector("#kw-topic");
      if (input) input.value = value;
      const body = mainEl.querySelector("#kw-body");
      if (body) {
        body.innerHTML = `<div class="hint"><span class="spinner" style="width:14px;height:14px;display:inline-block;vertical-align:-2px"></span> Pulling keyword data from Google, Amazon, YouTube and Reddit…</div>`;
      }
      try {
        keywordData = await api.researchKeywords(value);
      } catch (err) {
        keywordData = null;
        const fresh = mainEl.querySelector("#kw-body");
        if (fresh) fresh.innerHTML = `<p class="hint" style="margin:0">${esc(err.message)}</p>`;
        return;
      }
      paintKeywords();
    };
    mainEl.querySelector("#kw-run").addEventListener("click", () => runKeywords(mainEl.querySelector("#kw-topic").value));
    mainEl.querySelector("#kw-topic").addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        runKeywords(event.target.value);
      }
    });

    /* --------------------------------------------------------- search results */
    const resultsEl = mainEl.querySelector("#rd-results");
    const reportEl = mainEl.querySelector("#rd-report");
    const addBar = mainEl.querySelector("#rd-add-selected");
    let current = [];
    const selected = new Set();

    const syncBar = () => {
      addBar.disabled = selected.size === 0;
      addBar.textContent = selected.size ? `Add selected (${selected.size})` : "Add selected";
    };

    const paintReport = () => {
      if (!reportEl) return;
      if (!importReport) {
        reportEl.innerHTML = "";
        return;
      }
      reportEl.innerHTML = [
        importReport.added
          ? `<div class="hint" style="color:var(--green,#1e6b44)">${importReport.added} added to the notebook.</div>`
          : "",
        ...importReport.failed.map((failure) => `<div class="hint">${esc(failure.title)} — ${esc(failure.error)}</div>`),
      ]
        .filter(Boolean)
        .join("");
    };

    const paintResults = (results) => {
      current = Array.isArray(results) ? results : [];
      selected.clear();
      const groups = [
        { label: "Reference articles", items: current.filter((result) => result.kind === "article") },
        { label: "Comparable books", items: current.filter((result) => result.kind === "book") },
        { label: "Websites", items: current.filter((result) => result.kind === "web") },
        { label: "Reddit threads", items: current.filter((result) => result.kind === "reddit") },
      ].filter((group) => group.items.length);
      if (!groups.length) {
        resultsEl.innerHTML =
          '<p class="hint" style="margin:0">Nothing came back. Try a broader topic, or import a link below.</p>';
        syncBar();
        return;
      }
      const rowFor = (result) => {
        const index = current.indexOf(result);
        return `<div class="search-result">
          <input type="checkbox" class="pick" data-pick="${index}" aria-label="Select ${esc(result.title)}" />
          <div style="min-width:0;flex:1">
            <div class="nm">${esc(result.title)}</div>
            <div class="hint">${esc(result.snippet || "")}</div>
            <div class="hint" style="font-size:10.5px">${esc(
              [result.provider || result.kind, result.domain].filter(Boolean).join(" · ")
            )}</div>
          </div>
          <div class="row" style="gap:4px;flex:none">
            ${result.url ? `<a class="icon-btn" href="${esc(result.url)}" target="_blank" rel="noreferrer" title="Open original">↗</a>` : ""}
            <button class="btn btn-outline btn-sm" data-add-one="${index}">Add</button>
          </div>
        </div>`;
      };
      resultsEl.innerHTML = groups
        .map(
          (group) =>
            `<div class="hint" style="margin:8px 0 2px;font-size:11px;text-transform:uppercase;letter-spacing:.06em">${group.label}</div>${group.items
              .map(rowFor)
              .join("")}`
        )
        .join("");
      syncBar();
    };

    const importPicked = async (items) => {
      if (!items.length) return;
      importReport = null;
      try {
        const report = await api.importResearchResults(nb.id, items);
        importReport = { added: report.added?.length || 0, failed: report.failed || [] };
        await refresh();
        const failed = importReport.failed.length;
        toast(
          `${importReport.added} source${importReport.added === 1 ? "" : "s"} added${failed ? ` · ${failed} failed` : ""}`,
          failed ? "err" : "ok"
        );
      } catch (err) {
        toast(err.message, "err");
      }
    };

    const runSearch = async () => {
      const input = mainEl.querySelector("#rd-search");
      const query = input.value.trim();
      if (!query) return;
      importReport = null;
      if (reportEl) reportEl.innerHTML = "";
      resultsEl.innerHTML =
        '<div class="hint"><span class="spinner" style="width:14px;height:14px;display:inline-block;vertical-align:-2px"></span> Finding sources…</div>';
      const [search] = await Promise.allSettled([api.researchSearch(query), runKeywords(query)]);
      if (search.status === "fulfilled") paintResults(search.value);
      else resultsEl.innerHTML = `<p class="hint" style="margin:0">${esc(search.reason?.message || "Search failed.")}</p>`;
    };

    mainEl.querySelector("#rd-search-btn").addEventListener("click", runSearch);
    mainEl.querySelector("#rd-search").addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        runSearch();
      }
    });

    resultsEl.addEventListener("change", (event) => {
      const box = event.target.closest("[data-pick]");
      if (!box) return;
      const index = Number(box.getAttribute("data-pick"));
      if (box.checked) selected.add(index);
      else selected.delete(index);
      syncBar();
    });

    resultsEl.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-add-one]");
      if (!button) return;
      const result = current[Number(button.getAttribute("data-add-one"))];
      if (!result) return;
      button.disabled = true;
      button.textContent = "Adding…";
      await importPicked([result]);
    });

    addBar.addEventListener("click", async () => {
      const items = [...selected].map((index) => current[index]).filter(Boolean);
      await importPicked(items);
    });

    /* --------------------------------------------------------- website import */
    mainEl.querySelector("#rd-url-btn").addEventListener("click", async () => {
      const input = mainEl.querySelector("#rd-url");
      const urls = input.value
        .split(/\s+/)
        .map((value) => value.trim())
        .filter(Boolean);
      if (!urls.length) return toast("Paste at least one link", "err");
      const button = mainEl.querySelector("#rd-url-btn");
      button.disabled = true;
      button.textContent = "Fetching…";
      importReport = null;
      try {
        const report = await api.importResearchUrls(nb.id, urls);
        importReport = { added: report.added?.length || 0, failed: report.failed || [] };
        await refresh();
        const failed = importReport.failed.length;
        toast(
          `${importReport.added} page${importReport.added === 1 ? "" : "s"} imported${failed ? ` · ${failed} failed` : ""}`,
          failed ? "err" : "ok"
        );
      } catch (err) {
        button.disabled = false;
        button.textContent = "Import pages";
        toast(err.message, "err");
      }
    });

    /* ----------------------------------------------------------- file uploads */
    const fileInput = mainEl.querySelector("#rd-file");
    mainEl.querySelector("#rd-file-btn").addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", async () => {
      const files = [...(fileInput.files || [])].slice(0, 6);
      if (!files.length) return;
      const button = mainEl.querySelector("#rd-file-btn");
      button.disabled = true;
      button.textContent = "Reading…";
      let added = 0;
      const failed = [];
      for (const file of files) {
        try {
          const extracted = await api.extractDoc(file.name, await fileToBase64(file));
          await api.addResearchSource(nb.id, {
            title: extracted.name || file.name,
            text: extracted.text,
            kind: "text",
          });
          added += 1;
        } catch (err) {
          failed.push({ title: file.name, error: err.message });
        }
      }
      importReport = { added, failed };
      await refresh();
      toast(
        `${added} file${added === 1 ? "" : "s"} added${failed.length ? ` · ${failed.length} failed` : ""}`,
        failed.length ? "err" : "ok"
      );
    });

    /* ------------------------------------------------------------- paste text */
    mainEl.querySelector("#rd-text-btn").addEventListener("click", async () => {
      const title = mainEl.querySelector("#rd-text-title").value.trim();
      const text = mainEl.querySelector("#rd-text").value.trim();
      if (!text) return toast("Paste the source text first", "err");
      const button = mainEl.querySelector("#rd-text-btn");
      button.disabled = true;
      button.textContent = "Adding…";
      try {
        await api.addResearchSource(nb.id, { title: title || "Pasted note", text, kind: "text" });
        await refresh();
        toast("Source added", "ok");
      } catch (err) {
        button.disabled = false;
        button.textContent = "Add text source";
        toast(err.message, "err");
      }
    });

    /* ------------------------------------------------------------------ brief */
    const briefEl = mainEl.querySelector("#rd-brief");
    mainEl.querySelector("#rd-save").addEventListener("click", async () => {
      try {
        notebook = await api.updateResearch(nb.id, { brief: briefEl.value });
        notebooks = await api.research();
        paintList();
        mainEl.querySelector("#rd-brief-state").textContent = `Saved ${fmtDate(notebook.briefUpdatedAt)}`;
        toast("Research brief saved", "ok");
      } catch (err) {
        toast(err.message, "err");
      }
    });
    mainEl.querySelector("#rd-copy").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(briefEl.value);
        toast("Brief copied", "ok");
      } catch {
        toast("Clipboard blocked — select the text and copy manually", "err");
      }
    });
    mainEl.querySelector("#rd-build").addEventListener("click", async () => {
      if (!nb.sources.length) return toast("Add at least one source first", "err");
      const button = mainEl.querySelector("#rd-build");
      button.disabled = true;
      button.textContent = "Building…";
      try {
        const updated = await api.buildResearchBrief(nb.id, { model: state.health?.defaultModel });
        notebook = updated;
        notebooks = await api.research();
        paintList();
        paintMain();
        toast("Research brief built", "ok");
      } catch (err) {
        button.disabled = false;
        button.textContent = "Build with AI";
        toast(err.message, "err");
      }
    });

    const handoff = async (target) => {
      if (!nb.sources.length && !briefEl.value.trim()) return toast("Add sources or write a brief first", "err");
      try {
        await api.updateResearch(nb.id, { brief: briefEl.value });
        const context = await api.researchContext(nb.id);
        localStorage.setItem(
          "cc.research.pending",
          JSON.stringify({ target, notebookId: nb.id, title: nb.title, text: context.text, brief: briefEl.value })
        );
        window.location.hash = target === "book" ? "#/books/new" : "#/new";
      } catch (err) {
        toast(err.message, "err");
      }
    };
    mainEl.querySelector("#rd-campaign").addEventListener("click", () => handoff("campaign"));
    mainEl.querySelector("#rd-book").addEventListener("click", () => handoff("book"));

    paintChat();
    paintQuestionChips();
    paintKeywords();
    paintNotes();
    paintReport();
    hydrateIcons(mainEl);
  };

  const openNotebookEditor = (nb) => {
    const body = document.createElement("div");
    body.className = "stack";
    body.innerHTML = `
      <div class="field"><label>Notebook title</label><input id="rn-title" value="${esc(nb?.title || "")}" placeholder="e.g. Onboarding churn research" /></div>
      <div class="field"><label>Focus note <span class="hint">(optional)</span></label><textarea id="rn-desc" placeholder="What decision is this research meant to support?">${esc(
        nb?.description || ""
      )}</textarea></div>`;
    const footer = document.createElement("div");
    footer.className = "row";
    footer.innerHTML = `<button class="btn btn-ghost" data-cancel>Cancel</button><button class="btn btn-primary" data-save>${
      nb ? "Save changes" : "Create notebook"
    }</button>`;
    const modal = openModal({
      title: nb ? "Edit notebook" : "New research notebook",
      subtitle: "Sources, questions and generated notes that campaigns can borrow.",
      body,
      footer,
    });
    footer.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
    footer.querySelector("[data-save]").addEventListener("click", async () => {
      const title = body.querySelector("#rn-title").value.trim();
      const description = body.querySelector("#rn-desc").value.trim();
      if (!title) return toast("Give the notebook a title", "err");
      try {
        const saved = nb ? await api.updateResearch(nb.id, { title, description }) : await api.createResearch({ title, description });
        modal.close();
        notebooks = await api.research();
        activeId = saved.id;
        notebook = await api.researchNotebook(saved.id);
        keywordData = null;
        keywordTopic = "";
        questionsCache.delete(saved.id);
        paintList();
        paintMain();
        toast(nb ? "Notebook updated" : "Notebook created", "ok");
        if (!nb) {
          const input = mainEl.querySelector("#rd-search");
          if (input) {
            input.value = title;
            mainEl.querySelector("#rd-search-btn").click();
          }
        }
      } catch (err) {
        toast(err.message, "err");
      }
    });
  };

  const openNewNotebook = () => openNotebookEditor(null);

  view.querySelector("#new-notebook").addEventListener("click", openNewNotebook);
  listEl.addEventListener("click", (event) => {
    const item = event.target.closest("[data-notebook]");
    if (item) selectNotebook(item.getAttribute("data-notebook"));
  });

  paintList();
  paintMain();
}

function openSourceViewer(source) {
  const body = document.createElement("div");
  body.className = "stack";
  body.innerHTML = `
    <div class="row" style="gap:6px">
      <span class="chip chip-quiet">${esc(source.kind)}</span>
      <span class="chip chip-quiet">${Number(source.chars || 0).toLocaleString()} chars</span>
      ${source.url ? `<a class="chip chip-quiet" href="${esc(source.url)}" target="_blank" rel="noreferrer">Open original</a>` : ""}
    </div>
    <pre class="code" style="max-height:60vh;white-space:pre-wrap">${esc(source.text || "")}</pre>`;
  const footer = document.createElement("div");
  footer.className = "row";
  footer.innerHTML = `<button class="btn btn-ghost" data-cancel>Close</button><button class="btn btn-outline" data-copy>Copy text</button>`;
  const modal = openModal({ title: source.title, subtitle: "Source text", body, footer, wide: true });
  footer.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
  footer.querySelector("[data-copy]").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(source.text || "");
      toast("Source text copied", "ok");
    } catch {
      toast("Clipboard blocked — select the text and copy manually", "err");
    }
  });
}

function openNoteViewer(note) {
  const body = document.createElement("div");
  body.className = "stack";
  body.innerHTML = `<pre class="code" style="max-height:60vh;white-space:pre-wrap">${esc(note.text || "")}</pre>`;
  const footer = document.createElement("div");
  footer.className = "row";
  footer.innerHTML = `<button class="btn btn-ghost" data-cancel>Close</button><button class="btn btn-ghost" data-copy>Copy</button><button class="btn btn-outline" data-download>Download .md</button>`;
  const modal = openModal({
    title: note.title,
    subtitle: `${note.kind} · ${fmtDate(note.createdAt)}`,
    body,
    footer,
    wide: true,
  });
  footer.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
  footer.querySelector("[data-copy]").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(note.text || "");
      toast("Note copied", "ok");
    } catch {
      toast("Clipboard blocked — select the text and copy manually", "err");
    }
  });
  footer.querySelector("[data-download]").addEventListener("click", () => downloadText(note.title, note.text || ""));
}
