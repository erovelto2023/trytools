import { esc, hydrateIcons, toast, avatar } from "../ui.js";

const shortDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

const nameList = (names) =>
  names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

const teamNote = (work = []) => {
  if (!work.length) return "No earlier work included — this specialist is briefed from the brief and brand kit alone.";
  const parts = [];
  if (work.some((w) => w.plan)) parts.push("Alex's plan");
  const colleagues = work.filter((w) => !w.plan).map((w) => w.name);
  if (colleagues.length) parts.push(`the work of ${nameList(colleagues)}`);
  return `Includes ${nameList(parts)}.`;
};

export default async function render(view, ctx) {
  const { state, api } = ctx;
  state.campaigns = await api.campaigns().catch(() => state.campaigns || []);
  const campaigns = state.campaigns || [];
  const filled = campaigns.find((c) => (c.brief?.product || "").trim());
  let selectedCampaign = filled?.id || campaigns[0]?.id || "sample";
  let currentSlug = "alex";
  let data = null;

  view.innerHTML = `
    <div class="page-head">
      <div>
        <div class="eyebrow">Transparency</div>
        <h1>Prompts</h1>
        <p>Exactly what each specialist is told: their standing instructions and the task prompt built from your brief, brand kit and the team's work so far. Edit a prompt to steer a specialist; reset any time.</p>
      </div>
      <div class="field" style="min-width:280px">
        <label>Preview prompts for</label>
        <select id="prompt-campaign">
          ${campaigns.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}
          <option value="sample">Sample brief (no campaign)</option>
        </select>
      </div>
    </div>
    <div class="prompt-layout">
      <aside class="card prompt-list" id="prompt-agents" aria-label="Specialists"></aside>
      <section id="prompt-detail"><div class="loading"><div class="spinner"></div><span>Loading prompts…</span></div></section>
    </div>
  `;

  const listEl = view.querySelector("#prompt-agents");
  const detailEl = view.querySelector("#prompt-detail");
  const campaignSelect = view.querySelector("#prompt-campaign");
  campaignSelect.value = selectedCampaign;

  const copyText = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${label} copied`, "ok");
    } catch {
      toast("Clipboard blocked — select the text and copy manually", "err");
    }
  };

  const isCustom = (agent) => Boolean((agent.override?.system || "").trim() || (agent.override?.instructions || "").trim());

  function paintList() {
    listEl.innerHTML = data.agents
      .map((agent) => {
        const active = agent.slug === currentSlug;
        return `<button class="prompt-agent ${active ? "active" : ""}" data-agent="${agent.slug}">
          ${avatar(agent, "sm")}
          <span class="meta"><span class="nm">${esc(agent.name)}</span><br><span class="rl">${esc(agent.role)}</span></span>
          ${isCustom(agent) ? '<span class="dot" title="Customised"></span>' : ""}
        </button>`;
      })
      .join("");
    listEl.querySelectorAll("[data-agent]").forEach((button) => {
      button.addEventListener("click", () => {
        currentSlug = button.getAttribute("data-agent");
        paintList();
        paintDetail();
      });
    });
  }

  function paintDetail() {
    const agent = data.agents.find((a) => a.slug === currentSlug) || data.agents[0];
    if (!agent) return;
    currentSlug = agent.slug;
    detailEl.innerHTML = `
      <div class="stack">
        <div class="card card-pad">
          <div class="row-between">
            <div class="row">
              ${avatar(agent)}
              <div>
                <h2 style="margin:0;font-size:19px;letter-spacing:-0.3px">${esc(agent.name)}</h2>
                <div class="hint">${esc(agent.role)}${data.campaign.sample ? " · previewing the sample brief" : ` · previewing “${esc(data.campaign.name)}”`}</div>
              </div>
            </div>
            <span class="chip ${isCustom(agent) ? "" : "chip-quiet"}" id="prompt-state">${isCustom(agent) ? "Customised" : "Using default"}</span>
          </div>

          <div class="row" style="margin-top:14px">
            ${agent.deliverables.map((d) => `<span class="chip chip-quiet">${esc(d.file)}</span>`).join("")}
          </div>

          <div class="field" style="margin-top:18px">
            <label>System prompt · standing instructions</label>
            <textarea id="prompt-system" class="mono-area" style="min-height:330px" spellcheck="false">${esc(agent.system)}</textarea>
            <span class="help">Keep the <code>===FILE: filename===</code> … <code>===END FILE===</code> output format. Without it the runner cannot save the deliverable files.</span>
          </div>

          <div class="field">
            <label>Extra rules for ${esc(agent.name)}</label>
            <textarea id="prompt-extra" class="mono-area" style="min-height:84px" placeholder="e.g. Never use the word 'unlock'. Keep every headline under 12 words. Always cite the guarantee.">${esc(agent.override?.instructions || "")}</textarea>
            <span class="help">Appended to the task prompt for this specialist in every campaign. Saved locally in <code>data/prompts.json</code>.</span>
          </div>

          <div class="row-between" style="margin-top:14px">
            <button class="btn btn-ghost btn-sm" id="prompt-reset">Reset to default</button>
            <button class="btn btn-outline btn-sm" id="prompt-copy-system"><span data-icon="copy"></span> Copy system prompt</button>
          </div>
        </div>

        <div class="card">
          <div class="preview-head">
            <div>
              <strong style="font-size:13.5px">Task prompt</strong>
              <div class="hint">Generated from the brief, brand kit and work already delivered. Regenerated on every run.</div>
            </div>
            <button class="btn btn-outline btn-sm" id="prompt-copy-user"><span data-icon="copy"></span> Copy</button>
          </div>
          <div class="preview-body" style="padding:16px 18px">
            <pre class="code" id="prompt-user" style="max-height:440px">${esc(agent.user)}</pre>
            <div class="hint" id="prompt-team" style="margin-top:12px">${esc(teamNote(agent.teamWork))}</div>
          </div>
        </div>
      </div>
    `;

    const systemEl = detailEl.querySelector("#prompt-system");
    const extraEl = detailEl.querySelector("#prompt-extra");
    const stateChip = detailEl.querySelector("#prompt-state");
    let timer;

    const queueSave = () => {
      clearTimeout(timer);
      stateChip.className = "chip chip-amber";
      stateChip.textContent = "Saving…";
      timer = setTimeout(async () => {
        try {
          await api.savePrompt(agent.slug, { system: systemEl.value, instructions: extraEl.value });
          const custom = Boolean(systemEl.value.trim() || extraEl.value.trim());
          stateChip.className = custom ? "chip" : "chip chip-quiet";
          stateChip.textContent = custom ? "Customised" : "Using default";
          await refreshPreview(agent.slug);
          paintList();
        } catch (err) {
          stateChip.className = "chip chip-red";
          stateChip.textContent = "Not saved";
          toast(err.message, "err");
        }
      }, 900);
    };

    systemEl.addEventListener("input", queueSave);
    extraEl.addEventListener("input", queueSave);

    detailEl.querySelector("#prompt-copy-system").addEventListener("click", () => copyText(systemEl.value, "System prompt"));
    detailEl.querySelector("#prompt-copy-user").addEventListener("click", () =>
      copyText(detailEl.querySelector("#prompt-user").textContent, "Task prompt")
    );

    detailEl.querySelector("#prompt-reset").addEventListener("click", async () => {
      clearTimeout(timer);
      try {
        await api.resetPrompt(agent.slug);
        await load();
        toast(`${agent.name}'s prompt reset to default`, "ok");
      } catch (err) {
        toast(err.message, "err");
      }
    });

    hydrateIcons(detailEl);
  }

  async function refreshPreview(slug) {
    const fresh = await api.prompts(selectedCampaign).catch(() => null);
    if (!fresh) return;
    data = fresh;
    if (currentSlug !== slug) return;
    const agent = data.agents.find((a) => a.slug === slug);
    const pre = detailEl.querySelector("#prompt-user");
    if (agent && pre) pre.textContent = agent.user;
  }

  async function load() {
    data = await api.prompts(selectedCampaign);
    if (!data.agents.some((a) => a.slug === currentSlug)) currentSlug = data.agents[0]?.slug || "alex";
    paintList();
    paintDetail();
  }

  campaignSelect.addEventListener("change", async () => {
    selectedCampaign = campaignSelect.value;
    detailEl.innerHTML = `<div class="loading"><div class="spinner"></div><span>Loading prompts…</span></div>`;
    try {
      await load();
    } catch (err) {
      toast(err.message, "err");
    }
  });

  try {
    await load();
  } catch (err) {
    detailEl.innerHTML = `<div class="empty"><div class="empty-art">!</div><h3>Could not load prompts</h3><p>${esc(err.message)}</p></div>`;
  }
}
