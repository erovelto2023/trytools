import { esc, hydrateIcons, toast, confirmDialog, timeAgo } from "../ui.js";

const LANGUAGES = [
  ["en", "English"],
  ["es", "Spanish"],
  ["fr", "French"],
  ["de", "German"],
  ["it", "Italian"],
  ["pt", "Portuguese"],
  ["ja", "Japanese"],
  ["ko", "Korean"],
  ["zh", "Chinese"],
  ["ru", "Russian"],
  ["he", "Hebrew"],
  ["ar", "Arabic"],
  ["hi", "Hindi"],
  ["nl", "Dutch"],
  ["pl", "Polish"],
  ["tr", "Turkish"],
  ["sv", "Swedish"],
  ["da", "Danish"],
  ["fi", "Finnish"],
  ["no", "Norwegian"],
  ["el", "Greek"],
  ["ms", "Malay"],
  ["sw", "Swahili"],
];

const STATUS_LABEL = {
  draft: "Draft",
  generating: "Generating",
  done: "Ready",
  partial: "Partly ready",
  failed: "Failed",
  queued: "Queued",
  error: "Failed",
};

const words = (text) => (String(text || "").trim() ? String(text).trim().split(/\s+/).filter(Boolean).length : 0);
const clock = (seconds) => {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

export default async function render(view, ctx) {
  const { api } = ctx;
  let data = await api.audio().catch((err) => ({
    reachable: false,
    url: "http://127.0.0.1:17493",
    error: err.message,
    profiles: [],
    models: [],
    projects: [],
  }));
  let books = [];
  let timer = null;
  let busy = false;
  const query = new URLSearchParams(window.location.hash.split("?")[1] || "");
  const requestedBook = query.get("book") || "";
  let draftId = query.get("draft") || "";
  // A draft's saved voice may not be in Voicebox's profile list (deleted, or the
  // app is offline), so keep its name around to show in the select.
  let savedProfile = null;

  view.innerHTML = `
    <div class="page-head">
      <div>
        <div class="eyebrow">Create</div>
        <h1>Audiobook</h1>
        <p>Turn a manuscript, a book chapter or any script into narration with the Voicebox install on this machine or your ElevenLabs key. Narration is rendered one paragraph at a time, then joined into a WAV per chapter, ready to download or bundle.</p>
      </div>
      <div class="row">
        <button class="btn btn-ghost" id="au-refresh">Refresh</button>
        <a class="btn btn-outline" href="http://localhost:5173" target="_blank" rel="noreferrer">Open Voicebox</a>
      </div>
    </div>

    <div class="card card-pad" id="au-status" style="margin-bottom:16px"></div>

    <div class="audio-layout">
      <form class="card card-pad" id="au-form">
        <div class="row-between" style="margin-bottom:10px">
          <h3 style="margin:0;font-size:15px" id="au-form-title">New audiobook</h3>
          <span class="chip chip-quiet" id="au-form-chip">One chapter or many</span>
        </div>

        <div class="field"><label>Title</label><input id="au-title" placeholder="The Silver Glass — audiobook" maxlength="160" /></div>

        <div class="row" style="gap:8px;margin-top:8px;align-items:flex-end">
          <div class="field" style="flex:1;min-width:140px"><label>Main voice</label><select id="au-voice"></select></div>
          <div class="field" style="width:126px"><label>Language</label><select id="au-lang"></select></div>
          <div class="field" style="width:132px"><label>Split by</label>
            <select id="au-split">
              <option value="paragraph">Paragraph</option>
              <option value="sentence">Sentence</option>
              <option value="line">Line</option>
            </select>
          </div>
        </div>

        <div class="row" style="gap:8px;margin-top:8px;align-items:flex-end">
          <div class="field" style="flex:1"><label>Delivery notes <span class="hint">(optional)</span></label><input id="au-instruct" placeholder="Warm, unhurried, first-person narration" maxlength="500" /></div>
          <div class="field" id="au-size-wrap" style="width:110px"><label>Model</label><select id="au-size"><option value="1.7B">1.7B</option><option value="0.6B">0.6B</option></select></div>
        </div>

        <details class="inv-settings" style="margin-top:12px">
          <summary>Load chapters from Book Studio</summary>
          <div class="row" style="gap:8px;margin-top:10px;align-items:flex-end">
            <div class="field" style="flex:1"><label>Book</label><select id="au-book"></select></div>
            <button class="btn btn-outline btn-sm" type="button" id="au-load-book">Load chapters</button>
          </div>
          <div class="hint" id="au-book-note" style="margin-top:6px;font-size:11px"></div>
        </details>

        <div class="row-between" style="margin-top:14px;margin-bottom:6px">
          <label style="font-size:12.5px;font-weight:650">Chapters</label>
          <span class="hint" id="au-total">0 words</span>
        </div>
        <div class="stack" id="au-chapters" style="gap:8px"></div>
        <div class="row" style="gap:8px;margin-top:8px">
          <button class="btn btn-ghost btn-sm" type="button" id="au-add-chapter">+ Add chapter</button>
        </div>

        <div class="row" style="gap:10px;margin-top:14px;flex-wrap:wrap;align-items:center">
          <button class="btn btn-primary" type="submit" id="au-go">Generate audiobook</button>
          <button class="btn btn-outline" type="button" id="au-draft">Save draft</button>
          <span class="hint" id="au-hint">The first render loads the voice model into VRAM.</span>
        </div>
      </form>

      <section class="card card-pad">
        <div class="row-between" style="margin-bottom:10px">
          <div>
            <h3 style="margin:0;font-size:15px">Audiobooks</h3>
            <div class="hint" id="au-count">Nothing yet.</div>
          </div>
        </div>
        <div class="stack" id="au-projects" style="gap:10px"></div>
      </section>
    </div>
  `;

  const statusEl = view.querySelector("#au-status");
  const voiceEl = view.querySelector("#au-voice");
  const langEl = view.querySelector("#au-lang");
  const sizeWrap = view.querySelector("#au-size-wrap");
  const chaptersEl = view.querySelector("#au-chapters");
  const projectsEl = view.querySelector("#au-projects");
  const countEl = view.querySelector("#au-count");
  const totalEl = view.querySelector("#au-total");
  const hintEl = view.querySelector("#au-hint");
  const submitBtn = view.querySelector("#au-go");
  const draftBtn = view.querySelector("#au-draft");
  const formTitle = view.querySelector("#au-form-title");

  langEl.innerHTML = LANGUAGES.map(([value, label]) => `<option value="${value}">${label}</option>`).join("");

  function paintStatus() {
    const reachable = data.reachable;
    const eleven = data.elevenlabs || { configured: false, voices: 0, error: "" };
    const local = Math.max(0, data.profiles.length - eleven.voices);
    const ready = reachable || eleven.voices > 0;
    statusEl.innerHTML = `
      <div class="row-between" style="gap:12px;flex-wrap:wrap">
        <div style="min-width:0">
          <h3 style="margin:0 0 3px;font-size:14.5px">Voices</h3>
          <div class="hint">Voicebox: ${
            reachable
              ? `${esc(data.backend || "local")}${data.gpu ? ` · ${esc(data.gpu)}` : ""} · ${local} voice${
                  local === 1 ? "" : "s"
                } · ${data.models.length} model${data.models.length === 1 ? "" : "s"} ready`
              : esc(data.error || "not reachable")
          }</div>
          <div class="hint">ElevenLabs: ${
            eleven.configured
              ? eleven.voices
                ? `${eleven.voices} voice${eleven.voices === 1 ? "" : "s"} ready`
                : "key set, but no voices loaded"
              : "add ELEVENLABS_API_KEY on the server"
          }</div>
          ${eleven.error ? `<div class="hint" style="font-size:11px">${esc(eleven.error)}</div>` : ""}
          <div class="hint" style="font-size:11px">Voicebox API <code>${esc(data.url)}</code>${
            data.modelLoaded ? " · model loaded" : ""
          }</div>
        </div>
        <span class="chip ${ready ? "chip-quiet" : ""}">${ready ? "Ready" : "Offline"}</span>
      </div>`;
    submitBtn.disabled = busy || !data.profiles.length;
    view.querySelector("#au-form-chip").textContent = data.profiles.length
      ? `${data.profiles.length} voices`
      : "No voices";
  }

  function profileList() {
    const list = data.profiles.slice();
    if (savedProfile?.id && !list.some((profile) => profile.id === savedProfile.id)) list.unshift(savedProfile);
    return list;
  }

  function paintProfiles() {
    const previous = voiceEl.value;
    const list = profileList();
    voiceEl.innerHTML = list.length
      ? list
          .map(
            (profile) =>
              `<option value="${esc(profile.id)}">${esc(profile.name)}${profile.voiceType === "preset" ? " (preset)" : ""}</option>`
          )
          .join("")
      : '<option value="">No voice profiles in Voicebox</option>';
    if (previous && list.some((profile) => profile.id === previous)) voiceEl.value = previous;
    else if (savedProfile?.id) voiceEl.value = savedProfile.id;
    const selected = list.find((profile) => profile.id === voiceEl.value);
    if (selected) {
      langEl.value = LANGUAGES.some(([value]) => value === selected.language) ? selected.language : "en";
      sizeWrap.hidden = !["qwen", "qwen_custom_voice"].includes(selected.engine);
    }
    paintChapterVoices();
  }

  // A chapter can keep the main voice or be given a speaker of its own; every
  // line in it is narrated with that voice unless the studio overrides a line.
  function chapterVoiceOptions(selectedId, selectedName) {
    // A chapter can only use a voice from the same engine as the main voice:
    // a Voicebox profile id means nothing to ElevenLabs, and the reverse.
    const mainEngine = profileList().find((profile) => profile.id === voiceEl.value)?.engine;
    const list = profileList().filter((profile) => !mainEngine || profile.engine === mainEngine);
    const extra =
      selectedId && !list.some((profile) => profile.id === selectedId)
        ? [{ id: selectedId, name: selectedName || "Saved voice" }]
        : [];
    return (
      '<option value="">Same as main</option>' +
      [...list, ...extra]
        .map(
          (profile) =>
            `<option value="${esc(profile.id)}"${profile.id === selectedId ? " selected" : ""}>${esc(profile.name)}</option>`
        )
        .join("")
    );
  }

  function paintChapterVoices() {
    for (const row of chaptersEl.querySelectorAll("[data-chapter]")) {
      const select = row.querySelector("[data-chapter-voice]");
      if (!select) continue;
      const current = select.value;
      select.innerHTML = chapterVoiceOptions(current, select.getAttribute("data-saved-name") || "");
      select.value = current;
    }
  }

  const chapterVoice = (row) => {
    const select = row.querySelector("[data-chapter-voice]");
    if (!select || !select.value) return { profileId: "", profileName: "" };
    const option = select.options[select.selectedIndex];
    return { profileId: select.value, profileName: option ? option.text : "" };
  };

  function addChapter(title = "", text = "", profileId = "", profileName = "") {
    const index = chaptersEl.querySelectorAll("[data-chapter]").length + 1;
    const row = document.createElement("div");
    row.className = "audio-chapter-form";
    row.setAttribute("data-chapter", "");
    row.innerHTML = `
      <div class="row-between">
        <strong style="font-size:12px">Chapter ${index}</strong>
        <button class="icon-btn" type="button" data-remove-chapter title="Remove chapter">✕</button>
      </div>
      <input data-chapter-title placeholder="Chapter title" maxlength="160" value="${esc(title || `Chapter ${index}`)}" />
      <div class="row" style="gap:6px;align-items:center">
        <span class="hint" style="font-size:11px;min-width:52px">Speaker</span>
        <select data-chapter-voice data-saved-name="${esc(profileName || "")}" style="flex:1;max-width:240px">${chapterVoiceOptions(
          profileId || "",
          profileName || ""
        )}</select>
      </div>
      <textarea data-chapter-text placeholder="Paste the text to narrate — plain prose reads best.">${esc(text)}</textarea>
      <div class="chapter-count hint">0 words</div>`;
    chaptersEl.appendChild(row);
    updateCounts();
    return row;
  }

  function updateCounts() {
    let total = 0;
    for (const row of chaptersEl.querySelectorAll("[data-chapter]")) {
      const count = words(row.querySelector("[data-chapter-text]").value);
      total += count;
      row.querySelector(".chapter-count").textContent = `${count.toLocaleString()} word${count === 1 ? "" : "s"}`;
    }
    totalEl.textContent = `${total.toLocaleString()} word${total === 1 ? "" : "s"}`;
  }

  function resetChapters(title = "", text = "") {
    chaptersEl.innerHTML = "";
    addChapter(title, text);
  }

  function paintProjects() {
    const projects = data.projects || [];
    countEl.textContent = projects.length
      ? `${projects.length} audiobook${projects.length === 1 ? "" : "s"}`
                    : "Nothing yet — paste some chapters and save a draft.";
    projectsEl.innerHTML =
      projects
        .map((project) => {
          const done = project.chapters.filter((chapter) => chapter.status === "done").length;
          const total = project.chapters.length || 1;
          const segmentsDone = project.progress?.segmentsDone || 0;
          const segmentsTotal = project.progress?.segmentsTotal || 0;
          const percent = segmentsTotal
            ? Math.round((segmentsDone / segmentsTotal) * 100)
            : Math.round((done / total) * 100);
          const duration = project.chapters.reduce((sum, chapter) => sum + (chapter.duration || 0), 0);
          return `<article class="audio-project">
            <div class="row-between" style="gap:8px;align-items:flex-start">
              <div style="min-width:0">
                <h4>${esc(project.title)}</h4>
                <div class="hint" style="font-size:11px">${esc(project.profileName || "Voice")} · ${esc(
                  project.language
                )} · ${esc(timeAgo(project.createdAt || project.updatedAt))}</div>
              </div>
              <div class="row" style="gap:4px;flex-wrap:wrap;justify-content:flex-end">
                <span class="inv-status ${project.status === "done" ? "done" : project.status === "failed" ? "error" : ""}">${esc(
                  STATUS_LABEL[project.status] || project.status
                )}</span>
                <a class="btn btn-ghost btn-sm" href="${project.status === "draft" ? `#/audio?draft=${project.id}` : `#/audio/${project.id}`}">${
                  project.status === "draft" ? "Edit draft" : "Studio"
                }</a>
                ${
                  done
                    ? `<a class="btn btn-ghost btn-sm" href="${api.audiobookZipUrl(project.id)}" download>Download all</a>`
                    : ""
                }
                <button class="icon-btn" data-delete-audio="${project.id}" title="Delete audiobook">✕</button>
              </div>
            </div>
            <div class="audio-bar"><span style="width:${percent}%"></span></div>
            <div class="hint" style="font-size:11px">${done} of ${project.chapters.length} chapter${
              project.chapters.length === 1 ? "" : "s"
            }${duration ? ` · ${clock(duration)} narration` : ""}${
              project.status === "generating"
                ? ` · rendering${segmentsTotal ? ` ${Math.min(segmentsDone, segmentsTotal)}/${segmentsTotal} parts` : "…"}`
                : ""
            }</div>
            <div class="stack" style="gap:0;margin-top:4px">
              ${project.chapters
                .map(
                  (chapter) =>
                    `<div class="audio-track">
                      <div class="name" title="${esc(chapter.title)}">${esc(chapter.title)}</div>
                      ${
                        chapter.url
                          ? `<audio controls preload="none" src="${esc(chapter.url)}"></audio>
                             <a class="btn btn-ghost btn-sm" href="${esc(chapter.url)}" download="${esc(
                               chapter.file || "chapter.wav"
                             )}">Save</a>
                             <span class="hint" style="font-size:10.5px">${clock(chapter.duration)}</span>`
                          : chapter.status === "error"
                          ? `<span class="hint" style="font-size:11px;color:#a33;flex:1">${esc(chapter.error || "Failed")}</span>`
                          : `<span class="hint" style="font-size:11px;flex:1">${esc(STATUS_LABEL[chapter.status] || chapter.status)}${
                              chapter.status === "generating" && chapter.segmentCount > 1
                                ? ` · part ${Math.min(chapter.segmentsDone || 0, chapter.segmentCount)} of ${chapter.segmentCount}`
                                : ""
                            }…</span>`
                      }
                    </div>`
                )
                .join("")}
            </div>
          </article>`;
        })
        .join("") || '<p class="hint" style="margin:0">Finished chapters appear here with a player and download links.</p>';
    hydrateIcons(projectsEl);
  }

  function syncPolling() {
    const generating = (data.projects || []).some((project) => project.status === "generating");
    if (generating && !timer) {
      timer = setInterval(async () => {
        try {
          data = await api.audio();
          paintStatus();
          paintProjects();
          syncPolling();
          if (!(data.projects || []).some((project) => project.status === "generating")) toast("Audiobook finished rendering", "ok");
        } catch {
          // Keep the last state; the next tick retries.
        }
      }, 4000);
    } else if (!generating && timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  async function loadBooks() {
    try {
      books = await api.books();
    } catch {
      books = [];
    }
    const select = view.querySelector("#au-book");
    select.innerHTML = books.length
      ? books
          .map(
            (book) =>
              `<option value="${esc(book.id)}">${esc(book.title)}${book.chapterCount ? ` · ${book.chapterCount} chapters` : ""}${
                book.fileCount ? "" : " · not written yet"
              }</option>`
          )
          .join("")
      : '<option value="">No Book Studio projects</option>';
    const note = view.querySelector("#au-book-note");
    note.textContent = books.length
      ? "Uses the written chapter files. Unwritten chapters are skipped."
      : "Create a book in Book Studio first, or paste chapters by hand.";
    if (requestedBook && !draftId) {
      select.value = requestedBook;
      if (books.some((book) => book.id === requestedBook)) await loadFromBook(requestedBook);
      else toast("That book was not found — paste chapters instead", "err");
    }
  }

  async function loadFromBook(bookId) {
    if (!bookId) return;
    const button = view.querySelector("#au-load-book");
    button.disabled = true;
    button.textContent = "Loading…";
    try {
      const book = await api.audioBook(bookId);
      const list = (book.chapters || []).filter((chapter) => chapter.text.trim());
      if (!list.length) {
        toast("That book has no written chapters yet", "err");
        return;
      }
      const titleEl = view.querySelector("#au-title");
      if (!titleEl.value.trim()) titleEl.value = `${book.title} — audiobook`;
      chaptersEl.innerHTML = "";
      for (const chapter of list) addChapter(chapter.title || `Chapter ${chapter.number}`, chapter.text);
      updateCounts();
      toast(`Loaded ${list.length} chapter${list.length === 1 ? "" : "s"} from ${book.title}`, "ok");
    } catch (err) {
      toast(err.message, "err");
    } finally {
      button.disabled = false;
      button.textContent = "Load chapters";
    }
  }

  function paintEngines() {
    const selected = profileList().find((profile) => profile.id === voiceEl.value);
    sizeWrap.hidden = selected ? !["qwen", "qwen_custom_voice"].includes(selected.engine) : true;
    hintEl.textContent =
      selected?.engine === "elevenlabs"
        ? "ElevenLabs renders each paragraph, then joins it into a chapter WAV."
        : data.reachable
          ? "One job per paragraph, rendered in order, then joined into a chapter WAV."
          : "Voicebox must be running before you can generate with a local voice.";
  }

  // Everything the form currently holds, in the shape the API expects.
  function collect() {
    const title = view.querySelector("#au-title").value.trim();
    const profile = profileList().find((item) => item.id === voiceEl.value) || null;
    const chapters = [...chaptersEl.querySelectorAll("[data-chapter]")]
      .map((row) => ({
        title: row.querySelector("[data-chapter-title]").value.trim(),
        text: row.querySelector("[data-chapter-text]").value.trim(),
        ...chapterVoice(row),
      }))
      .filter((chapter) => chapter.text);
    return {
      title,
      profile,
      chapters,
      payload: {
        title,
        bookId: requestedBook || null,
        profileId: profile?.id || "",
        profileName: profile?.name || "",
        language: langEl.value,
        engine: profile?.engine || "qwen",
        modelSize: view.querySelector("#au-size").value,
        instruct: view.querySelector("#au-instruct").value.trim(),
        splitMode: view.querySelector("#au-split").value,
        chapters,
      },
    };
  }

  function setDraftMode(id) {
    draftId = id || "";
    if (!draftId) savedProfile = null;
    formTitle.textContent = draftId ? "Editing draft" : "New audiobook";
    draftBtn.textContent = draftId ? "Save changes" : "Save draft";
  }

  // Drafts live in data/audio.json, so switching tabs or opening the studio no
  // longer loses a manuscript that has not been rendered yet.
  async function saveDraft() {
    if (busy) return;
    const { title, chapters, payload } = collect();
    if (!title) return toast("Give the audiobook a title", "err");
    if (!chapters.length) return toast("Paste some text to narrate", "err");

    busy = true;
    draftBtn.disabled = true;
    draftBtn.textContent = "Saving…";
    try {
      if (draftId) {
        await api.updateAudiobook(draftId, payload);
        toast("Draft saved", "ok");
      } else {
        const project = await api.createAudiobook({ ...payload, draft: true });
        setDraftMode(project.id);
        history.replaceState(null, "", `#/audio?draft=${project.id}`);
        toast("Draft saved — add chapters or generate when you're ready", "ok");
      }
      data = await api.audio();
      paintProjects();
    } catch (err) {
      toast(err.message, "err");
    } finally {
      busy = false;
      draftBtn.disabled = false;
      draftBtn.textContent = draftId ? "Save changes" : "Save draft";
      paintStatus();
    }
  }

  async function loadDraft(id) {
    try {
      const project = await api.audiobook(id);
      if (project.status !== "draft") {
        setDraftMode("");
        history.replaceState(null, "", "#/audio");
        toast("That audiobook has already been rendered — open it in the studio instead", "err");
        return;
      }
      savedProfile = project.profileId
        ? {
            id: project.profileId,
            name: project.profileName || "Saved voice",
            engine: project.engine || "qwen",
            language: project.language || "en",
          }
        : null;
      view.querySelector("#au-title").value = project.title || "";
      view.querySelector("#au-instruct").value = project.instruct || "";
      view.querySelector("#au-split").value = project.splitMode || "paragraph";
      view.querySelector("#au-size").value = project.modelSize || "1.7B";
      langEl.value = LANGUAGES.some(([value]) => value === project.language) ? project.language : "en";
      paintProfiles();
      if (project.profileId) voiceEl.value = project.profileId;
      paintEngines();
      chaptersEl.innerHTML = "";
      const chapters = project.chapters || [];
      for (const chapter of chapters) {
        addChapter(chapter.title, chapter.text || "", chapter.profileId || "", chapter.profileName || "");
      }
      if (!chapters.length) resetChapters();
      updateCounts();
      setDraftMode(project.id);
      toast(`Draft loaded — ${chapters.length} chapter${chapters.length === 1 ? "" : "s"}`, "ok");
    } catch (err) {
      setDraftMode("");
      toast(err.message, "err");
    }
  }

  view.querySelector("#au-add-chapter").addEventListener("click", () => addChapter());
  draftBtn.addEventListener("click", saveDraft);
  view.querySelector("#au-load-book").addEventListener("click", () => loadFromBook(view.querySelector("#au-book").value));
  voiceEl.addEventListener("change", () => {
    const selected = profileList().find((profile) => profile.id === voiceEl.value);
    if (selected) {
      langEl.value = LANGUAGES.some(([value]) => value === selected.language) ? selected.language : "en";
    }
    paintEngines();
  });

  chaptersEl.addEventListener("input", (event) => {
    if (event.target.closest("[data-chapter]")) updateCounts();
  });
  chaptersEl.addEventListener("change", (event) => {
    const select = event.target.closest("[data-chapter-voice]");
    if (!select) return;
    const option = select.options[select.selectedIndex];
    select.setAttribute("data-saved-name", select.value ? (option ? option.text : "") : "");
  });
  chaptersEl.addEventListener("click", (event) => {
    const remove = event.target.closest("[data-remove-chapter]");
    if (!remove) return;
    const rows = chaptersEl.querySelectorAll("[data-chapter]");
    if (rows.length === 1) {
      const row = rows[0];
      row.querySelector("[data-chapter-text]").value = "";
      return;
    }
    remove.closest("[data-chapter]").remove();
    [...chaptersEl.querySelectorAll("[data-chapter]")].forEach((row, index) => {
      row.querySelector("strong").textContent = `Chapter ${index + 1}`;
      const title = row.querySelector("[data-chapter-title]");
      if (/^Chapter \d+$/.test(title.value.trim())) title.value = `Chapter ${index + 1}`;
    });
    updateCounts();
  });

  projectsEl.addEventListener("click", async (event) => {
    const del = event.target.closest("[data-delete-audio]");
    if (!del) return;
    const project = (data.projects || []).find((item) => item.id === del.getAttribute("data-delete-audio"));
    const ok = await confirmDialog({
      title: "Delete this audiobook?",
      message: `"${project?.title || "Audiobook"}" and its rendered WAV files are removed. The source book is untouched.`,
      confirmLabel: "Delete audiobook",
    });
    if (!ok) return;
    try {
      await api.deleteAudiobook(del.getAttribute("data-delete-audio"));
      data = await api.audio();
      paintStatus();
      paintProjects();
      syncPolling();
      toast("Audiobook deleted");
    } catch (err) {
      toast(err.message, "err");
    }
  });

  view.querySelector("#au-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    const { title, profile, chapters, payload } = collect();
    if (!title) return toast("Give the audiobook a title", "err");
    if (!profile) return toast("Choose a voice profile", "err");
    if (!chapters.length) return toast("Paste some text to narrate", "err");

    busy = true;
    submitBtn.disabled = true;
    submitBtn.textContent = draftId ? "Starting…" : "Queuing…";
    try {
      // An open draft is saved first, then handed to the renderer, so edits made
      // in the form are exactly what gets narrated.
      if (draftId) {
        await api.updateAudiobook(draftId, payload);
        await api.startAudiobook(draftId);
      } else {
        await api.createAudiobook(payload);
      }
      data = await api.audio();
      paintStatus();
      paintProjects();
      syncPolling();
      setDraftMode("");
      history.replaceState(null, "", "#/audio");
      resetChapters();
      view.querySelector("#au-title").value = "";
      view.querySelector("#au-instruct").value = "";
      toast(`Audiobook queued — ${chapters.length} chapter${chapters.length === 1 ? "" : "s"} rendering`, "ok");
    } catch (err) {
      toast(err.message, "err");
    } finally {
      busy = false;
      submitBtn.textContent = "Generate audiobook";
      submitBtn.disabled = !data.profiles.length;
    }
  });

  view.querySelector("#au-refresh").addEventListener("click", async () => {
    try {
      data = await api.audio();
      paintStatus();
      paintProfiles();
      paintEngines();
      paintProjects();
      syncPolling();
      toast(data.reachable ? "Voicebox connected" : data.error || "Voicebox is offline", data.reachable ? "ok" : "err");
    } catch (err) {
      toast(err.message, "err");
    }
  });

  paintStatus();
  paintProfiles();
  paintEngines();
  paintProjects();
  resetChapters();
  setDraftMode(draftId);
  if (draftId) await loadDraft(draftId);
  await loadBooks();
  syncPolling();
  hydrateIcons(view);

  return () => {
    if (timer) clearInterval(timer);
  };
}
