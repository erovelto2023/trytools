import { esc, hydrateIcons, openModal, toast, confirmDialog, fmtDate } from "../ui.js";

export default async function render(view, ctx) {
  const { state, api } = ctx;
  state.brands = await api.brands().catch(() => state.brands);
  const templatePayload = await api.brandTemplates().catch(() => ({ categories: [], templates: [] }));
  const templates = templatePayload.templates || [];
  const categories = templatePayload.categories || [];

  view.innerHTML = `
    <div class="page-head">
      <div>
        <div class="eyebrow">Consistency</div>
        <h1>Brand kits</h1>
        <p>Colours, fonts and voice that every specialist works from. Extract a palette straight from your logo, then reuse the kit in every campaign.</p>
      </div>
      <div class="row">
        <button class="btn btn-outline" id="browse-templates">Browse ${templates.length || ""} templates</button>
        <button class="btn btn-primary" id="new-brand">+ Create brand kit</button>
      </div>
    </div>
    <div class="grid grid-3" id="brand-grid"></div>
  `;

  const grid = view.querySelector("#brand-grid");
  const onSaved = async () => {
    state.brands = await api.brands();
    paint();
  };

  const paint = () => {
    grid.innerHTML =
      state.brands
        .map(
          (b) => `<article class="card brand-card" data-brand="${b.id}">
            <div class="logo-preview">${
              b.logo ? `<img src="${esc(b.logo)}" alt="${esc(b.name)} logo" />` : `<span class="hint">No logo yet</span>`
            }</div>
            <div class="row-between">
              <div>
                <h3 style="margin:0;font-size:14.5px">${esc(b.name)}</h3>
                <div class="hint">${esc(b.fonts?.heading || "system")} · ${fmtDate(b.createdAt)}</div>
              </div>
              <button class="icon-btn" data-del="${b.id}" title="Delete brand kit">✕</button>
            </div>
            <div class="swatches">${(b.colors || [])
              .map((c) => `<span class="swatch" style="background:${esc(c)}" title="${esc(c)}"></span>`)
              .join("") || '<span class="hint">No colours captured</span>'}</div>
            ${b.voice ? `<p class="hint" style="margin:0">${esc(b.voice).slice(0, 120)}</p>` : ""}
          </article>`
        )
        .join("") ||
      `<div class="empty" style="grid-column:1/-1"><div class="empty-art" data-icon="palette"></div><h3>No brand kits yet</h3><p>Upload a logo and we'll pull the palette out of it, or start from one of the 100 templates.</p></div>`;

    grid.querySelectorAll("[data-brand]").forEach((card) => {
      card.addEventListener("click", (event) => {
        if (event.target.closest("[data-del]")) return;
        const brand = state.brands.find((b) => b.id === card.getAttribute("data-brand"));
        openBrandEditor({ brand, api, onSaved });
      });
    });
    grid.querySelectorAll("[data-del]").forEach((btn) => {
      btn.addEventListener("click", async (event) => {
        event.stopPropagation();
        const ok = await confirmDialog({ title: "Delete brand kit?", message: "Campaigns that already used it keep their saved copy." });
        if (!ok) return;
        await api.deleteBrand(btn.getAttribute("data-del"));
        state.brands = await api.brands();
        paint();
        toast("Brand kit deleted");
      });
    });
    hydrateIcons(grid);
  };
  paint();

  view.querySelector("#new-brand").addEventListener("click", () => {
    openBrandEditor({ api, onSaved });
  });

  view.querySelector("#browse-templates").addEventListener("click", () => {
    if (!templates.length) return toast("Templates could not be loaded", "err");
    openTemplateGallery({
      templates,
      categories,
      onUse: (template) => {
        openBrandEditor({ brand: templateAsBrand(template), api, template: true, onSaved });
      },
    });
  });
}

/* --------------------------------------------------------------- templates */

export function templateAsBrand(template) {
  return {
    name: template.name,
    colors: [...template.colors],
    fonts: { ...template.fonts },
    voice: `${template.vibe}. Short, specific sentences; no hype and no unverifiable claims.`,
    description: template.bestFor,
    knowledge: template.knowledge,
    logo: "",
  };
}

