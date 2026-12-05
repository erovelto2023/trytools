import {
  esc,
  hydrateIcons,
  toast,
  confirmDialog,
  openModal,
  fmtDate,
  markdown,
} from "../ui.js";
import { paginateStable, pageMarkup, collapse, pageSize } from "../book-pages.js";
import { endingIssue, cleanEnding, lastParagraph, replaceLastParagraph } from "../book-repair.js";

const THEME_PRESETS = {
  finch: {
    label: "Finch",
    note: "Centered, quiet, literary",
    bodyFont: "serif",
    headingFont: "serif",
    headingAlign: "center",
    rule: false,
    dropCap: true,
  },
  aether: {
    label: "Aether",
    note: "Centered with a fine rule",
    bodyFont: "serif",
    headingFont: "serif",
    headingAlign: "center",
    rule: true,
    dropCap: false,
  },
  clairmont: {
    label: "Clairmont",
    note: "Classic, left-aligned",
    bodyFont: "classic",
    headingFont: "classic",
    headingAlign: "left",
    rule: true,
    dropCap: false,
  },
  minerva: {
    label: "Minerva",
    note: "Clean sans, centered",
    bodyFont: "sans",
    headingFont: "sans",
    headingAlign: "center",
    rule: false,
    dropCap: false,
  },
  penelope: {
    label: "Penelope",
    note: "Warm serif with a drop cap",
    bodyFont: "serif",
    headingFont: "serif",
    headingAlign: "center",
    rule: true,
    dropCap: true,
  },
  titus: {
    label: "Titus",
    note: "Modern sans, left-aligned",
    bodyFont: "modern",
    headingFont: "modern",
    headingAlign: "left",
    rule: false,
    dropCap: false,
  },
};

const TRIMS = {
  "5x8": { label: '5" × 8"', ratio: 360 / 576 },
  "5.25x8": { label: '5.25" × 8"', ratio: 378 / 576 },
  "5.5x8.5": { label: '5.5" × 8.5"', ratio: 396 / 612 },
  "6x9": { label: '6" × 9"', ratio: 432 / 648 },
  "7x10": { label: '7" × 10"', ratio: 504 / 720 },
  custom: { label: "Custom size", ratio: 432 / 648 },
};

const FONTS = {
  serif: "Literary serif",
  classic: "Classic serif",
  sans: "Clean sans",
  modern: "Modern sans",
};

const trimLabel = (project) =>
  project.trim === "custom"
    ? `${Number(project.trimWidth) || 6}" × ${Number(project.trimHeight) || 9}"`
    : TRIMS[project.trim]?.label || "6\" × 9\"";
const trimRatio = (project) => {
  const [width, height] = pageSize(project);
  return width / height;
};

const FONT_STACKS = {
  serif: "Georgia, 'Iowan Old Style', 'Palatino Linotype', serif",
  classic: "'Times New Roman', Times, Georgia, serif",
  sans: "Inter, 'Helvetica Neue', Helvetica, Arial, sans-serif",
  modern: "'Avenir Next', Avenir, 'Segoe UI', Arial, sans-serif",
};

const ONES = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
  "seventeen", "eighteen", "nineteen",
];
const TENS = { 20: "twenty", 30: "thirty", 40: "forty", 50: "fifty", 60: "sixty" };

const numberWord = (value) => {
  const n = Math.max(1, Math.min(99, Number(value) || 1));
  if (n < 20) return ONES[n];
  const tens = Math.floor(n / 10) * 10;
  return n % 10 ? `${TENS[tens]}-${ONES[n % 10]}` : TENS[tens];
};

const words = (value = "") => String(value).trim().split(/\s+/).filter(Boolean).length;
const chapterNumber = (project, section) =>
  project.sections.filter((item) => item.kind === "chapter").findIndex((item) => item.id === section.id) + 1;

const totalWords = (project) => project.sections.reduce((sum, section) => sum + words(section.body), 0);

const groupSections = (project) => ({
  front: project.sections.filter((section) => section.kind === "front"),
  chapters: project.sections.filter((section) => section.kind === "chapter"),
  back: project.sections.filter((section) => section.kind === "back"),
});

const statusText = (text, cls = "") =>
  `<span class="bb-save-state ${cls}" data-bb-status>${esc(text)}</span>`;

/* --------------------------------------------------------------------- list */

async function renderList(view, ctx) {
  const { api } = ctx;
  const [projects, books] = await Promise.all([
    api.builderProjects().catch(() => []),
    api.books().catch(() => []),
  ]);

  view.innerHTML = `
    <div class="page-head">
      <div>
        <div class="eyebrow">Atticus-style typesetting</div>
        <h1>Book Builder</h1>
        <p>Bring in a manuscript from a text or Word file, or from Book Studio. Shape the chapters, set a theme and trim size, review the finished pages, then download a PDF or EPUB.</p>
      </div>
      <div class="row">
        <button class="btn btn-outline" id="bb-import-file"><span data-icon="file"></span> Import manuscript</button>
        <button class="btn btn-primary" id="bb-new">+ New blank book</button>
      </div>
    </div>

    <div class="bb-list-hero card card-pad">
      <div class="bb-list-hero-copy">
        <span class="chip chip-quiet">Manuscripts → Book Builder</span>
        <h2>Turn a finished draft into a book</h2>
        <p>Import a .txt, .md or Word .docx manuscript. Chapters and front/back matter are detected before you start, so you can review the split, edit every section and set the typesetting.</p>
      </div>
      ${
        books.length
          ? `<div class="bb-import">
              <label for="bb-book-pick">Choose a Book Studio project</label>
              <div class="row">
                <select id="bb-book-pick" style="min-width:250px">${books
                  .map(
                    (book) =>
                      `<option value="${book.id}">${esc(book.title)}${book.author ? ` — ${esc(book.author)}` : ""} · ${
                        book.chapterCount || 0
                      } ch</option>`
                  )
                  .join("")}</select>
                <button class="btn btn-primary" id="bb-import">Import book</button>
              </div>
              <span class="hint">Already imported? It opens the existing builder project.</span>
            </div>`
          : `<div class="bb-import"><p class="hint" style="margin:0">No Book Studio projects yet. <a href="#/books" style="color:var(--brand-deep);font-weight:650">Build one first →</a></p></div>`
      }
    </div>

    <div class="row-between" style="margin:26px 0 12px">
      <h2 class="section-title" style="margin:0">Your editions <span class="hint">${projects.length}</span></h2>
      <span class="hint">Autosaved on this computer</span>
    </div>

    <div id="bb-projects"></div>
  `;

  const list = view.querySelector("#bb-projects");
  if (!projects.length) {
    list.innerHTML = `<div class="empty">
      <div class="empty-art" data-icon="pen"></div>
      <h3>No editions yet</h3>
      <p>Import a .txt, .md or .docx manuscript, import a finished Book Studio book, or start a blank book and paste it in chapter by chapter.</p>
    </div>`;
  } else {
    list.innerHTML = `<div class="grid grid-3">${projects
      .map((project, index) => {
        const gradients = [
          "linear-gradient(135deg,#292524,#78716c)",
          "linear-gradient(135deg,#1e3a5f,#5b8db8)",
          "linear-gradient(135deg,#4c1d2f,#a35d72)",
          "linear-gradient(135deg,#365314,#84a35d)",
          "linear-gradient(135deg,#3b2b55,#8d78b3)",
          "linear-gradient(135deg,#713f12,#c08a4a)",
        ];
        return `<article class="tile book-card bb-project-card" data-open="${project.id}" tabindex="0" role="button">
          <div class="tile-art book-art bb-project-art" style="background:${gradients[index % gradients.length]}">
            <span>${esc((project.title || "B").slice(0, 1).toUpperCase())}</span>
          </div>
          <div class="book-card-body">
            <div class="row-between" style="align-items:flex-start">
              <div style="min-width:0">
                <div class="tile-title" style="font-size:14.5px">${esc(project.title)}</div>
                <div class="tile-sub">${esc(project.author || project.subtitle || "Untitled edition")}</div>
              </div>
              <span class="chip chip-quiet">${esc(THEME_PRESETS[project.theme]?.label || project.theme || "Theme")}</span>
            </div>
            <div class="book-card-meta">
              <span>${project.chapterCount || 0} chapters</span>
              <span>${Number(project.wordCount || 0).toLocaleString()} words</span>
              <span>${esc(trimLabel(project))}</span>
            </div>
            <div class="row-between" style="margin-top:auto;padding-top:8px">
              <span class="hint" style="font-size:11px" title="${esc(project.source || "")}">${
                project.bookId ? "From Book Studio" : project.source ? "Imported manuscript" : "Blank edition"
              } · ${fmtDate(project.updatedAt)}</span>
              <button class="icon-btn" data-delete="${project.id}" title="Delete edition">✕</button>
            </div>
          </div>
        </article>`;
      })
      .join("")}</div>`;
  }
  hydrateIcons(view);

  view.querySelector("#bb-import")?.addEventListener("click", async () => {
    const bookId = view.querySelector("#bb-book-pick").value;
    try {
      const project = await ctx.api.builderFromBook(bookId);
      toast("Manuscript imported", "ok");
      window.location.hash = `#/builder/${project.id}`;
    } catch (err) {
      toast(err.message, "err");
    }
  });

  view.querySelector("#bb-new").addEventListener("click", () => openNewBook(ctx));
  view.querySelector("#bb-import-file").addEventListener("click", () => openImportManuscript(ctx));

  list.addEventListener("click", async (event) => {
    const del = event.target.closest("[data-delete]");
    if (del) {
      event.stopPropagation();
      const ok = await confirmDialog({
        title: "Delete this edition?",
        message: "The editable edition and its formatting settings will be removed. The source Book Studio project is not touched.",
      });
      if (!ok) return;
      try {
        await ctx.api.deleteBuilder(del.getAttribute("data-delete"));
        toast("Edition deleted");
        renderList(view, ctx);
      } catch (err) {
        toast(err.message, "err");
      }
      return;
    }
    const card = event.target.closest("[data-open]");
    if (card) window.location.hash = `#/builder/${card.getAttribute("data-open")}`;
  });
  list.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const card = event.target.closest("[data-open]");
    if (card) {
      event.preventDefault();
      window.location.hash = `#/builder/${card.getAttribute("data-open")}`;
    }
  });
}

const MANUSCRIPT_MAX_BYTES = 8 * 1024 * 1024;

