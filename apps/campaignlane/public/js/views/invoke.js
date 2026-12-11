import { esc, hydrateIcons, toast, confirmDialog, timeAgo, openMediaViewer } from "../ui.js";
import { ratioOptions, ratioById } from "../aspects.js";

const STATUS = { queued: "Queued", running: "Running", done: "Ready", error: "Failed" };
const HOSTED_LABEL = {
  openai: "OpenAI Images",
  stability: "Stability AI",
  ideogram: "Ideogram",
  fal: "fal.ai (FLUX)",
};
const VIDEO_SIZES = [
  { id: "832x480", label: "832×480 — 16:9", width: 832, height: 480 },
  { id: "480x832", label: "480×832 — 9:16", width: 480, height: 832 },
  { id: "1024x576", label: "1024×576 — 16:9", width: 1024, height: 576 },
];

export default async function render(view, ctx) {
  const { api, state } = ctx;
  let data = await api.invoke().catch((err) => ({
    reachable: false,
    url: "http://127.0.0.1:9090",
    version: "",
    models: { image: [], video: [] },
    imageReady: false,
    videoReady: false,
    queue: null,
    error: err.message,
    jobs: [],
    assets: [],
    start: null,
  }));
  const local = Boolean(data.localStudio);
  let mode = "image";
  let provider = local ? "invoke" : "openai";
  let polling = null;

  view.innerHTML = `
    <div class="page-head">
      <div>
        <div class="eyebrow">Create</div>
        <h1>Image Creator</h1>
        <p>${
          local
            ? "Generate campaign art with the local image studio, or with a hosted service using the key saved on your TryTools dashboard. Results land here and can be reused in pins and books."
            : "Generate campaign art with a hosted image service, using the key saved on your TryTools dashboard. Results land here and can be reused in pins and books."
        }</p>
      </div>
      <div class="row">
        <button class="btn btn-ghost" id="inv-refresh">Refresh</button>
        ${
          local
            ? `<a class="btn btn-outline" id="inv-open" href="${esc(data.url)}" target="_blank" rel="noreferrer">Open local studio</a>`
            : ""
        }
      </div>
    </div>

    ${
      local
        ? `<div class="card card-pad" id="inv-status" style="margin-bottom:16px"></div>

    <details class="inv-settings" id="inv-settings" style="margin-bottom:16px">
      <summary>Connection settings · local studio command, root and API address</summary>
      <form id="inv-settings-form" style="margin-top:10px">
        <div class="field">
          <label>Local studio command <span class="hint">(full path to invokeai-web, or a name on your PATH)</span></label>
          <input id="inv-bin" spellcheck="false" placeholder="invokeai-web" />
        </div>
        <div class="field" style="margin-top:8px">
          <label>Studio root <span class="hint">(models and database the app starts it with)</span></label>
          <input id="inv-root" spellcheck="false" placeholder="Blank uses this project's .invoke folder" />
        </div>
        <div class="field" style="margin-top:8px">
          <label>API address</label>
          <input id="inv-url" spellcheck="false" placeholder="http://127.0.0.1:9090" />
        </div>
        <div class="row" style="gap:8px;margin-top:10px;align-items:center;flex-wrap:wrap">
          <button class="btn btn-outline btn-sm" type="submit">Save settings</button>
          <button class="btn btn-ghost btn-sm" type="button" id="inv-settings-clear">Clear to INVOKE_* env values</button>
          <span class="hint" id="inv-settings-note" style="font-size:11px"></span>
        </div>
      </form>
    </details>`
        : `<p class="hint" style="margin:0 0 16px">Images are made by the hosted service you choose. Add or change its key on your <a href="/dashboard" target="_blank" rel="noreferrer">TryTools dashboard</a>.</p>`
    }

    <div class="inv-layout">
      <form class="card card-pad" id="inv-form">
        <div class="row-between" style="margin-bottom:10px">
          ${
            local
              ? `<div class="segmented" id="inv-mode">
            <button type="button" data-mode="image" class="active">Image</button>
            <button type="button" data-mode="video">Video</button>
          </div>`
              : ""
          }
          <span class="chip chip-quiet" id="inv-mode-note">${local ? "SDXL / SD 1.5" : "Hosted · image"}</span>
        </div>

        <div class="field">
          <label>Image service</label>
          <select id="inv-provider">
            ${local ? '<option value="invoke">Local studio</option>' : ""}
            <option value="openai">OpenAI Images</option>
            <option value="stability">Stability AI</option>
            <option value="ideogram">Ideogram</option>
            <option value="fal">fal.ai (FLUX)</option>
          </select>
        </div>
        <div class="field" style="margin-top:8px">
          <label>Prompt</label>
          <textarea id="inv-prompt" style="min-height:104px" placeholder="Cozy autumn reading nook, stacked romance novels, warm window light, editorial photography"></textarea>
        </div>
        <div class="field" id="inv-negative-field" style="margin-top:8px">
          <label>Negative prompt <span class="hint">(optional)</span></label>
          <input id="inv-negative" placeholder="text, watermark, blurry, extra fingers" />
        </div>
        <div class="field" id="inv-model-field" style="margin-top:8px">
          <label>Model</label>
          <select id="inv-model"></select>
        </div>
        <div class="row" style="gap:8px;margin-top:8px;align-items:flex-end">
          <div class="field" style="flex:1;min-width:120px"><label id="inv-size-label">Aspect ratio</label><select id="inv-size"></select></div>
          <div class="field" id="inv-steps-field" style="width:86px"><label>Steps</label><input id="inv-steps" type="number" min="1" max="100" value="30" /></div>
          <div class="field" id="inv-cfg-field" style="width:86px"><label>CFG</label><input id="inv-cfg" type="number" min="0" max="20" step="0.5" value="6" /></div>
        </div>
        <div class="row" id="inv-free-size" style="gap:8px;margin-top:8px;align-items:flex-end" hidden>
          <div class="field" style="flex:1"><label>Width <span class="hint">(256–2048 px)</span></label><input id="inv-width" type="number" min="256" max="2048" step="64" value="1024" /></div>
          <div class="field" style="flex:1"><label>Height <span class="hint">(256–2048 px)</span></label><input id="inv-height" type="number" min="256" max="2048" step="64" value="1024" /></div>
        </div>
        <div class="row" style="gap:8px;margin-top:8px;align-items:flex-end">
          <div class="field" id="inv-seed-field" style="flex:1;min-width:110px"><label>Seed <span class="hint">(empty = random)</span></label><input id="inv-seed" placeholder="random" /></div>
          <div class="field" id="inv-frames-wrap" style="width:96px" hidden><label>Frames</label><input id="inv-frames" type="number" min="9" max="121" step="8" value="49" /></div>
          <div class="field" id="inv-fps-wrap" style="width:80px" hidden><label>FPS</label><input id="inv-fps" type="number" min="4" max="30" value="16" /></div>
        </div>
        <div class="row" style="gap:8px;margin-top:12px">
          <button class="btn btn-primary" type="submit" id="inv-generate">Generate</button>
          <span class="hint" id="inv-hint">First run loads the model into VRAM, which takes a minute.</span>
        </div>
      </form>

      <section class="card card-pad">
        <div class="row-between" style="margin-bottom:8px;gap:8px;flex-wrap:wrap">
          <h3 style="margin:0;font-size:15px">Queue</h3>
          <div class="row" style="gap:6px;align-items:center">
            <span class="hint" id="inv-queue"></span>
            <button class="btn btn-ghost btn-sm" type="button" id="inv-clear">Clear finished</button>
          </div>
        </div>
        <div class="stack" style="gap:6px" id="inv-jobs"></div>
      </section>
    </div>

    <section class="card card-pad" style="margin-top:16px">
      <div class="row-between" style="margin-bottom:10px">
        <div>
          <h3 style="margin:0;font-size:15px">Library</h3>
          <div class="hint" id="inv-count">Loading…</div>
        </div>
        <a class="btn btn-ghost btn-sm" href="/campaignlane/media/invoke/" id="inv-media-root" hidden>Media folder</a>
      </div>
      <div class="inv-grid" id="inv-assets"></div>
    </section>
  `;

  const statusEl = view.querySelector("#inv-status");
  const modelEl = view.querySelector("#inv-model");
  const sizeEl = view.querySelector("#inv-size");
  const jobsEl = view.querySelector("#inv-jobs");
  const assetsEl = view.querySelector("#inv-assets");
  const countEl = view.querySelector("#inv-count");
  const modeNote = view.querySelector("#inv-mode-note");
  const framesWrap = view.querySelector("#inv-frames-wrap");
  const fpsWrap = view.querySelector("#inv-fps-wrap");
  const submitBtn = view.querySelector("#inv-generate");
  let busy = false;
  let configPainted = false;
  // Effective values as last painted, so saving only carries the fields the user
  // actually edited and untouched ones keep falling back to their defaults.
  let configBaseline = { bin: "", root: "", apiUrl: "" };

  const activeJobs = () => (data.jobs || []).filter((job) => ["queued", "running"].includes(job.status));

  function paintStatus() {
    if (!statusEl) return;
    const reachable = data.reachable;
    const command = data.start?.command || "";
    const ready = data.start ? Boolean(data.start.binReady) : true;
    const hosted = Object.entries(data.providers || {})
      .filter(([, ok]) => ok)
      .map(([id]) => HOSTED_LABEL[id] || id);
    const commandBlock = command
      ? `<div class="inv-cmd${reachable ? " inv-cmd-quiet" : ""}">
           <span class="hint" style="font-size:11px">${reachable ? "Start command" : "Run this to start InvokeAI"}</span>
           <code>${esc(command)}</code>
           <button class="btn btn-ghost btn-sm" type="button" id="inv-copy-cmd">Copy</button>
         </div>`
      : "";
    statusEl.innerHTML = `
      <div class="row-between" style="gap:12px;flex-wrap:wrap">
        <div style="min-width:0">
          <h3 style="margin:0 0 3px;font-size:14.5px">Local studio</h3>
          ${
            reachable
              ? `<div class="hint">Version <strong>${esc(data.version || "?")}</strong> at <code>${esc(data.url)}</code> · ${(
                  data.models?.image?.length || 0
                )} image model${(data.models?.image?.length || 0) === 1 ? "" : "s"}${
                  data.videoReady ? ` · ${data.models.video.length} video model${data.models.video.length === 1 ? "" : "s"}` : " · no video model"
                }</div>${commandBlock}`
              : `<div class="hint">${esc(data.error || "The local studio is not reachable.")}</div>
                 ${commandBlock}
                 <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap;align-items:center">
                   <button class="btn btn-outline btn-sm" id="inv-start"${ready ? "" : " disabled"}>Start local studio</button>
                   <span class="hint" style="font-size:11px">${
                     ready
                       ? "Launches the command above in the background, detached from this app."
                       : `Not found: ${esc(data.start?.bin || "invokeai-web")}. Set the full path in Connection settings and save.`
                   }</span>
                 </div>`
          }
          <div class="hint">Hosted: ${
            hosted.length ? hosted.join(", ") : "no keys saved on your dashboard"
          }</div>
        </div>
        <div class="row" style="gap:6px">
          <span class="chip ${reachable ? "chip-quiet" : ""}">${reachable ? "Connected" : "Offline"}</span>
          ${data.queue ? `<span class="chip chip-quiet">${data.queue.pending} queued · ${data.queue.inProgress} running</span>` : ""}
        </div>
      </div>
    `;
    const copyBtn = statusEl.querySelector("#inv-copy-cmd");
    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(command);
          toast("Start command copied", "ok");
        } catch {
          toast("Could not copy the command", "err");
        }
      });
    }
    const startBtn = statusEl.querySelector("#inv-start");
    if (startBtn) {
      startBtn.addEventListener("click", async () => {
        startBtn.disabled = true;
        startBtn.textContent = "Starting…";
        try {
          const result = await api.startInvoke();
          if (!result.started && !result.already) throw new Error("InvokeAI did not start.");
          let up = false;
          for (let i = 0; i < 30; i += 1) {
            await new Promise((resolve) => setTimeout(resolve, 2000));
            data = await api.invoke();
            if (data.reachable) {
              up = true;
              break;
            }
          }
          paintAll();
          toast(up ? "The local studio is up" : "The local studio is still starting — press Refresh in a minute.", up ? "ok" : "err");
        } catch (err) {
          toast(err.message, "err");
          startBtn.disabled = false;
          startBtn.textContent = "Start local studio";
        }
      });
    }
  }

  function models() {
    return (mode === "video" ? data.models?.video : data.models?.image) || [];
  }

  // Hosted providers are only offered when a key is saved on the dashboard.
  // They make images only, so the video mode and local-only fields are hidden.
  function paintProviders() {
    const select = view.querySelector("#inv-provider");
    for (const option of select.options) {
      if (option.value === "invoke") continue;
      const ok = Boolean(data.providers?.[option.value]);
      option.disabled = !ok;
      option.textContent = `${HOSTED_LABEL[option.value]}${ok ? "" : " · add key"}`;
    }
    if (local) {
      if (select.value !== "invoke" && !data.providers?.[select.value]) select.value = "invoke";
    } else if (!data.providers?.[select.value]) {
      const first = [...select.options].find((option) => data.providers?.[option.value]);
      select.value = first ? first.value : "openai";
    }
    provider = select.value;
    const hosted = provider !== "invoke";
    view.querySelector("#inv-model-field").hidden = hosted;
    view.querySelector("#inv-negative-field").hidden = hosted;
    view.querySelector("#inv-steps-field").hidden = hosted;
    view.querySelector("#inv-cfg-field").hidden = hosted;
    view.querySelector("#inv-seed-field").hidden = hosted;
    const videoBtn = view.querySelector('[data-mode="video"]');
    if (videoBtn) videoBtn.disabled = hosted;
    if (hosted && mode === "video") {
      mode = "image";
      view.querySelectorAll("[data-mode]").forEach((node) =>
        node.classList.toggle("active", node.getAttribute("data-mode") === "image")
      );
    }
  }

  function paintModels() {
    const list = models();
    modelEl.innerHTML = list.length
      ? list.map((model) => `<option value="${esc(model.key)}">${esc(model.label)} <span>· ${esc(model.base)}</span></option>`).join("")
      : `<option value="">${mode === "video" ? "No Wan model installed" : "No image model installed"}</option>`;
    const previous = sizeEl.value;
    if (mode === "video") {
      sizeEl.innerHTML = VIDEO_SIZES.map((size) => `<option value="${size.id}">${size.label}</option>`).join("");
    } else {
      sizeEl.innerHTML = ratioOptions({ selected: previous, includeFree: true });
    }
    view.querySelector("#inv-size-label").textContent = mode === "video" ? "Resolution" : "Aspect ratio";
    sizeEl.title = mode === "video" ? "Video resolution" : "Pick the shape, or Free to type your own width and height";
    syncFreeSize();
    framesWrap.hidden = mode !== "video";
    fpsWrap.hidden = mode !== "video";
    modeNote.textContent =
      provider !== "invoke"
        ? "Hosted · image"
        : mode === "video"
          ? data.videoReady
            ? "Wan 2.2 · video"
            : "Wan 2.2 · no model installed"
          : "SDXL / SD 1.5";
    submitBtn.disabled =
      busy || (provider === "invoke" ? !list.length || !data.reachable : !data.providers?.[provider]);
    viewsHint();
  }

  function syncFreeSize() {
    const wrap = view.querySelector("#inv-free-size");
    if (wrap) wrap.hidden = mode !== "image" || sizeEl.value !== "free";
  }

  function viewsHint() {
    const hint = view.querySelector("#inv-hint");
    if (provider !== "invoke") {
      hint.textContent = data.providers?.[provider]
        ? `${HOSTED_LABEL[provider]} renders on its servers with the key saved on your TryTools dashboard.`
        : `Add a key for ${HOSTED_LABEL[provider]} on your TryTools dashboard to use it.`;
      return;
    }
    if (!data.reachable) hint.textContent = "The local studio must be running before you can generate.";
    else if (!models().length) hint.textContent = mode === "video" ? "Install a Wan 2.2 base model in the local studio to make video." : "Install a main model in the local studio to make images.";
    else if (mode === "video") hint.textContent = `Video renders 49 frames at 16 fps (about 3s) and can take several minutes.`;
    else hint.textContent = "First run loads the model into VRAM, which takes a minute.";
  }

  function paintJobs() {
    const jobs = data.jobs || [];
    jobsEl.innerHTML =
      jobs
        .map(
          (job) => `<div class="inv-job">
            <div style="min-width:0;flex:1">
              <div class="row" style="gap:6px;align-items:center;flex-wrap:wrap">
                <span class="inv-status ${esc(job.status)}">${esc(STATUS[job.status] || job.status)}</span>
                <span class="hint" style="font-size:11px">${esc(job.kind)} · ${esc(job.modelName || "")} · seed ${job.seed}</span>
                ${job.targetLabel ? `<span class="chip chip-quiet" style="font-size:10px">${esc(job.targetLabel)}</span>` : ""}
              </div>
              <div class="hint" style="font-size:11.5px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical">${esc(
                job.prompt
              )}</div>
              ${job.error ? `<div class="hint" style="color:#a33;font-size:11px">${esc(job.error)}</div>` : ""}
            </div>
            ${
              ["queued", "running"].includes(job.status)
                ? `<button class="btn btn-ghost btn-sm" data-cancel="${job.id}">Cancel</button>`
                : `<span class="hint" style="font-size:10.5px">${esc(timeAgo(job.updatedAt || job.createdAt))}</span>`
            }
          </div>`
        )
        .join("") || '<p class="hint" style="margin:0">Nothing queued.</p>';
    view.querySelector("#inv-queue").textContent = activeJobs().length ? `${activeJobs().length} active` : "";
  }

  function paintAssets() {
    const assets = data.assets || [];
    countEl.textContent = assets.length ? `${assets.length} item${assets.length === 1 ? "" : "s"} · ${assets.filter((a) => a.kind === "video").length} video` : "Nothing yet — generate your first image.";
    assetsEl.innerHTML =
      assets
        .map(
          (asset) => `<figure class="inv-card">
            <div class="inv-media" data-open="${asset.id}" title="Open full size" role="button" tabindex="0">
              ${
                asset.kind === "video"
                  ? `<video src="${esc(asset.url)}" controls muted loop preload="metadata"></video>`
                  : `<img src="${esc(asset.url)}" alt="${esc(asset.prompt.slice(0, 120))}" loading="lazy" />`
              }
            </div>
            <figcaption>
              <div class="hint" style="font-size:11px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical">${esc(
                asset.prompt
              )}</div>
              <div class="hint" style="font-size:10.5px;margin-top:2px">${asset.width}×${asset.height} · ${esc(asset.model || "")} · seed ${asset.seed}</div>
              <div class="row" style="gap:4px;margin-top:6px;flex-wrap:wrap">
                <a class="btn btn-ghost btn-sm" href="${esc(asset.url)}" download="${esc(asset.file)}">Save</a>
                <button class="btn btn-ghost btn-sm" data-copy="${asset.id}">Copy prompt</button>
                <button class="icon-btn" data-remove="${asset.id}" title="Delete">✕</button>
              </div>
            </figcaption>
          </figure>`
        )
        .join("") || '<p class="hint" style="margin:0">Generated images and videos show up here.</p>';
  }

  function paintConfig(force) {
    if (!local) return;
    if (configPainted && !force) return;
    const start = data.start || {};
    view.querySelector("#inv-bin").value = start.bin || "";
    view.querySelector("#inv-root").value = start.root || "";
    view.querySelector("#inv-url").value = start.apiUrl || data.url || "";
    view.querySelector("#inv-settings-note").textContent = data.start
      ? `Binary: ${start.binSource}${start.binReady ? "" : " (not found)"} · root: ${start.rootSource} · address: ${start.apiUrlSource}`
      : "";
    configBaseline = {
      bin: view.querySelector("#inv-bin").value,
      root: view.querySelector("#inv-root").value,
      apiUrl: view.querySelector("#inv-url").value,
    };
    configPainted = true;
  }

  function paintAll() {
    paintStatus();
    paintProviders();
    paintModels();
    paintJobs();
    paintAssets();
    paintConfig();
  }

  function syncPolling() {
    if (activeJobs().length && !polling) {
      polling = setInterval(softRefresh, 3000);
    } else if (!activeJobs().length && polling) {
      clearInterval(polling);
      polling = null;
    }
  }

  async function softRefresh() {
    try {
      const next = await api.invoke();
      data = next;
      paintJobs();
      paintAssets();
      paintStatus();
      paintProviders();
      syncPolling();
    } catch {
      // Keep the last known state; the next tick retries.
    }
  }

  view.querySelector("#inv-settings-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const fields = {
      bin: view.querySelector("#inv-bin").value.trim(),
      root: view.querySelector("#inv-root").value.trim(),
      apiUrl: view.querySelector("#inv-url").value.trim(),
    };
    const payload = {};
    for (const key of Object.keys(fields)) {
      if (fields[key] !== configBaseline[key]) payload[key] = fields[key];
    }
    if (!Object.keys(payload).length) return toast("No connection settings changed");
    try {
      const saved = await api.saveInvokeSettings(payload);
      data = await api.invoke();
      paintAll();
      paintConfig(true);
      toast(
        saved.binExists ? "InvokeAI settings saved" : `Saved — ${saved.bin} was not found on this machine`,
        saved.binExists ? "ok" : "err"
      );
    } catch (err) {
      toast(err.message, "err");
    }
  });

  view.querySelector("#inv-settings-clear")?.addEventListener("click", () => {
    for (const id of ["#inv-bin", "#inv-root", "#inv-url"]) view.querySelector(id).value = "";
    view.querySelector("#inv-settings-form").requestSubmit();
  });

  sizeEl.addEventListener("change", syncFreeSize);

  view.querySelector("#inv-provider").addEventListener("change", (event) => {
    provider = event.target.value;
    paintProviders();
    paintModels();
  });

  view.querySelector("#inv-mode")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-mode]");
    if (!button) return;
    mode = button.getAttribute("data-mode");
    view.querySelectorAll("[data-mode]").forEach((node) => node.classList.toggle("active", node === button));
    paintModels();
  });

  view.querySelector("#inv-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    const prompt = view.querySelector("#inv-prompt").value.trim();
    if (!prompt) return toast("Write a prompt first", "err");
    let width;
    let height;
    if (mode === "video") {
      const size = VIDEO_SIZES.find((item) => item.id === sizeEl.value) || VIDEO_SIZES[0];
      width = size.width;
      height = size.height;
    } else if (sizeEl.value === "free") {
      const dim = (value) => Math.min(2048, Math.max(256, Math.round((Number(value) || 1024) / 8) * 8));
      width = dim(view.querySelector("#inv-width").value);
      height = dim(view.querySelector("#inv-height").value);
    } else {
      const ratio = ratioById(sizeEl.value);
      width = ratio.width;
      height = ratio.height;
    }
    const hosted = provider !== "invoke";
    const payload = {
      provider,
      kind: hosted ? "image" : mode,
      prompt,
      negativePrompt: hosted ? "" : view.querySelector("#inv-negative").value.trim(),
      modelKey: hosted ? undefined : modelEl.value,
      width,
      height,
      steps: hosted ? undefined : Number(view.querySelector("#inv-steps").value) || undefined,
      cfgScale: hosted ? undefined : Number(view.querySelector("#inv-cfg").value),
      seed: hosted ? undefined : view.querySelector("#inv-seed").value.trim() || undefined,
      frames: !hosted && mode === "video" ? Number(view.querySelector("#inv-frames").value) : undefined,
      fps: !hosted && mode === "video" ? Number(view.querySelector("#inv-fps").value) : undefined,
    };
    busy = true;
    submitBtn.disabled = true;
    submitBtn.textContent = "Queuing…";
    try {
      await api.invokeGenerate(payload);
      data = await api.invoke();
      paintAll();
      syncPolling();
      toast(
        hosted
          ? `Image queued on ${HOSTED_LABEL[provider]}`
          : mode === "video"
            ? "Video queued on Invoke"
            : "Image queued on Invoke",
        "ok"
      );
    } catch (err) {
      toast(err.message, "err");
    } finally {
      busy = false;
      submitBtn.textContent = "Generate";
      paintModels();
    }
  });

  jobsEl.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-cancel]");
    if (!button) return;
    try {
      await api.cancelInvokeJob(button.getAttribute("data-cancel"));
      await softRefresh();
      toast("Job cancelled");
    } catch (err) {
      toast(err.message, "err");
    }
  });

  function openLightbox(asset) {
    const assets = data.assets || [];
    const index = assets.findIndex((item) => item.id === asset.id);
    openMediaViewer({
      items: assets.map((item) => ({
        url: item.url,
        kind: item.kind,
        downloadName: item.file,
        prompt: item.prompt || "",
      })),
      index: index < 0 ? 0 : index,
    });
  }

  assetsEl.addEventListener("click", async (event) => {
    const copy = event.target.closest("[data-copy]");
    if (copy) {
      const asset = (data.assets || []).find((item) => item.id === copy.getAttribute("data-copy"));
      if (!asset) return;
      try {
        await navigator.clipboard.writeText(asset.prompt);
        toast("Prompt copied", "ok");
      } catch {
        toast("Could not copy", "err");
      }
      return;
    }
    const open = event.target.closest("[data-open]");
    if (open) {
      const asset = (data.assets || []).find((item) => item.id === open.getAttribute("data-open"));
      if (asset) openLightbox(asset);
      return;
    }
    const remove = event.target.closest("[data-remove]");
    if (!remove) return;
    const ok = await confirmDialog({ title: "Delete this generation?", message: "The file is removed from this app, not from InvokeAI's gallery." });
    if (!ok) return;
    try {
      await api.deleteInvokeAsset(remove.getAttribute("data-remove"));
      await softRefresh();
      toast("Deleted");
    } catch (err) {
      toast(err.message, "err");
    }
  });

  view.querySelector("#inv-clear").addEventListener("click", async () => {
    const finished = (data.jobs || []).filter((job) => !["queued", "running"].includes(job.status));
    if (!finished.length) return toast("No finished jobs to clear");
    const ok = await confirmDialog({
      title: "Clear finished jobs?",
      message:
        finished.length === 1
          ? "1 finished job is removed from this queue. Generated images stay in the library."
          : `${finished.length} finished jobs are removed from this queue. Generated images stay in the library.`,
      confirmLabel: "Clear queue",
    });
    if (!ok) return;
    try {
      const result = await api.clearInvokeJobs();
      data = await api.invoke();
      paintAll();
      toast(`${result.cleared} job${result.cleared === 1 ? "" : "s"} cleared`, "ok");
    } catch (err) {
      toast(err.message, "err");
    }
  });

  view.querySelector("#inv-refresh").addEventListener("click", async () => {
    try {
      data = await api.invoke();
      paintAll();
      syncPolling();
                toast(data.reachable ? "Local studio connected" : data.error, data.reachable ? "ok" : "err");
    } catch (err) {
      toast(err.message, "err");
    }
  });

  paintAll();
  syncPolling();
  hydrateIcons(view);

  return () => {
    if (polling) clearInterval(polling);
  };
}