export function openTemplateGallery({ templates, categories, onUse }) {
  let query = "";
  let category = "All categories";
  let visible = 12;

  const body = document.createElement("div");
  body.innerHTML = `
    <div class="tpl-toolbar">
      <input type="search" id="tpl-search" placeholder="Search 100 templates…" aria-label="Search templates" />
      <select id="tpl-category" aria-label="Filter by category">
        <option>All categories</option>
        ${categories.map((c) => `<option>${esc(c)}</option>`).join("")}
      </select>
    </div>
    <div class="row-between" style="margin-bottom:10px">
      <span class="hint" id="tpl-count"></span>
      <button class="btn btn-ghost btn-sm" id="tpl-more" hidden>Show all 100</button>
    </div>
    <div class="tpl-grid" id="tpl-grid"></div>
  `;

  const footer = document.createElement("div");
  footer.innerHTML = `<button class="btn btn-ghost" data-cancel>Close</button>`;

  const modal = openModal({
    title: "Brand kit templates",
    subtitle: "100 palettes and type pairings inspired by the web's most recognisable sites. Pick one to preview.",
    body,
    footer,
    wide: true,
  });

  const list = body.querySelector("#tpl-grid");
  const count = body.querySelector("#tpl-count");
  const moreButton = body.querySelector("#tpl-more");

  const paint = () => {
    const term = query.trim().toLowerCase();
    const matches = templates.filter((t) => {
      if (category !== "All categories" && t.category !== category) return false;
      if (!term) return true;
      return [t.name, t.category, t.vibe, t.bestFor, t.fonts.heading, t.fonts.body]
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
    const filtered = term || category !== "All categories";
    const shown = filtered ? matches : matches.slice(0, visible);
    count.textContent = `${matches.length} template${matches.length === 1 ? "" : "s"}${filtered ? "" : ` · showing ${shown.length}`}`;
    moreButton.hidden = filtered || matches.length <= visible;

    list.innerHTML =
      shown
        .map(
          (t) => `<button type="button" class="tpl-card" data-tpl="${esc(t.id)}">
            <span class="tpl-bar">${[t.palette.primary, t.palette.secondary, t.palette.accent, t.palette.bg, t.palette.text]
              .map((c) => `<span style="background:${esc(c)}"></span>`)
              .join("")}</span>
            <span class="tpl-body">
              <span class="tpl-name">${esc(t.name)}</span>
              <span class="tpl-meta">${esc(t.category)}</span>
              <span class="tpl-best">${esc(t.bestFor)}</span>
              <span class="tpl-fonts">${esc(t.fonts.heading)} · ${esc(t.fonts.mono)}</span>
            </span>
          </button>`
        )
        .join("") || `<p class="hint" style="grid-column:1/-1">No templates match that search.</p>`;
  };
  paint();

  body.querySelector("#tpl-search").addEventListener("input", (event) => {
    query = event.target.value;
    visible = 12;
    paint();
  });
  body.querySelector("#tpl-category").addEventListener("change", (event) => {
    category = event.target.value;
    visible = 12;
    paint();
  });
  moreButton.addEventListener("click", () => {
    visible = templates.length;
    paint();
  });

  list.addEventListener("click", (event) => {
    const card = event.target.closest("[data-tpl]");
    if (!card) return;
    const template = templates.find((t) => t.id === card.getAttribute("data-tpl"));
    if (!template) return;
    modal.close();
    openTemplatePreview(template, onUse);
  });

  footer.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
}

function openTemplatePreview(template, onUse) {
  const roles = [
    ["Primary", template.palette.primary],
    ["Secondary", template.palette.secondary],
    ["Accent", template.palette.accent],
    ["Background", template.palette.bg],
    ["Text", template.palette.text],
  ];
  const body = document.createElement("div");
  body.className = "stack";
  body.innerHTML = `
    <div class="tpl-bar tpl-bar-lg">${roles
      .map(([, color]) => `<span style="background:${esc(color)}"></span>`)
      .join("")}</div>
    <div class="tpl-roles">
      ${roles
        .map(
          ([label, color]) =>
            `<div class="tpl-role"><i style="background:${esc(color)}"></i><span><b>${esc(label)}</b><br><code>${esc(color)}</code></span></div>`
        )
        .join("")}
    </div>
    <div class="form-grid">
      <div class="field"><label>Heading font</label><div>${esc(template.fonts.heading)}</div></div>
      <div class="field"><label>Body font</label><div>${esc(template.fonts.body)}</div></div>
      <div class="field"><label>Mono font</label><div>${esc(template.fonts.mono)}</div></div>
    </div>
    <div><div class="eyebrow">Vibe</div><p style="margin:4px 0 0">${esc(template.vibe)}</p></div>
    <div><div class="eyebrow">Best for</div><p style="margin:4px 0 0">${esc(template.bestFor)}</p></div>
    <div><div class="eyebrow">Layout &amp; detail</div><p class="hint" style="margin:4px 0 0">${esc(template.layout)}</p></div>
    <div><div class="eyebrow">Accessibility</div><p class="hint" style="margin:4px 0 0">Body text on background: ${contrastRatio(
      template.palette.text,
      template.palette.bg
    )}:1 ${contrastLabel(contrastRatio(template.palette.text, template.palette.bg))}</p></div>
    <p class="hint" style="margin:0">Applying the template creates an editable brand kit — rename it, swap colours and add your own knowledge doc.</p>
  `;

  const footer = document.createElement("div");
  footer.className = "row";
  footer.innerHTML = `<button class="btn btn-ghost" data-cancel>Cancel</button>
    <button class="btn btn-primary" data-use>Use this template</button>`;

  const modal = openModal({
    title: template.name,
    subtitle: `${template.category} · brand kit template`,
    body,
    footer,
    wide: true,
  });

  footer.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
  footer.querySelector("[data-use]").addEventListener("click", () => {
    modal.close();
    onUse(template);
  });
}

function rgb(hex) {
  const value = String(hex || "").replace("#", "");
  const full = value.length === 3 ? value.split("").map((c) => c + c).join("") : value;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
}

function contrastRatio(a, b) {
  const luminance = (hex) => {
    const [r, g, bl] = rgb(hex).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  if (!Number.isFinite(l1) || !Number.isFinite(l2)) return "n/a";
  return ((l1 + 0.05) / (l2 + 0.05)).toFixed(2);
}

function contrastLabel(ratio) {
  const value = Number(ratio);
  if (!Number.isFinite(value)) return "";
  if (value >= 7) return "(WCAG AAA)";
  if (value >= 4.5) return "(WCAG AA)";
  if (value >= 3) return "(large text only)";
  return "(below AA — darken the text before launch)";
}

/* ------------------------------------------------------------------- editor */

export function openBrandEditor({ brand, api, onSaved, template = false }) {
  const isNew = !brand?.id;
  const draft = {
    name: brand?.name || "",
    colors: [...(brand?.colors || [])],
    fonts: {
      heading: brand?.fonts?.heading || "",
      body: brand?.fonts?.body || "",
      mono: brand?.fonts?.mono || "",
    },
    voice: brand?.voice || "",
    description: brand?.description || "",
    knowledge: brand?.knowledge || "",
    logo: brand?.logo || "",
  };

  const body = document.createElement("div");
  body.className = "stack";
  body.innerHTML = `
    <div class="form-grid">
      <div class="field"><label>Brand name</label><input id="b-name" placeholder="e.g. Riverstone Coaching" value="${esc(draft.name)}" /></div>
      <div class="field"><label>Logo or brand image</label><input type="file" id="b-logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" />
        <span class="help">We sample the dominant colours locally in your browser.</span></div>
    </div>
    <div class="logo-preview" id="b-preview" style="height:110px">${draft.logo ? `<img src="${draft.logo}" alt="logo" />` : '<span class="hint">Logo preview</span>'}</div>
    <div class="field">
      <label>Palette</label>
      <div class="swatches" id="b-colors"></div>
      <div class="row" style="margin-top:8px">
        <input type="text" id="b-newcolor" placeholder="#7b3ff2" style="max-width:140px" />
        <button class="btn btn-outline btn-sm" id="b-addcolor">Add colour</button>
        <button class="btn btn-ghost btn-sm" id="b-extract">Re-extract from logo</button>
      </div>
    </div>
    <div class="form-grid">
      <div class="field"><label>Heading font</label><input id="b-heading" placeholder="e.g. Sora" value="${esc(draft.fonts.heading)}" /></div>
      <div class="field"><label>Body font</label><input id="b-body" placeholder="e.g. Inter" value="${esc(draft.fonts.body)}" /></div>
      <div class="field"><label>Mono font</label><input id="b-mono" placeholder="e.g. JetBrains Mono" value="${esc(draft.fonts.mono)}" /></div>
    </div>
    <div class="field"><label>Voice & tone</label><textarea id="b-voice" placeholder="Confident, warm, no hype. Short sentences. Speaks to busy operators.">${esc(draft.voice)}</textarea></div>
    <div class="field"><label>Offer / positioning notes</label><textarea id="b-desc" placeholder="What the brand sells, who it serves, anything specialists must respect.">${esc(draft.description)}</textarea></div>
    <div class="field"><label>Brand knowledge doc</label><textarea id="b-knowledge" style="min-height:110px" placeholder="Paste your brand guidelines, claims you can and can't make, products, pricing rules and audience notes. Specialists treat this as the source of truth.">${esc(draft.knowledge)}</textarea>
      <span class="help">Kits without a knowledge doc are marked incomplete in the campaign wizard.</span></div>
  `;

  const footer = document.createElement("div");
  footer.className = "row";
  footer.innerHTML = `<button class="btn btn-ghost" data-cancel>Cancel</button>
    <button class="btn btn-primary" data-save>${isNew ? "Save brand kit" : "Save changes"}</button>`;

  const modal = openModal({
    title: isNew
      ? template
        ? `Create a kit from ${brand.name}`
        : "Create a brand kit"
      : `Edit ${brand.name}`,
    subtitle: template
      ? "Pre-filled with the template's palette, type and guidance. Rename it so the team knows whose brand it is."
      : "Colours, fonts and voice keep every deliverable on-brand.",
    body,
    footer,
    wide: true,
  });

  const colorsEl = body.querySelector("#b-colors");
  const paintColors = () => {
    colorsEl.innerHTML =
      draft.colors
        .map(
          (c, i) =>
            `<button class="swatch" data-color="${i}" style="background:${esc(c)};width:52px;height:40px" title="${esc(c)} — click to remove"></button>`
        )
        .join("") || '<span class="hint">No colours yet — upload a logo.</span>';
  };
  paintColors();

  colorsEl.addEventListener("click", (event) => {
    const swatch = event.target.closest("[data-color]");
    if (!swatch) return;
    draft.colors.splice(Number(swatch.getAttribute("data-color")), 1);
    paintColors();
  });

  body.querySelector("#b-addcolor").addEventListener("click", () => {
    const input = body.querySelector("#b-newcolor");
    const value = input.value.trim();
    if (!/^#?[0-9a-f]{3,8}$/i.test(value)) return toast("Enter a hex colour like #7b3ff2", "err");
    draft.colors.push(value.startsWith("#") ? value : `#${value}`);
    input.value = "";
    paintColors();
  });

  const applyLogo = async (file) => {
    if (!file) return;
    if (file.size > 3.5 * 1024 * 1024) return toast("Please use an image under 3.5 MB", "err");
    const dataUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(file);
    });
    draft.logo = dataUrl;
    body.querySelector("#b-preview").innerHTML = `<img src="${dataUrl}" alt="logo" />`;
    try {
      const palette = await extractPalette(dataUrl);
      if (palette.length) {
        draft.colors = palette;
        paintColors();
        toast(`Extracted ${palette.length} brand colours`, "ok");
      }
    } catch (err) {
      toast("Could not read that image", "err");
    }
  };

  body.querySelector("#b-logo").addEventListener("change", (event) => applyLogo(event.target.files?.[0]));
  body.querySelector("#b-extract").addEventListener("click", async () => {
    if (!draft.logo) return toast("Upload a logo first", "err");
    const palette = await extractPalette(draft.logo);
    if (palette.length) {
      draft.colors = palette;
      paintColors();
    }
  });

  footer.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
  footer.querySelector("[data-save]").addEventListener("click", async () => {
    const name = body.querySelector("#b-name").value.trim();
    if (!name) return toast("Give the brand a name", "err");
    const saved = await api.createBrand({
      id: brand?.id,
      name,
      colors: draft.colors,
      fonts: {
        heading: body.querySelector("#b-heading").value.trim(),
        body: body.querySelector("#b-body").value.trim(),
        mono: body.querySelector("#b-mono").value.trim(),
      },
      voice: body.querySelector("#b-voice").value.trim(),
      description: body.querySelector("#b-desc").value.trim(),
      knowledge: body.querySelector("#b-knowledge").value.trim(),
      logo: draft.logo,
    });
    modal.close();
    toast("Brand kit saved", "ok");
    onSaved?.(saved);
  });
}

/* ----------------------------------------------------------- palette extraction */

export async function extractPalette(dataUrl) {
  const image = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = dataUrl;
  });
  const size = 96;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(image, 0, 0, size, size);
  const { data } = context.getImageData(0, 0, size, size);

  const buckets = new Map();
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
    if (a < 180) continue;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
    if (luminance > 244 || luminance < 14) continue;
    const saturation = max === 0 ? 0 : (max - min) / max;
    const key = `${Math.round(r / 26)}-${Math.round(g / 26)}-${Math.round(b / 26)}`;
    const entry = buckets.get(key) || { r: 0, g: 0, b: 0, count: 0, sat: 0 };
    entry.r += r;
    entry.g += g;
    entry.b += b;
    entry.count += 1;
    entry.sat += saturation;
    buckets.set(key, entry);
  }

  const ranked = [...buckets.values()]
    .map((e) => {
      const count = e.count;
      return {
        hex: rgbToHex(e.r / count, e.g / count, e.b / count),
        score: count * (0.55 + e.sat / count),
      };
    })
    .sort((a, b) => b.score - a.score);

  const chosen = [];
  for (const candidate of ranked) {
    if (chosen.every((c) => colorDistance(c, candidate.hex) > 42)) chosen.push(candidate.hex);
    if (chosen.length === 5) break;
  }
  return chosen;
}

function rgbToHex(r, g, b) {
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
}

function colorDistance(a, b) {
  const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [r1, g1, b1] = parse(a);
  const [r2, g2, b2] = parse(b);
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}
