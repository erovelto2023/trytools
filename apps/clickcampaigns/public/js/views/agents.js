import { esc, avatar, hydrateIcons, openModal, confirmDialog, toast } from "../ui.js";

const FORMATS = ["md", "txt", "csv", "json", "html", "css"];

const devRow = (deliverable = {}) => `<div class="dev-row" data-dev-row>
  <input data-dev-file placeholder="filename.md" value="${esc(deliverable.file || "")}" />
  <select data-dev-ext>${FORMATS.map((f) => `<option ${f === (deliverable.ext || "md") ? "selected" : ""}>${f}</option>`).join("")}</select>
  <input data-dev-label placeholder="What it is" value="${esc(deliverable.label || "")}" />
  <button type="button" class="icon-btn" data-dev-remove title="Remove">✕</button>
</div>`;

export default async function render(view, ctx) {
  const { state, api } = ctx;
  const profileGroups = ["Author Profiles", "Marketer Profiles", "Product Profiles"];
  const groupsFor = (marker) =>
    [...new Set(
      state.agents
        .filter((agent) => (agent.categories || []).includes(marker))
        .map((agent) => agent.categories[0])
        .filter((category) => category && category !== marker)
    )].sort((a, b) => a.localeCompare(b));
  const authorCategories = groupsFor("Author Profiles");
  const marketerCategories = groupsFor("Marketer Profiles");
  const productCategories = groupsFor("Product Profiles");
  const profileCategoryNames = new Set([
    ...profileGroups,
    ...authorCategories,
    ...marketerCategories,
    ...productCategories,
  ]);
  const builtInCategories = [...new Set(state.agents.flatMap((agent) => agent.categories || []))]
    .filter((category) => !profileCategoryNames.has(category))
    .sort((a, b) => a.localeCompare(b));
  const categoryGroup = (label, categories) =>
    categories.length
      ? `<optgroup label="${esc(label)}">${categories
          .map((category) => `<option value="${esc(category)}">${esc(category)}</option>`)
          .join("")}</optgroup>`
      : "";
  const categoryOptions = [
    categoryGroup("Built-in specialties", builtInCategories),
    categoryGroup("Marketing profiles", marketerCategories),
    categoryGroup("Product & UX profiles", productCategories),
    categoryGroup("Author shelves", authorCategories),
    categoryGroup("Profile collections", profileGroups.filter((category) => state.agents.some((agent) => agent.categories.includes(category)))),
  ].join("");
  const reload = async () => {
    await ctx.refresh?.();
    await render(view, ctx);
  };

  view.innerHTML = `
    <div class="page-head">
      <div>
        <div class="eyebrow">The team</div>
        <h1>Specialists</h1>
        <p>Every specialist has a name, a background and a working method. Clone any of them to build your own, or add a completely new one — the campaign manager routes work to whoever fits.</p>
      </div>
      <div class="row">
        <button class="btn btn-outline" id="new-agent">New specialist</button>
        <a class="btn btn-primary" href="#/new">New campaign →</a>
      </div>
    </div>

    <div class="card agent-toolbar">
      <div class="field agent-toolbar-field">
        <label for="cat-filter">Category</label>
        <select id="cat-filter">
          <option value="">All ${state.agents.length} specialists</option>
          ${categoryOptions}
        </select>
      </div>
      <div class="field agent-toolbar-field">
        <label for="agent-sort">Sort</label>
        <select id="agent-sort">
          <option value="az">A–Z</option>
          <option value="category">Category, then A–Z</option>
        </select>
      </div>
      <div class="field agent-search-field">
        <label for="agent-search">Search</label>
        <input type="search" id="agent-search" placeholder="Names, skills, best-for…" />
      </div>
      <div class="agent-result-count" id="agent-count"></div>
    </div>

    <div id="agent-results"></div>
  `;

  const results = view.querySelector("#agent-results");
  const countNode = view.querySelector("#agent-count");
  let activeCat = "";
  let query = "";
  let sortMode = "az";

  const card = (a) => `<article class="card agent-card" data-agent="${a.slug}">
    <div class="row-between">
      ${avatar(a, "lg")}
      ${a.custom ? '<span class="chip chip-amber">Custom</span>' : `<span class="chip chip-quiet">${esc(a.categories[0] || "")}</span>`}
    </div>
    <div>
      <h3>${esc(a.name)}</h3>
      <div class="role">${esc(a.role)}</div>
    </div>
    <p class="agent-best"><strong>Best for</strong> ${esc(a.bestFor || "Campaign content in this specialty")}</p>
    <div class="row" style="gap:5px">${a.categories.slice(0, 3).map((c) => `<span class="chip chip-quiet" style="font-size:10.5px">${esc(c)}</span>`).join("")}</div>
  </article>`;

  const paint = () => {
    const q = query.toLowerCase();
    const matching = state.agents
      .filter((a) => {
        const catOk = !activeCat || a.categories.includes(activeCat);
        const textOk =
          !q ||
          `${a.name} ${a.role} ${a.goal} ${a.bestFor || ""} ${a.categories.join(" ")}`
            .toLowerCase()
            .includes(q);
        return catOk && textOk;
      })
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

    countNode.textContent = `${matching.length} of ${state.agents.length} specialists`;

    if (!matching.length) {
      results.innerHTML = `<div class="empty">No specialist matches that search.</div>`;
      hydrateIcons(results);
      return;
    }

    if (sortMode === "category") {
      const groups = new Map();
      for (const agent of matching) {
        const category = agent.categories?.[0] || "Other";
        if (!groups.has(category)) groups.set(category, []);
        groups.get(category).push(agent);
      }
      results.innerHTML = [...groups.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(
          ([category, list]) => `<section class="agent-group">
            <div class="agent-group-head">
              <h2>${esc(category)}</h2>
              <span>${list.length}</span>
            </div>
            <div class="grid grid-4">${list.map(card).join("")}</div>
          </section>`
        )
        .join("");
    } else {
      results.innerHTML = `<div class="grid grid-4">${matching.map(card).join("")}</div>`;
    }
    hydrateIcons(results);
  };

  paint();

  view.querySelector("#new-agent").addEventListener("click", () => openEditor(null, { api, reload }));
  view.querySelector("#cat-filter").addEventListener("change", (event) => {
    activeCat = event.target.value;
    paint();
  });
  view.querySelector("#agent-sort").addEventListener("change", (event) => {
    sortMode = event.target.value;
    paint();
  });
  view.querySelector("#agent-search").addEventListener("input", (event) => {
    query = event.target.value;
    paint();
  });

  results.addEventListener("click", (event) => {
    const selected = event.target.closest("[data-agent]");
    if (!selected) return;
    const agent = state.agents.find((a) => a.slug === selected.getAttribute("data-agent"));
    if (agent) showAgent(agent, { api, reload });
  });
}

function showAgent(agent, { api, reload }) {
  const body = `
    <div class="row" style="gap:14px;align-items:flex-start">
      ${avatar(agent, "lg")}
      <div>
        <h3 style="margin:0;font-size:18px">${esc(agent.name)} ${agent.custom ? '<span class="chip chip-amber" style="font-size:10px">Custom</span>' : ""}</h3>
        <div class="hint">${esc(agent.role)}${agent.clonedFrom ? ` · based on ${esc(agent.clonedFrom)}` : ""}</div>
        <div class="row" style="margin-top:6px">${agent.categories.map((c) => `<span class="chip">${esc(c)}</span>`).join("")}</div>
      </div>
    </div>
    <div class="stack" style="margin-top:18px">
      <div><div class="eyebrow">Best for</div><p style="margin:4px 0 0;color:var(--ink-soft)">${esc(agent.bestFor || "Campaign content in this specialty")}</p></div>
      <div><div class="eyebrow">Goal</div><p style="margin:4px 0 0;color:var(--ink-soft)">${esc(agent.goal)}</p></div>
      <div><div class="eyebrow">Background</div><p style="margin:4px 0 0;color:var(--ink-soft)">${esc(agent.background)}</p></div>
      <div><div class="eyebrow">How they work</div>
        <ul style="margin:6px 0 0;padding-left:20px;color:var(--ink-soft)">${agent.method.map((m) => `<li style="margin-bottom:5px">${esc(m)}</li>`).join("")}</ul>
      </div>
      <div><div class="eyebrow">Deliverables on a campaign</div>
        <div class="row" style="margin-top:8px">${agent.deliverables.map((d) => `<span class="file-pill">${esc(d.file)}</span>`).join("")}</div>
      </div>
    </div>`;

  const footer = document.createElement("div");
  footer.className = "row";
  footer.innerHTML = `<button class="btn btn-ghost" data-close-modal>Close</button>
    <button class="btn btn-outline" data-duplicate>Duplicate & edit</button>
    ${agent.custom ? `<button class="btn btn-outline" data-edit>Edit</button><button class="btn btn-ghost" data-delete>Delete</button>` : ""}
    <a class="btn btn-primary" href="#/new?mode=single" data-brief>Brief ${esc(agent.name)} →</a>`;
  const modal = openModal({ title: agent.name, subtitle: agent.role, body, footer, wide: true });

  footer.querySelector("[data-close-modal]").addEventListener("click", () => modal.close());
  footer.querySelector("[data-brief]").addEventListener("click", () => modal.close());
  footer.querySelector("[data-duplicate]").addEventListener("click", () => {
    modal.close();
    openEditor(agent, { api, reload, clone: true });
  });
  footer.querySelector("[data-edit]")?.addEventListener("click", () => {
    modal.close();
    openEditor(agent, { api, reload });
  });
  footer.querySelector("[data-delete]")?.addEventListener("click", async () => {
    const ok = await confirmDialog({
      title: `Delete ${agent.name}?`,
      message: "The specialist and their prompt overrides are removed. Campaigns already run keep their files; future runs will not include them.",
      confirmLabel: "Delete specialist",
    });
    if (!ok) return;
    try {
      await api.deleteAgent(agent.slug);
      modal.close();
      toast(`${agent.name} deleted`, "ok");
      await reload();
    } catch (err) {
      toast(err.message, "err");
    }
  });
  hydrateIcons(document);
}

function openEditor(source, { api, reload, clone = false }) {
  const editingCustom = Boolean(source?.custom);
  const seed = source
    ? {
        ...source,
        name: clone ? `${source.name} copy` : source.name,
        method: (source.method || []).join("\n"),
        categories: (source.categories || []).join(", "),
        deliverables: source.deliverables?.length ? source.deliverables.map((d) => ({ ...d })) : [{ file: "", ext: "md", label: "" }],
      }
    : {
        name: "",
        role: "",
        goal: "",
        background: "",
        method: "",
        categories: "",
        accent: "#7b3ff2",
        deliverables: [{ file: "", ext: "md", label: "" }],
      };

  const body = document.createElement("div");
  body.innerHTML = `
    <div class="form-grid">
      <div class="field"><label>Name</label><input id="ag-name" maxlength="60" value="${esc(seed.name)}" placeholder="e.g. Dana" /></div>
      <div class="field"><label>Role</label><input id="ag-role" maxlength="90" value="${esc(seed.role)}" placeholder="e.g. Pricing Strategist" /></div>
      <div class="field"><label>Accent colour</label><input id="ag-accent" type="color" value="${esc(seed.accent || "#7b3ff2")}" style="padding:4px;height:40px" /></div>
      <div class="field"><label>Categories</label><input id="ag-categories" value="${esc(seed.categories)}" placeholder="Strategy, Pricing" /></div>
      <div class="field full"><label>Goal</label><textarea id="ag-goal" placeholder="What is this specialist hired to achieve?">${esc(seed.goal)}</textarea></div>
      <div class="field full"><label>Background</label><textarea id="ag-background" placeholder="Experience and credibility the model should write from.">${esc(seed.background)}</textarea></div>
      <div class="field full"><label>Working method</label><textarea id="ag-method" style="min-height:110px" placeholder="One instruction per line.">${esc(seed.method)}</textarea>
        <span class="help">One step per line. These become the specialist's standing method.</span></div>
      <div class="field full">
        <label>Deliverable files</label>
        <div id="ag-files">${seed.deliverables.map(devRow).join("")}</div>
        <div class="row" style="margin-top:6px">
          <button type="button" class="btn btn-ghost btn-sm" id="ag-add-file">+ Add file</button>
          <span class="help">Up to 4 files. Keep the extension — html/css/json/csv are previewed differently.</span>
        </div>
      </div>
    </div>`;

  const footer = document.createElement("div");
  footer.className = "row";
  footer.innerHTML = `<button class="btn btn-ghost" data-cancel>Cancel</button>
    <button class="btn btn-primary" data-save>${editingCustom ? "Save specialist" : clone || source ? "Create duplicate" : "Create specialist"}</button>`;
  const modal = openModal({
    title: editingCustom ? `Edit ${source.name}` : source ? `Duplicate ${source.name}` : "New specialist",
    subtitle: editingCustom ? "Changes apply to every campaign that uses them." : "Copy what works, then adjust the brief and files.",
    body,
    footer,
    wide: true,
  });

  const fileList = body.querySelector("#ag-files");
  fileList.addEventListener("click", (event) => {
    const remove = event.target.closest("[data-dev-remove]");
    if (!remove || fileList.querySelectorAll("[data-dev-row]").length === 1) return;
    remove.closest("[data-dev-row]").remove();
  });
  body.querySelector("#ag-add-file").addEventListener("click", () => {
    if (fileList.querySelectorAll("[data-dev-row]").length >= 4) return toast("Four deliverable files is the maximum", "");
    fileList.insertAdjacentHTML("beforeend", devRow());
  });

  footer.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
  footer.querySelector("[data-save]").addEventListener("click", async () => {
    const deliverables = [...fileList.querySelectorAll("[data-dev-row]")]
      .map((row) => ({
        file: row.querySelector("[data-dev-file]").value.trim(),
        ext: row.querySelector("[data-dev-ext]").value,
        label: row.querySelector("[data-dev-label]").value.trim(),
      }))
      .filter((row) => row.file);
    const payload = {
      name: body.querySelector("#ag-name").value.trim(),
      role: body.querySelector("#ag-role").value.trim(),
      accent: body.querySelector("#ag-accent").value,
      categories: body.querySelector("#ag-categories").value,
      goal: body.querySelector("#ag-goal").value.trim(),
      background: body.querySelector("#ag-background").value.trim(),
      method: body.querySelector("#ag-method").value,
      deliverables,
    };
    if (!payload.name) return toast("Give the specialist a name", "err");
    if (!payload.goal) return toast("Describe what this specialist is for", "err");
    if (!deliverables.length) return toast("Add at least one deliverable file", "err");
    try {
      const saved = editingCustom
        ? await api.updateAgent(source.slug, payload)
        : await api.createAgent({ ...payload, cloneOf: source?.slug || undefined });
      modal.close();
      toast(editingCustom ? `${saved.name} updated` : `${saved.name} added to the team`, "ok");
      await reload();
    } catch (err) {
      toast(err.message, "err");
    }
  });
  hydrateIcons(body);
}
