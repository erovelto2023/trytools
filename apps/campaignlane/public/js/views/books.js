import {
  esc,
  hydrateIcons,
  toast,
  statusPill,
  fmtDate,
  fmtBytes,
  markdown,
  fileExt,
  openModal,
  openMediaViewer,
  confirmDialog,
} from "../ui.js";
import { ratioOptions, ratioById } from "../aspects.js";

const ONES = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
  "seventeen", "eighteen", "nineteen",
];
const TENS = { 20: "twenty", 30: "thirty", 40: "forty", 50: "fifty", 60: "sixty" };

function numberWord(number) {
  const n = Math.max(1, Math.min(60, Number(number) || 1));
  if (n < 20) return ONES[n];
  const tens = Math.floor(n / 10) * 10;
  const rest = n % 10;
  return rest ? `${TENS[tens]}-${ONES[rest]}` : TENS[tens];
}

const chapterFile = (number) => `chapter-${numberWord(number)}.txt`;

const authorProfiles = (state) =>
  (state.agents || []).filter((agent) => (agent.categories || []).includes("Author Profiles"));

const authorOptions = (state, selected = []) => {
  const authors = authorProfiles(state);
  const genres = [
    ...new Set(authors.map((agent) => agent.genre || agent.categories.find((cat) => cat !== "Author Profiles"))),
  ];
  return genres
    .map(
      (genre) => `<optgroup label="${esc(genre)}">${authors
        .filter((agent) => (agent.genre || agent.categories[0]) === genre)
        .map(
          (agent) =>
            `<option value="${agent.slug}" ${selected.includes(agent.slug) ? "selected" : ""}>${esc(agent.name)}</option>`
        )
        .join("")}</optgroup>`
    )
    .join("");
};

const LANGUAGES = [
  "English (US)", "English (UK)", "English (AU)", "Spanish", "French", "German",
  "Portuguese (BR)", "Italian", "Dutch", "Japanese", "Korean", "Chinese (Simplified)",
  "Arabic", "Hindi",
];

const POVS = [
  "Third person limited",
  "First person",
  "Multiple close third",
  "Third person omniscient",
  "Second person",
];

const ANALYSIS_FIELDS = [
  {
    key: "strengths",
    label: "Book strengths & weaknesses",
    file: "book-strength.txt",
    placeholder:
      "Paste your strengths & weaknesses report here. Leave it blank and the AI will run this analysis from the comparable title and description.",
  },
  {
    key: "discourse",
    label: "Discourse analysis",
    file: "discourse-analysis.txt",
    placeholder:
      "Paste your discourse analysis here. Leave it blank and the AI will write one from the comparable title and description.",
  },
  {
    key: "thematic",
    label: "Thematic analysis",
    file: "thematic-analysis.txt",
    placeholder:
      "Paste your thematic analysis here. Leave it blank and the AI will write one from the comparable title and description.",
  },
  {
    key: "structural",
    label: "Structural analysis",
    file: "structural-analysis.txt",
    placeholder:
      "Paste your structural analysis here. Leave it blank and the AI will write one from the comparable title and description.",
  },
];

const progressPercent = (book) => {
  const total = Number(book.progress?.total) || 0;
  const done = Number(book.progress?.done) || 0;
  if (!total) return book.status === "completed" ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round((done / total) * 100)));
};

const modelOptions = (state, current) => {
  const models = Array.isArray(state.health?.models) ? state.health.models.map((model) => model.name) : [];
  const fallback = state.health?.defaultModel || "qwen3.5:latest";
  const names = [...new Set([current, ...models, fallback].filter(Boolean))];
  return names.map((name) => `<option ${name === current ? "selected" : ""}>${esc(name)}</option>`).join("");
};

/* --------------------------------------------------------------------- list */

