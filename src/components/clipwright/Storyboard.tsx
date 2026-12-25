"use client";

import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Copy as CopyIcon,
  Pause,
  Play,
  Plus,
  RotateCcw,
} from "lucide-react";
import {
  ASPECTS,
  BLANK_TEMPLATE_ID,
  MAX_SCENES,
  SCENE_KINDS,
  VIDEO_TEMPLATES,
  addScene,
  aspectRatioCss,
  buildDraft,
  countWords,
  duplicateScene,
  formatClock,
  moveScene,
  narrationText,
  parseScriptToScenes,
  removeScene,
  sceneKindLabel,
  sceneKindTint,
  shotListText,
  srtFromScenes,
  templateById,
  totalSeconds,
  editScene,
  type AspectId,
  type BrandKit,
  type Project,
  type Scene,
  type SceneKind,
  type VideoTemplate,
} from "@/lib/clipwright";
import {
  ConfirmButton,
  CopyButton,
  Field,
  Stat,
  downloadBlob,
  downloadText,
  ghostBtn,
  inputClass,
  panelClass,
  primaryBtn,
  safeFileName,
  secondaryBtn,
} from "./ui";

export default function Storyboard({
  project,
  brand,
  templates,
  onUpdate,
  onGoPrompter,
  onSaveTemplate,
}: {
  project: Project;
  brand: BrandKit;
  templates: readonly VideoTemplate[];
  onUpdate: (updater: (project: Project) => Project) => void;
  onGoPrompter: () => void;
  onSaveTemplate: (name: string) => { ok: boolean; message: string };
}) {
  const defaultTemplate = templateById(project.templateId) ? project.templateId : templates[0]?.id ?? VIDEO_TEMPLATES[0].id;
  const [templateId, setTemplateId] = useState(defaultTemplate);
  const [topic, setTopic] = useState(project.brief);
  const [audience, setAudience] = useState(project.audience);
  const [scriptText, setScriptText] = useState("");
  const [preview, setPreview] = useState(false);
  const [note, setNote] = useState("");
  const [templateName, setTemplateName] = useState("");

  const scenes = project.scenes;
  const runtime = totalSeconds(scenes);
  const words = countWords(narrationText(scenes));
  const template = templateById(project.templateId);

  function patchScene(id: string, patch: Parameters<typeof editScene>[2]) {
    onUpdate((current) => ({ ...current, scenes: editScene(current.scenes, id, patch) }));
  }

  function handleBuild() {
    const chosen = templateById(templateId);
    if (!chosen) return;
    const draft = buildDraft(
      templateId,
      {
        topic: topic || project.brief,
        audience: audience || project.audience,
        brand: brand.name || project.name,
        offer: brand.offer,
      },
      `${project.id}-d`
    );
    if (draft.length === 0) return;
    onUpdate((current) => ({
      ...current,
      templateId,
      brief: topic,
      audience,
      scenes: draft,
    }));
    setNote(`Built ${draft.length} scenes from "${chosen.name}". Edit any line below.`);
  }

  function handleSplitScript() {
    const parsed = parseScriptToScenes(scriptText, { idPrefix: `${project.id}-p` });
    if (parsed.length === 0) {
      setNote("Paste a script first, then split it into scenes.");
      return;
    }
    onUpdate((current) => ({
      ...current,
      brief: current.brief || scriptText.slice(0, 300),
      scenes: parsed,
    }));
    setScriptText("");
    setNote(`Split the script into ${parsed.length} scenes. Set the type and timing for each one.`);
  }

  const hasScenes = scenes.length > 0;

  function handleSaveTemplate() {
    if (!templateName.trim()) {
      setNote("Add a template name first.");
      return;
    }
    const result = onSaveTemplate(templateName);
    setNote(result.message);
    if (result.ok) setTemplateName("");
  }

  return (
    <div className="space-y-5">
      <section className={`${panelClass} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-64">
            <Field label="Project name">
              <input
                aria-label="Storyboard project name"
                className={`${inputClass} max-w-md text-base font-semibold`}
                value={project.name}
                maxLength={80}
                onChange={(event) => {
                  const name = event.target.value;
                  onUpdate((current) => ({ ...current, name }));
                }}
              />
            </Field>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="block w-44">
              <span className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">Shape</span>
              <select
                aria-label="Storyboard shape"
                className={inputClass}
                value={project.aspect}
                onChange={(event) => {
                  const aspect = event.target.value as AspectId;
                  onUpdate((current) => ({ ...current, aspect }));
                }}
              >
                {ASPECTS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.id} · {item.short}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className={preview ? primaryBtn : secondaryBtn} onClick={() => setPreview((value) => !value)}>
              <Play className="h-4 w-4" aria-hidden="true" /> {preview ? "Hide preview" : "Preview"}
            </button>
            <button type="button" className={secondaryBtn} onClick={onGoPrompter}>
              Open prompter <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Scenes" value={scenes.length} />
          <Stat label="Runtime" value={formatClock(runtime)} />
          <Stat label="Words" value={words} />
          <Stat label="Template" value={template ? template.name : "Blank"} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <CopyButton label="Copy script" text={narrationText(scenes)} title="Copy narration script" />
          <CopyButton
            label="Copy sheet"
            text={shotListText(scenes)}
            title="Copy the full shot sheet"
            className={secondaryBtn}
          />
          <button
            type="button"
            className={secondaryBtn}
            disabled={!hasScenes}
            onClick={() => downloadText(`${safeFileName(project.name)}.srt`, srtFromScenes(scenes), "text/plain")}
          >
            <Download className="h-4 w-4" aria-hidden="true" /> Download SRT
          </button>
        </div>
      </section>

      {preview && hasScenes && (
        <StoryboardPreview
          scenes={scenes}
          aspect={project.aspect}
          accent={brand.accent}
          brandName={brand.name}
          projectName={project.name}
          onClose={() => setPreview(false)}
        />
      )}
      {preview && !hasScenes && (
        <p className={`${panelClass} p-4 text-sm text-[#8fa7c7]`}>Add a scene to preview the storyboard.</p>
      )}

      <section className={`${panelClass} p-4 sm:p-5`} aria-label="Draft or rebuild scenes">
        <h2 className="text-base font-semibold tracking-tight text-[#eaf2ff]">Draft or rebuild scenes</h2>
        <p className="mt-0.5 text-[13px] text-[#8fa7c7]">
          Templates fill the lines with your brand details. Replace or edit any scene after the draft is made.
        </p>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <Field label="Template">
            <select
              aria-label="Draft template"
              className={inputClass}
              value={templateId}
              onChange={(event) => setTemplateId(event.target.value)}
            >
              {templates.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Topic or angle">
            <input
              aria-label="Draft topic"
              className={inputClass}
              value={topic}
              maxLength={600}
              placeholder="e.g. a weekly report that writes itself"
              onChange={(event) => setTopic(event.target.value)}
            />
          </Field>
          <Field label="Audience">
            <input
              aria-label="Draft audience"
              className={inputClass}
              value={audience}
              maxLength={120}
              placeholder="e.g. busy team leads"
              onChange={(event) => setAudience(event.target.value)}
            />
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12px] text-[#6f88a8]">
            {brand.name || brand.offer
              ? `Brand words in use: ${[brand.name, brand.offer].filter(Boolean).join(" · ")}`
              : "Add a brand name and offer under Brand & data to fill the template words."}
          </p>
          <ConfirmButton
            label="Build draft"
            confirmLabel={`Replace ${scenes.length} ${scenes.length === 1 ? "scene" : "scenes"}?`}
            onConfirm={handleBuild}
            className={primaryBtn}
            ariaLabel="Build draft from template"
            immediate={!hasScenes}
          />
        </div>

        <div className="mt-5 border-t border-[#16263d] pt-4">
          <h3 className="text-sm font-semibold text-[#eaf2ff]">Or paste a script</h3>
          <p className="mt-0.5 text-[12px] text-[#8fa7c7]">
            Each paragraph becomes a scene. With no blank lines, every two sentences become one scene.
          </p>
          <textarea
            aria-label="Paste a script"
            className={`${inputClass} mt-2 min-h-[92px]`}
            rows={3}
            value={scriptText}
            placeholder="Paste your script or voiceover here…"
            onChange={(event) => setScriptText(event.target.value)}
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] text-[#6f88a8]">Timing is estimated at {150} words per minute.</span>
            <ConfirmButton
              label="Split into scenes"
              confirmLabel={`Replace ${scenes.length} ${scenes.length === 1 ? "scene" : "scenes"}?`}
              onConfirm={handleSplitScript}
              className={secondaryBtn}
              ariaLabel="Split script into scenes"
              immediate={!hasScenes}
            />
          </div>
        </div>

        <div className="mt-5 border-t border-[#16263d] pt-4">
          <h3 className="text-sm font-semibold text-[#eaf2ff]">Save these scenes as a template</h3>
          <p className="mt-0.5 text-[12px] text-[#8fa7c7]">
            Keep this scene order and structure for new projects. Placeholder words like {"{topic}"} stay as
            placeholders.
          </p>
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <Field label="Template name" className="min-w-[220px] flex-1">
              <input
                aria-label="Template name"
                className={inputClass}
                value={templateName}
                maxLength={50}
                placeholder="e.g. Weekly demo in 5 beats"
                onChange={(event) => setTemplateName(event.target.value)}
              />
            </Field>
            <button type="button" className={secondaryBtn} disabled={!hasScenes} onClick={handleSaveTemplate}>
              Save as template
            </button>
          </div>
        </div>
        {note && (
          <p role="status" className="mt-3 rounded-lg border border-[#234b80] bg-[#0d2240] px-3 py-2 text-[12px] text-[#a9d1ff]">
            {note}
          </p>
        )}
      </section>

      <section aria-label="Scenes" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold tracking-tight text-[#eaf2ff]">
            Scenes <span className="font-normal text-[#6f88a8]">({scenes.length})</span>
          </h2>
          <button
            type="button"
            className={secondaryBtn}
            disabled={scenes.length >= MAX_SCENES}
            onClick={() =>
              onUpdate((current) => ({
                ...current,
                scenes: addScene(current.scenes, { id: `scene-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, seconds: 5 }),
              }))
            }
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Add scene
          </button>
        </div>

        {!hasScenes && (
          <p className="rounded-xl border border-dashed border-[#223650] px-4 py-8 text-center text-sm text-[#8fa7c7]">
            No scenes yet. Build a draft from a template or paste a script above.
          </p>
        )}

        {scenes.map((scene, index) => {
          const tint = sceneKindTint(scene.kind);
          const label = scene.title || `Scene ${index + 1}`;
          return (
            <article key={scene.id} aria-label={`Scene ${index + 1}: ${label}`} className={`${panelClass} overflow-hidden`}>
              <div className="h-1 w-full" style={{ backgroundColor: tint }} aria-hidden="true" />
              <div className="p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-bold text-[#061326]" style={{ backgroundColor: tint }}>
                    {index + 1}
                  </span>
                  <select
                    aria-label={`Scene ${index + 1} type`}
                    className={`${inputClass} w-auto py-1.5 text-[12px]`}
                    value={scene.kind}
                    onChange={(event) => patchScene(scene.id, { kind: event.target.value as SceneKind })}
                  >
                    {SCENE_KINDS.map((kind) => (
                      <option key={kind.id} value={kind.id}>
                        {kind.label}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1.5 text-[12px] text-[#8fa7c7]">
                    <span>Seconds</span>
                    <input
                      aria-label={`Scene ${index + 1} seconds`}
                      type="number"
                      min={1}
                      max={300}
                      step={1}
                      className={`${inputClass} w-20 py-1.5 text-right text-[12px]`}
                      value={scene.seconds}
                      onChange={(event) => {
                        const value = Number(event.target.value);
                        if (Number.isFinite(value)) patchScene(scene.id, { seconds: value });
                      }}
                    />
                  </label>
                  <div className="ml-auto flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      className={ghostBtn}
                      disabled={index === 0}
                      aria-label={`Move scene ${index + 1} up`}
                      onClick={() => onUpdate((current) => ({ ...current, scenes: moveScene(current.scenes, index, -1) }))}
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" /> Up
                    </button>
                    <button
                      type="button"
                      className={ghostBtn}
                      disabled={index === scenes.length - 1}
                      aria-label={`Move scene ${index + 1} down`}
                      onClick={() => onUpdate((current) => ({ ...current, scenes: moveScene(current.scenes, index, 1) }))}
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" /> Down
                    </button>
                    <button
                      type="button"
                      className={ghostBtn}
                      disabled={scenes.length >= MAX_SCENES}
                      aria-label={`Duplicate scene ${index + 1}`}
                      onClick={() =>
                        onUpdate((current) => ({
                          ...current,
                          scenes: duplicateScene(
                            current.scenes,
                            scene.id,
                            `scene-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
                          ),
                        }))
                      }
                    >
                      <CopyIcon className="h-3.5 w-3.5" aria-hidden="true" /> Duplicate
                    </button>
                    <ConfirmButton
                      label="Delete"
                      confirmLabel="Confirm delete"
                      ariaLabel={`Delete scene ${index + 1}`}
                      className={ghostBtn}
                      onConfirm={() => onUpdate((current) => ({ ...current, scenes: removeScene(current.scenes, scene.id) }))}
                    />
                  </div>
                </div>

                <div className="mt-3 grid gap-3 lg:grid-cols-2">
                  <Field label="Narration (spoken words)">
                    <textarea
                      aria-label={`Scene ${index + 1} narration`}
                      className={`${inputClass} min-h-[96px] leading-6`}
                      rows={4}
                      value={scene.narration}
                      placeholder="What do you say on camera?"
                      onChange={(event) => patchScene(scene.id, { narration: event.target.value })}
                    />
                  </Field>
                  <div className="grid gap-3">
                    <Field label="Scene title">
                      <input
                        aria-label={`Scene ${index + 1} title`}
                        className={inputClass}
                        value={scene.title}
                        maxLength={80}
                        placeholder="e.g. Name the myth"
                        onChange={(event) => patchScene(scene.id, { title: event.target.value })}
                      />
                    </Field>
                    <Field label="On-screen text">
                      <input
                        aria-label={`Scene ${index + 1} on-screen text`}
                        className={inputClass}
                        value={scene.onScreen}
                        maxLength={120}
                        placeholder="Short words that appear over the shot"
                        onChange={(event) => patchScene(scene.id, { onScreen: event.target.value })}
                      />
                    </Field>
                    <Field label="Visual direction">
                      <textarea
                        aria-label={`Scene ${index + 1} visual`}
                        className={`${inputClass} min-h-[60px] leading-5`}
                        rows={2}
                        value={scene.visual}
                        placeholder="What does the viewer see?"
                        onChange={(event) => patchScene(scene.id, { visual: event.target.value })}
                      />
                    </Field>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
        {hasScenes && scenes.length >= MAX_SCENES && (
          <p className="text-[12px] text-[#8fa7c7]">This project has the maximum of {MAX_SCENES} scenes.</p>
        )}
      </section>
    </div>
  );
}

function StoryboardPreview({
  scenes,
  aspect,
  accent,
  brandName,
  projectName,
  onClose,
}: {
  scenes: readonly Scene[];
  aspect: AspectId;
  accent: string;
  brandName: string;
  projectName: string;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [guides, setGuides] = useState(false);
  const safeIndex = Math.min(index, scenes.length - 1);
  const scene = scenes[safeIndex];
  const length = Math.max(1, scene?.seconds ?? 1);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setElapsed((value) => value + 0.1), 100);
    return () => window.clearInterval(timer);
  }, [playing]);

  useEffect(() => {
    if (!playing || !scene) return;
    if (elapsed < scene.seconds) return;
    if (safeIndex < scenes.length - 1) {
      setIndex(safeIndex + 1);
      setElapsed(0);
    } else {
      setPlaying(false);
      setElapsed(scene.seconds);
    }
  }, [elapsed, playing, safeIndex, scene, scenes.length]);

  function togglePlay() {
    if (!playing && safeIndex === scenes.length - 1 && elapsed >= scene.seconds - 0.05) {
      setIndex(0);
      setElapsed(0);
    }
    setPlaying((value) => !value);
  }

  function go(delta: number) {
    const next = Math.min(scenes.length - 1, Math.max(0, safeIndex + delta));
    setIndex(next);
    setElapsed(0);
    setPlaying(false);
  }

  const ratio = aspectRatioCss(aspect);
  const frameWidth =
    aspect === "16:9" ? "max-w-[560px]" : aspect === "1:1" ? "max-w-[400px]" : aspect === "4:5" ? "max-w-[330px]" : "max-w-[310px]";

  return (
    <section aria-label="Storyboard preview" className={`${panelClass} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-[#eaf2ff]">Storyboard preview</h2>
          <p className="text-[12px] text-[#8fa7c7]">
            Scene {safeIndex + 1} of {scenes.length} · {formatClock(elapsed)} / {formatClock(length)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={secondaryBtn} onClick={() => go(-1)} disabled={safeIndex === 0} aria-label="Previous scene">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous
          </button>
          <button type="button" className={primaryBtn} onClick={togglePlay} aria-label={playing ? "Pause preview" : "Play preview"}>
            {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
            {playing ? "Pause" : "Play"}
          </button>
          <button type="button" className={secondaryBtn} onClick={() => go(1)} disabled={safeIndex === scenes.length - 1} aria-label="Next scene">
            Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={secondaryBtn}
            onClick={() => {
              setIndex(0);
              setElapsed(0);
              setPlaying(false);
            }}
            aria-label="Restart preview"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> Restart
          </button>
          <button
            type="button"
            className={guides ? primaryBtn : secondaryBtn}
            aria-label="Show guides"
            aria-pressed={guides}
            onClick={() => setGuides((value) => !value)}
          >
            {guides ? "Hide guides" : "Show guides"}
          </button>
          <button
            type="button"
            className={secondaryBtn}
            aria-label="Save title card"
            onClick={() => {
              if (scene) saveTitleCard(scene, aspect, accent, brandName, `${safeFileName(projectName)}-card-${safeIndex + 1}.png`);
            }}
          >
            <Download className="h-4 w-4" aria-hidden="true" /> Title card
          </button>
          <button type="button" className={ghostBtn} onClick={onClose}>
            Close
          </button>
        </div>
      </div>

      {scene && (
        <>
          <div
            className={`relative mx-auto mt-4 w-full ${frameWidth} overflow-hidden rounded-2xl border border-[#223650] bg-[#08111f]`}
            style={{ aspectRatio: ratio }}
          >
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background: `radial-gradient(circle at 25% 15%, ${accent}38, transparent 55%), radial-gradient(circle at 85% 85%, #6cc7ff22, transparent 50%)`,
              }}
            />
            <div className="relative flex h-full flex-col justify-between gap-2 p-4">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold tracking-wider uppercase">
                <span
                  className="inline-flex items-center rounded-full border border-[#223650] bg-[#08111f]/70 px-2 py-0.5"
                  style={{ color: sceneKindTint(scene.kind) }}
                >
                  {sceneKindLabel(scene.kind)}
                </span>
                <span className="text-[#9db4d2]">{scene.title || `Scene ${safeIndex + 1}`}</span>
              </div>
              <div className="text-center">
                {scene.onScreen ? (
                  <p
                    className="text-[clamp(20px,4.5vw,32px)] leading-tight font-black text-white"
                    style={{ textShadow: `0 2px 24px ${accent}66` }}
                  >
                    {scene.onScreen}
                  </p>
                ) : (
                  <p className="text-base font-semibold text-[#6f88a8]">No on-screen text yet</p>
                )}
                <p className="mt-2 text-[11px] leading-4 text-[#93aed0]">
                  {scene.visual || "Add a visual direction to this scene."}
                </p>
              </div>
              <p className="rounded-lg bg-black/55 px-3 py-2 text-center text-[12px] leading-5 text-[#eaf2ff]">
                {scene.narration || "No narration yet."}
              </p>
            </div>
            {guides && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
                <div className="absolute inset-0 grid grid-cols-3 grid-rows-3">
                  {Array.from({ length: 9 }, (_, cell) => (
                    <div key={cell} className="border border-white/15" />
                  ))}
                </div>
                <div
                  className="absolute rounded-lg border-2 border-dashed border-[#5aa9ff]/80"
                  style={{ inset: aspect === "16:9" ? "8% 6%" : "12% 7%" }}
                />
                <span className="absolute top-[13%] left-1/2 -translate-x-1/2 rounded bg-black/60 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[#5aa9ff] uppercase">
                  Safe area
                </span>
              </div>
            )}
          </div>
          <div className="mx-auto mt-3 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-[#16263d]">
            <div
              className="h-full rounded-full transition-[width] duration-100"
              style={{ width: `${Math.min(100, (elapsed / length) * 100)}%`, backgroundColor: accent }}
            />
          </div>
          <div className="mt-3 flex justify-center">
            <span className="inline-flex items-center gap-1.5 text-[12px] text-[#6f88a8]">
              <Film className="h-3.5 w-3.5" aria-hidden="true" /> Preview uses the scene timing. No media is needed.
            </span>
          </div>
        </>
      )}
    </section>
  );
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#5aa9ff";
  const red = parseInt(clean.slice(1, 3), 16);
  const green = parseInt(clean.slice(3, 5), 16);
  const blue = parseInt(clean.slice(5, 7), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function wrapCanvasLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (!line || ctx.measureText(next).width <= maxWidth) {
      line = next;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Draws a simple title card for one scene and downloads it as a PNG file. */
function saveTitleCard(scene: Scene, aspect: AspectId, accent: string, brandName: string, fileName: string) {
  const sizes: Record<AspectId, [number, number]> = {
    "16:9": [1920, 1080],
    "1:1": [1080, 1080],
    "4:5": [1080, 1350],
    "9:16": [1080, 1920],
  };
  const [width, height] = sizes[aspect];
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const font = 'system-ui, -apple-system, "Segoe UI", sans-serif';

  ctx.fillStyle = "#08111f";
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(width * 0.25, height * 0.15, 0, width * 0.25, height * 0.15, Math.max(width, height) * 0.75);
  glow.addColorStop(0, hexToRgba(accent, 0.3));
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  const cool = ctx.createRadialGradient(width * 0.85, height * 0.85, 0, width * 0.85, height * 0.85, Math.max(width, height) * 0.65);
  cool.addColorStop(0, "rgba(108, 199, 255, 0.18)");
  cool.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = cool;
  ctx.fillRect(0, 0, width, height);

  const pad = Math.round(width * 0.09);
  const barHeight = Math.max(6, Math.round(height * 0.006));
  const barWidth = Math.round(width * 0.12);
  ctx.fillStyle = accent;
  ctx.fillRect(Math.round(width / 2 - barWidth / 2), Math.round(height * 0.08), barWidth, barHeight);

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.font = `700 ${Math.round(width * 0.032)}px ${font}`;
  ctx.fillStyle = sceneKindTint(scene.kind);
  ctx.fillText(sceneKindLabel(scene.kind).toUpperCase(), pad, Math.round(height * 0.11));

  const title = (scene.onScreen || scene.title || "Your title").trim() || "Your title";
  const maxTextWidth = width * 0.82;
  let fontSize = Math.round(width * 0.095);
  let lines: string[] = [];
  for (let step = 0; step < 14; step += 1) {
    ctx.font = `900 ${fontSize}px ${font}`;
    lines = wrapCanvasLines(ctx, title, maxTextWidth);
    const fitsWidth = lines.every((line) => ctx.measureText(line).width <= maxTextWidth);
    const fitsHeight = lines.length * fontSize * 1.14 <= height * 0.5;
    if (fitsWidth && fitsHeight) break;
    fontSize = Math.max(Math.round(width * 0.04), Math.round(fontSize * 0.9));
  }
  ctx.font = `900 ${fontSize}px ${font}`;
  lines = wrapCanvasLines(ctx, title, maxTextWidth);
  const lineHeight = fontSize * 1.14;
  let y = height / 2 - (lines.length * lineHeight) / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = hexToRgba(accent, 0.4);
  ctx.shadowBlur = Math.round(width * 0.03);
  for (const line of lines) {
    ctx.fillText(line, width / 2, y);
    y += lineHeight;
  }
  ctx.shadowBlur = 0;

  const brand = brandName.trim();
  if (brand) {
    ctx.font = `600 ${Math.round(width * 0.038)}px ${font}`;
    ctx.fillStyle = "rgba(255, 255, 255, 0.62)";
    ctx.textBaseline = "bottom";
    ctx.fillText(brand, width / 2, Math.round(height * 0.91));
  }

  canvas.toBlob((blob) => {
    if (blob) downloadBlob(fileName, blob);
  }, "image/png");
}
