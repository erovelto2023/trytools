import { esc, toast, timeAgo, confirmDialog } from "../ui.js";

const STATUS_LABEL = {
  queued: "Queued",
  generating: "Rendering",
  done: "Ready",
  empty: "No take",
  partial: "Partly ready",
  failed: "Failed",
  error: "Failed",
};
const SPLIT_LABEL = { paragraph: "paragraph", sentence: "sentence", line: "line" };

const clock = (seconds) => {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};
const kb = (bytes) => `${Math.max(1, Math.round((Number(bytes) || 0) / 1024)).toLocaleString()} KB`;
const stem = (chapter) =>
  `${String(chapter.index + 1).padStart(2, "0")}-${
    String(chapter.title || "chapter")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "chapter"
  }`;
const clipStem = (chapter, clip) => `${stem(chapter)}-clip-${String(clip.index + 1).padStart(3, "0")}`;
const isFailed = (status) => status === "error" || status === "failed";

const emptyNote = (clip) => {
  if (clip.status === "generating") return "Rendering this line…";
  if (clip.status === "empty") return "Take deleted — press Regenerate to record this line again.";
  if (isFailed(clip.status)) return clip.error || "Render failed.";
  return "No audio yet.";
};

export default async function render(view, ctx) {
  const { api, params } = ctx;
  const projectId = params.id;

  const libraryPromise = api.audio().catch(() => ({ profiles: [] }));
  let data;
  try {
    data = await api.audiobook(projectId);
  } catch (err) {
    view.innerHTML = `<div class="empty"><h3>Audiobook not found</h3><p>${esc(err.message)}</p><a class="btn btn-outline" href="#/audio">Back to audiobooks</a></div>`;
    return;
  }
  const profiles = (await libraryPromise).profiles || [];
  let timer = null;

  const voiceOptions = (selectedId, selectedName) => {
    const list = profiles.slice();
    if (selectedId && !list.some((profile) => profile.id === selectedId)) {
      list.unshift({ id: selectedId, name: selectedName || "Voice" });
    }
    if (!list.length) return `<option value="${esc(selectedId || "")}">${esc(selectedName || "No voices found")}</option>`;
    return list
      .map(
        (profile) =>
          `<option value="${esc(profile.id)}"${profile.id === selectedId ? " selected" : ""}>${esc(profile.name)}</option>`
      )
      .join("");
  };

  const downloadLinks = (project, chapter, clip) =>
    clip.status === "done" && clip.url
      ? `<a class="btn btn-ghost btn-sm" href="${esc(clip.url)}" download="${esc(clipStem(chapter, clip))}.wav">WAV</a>
         <a class="btn btn-ghost btn-sm" href="${api.clipAudioUrl(project.id, chapter.index, clip.index, "mp3")}" download="${esc(
           clipStem(chapter, clip)
         )}.mp3">MP3</a>`
      : "";

  // The skeleton only: sync() paints every field, so the first render and later
  // updates can never disagree.
  const clipRow = (chapter, clip, ci, si) => `<article class="clip" data-clip="${ci}-${si}" data-started="">
      <div class="clip-head">
        <span class="clip-no">${String(si + 1).padStart(2, "0")}</span>
        <span class="clip-meta" data-clip-meta></span>
        <span class="hint clip-elapsed" data-clip-elapsed></span>
        <span class="inv-status" data-clip-status></span>
      </div>
      <textarea class="clip-script" data-clip-text rows="2" spellcheck="false" maxlength="4000"></textarea>
      <div class="clip-player" data-clip-player></div>
      <div class="clip-actions">
        <select data-clip-voice title="Speaker for this line">${voiceOptions(clip.profileId, clip.profileName)}</select>
        <button class="btn btn-outline btn-sm" type="button" data-clip-regen>Regenerate</button>
        <label class="clip-pause" title="Silence after this take when the chapter is joined">gap after
          <input type="number" data-clip-pause min="0" max="5000" step="50" value="0" /> ms
        </label>
        <span class="row" style="gap:4px" data-clip-downloads></span>
        <button class="btn btn-ghost btn-sm clip-del" type="button" data-clip-delete>Delete take</button>
      </div>
    </article>`;

  const chaptersHtml = (project) =>
    (project.chapters || [])
      .map((chapter, ci) => {
        const clips = chapter.clips || [];
        return `<section class="card card-pad studio-chapter" data-studio-chapter="${ci}">
          <div class="row-between" style="gap:10px;align-items:flex-start;flex-wrap:wrap">
            <div style="min-width:0">
              <h3 style="margin:0 0 3px;font-size:15px">${String(ci + 1).padStart(2, "0")} · ${esc(chapter.title)}</h3>
              <div class="hint" style="font-size:11.5px" data-chapter-line></div>
            </div>
            <div class="row" style="gap:6px;flex-wrap:wrap">
              <span class="inv-status" data-chapter-status></span>
              <a class="btn btn-ghost btn-sm" href="#" data-chapter-download hidden>Chapter WAV</a>
            </div>
          </div>
          <div data-chapter-player></div>
          <div class="stack studio-clips" style="gap:8px">
            ${
              clips.length
                ? clips.map((clip, si) => clipRow(chapter, clip, ci, si)).join("")
                : '<p class="hint" style="margin:0;font-size:12px">This chapter has no passage files. It was rendered as one file — start a new audiobook to get per-clip audio.</p>'
            }
          </div>
        </section>`;
      })
      .join("");

  view.innerHTML = `
    <div class="page-head">
      <div>
        <div class="eyebrow"><a href="#/audio">Audiobooks</a> / Audio studio</div>
        <h1>${esc(data.title)}</h1>
        <p>${esc(data.profileName || "Voice")} · ${esc(data.language)}${
          data.splitMode ? ` · split by ${esc(SPLIT_LABEL[data.splitMode] || data.splitMode)}` : ""
        } · started ${esc(timeAgo(data.createdAt || data.updatedAt))}</p>
      </div>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <span class="inv-status" id="studio-status"></span>
        <button class="btn btn-ghost" id="studio-refresh">Refresh</button>
        <a class="btn btn-ghost" href="#/audio">Back</a>
        <a class="btn btn-primary" href="${api.audiobookZipUrl(projectId)}" download>Download ZIP</a>
      </div>
    </div>

    <div class="card card-pad studio-meta">
      <div class="row-between" style="gap:12px;flex-wrap:wrap">
        <div class="hint" style="font-size:12px" id="studio-line"></div>
        <div class="hint" style="font-size:11px;max-width:520px">
          Edit a line, pick its speaker, re-render, keep the takes you like. <code>[[pause:800]]</code> inside a line becomes real
          silence. Qwen 1.7B has no emotion tags, so delivery changes come from rewriting the line.
        </div>
      </div>
      <div class="audio-bar" style="margin:9px 0 0"><span id="studio-bar" style="width:0%"></span></div>
    </div>

    <div class="stack" id="studio-chapters" style="gap:14px;margin-top:14px">${chaptersHtml(data)}</div>
  `;

  const chaptersEl = view.querySelector("#studio-chapters");
  const barEl = view.querySelector("#studio-bar");
  const lineEl = view.querySelector("#studio-line");
  const chipEl = view.querySelector("#studio-status");

  function paintElapsed(row) {
    const started = Number(row.dataset.started) || 0;
    const el = row.querySelector("[data-clip-elapsed]");
    if (!el) return;
    el.textContent = started ? clock((Date.now() - started) / 1000) : "";
  }

  function paintClip(row, project, chapter, clip) {
    row.dataset.started = clip.startedAt ? String(new Date(clip.startedAt).getTime()) : "";

    const statusEl = row.querySelector("[data-clip-status]");
    statusEl.textContent = STATUS_LABEL[clip.status] || clip.status;
    statusEl.className = `inv-status ${clip.status === "done" ? "done" : isFailed(clip.status) ? "error" : ""}`;

    const meta = [
      clip.profileName || "Voice",
      clip.duration ? clock(clip.duration) : "",
      clip.bytes ? kb(clip.bytes) : "",
      Number(clip.afterPauseMs) ? `+${(Number(clip.afterPauseMs) / 1000).toFixed(2)}s gap` : "",
      clip.error || "",
    ]
      .filter(Boolean)
      .join(" · ");
    row.querySelector("[data-clip-meta]").textContent = meta;
    paintElapsed(row);

    const script = row.querySelector("[data-clip-text]");
    row.dataset.serverText = clip.text || "";
    if (document.activeElement !== script && row.dataset.textDirty !== "1") {
      if (script.value !== row.dataset.serverText) script.value = row.dataset.serverText;
    }

    const player = row.querySelector("[data-clip-player]");
    const playerSig = clip.url ? `url:${clip.url}` : `none:${clip.status}:${clip.error || ""}`;
    if (row.dataset.playerSig !== playerSig) {
      row.dataset.playerSig = playerSig;
      player.innerHTML = clip.url
        ? `<audio controls preload="none" src="${esc(clip.url)}"></audio>`
        : `<span class="hint" style="font-size:11px">${esc(emptyNote(clip))}</span>`;
    }

    const downloads = row.querySelector("[data-clip-downloads]");
    const dlSig = clip.status === "done" && clip.url ? clip.url : "";
    if (row.dataset.dlSig !== dlSig) {
      row.dataset.dlSig = dlSig;
      downloads.innerHTML = dlSig ? downloadLinks(project, chapter, clip) : "";
    }

    const select = row.querySelector("[data-clip-voice]");
    if (row.dataset.voiceDirty !== "1" && document.activeElement !== select) {
      if (select.value !== clip.profileId) select.value = clip.profileId || "";
    }

    const pause = row.querySelector("[data-clip-pause]");
    if (document.activeElement !== pause) {
      const next = String(Number(clip.afterPauseMs) || 0);
      if (pause.value !== next) pause.value = next;
    }

    const regen = row.querySelector("[data-clip-regen]");
    regen.disabled = clip.status === "generating";
    regen.textContent = clip.status === "generating" ? "Rendering…" : "Regenerate";

    const del = row.querySelector("[data-clip-delete]");
    del.disabled = !clip.hasAudio || clip.status === "generating";
  }

  function sync(project) {
    data = project;
    const stats = project.progress || { done: 0, total: 0, segmentsDone: 0, segmentsTotal: 0 };
    const percent = stats.segmentsTotal ? Math.round((stats.segmentsDone / stats.segmentsTotal) * 100) : 0;
    barEl.style.width = `${percent}%`;
    lineEl.textContent = `${stats.done} of ${stats.total} chapter${stats.total === 1 ? "" : "s"} joined · ${
      stats.segmentsDone
    } of ${stats.segmentsTotal} takes recorded`;
    chipEl.textContent = STATUS_LABEL[project.status] || project.status;
    chipEl.className = `inv-status ${project.status === "done" ? "done" : isFailed(project.status) ? "error" : ""}`;

    (project.chapters || []).forEach((chapter, ci) => {
      const section = chaptersEl.querySelector(`[data-studio-chapter="${ci}"]`);
      if (!section) return;

      const chapterChip = section.querySelector("[data-chapter-status]");
      chapterChip.textContent = STATUS_LABEL[chapter.status] || chapter.status;
      chapterChip.className = `inv-status ${chapter.status === "done" ? "done" : isFailed(chapter.status) ? "error" : ""}`;

      const clips = chapter.clips || [];
      section.querySelector("[data-chapter-line]").textContent = `${
        chapter.profileName || project.profileName || "Voice"
      } · ${clips.length} line${clips.length === 1 ? "" : "s"} · ${clock(chapter.duration)}${
        chapter.error ? ` · ${chapter.error}` : ""
      }`;

      const player = section.querySelector("[data-chapter-player]");
      const chapterSig = chapter.url || "none";
      if (section.dataset.chapterSig !== chapterSig) {
        section.dataset.chapterSig = chapterSig;
        player.innerHTML = chapter.url
          ? `<audio class="studio-chapter-audio" controls preload="none" src="${esc(chapter.url)}"></audio>`
          : "";
      }

      const chapterDownload = section.querySelector("[data-chapter-download]");
      chapterDownload.href = chapter.url || "#";
      chapterDownload.hidden = !chapter.url;
      chapterDownload.setAttribute("download", `${stem(chapter)}.wav`);

      clips.forEach((clip, si) => {
        const row = section.querySelector(`[data-clip="${ci}-${si}"]`);
        if (row) paintClip(row, project, chapter, clip);
      });
    });
  }

  const isBusy = (project) =>
    project.status === "generating" ||
    (project.chapters || []).some(
      (chapter) => chapter.status === "generating" || (chapter.clips || []).some((clip) => clip.status === "generating")
    );

  function startPolling() {
    if (timer || !data || !isBusy(data)) return;
    timer = setInterval(async () => {
      try {
        const project = await api.audiobook(projectId);
        sync(project);
        if (!isBusy(project)) {
          clearInterval(timer);
          timer = null;
          toast("Rendering finished", "ok");
        }
      } catch {
        // Keep the last state; the next tick retries.
      }
    }, 2500);
  }

  const elapsedTimer = setInterval(() => {
    chaptersEl.querySelectorAll("[data-clip]").forEach(paintElapsed);
  }, 1000);

  chaptersEl.addEventListener("input", (event) => {
    const area = event.target.closest("[data-clip-text]");
    if (!area) return;
    const row = area.closest("[data-clip]");
    row.dataset.textDirty = area.value.trim() === (row.dataset.serverText || "").trim() ? "0" : "1";
  });

  chaptersEl.addEventListener("change", async (event) => {
    const row = event.target.closest("[data-clip]");
    if (!row) return;
    const [ci, si] = row.getAttribute("data-clip").split("-").map(Number);

    if (event.target.closest("[data-clip-voice]")) {
      row.dataset.voiceDirty = "1";
      return;
    }

    const pause = event.target.closest("[data-clip-pause]");
    if (!pause) return;
    const ms = Math.max(0, Math.min(5000, Math.round(Number(pause.value) || 0)));
    pause.value = String(ms);
    try {
      sync(await api.updateClip(projectId, ci, si, { afterPauseMs: ms }));
      toast(ms ? `Gap set to ${(ms / 1000).toFixed(2)}s` : "Gap cleared", "ok");
    } catch (err) {
      toast(err.message, "err");
    }
  });

  chaptersEl.addEventListener("click", async (event) => {
    const row = event.target.closest("[data-clip]");
    if (!row) return;
    const [ci, si] = row.getAttribute("data-clip").split("-").map(Number);

    const del = event.target.closest("[data-clip-delete]");
    if (del) {
      const ok = await confirmDialog({
        title: "Delete this take?",
        message:
          "The WAV is removed and the chapter is re-joined without it. The line stays here so you can record it again.",
        confirmLabel: "Delete take",
      });
      if (!ok) return;
      del.disabled = true;
      try {
        sync(await api.deleteClip(projectId, ci, si));
        toast("Take deleted");
      } catch (err) {
        toast(err.message, "err");
        del.disabled = false;
      }
      return;
    }

    const button = event.target.closest("[data-clip-regen]");
    if (!button) return;
    const select = row.querySelector("[data-clip-voice]");
    const chosen = select.options[select.selectedIndex];
    const profile = profiles.find((item) => item.id === select.value) || {
      id: select.value,
      name: chosen ? chosen.text : "",
    };
    if (!profile.id) return toast("Choose a speaker for this line", "err");

    button.disabled = true;
    button.textContent = "Queuing…";
    try {
      const project = await api.regenerateClip(projectId, ci, si, {
        profileId: profile.id,
        profileName: profile.name || "",
        text: row.querySelector("[data-clip-text]").value,
      });
      row.dataset.textDirty = "0";
      row.dataset.voiceDirty = "0";
      sync(project);
      startPolling();
      toast(`Rendering with ${profile.name || "the selected voice"}`, "ok");
    } catch (err) {
      toast(err.message, "err");
      button.disabled = false;
      button.textContent = "Regenerate";
    }
  });

  view.querySelector("#studio-refresh").addEventListener("click", async () => {
    try {
      sync(await api.audiobook(projectId));
      startPolling();
      toast("Studio refreshed");
    } catch (err) {
      toast(err.message, "err");
    }
  });

  sync(data);
  startPolling();

  return () => {
    if (timer) clearInterval(timer);
    clearInterval(elapsedTimer);
  };
}