async function renderList(view, ctx) {
  const { api } = ctx;
  const books = await api.books().catch(() => []);

  view.innerHTML = `
    <div class="page-head">
      <div>
        <div class="eyebrow">KDP Book Studio</div>
        <h1>Books</h1>
        <p>Four market analyses, a research brief, an original outline, every chapter as its own file, and front and back matter — then the Amazon description, keywords, categories and cover prompts.</p>
      </div>
      <div class="row">
        <a class="btn btn-outline" href="#/builder"><span data-icon="pen"></span> Book Builder</a>
        <a class="btn btn-primary" href="#/books/new">+ New book</a>
      </div>
    </div>

    <div class="book-flow card">
      ${[
        ["1", "Analyse", "Strengths, discourse, thematic and structural reports — yours or generated."],
        ["2", "Research & outline", "Find the gap, design the cast, map beginning / middle / end for every chapter."],
        ["3", "Write", "Each chapter drafted to your word target, with distinct openings, continuity and front/back matter."],
        ["4", "Publish", "4,000-character description, 7 keywords, 3 current categories, 5 cover directions."],
      ]
        .map(
          ([num, title, text]) => `<div class="book-flow-step">
            <span class="num">${num}</span>
            <div><strong>${title}</strong><p>${esc(text)}</p></div>
          </div>`
        )
        .join("")}
    </div>

    <div id="books-list"></div>
  `;

  const list = view.querySelector("#books-list");
  if (!books.length) {
    list.innerHTML = `<div class="empty" style="margin-top:16px">
      <div class="empty-art" data-icon="book"></div>
      <h3>No books yet</h3>
      <p>Start with a comparable title, paste whatever analysis you already have, and choose your chapter count. The studio writes the files you can open in Book Builder for formatting and export.</p>
      <a class="btn btn-primary" href="#/books/new" style="margin-top:12px">Build your first book</a>
    </div>`;
  } else {
    list.innerHTML = `<div class="grid grid-3" style="margin-top:16px">${books
      .map((book, index) => {
        const percent = progressPercent(book);
        const gradients = [
          "linear-gradient(135deg,#4f46e5,#818cf8)",
          "linear-gradient(135deg,#0f766e,#2dd4bf)",
          "linear-gradient(135deg,#9d174d,#f472b6)",
          "linear-gradient(135deg,#b45309,#fbbf24)",
          "linear-gradient(135deg,#1e293b,#64748b)",
        ];
        return `<div class="tile book-card" data-open="${book.id}" tabindex="0" role="button">
          <div class="tile-art book-art" style="background:${gradients[index % gradients.length]}">
            <span>${esc((book.title || "B").slice(0, 1).toUpperCase())}</span>
          </div>
          <div class="book-card-body">
            <div class="row-between" style="align-items:flex-start">
              <div style="min-width:0">
                <div class="tile-title" style="font-size:14.5px">${esc(book.title)}</div>
                <div class="tile-sub">${esc(book.subtitle || book.genre || "KDP book")}</div>
              </div>
              ${statusPill(book.building ? "running" : book.status)}
            </div>
            <div class="book-card-meta">
              <span>${book.settings?.chapters || 0} chapters</span>
              <span>${(book.settings?.wordsPerChapter || 0).toLocaleString()} w/ch</span>
              <span>${book.fileCount || 0} files</span>
            </div>
            <div class="book-bar"><span style="width:${percent}%"></span></div>
            <div class="row-between" style="margin-top:8px">
              <span class="hint" style="font-size:11px">${percent}% · ${book.status === "completed" ? "Ready to publish" : book.building ? "Building now" : fmtDate(book.updatedAt)}</span>
              <button class="icon-btn" data-delete="${book.id}" title="Delete book">✕</button>
            </div>
          </div>
        </div>`;
      })
      .join("")}</div>`;
  }

  hydrateIcons(view);
  list.addEventListener("click", async (event) => {
    const del = event.target.closest("[data-delete]");
    if (del) {
      event.stopPropagation();
      const ok = await confirmDialog({
        title: "Delete this book?",
        message: "The project record and every chapter and report in its output folder will be removed. This cannot be undone.",
      });
      if (!ok) return;
      try {
        await api.deleteBook(del.getAttribute("data-delete"));
        toast("Book deleted");
        render(view, ctx);
      } catch (err) {
        toast(err.message, "err");
      }
      return;
    }
    const card = event.target.closest("[data-open]");
    if (card) window.location.hash = `#/book/${card.getAttribute("data-open")}`;
  });
  list.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const card = event.target.closest("[data-open]");
    if (card) {
      event.preventDefault();
      window.location.hash = `#/book/${card.getAttribute("data-open")}`;
    }
  });
}

/* ------------------------------------------------------------------- create */