const manuscriptBaseName = (name = "") =>
  String(name)
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const fileToBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || "").split(",")[1] || "");
    reader.onerror = () => reject(new Error("That file could not be read."));
    reader.readAsDataURL(file);
  });

function manuscriptStructureHtml(parsed) {
  let chapterNo = 0;
  const rows = parsed.sections.map((section) => {
    const kind = section.kind === "chapter" ? "chapter" : section.kind === "front" ? "front" : "back";
    const label =
      kind === "chapter" ? `Chapter ${++chapterNo}` : kind === "front" ? "Front" : "Back";
    const count = words(section.body).toLocaleString();
    return `<div class="bb-import-row">
      <span class="bb-import-kind ${kind}">${esc(label)}</span>
      <span class="bb-import-title">${esc(section.title || "Untitled")}</span>
      <span class="bb-import-words">${count}</span>
    </div>`;
  });

  return `<div class="bb-import-summary">
    <div class="row" style="gap:7px">
      <span class="chip chip-green">${parsed.counts.chapters} chapter${parsed.counts.chapters === 1 ? "" : "s"}</span>
      <span class="chip chip-quiet">${parsed.counts.front} front</span>
      <span class="chip chip-quiet">${parsed.counts.back} back</span>
      <span class="hint">${parsed.counts.words.toLocaleString()} words</span>
    </div>
    <p class="hint" style="margin:7px 0 0">Check the split now — everything remains editable in the Writing tab.</p>
  </div>
  <div class="bb-import-list">${rows.join("")}</div>`;
}

function openImportManuscript(ctx) {
  const body = document.createElement("div");
  body.className = "bb-import-modal";
  body.innerHTML = `
    <label class="bb-file-drop" id="mi-drop">
      <input id="mi-file" type="file" accept=".txt,.text,.md,.markdown,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown" />
      <span class="bb-file-icon" data-icon="file"></span>
      <strong id="mi-file-name">Choose a manuscript</strong>
      <span class="hint" id="mi-file-hint">TXT, MD or Word .docx · up to 8 MB</span>
    </label>
    <div id="mi-status"></div>
    <div id="mi-preview"></div>
    <div class="form-grid" style="margin-top:16px">
      <div class="field full"><label>Book title *</label><input id="mi-title" maxlength="180" placeholder="e.g. The Silver Glass" /></div>
      <div class="field"><label>Author</label><input id="mi-author" maxlength="140" placeholder="e.g. Vivienne Thorne" /></div>
      <div class="field"><label>Subtitle / series line</label><input id="mi-subtitle" maxlength="240" placeholder="Optional" /></div>
      <div class="field"><label>Trim size</label><select id="mi-trim">${Object.entries(TRIMS)
        .filter(([key]) => key !== "custom")
        .map(([key, trim]) => `<option value="${key}" ${key === "6x9" ? "selected" : ""}>${trim.label}</option>`)
        .join("")}</select></div>
      <div class="field"><label>Starting theme</label><select id="mi-theme">${Object.entries(THEME_PRESETS)
        .map(([key, theme]) => `<option value="${key}">${theme.label} — ${theme.note}</option>`)
        .join("")}</select></div>
    </div>
    <p class="help" style="margin:14px 0 0">Chapter headings such as “Chapter One”, “Part I” and “Prologue”, Markdown headings and Word Heading 1 styles are detected. Front and back matter is recognised by headings such as Copyright, Dedication, Acknowledgements and About the Author.</p>
  `;

  const footer = document.createElement("div");
  footer.className = "row";
  footer.innerHTML = `<button class="btn btn-ghost" data-cancel>Cancel</button><button class="btn btn-primary" data-import disabled>Import manuscript</button>`;
  const modal = openModal({
    title: "Import a manuscript",
    subtitle: "Text, Markdown or Word .docx — split into chapters before you start.",
    body,
    footer,
    wide: true,
  });
  hydrateIcons(modal.shell);

  const drop = body.querySelector("#mi-drop");
  const fileInput = body.querySelector("#mi-file");
  const fileName = body.querySelector("#mi-file-name");
  const fileHint = body.querySelector("#mi-file-hint");
  const status = body.querySelector("#mi-status");
  const preview = body.querySelector("#mi-preview");
  const titleInput = body.querySelector("#mi-title");
  const authorInput = body.querySelector("#mi-author");
  const subtitleInput = body.querySelector("#mi-subtitle");
  const trimInput = body.querySelector("#mi-trim");
  const themeInput = body.querySelector("#mi-theme");
  const importButton = footer.querySelector("[data-import]");
  let parsed = null;
  let sourceName = "";

  const resetPreview = (message = "") => {
    parsed = null;
    sourceName = "";
    importButton.disabled = true;
    preview.innerHTML = "";
    status.innerHTML = message ? `<div class="banner banner-warn">${esc(message)}</div>` : "";
  };

  const handleFile = async (file) => {
    if (!file) return;
    const extension = String(file.name).split(".").pop().toLowerCase();
    if (extension === "doc") {
      resetPreview("Old .doc files cannot be read locally. Open the file in Word and save it as .docx, then try again.");
      return;
    }
    if (!["txt", "text", "md", "markdown", "docx"].includes(extension)) {
      resetPreview("Use a .txt, .md or Word .docx manuscript.");
      return;
    }
    if (file.size > MANUSCRIPT_MAX_BYTES) {
      resetPreview("Keep manuscripts under 8 MB.");
      return;
    }

    parsed = null;
    sourceName = file.name;
    importButton.disabled = true;
    fileName.textContent = file.name;
    fileHint.textContent = `${Math.max(1, Math.round(file.size / 1024)).toLocaleString()} KB · reading and detecting structure`;
    status.innerHTML = `<div class="bb-import-working"><span class="spinner"></span> Reading the manuscript…</div>`;
    preview.innerHTML = "";

    try {
      const data = await ctx.api.parseManuscript(file.name, await fileToBase64(file));
      if (!modal.shell.isConnected) return;
      parsed = data;
      sourceName = file.name;
      titleInput.value = data.title || manuscriptBaseName(file.name);
      authorInput.value = data.author || "";
      subtitleInput.value = data.subtitle || "";
      fileHint.textContent = `${Math.max(1, Math.round(file.size / 1024)).toLocaleString()} KB · ready to import`;
      status.innerHTML = `<div class="bb-import-ok">Structure detected.</div>${
        data.warnings?.length
          ? data.warnings.map((warning) => `<div class="banner banner-warn" style="margin-top:8px">${esc(warning)}</div>`).join("")
          : ""
      }`;
      preview.innerHTML = manuscriptStructureHtml(data);
      importButton.disabled = false;
    } catch (err) {
      if (!modal.shell.isConnected) return;
      resetPreview(err.message || "That manuscript could not be read.");
      fileName.textContent = file.name;
      fileHint.textContent = `${Math.max(1, Math.round(file.size / 1024)).toLocaleString()} KB · not imported`;
    }
  };

  fileInput.addEventListener("change", () => handleFile(fileInput.files?.[0]));
  ["dragenter", "dragover"].forEach((name) =>
    drop.addEventListener(name, (event) => {
      event.preventDefault();
      drop.classList.add("dragover");
    })
  );
  ["dragleave", "dragend"].forEach((name) =>
    drop.addEventListener(name, () => drop.classList.remove("dragover"))
  );
  drop.addEventListener("drop", (event) => {
    event.preventDefault();
    drop.classList.remove("dragover");
    handleFile(event.dataTransfer?.files?.[0]);
  });

  footer.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
  importButton.addEventListener("click", async () => {
    if (!parsed) return;
    const title = titleInput.value.trim();
    if (!title) return toast("Give the book a title", "err");
    importButton.disabled = true;
    const label = importButton.textContent;
    importButton.textContent = "Importing…";
    try {
      const project = await ctx.api.createBuilder({
        title,
        author: authorInput.value.trim(),
        subtitle: subtitleInput.value.trim(),
        trim: trimInput.value,
        theme: themeInput.value,
        source: sourceName,
        sections: parsed.sections,
      });
      modal.close();
      toast(
        `Imported ${parsed.counts.chapters} chapter${parsed.counts.chapters === 1 ? "" : "s"}`,
        "ok"
      );
      window.location.hash = `#/builder/${project.id}`;
    } catch (err) {
      importButton.disabled = false;
      importButton.textContent = label;
      toast(err.message, "err");
    }
  });
}

function openNewBook(ctx) {
  const body = document.createElement("div");
  body.innerHTML = `
    <div class="form-grid">
      <div class="field full"><label>Book title *</label><input id="nb-title" placeholder="e.g. The Silver Glass" /></div>
      <div class="field"><label>Author</label><input id="nb-author" placeholder="e.g. Vivienne Thorne" /></div>
      <div class="field"><label>Subtitle / series line</label><input id="nb-subtitle" placeholder="e.g. A Regency Time Travel Romance" /></div>
      <div class="field"><label>Trim size</label><select id="nb-trim">${Object.entries(TRIMS)
        .filter(([key]) => key !== "custom")
        .map(([key, trim]) => `<option value="${key}" ${key === "6x9" ? "selected" : ""}>${trim.label}</option>`)
        .join("")}</select></div>
      <div class="field"><label>Starting theme</label><select id="nb-theme">${Object.entries(THEME_PRESETS)
        .map(([key, theme]) => `<option value="${key}">${theme.label} — ${theme.note}</option>`)
        .join("")}</select></div>
    </div>
    <p class="help" style="margin:14px 0 0">The new edition starts with copyright, dedication, one chapter, an author's note and an also-by page. You can add more of each.</p>
  `;
  const footer = document.createElement("div");
  footer.className = "row";
  footer.innerHTML = `<button class="btn btn-ghost" data-cancel>Cancel</button><button class="btn btn-primary" data-create>Create edition</button>`;
  const modal = openModal({ title: "New blank book", subtitle: "Start from an empty manuscript.", body, footer, wide: true });
  footer.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
  footer.querySelector("[data-create]").addEventListener("click", async () => {
    const title = body.querySelector("#nb-title").value.trim();
    if (!title) return toast("Give the book a title", "err");
    try {
      const project = await ctx.api.createBuilder({
        title,
        author: body.querySelector("#nb-author").value.trim(),
        subtitle: body.querySelector("#nb-subtitle").value.trim(),
        trim: body.querySelector("#nb-trim").value,
        theme: body.querySelector("#nb-theme").value,
      });
      modal.close();
      window.location.hash = `#/builder/${project.id}`;
    } catch (err) {
      toast(err.message, "err");
    }
  });
}

