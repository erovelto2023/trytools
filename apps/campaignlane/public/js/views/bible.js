// Story Bible Builder: the author's canon before drafting — premise, the full
// world question set, cast, timeline, three-act structure, the fifteen beats,
// chapter breakdown and voice. A finished bible seeds a Book Studio project.
import { esc, hydrateIcons, toast, confirmDialog, openModal } from "../ui.js";

const POVS = ["Third person limited", "First person", "Multiple close third", "Third person omniscient", "Second person"];
const TABS = [
  { id: "premise", label: "Premise" },
  { id: "world", label: "World" },
  { id: "cast", label: "Cast" },
  { id: "timeline", label: "Timeline" },
  { id: "structure", label: "Structure" },
  { id: "chapters", label: "Chapters" },
  { id: "voice", label: "Voice" },
];

const progressBar = (percent) =>
  `<div class="bible-bar"><span style="width:${Math.max(0, Math.min(100, percent))}%"></span></div>`;

/* --------------------------------------------------------------------- list */

async function renderList(view, ctx) {
  const { api } = ctx;
  const bibles = await api.bibles().catch(() => []);
  view.innerHTML = `
    <div class="page-head">
      <div>
        <div class="eyebrow">Story Bible</div>
        <h1>Bibles</h1>
        <p>The world, the cast, the structure and the voice — built from the World Building Bible questions, then handed to Book Studio as canon for the draft.</p>
      </div>
      <div class="row">
        <a class="btn btn-outline" href="#/books">Book Studio</a>
        <button class="btn btn-primary" id="bible-new">+ New bible</button>
      </div>
    </div>
    ${
      bibles.length
        ? `<div class="grid grid-3" style="margin-top:16px">${bibles
            .map(
              (bible) => `<div class="tile bible-card" data-open="${bible.id}" role="button" tabindex="0">
                <div class="tile-title">${esc(bible.title)}</div>
                <div class="tile-sub">${esc(bible.logline || bible.genre || "No logline yet")}</div>
                <div class="bible-card-meta">
                  <span>${bible.chapters || 0} chapters</span>
                  <span>${bible.cast || 0} cast</span>
                  <span>${bible.progress?.percent || 0}% built</span>
                </div>
                ${progressBar(bible.progress?.percent || 0)}
                <div class="row-between" style="margin-top:10px">
                  <span class="hint" style="font-size:11px">${bible.bookId ? "Used by a book" : "Not in Book Studio yet"}</span>
                  <button class="icon-btn" data-delete="${bible.id}" title="Delete bible">✕</button>
                </div>
              </div>`
            )
            .join("")}</div>`
        : `<div class="empty" style="margin-top:16px">
            <div class="empty-art" data-icon="book"></div>
            <h3>No bibles yet</h3>
            <p>Start one with a working title. Answer the premise, let the model draft the world sections you are stuck on, then build the book around it.</p>
            <button class="btn btn-primary" id="bible-new-empty" style="margin-top:12px">Start a bible</button>
          </div>`
    }
  `;
  hydrateIcons(view);

  const create = () => {
    const body = document.createElement("div");
    body.innerHTML = `
      <div class="form-grid">
        <div class="field full"><label>Working title *</label><input id="nb-title" maxlength="180" placeholder="e.g. The Salt Orchard" /></div>
        <div class="field"><label>Author</label><input id="nb-author" maxlength="140" placeholder="Pen name" /></div>
        <div class="field"><label>Genre / shelf</label><input id="nb-genre" maxlength="160" placeholder="e.g. Literary fantasy" /></div>
      </div>
      <p class="hint" style="margin-top:12px">You will fill in the premise, world and cast next. Everything can be drafted with the local model and edited by hand.</p>`;
    const footer = document.createElement("div");
    footer.className = "row";
    footer.innerHTML = `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" data-create>Create bible</button>`;
    const modal = openModal({
      title: "New story bible",
      subtitle: "One bible per book or series.",
      body,
      footer,
    });
    footer.querySelector("[data-close]").addEventListener("click", () => modal.close());
    const run = async () => {
      const title = body.querySelector("#nb-title").value.trim();
      if (!title) return toast("Give the bible a working title", "err");
      try {
        const bible = await api.createBible({
          title,
          author: body.querySelector("#nb-author").value.trim(),
          genre: body.querySelector("#nb-genre").value.trim(),
        });
        modal.close();
        window.location.hash = `#/bible/${bible.id}`;
      } catch (err) {
        toast(err.message, "err");
      }
    };
    footer.querySelector("[data-create]").addEventListener("click", run);
    body.querySelector("#nb-title").addEventListener("keydown", (event) => {
      if (event.key === "Enter") run();
    });
    setTimeout(() => body.querySelector("#nb-title").focus(), 0);
  };

  view.querySelector("#bible-new")?.addEventListener("click", create);
  view.querySelector("#bible-new-empty")?.addEventListener("click", create);

  view.addEventListener("click", async (event) => {
    const del = event.target.closest("[data-delete]");
    if (del) {
      event.stopPropagation();
      const ok = await confirmDialog({
        title: "Delete this bible?",
        message: "The bible and every answer in it are removed. Books already built from it keep their own copy of the text.",
      });
      if (!ok) return;
      try {
        await api.deleteBible(del.getAttribute("data-delete"));
        toast("Bible deleted");
        renderList(view, ctx);
      } catch (err) {
        toast(err.message, "err");
      }
      return;
    }
    const card = event.target.closest("[data-open]");
    if (card) window.location.hash = `#/bible/${card.getAttribute("data-open")}`;
  });
  view.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const card = event.target.closest("[data-open]");
    if (!card) return;
    event.preventDefault();
    window.location.hash = `#/bible/${card.getAttribute("data-open")}`;
  });
}