async function renderCreate(view, ctx) {
  const { api, state } = ctx;
  const defaultModel = state.health?.defaultModel || "qwen3.5:latest";

  view.innerHTML = `
    <div class="row-between" style="margin-bottom:12px">
      <a class="btn btn-ghost btn-sm" href="#/books">← Books</a>
      <span class="hint">Everything runs through OpenRouter</span>
    </div>
    <div class="page-head">
      <div>
        <div class="eyebrow">KDP Book Studio</div>
        <h1>Build a book</h1>
        <p>Give the team the market analysis you already have and the shape you want. Anything you leave blank gets researched and written for you.</p>
      </div>
    </div>

    <form id="book-form" class="stack">
      <section class="card card-pad">
        <div class="card-head">
          <div><h3>The book</h3><p>Working details — you can change any of this later.</p></div>
          <span class="chip chip-quiet">1 · Idea</span>
        </div>
        <div class="form-grid">
          <div class="field"><label>Working title *</label><input id="b-title" maxlength="180" required placeholder="e.g. The Salt Orchard" /></div>
          <div class="field"><label>Subtitle / series line</label><input id="b-subtitle" maxlength="220" placeholder="e.g. A Novel of the Tide Wars" /></div>
          <div class="field"><label>Author / pen name</label><input id="b-author" maxlength="120" placeholder="e.g. M. R. Vale" /></div>
          <div class="field"><label>Book type</label><select id="b-kind"><option value="fiction">Fiction</option><option value="nonfiction">Nonfiction</option></select></div>
          <div class="field full"><label>Also by (optional)</label>
            <textarea id="b-backlist" placeholder="One other title per line. Leave blank and the also-by page lists this book."></textarea>
          </div>
          <div class="field"><label>Genre / shelf</label><input id="b-genre" maxlength="160" placeholder="e.g. Romantasy, psychological thriller, narrative history" /></div>
          <div class="field"><label>Intended reader</label><input id="b-audience" maxlength="600" placeholder="e.g. Women 24-40 who read romantasy and enemy-to-lovers fantasy" /></div>
          <div class="field full"><label>What is the book about? *</label>
            <textarea id="b-topic" required placeholder="The premise, the central conflict, the world, and anything the book must be true to. This is the seed for the research and the outline."></textarea>
            <span class="help">Be specific. The outline, chapters and listing copy are all built from this.</span>
          </div>
          <div class="field full"><label>Author specialists <span class="hint">· optional · up to 8</span></label>
            <select id="b-specialists" multiple size="7">${authorOptions(state)}</select>
            <span class="help">Their craft profiles inform the research, outline and chapter voice. Ctrl/Cmd-click to select up to eight.</span>
          </div>
        </div>
      </section>

      <section class="card card-pad">
        <div class="card-head">
          <div><h3>The comparable title</h3><p>What the analyses are about. The new book competes with it without copying it.</p></div>
          <span class="chip chip-quiet">2 · Market</span>
        </div>
        <div class="form-grid">
          <div class="field"><label>Comparable title</label><input id="b-comp-title" maxlength="220" placeholder="e.g. The Wolf King" /></div>
          <div class="field"><label>Author</label><input id="b-comp-author" maxlength="160" placeholder="e.g. Lauren Palphreyman" /></div>
          <div class="field full"><label>Comparable description or blurb</label>
            <textarea id="b-comp-desc" placeholder="Paste the Amazon description of the book you are competing with. The analyses and research use it as their subject."></textarea>
          </div>
        </div>
      </section>

      <section class="card card-pad">
        <div class="card-head">
          <div><h3>The shape</h3><p>You decide the chapter count and the length of each chapter.</p></div>
          <span class="chip chip-quiet">3 · Structure</span>
        </div>
        <div class="form-grid">
          <div class="field"><label>Chapters</label><input id="b-chapters" type="number" min="1" max="40" value="12" /></div>
          <div class="field"><label>Words per chapter</label><input id="b-words" type="number" min="400" max="6000" step="100" value="2000" />
            <span class="help">Total target: <strong id="b-total">24,000</strong> words.</span></div>
          <div class="field"><label>Point of view</label><select id="b-pov">${POVS.map((pov) => `<option>${pov}</option>`).join("")}</select></div>
          <div class="field"><label>Tense</label><select id="b-tense"><option>Past</option><option>Present</option></select></div>
          <div class="field"><label>Language</label><select id="b-language">${LANGUAGES.map((lang) => `<option>${esc(lang)}</option>`).join("")}</select></div>
          <div class="field"><label>Model</label><select id="b-model">${modelOptions(state, defaultModel)}</select></div>
          <div class="field"><label>Temperature</label><input id="b-temp" type="number" min="0" max="1.2" step="0.05" value="0.8" /></div>
        </div>
      </section>

      <section class="card card-pad">
        <div class="card-head">
          <div><h3>Your research</h3><p>Paste what you already have. Anything blank is analysed from the comparable title, then written to its own file. The research stage reasons from these inputs and the model's genre knowledge — it does not fetch live Amazon reviews or sales data.</p></div>
          <span class="chip chip-quiet">4 · Analyses</span>
        </div>
        <div class="form-grid">
          ${ANALYSIS_FIELDS.map(
            (field) => `<div class="field full">
              <label>${esc(field.label)} <span class="hint">· ${esc(field.file)}</span></label>
              <textarea id="b-an-${field.key}" class="analysis-input" placeholder="${esc(field.placeholder)}"></textarea>
            </div>`
          ).join("")}
        </div>
      </section>

      <section class="card card-pad">
        <div class="card-head">
          <div><h3>Voice and guardrails</h3><p>The style the chapters must hold, and the things they must never do.</p></div>
          <span class="chip chip-quiet">5 · Style</span>
        </div>
        <div class="form-grid">
          <div class="field full"><label>Desired style</label>
            <textarea id="b-style" placeholder="e.g. Close third person, dry wit, short declaratives, tactile detail, no purple prose. Tension through what is withheld."></textarea>
          </div>
          <div class="field"><label>Must include</label><textarea id="b-must" placeholder="Images, set pieces, themes, a specific ending, a relationship dynamic."></textarea></div>
          <div class="field"><label>Must avoid</label><textarea id="b-avoid" placeholder="Clichés, tropes, content, words, or approaches you hate."></textarea></div>
        </div>
      </section>

      <div class="row-between" style="padding-bottom:8px">
        <span class="hint">The build runs in the background. You can leave this page and come back.</span>
        <div class="row">
          <button type="button" class="btn btn-outline" id="b-draft">Save as draft</button>
          <button type="submit" class="btn btn-primary">Create & start building →</button>
        </div>
      </div>
    </form>
  `;

  const form = view.querySelector("#book-form");

  // A research notebook handed over from the Research page seeds the topic and title.
  try {
    const pending = JSON.parse(localStorage.getItem("cc.research.pending") || "null");
    if (pending && pending.target === "book") {
      const titleInput = form.querySelector("#b-title");
      const topicInput = form.querySelector("#b-topic");
      if (titleInput && !titleInput.value) titleInput.value = String(pending.title || "").slice(0, 120);
      if (topicInput) {
        topicInput.value = `${pending.title ? `${pending.title}\n\n` : ""}${pending.text || ""}`.slice(0, 12000);
      }
      localStorage.removeItem("cc.research.pending");
      toast("Research imported — review the topic and setup", "ok");
    }
  } catch {
    /* ignore a malformed handoff */
  }

  const chapters = form.querySelector("#b-chapters");
  const words = form.querySelector("#b-words");
  const total = form.querySelector("#b-total");
  const updateTotal = () => {
    const count = Math.max(0, Number(chapters.value) || 0);
    const each = Math.max(0, Number(words.value) || 0);
    total.textContent = (count * each).toLocaleString();
  };
  chapters.addEventListener("input", updateTotal);
  words.addEventListener("input", updateTotal);
  updateTotal();

  const collect = () => {
    const get = (id) => form.querySelector(`#${id}`).value.trim();
    return {
      title: get("b-title"),
      subtitle: get("b-subtitle"),
      author: get("b-author"),
      backlist: get("b-backlist"),
      specialists: [...form.querySelector("#b-specialists").selectedOptions]
        .map((option) => option.value)
        .slice(0, 8),
      kind: form.querySelector("#b-kind").value,
      genre: get("b-genre"),
      audience: get("b-audience"),
      topic: get("b-topic"),
      comparableTitle: get("b-comp-title"),
      comparableAuthor: get("b-comp-author"),
      comparableDescription: get("b-comp-desc"),
      settings: {
        chapters: Number(chapters.value) || 12,
        wordsPerChapter: Number(words.value) || 2000,
        pov: form.querySelector("#b-pov").value,
        tense: form.querySelector("#b-tense").value,
        language: form.querySelector("#b-language").value,
        model: form.querySelector("#b-model").value,
        temperature: Number(form.querySelector("#b-temp").value) || 0.8,
        style: get("b-style"),
        mustInclude: get("b-must"),
        avoid: get("b-avoid"),
      },
      analyses: Object.fromEntries(
        ANALYSIS_FIELDS.map((field) => [field.key, form.querySelector(`#b-an-${field.key}`).value.trim()])
      ),
    };
  };

  const create = async (build) => {
    const payload = collect();
    if (!payload.title) return toast("Give the book a working title", "err");
    if (!payload.topic) return toast("Tell the team what the book is about", "err");
    try {
      const book = await api.createBook(payload);
      if (build) await api.runBook(book.id, false);
      toast(build ? "Book created — building now" : "Draft saved", "ok");
      window.location.hash = `#/book/${book.id}`;
    } catch (err) {
      toast(err.message, "err");
    }
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    create(true);
  });
  form.querySelector("#b-draft").addEventListener("click", () => create(false));
  hydrateIcons(view);
}