/* ---------------------------------------------------------------- workspace */

async function renderWorkspace(view, ctx, projectId) {
  const { api } = ctx;
  let project;
  try {
    project = await api.builderProject(projectId);
  } catch {
    view.innerHTML = `<div class="empty"><h3>Edition not found</h3><p>It may have been deleted.</p><a class="btn btn-outline" href="#/builder" style="margin-top:12px">Back to Book Builder</a></div>`;
    return;
  }

  let activeId =
    project.sections.find((section) => section.kind === "chapter")?.id ||
    project.sections[0]?.id ||
    null;
  let tab = "write";
  let saveTimer = null;
  let saving = false;
  let saveQueued = false;
  let editVersion = 0;
  let dirty = false;

  const preview = {
    book: null,
    view: "single",
    page: 0,
    editing: false,
    zoom: null,
    token: 0,
    anchor: null,
    timer: null,
    cleanup: null,
  };

  const activeSection = () => project.sections.find((section) => section.id === activeId) || project.sections[0];

  const setStatus = (text, cls = "") => {
    view.querySelectorAll("[data-bb-status]").forEach((node) => {
      node.textContent = text;
      node.className = `bb-save-state ${cls}`;
    });
  };

  const payload = () => ({
    title: project.title,
    subtitle: project.subtitle,
    author: project.author,
    publisher: project.publisher,
    language: project.language,
    theme: project.theme,
    trim: project.trim,
    bodyFont: project.bodyFont,
    headingFont: project.headingFont,
    headingAlign: project.headingAlign,
    rule: project.rule,
    fontSize: project.fontSize,
    lineHeight: project.lineHeight,
    paragraph: project.paragraph,
    dropCap: project.dropCap,
    chapterNumber: project.chapterNumber,
    sceneBreak: project.sceneBreak,
    header: project.header,
    pageNumbers: project.pageNumbers,
    chapterRecto: project.chapterRecto,
    headerStyle: project.headerStyle,
    sceneBreakText: project.sceneBreakText,
    trimWidth: project.trimWidth,
    trimHeight: project.trimHeight,
    isbn: project.isbn,
    description: project.description,
    keywords: project.keywords,
    publicationDate: project.publicationDate,
    headerText: project.headerText,
    sections: project.sections,
  });

  const markDirty = () => {
    dirty = true;
    editVersion += 1;
    setStatus("Unsaved", "dirty");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => save(), 650);
  };

  async function save() {
    clearTimeout(saveTimer);
    if (saving) {
      saveQueued = true;
      return;
    }
    if (!dirty) return;
    const version = editVersion;
    saving = true;
    setStatus("Saving…", "saving");
    try {
      await api.updateBuilder(project.id, payload());
      if (version === editVersion) {
        dirty = false;
        setStatus("Saved", "saved");
      } else {
        saveQueued = true;
      }
    } catch (err) {
      setStatus("Save failed", "failed");
      toast(err.message, "err");
    } finally {
      saving = false;
      if (saveQueued) {
        saveQueued = false;
        save();
      }
    }
  }

  const paint = () => {
    preview.cleanup?.();
    preview.cleanup = null;
    const endingCount = project.sections.filter(
      (section) => section.kind === "chapter" && endingIssue(section)
    ).length;
    view.innerHTML = `
      <div class="bb-topbar">
        <a class="btn btn-ghost btn-sm" href="#/builder">← Book Builder</a>
        <div class="row">
          ${statusText("Saved", "saved")}
          <button class="btn btn-ghost btn-sm" id="bb-find"><span data-icon="search"></span> Find & replace</button>
          <button class="btn btn-ghost btn-sm" id="bb-check"><span data-icon="check"></span> Check book</button>
          ${
            endingCount
              ? `<button class="btn btn-ghost btn-sm bb-repair-open" id="bb-repair">Repair endings · ${endingCount}</button>`
              : ""
          }
          <button class="btn btn-outline btn-sm" id="bb-details">Book details</button>
          <a class="btn btn-outline btn-sm" href="${api.builderPdfUrl(project.id)}" download><span data-icon="download"></span> PDF</a>
          <a class="btn btn-outline btn-sm" href="${api.builderDocxUrl(project.id)}" download><span data-icon="download"></span> Word</a>
          <a class="btn btn-primary btn-sm" href="${api.builderEpubUrl(project.id)}" download><span data-icon="download"></span> EPUB</a>
        </div>
      </div>

      <div class="bb-heading">
        <div style="min-width:0">
          <div class="eyebrow">Book Builder</div>
          <h1>${esc(project.title)}</h1>
          <p>${esc(project.author || "No author yet")}${project.subtitle ? ` · ${esc(project.subtitle)}` : ""} · ${
            project.sections.filter((section) => section.kind === "chapter").length
          } chapters · ${totalWords(project).toLocaleString()} words</p>
        </div>
        <div class="segmented bb-tabs">
          <button data-tab="write" class="${tab === "write" ? "active" : ""}">Writing</button>
          <button data-tab="format" class="${tab === "format" ? "active" : ""}">Formatting</button>
          <button data-tab="preview" class="${tab === "preview" ? "active" : ""}">Preview</button>
        </div>
      </div>

      <div id="bb-panel"></div>
    `;
    hydrateIcons(view);
    view.querySelectorAll("[data-tab]").forEach((button) =>
      button.addEventListener("click", () => {
        tab = button.getAttribute("data-tab");
        paint();
      })
    );
    view.querySelector("#bb-details").addEventListener("click", openDetails);
    view.querySelector("#bb-find").addEventListener("click", openFindReplace);
    view.querySelector("#bb-check").addEventListener("click", openChecks);
    view.querySelector("#bb-repair")?.addEventListener("click", openRepair);
    renderPanel();
  };

  const renderPanel = () => {
    if (tab === "format") return renderFormat();
    if (tab === "preview") return renderPreview();
    return renderWrite();
  };

  const switchSection = async (id) => {
    if (id === activeId) return;
    await save();
    activeId = id;
    paint();
  };

  const renderWrite = () => {
    const section = activeSection();
    if (!section) return;
    const groups = groupSections(project);
    const isChapter = section.kind === "chapter";
    const sectionWords = words(section.body);
    const label =
      section.kind === "front" ? "FRONT MATTER" : section.kind === "back" ? "BACK MATTER" : `CHAPTER ${chapterNumber(project, section)}`;

    const outlineItem = (item) => {
      const number =
        item.kind === "chapter" ? chapterNumber(project, item) : item.type === "copyright" ? "©" : item.type === "dedication" ? "◆" : "·";
      return `<div class="bb-outline-item ${item.id === activeId ? "active" : ""}" data-section="${item.id}" role="button" tabindex="0">
        <span class="num">${number}</span>
        <span class="nm">${esc(item.title || "Untitled")}</span>
        <span class="wc">${words(item.body).toLocaleString()}</span>
        <span class="bb-item-actions">
          <button data-move="up" title="Move up">↑</button>
          <button data-move="down" title="Move down">↓</button>
          <button data-remove title="Delete">✕</button>
        </span>
      </div>`;
    };

    view.querySelector("#bb-panel").innerHTML = `
      <div class="bb-write">
        <aside class="card bb-outline">
          <div class="bb-outline-head">
            <span class="eyebrow">Manuscript</span>
            <span class="hint">${totalWords(project).toLocaleString()} words</span>
          </div>
          <div class="bb-outline-group">
            <div class="bb-group-label">Front matter <button data-add="front" title="Add front matter">+</button></div>
            ${groups.front.length ? groups.front.map(outlineItem).join("") : '<p class="bb-empty-group">No front matter</p>'}
          </div>
          <div class="bb-outline-group">
            <div class="bb-group-label">Chapters <button data-add="chapter" title="Add chapter">+</button></div>
            ${groups.chapters.map(outlineItem).join("")}
          </div>
          <div class="bb-outline-group">
            <div class="bb-group-label">Back matter <button data-add="back" title="Add back matter">+</button></div>
            ${groups.back.length ? groups.back.map(outlineItem).join("") : '<p class="bb-empty-group">No back matter</p>'}
          </div>
          <div class="bb-outline-tip">Tip: blank lines separate paragraphs. <code>* * *</code> creates a scene break.</div>
        </aside>

        <section class="card bb-editor">
          <div class="bb-editor-meta">
            <span class="bb-kicker">${label}</span>
            <span class="hint"><span id="bb-editor-words">${sectionWords.toLocaleString()}</span> words</span>
            ${statusText("Saved", "saved")}
          </div>
          <input class="bb-title-input" id="bb-sec-title" maxlength="240" value="${esc(section.title)}" placeholder="Section title" />
          <input class="bb-sub-input" id="bb-sec-sub" maxlength="240" value="${esc(section.subtitle || "")}" placeholder="Optional subtitle" />
          <textarea class="bb-body-input" id="bb-sec-body" spellcheck="true" placeholder="${
            isChapter
              ? "Write or paste your chapter here. Separate paragraphs with a blank line."
              : "Write this front or back matter section here."
          }">${esc(section.body)}</textarea>
        </section>
      </div>
    `;

    const panel = view.querySelector("#bb-panel");
    panel.querySelectorAll("[data-section]").forEach((node) => {
      node.addEventListener("click", (event) => {
        if (event.target.closest("[data-move]") || event.target.closest("[data-remove]")) return;
        switchSection(node.getAttribute("data-section"));
      });
      node.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          switchSection(node.getAttribute("data-section"));
        }
      });
      node.querySelector("[data-move='up']").addEventListener("click", (event) => {
        event.stopPropagation();
        moveSection(node.getAttribute("data-section"), -1);
      });
      node.querySelector("[data-move='down']").addEventListener("click", (event) => {
        event.stopPropagation();
        moveSection(node.getAttribute("data-section"), 1);
      });
      node.querySelector("[data-remove]").addEventListener("click", (event) => {
        event.stopPropagation();
        removeSection(node.getAttribute("data-section"));
      });
    });
    panel.querySelectorAll("[data-add]").forEach((button) =>
      button.addEventListener("click", () => {
        const kind = button.getAttribute("data-add");
        if (kind === "chapter") addChapter();
        else addSection(kind);
      })
    );

    const titleInput = panel.querySelector("#bb-sec-title");
    const subtitleInput = panel.querySelector("#bb-sec-sub");
    const bodyInput = panel.querySelector("#bb-sec-body");
    titleInput.addEventListener("input", () => {
      section.title = titleInput.value;
      const node = panel.querySelector(`[data-section="${section.id}"] .nm`);
      if (node) node.textContent = section.title || "Untitled";
      markDirty();
    });
    subtitleInput.addEventListener("input", () => {
      section.subtitle = subtitleInput.value;
      markDirty();
    });
    bodyInput.addEventListener("input", () => {
      section.body = bodyInput.value;
      panel.querySelector("#bb-editor-words").textContent = words(section.body).toLocaleString();
      const wc = panel.querySelector(`[data-section="${section.id}"] .wc`);
      if (wc) wc.textContent = words(section.body).toLocaleString();
      markDirty();
    });
    setTimeout(() => titleInput.focus(), 0);
  };

  const moveSection = (sectionId, direction) => {
    const section = project.sections.find((item) => item.id === sectionId);
    if (!section) return;
    const sameKind = project.sections.filter((item) => item.kind === section.kind);
    const index = sameKind.findIndex((item) => item.id === sectionId);
    const target = sameKind[index + direction];
    if (!target) return;
    const a = project.sections.indexOf(section);
    const b = project.sections.indexOf(target);
    [project.sections[a], project.sections[b]] = [project.sections[b], project.sections[a]];
    markDirty();
    paint();
  };

  const removeSection = async (sectionId) => {
    const section = project.sections.find((item) => item.id === sectionId);
    if (!section) return;
    if (section.kind === "chapter" && project.sections.filter((item) => item.kind === "chapter").length === 1) {
      return toast("A book needs at least one chapter", "err");
    }
    const ok = await confirmDialog({
      title: `Delete “${section.title || "this section"}”?`,
      message: "The text in this section will be removed from the edition. This cannot be undone.",
    });
    if (!ok) return;
    project.sections = project.sections.filter((item) => item.id !== sectionId);
    if (activeId === sectionId) activeId = project.sections.find((item) => item.kind === "chapter")?.id || project.sections[0]?.id;
    markDirty();
    paint();
  };

  const addChapter = () => {
    const chapter = {
      id: crypto.randomUUID(),
      kind: "chapter",
      type: "chapter",
      title: "Untitled Chapter",
      subtitle: "",
      body: "",
    };
    const firstBack = project.sections.findIndex((section) => section.kind === "back");
    project.sections.splice(firstBack === -1 ? project.sections.length : firstBack, 0, chapter);
    activeId = chapter.id;
    markDirty();
    paint();
  };

  const addSection = (kind) => {
    const body = document.createElement("div");
    body.innerHTML = `
      <div class="form-grid">
        <div class="field full"><label>Section title</label><input id="as-title" placeholder="${
          kind === "front" ? "e.g. Epigraph" : "e.g. Acknowledgments"
        }" /></div>
        <div class="field full"><label>Text</label><textarea id="as-body" placeholder="Leave blank and write it in the editor."></textarea></div>
      </div>
    `;
    const footer = document.createElement("div");
    footer.className = "row";
    footer.innerHTML = `<button class="btn btn-ghost" data-cancel>Cancel</button><button class="btn btn-primary" data-add>Add section</button>`;
    const modal = openModal({
      title: kind === "front" ? "Add front matter" : "Add back matter",
      body,
      footer,
    });
    footer.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
    footer.querySelector("[data-add]").addEventListener("click", () => {
      const title = body.querySelector("#as-title").value.trim() || (kind === "front" ? "Front Matter" : "Back Matter");
      const section = {
        id: crypto.randomUUID(),
        kind,
        type: "other",
        title,
        subtitle: "",
        body: body.querySelector("#as-body").value,
      };
      if (kind === "front") {
        const firstChapter = project.sections.findIndex((item) => item.kind === "chapter");
        project.sections.splice(firstChapter === -1 ? project.sections.length : firstChapter, 0, section);
      } else {
        project.sections.push(section);
      }
      activeId = section.id;
      modal.close();
      markDirty();
      paint();
    });
  };

  const openDetails = () => {
    const body = document.createElement("div");
    body.innerHTML = `
      <div class="form-grid">
        <div class="field full"><label>Title</label><input id="bd-title" value="${esc(project.title)}" maxlength="180" /></div>
        <div class="field full"><label>Subtitle / series line</label><input id="bd-subtitle" value="${esc(
          project.subtitle || ""
        )}" maxlength="240" /></div>
        <div class="field"><label>Author</label><input id="bd-author" value="${esc(project.author || "")}" maxlength="140" /></div>
        <div class="field"><label>Publisher</label><input id="bd-publisher" value="${esc(project.publisher || "")}" maxlength="160" /></div>
        <div class="field"><label>Language code</label><input id="bd-language" value="${esc(project.language || "en")}" maxlength="20" /></div>
        <div class="field"><label>ISBN</label><input id="bd-isbn" value="${esc(project.isbn || "")}" maxlength="20" placeholder="978-…" /></div>
        <div class="field"><label>Publication date</label><input id="bd-date" type="date" value="${esc(project.publicationDate || "")}" /></div>
        <div class="field full"><label>Description / store blurb</label><textarea id="bd-description" maxlength="4000" style="min-height:96px">${esc(
          project.description || ""
        )}</textarea></div>
        <div class="field full"><label>Keywords</label><input id="bd-keywords" value="${esc(
          project.keywords || ""
        )}" maxlength="500" placeholder="Comma separated, e.g. psychological thriller, prison, revenge" />
          <span class="help">Used for the PDF keywords and the EPUB subjects Kindle reads.</span></div>
      </div>
      <p class="help" style="margin:14px 0 0">These details are used on the title page, in the PDF metadata and in the EPUB package (identifier, subjects, description and dates).</p>
    `;
    const footer = document.createElement("div");
    footer.className = "row";
    footer.innerHTML = `<button class="btn btn-ghost" data-cancel>Cancel</button><button class="btn btn-primary" data-save>Save details</button>`;
    const modal = openModal({ title: "Book details", body, footer, wide: true });
    footer.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
    footer.querySelector("[data-save]").addEventListener("click", () => {
      project.title = body.querySelector("#bd-title").value.trim() || "Untitled book";
      project.subtitle = body.querySelector("#bd-subtitle").value.trim();
      project.author = body.querySelector("#bd-author").value.trim();
      project.publisher = body.querySelector("#bd-publisher").value.trim();
      project.language = body.querySelector("#bd-language").value.trim() || "en";
      project.isbn = body.querySelector("#bd-isbn").value.replace(/[^0-9Xx-]/g, "").trim();
      project.publicationDate = body.querySelector("#bd-date").value;
      project.description = body.querySelector("#bd-description").value.trim();
      project.keywords = body.querySelector("#bd-keywords").value.trim();
      modal.close();
      markDirty();
      paint();
    });
  };

  const sectionLabel = (section) =>
    section.kind === "chapter"
      ? `Chapter ${chapterNumber(project, section)} · ${section.title || "Untitled"}`
      : `${section.kind === "front" ? "Front matter" : "Back matter"} · ${section.title || "Untitled"}`;

  const openFindReplace = () => {
    const body = document.createElement("div");
    body.innerHTML = `
      <div class="form-grid">
        <div class="field full"><label>Find</label><input id="fr-find" placeholder="Text or pattern" /></div>
        <div class="field full"><label>Replace with</label><input id="fr-replace" placeholder="Leave blank to delete the match" /></div>
        <div class="field full"><label>Scope</label><select id="fr-scope">
          <option value="book">Whole book</option>
          ${project.sections
            .map(
              (section) =>
                `<option value="${section.id}" ${
                  section.id === activeId ? "selected" : ""
                }>${esc(sectionLabel(section))}</option>`
            )
            .join("")}
        </select></div>
      </div>
      <div class="bb-checks" style="margin-top:12px">
        <label><input type="checkbox" id="fr-regex" /> Regular expression</label>
        <label><input type="checkbox" id="fr-case" /> Match case</label>
        <label><input type="checkbox" id="fr-word" /> Whole words only</label>
      </div>
      <div id="fr-result"></div>
    `;
    const footer = document.createElement("div");
    footer.className = "row";
    footer.innerHTML = `<button class="btn btn-ghost" data-close>Close</button>
      <button class="btn btn-outline" data-count>Find</button>
      <button class="btn btn-primary" data-replace>Replace all</button>`;
    const modal = openModal({
      title: "Find & replace",
      subtitle: "Clean up the manuscript across the whole book or a single section.",
      body,
      footer,
      wide: true,
    });

    const findInput = body.querySelector("#fr-find");
    const replaceInput = body.querySelector("#fr-replace");
    const scopeInput = body.querySelector("#fr-scope");
    const regexInput = body.querySelector("#fr-regex");
    const caseInput = body.querySelector("#fr-case");
    const wordInput = body.querySelector("#fr-word");
    const result = body.querySelector("#fr-result");

    const targets = () =>
      scopeInput.value === "book"
        ? project.sections
        : project.sections.filter((section) => section.id === scopeInput.value);

    const matcher = () => {
      const find = findInput.value;
      if (!find) return null;
      let source = regexInput.checked ? find : find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (!regexInput.checked && wordInput.checked) source = `\\b${source}\\b`;
      try {
        return new RegExp(source, caseInput.checked ? "g" : "gi");
      } catch {
        toast("That regular expression is not valid", "err");
        return null;
      }
    };

    const scan = (re) => {
      const hits = [];
      for (const section of targets()) {
        const text = String(section.body || "");
        const found = text.match(re);
        if (!found?.length) continue;
        const at = new RegExp(re.source, re.flags).exec(text)?.index ?? 0;
        hits.push({
          section,
          count: found.length,
          snippet: `${text.slice(Math.max(0, at - 34), at)}⟦${found[0]}⟧${text.slice(
            at + found[0].length,
            at + found[0].length + 48
          )}`
            .replace(/\s+/g, " ")
            .trim(),
        });
      }
      return hits;
    };

    const render = (hits) => {
      const total = hits.reduce((sum, hit) => sum + hit.count, 0);
      if (!total) {
        result.innerHTML = `<p class="help" style="margin:14px 0 0">No matches.</p>`;
        return;
      }
      result.innerHTML = `<p class="bb-fr-summary">${total} match${total === 1 ? "" : "es"} in ${
        hits.length
      } section${hits.length === 1 ? "" : "s"}</p>
        <div class="bb-fr-list">${hits
          .slice(0, 12)
          .map(
            (hit) => `<div class="bb-fr-row"><span class="bb-fr-where">${esc(
              hit.section.title || "Untitled"
            )}</span><code>${esc(hit.snippet)}</code><b>${hit.count}</b></div>`
          )
          .join("")}</div>`;
    };

    footer.querySelector("[data-close]").addEventListener("click", () => modal.close());
    footer.querySelector("[data-count]").addEventListener("click", () => {
      const re = matcher();
      if (re) render(scan(re));
    });
    footer.querySelector("[data-replace]").addEventListener("click", () => {
      const re = matcher();
      if (!re) return;
      const literal = !regexInput.checked;
      let total = 0;
      for (const section of targets()) {
        const before = String(section.body || "");
        const found = before.match(re);
        if (!found?.length) continue;
        total += found.length;
        section.body = literal ? before.replace(re, () => replaceInput.value) : before.replace(re, replaceInput.value);
      }
      if (!total) {
        render([]);
        return;
      }
      markDirty();
      result.innerHTML = `<p class="bb-fr-summary">Replaced ${total} match${total === 1 ? "" : "es"}.</p>`;
      toast(`Replaced ${total} match${total === 1 ? "" : "es"}`, "ok");
      paint();
    });
  };

  const cleanupRules = [
    { label: "double spaces", test: /[ \t]{2,}/g, fix: (body) => body.replace(/[ \t]{2,}/g, " ") },
    {
      label: "spaces before punctuation",
      test: /[ \t]+([,.;:!?])/g,
      fix: (body) => body.replace(/[ \t]+([,.;:!?])/g, "$1"),
    },
    { label: "three dots instead of an ellipsis", test: /\.\.\./g, fix: (body) => body.replace(/\.\.\./g, "…") },
    {
      label: "spaced hyphens instead of an em dash",
      test: /[ \t]+-[ \t]+/g,
      fix: (body) => body.replace(/[ \t]+-[ \t]+/g, " — "),
    },
    { label: "trailing spaces", test: /[ \t]+(?=\n|$)/g, fix: (body) => body.replace(/[ \t]+(?=\n|$)/g, "") },
  ];

  const openChecks = () => {
    const chapters = project.sections.filter((section) => section.kind === "chapter");
    const blank = chapters.filter((section) => !String(section.body || "").trim());
    const short = chapters.filter((section) => {
      const count = words(section.body);
      return count > 0 && count < 300;
    });
    const untitled = chapters.filter(
      (section) => !String(section.title || "").trim() || /^untitled chapter/i.test(String(section.title || "").trim())
    );
    const unfinished = chapters
      .map((section) => ({ section, issue: endingIssue(section) }))
      .filter((row) => row.issue);
    const hasCopyright = project.sections.some(
      (section) => section.kind === "front" && section.type === "copyright"
    );
    const hasBack = project.sections.some(
      (section) => section.kind === "back" && String(section.body || "").trim()
    );
    const counts = cleanupRules.map((rule) => ({
      rule,
      count: project.sections.reduce(
        (sum, section) => sum + (String(section.body || "").match(rule.test) || []).length,
        0
      ),
    }));
    const straightQuotes = project.sections.reduce(
      (sum, section) => sum + (String(section.body || "").match(/["']/g) || []).length,
      0
    );

    const items = [];
    const add = (level, text, detail = "") => items.push({ level, text, detail });
    if (!chapters.length) add("bad", "There are no chapters yet.");
    if (blank.length) {
      add(
        "bad",
        `${blank.length} chapter${blank.length === 1 ? " has" : "s have"} no text.`,
        blank.map((section) => section.title).join(", ")
      );
    }
    if (unfinished.length) {
      add(
        "bad",
        `${unfinished.length} chapter${unfinished.length === 1 ? " stops" : "s stop"} without a finished sentence.`,
        "The text cuts off mid-sentence or mid-word. Use “Repair endings” to review and close them."
      );
    }
    if (short.length) {
      add(
        "warn",
        `${short.length} chapter${short.length === 1 ? " is" : "s are"} under 300 words.`,
        short.map((section) => section.title).join(", ")
      );
    }
    if (untitled.length) {
      add("warn", `${untitled.length} chapter${untitled.length === 1 ? " has" : "s have"} no real title.`);
    }
    if (!hasCopyright) add("warn", "No copyright page in the front matter.");
    if (!hasBack) add("info", "No back matter with text — an author's note or “also by” page is expected in most books.");
    if (!String(project.author || "").trim()) add("warn", "No author name. The title page and Kindle metadata need one.");
    if (!String(project.description || "").trim()) {
      add("warn", "No description. It becomes the EPUB description and your store blurb.");
    }
    if (!String(project.keywords || "").trim()) add("info", "No keywords. They become EPUB subjects for Kindle.");
    if (!String(project.isbn || "").trim()) {
      add("info", "No ISBN. KDP issues one for Kindle, but print and wide distribution need it.");
    }
    for (const { rule, count } of counts) {
      if (count) add("info", `${count} × ${rule.label}.`, "Can be cleaned up automatically.");
    }
    if (straightQuotes) {
      add(
        "info",
        `${straightQuotes} straight quote${straightQuotes === 1 ? "" : "s"}.`,
        "Most trade books use curly quotes; review these by hand."
      );
    }
    if (!items.length) add("good", "Nothing to fix. The book is ready to export.");

    const fixable = counts.reduce((sum, item) => sum + item.count, 0);
    const pageCount = preview.book?.pages.length;
    const body = document.createElement("div");
    body.innerHTML = `
      <div class="bb-check-head">
        <span class="chip chip-quiet">${totalWords(project).toLocaleString()} words</span>
        <span class="chip chip-quiet">${chapters.length} chapters</span>
        ${pageCount ? `<span class="chip chip-quiet">${pageCount} printed pages</span>` : ""}
        <span class="chip chip-quiet">${esc(trimLabel(project))}</span>
      </div>
      <div class="bb-check-list">${items
        .map(
          (item) => `<div class="bb-check-row ${item.level}"><span class="dot"></span><div><strong>${esc(
            item.text
          )}</strong>${item.detail ? `<p>${esc(item.detail)}</p>` : ""}</div></div>`
        )
        .join("")}</div>`;
    const footer = document.createElement("div");
    footer.className = "row";
    footer.innerHTML = `<button class="btn btn-ghost" data-close>Close</button>
      ${
        unfinished.length
          ? `<button class="btn btn-outline" data-repair>Repair ${unfinished.length} ending${
              unfinished.length === 1 ? "" : "s"
            }</button>`
          : ""
      }
      ${
        fixable
          ? `<button class="btn btn-outline" data-clean>Clean up ${fixable} item${fixable === 1 ? "" : "s"}</button>`
          : ""
      }
      <button class="btn btn-primary" data-details>Book details</button>`;
    const modal = openModal({
      title: "Preflight check",
      subtitle: "Print and Kindle readiness at a glance.",
      body,
      footer,
      wide: true,
    });
    footer.querySelector("[data-close]").addEventListener("click", () => modal.close());
    footer.querySelector("[data-details]").addEventListener("click", () => {
      modal.close();
      openDetails();
    });
    footer.querySelector("[data-repair]")?.addEventListener("click", () => {
      modal.close();
      openRepair();
    });
    footer.querySelector("[data-clean]")?.addEventListener("click", () => {
      let changed = 0;
      for (const section of project.sections) {
        const before = String(section.body || "");
        let after = before;
        for (const rule of cleanupRules) after = rule.fix(after);
        if (after !== before) {
          section.body = after;
          changed += 1;
        }
      }
      modal.close();
      if (!changed) return toast("Nothing to clean", "ok");
      markDirty();
      paint();
      toast(`Cleaned up ${changed} section${changed === 1 ? "" : "s"}`, "ok");
    });
  };

  const openRepair = (reviewNotes = null) => {
    const notes = reviewNotes instanceof Map ? reviewNotes : new Map();
    const rows = project.sections
      .filter((section) => section.kind === "chapter")
      .map((section) => {
        const issue = endingIssue(section);
        if (issue) return { section, issue, reviewed: false };
        const why = notes.get(section.id);
        if (!why) return null;
        const paragraph = lastParagraph(section.body);
        if (!paragraph) return null;
        return {
          section,
          reviewed: true,
          issue: { reason: why, paragraph, tail: paragraph.slice(-220) },
        };
      })
      .filter(Boolean);

    const body = document.createElement("div");
    body.innerHTML = `
      <div class="bb-repair-summary">
        <span class="chip chip-quiet" data-remaining>${
          rows.length ? `${rows.length} ending${rows.length === 1 ? "" : "s"} to fix` : "Nothing to fix"
        }</span>
        <p>A chapter is listed when its last paragraph stops without a finished sentence, or when the AI review says the ending does not land — a chapter can end on a perfect full stop and still break off in the middle of a scene. “Continue with AI” rereads the whole chapter and writes the rest of it in the same voice, ending on a complete chapter and leading into the one after it. Nothing changes the book until you press Save ending.</p>
        <div class="bb-repair-controls">
          <label class="bb-repair-field">
            <span>Model</span>
            <select data-model><option value="">Default model</option></select>
          </label>
          <label class="bb-repair-field grow">
            <span>Direction for the AI (optional)</span>
            <input data-direction maxlength="400" placeholder="e.g. she finds the letter and finally confronts him" />
          </label>
          <button class="btn btn-outline btn-sm" data-review>Review all endings with AI</button>
        </div>
      </div>
      ${
        rows.length
          ? `<div class="bb-repair-list">${rows
              .map(
                ({ section, issue, reviewed }) => `<div class="bb-repair-row" data-row="${section.id}">
                  <div class="bb-repair-head">
                    <div class="bb-repair-where"><span class="bb-repair-num">Chapter ${chapterNumber(
                      project,
                      section
                    )}</span><strong>${esc(section.title || "Untitled")}</strong></div>
                    <span class="chip chip-quiet">${words(section.body).toLocaleString()} words</span>
                    ${reviewed ? '<span class="chip chip-quiet bb-ai-flag">AI flag</span>' : ""}
                  </div>
                  <p class="bb-repair-why">${esc(issue.reason)}</p>
                  <blockquote class="bb-repair-tail">…${esc(issue.tail)}</blockquote>
                  <textarea class="bb-repair-text" rows="4" spellcheck="true">${esc(
                    issue.paragraph
                  )}</textarea>
                  <div class="bb-repair-actions">
                    <button class="btn btn-ghost btn-sm bb-ai-continue" data-continue>Continue with AI</button>
                    ${reviewed ? "" : '<button class="btn btn-ghost btn-sm" data-suggest>Suggest a close</button>'}
                    <button class="btn btn-primary btn-sm" data-save>Save ending</button>
                    <button class="btn btn-ghost btn-sm" data-open>Open chapter</button>
                  </div>
                </div>`
              )
              .join("")}</div>`
          : '<div class="bb-check-row good"><span class="dot"></span><div><strong>Every chapter ends on a complete sentence.</strong><p>Run the AI review below to catch endings that are grammatical but stop in the middle of a scene.</p></div></div>'
      }
    `;

    const markFixed = (row) => {
      row.classList.add("fixed");
      const textarea = row.querySelector(".bb-repair-text");
      if (textarea) textarea.disabled = true;
      const actions = row.querySelector(".bb-repair-actions");
      if (actions) actions.innerHTML = '<span class="bb-repair-done">Ending fixed ✓</span>';
    };

    const leftover = () => body.querySelectorAll("[data-row]:not(.fixed)").length;
    const refreshCount = () => {
      const chip = body.querySelector("[data-remaining]");
      const left = leftover();
      if (chip) chip.textContent = left ? `${left} ending${left === 1 ? "" : "s"} left` : "All endings fixed";
    };

    body.querySelectorAll("[data-row]").forEach((row) => {
      const section = project.sections.find((item) => item.id === row.getAttribute("data-row"));
      if (!section) return;
      const textarea = row.querySelector(".bb-repair-text");

      row.querySelector("[data-suggest]")?.addEventListener("click", () => {
        const result = cleanEnding(section.body);
        const suggestion = lastParagraph(result.body);
        if (!suggestion) return toast("That ending could not be tidied automatically", "err");
        textarea.value = suggestion;
        toast(
          result.removed > 0
            ? `Closed at the last complete sentence (${result.removed} characters removed). Press Save ending to keep it.`
            : "Added the missing closing punctuation. Press Save ending to keep it.",
          "ok"
        );
      });

      row.querySelector("[data-continue]").addEventListener("click", async (event) => {
        const button = event.currentTarget;
        const label = button.textContent;
        const model = body.querySelector("[data-model]")?.value || "";
        const direction = (body.querySelector("[data-direction]")?.value || "").trim();
        button.disabled = true;
        button.textContent = "Rereading chapter…";
        try {
          const result = await api.builderContinue(project.id, {
            sectionId: section.id,
            direction,
            model,
          });
          textarea.value = result.continuation;
          textarea.focus();
          let note = row.querySelector(".bb-repair-note");
          if (!note) {
            note = document.createElement("p");
            note.className = "bb-repair-note";
            textarea.after(note);
          }
          note.textContent = `AI draft · ${result.words.toLocaleString()} words with ${result.model} — read it, edit it, then press Save ending.`;
          toast("Draft written. Read it through, then press Save ending.", "ok");
        } catch (err) {
          toast(err.message, "err");
        } finally {
          button.disabled = false;
          button.textContent = label;
        }
      });

      row.querySelector("[data-save]").addEventListener("click", () => {
        const value = textarea.value.trim();
        if (!value) return toast("Write an ending before saving", "err");
        section.body = replaceLastParagraph(section.body, value);
        markDirty();
        markFixed(row);
        refreshCount();
        toast("Ending saved", "ok");
      });

      row.querySelector("[data-open]").addEventListener("click", () => {
        tab = "write";
        activeId = section.id;
        modal.close();
      });
    });

    const footer = document.createElement("div");
    footer.className = "row";
    footer.innerHTML = `<button class="btn btn-ghost" data-close>Close</button>${
      rows.some((row) => !row.reviewed)
        ? `<button class="btn btn-outline" data-cleanall>Close every unfinished ending</button>`
        : ""
    }<button class="btn btn-primary" data-done>Done</button>`;

    const modal = openModal({
      title: "Repair chapter endings",
      subtitle: "Chapters that stop mid-sentence, ready to close one at a time.",
      body,
      footer,
      wide: true,
      onClose: () => paint(),
    });

    footer.querySelector("[data-close]").addEventListener("click", () => modal.close());
    footer.querySelector("[data-done]").addEventListener("click", () => modal.close());
    footer.querySelector("[data-cleanall]")?.addEventListener("click", async () => {
      const pending = [...body.querySelectorAll("[data-row]:not(.fixed)")];
      if (!pending.length) return toast("Nothing left to close", "ok");
      const ok = await confirmDialog({
        title: `Close ${pending.length} unfinished ending${pending.length === 1 ? "" : "s"}?`,
        message:
          "Each chapter will be trimmed back to its last complete sentence and closed with punctuation. Any text after that sentence is removed. Open the chapters afterwards to check them.",
      });
      if (!ok) return;
      let count = 0;
      for (const row of pending) {
        const section = project.sections.find((item) => item.id === row.getAttribute("data-row"));
        if (!section) continue;
        const result = cleanEnding(section.body);
        if (!result.changed) continue;
        section.body = result.body;
        markFixed(row);
        count += 1;
      }
      if (!count) return toast("Nothing could be closed automatically", "err");
      markDirty();
      toast(`Closed ${count} ending${count === 1 ? "" : "s"}`, "ok");
      modal.close();
    });

    const reviewButton = body.querySelector("[data-review]");
    reviewButton?.addEventListener("click", async () => {
      const label = reviewButton.textContent;
      const model = body.querySelector("[data-model]")?.value || "";
      reviewButton.disabled = true;
      reviewButton.textContent = "Reading every ending…";
      try {
        const result = await api.builderReviewEndings(project.id, { model });
        const flagged = new Map(
          result.results
            .filter((item) => item.lands === false)
            .map((item) => [item.sectionId, item.why || "The ending stops in the middle of a scene."])
        );
        if (!flagged.size) {
          toast(
            `${result.model} read ${result.judged} chapter ending${result.judged === 1 ? "" : "s"} and every one of them lands.`,
            "ok"
          );
          reviewButton.disabled = false;
          reviewButton.textContent = label;
          return;
        }
        modal.close();
        openRepair(flagged);
        toast(
          `${flagged.size} ending${flagged.size === 1 ? "" : "s"} the AI says do not land. Use Continue with AI on each one.`,
          "ok"
        );
      } catch (err) {
        toast(err.message, "err");
        reviewButton.disabled = false;
        reviewButton.textContent = label;
      }
    });

    api
      .builderMeta()
      .then((meta) => {
        const select = body.querySelector("[data-model]");
        const names = Array.isArray(meta.models) ? meta.models : [];
        if (!select || !names.length) return;
        const preferred = String(meta.defaultModel || "");
        select.innerHTML = names
          .map(
            (name) =>
              `<option value="${esc(name)}"${name === preferred ? " selected" : ""}>${esc(name)}</option>`
          )
          .join("");
      })
      .catch(() => {});
  };

  const renderFormat = () => {
    const chapter = project.sections.find((section) => section.kind === "chapter");
    view.querySelector("#bb-panel").innerHTML = `
      <div class="bb-format-layout">
        <div class="bb-settings">
          <section class="card card-pad">
            <div class="card-head"><div><h3>Theme</h3><p>Choose a starting design. Every control below can still be adjusted.</p></div><span class="chip chip-quiet">${esc(
              THEME_PRESETS[project.theme]?.label || project.theme
            )}</span></div>
            <div class="bb-themes">${Object.entries(THEME_PRESETS)
              .map(
                ([key, theme]) => `<button class="bb-theme ${project.theme === key ? "selected" : ""}" data-theme="${key}">
                  <span class="bb-theme-page" style="font-family:${FONT_STACKS[theme.bodyFont]};text-align:${theme.headingAlign}">
                    <i></i><b>${esc(theme.label)}</b><i></i><i></i>
                  </span>
                  <span><strong>${esc(theme.label)}</strong><small>${esc(theme.note)}</small></span>
                </button>`
              )
              .join("")}</div>
          </section>

          <section class="card card-pad">
            <div class="card-head"><div><h3>Page & type</h3><p>Print geometry and the reading texture.</p></div></div>
            <div class="form-grid">
              <div class="field"><label>Trim size</label><select data-set="trim">${Object.entries(TRIMS)
                .map(
                  ([key, trim]) =>
                    `<option value="${key}" ${key === project.trim ? "selected" : ""}>${
                      key === "custom" ? "Custom size…" : trim.label
                    }</option>`
                )
                .join("")}</select></div>
              ${
                project.trim === "custom"
                  ? `<div class="field"><label>Width (in)</label><input type="number" min="3" max="12" step="0.125" value="${
                      Number(project.trimWidth) || 6
                    }" data-set="trimWidth" /></div>
                    <div class="field"><label>Height (in)</label><input type="number" min="4" max="15" step="0.125" value="${
                      Number(project.trimHeight) || 9
                    }" data-set="trimHeight" /></div>`
                  : ""
              }
              <div class="field"><label>Body font</label><select data-set="bodyFont">${Object.entries(FONTS)
                .map(([key, label]) => `<option value="${key}" ${key === project.bodyFont ? "selected" : ""}>${label}</option>`)
                .join("")}</select></div>
              <div class="field"><label>Heading font</label><select data-set="headingFont">${Object.entries(FONTS)
                .map(([key, label]) => `<option value="${key}" ${key === project.headingFont ? "selected" : ""}>${label}</option>`)
                .join("")}</select></div>
              <div class="field"><label>Heading alignment</label><select data-set="headingAlign"><option value="center" ${
                project.headingAlign === "center" ? "selected" : ""
              }>Centered</option><option value="left" ${
                project.headingAlign === "left" ? "selected" : ""
              }>Left aligned</option></select></div>
              <div class="field full"><label>Body size <output data-out="fontSize">${project.fontSize} pt</output></label>
                <input type="range" min="9" max="14" step="0.5" value="${project.fontSize}" data-set="fontSize" data-out="fontSize" /></div>
              <div class="field full"><label>Line height <output data-out="lineHeight">${project.lineHeight}</output></label>
                <input type="range" min="1.25" max="2" step="0.05" value="${project.lineHeight}" data-set="lineHeight" data-out="lineHeight" /></div>
              <div class="field"><label>Paragraphs</label><select data-set="paragraph"><option value="indent" ${
                project.paragraph === "indent" ? "selected" : ""
              }>Indented first line</option><option value="spaced" ${
                project.paragraph === "spaced" ? "selected" : ""
              }>Spaced, no indent</option></select></div>
              <div class="field"><label>Scene break</label><select data-set="sceneBreak"><option value="asterisks" ${
                project.sceneBreak === "asterisks" ? "selected" : ""
              }>* * *</option><option value="line" ${
                project.sceneBreak === "line" ? "selected" : ""
              }>Short rule</option><option value="blank" ${
                project.sceneBreak === "blank" ? "selected" : ""
              }>Blank space</option><option value="custom" ${
                project.sceneBreak === "custom" ? "selected" : ""
              }>Custom symbol</option></select></div>
              ${
                project.sceneBreak === "custom"
                  ? `<div class="field"><label>Symbol</label><input data-set="sceneBreakText" value="${esc(
                      project.sceneBreakText || "* * *"
                    )}" maxlength="12" /></div>`
                  : ""
              }
            </div>
            <div class="bb-checks">
              <label><input type="checkbox" data-set="dropCap" ${project.dropCap ? "checked" : ""} /> Drop cap on the first paragraph</label>
              <label><input type="checkbox" data-set="chapterNumber" ${project.chapterNumber ? "checked" : ""} /> Show “Chapter One”</label>
              <label><input type="checkbox" data-set="rule" ${project.rule ? "checked" : ""} /> Rule under the chapter title</label>
              <label><input type="checkbox" data-set="chapterRecto" ${project.chapterRecto ? "checked" : ""} /> Start chapters and back matter on a right-hand page</label>
            </div>
            <p class="help" style="margin:10px 0 0">With right-hand openings, a blank verso is added where a chapter would otherwise fall on the left. Blank pages count towards the page numbers, as in print.</p>
          </section>

          <section class="card card-pad">
            <div class="card-head"><div><h3>Page furniture</h3><p>Running heads and folios.</p></div></div>
            <div class="form-grid">
              <div class="field full"><label>Running head</label><input data-set="headerText" value="${esc(
                project.headerText || ""
              )}" placeholder="${esc(project.title)}" maxlength="160" />
                <span class="help">Leave blank to use the book title. Running heads are omitted on chapter-opening pages.</span></div>
              <div class="field"><label><input type="checkbox" data-set="header" ${project.header ? "checked" : ""} /> Show running head</label></div>
              <div class="field"><label><input type="checkbox" data-set="pageNumbers" ${
                project.pageNumbers ? "checked" : ""
              } /> Show page numbers</label></div>
              <div class="field full"><label>Running head style</label><select data-set="headerStyle">
                <option value="title" ${
                  project.headerStyle !== "alternating" ? "selected" : ""
                }>Book title on both pages</option>
                <option value="alternating" ${
                  project.headerStyle === "alternating" ? "selected" : ""
                }>Book title (left) and chapter title (right)</option>
              </select></div>
            </div>
          </section>
        </div>

        <aside class="bb-preview-col">
          <div class="bb-preview-head"><span class="eyebrow">Live page preview</span><span class="hint">${esc(
            trimLabel(project)
          )}</span></div>
          <div id="bb-paper" class="bb-paper" style="aspect-ratio:${trimRatio(project)}">${paperHtml(project, chapter)}</div>
          <p class="hint" style="text-align:center;margin:10px 0 0">The PDF uses this exact geometry. EPUB reflows to the reader's screen.</p>
        </aside>
      </div>
    `;

    const panel = view.querySelector("#bb-panel");
    panel.querySelectorAll("[data-theme]").forEach((button) =>
      button.addEventListener("click", () => {
        const key = button.getAttribute("data-theme");
        const preset = THEME_PRESETS[key];
        project.theme = key;
        project.bodyFont = preset.bodyFont;
        project.headingFont = preset.headingFont;
        project.headingAlign = preset.headingAlign;
        project.rule = preset.rule;
        project.dropCap = preset.dropCap;
        markDirty();
        renderFormat();
      })
    );
    panel.querySelectorAll("[data-set]").forEach((control) => {
      const event = control.type === "text" ? "input" : "change";
      control.addEventListener(event, () => {
        const key = control.getAttribute("data-set");
        let value;
        if (control.type === "checkbox") value = control.checked;
        else if (control.type === "range" || control.type === "number") value = Number(control.value);
        else value = control.value;
        project[key] = value;
        markDirty();
        if (key === "trim" || key === "sceneBreak") {
          renderFormat();
          return;
        }
        const output = panel.querySelector(`output[data-out="${key}"]`);
        if (output) output.textContent = key === "fontSize" ? `${value} pt` : value;
        const paper = panel.querySelector("#bb-paper");
        if (paper) {
          paper.style.aspectRatio = trimRatio(project);
          paper.innerHTML = paperHtml(project, project.sections.find((section) => section.kind === "chapter"));
        }
      });
    });
  };

  const previewPages = () => preview.book?.pages || [];
  const clampPage = (index) => Math.max(0, Math.min(index, (previewPages().length || 1) - 1));
  const perView = () => (preview.view === "spread" ? 2 : 1);

  const previewScale = () => {
    const stage = view.querySelector("#bb-stage");
    const geom = preview.book?.geometry;
    if (!stage || !geom) return 1;
    const cols = perView();
    const gap = cols > 1 ? 22 : 0;
    const across = (stage.clientWidth - 52 - gap) / (geom.pw * cols);
    const down = (stage.clientHeight - 52) / geom.ph;
    return Math.max(0.32, Math.min(1.4, Math.min(across, down)));
  };

  const paintPreview = () => {
    const panel = view.querySelector("#bb-panel");
    const pagesEl = panel?.querySelector("#bb-pages");
    const book = preview.book;
    if (!panel || !pagesEl || !book) return;
    const total = book.pages.length;
    const cols = perView();
    preview.page = clampPage(preview.page);
    let start = preview.page;
    let lead = false;
    // Print spreads run verso (left) then recto (right). Page one is a recto,
    // so the first spread shows it alone on the right-hand side.
    if (cols === 2) {
      if (start === 0) lead = true;
      else start = start % 2 === 1 ? start : start - 1;
      preview.page = start;
    }
    const shown = book.pages.slice(start, lead ? 1 : start + cols);
    const scale = preview.zoom ?? previewScale();
    pagesEl.style.zoom = String(scale);
    pagesEl.dataset.view = cols === 2 ? "spread" : "single";
    const gap = lead
      ? `<div class="bb-page-gap" style="width:${book.geometry.pw}px;height:${book.geometry.ph}px"></div>`
      : "";
    pagesEl.innerHTML = gap + shown.map((page) => pageMarkup(page, project, book.geometry)).join("");

    const count = panel.querySelector("#bb-count");
    if (count) {
      count.textContent = shown.length > 1
        ? `${start + 1}–${start + shown.length} of ${total}`
        : `${start + 1} of ${total}`;
    }
    const prev = panel.querySelector("[data-prev]");
    const next = panel.querySelector("[data-next]");
    if (prev) prev.disabled = start === 0;
    if (next) next.disabled = start + shown.length >= total;
    const zoomLabel = panel.querySelector("#bb-zoom-label");
    if (zoomLabel) {
      zoomLabel.textContent = `${Math.round(scale * 100)}%`;
      zoomLabel.classList.toggle("fit", preview.zoom == null);
    }
    const note = panel.querySelector("#bb-preview-note");
    if (note) {
      note.innerHTML = `<span>${total} page${total === 1 ? "" : "s"} · ${esc(
        TRIMS[project.trim]?.label || project.trim
      )} · ${totalWords(project).toLocaleString()} words</span>
        <span>${
          preview.editing
            ? "Editing on — click any heading or paragraph to change it."
            : "Turn on Edit to change the text straight on the page."
        }</span>`;
    }
  };

  const goTo = (index) => {
    preview.page = clampPage(index);
    paintPreview();
  };

  const stepPreview = (delta) => {
    if (preview.view !== "spread") return goTo(preview.page + delta);
    if (delta > 0) return goTo(preview.page === 0 ? 1 : preview.page + 2);
    return goTo(preview.page <= 1 ? 0 : preview.page - 2);
  };

  const buildJump = () => {
    const panel = view.querySelector("#bb-panel");
    const select = panel?.querySelector("#bb-jump");
    const book = preview.book;
    if (!select || !book) return;
    const chapters = project.sections.filter((section) => section.kind === "chapter");
    const options = [];
    for (const section of project.sections) {
      const index = book.sectionPages[section.id];
      if (index == null) continue;
      const label =
        section.kind === "chapter"
          ? `Chapter ${chapters.findIndex((item) => item.id === section.id) + 1} · ${section.title || "Untitled"}`
          : `${section.kind === "front" ? "Front matter" : "Back matter"} · ${section.title || "Untitled"}`;
      options.push(`<option value="${index}">${esc(label)}</option>`);
    }
    select.innerHTML = `<option value="">Jump to…</option>${options.join("")}`;
  };

  const layoutPreview = (anchor = null) => {
    const panel = view.querySelector("#bb-panel");
    if (!panel || tab !== "preview") return;
    if (anchor) preview.anchor = anchor;
    preview.token += 1;
    const token = preview.token;
    const busy = panel.querySelector("#bb-typeset");
    busy?.classList.add("on");
    clearTimeout(preview.timer);
    preview.timer = setTimeout(() => {
      if (token !== preview.token || !panel.isConnected || tab !== "preview") return;
      try {
        preview.book = paginateStable(project);
      } catch (err) {
        busy?.classList.remove("on");
        toast(err.message || "The pages could not be typeset", "err");
        return;
      }
      const target = preview.anchor;
      preview.anchor = null;
      if (target) {
        const index =
          target.bstart != null
            ? preview.book.pages.findIndex((page) => page.html.includes(`data-bstart="${target.bstart}"`))
            : preview.book.pages.findIndex((page) => page.sectionId === target.sec);
        if (index >= 0) preview.page = index;
      }
      busy?.classList.remove("on");
      buildJump();
      paintPreview();
    }, 24);
  };

  const splitParagraph = (node) => {
    let offset = null;
    try {
      const selection = window.getSelection();
      if (selection?.rangeCount) {
        const range = selection.getRangeAt(0).cloneRange();
        range.selectNodeContents(node);
        range.setEnd(selection.getRangeAt(0).endContainer, selection.getRangeAt(0).endOffset);
        offset = range.toString().length;
      }
    } catch {
      offset = null;
    }
    const text = node.innerText.replace(/\r/g, "");
    const at = offset == null ? text.length : Math.max(0, Math.min(offset, text.length));
    node.innerText = `${text.slice(0, at)}\n\n${text.slice(at)}`;
    node.blur();
  };

  const cleanEdit = (value) =>
    String(value)
      .replace(/\r\n?/g, "\n")
      .replace(/[ \t]+/g, " ")
      .replace(/^[ \t\n]+|[ \t\n]+$/g, "");

  const commitEdit = (node) => {
    const section = project.sections.find((item) => item.id === node.getAttribute("data-sec"));
    if (!section) return;
    if (node.hasAttribute("data-edit-title")) {
      const value = cleanEdit(node.innerText).replace(/\s+/g, " ").slice(0, 240) || "Untitled Chapter";
      if (value === section.title) return;
      section.title = value;
      markDirty();
      layoutPreview({ sec: section.id });
      return;
    }
    if (node.hasAttribute("data-edit-subtitle")) {
      const value = cleanEdit(node.innerText).replace(/\s+/g, " ").slice(0, 240);
      if (value === (section.subtitle || "")) return;
      section.subtitle = value;
      markDirty();
      layoutPreview({ sec: section.id });
      return;
    }
    const bstart = Number(node.getAttribute("data-bstart"));
    const bend = Number(node.getAttribute("data-bend"));
    const start = Number(node.getAttribute("data-start"));
    const end = Number(node.getAttribute("data-end"));
    if (!Number.isFinite(bstart) || !Number.isFinite(bend)) return;
    const raw = section.body.slice(bstart, bend);
    if (!raw) return;
    const collapsed = collapse(raw);
    if (start > collapsed.text.length || end > collapsed.text.length) return;
    const value = cleanEdit(node.innerText);
    const before = raw.slice(0, collapsed.map[start] ?? raw.length);
    const after = raw.slice(end >= collapsed.text.length ? raw.length : collapsed.map[end]);
    const next = `${before}${value}${after}`;
    if (next === raw) return;
    section.body = `${section.body.slice(0, bstart)}${next}${section.body.slice(bend)}`;
    markDirty();
    layoutPreview({ sec: section.id, bstart });
  };

  const beginEdit = (node, event) => {
    const page = node.closest(".bb-page");
    const before = node.innerHTML;
    let cancelled = false;
    node.setAttribute("contenteditable", "plaintext-only");
    node.classList.add("bb-editing");
    page?.classList.add("bb-page-editing");
    node.focus({ preventScroll: true });
    try {
      const range = document.caretRangeFromPoint?.(event.clientX, event.clientY);
      const selection = window.getSelection();
      if (range && selection) {
        selection.removeAllRanges();
        selection.addRange(range);
      }
    } catch {
      /* the caret stays where the browser put it */
    }

    const onKey = (keyEvent) => {
      if (keyEvent.key === "Escape") {
        keyEvent.preventDefault();
        cancelled = true;
        node.innerHTML = before;
        node.blur();
      } else if (keyEvent.key === "Enter") {
        keyEvent.preventDefault();
        splitParagraph(node);
      }
    };
    const onBlur = () => {
      node.removeEventListener("keydown", onKey);
      node.removeAttribute("contenteditable");
      node.classList.remove("bb-editing");
      page?.classList.remove("bb-page-editing");
      if (cancelled) return;
      commitEdit(node);
    };
    node.addEventListener("keydown", onKey);
    node.addEventListener("blur", onBlur, { once: true });
  };

  const renderPreview = () => {
    const panel = view.querySelector("#bb-panel");
    panel.innerHTML = `
      <div class="bb-preview">
        <div class="bb-bookbar">
          <div class="bb-bar-group">
            <button class="bb-nav-btn" type="button" data-prev title="Previous page (←)" aria-label="Previous page">‹</button>
            <span class="bb-page-count" id="bb-count">—</span>
            <button class="bb-nav-btn" type="button" data-next title="Next page (→)" aria-label="Next page">›</button>
          </div>
          <div class="bb-bar-group bb-bar-tools">
            <select id="bb-jump" class="bb-jump" aria-label="Jump to a chapter"><option value="">Jump to…</option></select>
            <div class="segmented bb-view-toggle">
              <button type="button" data-view="single" class="${preview.view === "single" ? "active" : ""}">Single</button>
              <button type="button" data-view="spread" class="${preview.view === "spread" ? "active" : ""}">Double</button>
            </div>
            <div class="bb-zoom">
              <button type="button" class="bb-zoom-btn" data-zoom-out title="Zoom out">−</button>
              <button type="button" class="bb-zoom-btn" data-zoom-fit id="bb-zoom-label" title="Fit the page to the window">100%</button>
              <button type="button" class="bb-zoom-btn" data-zoom-in title="Zoom in">+</button>
            </div>
            <button type="button" class="btn btn-outline btn-sm bb-edit-toggle ${
              preview.editing ? "is-on" : ""
            }" data-edit-toggle aria-pressed="${preview.editing}"><span data-icon="pen"></span> Edit</button>
          </div>
        </div>
        <div class="bb-stage${preview.editing ? " bb-editing" : ""}" id="bb-stage">
          <div class="bb-pages" id="bb-pages"></div>
          <div class="bb-typeset" id="bb-typeset"><span class="spinner"></span> Typesetting the pages…</div>
        </div>
        <p class="bb-preview-note" id="bb-preview-note"></p>
      </div>`;
    hydrateIcons(panel);

    const stage = panel.querySelector("#bb-stage");
    panel.querySelector("[data-prev]").addEventListener("click", () => stepPreview(-1));
    panel.querySelector("[data-next]").addEventListener("click", () => stepPreview(1));
    panel.querySelectorAll("[data-view]").forEach((button) =>
      button.addEventListener("click", () => {
        const mode = button.getAttribute("data-view");
        if (mode === preview.view) return;
        preview.view = mode;
        panel.querySelectorAll("[data-view]").forEach((item) => item.classList.toggle("active", item === button));
        paintPreview();
      })
    );
    panel.querySelector("[data-zoom-in]").addEventListener("click", () => {
      preview.zoom = Math.min(2.5, Math.round((preview.zoom ?? previewScale()) * 10 + 1) / 10);
      paintPreview();
    });
    panel.querySelector("[data-zoom-out]").addEventListener("click", () => {
      preview.zoom = Math.max(0.3, Math.round((preview.zoom ?? previewScale()) * 10 - 1) / 10);
      paintPreview();
    });
    panel.querySelector("[data-zoom-fit]").addEventListener("click", () => {
      preview.zoom = null;
      paintPreview();
    });
    panel.querySelector("#bb-jump").addEventListener("change", (event) => {
      if (event.target.value === "") return;
      preview.page = Number(event.target.value);
      paintPreview();
      event.target.value = "";
    });
    panel.querySelector("[data-edit-toggle]").addEventListener("click", (event) => {
      preview.editing = !preview.editing;
      const button = event.currentTarget;
      button.classList.toggle("is-on", preview.editing);
      button.setAttribute("aria-pressed", String(preview.editing));
      stage.classList.toggle("bb-editing", preview.editing);
      paintPreview();
    });

    stage.addEventListener("pointerdown", (event) => {
      if (!preview.editing) return;
      const node = event.target.closest("[data-edit-text], [data-edit-title], [data-edit-subtitle]");
      if (!node || node.isContentEditable) return;
      event.preventDefault();
      beginEdit(node, event);
    });

    const onKey = (event) => {
      if (tab !== "preview") return;
      const target = event.target;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (event.key === "ArrowRight" || event.key === "PageDown") {
        event.preventDefault();
        stepPreview(1);
      } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        stepPreview(-1);
      } else if (event.key === "Home") {
        event.preventDefault();
        goTo(0);
      } else if (event.key === "End") {
        event.preventDefault();
        goTo(previewPages().length - 1);
      }
    };
    document.addEventListener("keydown", onKey);
    const onResize = () => {
      if (!panel.isConnected || tab !== "preview") return;
      paintPreview();
    };
    window.addEventListener("resize", onResize);

    preview.cleanup = () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      clearTimeout(preview.timer);
    };

    layoutPreview();
  };

  paint();

  return () => {
    clearTimeout(saveTimer);
    preview.cleanup?.();
    preview.cleanup = null;
    if (dirty) save();
  };
}

/* ------------------------------------------------------------------ paper */

function paperHtml(project, section) {
  const chapter = section || { title: "Chapter One", body: "" };
  const number = Math.max(
    1,
    project.sections.filter((item) => item.kind === "chapter").findIndex((item) => item.id === chapter.id) + 1
  );
  const trimmed = String(chapter.body || "").trim();
  const preview = trimmed
    ? trimmed.split(/\n{2,}/).slice(0, 4).join("\n\n")
    : "The first line of your chapter will appear here. Add text in the Writing tab and this page updates as you work.";
  return `<div class="bb-paper-inner ${project.dropCap ? "dropcap" : ""}" style="font-family:${FONT_STACKS[project.bodyFont]};font-size:${Math.max(
    11,
    project.fontSize
  )}px;line-height:${project.lineHeight};--bb-heading-font:${FONT_STACKS[project.headingFont]}">
    <div class="bb-paper-content">
      ${project.chapterNumber ? `<div class="bb-paper-kicker">Chapter ${numberWord(number)}</div>` : ""}
      <h3 style="text-align:${project.headingAlign}">${esc(chapter.title || "Untitled Chapter")}</h3>
      ${project.rule ? '<hr class="bb-paper-rule" />' : ""}
      <div class="bb-paper-prose">${markdown(preview)}</div>
    </div>
    ${project.pageNumbers ? '<div class="bb-paper-number">1</div>' : ""}
  </div>`;
}

/* -------------------------------------------------------------------- entry */

export default async function render(view, ctx) {
  if (ctx.params?.id) return renderWorkspace(view, ctx, ctx.params.id);
  return renderList(view, ctx);
}
