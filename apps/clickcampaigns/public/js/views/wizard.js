import { esc, hydrateIcons, toast, avatar, openDrawer, openModal, confirmDialog } from "../ui.js";
import { openBrandEditor, openTemplateGallery, templateAsBrand } from "./brands.js";

const STEPS = [
  { id: "tasks", label: "Tasks" },
  { id: "brand", label: "Brand Kit" },
  { id: "funnel", label: "Funnel Design" },
  { id: "details", label: "Details" },
  { id: "settings", label: "Settings" },
  { id: "customize", label: "Customize" },
  { id: "review", label: "Review" },
];

const GRADIENTS = [
  "linear-gradient(135deg,#4f7cff,#8ab4ff)",
  "linear-gradient(135deg,#ff5f8f,#ffa1b8)",
  "linear-gradient(135deg,#ff9d2e,#ffd166)",
  "linear-gradient(135deg,#8b5cf6,#c4a1ff)",
  "linear-gradient(135deg,#14b8a6,#6ee7d8)",
  "linear-gradient(135deg,#7c3aed,#a78bfa)",
  "linear-gradient(135deg,#22c55e,#86efac)",
  "linear-gradient(135deg,#f97316,#fdba74)",
  "linear-gradient(135deg,#06b6d4,#67e8f9)",
  "linear-gradient(135deg,#ec4899,#f9a8d4)",
  "linear-gradient(135deg,#3b82f6,#93c5fd)",
  "linear-gradient(135deg,#1e293b,#475569)",
  "linear-gradient(135deg,#0ea5e9,#7dd3fc)",
  "linear-gradient(135deg,#f43f5e,#fda4af)",
];
const gradient = (i) => GRADIENTS[i % GRADIENTS.length];

const TASK_FORMATS = ["md", "txt", "csv", "json", "html", "css"];

const taskFileRow = (file = {}) => `<div class="dev-row" data-dev-row>
  <input data-dev-file placeholder="filename.md" value="${esc(file.file || "")}" />
  <select data-dev-ext>${TASK_FORMATS.map((f) => `<option ${f === (file.ext || "md") ? "selected" : ""}>${f}</option>`).join("")}</select>
  <input data-dev-label placeholder="What it is" value="${esc(file.label || "")}" />
  <button type="button" class="icon-btn" data-dev-remove title="Remove">✕</button>
</div>`;

const fileToBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || "").split(",")[1] || "");
    reader.onerror = () => reject(reader.error || new Error("Could not read that file"));
    reader.readAsDataURL(file);
  });

const DRAFT_KEY = "cc.draft.v2";

const LANGUAGES = [
  "English (US)",
  "English (UK)",
  "English (AU)",
  "Spanish",
  "French",
  "German",
  "Portuguese (BR)",
  "Italian",
  "Dutch",
  "Japanese",
  "Korean",
  "Chinese (Simplified)",
  "Arabic",
  "Hindi",
];
const TONES = [
  "Match the brief",
  "Direct & no-hype",
  "Warm & conversational",
  "Bold & punchy",
  "Premium & calm",
  "Playful",
  "Authoritative",
  "Empathetic",
];
const READING_LEVELS = ["Default", "Grade 5 (very simple)", "Grade 7-8 (plain)", "Grade 10-12", "Expert / technical"];

const selectOptions = (list, current) =>
  list.map((value) => `<option ${value === current ? "selected" : ""}>${esc(value)}</option>`).join("");

const defaultDraft = (stateOrCatalog, health) => ({
  name: "",
  brandId: null,
  brand: null,
  selections: { funnels: [], tasks: [] },
  brief: {
    description: "",
    product: "",
    offer: "",
    price: "",
    audience: "",
    goal: "",
    budget: "",
    timeline: "30 days",
    tone: "",
    channels: [],
    differentiators: "",
    notes: "",
    instructions: "",
    language: "English (US)",
    tonePreset: "Match the brief",
    readingLevel: "Default",
    contextDoc: null,
  },
  settings: {
    model: health?.defaultModel || "qwen3.5:latest",
    temperature: 0.7,
    maxTokens: 4096,
    engine: health?.n8nConfigured ? "n8n" : "local",
    funnelDesign: { colors: "template", closeness: "layout", images: "royalty" },
  },
  agentNotes: {},
  excluded: [],
  extra: [],
});