/* ------------------------------------------------------------------- editor */

async function renderEditor(view, ctx, bibleId) {
  const { api } = ctx;
  const [meta, loaded] = await Promise.all([api.bibleMeta(), api.bible(bibleId)]);
  const bible = loaded;
  const initialProgress = bible.progress;
  delete bible.progress;

  let tab = "premise";
  let section = "basics";
  let saveTimer = null;
  let saving = false;
  let queued = false;
  let dirty = false;

  const payload = () => ({
    title: bible.title,
    author: bible.author,
    kind: bible.kind,
    genre: bible.genre,
    audience: bible.audience,
    logline: bible.logline,
    pov: bible.pov,
    tense: bible.tense,
    themes: bible.themes,
    styleGuide: bible.styleGuide,
    storySummary: bible.storySummary,
    notes: bible.notes,
    premise: bible.premise,
    world: bible.world,
    cast: bible.cast,
    timeline: bible.timeline,
    acts: bible.acts,
    beats: bible.beats,
    snowflake: bible.snowflake,
    chapters: bible.chapters,
  });

  const setStatus = (text, kind = "saved") => {
    const node = view.querySelector("#bible-status");
    if (!node) return;
    node.className = `chip ${kind === "dirty" ? "chip-warn" : kind === "saving" ? "chip-quiet" : "chip-ok"}`;
    node.textContent = text;
  };

  async function save() {
    clearTimeout(saveTimer);
    if (saving) {
      queued = true;
      return;
    }
    saving = true;
    setStatus("Saving…", "saving");
    try {
      await api.updateBible(bible.id, payload());
      dirty = false;
      setStatus("Saved", "saved");
    } catch (err) {
      setStatus("Save failed", "dirty");
      toast(err.message, "err");
    } finally {
      saving = false;
      if (queued) {
        queued = false;
        save();
      }
    }
  }

  const markDirty = () => {
    dirty = true;
    setStatus("Unsaved", "dirty");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 800);
  };

  const shell = () => {
    view.innerHTML = `
      <div class="bb-topbar">
        <a class="btn btn-ghost btn-sm" href="#/bible">← Bibles</a>
        <div class="row">
          <span class="chip chip-ok" id="bible-status">Saved</span>
          <span class="chip chip-quiet" id="bible-progress">${initialProgress?.percent || 0}% built</span>
          <button class="btn btn-outline btn-sm" id="bible-build">Build book →</button>
        </div>
      </div>
      <div class="bible-head card card-pad">
        <div class="form-grid">
          <div class="field"><label>Title</label><input id="bi-title" maxlength="180" value="${esc(bible.title)}" /></div>
          <div class="field"><label>Author</label><input id="bi-author" maxlength="140" value="${esc(bible.author)}" /></div>
          <div class="field"><label>Genre / shelf</label><input id="bi-genre" maxlength="160" value="${esc(bible.genre)}" /></div>
          <div class="field"><label>Type</label><select id="bi-kind"><option value="fiction"${bible.kind === "fiction" ? " selected" : ""}>Fiction</option><option value="nonfiction"${bible.kind === "nonfiction" ? " selected" : ""}>Nonfiction</option></select></div>
          <div class="field full"><label>Intended reader</label><input id="bi-audience" maxlength="800" value="${esc(bible.audience)}" placeholder="Who this book is for and what they already read." /></div>
        </div>
      </div>
      <div class="bible-layout">
        <aside class="card bible-nav">
          <div class="eyebrow">Sections</div>
          ${TABS.map(
            (item) => `<button class="bible-tab${item.id === tab ? " active" : ""}" data-tab="${item.id}">${item.label}</button>`
          ).join("")}
          <div class="bible-nav-note">${meta.totalQuestions} world questions · 15 beats · 3 acts</div>
        </aside>
        <section class="bible-panel" id="bible-panel"></section>
      </div>
    `;
    hydrateIcons(view);

    const bindText = (selector, apply) =>
      view.querySelectorAll(selector).forEach((node) =>
        node.addEventListener("input", () => {
          apply(node.value);
          markDirty();
        })
      );

    bindText("#bi-title", (value) => (bible.title = value));
    bindText("#bi-author", (value) => (bible.author = value));
    bindText("#bi-genre", (value) => (bible.genre = value));
    bindText("#bi-audience", (value) => (bible.audience = value));
    view.querySelector("#bi-kind").addEventListener("change", (event) => {
      bible.kind = event.target.value;
      markDirty();
    });

    view.querySelectorAll("[data-tab]").forEach((button) =>
      button.addEventListener("click", () => {
        tab = button.getAttribute("data-tab");
        view.querySelectorAll("[data-tab]").forEach((node) => node.classList.toggle("active", node === button));
        renderTab();
      })
    );

    view.querySelector("#bible-build").addEventListener("click", openBuild);
  };

  /* ------------------------------------------------------------ tab panels */

  const field = (label, node, help = "") =>
    `<div class="field full"><label>${esc(label)}</label>${node}${help ? `<span class="help">${esc(help)}</span>` : ""}</div>`;

  const renderTab = () => {
    const panel = view.querySelector("#bible-panel");
    if (!panel) return;
    if (tab === "premise") return renderPremise(panel);
    if (tab === "world") return renderWorld(panel);
    if (tab === "cast") return renderCast(panel);
    if (tab === "timeline") return renderTimeline(panel);
    if (tab === "structure") return renderStructure(panel);
    if (tab === "chapters") return renderChapters(panel);
    return renderVoice(panel);
  };

  const draft = async (button, target, apply, options = {}) => {
    const label = button.textContent;
    button.disabled = true;
    button.textContent = "Drafting…";
    try {
      const result = await api.draftBible(bible.id, { target, ...options });
      const count = apply(result);
      if (count) {
        markDirty();
        toast(`${result.model} filled ${count} ${count === 1 ? "field" : "fields"}. Review and edit.`, "ok");
      } else {
        toast("Nothing was blank — clear a field to get a suggestion.", "ok");
      }
    } catch (err) {
      toast(err.message, "err");
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  };

  const renderPremise = (panel) => {
    panel.innerHTML = `
      <div class="card card-pad">
        <div class="card-head">
          <div><h3>Story premise</h3><p>The one- or two-sentence engine: who wants what, and what stands in the way.</p></div>
          <div class="row"><button class="btn btn-outline btn-sm" data-draft>Draft with AI</button></div>
        </div>
        <div class="form-grid">
          ${meta.premise
            .map((item) =>
              field(
                item.label,
                item.rows <= 1
                  ? `<input data-premise="${item.id}" maxlength="1200" value="${esc(bible.premise[item.id] || "")}" placeholder="${esc(item.placeholder || "")}" />`
                  : `<textarea data-premise="${item.id}" rows="${item.rows}" placeholder="${esc(item.placeholder || "")}">${esc(
                      bible.premise[item.id] || ""
                    )}</textarea>`
              )
            )
            .join("")}
        </div>
      </div>`;
    panel.querySelectorAll("[data-premise]").forEach((node) =>
      node.addEventListener("input", () => {
        bible.premise[node.getAttribute("data-premise")] = node.value;
        markDirty();
      })
    );
    panel.querySelector("[data-draft]").addEventListener("click", (event) =>
      draft(
        event.currentTarget,
        "premise",
        (result) => {
          let filled = 0;
          for (const [key, value] of Object.entries(result.values || {})) {
            if (bible.premise[key]) continue;
            bible.premise[key] = value;
            const node = panel.querySelector(`[data-premise="${key}"]`);
            if (node) node.value = value;
            filled += 1;
          }
          return filled;
        }
      )
    );
  };

  const renderWorld = (panel) => {
    const active = meta.sections.find((entry) => entry.id === section) || meta.sections[0];
    section = active.id;
    panel.innerHTML = `
      <div class="card card-pad">
        <div class="card-head">
          <div><h3>World building</h3><p>${esc(active.note)}</p></div>
          <button class="btn btn-outline btn-sm" data-draft>Draft this section</button>
        </div>
        <div class="segmented bible-sections">
          ${meta.sections
            .map((entry) => {
              const answered = entry.questions.filter((question) => bible.world[question.id]).length;
              return `<button class="${entry.id === section ? "active" : ""}" data-section="${entry.id}">${esc(
                entry.label
              )} <span class="bible-count">${answered}/${entry.questions.length}</span></button>`;
            })
            .join("")}
        </div>
        <div class="bible-questions">
          ${active.questions
            .map((question, index) => {
              const previous = active.questions[index - 1];
              const heading = !previous || previous.group !== question.group ? `<div class="bible-group">${esc(question.group)}</div>` : "";
              const control =
                question.type === "choice"
                  ? `<select data-question="${question.id}"><option value="">Choose…</option>${(question.options || [])
                      .map(
                        (option) =>
                          `<option value="${esc(option)}"${bible.world[question.id] === option ? " selected" : ""}>${esc(option)}</option>`
                      )
                      .join("")}</select>`
                  : question.type === "short"
                    ? `<input data-question="${question.id}" maxlength="80" value="${esc(bible.world[question.id] || "")}" />`
                    : `<textarea data-question="${question.id}" rows="3" placeholder="Your answer">${esc(bible.world[question.id] || "")}</textarea>`;
              return `${heading}<div class="bible-q"><p>${esc(question.text)}</p>${control}</div>`;
            })
            .join("")}
        </div>
      </div>`;
    panel.querySelectorAll("[data-section]").forEach((button) =>
      button.addEventListener("click", () => {
        section = button.getAttribute("data-section");
        renderWorldPanel(panel);
      })
    );
    panel.querySelectorAll("[data-question]").forEach((node) => {
      const event = node.tagName === "SELECT" ? "change" : "input";
      node.addEventListener(event, () => {
        const key = node.getAttribute("data-question");
        if (node.value.trim()) bible.world[key] = node.value.trim();
        else delete bible.world[key];
        markDirty();
        const counts = panel.querySelectorAll("[data-section]");
        const activeButton = [...counts].find((button) => button.getAttribute("data-section") === section);
        if (activeButton) {
          const answered = active.questions.filter((question) => bible.world[question.id]).length;
          activeButton.querySelector(".bible-count").textContent = `${answered}/${active.questions.length}`;
        }
      });
    });
    panel.querySelector("[data-draft]").addEventListener("click", (event) =>
      draft(
        event.currentTarget,
        `world:${active.id}`,
        (result) => {
          let filled = 0;
          for (const [key, value] of Object.entries(result.values || {})) {
            if (bible.world[key]) continue;
            bible.world[key] = value;
            filled += 1;
          }
          if (filled) renderWorld(panel);
          return filled;
        }
      )
    );
  };

  const renderWorldPanel = (panel) => {
    const active = meta.sections.find((entry) => entry.id === section) || meta.sections[0];
    panel.querySelectorAll("[data-section]").forEach((button) => {
      const entry = meta.sections.find((item) => item.id === button.getAttribute("data-section"));
      const answered = entry.questions.filter((question) => bible.world[question.id]).length;
      button.classList.toggle("active", entry.id === section);
      button.querySelector(".bible-count").textContent = `${answered}/${entry.questions.length}`;
    });
    const body = panel.querySelector(".bible-questions");
    body.innerHTML = active.questions
      .map((question, index) => {
        const previous = active.questions[index - 1];
        const heading = !previous || previous.group !== question.group ? `<div class="bible-group">${esc(question.group)}</div>` : "";
        const control =
          question.type === "choice"
            ? `<select data-question="${question.id}"><option value="">Choose…</option>${(question.options || [])
                .map(
                  (option) =>
                    `<option value="${esc(option)}"${bible.world[question.id] === option ? " selected" : ""}>${esc(option)}</option>`
                )
                .join("")}</select>`
            : question.type === "short"
              ? `<input data-question="${question.id}" maxlength="80" value="${esc(bible.world[question.id] || "")}" />`
              : `<textarea data-question="${question.id}" rows="3" placeholder="Your answer">${esc(bible.world[question.id] || "")}</textarea>`;
        return `${heading}<div class="bible-q"><p>${esc(question.text)}</p>${control}</div>`;
      })
      .join("");
    body.querySelectorAll("[data-question]").forEach((node) => {
      const event = node.tagName === "SELECT" ? "change" : "input";
      node.addEventListener(event, () => {
        const key = node.getAttribute("data-question");
        if (node.value.trim()) bible.world[key] = node.value.trim();
        else delete bible.world[key];
        markDirty();
        const entry = meta.sections.find((item) => item.id === section);
        const button = panel.querySelector(`[data-section="${section}"] .bible-count`);
        if (button && entry) {
          const answered = entry.questions.filter((question) => bible.world[question.id]).length;
          button.textContent = `${answered}/${entry.questions.length}`;
        }
      });
    });
  };

  const renderCast = (panel) => {
    panel.innerHTML = `
      <div class="card card-pad">
        <div class="card-head">
          <div><h3>Cast</h3><p>Every named character needs a want, a flaw that damages someone, and a secret or a cost.</p></div>
          <div class="row">
            <button class="btn btn-outline btn-sm" data-draft>Draft characters</button>
            <button class="btn btn-primary btn-sm" data-add>+ Add character</button>
          </div>
        </div>
        <div class="bible-cast">
          ${
            bible.cast.length
              ? bible.cast
                  .map(
                    (row, index) => `<div class="bible-cast-row" data-cast="${row.id}">
                      <div class="row-between">
                        <span class="bible-num">Character ${index + 1}</span>
                        <button class="icon-btn" data-remove title="Remove">✕</button>
                      </div>
                      <div class="form-grid">
                        <div class="field"><label>Name</label><input data-cast-field="name" value="${esc(row.name)}" /></div>
                        <div class="field"><label>Age</label><input data-cast-field="age" value="${esc(row.age)}" /></div>
                        <div class="field full"><label>Role in the story</label><input data-cast-field="role" value="${esc(row.role)}" /></div>
                        <div class="field"><label>Wants</label><textarea data-cast-field="want" rows="2">${esc(row.want)}</textarea></div>
                        <div class="field"><label>Flaw that causes damage</label><textarea data-cast-field="flaw" rows="2">${esc(row.flaw)}</textarea></div>
                        <div class="field"><label>Secret or cost</label><textarea data-cast-field="secret" rows="2">${esc(row.secret)}</textarea></div>
                        <div class="field"><label>Arc, from X to Y</label><textarea data-cast-field="arc" rows="2">${esc(row.arc)}</textarea></div>
                      </div>
                    </div>`
                  )
                  .join("")
              : '<p class="hint">No characters yet. Add one, or let the model draft a cast from the premise.</p>'
          }
        </div>
      </div>`;

    panel.querySelectorAll("[data-cast]").forEach((rowNode) => {
      const row = bible.cast.find((item) => item.id === rowNode.getAttribute("data-cast"));
      if (!row) return;
      rowNode.querySelectorAll("[data-cast-field]").forEach((node) =>
        node.addEventListener("input", () => {
          row[node.getAttribute("data-cast-field")] = node.value;
          markDirty();
        })
      );
      rowNode.querySelector("[data-remove]").addEventListener("click", () => {
        bible.cast = bible.cast.filter((item) => item.id !== row.id);
        markDirty();
        renderCast(panel);
      });
    });
    panel.querySelector("[data-add]").addEventListener("click", () => {
      bible.cast.push({ id: crypto.randomUUID(), name: "", age: "", role: "", want: "", flaw: "", secret: "", arc: "" });
      markDirty();
      renderCast(panel);
    });
    panel.querySelector("[data-draft]").addEventListener("click", (event) =>
      draft(
        event.currentTarget,
        "cast",
        (result) => {
          const existing = new Set(bible.cast.map((row) => row.name.trim().toLowerCase()).filter(Boolean));
          let added = 0;
          for (const row of result.cast || []) {
            if (!row.name || existing.has(row.name.trim().toLowerCase())) continue;
            existing.add(row.name.trim().toLowerCase());
            bible.cast.push({ id: crypto.randomUUID(), ...row });
            added += 1;
          }
          if (added) renderCast(panel);
          return added;
        }
      )
    );
  };

  const renderTimeline = (panel) => {
    panel.innerHTML = `
      <div class="card card-pad">
        <div class="card-head">
          <div><h3>Timeline</h3><p>When each scene happens, who is where, and the atmospheric details you want to keep.</p></div>
          <button class="btn btn-primary btn-sm" data-add>+ Add day</button>
        </div>
        <div class="bible-timeline">
          ${
            bible.timeline.length
              ? bible.timeline
                  .map(
                    (row) => `<div class="bible-timeline-row" data-row="${row.id}">
                      <div class="form-grid">
                        <div class="field"><label>Date</label><input data-field="date" value="${esc(row.date)}" placeholder="January 1, 2017" /></div>
                        <div class="field"><label>Day</label><input data-field="day" value="${esc(row.day)}" placeholder="Sunday" /></div>
                        <div class="field full"><label>Events</label><textarea data-field="events" rows="3" placeholder="Morning: …&#10;Afternoon: …&#10;Evening: …">${esc(
                          row.events
                        )}</textarea></div>
                      </div>
                      <button class="icon-btn" data-remove title="Remove">✕</button>
                    </div>`
                  )
                  .join("")
              : '<p class="hint">No days yet. Add one for the first scene and work forward.</p>'
          }
        </div>
      </div>`;
    panel.querySelectorAll("[data-row]").forEach((rowNode) => {
      const row = bible.timeline.find((item) => item.id === rowNode.getAttribute("data-row"));
      if (!row) return;
      rowNode.querySelectorAll("[data-field]").forEach((node) =>
        node.addEventListener("input", () => {
          row[node.getAttribute("data-field")] = node.value;
          markDirty();
        })
      );
      rowNode.querySelector("[data-remove]").addEventListener("click", () => {
        bible.timeline = bible.timeline.filter((item) => item.id !== row.id);
        markDirty();
        renderTimeline(panel);
      });
    });
    panel.querySelector("[data-add]").addEventListener("click", () => {
      bible.timeline.push({ id: crypto.randomUUID(), date: "", day: "", events: "" });
      markDirty();
      renderTimeline(panel);
    });
  };

  const renderStructure = (panel) => {
    panel.innerHTML = `
      <div class="card card-pad">
        <div class="card-head">
          <div><h3>Three-act structure</h3><p>The beats each act has to deliver.</p></div>
          <button class="btn btn-outline btn-sm" data-draft>Draft the 15 beats</button>
        </div>
        ${meta.acts
          .map(
            (block) => `<div class="bible-act">
              <div class="bible-group">${esc(block.label)}</div>
              ${block.items
                .map(
                  (item) => `<div class="bible-q"><p>${esc(item.label)} <span class="hint">· ${esc(item.hint)}</span></p>
                    <textarea rows="2" data-act="${item.id}" placeholder="What happens here">${esc(bible.acts[item.id] || "")}</textarea></div>`
                )
                .join("")}
            </div>`
          )
          .join("")}
      </div>
      <div class="card card-pad" style="margin-top:14px">
        <div class="card-head"><div><h3>The fifteen story beats</h3><p>Milestones the draft aims for.</p></div></div>
        <div class="bible-beats">
          ${meta.beats
            .map(
              (beat) => `<div class="bible-beat">
                <div class="bible-beat-head"><span class="bible-num">${beat.n}</span><strong>${esc(beat.label)}</strong></div>
                <p class="hint">${esc(beat.hint)}</p>
                <textarea rows="2" data-beat="${beat.id}" placeholder="What happens in this beat">${esc(bible.beats[beat.id] || "")}</textarea>
              </div>`
            )
            .join("")}
        </div>
      </div>
      <details class="card card-pad" style="margin-top:14px">
        <summary><strong>Snowflake checklist</strong> <span class="hint">· track the ten expansion steps</span></summary>
        <div class="bible-snow">
          ${meta.snowflake
            .map(
              (step) => `<div class="bible-q"><p>${esc(step.label)} <span class="hint">· ${esc(step.hint)}</span></p>
                <textarea rows="2" data-snow="${step.id}">${esc(bible.snowflake[step.id] || "")}</textarea></div>`
            )
            .join("")}
        </div>
      </details>`;

    panel.querySelectorAll("[data-act]").forEach((node) =>
      node.addEventListener("input", () => {
        bible.acts[node.getAttribute("data-act")] = node.value;
        markDirty();
      })
    );
    panel.querySelectorAll("[data-beat]").forEach((node) =>
      node.addEventListener("input", () => {
        bible.beats[node.getAttribute("data-beat")] = node.value;
        markDirty();
      })
    );
    panel.querySelectorAll("[data-snow]").forEach((node) =>
      node.addEventListener("input", () => {
        bible.snowflake[node.getAttribute("data-snow")] = node.value;
        markDirty();
      })
    );
    panel.querySelector("[data-draft]").addEventListener("click", (event) =>
      draft(
        event.currentTarget,
        "structure",
        (result) => {
          let filled = 0;
          for (const [key, value] of Object.entries(result.values || {})) {
            if (bible.beats[key]) continue;
            bible.beats[key] = value;
            filled += 1;
          }
          if (filled) renderStructure(panel);
          return filled;
        }
      )
    );
  };

  const renderChapters = (panel) => {
    panel.innerHTML = `
      <div class="card card-pad">
        <div class="card-head">
          <div><h3>Story summary</h3><p>Beginning to end, in a few paragraphs — the reference you fall back on when stuck.</p></div>
        </div>
        <textarea rows="6" data-summary placeholder="Tell the whole story, including the ending.">${esc(bible.storySummary || "")}</textarea>
      </div>
      <div class="card card-pad" style="margin-top:14px">
        <div class="card-head">
          <div><h3>Chapter &amp; scene breakdown</h3><p>One row per chapter: the title, the scenes, and the turn it ends on.</p></div>
          <div class="row">
            <button class="btn btn-outline btn-sm" data-draft>Draft the breakdown</button>
            <button class="btn btn-primary btn-sm" data-add>+ Add chapter</button>
          </div>
        </div>
        <div class="bible-chapters">
          ${
            bible.chapters.length
              ? bible.chapters
                  .map(
                    (chapter, index) => `<div class="bible-chapter" data-chapter="${chapter.id}">
                      <div class="row-between">
                        <span class="bible-num">Chapter ${index + 1}</span>
                        <button class="icon-btn" data-remove title="Remove">✕</button>
                      </div>
                      <input data-field="title" maxlength="200" value="${esc(chapter.title)}" placeholder="Chapter title" />
                      <textarea data-field="summary" rows="3" placeholder="Scenes, and the turn that ends the chapter.">${esc(
                        chapter.summary
                      )}</textarea>
                    </div>`
                  )
                  .join("")
              : '<p class="hint">No chapters yet. Draft a breakdown once the beats are in place, then edit it.</p>'
          }
        </div>
      </div>`;

    panel.querySelector("[data-summary]").addEventListener("input", (event) => {
      bible.storySummary = event.target.value;
      markDirty();
    });
    panel.querySelectorAll("[data-chapter]").forEach((rowNode) => {
      const row = bible.chapters.find((item) => item.id === rowNode.getAttribute("data-chapter"));
      if (!row) return;
      rowNode.querySelectorAll("[data-field]").forEach((node) =>
        node.addEventListener("input", () => {
          row[node.getAttribute("data-field")] = node.value;
          markDirty();
        })
      );
      rowNode.querySelector("[data-remove]").addEventListener("click", () => {
        bible.chapters = bible.chapters.filter((item) => item.id !== row.id);
        markDirty();
        renderChapters(panel);
      });
    });
    panel.querySelector("[data-add]").addEventListener("click", () => {
      bible.chapters.push({ id: crypto.randomUUID(), title: "", summary: "" });
      markDirty();
      renderChapters(panel);
    });
    panel.querySelector("[data-draft]").addEventListener("click", async (event) => {
      const filled = bible.chapters.filter((chapter) => chapter.title || chapter.summary);
      if (filled.length) {
        const ok = await confirmDialog({
          title: "Replace the chapter breakdown?",
          message: `${filled.length} chapter rows already have text. Drafting the breakdown replaces them. The rest of the bible is untouched.`,
        });
        if (!ok) return;
      }
      draft(
        event.currentTarget,
        "chapters",
        (result) => {
          bible.chapters = (result.chapters || []).map((chapter) => ({ id: crypto.randomUUID(), ...chapter }));
          renderChapters(panel);
          return bible.chapters.length;
        },
        { count: bible.chapters.length || 12 }
      );
    });
  };

  const renderVoice = (panel) => {
    panel.innerHTML = `
      <div class="card card-pad">
        <div class="card-head">
          <div><h3>Voice &amp; theme</h3><p>How the book sounds, and what it is really about.</p></div>
          <button class="btn btn-outline btn-sm" data-draft>Draft with AI</button>
        </div>
        <div class="form-grid">
          <div class="field full"><label>Logline</label><input data-voice="logline" maxlength="600" value="${esc(bible.logline)}" placeholder="One sentence that sells the story." /></div>
          <div class="field full"><label>Themes <span class="hint">· one per line</span></label><textarea data-voice="themes" rows="3">${esc(
            bible.themes
          )}</textarea></div>
          <div class="field"><label>Point of view</label><select data-voice="pov">${POVS.map(
            (pov) => `<option${bible.pov === pov ? " selected" : ""}>${esc(pov)}</option>`
          ).join("")}</select></div>
          <div class="field"><label>Tense</label><select data-voice="tense"><option${bible.tense === "Past" ? " selected" : ""}>Past</option><option${
            bible.tense === "Present" ? " selected" : ""
          }>Present</option></select></div>
          <div class="field full"><label>Style guide</label><textarea data-voice="styleGuide" rows="10" placeholder="Voice, rhythm, dialogue rules, description density, banned phrases.">${esc(
            bible.styleGuide
          )}</textarea></div>
          <div class="field full"><label>Notes</label><textarea data-voice="notes" rows="3" placeholder="Anything the draft must know.">${esc(
            bible.notes
          )}</textarea></div>
        </div>
      </div>`;

    panel.querySelectorAll("[data-voice]").forEach((node) => {
      const event = node.tagName === "SELECT" ? "change" : "input";
      node.addEventListener(event, () => {
        bible[node.getAttribute("data-voice")] = node.value;
        markDirty();
      });
    });
    panel.querySelector("[data-draft]").addEventListener("click", (event) =>
      draft(
        event.currentTarget,
        "voice",
        (result) => {
          const voice = result.voice || {};
          let filled = 0;
          for (const key of ["logline", "themes", "pov", "tense", "styleGuide"]) {
            if (bible[key] || !voice[key]) continue;
            bible[key] = voice[key];
            filled += 1;
          }
          if (filled) renderVoice(panel);
          return filled;
        }
      )
    );
  };

  /* --------------------------------------------------------------- handoff */

  const openBuild = () => {
    const body = document.createElement("div");
    body.innerHTML = `
      <div class="bible-summary-row">
        <span class="chip chip-quiet">${esc(bible.title)}</span>
        <span class="chip chip-quiet">${bible.chapters.length || 12} chapters</span>
        <span class="chip chip-quiet">${Object.keys(bible.world).length} world answers</span>
        <span class="chip chip-quiet">${bible.cast.length} cast</span>
      </div>
      <p class="hint" style="margin:10px 0 14px">Book Studio receives this bible as canon: the outline and every chapter prompt read it before writing, and a copy is saved as <code>bible.md</code> in the book's folder. Nothing here is changed.</p>
      <div class="form-grid">
        <div class="field"><label>Chapters</label><input id="build-chapters" type="number" min="1" max="40" value="${bible.chapters.length || 12}" /></div>
        <div class="field"><label>Words per chapter</label><input id="build-words" type="number" min="400" max="6000" step="100" value="2000" /></div>
      </div>
      <p class="help">You start the build from the book page, so you can check the outline first.</p>`;
    const footer = document.createElement("div");
    footer.className = "row";
    footer.innerHTML = `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" data-create>Create the book</button>`;
    const modal = openModal({
      title: "Build the book around this bible",
      subtitle: "Creates a Book Studio project seeded with your canon.",
      body,
      footer,
    });
    footer.querySelector("[data-close]").addEventListener("click", () => modal.close());
    footer.querySelector("[data-create]").addEventListener("click", async () => {
      const button = footer.querySelector("[data-create]");
      button.disabled = true;
      button.textContent = "Creating…";
      try {
        await save();
        const result = await api.bibleToBook(bible.id, {
          chapters: Number(body.querySelector("#build-chapters").value) || 12,
          wordsPerChapter: Number(body.querySelector("#build-words").value) || 2000,
        });
        modal.close();
        toast("Book created from the bible — review the setup, then start the build.", "ok");
        window.location.hash = `#/book/${result.book.id}`;
      } catch (err) {
        toast(err.message, "err");
        button.disabled = false;
        button.textContent = "Create the book";
      }
    });
  };

  shell();
  renderTab();

  return () => {
    clearTimeout(saveTimer);
    if (dirty && !saving) api.updateBible(bible.id, payload()).catch(() => {});
  };
}

/* -------------------------------------------------------------------- entry */

export default async function render(view, ctx) {
  const { params } = ctx;
  if (params?.id) return renderEditor(view, ctx, params.id);
  return renderList(view, ctx);
}