/* ---------------------------------------------------------------- workspace */

async function renderWorkspace(view, ctx, bookId) {
  const { api } = ctx;
  let book;
  try {
    book = await api.book(bookId);
  } catch {
    view.innerHTML = `<div class="empty"><h3>Book not found</h3><p>It may have been deleted.</p><a class="btn btn-outline" href="#/books" style="margin-top:12px">Back to books</a></div>`;
    return;
  }
  let files = await api.bookFiles(book.id).catch(() => []);
  let active = files.find((file) => fileExt(file.filename) === "md")?.filename || files[0]?.filename || null;
  const specialistNames = (book.specialists || [])
    .map((slug) => ctx.state.agents.find((agent) => agent.slug === slug)?.name)
    .filter(Boolean);
  let reloadTimer = null;

  const stageIcon = (status) =>
    status === "done" ? "✓" : status === "running" ? "•" : status === "failed" ? "!" : "○";

  async function waitForCover(beforeId) {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 4000));
      try {
        const fresh = await api.book(book.id);
        if (fresh.cover?.assetId && fresh.cover.assetId !== beforeId) {
          book = fresh;
          paint();
          toast("Cover added to the book", "ok");
          return;
        }
      } catch {
        // Keep polling; a transient error should not stop the wait.
      }
    }
    toast("Still rendering — the cover appears here when it finishes.");
  }

  async function openCoverGenerator() {
    let invoke;
    try {
      invoke = await api.invoke();
    } catch (err) {
      return toast(err.message, "err");
    }
    if (!invoke.reachable) return toast("The local image studio is not running. Start it from Image Creator and try again.", "err");
    const models = invoke.models?.image || [];
    if (!models.length) return toast("No image model is installed in the local studio.", "err");

    const seedPrompt = [
      `Book cover art for "${book.title}"`,
      book.subtitle,
      book.genre,
      (book.topic || "").slice(0, 240),
      "one strong focal image, genre-appropriate palette, clear empty space at the top and bottom for title and author type, no text, no lettering",
    ]
      .filter(Boolean)
      .join(". ");

    const body = document.createElement("div");
    body.className = "stack";
    body.innerHTML = `
      <div class="field"><label>Prompt</label><textarea id="cover-prompt" style="min-height:120px">${esc(seedPrompt)}</textarea></div>
      <div class="row" style="gap:8px;align-items:flex-end">
        <div class="field" style="flex:1"><label>Model</label><select id="cover-model">${models
          .map((model) => `<option value="${esc(model.key)}">${esc(model.label)}</option>`)
          .join("")}</select></div>
        <div class="field" style="flex:1"><label>Aspect ratio</label><select id="cover-size">${ratioOptions({
          selected: "2:3",
        })}</select></div>
      </div>
      <p class="hint" style="margin:0">Text is added later in Book Builder — the image is generated without lettering so the title stays crisp.</p>`;
    const footer = document.createElement("div");
    footer.className = "row";
    footer.innerHTML = `<button class="btn btn-ghost" type="button" data-cancel>Cancel</button><button class="btn btn-primary" type="button" data-go>Generate cover</button>`;
    const modal = openModal({ title: "Generate a cover", subtitle: book.title, body, footer });
    footer.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
    const go = footer.querySelector("[data-go]");
    go.addEventListener("click", async () => {
      const prompt = body.querySelector("#cover-prompt").value.trim();
      if (!prompt) return toast("Write a prompt first", "err");
      const { width, height } = ratioById(body.querySelector("#cover-size").value);
      go.disabled = true;
      go.textContent = "Queuing…";
      try {
        const beforeId = book.cover?.assetId || "";
        await api.invokeGenerate({
          kind: "image",
          prompt,
          modelKey: body.querySelector("#cover-model").value,
          width,
          height,
          steps: 32,
          cfgScale: 6,
          target: { type: "book", id: book.id },
          targetLabel: book.title,
        });
        modal.close();
        toast("Cover queued — it appears here when it finishes", "ok");
        waitForCover(beforeId);
      } catch (err) {
        go.disabled = false;
        go.textContent = "Generate cover";
        toast(err.message, "err");
      }
    });
  }

  function openCover() {
    if (!book.cover) return;
    openMediaViewer({
      url: book.cover.url,
      downloadName: book.cover.file || `${book.id}-cover.png`,
      prompt: book.cover.prompt || "",
    });
  }

  const paint = () => {
    const percent = progressPercent(book);
    const building = book.building || book.status === "running";
    const chapterFiles = book.plan?.chapters?.map((chapter) => ({
      chapter,
      meta: files.find((file) => file.filename === chapterFile(chapter.number)),
    }));
    const written = chapterFiles?.filter((row) => row.meta).length || 0;

    view.innerHTML = `
      <div class="row-between" style="margin-bottom:12px">
        <a class="btn btn-ghost btn-sm" href="#/books">← Books</a>
        <div class="row">
          <button class="btn btn-outline btn-sm" id="b-setup">Setup</button>
          <button class="btn btn-outline btn-sm" id="b-builder"><span data-icon="pen"></span> Book Builder</button>
          <a class="btn btn-outline btn-sm" href="#/audio?book=${book.id}"><span data-icon="audio"></span> Audiobook</a>
          <a class="btn btn-outline btn-sm" href="${api.bookZipUrl(book.id)}"><span data-icon="download"></span> Download all (.zip)</a>
          ${statusPill(building ? "running" : book.status)}
        </div>
      </div>

      <div class="page-head" style="margin-bottom:16px">
        <div style="min-width:0">
          <div class="eyebrow">KDP Book Studio</div>
          <h1>${esc(book.title)}</h1>
          <p>${esc(book.subtitle || book.genre || "Book project")} · ${esc(book.settings?.chapters || 0)} chapters · ${(
            book.settings?.wordsPerChapter || 0
          ).toLocaleString()} words each${book.author ? ` · ${esc(book.author)}` : ""}</p>
          ${
            specialistNames.length
              ? `<div class="row" style="margin-top:8px"><span class="hint">Author specialists:</span>${specialistNames
                  .map((name) => `<span class="chip chip-quiet">${esc(name)}</span>`)
                  .join("")}</div>`
              : ""
          }
        </div>
        <div class="row">
          ${
            building
              ? `<button class="btn btn-danger" id="b-cancel"><span data-icon="stop"></span> Stop build</button>`
              : book.status === "completed" && (book.progress?.done || 0) >= (book.progress?.total || 1)
              ? `<button class="btn btn-primary" id="b-restart">Start over</button>`
              : `<button class="btn btn-primary" id="b-run"><span data-icon="play"></span> ${
                  files.length || book.status === "completed" ? "Resume build" : "Start building"
                }</button>`
          }
          ${
            files.length && !building && book.status !== "completed"
              ? `<button class="btn btn-ghost btn-sm" id="b-restart">Start over</button>`
              : ""
          }
        </div>
      </div>

      ${book.error ? `<div class="book-alert">${esc(book.error)}</div>` : ""}

      <div class="card card-pad book-progress-card">
        <div class="row-between">
          <div>
            <div class="eyebrow">Build progress</div>
            <div class="book-progress-title">${percent}% <span class="hint">${book.progress?.done || 0} of ${
              book.progress?.total || 0
            } files</span></div>
          </div>
          <div class="row">
            ${book.plan ? `<span class="chip chip-quiet">${written}/${book.settings.chapters} chapters</span>` : ""}
            ${book.status === "completed" ? '<span class="chip chip-quiet">Ready for KDP</span>' : ""}
          </div>
        </div>
        <div class="book-progress"><span style="width:${percent}%"></span></div>
        <div class="book-stages">
          ${book.stages
            .map(
              (stage) => `<div class="book-stage ${stage.status}">
                <span class="stage-dot">${stageIcon(stage.status)}</span>
                <div><strong>${esc(stage.label)}</strong><p>${esc(stage.note || stage.detail || "")}</p></div>
              </div>`
            )
            .join("")}
        </div>
      </div>

      <div class="card card-pad book-cover-card">
        <div class="row-between" style="gap:12px;flex-wrap:wrap">
          <div style="min-width:0">
            <h3 style="margin:0;font-size:15px">Cover</h3>
            <p class="hint" style="margin:2px 0 0">${
              book.cover
                ? "Rendered from this book's brief — the file and prompt stay with the book."
                : "Generate a cover direction in Image Creator. It uses the title, genre and description from setup."
            }</p>
          </div>
          <div class="row" style="gap:6px">
            ${book.cover ? `<a class="btn btn-ghost btn-sm" href="${esc(book.cover.url)}" download>Download</a>` : ""}
            <button class="btn btn-outline btn-sm" type="button" id="b-cover"><span data-icon="sparkle"></span> ${
              book.cover ? "New cover" : "Generate cover"
            }</button>
          </div>
        </div>
        ${
          book.cover
            ? `<figure class="book-cover-preview" data-open-cover role="button" tabindex="0" title="Open full size">
                <img src="${esc(book.cover.url)}" alt="${esc(book.title)} cover" loading="lazy" />
                <figcaption>${esc(book.cover.model || "")}${
                book.cover.prompt ? ` · ${esc(book.cover.prompt.slice(0, 140))}` : ""
              }</figcaption>
              </figure>`
            : ""
        }
      </div>

      <div class="files-layout" style="margin-top:18px">
        <aside class="card card-pad file-list" style="padding:10px">
          <div class="row-between" style="padding:4px 6px 8px">
            <span class="eyebrow">Files</span>
            <span class="hint">${files.length}</span>
          </div>
          <div id="book-file-list"></div>
        </aside>
        <section class="card preview-wrap" id="book-preview"></section>
      </div>

      <div class="book-lower">
        <section class="card card-pad">
          <div class="card-head">
            <div><h3>Chapter plan</h3><p>${book.plan ? `${written} of ${book.settings.chapters} drafted` : "The outline appears here once it is built."}</p></div>
          </div>
          <div class="chapter-list" id="chapter-list"></div>
        </section>
        <section class="card card-pad">
          <div class="card-head">
            <div><h3>Build log</h3><p>${building ? "Live updates from the pipeline." : "What the pipeline did."}</p></div>
          </div>
          <div class="book-log" id="book-log"></div>
        </section>
      </div>
    `;

    hydrateIcons(view);
    paintFiles(chapterFiles);
    paintChapters(chapterFiles);
    paintLog();

    const log = view.querySelector("#book-log");
    if (log) log.scrollTop = log.scrollHeight;

    view.querySelector("#b-run")?.addEventListener("click", async () => {
      try {
        await api.runBook(book.id, false);
        await reload();
        toast("Build started", "ok");
      } catch (err) {
        toast(err.message, "err");
      }
    });
    view.querySelector("#b-cancel")?.addEventListener("click", async () => {
      try {
        await api.cancelBook(book.id);
        toast("Stopping after the current response…");
      } catch (err) {
        toast(err.message, "err");
      }
    });
    view.querySelector("#b-restart")?.addEventListener("click", async () => {
      const ok = await confirmDialog({
        title: "Start this book over?",
        message: "Every report, chapter and listing file for this book is deleted and rebuilt from the setup. Your setup and pasted analyses are kept.",
        confirmLabel: "Start over",
      });
      if (!ok) return;
      try {
        await api.runBook(book.id, true);
        await reload();
        toast("Rebuilding from the beginning", "ok");
      } catch (err) {
        toast(err.message, "err");
      }
    });
    view.querySelector("#b-cover")?.addEventListener("click", openCoverGenerator);
    view.querySelector("[data-open-cover]")?.addEventListener("click", openCover);
    view.querySelector("#b-setup")?.addEventListener("click", openSetup);
    view.querySelector("#b-builder")?.addEventListener("click", async () => {
      try {
        const project = await api.builderFromBook(book.id);
        toast("Opening the typeset edition", "ok");
        window.location.hash = `#/builder/${project.id}`;
      } catch (err) {
        toast(err.message, "err");
      }
    });
  };

  const paintFiles = (chapterFiles) => {
    const list = view.querySelector("#book-file-list");
    if (!list) return;
    if (!files.length) {
      list.innerHTML = `<div class="empty" style="padding:24px 12px;border:0;background:transparent">
        <div class="empty-art" data-icon="folder"></div>
        <h3 style="font-size:13px">No files yet</h3>
        <p style="font-size:12px">${book.building || book.status === "running" ? "The first report appears here shortly." : "Start the build to create the analyses, outline and manuscript files."}</p>
      </div>`;
      hydrateIcons(list);
      paintPreview();
      return;
    }
    list.innerHTML = files
      .map(
        (file) => `<div class="file-item ${file.filename === active ? "active" : ""}" data-file="${esc(file.filename)}">
          <span class="ext">${esc(fileExt(file.filename))}</span>
          <span class="nm" title="${esc(file.filename)}">${esc(file.filename)}</span>
          ${file.words ? `<span class="book-file-words">${file.words.toLocaleString()}</span>` : ""}
        </div>`
      )
      .join("");
    list.querySelectorAll("[data-file]").forEach((node) =>
      node.addEventListener("click", () => {
        active = node.getAttribute("data-file");
        paintFiles(chapterFiles);
        paintChapters(chapterFiles);
      })
    );
    paintPreview();
  };

  const paintPreview = async () => {
    const panel = view.querySelector("#book-preview");
    if (!panel) return;
    const requested = active;
    if (!active) {
      panel.innerHTML = `<div class="empty" style="border:0;background:transparent;margin:auto">
        <div class="empty-art" data-icon="book"></div>
        <h3>Nothing to preview yet</h3>
        <p>Start the build and the four analyses, the research brief, the outline and the front and back matter will appear here.</p>
      </div>`;
      hydrateIcons(panel);
      return;
    }
    const meta = files.find((file) => file.filename === active);
    const ext = fileExt(active);
    const url = api.bookFileUrl(book.id, active);
    panel.innerHTML = `
      <div class="preview-head">
        <div>
          <div style="font-weight:650">${esc(active)}</div>
          <div class="hint" style="font-size:11.5px">${meta?.words ? `${meta.words.toLocaleString()} words · ` : ""}${fmtBytes(
      meta?.bytes || 0
    )} · ${fmtDate(meta?.modifiedAt)}</div>
        </div>
        <div class="row" style="flex-wrap:wrap;justify-content:flex-end">
          <button class="btn btn-outline btn-sm" id="b-copy">Copy</button>
          <a class="btn btn-outline btn-sm" href="${api.bookDocxUrl(book.id, active)}">Word</a>
          <a class="btn btn-outline btn-sm" href="${url}" target="_blank" rel="noreferrer">Open raw</a>
          <a class="btn btn-primary btn-sm" href="${api.bookFileUrl(book.id, active, true)}"><span data-icon="download"></span> Download</a>
        </div>
      </div>
      <div class="preview-body" id="book-preview-body"></div>`;
    hydrateIcons(panel);

    panel.querySelector("#b-copy").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(await api.bookFileText(book.id, active));
        toast("Copied to clipboard", "ok");
      } catch {
        toast("Clipboard blocked by the browser", "err");
      }
    });

    const body = panel.querySelector("#book-preview-body");
    try {
      const text = await api.bookFileText(book.id, requested);
      if (active !== requested) return;
      if (ext === "md") body.innerHTML = `<div class="md">${markdown(text)}</div>`;
      else body.innerHTML = `<div class="book-prose">${esc(text)}</div>`;
    } catch (err) {
      body.innerHTML = `<div class="empty">Could not read this file: ${esc(err.message)}</div>`;
    }
  };

  const paintChapters = (chapterFiles) => {
    const list = view.querySelector("#chapter-list");
    if (!list) return;
    if (!chapterFiles?.length) {
      list.innerHTML = `<p class="hint" style="margin:0">Chapter beats, targets and drafts are tracked here after the outline stage.</p>`;
      return;
    }
    list.innerHTML = chapterFiles
      .map(
        ({ chapter, meta }) => `<button class="chapter-row ${active === chapterFile(chapter.number) ? "active" : ""}" data-chapter="${
          chapter.number
        }" ${meta ? "" : "disabled"}>
          <span class="num">${chapter.number}</span>
          <span class="nm">${esc(chapter.title)}</span>
          <span class="words">${meta ? `${meta.words.toLocaleString()} w` : `${chapter.targetWords.toLocaleString()} target`}</span>
          <span class="state ${meta ? "done" : "pending"}">${meta ? "✓" : "…"}</span>
        </button>`
      )
      .join("");
    list.querySelectorAll("[data-chapter]").forEach((node) =>
      node.addEventListener("click", () => {
        const file = chapterFile(Number(node.getAttribute("data-chapter")));
        if (!files.some((item) => item.filename === file)) return;
        active = file;
        paintFiles(chapterFiles);
        paintChapters(chapterFiles);
      })
    );
  };

  const paintLog = () => {
    const log = view.querySelector("#book-log");
    if (!log) return;
    const events = (book.events || []).filter((event) => String(event.type || "").startsWith("book.")).slice(-60);
    log.innerHTML = events.length
      ? events
          .map(
            (event) => `<div class="book-log-row ${event.type.replace("book.", "")}">
              <span class="time">${new Date(event.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
              <span class="msg">${esc(event.message || event.file || event.stage || "")}</span>
            </div>`
          )
          .join("")
      : `<p class="hint" style="margin:0">No activity yet.</p>`;
  };

  async function reload() {
    try {
      const fresh = await api.book(book.id);
      book = fresh;
      files = await api.bookFiles(book.id).catch(() => files);
      if (!active || !files.some((file) => file.filename === active)) {
        active = files.find((file) => fileExt(file.filename) === "md")?.filename || files[0]?.filename || null;
      }
      paint();
    } catch {
      // Keep the last good view.
    }
  }

  const scheduleReload = () => {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(reload, 500);
  };

  function openSetup() {
    const models = modelOptions(ctx.state, book.settings.model);
    const body = document.createElement("div");
    body.innerHTML = `
      <div class="form-grid">
        <div class="field"><label>Chapters</label><input id="s-chapters" type="number" min="1" max="40" value="${book.settings.chapters}" /></div>
        <div class="field"><label>Words per chapter</label><input id="s-words" type="number" min="400" max="6000" step="100" value="${book.settings.wordsPerChapter}" /></div>
        <div class="field"><label>Model</label><select id="s-model">${models}</select></div>
        <div class="field"><label>Temperature</label><input id="s-temp" type="number" min="0" max="1.2" step="0.05" value="${book.settings.temperature}" /></div>
        <div class="field"><label>Point of view</label><select id="s-pov">${POVS.map(
          (pov) => `<option ${pov === book.settings.pov ? "selected" : ""}>${pov}</option>`
        ).join("")}</select></div>
        <div class="field"><label>Tense</label><select id="s-tense">${["Past", "Present"].map(
          (tense) => `<option ${tense === book.settings.tense ? "selected" : ""}>${tense}</option>`
        ).join("")}</select></div>
        <div class="field"><label>Language</label><select id="s-language">${LANGUAGES.map(
          (lang) => `<option ${lang === book.settings.language ? "selected" : ""}>${esc(lang)}</option>`
        ).join("")}</select></div>
        <div class="field full"><label>Author specialists</label><select id="s-specialists" multiple size="7">${authorOptions(ctx.state, book.specialists || [])}</select>
          <span class="help">Their craft profiles inform the research, outline and chapter voice. Up to eight.</span></div>
        <div class="field full"><label>Also by (one title per line)</label><textarea id="s-backlist">${esc(book.backlist || "")}</textarea></div>
        <div class="field full"><label>Desired style</label><textarea id="s-style">${esc(book.settings.style || "")}</textarea></div>
        <div class="field"><label>Must include</label><textarea id="s-must">${esc(book.settings.mustInclude || "")}</textarea></div>
        <div class="field"><label>Must avoid</label><textarea id="s-avoid">${esc(book.settings.avoid || "")}</textarea></div>
      </div>
      <p class="help" style="margin:14px 0 0">Chapter count and length apply the next time the book is built. Existing chapters are never overwritten unless you use Start over.</p>
      <hr style="border:0;border-top:1px solid var(--line);margin:16px 0" />
      <div class="form-grid">
        <div class="field full"><label>Book description for the AI</label><textarea id="s-topic" style="min-height:120px">${esc(
          book.topic || ""
        )}</textarea></div>
        ${ANALYSIS_FIELDS.map(
          (field) => `<div class="field full"><label>${esc(field.label)} <span class="hint">· ${esc(
            field.file
          )}</span></label><textarea id="s-an-${field.key}" style="min-height:110px">${esc(
            book.analyses?.[field.key] || ""
          )}</textarea></div>`
        ).join("")}
      </div>
      <p class="help" style="margin:12px 0 0">Reports already on disk are kept. To regenerate them from new input, use Start over.</p>
    `;
    const footer = document.createElement("div");
    footer.className = "row";
    footer.innerHTML = `<button class="btn btn-ghost" data-cancel>Cancel</button><button class="btn btn-primary" data-save>Save setup</button>`;
    const modal = openModal({ title: "Book setup", subtitle: "Change the shape, voice and research inputs.", body, footer, wide: true });
    footer.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
    footer.querySelector("[data-save]").addEventListener("click", async () => {
      try {
        await api.updateBook(book.id, {
          topic: body.querySelector("#s-topic").value,
          backlist: body.querySelector("#s-backlist").value,
          specialists: [...body.querySelector("#s-specialists").selectedOptions]
            .map((option) => option.value)
            .slice(0, 8),
          settings: {
            chapters: Number(body.querySelector("#s-chapters").value) || 12,
            wordsPerChapter: Number(body.querySelector("#s-words").value) || 2000,
            model: body.querySelector("#s-model").value,
            temperature: Number(body.querySelector("#s-temp").value) || 0.8,
            pov: body.querySelector("#s-pov").value,
            tense: body.querySelector("#s-tense").value,
            language: body.querySelector("#s-language").value,
            style: body.querySelector("#s-style").value,
            mustInclude: body.querySelector("#s-must").value,
            avoid: body.querySelector("#s-avoid").value,
          },
          analyses: Object.fromEntries(
            ANALYSIS_FIELDS.map((field) => [field.key, body.querySelector(`#s-an-${field.key}`).value])
          ),
        });
        modal.close();
        toast("Setup saved", "ok");
        await reload();
      } catch (err) {
        toast(err.message, "err");
      }
    });
  }

  paint();

  const stream = new EventSource(api.bookStream(book.id));
  stream.addEventListener("update", () => scheduleReload());
  stream.addEventListener("error", () => {
    // The browser retries automatically; one missed event is not fatal.
  });

  return () => {
    clearTimeout(reloadTimer);
    stream.close();
  };
}

/* -------------------------------------------------------------------- entry */

export default async function render(view, ctx) {
  if (ctx.params?.create) return renderCreate(view, ctx);
  if (ctx.params?.id) return renderWorkspace(view, ctx, ctx.params.id);
  return renderList(view, ctx);
}