export default async function render(view, ctx) {
  const { state, api, toast } = ctx;
  state.brands = await api.brands().catch(() => state.brands);

  const params = new URLSearchParams((location.hash.split("?")[1] || "").toString());
  const base = defaultDraft(state.catalog, state.health);
  let draft;
  try {
    const stored = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
    draft = stored
      ? {
          ...base,
          ...stored,
          brief: { ...base.brief, ...(stored.brief || {}) },
          settings: { ...base.settings, ...(stored.settings || {}) },
          selections: stored.selections || base.selections,
          agentNotes: stored.agentNotes || {},
          excluded: stored.excluded || [],
          extra: stored.extra || [],
        }
      : base;
  } catch {
    draft = base;
  }
  if (!draft.settings.model) draft.settings.model = state.health?.defaultModel || "qwen3.5:latest";
  let preflightBlocking = [];

  let step = 0;
  if (params.get("mode") === "funnel") step = 0;
  let tab = params.get("mode") === "single" ? "tasks" : "funnels";

  const save = () => localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));

  // A research notebook handed over from the Research page becomes the context document.
  try {
    const pending = JSON.parse(localStorage.getItem("cc.research.pending") || "null");
    if (pending && pending.target !== "book" && pending.text) {
      draft.brief.contextDoc = {
        name: String(`Research — ${pending.title || "notebook"}`).slice(0, 120),
        chars: String(pending.text).length,
        text: String(pending.text).slice(0, 60000),
      };
      save();
      localStorage.removeItem("cc.research.pending");
      toast(`Research attached: ${pending.title || "notebook"}`, "ok");
    }
  } catch {
    /* ignore a malformed handoff */
  }

  const agentFor = (slug) => state.agents.find((a) => a.slug === slug) || { name: slug, initials: slug.slice(0, 2).toUpperCase() };

  const proposedRoster = () => {
    const set = new Set(["alex"]);
    for (const f of draft.selections.funnels) {
      const tpl = state.catalog.funnels.find((t) => t.slug === f.slug);
      (tpl?.agents || []).forEach((a) => set.add(a));
    }
    for (const t of draft.selections.tasks) {
      const cat = state.catalog.tasks.find((c) => c.slug === t.category);
      const opt = cat?.options.find((o) => o.id === t.option);
      (opt?.agents || []).forEach((a) => set.add(a));
    }
    return [...set];
  };

  // Selections suggest a roster; Customize can add any specialist (including new
  // custom ones) and remove suggested ones without changing the selections.
  const derivedRoster = () => {
    const set = new Set([...proposedRoster(), ...(draft.extra || [])]);
    return [...set].filter((slug) => !draft.excluded.includes(slug));
  };

  const selectedCount = () => draft.selections.funnels.length + draft.selections.tasks.length;

  const paint = () => {
    const stepDef = STEPS[step];
    view.innerHTML = `
      <div class="wizard-shell">
        <div class="row-between" style="margin-bottom:14px">
          <a class="btn btn-ghost btn-sm" href="#/dashboard">← Back</a>
          <div class="row" style="gap:10px">
            <span class="hint">Step ${step + 1} of ${STEPS.length} · ${stepDef.label}</span>
            <button type="button" class="btn btn-outline btn-sm" id="wiz-reset" title="Clear the saved draft and start over">Reset draft</button>
          </div>
        </div>
        <div class="stepbar">
          ${STEPS.map(
            (s, i) => `<button class="step ${i === step ? "active" : ""} ${i < step ? "done" : ""}" data-step="${i}">
              <span class="num">${i < step ? "✓" : i + 1}</span>${s.label}
            </button>${i < STEPS.length - 1 ? '<span class="step-sep"></span>' : ""}`
          ).join("")}
        </div>
        <div id="step-body"></div>
        <div class="wizard-foot">
          <button class="btn btn-ghost" id="wiz-back" ${step === 0 ? "disabled" : ""}>← Back</button>
          <div class="row">
            <span class="hint" id="wiz-hint"></span>
            <button class="btn btn-primary" id="wiz-next">${step === STEPS.length - 1 ? "Launch campaign →" : "Continue →"}</button>
          </div>
        </div>
      </div>
    `;

    const body = view.querySelector("#step-body");
    const stepHooks = { tasks: paintTasks, brand: paintBrand, funnel: paintFunnel, details: paintDetails, settings: paintSettings, customize: paintCustomize, review: paintReview }[stepDef.id];
    stepHooks(body);

    view.querySelectorAll("[data-step]").forEach((node) =>
      node.addEventListener("click", () => {
        const target = Number(node.getAttribute("data-step"));
        if (target <= step + 1) {
          step = target;
          paint();
        } else {
          toast("Finish the current step first");
        }
      })
    );

    const back = view.querySelector("#wiz-back");
    back.addEventListener("click", () => {
      step = Math.max(0, step - 1);
      paint();
    });

    view.querySelector("#wiz-reset").addEventListener("click", async () => {
      const ok = await confirmDialog({
        title: "Reset this draft?",
        message:
          "This clears every answer, funnel and task saved in this browser and starts the wizard from the beginning. Campaigns you already launched are not affected.",
        confirmLabel: "Reset draft",
      });
      if (!ok) return;
      localStorage.removeItem(DRAFT_KEY);
      draft = defaultDraft(state.catalog, state.health);
      step = 0;
      tab = "funnels";
      paint();
      toast("Draft cleared — starting fresh", "ok");
    });

    const hint = view.querySelector("#wiz-hint");
    if (stepDef.id === "tasks") hint.textContent = `${selectedCount()} selection${selectedCount() === 1 ? "" : "s"} · ${derivedRoster().length} specialists`;
    if (stepDef.id === "review") hint.textContent = `${derivedRoster().length} specialists will run`;

    view.querySelector("#wiz-next").addEventListener("click", async () => {
      if (stepDef.id === "tasks" && selectedCount() === 0) {
        return toast("Pick at least one funnel or task", "err");
      }
      if (stepDef.id === "details" && !draft.brief.product.trim()) {
        return toast("Tell the team what you sell first", "err");
      }
      if (stepDef.id === "review" && preflightBlocking.length) {
        return toast(preflightBlocking[0], "err");
      }
      if (step === STEPS.length - 1) return launch();
      step += 1;
      save();
      paint();
    });
    save();
    hydrateIcons(view);
  };

  /* ------------------------------------------------------------------ step 1 */

  function paintTasks(body) {
    body.innerHTML = `
      <div class="split">
        <div class="stack">
          <div class="row-between" style="align-items:flex-start">
            <div>
              <h1 style="margin:0;font-size:25px;letter-spacing:-.6px">What do you want to build?</h1>
              <p class="hint" style="margin:4px 0 0">Pick a funnel, add tasks, or both. Open any card and tick what you want made. You'll name the campaign later.</p>
            </div>
            <button class="btn btn-outline btn-sm" id="wiz-prompts" title="See and edit the standing instructions every specialist runs with">Backend prompts</button>
          </div>
          <div class="row-between">
            <div class="segmented" id="build-tabs">
              <button data-tab="funnels" class="${tab === "funnels" ? "active" : ""}"><span data-icon="folder"></span> Funnels</button>
              <button data-tab="tasks" class="${tab === "tasks" ? "active" : ""}"><span data-icon="grid"></span> Tasks</button>
            </div>
            ${tab === "tasks" ? '<button class="btn btn-outline btn-sm" id="new-task">+ New task</button>' : ""}
          </div>
          <div class="grid grid-4" id="build-grid"></div>
        </div>
        <aside class="card card-pad selected-panel" style="position:sticky;top:18px">
          <div class="eyebrow">Your campaign</div>
          <div class="hint" id="sel-sub">${selectedCount() ? `${selectedCount()} selections` : "Nothing picked yet"}</div>
          <div class="selected-list" id="sel-list"></div>
        </aside>
      </div>
    `;

    const grid = body.querySelector("#build-grid");
    const paintGrid = () => {
      const items = tab === "funnels" ? state.catalog.funnels : state.catalog.tasks;
      grid.innerHTML = items
        .map((item, i) => {
          const picked =
            tab === "funnels"
              ? draft.selections.funnels.find((f) => f.slug === item.slug)
              : draft.selections.tasks.filter((t) => t.category === item.slug);
          const count = tab === "funnels" ? item.pages?.length || 0 : item.options?.length || 0;
          const isSel = tab === "funnels" ? Boolean(picked) : picked?.length > 0;
          return `<button class="tile ${isSel ? "selected" : ""}" data-tile="${item.slug}">
            <span class="tile-check">✓</span>
            <div class="tile-art" style="background:${gradient(i)}">
              ${iconFor(tab, i)}
            </div>
            <div class="tile-title">${esc(item.name)}</div>
            <div class="tile-sub">${esc(item.blurb)}</div>
            ${tab === "funnels" ? `<div class="tile-count">${count} pages</div>` : `<div class="tile-count">${count} options${isSel ? ` · ${picked.length} picked` : ""}</div>`}
          </button>`;
        })
        .join("");
      hydrateIcons(grid);
    };

    const paintSelected = () => {
      const list = body.querySelector("#sel-list");
      const rows = [
        ...draft.selections.funnels.map((f) => ({
          kind: "funnel",
          key: f.slug,
          title: state.catalog.funnels.find((t) => t.slug === f.slug)?.name || f.slug,
          sub: `${f.pages.length} pages`,
        })),
        ...draft.selections.tasks.map((t) => {
          const cat = state.catalog.tasks.find((c) => c.slug === t.category);
          const opt = cat?.options.find((o) => o.id === t.option);
          return { kind: "task", key: `${t.category}:${t.option}`, title: opt?.name || t.option, sub: cat?.name || t.category };
        }),
      ];
      body.querySelector("#sel-sub").textContent = rows.length ? `${rows.length} selections` : "Nothing picked yet";
      list.innerHTML =
        rows
          .map(
            (r) => `<div class="selected-row"><div><div>${esc(r.title)}</div><div class="hint" style="font-size:11px">${esc(r.sub)}</div></div>
              <button data-remove="${esc(r.key)}" data-kind="${r.kind}" title="Remove">✕</button></div>`
          )
          .join("") ||
        `<div class="empty" style="padding:22px 12px;border:0;background:transparent">
           <div class="empty-art" data-icon="wand"></div>
           <h3 style="font-size:13.5px">Start by opening a card</h3>
           <p style="font-size:12px">Everything you pick shows up here, ready to adjust or remove.</p>
         </div>`;
      hydrateIcons(list);
    };

    paintGrid();
    paintSelected();

    body.querySelector("#build-tabs").addEventListener("click", (event) => {
      const button = event.target.closest("[data-tab]");
      if (!button) return;
      tab = button.getAttribute("data-tab");
      body.querySelectorAll("#build-tabs button").forEach((b) => b.classList.toggle("active", b === button));
      paint();
    });
    body.querySelector("#new-task")?.addEventListener("click", openTaskForm);
    body.querySelector("#wiz-prompts").addEventListener("click", () => openPromptEditor());

    grid.addEventListener("click", (event) => {
      const tile = event.target.closest("[data-tile]");
      if (!tile) return;
      const slug = tile.getAttribute("data-tile");
      if (tab === "funnels") openFunnelPicker(state.catalog.funnels.find((f) => f.slug === slug));
      else openTaskPicker(state.catalog.tasks.find((c) => c.slug === slug));
    });

    body.querySelector("#sel-list").addEventListener("click", (event) => {
      const button = event.target.closest("[data-remove]");
      if (!button) return;
      const key = button.getAttribute("data-remove");
      if (button.getAttribute("data-kind") === "funnel") {
        draft.selections.funnels = draft.selections.funnels.filter((f) => f.slug !== key);
      } else {
        const [category, option] = key.split(":");
        draft.selections.tasks = draft.selections.tasks.filter((t) => !(t.category === category && t.option === option));
      }
      save();
      paint();
    });
  }

  async function openPromptEditor(initialSlug) {
    let data;
    try {
      data = await api.prompts("sample");
    } catch (err) {
      return toast(err.message || "Could not load prompts", "err");
    }
    if (!data?.agents?.length) return toast("Could not load prompts", "err");

    let slug = data.agents.find((agent) => agent.slug === initialSlug)?.slug || data.agents[0].slug;
    let query = "";

    const body = document.createElement("div");
    body.className = "stack";
    body.innerHTML = `
      <p class="hint" style="margin:0">These are the standing instructions behind every specialist run. Edits save to <code>data/prompts.json</code> and apply to every future campaign. The task prompt below the editor is generated from your brief at run time.</p>
      <div class="pe-layout">
        <div class="stack" style="gap:8px">
          <input type="search" id="pe-search" placeholder="Search ${data.agents.length} specialists…" aria-label="Search specialists" />
          <div class="pe-list" id="pe-list" role="list"></div>
        </div>
        <div id="pe-editor"></div>
      </div>`;

    const footer = document.createElement("div");
    footer.className = "row";
    footer.innerHTML = `<button class="btn btn-ghost" data-cancel>Close</button>`;
    const modal = openModal({
      title: "Backend prompts",
      subtitle: "See and edit what each specialist is told before it writes.",
      body,
      footer,
      wide: true,
    });

    const listEl = body.querySelector("#pe-list");
    const editorEl = body.querySelector("#pe-editor");
    const isCustom = (agent) => Boolean((agent.override?.system || "").trim() || (agent.override?.instructions || "").trim());

    const paintList = () => {
      const term = query.trim().toLowerCase();
      const matches = data.agents.filter(
        (agent) => !term || `${agent.name} ${agent.role} ${agent.category || ""}`.toLowerCase().includes(term)
      );
      listEl.innerHTML =
        matches
          .map(
            (agent) => `<button type="button" class="pe-item ${agent.slug === slug ? "active" : ""}" data-pe="${esc(agent.slug)}" role="listitem">
              <span class="nm">${esc(agent.name)}${isCustom(agent) ? '<span class="dot" title="Customised"></span>' : ""}</span>
              <span class="rl">${esc(agent.role)}</span>
            </button>`
          )
          .join("") || '<p class="hint" style="margin:0;padding:6px">No specialist matches that search.</p>';
    };

    const markUnsaved = () => {
      const chip = editorEl.querySelector("#pe-state");
      chip.className = "chip chip-amber";
      chip.textContent = "Unsaved";
    };

    const paintEditor = () => {
      const agent = data.agents.find((a) => a.slug === slug);
      if (!agent) return;
      editorEl.innerHTML = `
        <div class="stack" style="gap:12px">
          <div class="row-between">
            <div>
              <h3 style="margin:0;font-size:15px">${esc(agent.name)}</h3>
              <div class="hint">${esc(agent.role)}</div>
            </div>
            <span class="chip ${isCustom(agent) ? "" : "chip-quiet"}" id="pe-state">${isCustom(agent) ? "Customised" : "Using default"}</span>
          </div>
          <div class="field">
            <label>System prompt · standing instructions</label>
            <textarea id="pe-system" class="mono-area" style="min-height:240px" spellcheck="false">${esc(agent.system)}</textarea>
            <span class="help">Keep the <code>===FILE: filename===</code> … <code>===END FILE===</code> output format or the runner cannot save files.</span>
          </div>
          <div class="field">
            <label>Extra rules for ${esc(agent.name)}</label>
            <textarea id="pe-extra" class="mono-area" style="min-height:62px" placeholder="e.g. Never use the word 'unlock'. Keep headlines under 12 words.">${esc(agent.override?.instructions || "")}</textarea>
            <span class="help">Appended to every task prompt for this specialist.</span>
          </div>
          <div class="row-between">
            <button class="btn btn-ghost btn-sm" id="pe-reset" ${isCustom(agent) ? "" : "disabled"}>Reset to default</button>
            <button class="btn btn-primary btn-sm" id="pe-save">Save prompt</button>
          </div>
          <details>
            <summary>Preview the task prompt (sample brief)</summary>
            <pre class="code" style="max-height:260px;margin-top:8px">${esc(agent.user)}</pre>
          </details>
        </div>`;

      editorEl.querySelector("#pe-system").addEventListener("input", markUnsaved);
      editorEl.querySelector("#pe-extra").addEventListener("input", markUnsaved);

      editorEl.querySelector("#pe-save").addEventListener("click", async () => {
        const system = editorEl.querySelector("#pe-system").value;
        const instructions = editorEl.querySelector("#pe-extra").value;
        try {
          const saved = await api.savePrompt(agent.slug, { system, instructions });
          agent.override = saved.override || {};
          agent.system = (agent.override.system || "").trim() ? agent.override.system : agent.defaultSystem;
          paintList();
          paintEditor();
          toast(`${agent.name}'s prompt saved`, "ok");
        } catch (err) {
          toast(err.message, "err");
        }
      });

      editorEl.querySelector("#pe-reset").addEventListener("click", async () => {
        try {
          await api.resetPrompt(agent.slug);
          agent.override = {};
          agent.system = agent.defaultSystem;
          paintList();
          paintEditor();
          toast(`${agent.name}'s prompt reset to default`, "ok");
        } catch (err) {
          toast(err.message, "err");
        }
      });
    };

    paintList();
    paintEditor();

    body.querySelector("#pe-search").addEventListener("input", (event) => {
      query = event.target.value;
      paintList();
    });
    listEl.addEventListener("click", (event) => {
      const item = event.target.closest("[data-pe]");
      if (!item) return;
      slug = item.getAttribute("data-pe");
      paintList();
      paintEditor();
    });
    footer.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
  }

  function openTaskForm() {
    const body = document.createElement("div");
    body.innerHTML = `
      <div class="form-grid">
        <div class="field full"><label>Task name</label><input id="ct-name" maxlength="90" placeholder="e.g. Pricing teardown" /></div>
        <div class="field full"><label>What should be delivered?</label>
          <textarea id="ct-desc" placeholder="Describe the task, the angle to take, and what a strong output contains."></textarea>
          <span class="help">This is added to every specialist's brief for the campaign.</span></div>
        <div class="field full"><label>Who handles it?</label>
          <div class="checks" id="ct-agents">
            ${state.agents
              .map(
                (a) => `<label class="check-row"><input type="checkbox" value="${a.slug}" /> <span>${esc(a.name)}</span> <span class="hint">${esc(a.role)}</span></label>`
              )
              .join("")}
          </div>
          <span class="help">All ticked specialists are added to the roster for campaigns that use this task.</span></div>
        <div class="field full"><label>Extra deliverable files <span class="hint">(optional)</span></label>
          <div id="ct-files"></div>
          <div class="row" style="margin-top:6px">
            <button type="button" class="btn btn-ghost btn-sm" id="ct-add-file">+ Add file</button>
            <span class="help">Asked of the first ticked specialist who runs.</span>
          </div>
        </div>
      </div>`;

    const footer = document.createElement("div");
    footer.className = "row";
    footer.innerHTML = `<button class="btn btn-ghost" data-cancel>Cancel</button><button class="btn btn-primary" data-save>Add task</button>`;
    const modal = openModal({ title: "New task", subtitle: "Give the team a task type that isn't in the shipped library.", body, footer, wide: true });

    const fileList = body.querySelector("#ct-files");
    fileList.insertAdjacentHTML("beforeend", taskFileRow());
    body.querySelector("#ct-add-file").addEventListener("click", () => {
      if (fileList.querySelectorAll("[data-dev-row]").length >= 3) return toast("Three extra files is the maximum", "");
      fileList.insertAdjacentHTML("beforeend", taskFileRow());
    });
    fileList.addEventListener("click", (event) => {
      const remove = event.target.closest("[data-dev-remove]");
      if (!remove || fileList.querySelectorAll("[data-dev-row]").length === 1) return;
      remove.closest("[data-dev-row]").remove();
    });

    footer.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
    footer.querySelector("[data-save]").addEventListener("click", async () => {
      const name = body.querySelector("#ct-name").value.trim();
      if (!name) return toast("Give the task a name", "err");
      const agents = [...body.querySelectorAll("#ct-agents input:checked")].map((input) => input.value);
      if (!agents.length) return toast("Pick at least one specialist", "err");
      const deliverables = [...fileList.querySelectorAll("[data-dev-row]")]
        .map((row) => ({
          file: row.querySelector("[data-dev-file]").value.trim(),
          ext: row.querySelector("[data-dev-ext]").value,
          label: row.querySelector("[data-dev-label]").value.trim(),
        }))
        .filter((row) => row.file);
      try {
        await api.createTask({ name, description: body.querySelector("#ct-desc").value.trim(), agents, deliverables });
        modal.close();
        await ctx.refresh();
        paint();
        toast("Custom task added", "ok");
      } catch (err) {
        toast(err.message, "err");
      }
    });
  }

  function openFunnelPicker(tpl) {
    if (!tpl) return;
    const existing = draft.selections.funnels.find((f) => f.slug === tpl.slug);
    const selected = new Set(existing?.pages || tpl.defaultPages || tpl.pages);
    const notes = { ...(existing?.pageNotes || {}) };

    const body = document.createElement("div");
    body.innerHTML = `
      <div class="row" style="justify-content:space-between;margin-bottom:10px">
        <div class="row"><button class="btn btn-outline btn-sm" data-all>Select all</button><button class="btn btn-ghost btn-sm" data-none>Clear</button></div>
        <span class="chip chip-quiet">${tpl.pages.length} available</span>
      </div>
      <div id="page-opts"></div>
      <div class="fp-notes">
        <details ${Object.values(notes).some((text) => String(text || "").trim()) ? "open" : ""}>
          <summary>Page-specific instructions (optional)</summary>
          <p class="hint" style="margin:6px 0 8px">Add a line for a single page. It goes into the campaign brief only for that page, on top of the specialist's own prompt.</p>
          <div id="fp-note-list" class="stack" style="gap:8px"></div>
        </details>
      </div>
      <div class="fp-prompt">
        <div class="eyebrow">How these pages get written</div>
        <p class="hint" style="margin:5px 0 8px">The page names below are passed to the team in the campaign brief. There is no separate prompt per page — each specialist's own system prompt decides how they write their files from that brief.</p>
        <details>
          <summary>What this selection adds to the brief</summary>
          <pre class="code" id="fp-brief" style="max-height:150px;margin-top:8px"></pre>
        </details>
        <div class="row" id="fp-agents" style="margin-top:10px;gap:6px">
          <span class="hint">Written by</span>
          ${tpl.agents
            .map((slug) => {
              const agent = state.agents.find((a) => a.slug === slug);
              return `<button type="button" class="chip chip-quiet" data-fp-agent="${esc(slug)}" title="Edit ${esc(
                agent?.name || slug
              )}'s system prompt">${esc(agent?.name || slug)}</button>`;
            })
            .join("")}
        </div>
      </div>`;
    const list = body.querySelector("#page-opts");
    const paintOpts = () => {
      list.innerHTML = tpl.pages
        .map(
          (page, i) => `<label class="opt-row ${selected.has(page) ? "on" : ""}" data-page="${esc(page)}">
            <span class="num">${i + 1}</span>
            <span class="label">${esc(page)}</span>
            <span class="checkbox ${selected.has(page) ? "on" : ""}">${selected.has(page) ? "✓" : ""}</span>
          </label>`
        )
        .join("");
    };
    paintOpts();

    const paintNotes = () => {
      const holder = body.querySelector("#fp-note-list");
      if (!holder) return;
      const pages = tpl.pages.filter((p) => selected.has(p));
      holder.innerHTML = pages.length
        ? pages
            .map(
              (page) => `<div class="field"><label>${esc(page)}</label><textarea data-note-page="${esc(
                page
              )}" style="min-height:50px" placeholder="e.g. Lead with the 30-day guarantee, not the discount.">${esc(notes[page] || "")}</textarea></div>`
            )
            .join("")
        : '<p class="hint" style="margin:0">Tick pages to add an instruction for one of them.</p>';
    };
    paintNotes();

    list.addEventListener("click", (event) => {
      const row = event.target.closest("[data-page]");
      if (!row) return;
      event.preventDefault();
      const page = row.getAttribute("data-page");
      if (selected.has(page)) selected.delete(page);
      else selected.add(page);
      paintOpts();
      updateFoot();
    });
    body.querySelector("[data-all]").addEventListener("click", () => {
      tpl.pages.forEach((p) => selected.add(p));
      paintOpts();
      updateFoot();
    });
    body.querySelector("[data-none]").addEventListener("click", () => {
      selected.clear();
      paintOpts();
      updateFoot();
    });

    const footer = document.createElement("div");
    footer.className = "row-between";
    footer.style.width = "100%";
    footer.innerHTML = `<span class="hint" id="pick-count"></span>
      <div class="row"><button class="btn btn-ghost" data-cancel>Cancel</button><button class="btn btn-primary" data-add>Save pages</button></div>`;
    const updateBrief = () => {
      const pages = tpl.pages.filter((p) => selected.has(p));
      const noteLines = pages
        .map((page) => [page, String(notes[page] || "").trim()])
        .filter(([, text]) => text);
      body.querySelector("#fp-brief").textContent = pages.length
        ? `FUNNELS TO BUILD:\n- ${tpl.name} (pages: ${pages.join(" → ")})${
            noteLines.length
              ? `\n  PAGE-SPECIFIC INSTRUCTIONS:\n${noteLines.map(([page, text]) => `  - ${page}: ${text}`).join("\n")}`
              : ""
          }`
        : "(no pages selected — this funnel adds nothing to the brief)";
    };
    const updateFoot = () => {
      footer.querySelector("#pick-count").textContent = `${selected.size} page${selected.size === 1 ? "" : "s"} picked`;
      footer.querySelector("[data-add]").disabled = selected.size === 0;
      paintNotes();
      updateBrief();
    };
    updateFoot();
    body.querySelector("#fp-note-list").addEventListener("input", (event) => {
      const area = event.target.closest("[data-note-page]");
      if (!area) return;
      notes[area.getAttribute("data-note-page")] = area.value;
      updateBrief();
    });
    body.querySelector("#fp-agents")?.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-fp-agent]");
      if (chip) openPromptEditor(chip.getAttribute("data-fp-agent"));
    });

    const drawer = openDrawer({
      title: tpl.name,
      subtitle: `${tpl.blurb}. Tick the pages you want built.`,
      art: {
        style: `background:${gradient(0)}`,
        inner: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"><rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M4 8h16M8 12h8M8 16h5"/></svg>',
      },
      body,
      footer,
    });
    footer.querySelector("[data-cancel]").addEventListener("click", drawer.close);
    footer.querySelector("[data-add]").addEventListener("click", () => {
      const picked = tpl.pages.filter((p) => selected.has(p));
      const pageNotes = {};
      for (const page of picked) {
        const text = String(notes[page] || "").trim();
        if (text) pageNotes[page] = text;
      }
      draft.selections.funnels = draft.selections.funnels.filter((f) => f.slug !== tpl.slug);
      draft.selections.funnels.push({ slug: tpl.slug, pages: picked, pageNotes });
      drawer.close();
      save();
      paint();
    });
  }

  function openTaskPicker(cat) {
    if (!cat) return;
    const existing = new Set(draft.selections.tasks.filter((t) => t.category === cat.slug).map((t) => t.option));
    const chosen = new Set(existing);

    const body = document.createElement("div");
    body.innerHTML =
      cat.options
        .map(
          (opt, i) => `<label class="opt-row ${chosen.has(opt.id) ? "on" : ""}" data-opt="${esc(opt.id)}">
          <span class="num">${i + 1}</span>
          <div class="label"><div>${esc(opt.name)}</div>
            ${opt.description ? `<div class="hint" style="font-size:11px">${esc(opt.description.slice(0, 140))}</div>` : ""}
            <div class="hint" style="font-size:11px">${opt.agents.map((slug) => agentFor(slug).name).join(", ")}${
              opt.deliverables?.length ? ` · files: ${opt.deliverables.map((d) => d.file).join(", ")}` : ""
            }</div></div>
          ${opt.custom ? `<button type="button" class="icon-btn" data-del-task="${esc(opt.id)}" title="Delete this task">✕</button>` : ""}
          <span class="checkbox ${chosen.has(opt.id) ? "on" : ""}">${chosen.has(opt.id) ? "✓" : ""}</span>
        </label>`
        )
        .join("") || `<div class="empty" style="border:0;background:transparent"><h3 style="font-size:14px">No tasks here yet</h3><p style="font-size:12px">Add one with “+ New task” and it appears here.</p></div>`;
    const rerender = () => {
      body.querySelectorAll("[data-opt]").forEach((row) => {
        const id = row.getAttribute("data-opt");
        row.classList.toggle("on", chosen.has(id));
        const box = row.querySelector(".checkbox");
        box.classList.toggle("on", chosen.has(id));
        box.textContent = chosen.has(id) ? "✓" : "";
      });
      footer.querySelector("#pick-count").textContent = `${chosen.size} picked`;
    };

    body.addEventListener("click", async (event) => {
      const del = event.target.closest("[data-del-task]");
      if (del) {
        event.preventDefault();
        event.stopPropagation();
        const taskId = del.getAttribute("data-del-task");
        const opt = cat.options.find((o) => o.id === taskId);
        const ok = await confirmDialog({
          title: "Delete this task?",
          message: `“${opt?.name || taskId}” is removed from the task library. Campaigns already created keep their selections.`,
          confirmLabel: "Delete task",
        });
        if (!ok) return;
        try {
          await api.deleteTask(taskId);
          draft.selections.tasks = draft.selections.tasks.filter((t) => t.option !== taskId);
          save();
          await ctx.refresh();
          drawer.close();
          paint();
          toast("Task deleted", "ok");
        } catch (err) {
          toast(err.message, "err");
        }
        return;
      }
      const row = event.target.closest("[data-opt]");
      if (!row) return;
      event.preventDefault();
      const id = row.getAttribute("data-opt");
      chosen.has(id) ? chosen.delete(id) : chosen.add(id);
      rerender();
    });

    const footer = document.createElement("div");
    footer.className = "row-between";
    footer.style.width = "100%";
    footer.innerHTML = `<span class="hint" id="pick-count"></span>
      <div class="row"><button class="btn btn-ghost" data-cancel>Cancel</button><button class="btn btn-primary" data-add>Add tasks</button></div>`;
    rerender();

    const drawer = openDrawer({
      title: cat.name,
      subtitle: `${cat.blurb}. Pick as many as you need.`,
      art: {
        style: `background:${gradient(4)}`,
        inner: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
      },
      body,
      footer,
    });
    footer.querySelector("[data-cancel]").addEventListener("click", drawer.close);
    footer.querySelector("[data-add]").addEventListener("click", () => {
      draft.selections.tasks = draft.selections.tasks.filter((t) => t.category !== cat.slug);
      for (const optId of chosen) draft.selections.tasks.push({ category: cat.slug, option: optId });
      drawer.close();
      save();
      paint();
    });
  }

  /* ------------------------------------------------------------------ step 2 */

  function paintBrand(body) {
    const selected = state.brands.find((b) => b.id === draft.brandId);
    const docsFor = (b) => [b.logo, b.knowledge, b.voice, b.description].filter((v) => v && String(v).trim()).length;
    const when = (iso) => {
      const d = new Date(iso);
      return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    };

    body.innerHTML = `
      <div class="card card-pad">
        <div class="pick-hero" style="margin-bottom:18px">
          <span class="avatar lg" style="background:var(--grad)">BK</span>
          <div><h1 style="font-size:22px">Brand Kit</h1><p>Your brand kit keeps everything we make in your colours, fonts and voice.</p></div>
        </div>
        <div class="grid grid-2" style="align-items:start">
          <div class="card card-pad" style="box-shadow:none;background:#fcfbff">
            <h3 style="margin:0 0 4px;font-size:15px">Create a brand kit</h3>
            <p class="hint" style="margin:0">Build your brand identity from documents, descriptions, or by extracting colours from images.</p>
            <p class="hint" style="margin:10px 0 14px">Great for new campaigns</p>
            <button class="btn btn-primary btn-block" id="brand-create">+ Create brand kit</button>
            ${
              draft.brandId
                ? ""
                : `<button class="btn btn-outline btn-block" id="brand-template" style="margin-top:8px">Start from a template</button>
                   <div class="hint" style="margin-top:8px">100 palettes and type pairings — applying one saves it as a brand kit and selects it here.</div>`
            }
            <div class="hint" style="margin-top:12px">Palette extraction happens in your browser — the image never leaves this machine.</div>
          </div>
          <div class="card card-pad" style="box-shadow:none">
            <h3 style="margin:0 0 4px;font-size:15px">Use an existing brand kit</h3>
            <p class="hint" style="margin:0">Select from your saved brand kits with predefined colours, fonts and visual guidelines.</p>
            <p class="hint" style="margin:8px 0 0">Perfect for established brands</p>
            <div class="eyebrow" style="margin:16px 0 8px">Recent brand kits</div>
            <div class="grid" style="gap:10px;grid-template-columns:repeat(2,minmax(0,1fr))" id="brand-grid">
              ${
                state.brands
                  .slice(0, 4)
                  .map((b) => {
                    const on = draft.brandId === b.id;
                    return `<button class="brand-pick ${on ? "on" : ""}" data-brand-id="${b.id}">
                      <div class="bp-top"><span>${esc(b.name)}</span><span class="hint">${when(b.createdAt)}</span></div>
                      <div class="swatches">${
                        (b.colors || [])
                          .slice(0, 6)
                          .map((c) => `<span class="swatch" style="width:20px;height:20px;border-radius:6px;background:${esc(c)}"></span>`)
                          .join("") || '<span class="hint">No colours yet</span>'
                      }</div>
                      ${b.knowledge && b.knowledge.trim() ? "" : '<span class="chip chip-amber" style="font-size:10.5px;padding:2px 7px">Incomplete · needs knowledge doc</span>'}
                      <div class="bp-meta"><span data-icon="file"></span>${docsFor(b)}</div>
                    </button>`;
                  })
                  .join("") || '<div class="hint" style="grid-column:1/-1;padding:10px 0">No saved kits yet — create one on the left.</div>'
              }
            </div>
            <button class="btn btn-outline btn-block" id="brand-browse" style="margin-top:12px">Browse all brand kits</button>
            ${selected ? `<div class="banner banner-info" style="margin-top:12px">Using <strong>${esc(selected.name)}</strong> for this campaign.</div>` : ""}
          </div>
        </div>
      </div>`;

    body.querySelector("#brand-grid").addEventListener("click", (event) => {
      const card = event.target.closest("[data-brand-id]");
      if (!card) return;
      draft.brandId = card.getAttribute("data-brand-id");
      draft.brand = state.brands.find((b) => b.id === draft.brandId) || null;
      save();
      paint();
    });

    body.querySelector("#brand-browse").addEventListener("click", () => {
      window.location.hash = "#/brands";
    });

    body.querySelector("#brand-create").addEventListener("click", () => {
      openBrandEditor({
        api,
        onSaved: async (saved) => {
          state.brands = await api.brands();
          draft.brandId = saved.id;
          draft.brand = saved;
          save();
          paint();
        },
      });
    });

    body.querySelector("#brand-template")?.addEventListener("click", async () => {
      let payload;
      try {
        payload = await api.brandTemplates();
      } catch {
        return toast("Templates could not be loaded", "err");
      }
      if (!payload?.templates?.length) return toast("Templates could not be loaded", "err");
      openTemplateGallery({
        templates: payload.templates,
        categories: payload.categories || [],
        onUse: (template) => {
          openBrandEditor({
            brand: templateAsBrand(template),
            api,
            template: true,
            onSaved: async (saved) => {
              state.brands = await api.brands();
              draft.brandId = saved.id;
              draft.brand = saved;
              save();
              paint();
            },
          });
        },
      });
    });
    hydrateIcons(body);
  }

  /* ------------------------------------------------------------------ step 3 */

  function paintFunnel(body) {
    const design = draft.settings.funnelDesign || (draft.settings.funnelDesign = { colors: "template", closeness: "layout", images: "royalty" });
    const primary = draft.selections.funnels[0];
    const tpl = primary ? state.catalog.funnels.find((f) => f.slug === primary.slug) : null;

    body.innerHTML = `
      <div class="card card-pad">
        <div class="pick-hero" style="margin-bottom:16px">
          <span class="avatar lg" style="background:linear-gradient(135deg,#6d28d9,#a855f7)">FD</span>
          <div><h1 style="font-size:22px">Funnel Design</h1><p>Start from a proven structure. We write your words into it and build every page as an HTML deliverable.</p></div>
        </div>

        <div class="eyebrow">Pick a template</div>
        <p class="hint" style="margin:4px 0 12px">${tpl ? esc(tpl.name) + " funnel · " + primary.pages.length + " pages" : "No funnel selected — this step is optional."}</p>
        <div class="grid grid-3" id="tpl-grid">
          ${
            draft.selections.funnels.length
              ? draft.selections.funnels
                  .map((sel, i) => {
                    const t = state.catalog.funnels.find((f) => f.slug === sel.slug);
                    if (!t) return "";
                    const active = i === 0;
                    return `<button class="tile ${active ? "selected" : ""}" data-tpl="${t.slug}" style="padding:10px">
                      <div class="tile-art" style="background:${gradient(i)};height:120px;align-items:flex-start;padding:12px;justify-content:flex-start;flex-direction:column;gap:5px">
                        <div style="background:rgba(255,255,255,.86);height:9px;width:52%;border-radius:3px"></div>
                        <div style="background:rgba(255,255,255,.6);height:6px;width:72%;border-radius:3px"></div>
                        <div style="background:rgba(255,255,255,.4);height:6px;width:44%;border-radius:3px"></div>
                        <div style="margin-top:auto;background:#fff;color:#2b1a5e;border-radius:5px;padding:4px 7px;font-size:9px;font-weight:700">Get started</div>
                      </div>
                      <div class="tile-title">${esc(t.name)}</div>
                      <div class="tile-count">${sel.pages.length} pages · ${esc(sel.pages[0] || "")}</div>
                    </button>`;
                  })
                  .join("")
              : `<div class="empty" style="grid-column:1/-1"><p>Choose a funnel on the <strong>Tasks</strong> step to design around it.</p></div>`
          }
          <div class="card card-pad" style="display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;border-style:dashed">
            <div class="hint">Want something else?</div>
            <button class="btn btn-outline btn-sm" style="margin-top:8px" data-back-tasks>← Add another funnel</button>
          </div>
        </div>

        <hr style="border:0;border-top:1px solid var(--line);margin:24px 0" />
        <div class="eyebrow">Colours</div>
        <div class="grid grid-3" style="margin:10px 0 22px">${choice(
          "colors",
          [
            { id: "template", title: "Keep the template's colours", body: "Pages look just like the preview.", ico: "palette" },
            { id: "accents", title: "Add hints of my brand", body: "Template look, your accents on buttons and highlights.", ico: "sparkle" },
            { id: "brand", title: "Use my brand's colours and fonts", body: "Template layout, dressed in your brand kit.", ico: "check" },
          ],
          design.colors
        )}</div>

        <div class="eyebrow">How closely to follow the template</div>
        <div class="grid grid-2" style="margin:10px 0 22px">${choice(
          "closeness",
          [
            { id: "layout", title: "Keep the layout, rewrite the words", body: "Every section stays where it is. We write your offer into it.", ico: "file", chip: "Recommended" },
            { id: "guide", title: "Use it as a guide", body: "Sections may be moved, added or dropped; copy can run longer.", ico: "wand", chip: "Advanced" },
          ],
          design.closeness
        )}</div>

        <div class="eyebrow">Images</div>
        <div class="grid grid-3" style="margin-top:10px">${choice(
          "images",
          [
            { id: "template", title: "Keep the template's images", body: "Use the photos that come with the template.", ico: "file" },
            { id: "royalty", title: "Swap in royalty-free photos", body: "We pick photos that fit your offer.", ico: "download" },
            { id: "ai", title: "Have AI create them", body: "Custom image prompts for your brand and offer.", ico: "sparkle" },
          ],
          design.images
        )}</div>
      </div>`;

    body.querySelectorAll("[data-choice-group]").forEach((group) => {
      group.addEventListener("click", (event) => {
        const button = event.target.closest("[data-choice]");
        if (!button) return;
        const key = group.getAttribute("data-choice-group");
        draft.settings.funnelDesign[key] = button.getAttribute("data-choice");
        group.querySelectorAll("[data-choice]").forEach((b) => b.classList.toggle("selected", b === button));
        save();
      });
    });
    body.querySelector("[data-back-tasks]")?.addEventListener("click", () => {
      step = 0;
      tab = "funnels";
      paint();
    });
    body.querySelector("#tpl-grid")?.addEventListener("click", (event) => {
      const tile = event.target.closest("[data-tpl]");
      if (!tile) return;
      const slug = tile.getAttribute("data-tpl");
      draft.selections.funnels = [
        ...draft.selections.funnels.filter((f) => f.slug === slug),
        ...draft.selections.funnels.filter((f) => f.slug !== slug),
      ];
      save();
      paint();
    });
    hydrateIcons(body);
  }

  function choice(key, options, current) {
    return `<div class="grid" style="display:contents" data-choice-group="${key}">${options
      .map(
        (opt) => `<button class="tile ${current === opt.id ? "selected" : ""}" data-choice="${opt.id}" style="padding:14px">
          <div class="row" style="align-items:flex-start">
            <span class="avatar sm" style="background:${current === opt.id ? "var(--grad)" : "#efecf9"};color:${current === opt.id ? "#fff" : "var(--brand)"}">${opt.ico === "check" ? "✓" : ""}</span>
            ${opt.chip ? `<span class="chip chip-amber" style="margin-left:auto">${opt.chip}</span>` : ""}
          </div>
          <div class="tile-title">${esc(opt.title)}</div>
          <div class="tile-sub">${esc(opt.body)}</div>
        </button>`
      )
      .join("")}</div>`;
  }

  /* ------------------------------------------------------------------ step 4 */

  function paintDetails(body) {
    const b = draft.brief;
    body.innerHTML = `
      <div class="card card-pad">
        <div class="pick-hero" style="margin-bottom:18px">
          <span class="avatar lg" style="background:linear-gradient(135deg,#0ea5e9,#22d3ee)">DT</span>
          <div><h1 style="font-size:22px">Campaign details</h1><p>The more specific this is, the less generic the work. Every specialist reads this brief.</p></div>
        </div>
        <div class="form-grid">
          <div class="field full"><label>Campaign name</label><input data-name="campaign" placeholder="e.g. Summer Product Launch, Holiday Sales Campaign…" value="${esc(draft.name)}" /></div>
          <div class="field full"><label>Campaign description</label><textarea data-brief="description" placeholder="Briefly describe what this campaign is about, its main goals and target audience…">${esc(b.description || "")}</textarea></div>
          <div class="banner banner-info full">This information personalises the marketing strategy and is used to name the campaign in the sidebar.</div>
          <div class="field full"><label>What do you sell? *</label><textarea data-brief="product" placeholder="e.g. A 12-week strength coaching program for busy fathers over 40, delivered through a private app with weekly live calls.">${esc(b.product)}</textarea></div>
          <div class="field"><label>Core offer</label><input data-brief="offer" placeholder="e.g. 12-week program + app + 12 live calls" value="${esc(b.offer)}" /></div>
          <div class="field"><label>Price / economics</label><input data-brief="price" placeholder="e.g. $1,200 one-time, target $2,400 LTV" value="${esc(b.price)}" /></div>
          <div class="field full"><label>Target audience</label><textarea data-brief="audience" placeholder="Who exactly? Age, role, pains, what they've already tried, where they hang out.">${esc(b.audience)}</textarea></div>
          <div class="field"><label>Primary goal / KPI</label><input data-brief="goal" placeholder="e.g. 40 booked calls at <$60 per call" value="${esc(b.goal)}" /></div>
          <div class="field"><label>Budget</label><input data-brief="budget" placeholder="e.g. $3,000 ad budget" value="${esc(b.budget)}" /></div>
          <div class="field"><label>Timeline</label><input data-brief="timeline" placeholder="e.g. launch in 30 days" value="${esc(b.timeline)}" /></div>
          <div class="field"><label>Brand voice</label><input data-brief="tone" placeholder="e.g. direct, warm, no hype, plain English" value="${esc(b.tone)}" /></div>
          <div class="field full"><label>Channels in play</label>
            <div class="row" id="channel-chips">
              ${["Email", "Instagram", "TikTok", "X / Twitter", "LinkedIn", "Facebook Ads", "Google Ads", "YouTube", "Blog / SEO", "Webinars", "PR", "Local"]
                .map((c) => `<button class="chip ${b.channels.includes(c) ? "" : "chip-quiet"}" data-channel="${esc(c)}">${esc(c)}</button>`)
                .join("")}
            </div>
          </div>
          <div class="field full"><label>Differentiators & proof</label><textarea data-brief="differentiators" placeholder="Why you, not the alternative? Results, credentials, guarantees, testimonials.">${esc(b.differentiators)}</textarea></div>
          <div class="field full"><label>Anything else the team must know</label><textarea data-brief="notes" placeholder="Constraints, things to avoid, brand rules, past campaigns that worked.">${esc(b.notes)}</textarea></div>
        </div>
      </div>`;

    body.querySelectorAll("[data-name]").forEach((input) => {
      input.addEventListener("input", () => {
        draft.name = input.value;
        save();
      });
    });
    body.querySelectorAll("[data-brief]").forEach((input) => {
      input.addEventListener("input", () => {
        draft.brief[input.getAttribute("data-brief")] = input.value;
        save();
      });
    });
    body.querySelector("#channel-chips").addEventListener("click", (event) => {
      const chip = event.target.closest("[data-channel]");
      if (!chip) return;
      const name = chip.getAttribute("data-channel");
      if (draft.brief.channels.includes(name)) {
        draft.brief.channels = draft.brief.channels.filter((c) => c !== name);
        chip.classList.add("chip-quiet");
      } else {
        draft.brief.channels.push(name);
        chip.classList.remove("chip-quiet");
      }
      save();
    });
    hydrateIcons(body);
  }

  /* ------------------------------------------------------------------ step 5 */

  function paintSettings(body) {
    const s = draft.settings;
    const b = draft.brief;
    const models = Array.isArray(state.health?.models) ? state.health.models : [];
    const doc = b.contextDoc;
    body.innerHTML = `
      <div class="stack">
        <div class="card card-pad">
          <div class="pick-hero" style="margin-bottom:18px">
            <span class="avatar lg" style="background:linear-gradient(135deg,#7c3aed,#a855f7)">⚙</span>
            <div><h1 style="font-size:22px">Campaign goals &amp; settings</h1><p>Tell the team anything they should know, and set the language and tone.</p></div>
          </div>

          <div class="field">
            <label>Campaign instructions</label>
            <textarea id="campaign-instructions" style="min-height:130px" placeholder="• Who is your target audience for this campaign?&#10;• What's the purpose or goal of this campaign?&#10;• Any urgency or scarcity elements? (limited time, limited spots, deadline)&#10;• What's the main theme, angle or hook?&#10;• Any specific messaging or offers to highlight?">${esc(b.instructions || "")}</textarea>
            <span class="help">Every specialist reads this before writing. Use it for angles, offers, deadlines and anything to avoid.</span>
          </div>

          <div class="field" style="margin-top:16px">
            <label>Context document</label>
            <input type="file" id="ctx-file" accept=".txt,.md,.markdown,.csv,.json,.html,.htm,.xml,.yml,.yaml,.docx,text/*" hidden />
            ${
              doc
                ? `<div class="row-between" style="border:1px solid var(--line);border-radius:11px;padding:10px 12px;background:#fcfbff">
                    <div class="row" style="gap:8px;flex-wrap:nowrap;min-width:0">
                      <span data-icon="file"></span>
                      <div style="min-width:0"><div style="font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis">${esc(doc.name)}</div>
                      <div class="hint">${Number(doc.chars || 0).toLocaleString()} characters added to every prompt</div></div>
                    </div>
                    <button class="btn btn-ghost btn-sm" id="ctx-remove">Remove</button>
                  </div>`
                : `<button class="btn btn-outline btn-block" id="ctx-attach">📎 Attach context document</button>`
            }
            <span class="help">Text files (TXT, MD, CSV, JSON, HTML) and Word .docx are read locally and appended to the brief. PDFs, spreadsheets and images can't be parsed — paste their key points into Campaign instructions.</span>
          </div>

          <div class="form-grid" style="margin-top:16px">
            <div class="field"><label>Language</label><select data-brief-setting="language">${selectOptions(LANGUAGES, b.language)}</select></div>
            <div class="field"><label>Tone</label><select data-brief-setting="tonePreset">${selectOptions(TONES, b.tonePreset)}</select></div>
            <div class="field"><label>Reading level</label><select data-brief-setting="readingLevel">${selectOptions(READING_LEVELS, b.readingLevel)}</select></div>
          </div>
        </div>

        <div class="card card-pad">
          <div class="pick-hero" style="margin-bottom:18px">
            <span class="avatar lg" style="background:linear-gradient(135deg,#334155,#64748b)">⚙</span>
            <div><h1 style="font-size:22px">Run settings</h1><p>Choose the model and how the run is executed. Generation runs through OpenRouter with the model you pick.</p></div>
          </div>
          <div class="form-grid">
          <div class="field">
            <label>Model</label>
            ${models.length
              ? `<select data-setting="model">${models.map((m) => `<option ${s.model === m.name ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</select>`
              : `<input data-setting="model" value="${esc(s.model)}" />`}
            <span class="help">${models.length ? models.map((m) => m.parameterSize).filter(Boolean).join(" · ") : "Models could not be loaded — check OPENROUTER_API_KEY on the server."}</span>
          </div>
          <div class="field">
            <label>Response length (max tokens)</label>
            <input type="number" min="512" max="16000" step="256" data-setting="maxTokens" value="${s.maxTokens}" />
            <span class="help">Each specialist writes all of their files in one pass. 4096 fits most; raise it for full sales pages.</span>
          </div>
          <div class="field full">
            <label>Creativity · temperature <span id="temp-val" class="hint">${s.temperature}</span></label>
            <input type="range" min="0" max="1.2" step="0.05" data-setting="temperature" value="${s.temperature}" />
            <span class="help">0.6–0.8 is balanced for marketing copy. 0.3 for tightly factual work.</span>
          </div>
        </div>

        <div class="eyebrow" style="margin-top:22px">Execution engine</div>
        <div class="grid grid-2" style="margin-top:10px">
          <button class="tile ${s.engine === "local" ? "selected" : ""}" data-engine="local" style="padding:16px">
            <div class="tile-title">Built-in runner</div>
            <div class="tile-sub">The app calls OpenRouter directly, one specialist after another. Works immediately.</div>
          </button>
          <button class="tile ${s.engine === "n8n" ? "selected" : ""}" data-engine="n8n" style="padding:16px" ${state.health?.n8nConfigured ? "" : "disabled"}>
            <div class="tile-title">n8n workflow ${state.health?.n8nConfigured ? "" : '<span class="chip chip-amber">Not configured</span>'}</div>
            <div class="tile-sub">Hands the run to your n8n workflow, which calls OpenRouter and posts finished files back here.</div>
          </button>
        </div>
        ${state.health?.n8nConfigured ? `<div class="banner banner-info" style="margin-top:12px">Webhook: <code>${esc(state.health.n8nWebhook)}</code></div>` : `<div class="banner banner-warn" style="margin-top:12px">To use n8n: import <code>n8n/clickcampaigns-workflow.json</code>, activate it, then put its production webhook URL in <code>.env</code> as <code>N8N_WEBHOOK_URL</code> and restart.</div>`}
        </div>
      </div>`;

    body.querySelector("#campaign-instructions").addEventListener("input", (event) => {
      draft.brief.instructions = event.target.value;
      save();
    });
    body.querySelectorAll("[data-brief-setting]").forEach((select) => {
      select.addEventListener("change", () => {
        draft.brief[select.getAttribute("data-brief-setting")] = select.value;
        save();
      });
    });

    const fileInput = body.querySelector("#ctx-file");
    body.querySelector("#ctx-attach")?.addEventListener("click", () => fileInput.click());
    body.querySelector("#ctx-remove")?.addEventListener("click", () => {
      draft.brief.contextDoc = null;
      save();
      paint();
    });
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      if (file.size > 8 * 1024 * 1024) return toast("Keep the context document under 8 MB", "err");
      try {
        let text;
        if (/\.docx$/i.test(file.name)) {
          const extracted = await api.extractDoc(file.name, await fileToBase64(file));
          text = extracted.text;
          if (extracted.truncated) toast("Document trimmed to the first 60,000 characters", "");
        } else {
          text = await file.text();
          if (!text.trim() || text.includes("\u0000")) return toast("That file looks empty or binary — use TXT, MD, CSV or DOCX", "err");
        }
        draft.brief.contextDoc = { name: file.name, chars: text.length, text: text.slice(0, 60000) };
        save();
        paint();
        toast("Context document attached", "ok");
      } catch (err) {
        toast(err.message, "err");
      } finally {
        fileInput.value = "";
      }
    });

    body.querySelectorAll("[data-setting]").forEach((input) => {
      const key = input.getAttribute("data-setting");
      const handler = () => {
        const value = key === "temperature" || key === "maxTokens" ? Number(input.value) : input.value;
        draft.settings[key] = value;
        if (key === "temperature") body.querySelector("#temp-val").textContent = value;
        save();
      };
      input.addEventListener("input", handler);
      input.addEventListener("change", handler);
    });
    body.querySelectorAll("[data-engine]").forEach((button) => {
      button.addEventListener("click", () => {
        if (button.disabled) return;
        draft.settings.engine = button.getAttribute("data-engine");
        body.querySelectorAll("[data-engine]").forEach((b) => b.classList.toggle("selected", b === button));
        save();
      });
    });
  }

  /* ------------------------------------------------------------------ step 6 */

  function paintCustomize(body) {
    const roster = derivedRoster();
    const all = [...state.agents]
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))
      .map((a) => a.slug);
    body.innerHTML = `
      <div class="card card-pad">
        <div class="row-between" style="margin-bottom:6px">
          <div>
            <h1 style="margin:0;font-size:22px">Your specialists</h1>
            <p class="hint" style="margin:4px 0 0">${roster.length} chosen from your selections. Add or remove anyone, and leave a direct instruction for any specialist. Every specialist lists what they are best used to write. Profile collections are available below for individual selection; Book Studio uses author profiles as craft references.</p>
          </div>
          <div class="row">
            <button class="btn btn-outline btn-sm" id="sel-all">Select all</button>
            <button class="btn btn-ghost btn-sm" id="sel-none">Reset</button>
          </div>
        </div>
        <div class="stack" style="margin-top:14px">
          ${all
            .map((slug) => {
              const agent = agentFor(slug);
              const included = roster.includes(slug);
              const full = state.agents.find((a) => a.slug === slug);
              return `<div class="card card-pad" style="box-shadow:none;padding:14px 16px;border-color:${included ? "#d9ccf7" : "var(--line)"}">
                <div class="row" style="gap:12px;align-items:flex-start">
                  ${avatar(agent)}
                  <div style="flex:1;min-width:0">
                    <div class="row" style="gap:8px">
                      <strong>${esc(agent.name)}</strong>
                      <span class="hint">${esc(agent.role)}</span>
                      ${slug === "alex" ? '<span class="chip">Always on</span>' : ""}
                    </div>
                    <div class="hint" style="font-size:11.8px;margin-top:3px">
                      <strong>Best for:</strong> ${esc(
                        agent.bestFor ||
                          (full?.deliverables || []).map((d) => d.label).filter(Boolean).slice(0, 2).join(" · ") ||
                          "Campaign content in this specialty"
                      )}
                    </div>
                    <div class="hint" style="font-size:11px;margin-top:2px">${esc((full?.deliverables || []).map((d) => d.file).join(", "))}</div>
                  </div>
                  <label class="checkbox ${included ? "on" : ""}" data-include="${slug}" style="cursor:pointer">${included ? "✓" : ""}</label>
                </div>
                <details style="margin-top:10px">
                  <summary>Direct instruction for ${esc(agent.name)}</summary>
                  <textarea data-note="${slug}" placeholder="e.g. Keep it under 400 words. Mention the 30-day guarantee. Never use the word 'unlock'." style="margin-top:8px">${esc(draft.agentNotes[slug] || "")}</textarea>
                </details>
              </div>`;
            })
            .join("")}
        </div>
      </div>`;

    body.querySelectorAll("[data-include]").forEach((box) => {
      box.addEventListener("click", () => {
        const slug = box.getAttribute("data-include");
        if (slug === "alex") return toast("Alex coordinates every campaign and always runs.", "");
        if (derivedRoster().includes(slug)) {
          draft.extra = (draft.extra || []).filter((s) => s !== slug);
          if (!draft.excluded.includes(slug)) draft.excluded.push(slug);
        } else {
          draft.excluded = draft.excluded.filter((s) => s !== slug);
          if (!proposedRoster().includes(slug)) draft.extra = [...new Set([...(draft.extra || []), slug])];
        }
        save();
        paint();
      });
    });
    body.querySelectorAll("[data-note]").forEach((textarea) => {
      textarea.addEventListener("input", () => {
        draft.agentNotes[textarea.getAttribute("data-note")] = textarea.value;
        save();
      });
    });
    body.querySelector("#sel-all").addEventListener("click", () => {
      draft.excluded = [];
      draft.extra = marketing.filter((s) => !proposedRoster().includes(s));
      save();
      paint();
    });
    body.querySelector("#sel-none").addEventListener("click", () => {
      draft.excluded = all.filter((s) => s !== "alex");
      draft.extra = [];
      save();
      paint();
    });
  }

  /* ------------------------------------------------------------------ step 7 */

  function paintReview(body) {
    const roster = derivedRoster();
    const brand = state.brands.find((b) => b.id === draft.brandId);
    const defaultName = draft.brief.product
      ? `${draft.brief.product.split(/[.,\n]/)[0].slice(0, 48)}${draft.selections.funnels[0] ? " · " + (state.catalog.funnels.find((f) => f.slug === draft.selections.funnels[0].slug)?.name || "") : ""}`
      : "New campaign";

    body.innerHTML = `
      <div class="card card-pad">
        <h1 style="margin:0 0 4px;font-size:22px">Review & launch</h1>
        <p class="hint" style="margin:0 0 16px">${roster.length} specialists will work in sequence. Alex plans first so everyone else works from the same strategy.</p>
        <div class="field" style="margin-bottom:18px">
          <label>Campaign name</label>
          <input id="review-name" value="${esc(draft.name || defaultName)}" placeholder="Name this campaign" />
        </div>
        <div class="grid grid-2">
          <div class="card card-pad" style="box-shadow:none">
            <div class="eyebrow">Brief</div>
            <dl class="kv" style="margin:10px 0 0">
              <dt>Product</dt><dd>${esc(draft.brief.product || "—")}</dd>
              <dt>Offer</dt><dd>${esc(draft.brief.offer || "—")}</dd>
              <dt>Audience</dt><dd>${esc(draft.brief.audience || "—")}</dd>
              <dt>Goal</dt><dd>${esc(draft.brief.goal || "—")}</dd>
              <dt>Budget</dt><dd>${esc(draft.brief.budget || "—")}</dd>
              <dt>Timeline</dt><dd>${esc(draft.brief.timeline || "—")}</dd>
              <dt>Language</dt><dd>${esc(draft.brief.language || "English (US)")}</dd>
              <dt>Tone</dt><dd>${esc(draft.brief.tonePreset || "Match the brief")}</dd>
              <dt>Reading level</dt><dd>${esc(draft.brief.readingLevel || "Default")}</dd>
              <dt>Context doc</dt><dd>${draft.brief.contextDoc ? esc(draft.brief.contextDoc.name) : "—"}</dd>
              <dt>Channels</dt><dd>${esc(draft.brief.channels.join(", ") || "—")}</dd>
            </dl>
          </div>
          <div class="card card-pad" style="box-shadow:none">
            <div class="eyebrow">Build</div>
            <dl class="kv" style="margin:10px 0 0">
              <dt>Brand kit</dt><dd>${brand ? esc(brand.name) + ` <span class="swatches" style="display:inline-flex;vertical-align:middle;margin-left:6px">${brand.colors.map((c) => `<span class="swatch" style="width:14px;height:14px;border-radius:4px;background:${esc(c)}"></span>`).join("")}</span>` : "None"}</dd>
              <dt>Funnels</dt><dd>${draft.selections.funnels.map((f) => esc(state.catalog.funnels.find((t) => t.slug === f.slug)?.name || f.slug) + ` <span class="hint">(${f.pages.length} pages)</span>`).join("<br>") || "—"}</dd>
              <dt>Tasks</dt><dd>${draft.selections.tasks.map((t) => {
                const cat = state.catalog.tasks.find((c) => c.slug === t.category);
                return esc(cat?.options.find((o) => o.id === t.option)?.name || t.option);
              }).join(", ") || "—"}</dd>
              <dt>Engine</dt><dd>${draft.settings.engine === "n8n" ? "n8n workflow" : "Built-in runner"} · ${esc(draft.settings.model)}</dd>
            </dl>
          </div>
        </div>
        <div style="margin-top:18px">
          <div class="eyebrow">Team</div>
          <div class="row" style="margin-top:8px">${roster.map((slug) => `${avatar(agentFor(slug), "sm")}`).join("")}
            <span class="hint">${roster.map((s) => agentFor(s).name).join(", ")}</span></div>
        </div>
        <div class="card card-pad" id="review-preflight" style="margin-top:18px;box-shadow:none">
          <div class="row-between">
            <div class="eyebrow">Preflight</div>
            <span class="hint">Checking prompts and selections…</span>
          </div>
        </div>
        <div class="banner banner-info" style="margin-top:18px">
          Files land in <code>outputs/&lt;campaign&gt;/</code> as markdown, HTML, CSS, CSV, JSON and text. You can watch every specialist work on the campaign screen.
        </div>
      </div>`;

    body.querySelector("#review-name").addEventListener("input", (event) => {
      draft.name = event.target.value;
      save();
    });

    const preflightEl = body.querySelector("#review-preflight");
    preflightBlocking = [];
    api
      .preflight({
        brief: draft.brief,
        brand: state.brands.find((b) => b.id === draft.brandId) || null,
        selections: draft.selections,
        agents: derivedRoster(),
        settings: draft.settings,
      })
      .then((result) => {
        if (!preflightEl.isConnected) return;
        const checks = result.checks || [];
        const summary = result.summary || { errors: 0, warnings: 0, info: 0 };
        preflightBlocking = result.blocking || [];
        preflightEl.innerHTML = `
          <div class="row-between" style="margin-bottom:10px">
            <div class="eyebrow">Preflight</div>
            <span class="hint">${summary.errors} error${summary.errors === 1 ? "" : "s"} · ${summary.warnings} warning${
              summary.warnings === 1 ? "" : "s"
            }</span>
          </div>
          <div class="stack" style="gap:8px">
            ${
              checks
                .map(
                  (check) => `<div class="preflight-row ${esc(check.level)}">
                    <span class="preflight-dot"></span>
                    <div><strong>${esc(check.title)}</strong><div class="hint">${esc(check.detail)}</div></div>
                  </div>`
                )
                .join("") || '<p class="hint" style="margin:0">Nothing to flag.</p>'
            }
          </div>`;
        if (preflightBlocking.length) {
          const launchButton = view.querySelector("#wiz-next");
          launchButton.disabled = true;
          launchButton.title = `Fix first: ${preflightBlocking.join(" · ")}`;
          toast(`Preflight found ${preflightBlocking.length} ${preflightBlocking.length === 1 ? "error" : "errors"} — fix them before launching`, "err");
        }
      })
      .catch(() => {
        if (preflightEl.isConnected) {
          preflightEl.innerHTML = `<div class="eyebrow">Preflight</div><p class="hint" style="margin:6px 0 0">Could not run the checks. You can still launch.</p>`;
        }
      });
    hydrateIcons(body);
  }

  /* ----------------------------------------------------------------- launch */

  async function launch() {
    const button = view.querySelector("#wiz-next");
    button.disabled = true;
    button.textContent = "Creating…";
    try {
      const brand = state.brands.find((b) => b.id === draft.brandId) || null;
      const roster = derivedRoster();
      const campaign = await api.createCampaign({
        name: draft.name || "New campaign",
        brief: draft.brief,
        brand,
        brandId: draft.brandId,
        selections: draft.selections,
        agentNotes: draft.agentNotes,
        agents: roster,
        settings: draft.settings,
      });
      localStorage.removeItem(DRAFT_KEY);
      await api.run(campaign.id, draft.settings.engine);
      toast("Campaign launched — the team is working", "ok");
      window.location.hash = `#/campaign/${campaign.id}`;
    } catch (err) {
      toast(err.message, "err");
      button.disabled = false;
      button.textContent = "Launch campaign →";
    }
  }

  paint();
}

function iconFor(tab, i) {
  const shapes = [
    '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 9h18M7 13h5"/></svg>',
    '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"><path d="M12 3l2.6 6.4 6.4 2.6-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6z"/></svg>',
    '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 9h8M8 13h5"/></svg>',
  ];
  return shapes[i % shapes.length];
}
