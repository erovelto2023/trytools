"use client";

import { useEffect, useState, type DragEvent, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Circle,
  Copy as CopyIcon,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Unlock,
  X,
} from "lucide-react";
import {
  SCENE_COLORS,
  SCENE_DESIGN_FONTS,
  SCENE_KINDS,
  aspectRatioCss,
  countWords,
  estimateSeconds,
  formatClock,
  narrationText,
  parseScriptToScenes,
  sceneKindLabel,
  sceneKindTint,
  totalSeconds,
  type BrandKit,
  type Project,
  type PrompterHandoff,
  type Scene,
  type ScriptBrief,
  type ScriptVersion,
} from "@/lib/clipwright";
import {
  CAMERA_ANGLES,
  CAMERA_MOVEMENTS,
  COMPOSITION_OPTIONS,
  LIGHTING_OPTIONS,
  MOOD_OPTIONS,
  MUSIC_MOODS,
  SCENE_BG_COLORS,
  SCRIPT_ACTIONS,
  SHOT_TYPES,
  STORYBOARD_TABS,
  TRANSITION_OPTIONS,
  VOICE_TONES,
  addScriptVersion,
  approvedVersionOf,
  buildPrompterHandoff,
  compareScripts,
  makeProposal,
  makeScriptVersion,
  sceneNarrationDuration,
  sceneTimes,
  scriptStatusOf,
  transferMediaCatalog,
  type AiProposal,
  type PrompterFormat,
} from "@/lib/clipwright-storyboard";
import { TEXT_ANIMATIONS, TEXT_FONTS } from "@/lib/clipwright-timeline";
import { loadClipMedia } from "@/lib/clipwright-media";
import { ConfirmButton, CopyButton, Field, ghostBtn, inputClass, panelClass, primaryBtn, secondaryBtn } from "./ui";

export type SceneView = "grid" | "list" | "timeline";
export type EditorTab = (typeof STORYBOARD_TABS)[number]["id"];

const smallBtn =
  "inline-flex items-center justify-center gap-1 rounded-lg border border-[#1e3552] bg-[#0f1f35] px-2 py-1 text-[11px] font-medium text-[#a9c0dd] transition hover:border-[#2c4b73] hover:bg-[#142b47] hover:text-[#eaf2ff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none";

/* ------------------------------------------------------------------ */
/* Scene card                                                          */
/* ------------------------------------------------------------------ */

export type SceneCardProps = {
  scene: Scene;
  index: number;
  total: number;
  view: SceneView;
  selected: boolean;
  editing: boolean;
  dragging: boolean;
  dragOver: boolean;
  draggable: boolean;
  startSec: number;
  endSec: number;
  onSelect: (id: string, checked: boolean) => void;
  onEdit: () => void;
  onPreview: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMove: (delta: -1 | 1) => void;
  onInsert: (where: "before" | "after") => void;
  onGenerateVisual: () => void;
  onToggleComplete: () => void;
  onToggleLock: () => void;
  onToggleHidden: () => void;
  onChangeColor: (value: string) => void;
  onDragStart: (event: DragEvent<HTMLElement>) => void;
  onDragOver: (event: DragEvent<HTMLElement>) => void;
  onDrop: (event: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
};

export function SceneCard({
  scene,
  index,
  total,
  view,
  selected,
  editing,
  dragging,
  dragOver,
  draggable,
  startSec,
  endSec,
  onSelect,
  onEdit,
  onPreview,
  onDuplicate,
  onDelete,
  onMove,
  onInsert,
  onGenerateVisual,
  onToggleComplete,
  onToggleLock,
  onToggleHidden,
  onChangeColor,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: SceneCardProps) {
  const n = index + 1;
  const label = scene.title.trim() || sceneKindLabel(scene.kind);
  const kindLabel = scene.heading === "chapter" ? "Chapter" : scene.heading === "section" ? "Section heading" : sceneKindLabel(scene.kind);
  const tint = scene.color || sceneKindTint(scene.kind);
  const statusLabel = scene.completed ? "Complete" : "In progress";
  const mediaLabel = scene.mediaName ? `Media: ${scene.mediaName}` : scene.mediaId ? "Media assigned" : "No media";

  return (
    <article
      aria-label={`Scene ${n}: ${label}`}
      aria-current={editing ? "true" : undefined}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={`${panelClass} relative flex flex-col overflow-hidden transition motion-reduce:transition-none ${
        editing ? "ring-2 ring-[#5aa9ff]/70" : ""
      } ${dragging ? "opacity-50" : ""} ${dragOver ? "ring-2 ring-[#308CF0]" : ""} ${
        view === "list" ? "flex-row flex-wrap sm:flex-nowrap" : ""
      } ${scene.hidden ? "opacity-60" : ""}`}
      style={view === "timeline" ? { minWidth: `${Math.max(210, Math.round(scene.seconds * 26))}px` } : undefined}
    >
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: scene.color || "transparent" }} />
      <div
        aria-hidden="true"
        className={`relative shrink-0 overflow-hidden bg-[#08111f] ${view === "list" ? "w-28 sm:w-40" : "h-24 w-full"}`}
        style={{
          background: `radial-gradient(circle at 22% 20%, ${tint}55, transparent 60%), linear-gradient(135deg, #0c1a2e, #08111f)`,
        }}
      >
        <div className="flex h-full flex-col justify-between p-2">
          <div className="flex items-center justify-between gap-1">
            <span className="rounded-md bg-black/45 px-1.5 py-0.5 text-[10px] font-bold text-[#eaf2ff]">#{n}</span>
            <span className="inline-flex items-center gap-1 rounded-md bg-black/45 px-1.5 py-0.5 text-[10px] font-semibold" style={{ color: tint }}>
              {kindLabel}
            </span>
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold text-[#eaf2ff]">{scene.onScreen || scene.title || `Scene ${n}`}</p>
            <p className="text-[10px] text-[#93a9c5]">{formatClock(startSec)} – {formatClock(endSec)}</p>
          </div>
        </div>
        {scene.hidden && (
          <span aria-hidden="true" className="absolute top-1 right-1 rounded bg-black/70 px-1 text-[9px] font-semibold text-[#f0a64a]">
            Hidden
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-3">
        <div className="flex items-start gap-2">
          <input
            type="checkbox"
            aria-label={`Select scene ${n}`}
            checked={selected}
            onChange={(event) => onSelect(scene.id, event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[#308CF0]"
          />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-semibold text-[#eaf2ff]" title={label}>
              {label}
            </h3>
            <p className="text-[11px] text-[#93a9c5]">
              Scene {n} · {kindLabel} · {scene.seconds}s
            </p>
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${
              scene.completed
                ? "border-[#22b88a]/40 bg-[#22b88a]/10 text-[#22b88a]"
                : "border-[#1e3552] bg-[#0c1729] text-[#93a9c5]"
            }`}
          >
            {scene.completed ? <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> : <Circle className="h-3 w-3" aria-hidden="true" />}
            {statusLabel}
          </span>
        </div>

        <div className="mt-2 space-y-1">
          <p className="line-clamp-2 text-[12px] leading-4 text-[#c3d4ea]">
            {scene.narration.trim() || <span className="text-[#6f88a8]">No narration yet.</span>}
          </p>
          <p className="truncate text-[11px] text-[#8fb3dd]">
            <span className="text-[#6f88a8]">On-screen: </span>
            {scene.onScreen.trim() || <span className="text-[#6f88a8]">None</span>}
          </p>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 font-medium ${
              scene.mediaId ? "border-[#308CF0]/40 bg-[#308CF0]/10 text-[#8fc4ff]" : "border-[#1e3552] bg-[#0c1729] text-[#6f88a8]"
            }`}
          >
            {mediaLabel}
          </span>
          {scene.locked && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#f0a64a]/40 bg-[#f0a64a]/10 px-1.5 py-0.5 font-medium text-[#f0a64a]">
              <Lock className="h-2.5 w-2.5" aria-hidden="true" /> Locked
            </span>
          )}
          {scene.groupId && (
            <span className="rounded-full border border-[#c9a7ff]/40 bg-[#c9a7ff]/10 px-1.5 py-0.5 font-medium text-[#c9a7ff]">Grouped</span>
          )}
          {scene.pauseBefore > 0 || scene.pauseAfter > 0 ? (
            <span className="rounded-full border border-[#1e3552] bg-[#0c1729] px-1.5 py-0.5 text-[#93a9c5]">Pauses</span>
          ) : null}
        </div>

        {view === "timeline" && (
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#0c1729]" aria-hidden="true">
            <div className="h-full rounded-full" style={{ width: `${Math.min(100, (scene.seconds / 15) * 100)}%`, backgroundColor: tint }} />
          </div>
        )}

        <div className="mt-2.5 flex flex-wrap items-center gap-1 border-t border-[#16283f] pt-2">
          <button type="button" className={smallBtn} aria-label={`Edit scene ${n}`} title="Edit scene" onClick={onEdit} disabled={scene.locked}>
            <Pencil className="h-3 w-3" aria-hidden="true" /> Edit
          </button>
          <button type="button" className={smallBtn} aria-label={`Preview scene ${n}`} title="Preview scene" onClick={onPreview}>
            <Play className="h-3 w-3" aria-hidden="true" /> Preview
          </button>
          <button type="button" className={smallBtn} aria-label={`Duplicate scene ${n}`} title="Duplicate scene" onClick={onDuplicate}>
            <CopyIcon className="h-3 w-3" aria-hidden="true" /> Duplicate
          </button>
          <button type="button" className={smallBtn} aria-label={`Move scene ${n} up`} title="Move up" onClick={() => onMove(-1)} disabled={index === 0}>
            <ArrowUp className="h-3 w-3" aria-hidden="true" />
          </button>
          <button type="button" className={smallBtn} aria-label={`Move scene ${n} down`} title="Move down" onClick={() => onMove(1)} disabled={index === total - 1}>
            <ArrowDown className="h-3 w-3" aria-hidden="true" />
          </button>
          <button type="button" className={smallBtn} aria-label={`Insert scene before ${n}`} title="Insert before" onClick={() => onInsert("before")}>
            <Plus className="h-3 w-3" aria-hidden="true" /> Before
          </button>
          <button type="button" className={smallBtn} aria-label={`Insert scene after ${n}`} title="Insert after" onClick={() => onInsert("after")}>
            <Plus className="h-3 w-3" aria-hidden="true" /> After
          </button>
          <button type="button" className={smallBtn} aria-label={`Generate visual for scene ${n}`} title="Generate a visual direction" onClick={onGenerateVisual} disabled={scene.locked}>
            <Sparkles className="h-3 w-3" aria-hidden="true" /> Visual
          </button>
          <button
            type="button"
            className={smallBtn}
            aria-label={scene.completed ? `Mark scene ${n} incomplete` : `Mark scene ${n} complete`}
            aria-pressed={scene.completed}
            title={scene.completed ? "Mark incomplete" : "Mark complete"}
            onClick={onToggleComplete}
            disabled={scene.locked && !scene.completed}
          >
            {scene.completed ? <Circle className="h-3 w-3" aria-hidden="true" /> : <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
            {scene.completed ? "Incomplete" : "Complete"}
          </button>
          <button
            type="button"
            className={smallBtn}
            aria-label={scene.locked ? `Unlock scene ${n}` : `Lock scene ${n}`}
            aria-pressed={scene.locked}
            title={scene.locked ? "Unlock scene" : "Lock scene"}
            onClick={onToggleLock}
          >
            {scene.locked ? <Unlock className="h-3 w-3" aria-hidden="true" /> : <Lock className="h-3 w-3" aria-hidden="true" />}
          </button>
          <button
            type="button"
            className={smallBtn}
            aria-label={scene.hidden ? `Show scene ${n}` : `Hide scene ${n}`}
            aria-pressed={scene.hidden}
            title={scene.hidden ? "Show in preview and handoffs" : "Hide from preview and handoffs"}
            onClick={onToggleHidden}
          >
            {scene.hidden ? <Eye className="h-3 w-3" aria-hidden="true" /> : <EyeOff className="h-3 w-3" aria-hidden="true" />}
          </button>
          <select
            aria-label={`Scene ${n} color`}
            title="Color code"
            value={scene.color}
            onChange={(event) => onChangeColor(event.target.value)}
            disabled={scene.locked}
            className="h-6 rounded-lg border border-[#1e3552] bg-[#0f1f35] px-1 text-[11px] text-[#c3d4ea]"
          >
            {SCENE_BG_COLORS.map((color) => (
              <option key={color.value} value={color.value}>
                {color.label}
              </option>
            ))}
          </select>
          <ConfirmButton
            label="Delete"
            confirmLabel="Confirm delete"
            ariaLabel={`Delete scene ${n}`}
            className={smallBtn}
            onConfirm={onDelete}
            disabled={scene.locked}
            title={scene.locked ? "Unlock this scene to delete it." : "Delete scene"}
          />
        </div>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Scene editor                                                        */
/* ------------------------------------------------------------------ */

export type SceneEditorProps = {
  project: Project;
  brand: BrandKit;
  scenes: readonly Scene[];
  scene: Scene;
  index: number;
  tab: EditorTab;
  onTab: (tab: EditorTab) => void;
  onChange: (patch: Partial<Scene>, live?: boolean) => void;
  onClose: () => void;
  onDuplicate: () => void;
  onSplit: () => void;
  onMerge: () => void;
  onDelete: () => void;
  onPreview: () => void;
  onGenerateVisual: () => void;
  onUpload: (sceneId: string, kind: "video" | "image", files: FileList | null) => Promise<boolean>;
  onNotice: (message: string) => void;
};

export function SceneEditor({
  project,
  brand,
  scenes,
  scene,
  index,
  tab,
  onTab,
  onChange,
  onClose,
  onDuplicate,
  onSplit,
  onMerge,
  onDelete,
  onPreview,
  onGenerateVisual,
  onUpload,
  onNotice,
}: SceneEditorProps) {
  const n = index + 1;
  const al = (name: string) => `Scene ${n} ${name}`;
  const locked = scene.locked;
  const times = sceneTimes(scenes);
  const info = times.find((entry) => entry.scene.id === scene.id);
  const catalog = transferMediaCatalog(project);
  const visualMedia = catalog.filter((item) => item.kind === "video" || item.kind === "image");
  const imageMedia = catalog.filter((item) => item.kind === "image");
  const audioMedia = catalog.filter((item) => item.kind === "audio");
  const [uploading, setUploading] = useState<"" | "video" | "image">("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewError, setPreviewError] = useState("");
  const assigned = visualMedia.find((item) => item.id === scene.mediaId);

  useEffect(() => {
    let cancelled = false;
    let url = "";
    setPreviewUrl("");
    setPreviewError("");
    if (!assigned) return;
    (async () => {
      try {
        const blobs = await loadClipMedia(project.id);
        const blob = blobs[assigned.id];
        if (cancelled) return;
        if (!blob) {
          setPreviewError("This media item is a catalog entry. Its file is not stored in this browser.");
          return;
        }
        url = URL.createObjectURL(blob);
        setPreviewUrl(url);
      } catch {
        if (!cancelled) setPreviewError("The media preview could not load.");
      }
    })();
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [project.id, assigned]);

  async function handleUpload(kind: "video" | "image", files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(kind);
    const ok = await onUpload(scene.id, kind, files);
    setUploading("");
    if (ok) onNotice(kind === "video" ? "Video added to the project and assigned to this scene." : "Image added to the project and assigned to this scene.");
  }

  const font = TEXT_FONTS.find((entry) => entry.id === scene.designFont) ?? TEXT_FONTS[0];
  const accent = scene.accentColor || brand.accent || "#308CF0";
  const justify = scene.textPlacement === "top" ? "justify-start" : scene.textPlacement === "bottom" ? "justify-end" : "justify-center";

  return (
    <section className={`${panelClass} overflow-hidden`} aria-label="Scene editor">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#16283f] bg-[#0c1729] px-3 py-2.5 sm:px-4">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-[#eaf2ff]">
            Scene editor · Scene {n} of {scenes.length}
          </h3>
          <p className="truncate text-[11px] text-[#93a9c5]">
            {scene.title || "Untitled scene"} · {scene.seconds}s · {formatClock(info?.startSec ?? 0)} – {formatClock(info?.endSec ?? scene.seconds)}
            {scene.completed ? " · Complete" : ""}
            {scene.locked ? " · Locked" : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" className={secondaryBtn} onClick={onPreview}>
            <Play className="h-3.5 w-3.5" aria-hidden="true" /> Preview scene
          </button>
          <button type="button" className={secondaryBtn} onClick={onDuplicate} disabled={locked}>
            Duplicate
          </button>
          <button type="button" className={secondaryBtn} onClick={onSplit} disabled={locked || scenes.length >= 40} title="Split this scene into two">
            Split
          </button>
          <button type="button" className={secondaryBtn} onClick={onMerge} disabled={locked || index >= scenes.length - 1} title="Merge this scene with the next one">
            Merge with next
          </button>
          <ConfirmButton label="Delete" confirmLabel="Confirm delete" ariaLabel={`Delete open scene ${n}`} className={ghostBtn} onConfirm={onDelete} disabled={locked} />
          <button type="button" className={ghostBtn} onClick={onClose} aria-label="Close scene editor" title="Close scene editor">
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {locked && (
        <p className="border-b border-[#f0a64a]/30 bg-[#f0a64a]/10 px-4 py-2 text-[12px] text-[#f0a64a]">
          This scene is locked. Unlock it on the card to edit its fields, split it, or delete it.
        </p>
      )}

      <div role="tablist" aria-label="Scene editor tabs" className="flex gap-1 overflow-x-auto border-b border-[#16283f] px-2 pt-2">
        {STORYBOARD_TABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={tab === entry.id}
            aria-label={`Scene tab ${entry.label}`}
            onClick={() => onTab(entry.id)}
            className={`shrink-0 rounded-t-lg px-3 py-1.5 text-[12px] font-medium transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff] ${
              tab === entry.id ? "bg-[#15243a] text-[#eaf2ff] shadow-[inset_0_2px_0_#308CF0]" : "text-[#93a9c5] hover:bg-[#101d31] hover:text-[#eaf2ff]"
            }`}
          >
            {entry.label}
          </button>
        ))}
      </div>

      <div className="p-3 sm:p-4">
        {/* Content */}
        <div role="tabpanel" aria-label="Content" className={tab === "content" ? "grid gap-3 lg:grid-cols-2" : "hidden"}>
          <Field label="Scene title">
            <input aria-label={al("title")} className={inputClass} value={scene.title} maxLength={80} disabled={locked} placeholder="e.g. Name the myth" onChange={(event) => onChange({ title: event.target.value }, true)} />
          </Field>
          <Field label="Scene type">
            <select aria-label={al("type")} className={inputClass} value={scene.kind} disabled={locked} onChange={(event) => onChange({ kind: event.target.value as Scene["kind"] }, false)}>
              {SCENE_KINDS.map((kind) => (
                <option key={kind.id} value={kind.id}>
                  {kind.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Narration (spoken words)" className="lg:col-span-2">
            <textarea aria-label={al("narration")} className={`${inputClass} min-h-[96px] leading-6`} rows={4} maxLength={2000} value={scene.narration} disabled={locked} placeholder="What do you say on camera?" onChange={(event) => onChange({ narration: event.target.value }, true)} />
          </Field>
          <Field label="Dialogue">
            <textarea aria-label={al("dialogue")} className={`${inputClass} min-h-[72px] leading-5`} rows={3} maxLength={600} value={scene.dialogue} disabled={locked} placeholder="Words spoken by a character or client" onChange={(event) => onChange({ dialogue: event.target.value }, true)} />
          </Field>
          <Field label="On-screen text">
            <input aria-label={al("on-screen text")} className={inputClass} value={scene.onScreen} maxLength={120} disabled={locked} placeholder="Short words that appear over the shot" onChange={(event) => onChange({ onScreen: event.target.value }, true)} />
          </Field>
          <Field label="Supporting text">
            <input aria-label={al("supporting text")} className={inputClass} value={scene.supportingText} maxLength={160} disabled={locked} placeholder="Small label or subtitle" onChange={(event) => onChange({ supportingText: event.target.value }, true)} />
          </Field>
          <Field label="Call to action">
            <input aria-label={al("call to action")} className={inputClass} value={scene.cta} maxLength={160} disabled={locked} placeholder="e.g. Visit the site today" onChange={(event) => onChange({ cta: event.target.value }, true)} />
          </Field>
          <Field label="Scene notes" className="lg:col-span-2">
            <textarea aria-label={al("notes")} className={`${inputClass} min-h-[60px] leading-5`} rows={2} maxLength={600} value={scene.notes} disabled={locked} placeholder="Production notes. These never go into the Prompter script." onChange={(event) => onChange({ notes: event.target.value }, true)} />
          </Field>
        </div>

        {/* Visual direction */}
        <div role="tabpanel" aria-label="Visual direction" className={tab === "visual" ? "grid gap-3 lg:grid-cols-2" : "hidden"}>
          <Field label="Visual description" className="lg:col-span-2">
            <textarea aria-label={al("visual")} className={`${inputClass} min-h-[70px] leading-5`} rows={3} maxLength={300} value={scene.visual} disabled={locked} placeholder="What does the viewer see?" onChange={(event) => onChange({ visual: event.target.value }, true)} />
          </Field>
          <SelectField label="Shot type" aria-label={al("shot type")} value={scene.shotType} options={SHOT_TYPES} disabled={locked} onChange={(value) => onChange({ shotType: value }, false)} />
          <SelectField label="Camera angle" aria-label={al("camera angle")} value={scene.cameraAngle} options={CAMERA_ANGLES} disabled={locked} onChange={(value) => onChange({ cameraAngle: value }, false)} />
          <SelectField label="Camera movement" aria-label={al("camera movement")} value={scene.cameraMovement} options={CAMERA_MOVEMENTS} disabled={locked} onChange={(value) => onChange({ cameraMovement: value }, false)} />
          <SelectField label="Lighting" aria-label={al("lighting")} value={scene.lighting} options={LIGHTING_OPTIONS} disabled={locked} onChange={(value) => onChange({ lighting: value }, false)} />
          <SelectField label="Mood" aria-label={al("mood")} value={scene.mood} options={MOOD_OPTIONS} disabled={locked} onChange={(value) => onChange({ mood: value }, false)} />
          <SelectField label="Composition" aria-label={al("composition")} value={scene.composition} options={COMPOSITION_OPTIONS} disabled={locked} onChange={(value) => onChange({ composition: value }, false)} />
          <Field label="Subject">
            <input aria-label={al("subject")} className={inputClass} value={scene.subject} maxLength={160} disabled={locked} placeholder="Who or what is in frame?" onChange={(event) => onChange({ subject: event.target.value }, true)} />
          </Field>
          <Field label="Location">
            <input aria-label={al("location")} className={inputClass} value={scene.location} maxLength={160} disabled={locked} placeholder="Where does it take place?" onChange={(event) => onChange({ location: event.target.value }, true)} />
          </Field>
          <Field label="Background" className="lg:col-span-2">
            <input aria-label={al("background")} className={inputClass} value={scene.background} maxLength={200} disabled={locked} placeholder="Setting behind the subject" onChange={(event) => onChange({ background: event.target.value }, true)} />
          </Field>
          <div className="lg:col-span-2">
            <button type="button" className={secondaryBtn} onClick={onGenerateVisual} disabled={locked}>
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Generate visual direction
            </button>
            <span className="ml-2 text-[11px] text-[#6f88a8]">Fills empty visual fields from the scene content. Existing text is kept.</span>
          </div>
        </div>

        {/* Media */}
        <div role="tabpanel" aria-label="Media" className={tab === "media" ? "grid gap-3 lg:grid-cols-2" : "hidden"}>
          <div className="space-y-3">
            <Field label="Media assignment">
              <select
                aria-label={al("media")}
                className={inputClass}
                value={assigned ? scene.mediaId : ""}
                disabled={locked || uploading !== ""}
                onChange={(event) => {
                  const item = visualMedia.find((entry) => entry.id === event.target.value);
                  onChange({ mediaId: item?.id ?? "", mediaName: item?.name ?? "" }, false);
                }}
              >
                <option value="">No media assigned</option>
                {visualMedia.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.kind === "image" ? "Image" : "Video"}: {item.name}
                  </option>
                ))}
              </select>
            </Field>
            <div className="flex flex-wrap gap-2">
              <label className={`${secondaryBtn} cursor-pointer ${locked || uploading !== "" ? "pointer-events-none opacity-40" : ""}`}>
                {uploading === "video" ? "Uploading…" : "Upload video"}
                <input
                  type="file"
                  accept="video/*"
                  aria-label={al("video upload")}
                  className="sr-only"
                  disabled={locked || uploading !== ""}
                  onChange={(event) => {
                    const files = event.target.files;
                    void handleUpload("video", files);
                    event.target.value = "";
                  }}
                />
              </label>
              <label className={`${secondaryBtn} cursor-pointer ${locked || uploading !== "" ? "pointer-events-none opacity-40" : ""}`}>
                {uploading === "image" ? "Uploading…" : "Upload image"}
                <input
                  type="file"
                  accept="image/*"
                  aria-label={al("image upload")}
                  className="sr-only"
                  disabled={locked || uploading !== ""}
                  onChange={(event) => {
                    const files = event.target.files;
                    void handleUpload("image", files);
                    event.target.value = "";
                  }}
                />
              </label>
              {scene.mediaId && (
                <button type="button" className={ghostBtn} onClick={() => onChange({ mediaId: "", mediaName: "" }, false)} disabled={locked}>
                  Remove media
                </button>
              )}
            </div>
            <Field label="Logo and graphics">
              <select
                aria-label={al("logo or graphic")}
                className={inputClass}
                value={assigned && assigned.kind === "image" ? scene.mediaId : ""}
                disabled={locked || imageMedia.length === 0}
                onChange={(event) => {
                  const item = imageMedia.find((entry) => entry.id === event.target.value);
                  onChange({ mediaId: item?.id ?? "", mediaName: item?.name ?? "" }, false);
                }}
              >
                <option value="">{imageMedia.length === 0 ? "No images in the media library yet" : "None"}</option>
                {imageMedia.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </Field>
            <p className="text-[11px] text-[#6f88a8]">Uploaded files are stored with this project. Replace the media with the selector above to change it.</p>
          </div>
          <div className="space-y-3">
            <div className="overflow-hidden rounded-xl border border-[#1c3049] bg-[#08111f]">
              <div className="flex items-center justify-between border-b border-[#16283f] px-3 py-1.5 text-[11px] text-[#93a9c5]">
                <span>Media preview</span>
                <span className="truncate pl-2 text-[#c3d4ea]">{assigned ? assigned.name : "No media assigned"}</span>
              </div>
              <div className="grid min-h-[150px] place-items-center bg-[#0a1424] p-2">
                {!assigned ? (
                  <p className="px-3 text-center text-[12px] text-[#6f88a8]">Choose media from the library or upload a video or image for this scene.</p>
                ) : previewUrl && assigned.kind === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={previewUrl} alt={assigned.name} className="max-h-56 w-auto max-w-full rounded-lg object-contain" />
                ) : previewUrl && assigned.kind === "video" ? (
                  <video src={previewUrl} controls className="max-h-56 w-full rounded-lg" aria-label={`Media preview for scene ${n}`} />
                ) : (
                  <p className="px-3 text-center text-[12px] text-[#6f88a8]">{previewError || "Loading media preview…"}</p>
                )}
              </div>
            </div>
            <div className="rounded-xl border border-dashed border-[#223650] bg-[#0c1729] p-3">
              <p className="text-[11px] font-semibold tracking-wider text-[#6f88a8] uppercase">Not connected in this offline studio</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className={secondaryBtn} disabled title="Stock footage needs a stock media provider. It is not connected.">
                  Stock footage
                </button>
                <button type="button" className={secondaryBtn} disabled title="AI image generation needs an image service. It is not connected.">
                  AI-generated imagery
                </button>
                <button type="button" className={secondaryBtn} disabled title="AI video generation needs a video service. It is not connected.">
                  AI-generated video
                </button>
              </div>
              <p className="mt-2 text-[11px] text-[#6f88a8]">Use Upload video, Upload image, or the media library instead.</p>
            </div>
          </div>
        </div>

        {/* Audio */}
        <div role="tabpanel" aria-label="Audio" className={tab === "audio" ? "grid gap-3 lg:grid-cols-2" : "hidden"}>
          <SelectField
            label="Voiceover (audio from the library)"
            aria-label={al("voiceover")}
            value={scene.voiceId}
            options={[{ value: "", label: audioMedia.length ? "None" : "No audio in the library yet" }, ...audioMedia.map((item) => ({ value: item.id, label: item.name }))]}
            disabled={locked}
            onChange={(value) => onChange({ voiceId: value }, false)}
          />
          <SelectField
            label="Dialogue audio"
            aria-label={al("dialogue audio")}
            value={scene.dialogueId}
            options={[{ value: "", label: audioMedia.length ? "None" : "No audio in the library yet" }, ...audioMedia.map((item) => ({ value: item.id, label: item.name }))]}
            disabled={locked}
            onChange={(value) => onChange({ dialogueId: value }, false)}
          />
          <SelectField
            label="Music"
            aria-label={al("music")}
            value={scene.musicId}
            options={[{ value: "", label: audioMedia.length ? "None" : "No audio in the library yet" }, ...audioMedia.map((item) => ({ value: item.id, label: item.name }))]}
            disabled={locked}
            onChange={(value) => onChange({ musicId: value }, false)}
          />
          <Field label="Sound effects">
            <input aria-label={al("sound effects")} className={inputClass} value={scene.sfx} maxLength={160} disabled={locked} placeholder="e.g. Soft whoosh on the cut" onChange={(event) => onChange({ sfx: event.target.value }, true)} />
          </Field>
          <SelectField label="Voice settings" aria-label={al("voice tone")} value={scene.voiceTone} options={VOICE_TONES} disabled={locked} onChange={(value) => onChange({ voiceTone: value }, false)} />
          <SelectField label="Music mood" aria-label={al("music mood")} value={scene.musicMood} options={MUSIC_MOODS} disabled={locked} onChange={(value) => onChange({ musicMood: value }, false)} />
          <Field label="Audio notes" className="lg:col-span-2">
            <textarea aria-label={al("audio notes")} className={`${inputClass} min-h-[60px] leading-5`} rows={2} maxLength={400} value={scene.audioNote} disabled={locked} placeholder="Mix notes, levels, or timing. These stay out of the Prompter script." onChange={(event) => onChange({ audioNote: event.target.value }, true)} />
          </Field>
          {audioMedia.length === 0 && (
            <p className="text-[11px] text-[#6f88a8] lg:col-span-2">Add audio files in the Editor media library to assign voiceover, dialogue, or music here.</p>
          )}
        </div>

        {/* Timing */}
        <div role="tabpanel" aria-label="Timing" className={tab === "timing" ? "grid gap-3 lg:grid-cols-2" : "hidden"}>
          <Field label="Scene duration (seconds)">
            <input
              aria-label={al("seconds")}
              type="number"
              min={1}
              max={300}
              step={0.5}
              className={inputClass}
              value={scene.seconds}
              disabled={locked}
              onChange={(event) => onChange({ seconds: Number(event.target.value) }, false)}
            />
          </Field>
          <Field label="Narration duration (seconds, 0 = auto)">
            <input
              aria-label={al("narration duration")}
              type="number"
              min={0}
              max={300}
              step={0.5}
              className={inputClass}
              value={scene.narrationDuration}
              disabled={locked}
              onChange={(event) => onChange({ narrationDuration: Number(event.target.value) }, false)}
            />
            <p className="mt-1 text-[11px] text-[#6f88a8]">
              {scene.narrationDuration > 0 ? "Using the set duration." : `Auto from narration: ${sceneNarrationDuration(scene)}s`}
              {scene.narrationDuration > scene.seconds ? ` Longer than the scene (${scene.seconds}s).` : ""}
            </p>
          </Field>
          <div className="rounded-xl border border-[#1c3049] bg-[#0c1729] px-3 py-2.5 text-[12px]">
            <p className="text-[10px] font-semibold tracking-wider text-[#6f88a8] uppercase">Start time</p>
            <p aria-label={al("start time")} className="mt-0.5 font-mono text-[13px] text-[#eaf2ff]">
              {formatClock(info?.startSec ?? 0)} <span className="text-[11px] text-[#6f88a8]">({(info?.startSec ?? 0).toFixed(1)}s)</span>
            </p>
          </div>
          <div className="rounded-xl border border-[#1c3049] bg-[#0c1729] px-3 py-2.5 text-[12px]">
            <p className="text-[10px] font-semibold tracking-wider text-[#6f88a8] uppercase">End time</p>
            <p aria-label={al("end time")} className="mt-0.5 font-mono text-[13px] text-[#eaf2ff]">
              {formatClock(info?.endSec ?? scene.seconds)} <span className="text-[11px] text-[#6f88a8]">({(info?.endSec ?? scene.seconds).toFixed(1)}s)</span>
            </p>
          </div>
          <SelectField label="Transition in" aria-label={al("transition in")} value={scene.transitionIn} options={TRANSITION_OPTIONS.map((item) => ({ value: item.id, label: item.label }))} disabled={locked} onChange={(value) => onChange({ transitionIn: value }, false)} />
          <SelectField label="Transition out" aria-label={al("transition out")} value={scene.transitionOut} options={TRANSITION_OPTIONS.map((item) => ({ value: item.id, label: item.label }))} disabled={locked} onChange={(value) => onChange({ transitionOut: value }, false)} />
          <Field label="Pause before narration (seconds)">
            <input aria-label={al("pause before")} type="number" min={0} max={30} step={0.5} className={inputClass} value={scene.pauseBefore} disabled={locked} onChange={(event) => onChange({ pauseBefore: Number(event.target.value) }, false)} />
          </Field>
          <Field label="Pause after narration (seconds)">
            <input aria-label={al("pause after")} type="number" min={0} max={30} step={0.5} className={inputClass} value={scene.pauseAfter} disabled={locked} onChange={(event) => onChange({ pauseAfter: Number(event.target.value) }, false)} />
          </Field>
          <p className="text-[11px] text-[#6f88a8] lg:col-span-2">Pause markers go into the Prompter script only when you turn them on in the handoff. Start and end times follow the scene order.</p>
        </div>

        {/* Design */}
        <div role="tabpanel" aria-label="Design" className={tab === "design" ? "grid gap-3 lg:grid-cols-2" : "hidden"}>
          <SelectField label="Font" aria-label={al("font")} value={scene.designFont} options={SCENE_DESIGN_FONTS.map((entry) => ({ value: entry.id, label: entry.label }))} disabled={locked} onChange={(value) => onChange({ designFont: value }, false)} />
          <SelectField
            label="Text placement"
            aria-label={al("text placement")}
            value={scene.textPlacement}
            options={[
              { value: "top", label: "Top" },
              { value: "middle", label: "Center" },
              { value: "bottom", label: "Bottom" },
            ]}
            disabled={locked}
            onChange={(value) => onChange({ textPlacement: value as Scene["textPlacement"] }, false)}
          />
          <Field label="Text color">
            <div className="flex items-center gap-2">
              <input type="color" aria-label={al("text color")} className="h-8 w-12 cursor-pointer rounded border border-[#1e3552] bg-[#0c1729]" value={/^#[0-9a-fA-F]{6}$/.test(scene.textColor) ? scene.textColor : "#ffffff"} disabled={locked} onChange={(event) => onChange({ textColor: event.target.value }, false)} />
              <span className="font-mono text-[12px] text-[#93a9c5]">{scene.textColor}</span>
            </div>
          </Field>
          <Field label="Accent color">
            <div className="flex items-center gap-2">
              <input type="color" aria-label={al("accent color")} className="h-8 w-12 cursor-pointer rounded border border-[#1e3552] bg-[#0c1729]" value={/^#[0-9a-fA-F]{6}$/.test(scene.accentColor) ? scene.accentColor : /^#[0-9a-fA-F]{6}$/.test(brand.accent) ? brand.accent : "#308CF0"} disabled={locked} onChange={(event) => onChange({ accentColor: event.target.value }, false)} />
              <span className="font-mono text-[12px] text-[#93a9c5]">{scene.accentColor || "Uses the brand accent"}</span>
              {scene.accentColor && (
                <button type="button" className={ghostBtn} onClick={() => onChange({ accentColor: "" }, false)} disabled={locked}>
                  Use brand
                </button>
              )}
            </div>
          </Field>
          <SelectField label="Animation" aria-label={al("animation")} value={scene.animation} options={TEXT_ANIMATIONS.map((entry) => ({ value: entry.id, label: entry.label }))} disabled={locked} onChange={(value) => onChange({ animation: value }, false)} />
          <Field label="Graphic style">
            <input aria-label={al("graphic style")} className={inputClass} value={scene.graphicStyle} maxLength={40} disabled={locked} placeholder="e.g. Bold lower third, clean caption" onChange={(event) => onChange({ graphicStyle: event.target.value }, true)} />
          </Field>
          <label className="flex items-center gap-2 text-[12px] text-[#c3d4ea] lg:col-span-2">
            <input type="checkbox" aria-label={al("use branding")} checked={scene.useBranding} disabled={locked} onChange={(event) => onChange({ useBranding: event.target.checked }, false)} className="h-4 w-4 accent-[#308CF0]" />
            Use the brand kit on title cards and handoffs
          </label>
          <div className="lg:col-span-2">
            <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-[#6f88a8] uppercase">Design preview</p>
            <div className="overflow-hidden rounded-xl border border-[#223650]" style={{ aspectRatio: aspectRatioCss(project.aspect), background: `radial-gradient(circle at 22% 18%, ${accent}44, transparent 58%), #08111f` }}>
              <div className={`flex h-full flex-col px-4 py-3 ${justify}`}>
                <div>
                  <span className="inline-block rounded-full px-2 py-0.5 text-[9px] font-bold tracking-wider uppercase" style={{ backgroundColor: `${accent}33`, color: tint(scene) }}>
                    {sceneKindLabel(scene.kind)}
                  </span>
                  <p className="mt-1 text-[clamp(16px,3.2vw,28px)] leading-tight font-black" style={{ color: scene.textColor, fontFamily: font.stack, textShadow: `0 2px 18px ${accent}55` }}>
                    {scene.onScreen || scene.title || "Scene title"}
                  </p>
                  {scene.supportingText && (
                    <p className="mt-1 text-[11px] text-[#c3d4ea]" style={{ fontFamily: font.stack }}>
                      {scene.supportingText}
                    </p>
                  )}
                  {scene.useBranding && brand.name && <p className="mt-1 text-[10px] font-semibold tracking-wider text-white/60 uppercase">{brand.name}</p>}
                </div>
              </div>
            </div>
            <p className="mt-1 text-[11px] text-[#6f88a8]">
              {font.label} · {scene.textPlacement === "top" ? "Top" : scene.textPlacement === "bottom" ? "Bottom" : "Center"} · Animation: {TEXT_ANIMATIONS.find((entry) => entry.id === scene.animation)?.label ?? "None"}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function tint(scene: Scene): string {
  return scene.color || sceneKindTint(scene.kind);
}

function SelectField({
  label,
  "aria-label": ariaLabel,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  "aria-label": string;
  value: string;
  options: readonly string[] | readonly { value: string; label: string }[];
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const items = (options as readonly (string | { value: string; label: string })[]).map((option) =>
    typeof option === "string" ? { value: option, label: option || "Not set" } : option
  );
  return (
    <Field label={label}>
      <select aria-label={ariaLabel} className={inputClass} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        {items.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

/* ------------------------------------------------------------------ */
/* AI scriptwriter                                                     */
/* ------------------------------------------------------------------ */

export function ScriptwriterPanel({
  project,
  onUpdate,
}: {
  project: Project;
  onUpdate: (updater: (project: Project) => Project) => void;
}) {
  const brief = project.scriptBrief;
  const currentText = narrationText(project.scenes);
  const status = scriptStatusOf(project);
  const [proposal, setProposal] = useState<AiProposal | null>(null);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [showCompare, setShowCompare] = useState(false);
  const [compareVersionId, setCompareVersionId] = useState("");

  // A version label or scene list can change under us after restore or accept. Drop stale comparisons.
  useEffect(() => {
    if (compareVersionId && !project.scriptVersions.some((version) => version.id === compareVersionId)) setCompareVersionId("");
  }, [compareVersionId, project.scriptVersions]);

  function patchBrief(patch: Partial<ScriptBrief>) {
    onUpdate((current) => ({
      ...current,
      scriptBrief: { ...current.scriptBrief, ...patch, topic: patch.topic !== undefined ? patch.topic : current.scriptBrief.topic, audience: patch.audience !== undefined ? patch.audience : current.scriptBrief.audience, tone: patch.tone !== undefined ? patch.tone : current.scriptBrief.tone },
      objective: patch.objective !== undefined ? patch.objective : current.objective,
      platform: patch.platform !== undefined ? patch.platform : current.platform,
      tone: patch.tone !== undefined ? patch.tone : current.tone,
      audience: patch.audience !== undefined ? patch.audience : current.audience,
      description: patch.topic !== undefined ? patch.topic : current.description,
    }));
  }

  function runAction(actionId: string) {
    if (busy) return;
    setError("");
    setNote("");
    setShowCompare(false);
    setBusy(actionId);
    window.setTimeout(() => {
      const next = makeProposal(actionId, project, currentText);
      setBusy("");
      if (!next) {
        setProposal(null);
        setError(
          actionId === "alternatives" || actionId === "alternative"
            ? "The script inputs are empty. Add a video topic first."
            : "There is nothing to change for this action yet. Add scenes, narration, or script inputs first."
        );
        return;
      }
      setProposal(next);
      setNote(`Proposal ready: ${next.label}. Review it, then accept or discard. Nothing has changed yet.`);
    }, 260);
  }

  function applyScenes(nextScenes: Scene[], label: string, origin: string, versionText?: string) {
    onUpdate((current) => {
      const version = makeScriptVersion(nextScenes, { label, origin, text: versionText ?? narrationText(nextScenes), approved: false });
      const added = addScriptVersion(current, version);
      return { ...current, scenes: nextScenes.map((scene) => ({ ...scene })), scriptVersions: added.versions, approvedVersionId: added.approvedVersionId };
    });
  }

  function acceptProposal() {
    if (!proposal) return;
    if (proposal.kind === "script") {
      const scenes = parseScriptToScenes(proposal.text, { idPrefix: `${project.id}-ai-${Date.now().toString(36)}` });
      if (scenes.length === 0) {
        setError("The proposal has no usable text.");
        return;
      }
      applyScenes(scenes, `${proposal.label} (accepted)`, "ai", proposal.text);
      setNote(`Accepted "${proposal.label}". The scenes now hold ${scenes.length} new ${scenes.length === 1 ? "scene" : "scenes"}. The previous script stays in version history.`);
    } else {
      applyScenes(proposal.scenes, `${proposal.label} (accepted)`, "ai");
      setNote(`Accepted "${proposal.label}". ${proposal.summary}. The previous script stays in version history.`);
    }
    setProposal(null);
    setShowCompare(false);
    setError("");
  }

  function saveProposalAsDraft() {
    if (!proposal) return;
    const scenes = proposal.kind === "script" ? parseScriptToScenes(proposal.text, { idPrefix: `${project.id}-draft-${Date.now().toString(36)}` }) : proposal.scenes.map((scene) => ({ ...scene }));
    const text = proposal.kind === "script" ? proposal.text : narrationText(scenes);
    onUpdate((current) => {
      const version = makeScriptVersion(scenes, { label: `${proposal.label} (draft)`, origin: "ai", text, approved: false });
      const added = addScriptVersion(current, version);
      return { ...current, scriptVersions: added.versions, approvedVersionId: added.approvedVersionId };
    });
    setNote(`Saved "${proposal.label}" as a draft version. The current scenes did not change.`);
  }

  function saveCurrentVersion() {
    const text = narrationText(project.scenes);
    if (!text.trim()) {
      setError("There is no script to save yet.");
      return;
    }
    onUpdate((current) => {
      const version = makeScriptVersion(current.scenes, { label: `Saved script ${current.scriptVersions.length + 1}`, origin: "manual", approved: false });
      const added = addScriptVersion(current, version);
      return { ...current, scriptVersions: added.versions, approvedVersionId: added.approvedVersionId };
    });
    setError("");
    setNote("Saved the current script as a version.");
  }

  function approveCurrentScript() {
    const text = narrationText(project.scenes);
    if (!text.trim()) {
      setError("Add narration before you approve the script.");
      return;
    }
    if (status.label === "Approved") {
      setNote("The current script is already approved.");
      return;
    }
    onUpdate((current) => {
      const clean = current.scriptVersions.map((version) => ({ ...version, approved: false }));
      const version = makeScriptVersion(current.scenes, { label: `Approved script ${clean.length + 1}`, origin: "approval", approved: true });
      return { ...current, scriptVersions: [version, ...clean].slice(0, 30), approvedVersionId: version.id };
    });
    setError("");
    setNote("Approved the current script. The Prompter can now use this approved version.");
  }

  function approveVersion(versionId: string) {
    const target = project.scriptVersions.find((version) => version.id === versionId);
    if (!target) return;
    onUpdate((current) => ({
      ...current,
      scriptVersions: current.scriptVersions.map((version) => ({ ...version, approved: version.id === versionId })),
      approvedVersionId: versionId,
    }));
    setError("");
    const currentNow = narrationText(project.scenes).trim();
    setNote(
      target.text.trim() === currentNow
        ? `Approved "${target.label}".`
        : `Approved "${target.label}". The scenes on screen differ from it, so the status shows "Changed after approval".`
    );
  }

  function restoreVersion(versionId: string) {
    const target = project.scriptVersions.find((version) => version.id === versionId);
    if (!target) return;
    onUpdate((current) => {
      let versions = current.scriptVersions;
      let approvedVersionId = current.approvedVersionId;
      const currentNow = narrationText(current.scenes).trim();
      if (currentNow && currentNow !== target.text.trim()) {
        const backup = makeScriptVersion(current.scenes, { label: "Before restore", origin: "restore", approved: false });
        const added = addScriptVersion(current, backup);
        versions = added.versions;
        approvedVersionId = added.approvedVersionId;
      }
      return { ...current, scenes: target.scenes.map((scene) => ({ ...scene })), scriptVersions: versions, approvedVersionId };
    });
    setError("");
    setNote(`Restored "${target.label}". The scenes before the restore are saved as "Before restore".`);
  }

  function deleteVersion(versionId: string) {
    const target = project.scriptVersions.find((version) => version.id === versionId);
    if (!target) return;
    onUpdate((current) => ({
      ...current,
      scriptVersions: current.scriptVersions.filter((version) => version.id !== versionId),
      approvedVersionId: current.approvedVersionId === versionId ? "" : current.approvedVersionId,
    }));
    if (compareVersionId === versionId) setCompareVersionId("");
    setNote(`Deleted version "${target.label}".`);
  }

  const proposalText = proposal ? (proposal.kind === "script" ? proposal.text : narrationText(proposal.scenes)) : "";
  const compareRows = proposal ? compareScripts(currentText, proposalText) : [];
  const compareVersion = project.scriptVersions.find((version) => version.id === compareVersionId) ?? null;
  const versionRows = compareVersion ? compareScripts(currentText, compareVersion.text) : [];
  const approved = approvedVersionOf(project);

  return (
    <section className={`${panelClass} space-y-4 p-4 sm:p-5`} aria-label="AI scriptwriter">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-[#eaf2ff]">
            <Sparkles className="h-4 w-4 text-[#5aa9ff]" aria-hidden="true" /> AI scriptwriter
          </h2>
          <p className="mt-0.5 max-w-2xl text-[12px] text-[#93a9c5]">
            This local assistant writes from your inputs. It always stages a proposal first. Your scenes change only when you accept a proposal.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              status.tone === "approved"
                ? "border-[#22b88a]/40 bg-[#22b88a]/10 text-[#22b88a]"
                : status.tone === "changed"
                  ? "border-[#f0a64a]/40 bg-[#f0a64a]/10 text-[#f0a64a]"
                  : "border-[#1e3552] bg-[#0c1729] text-[#93a9c5]"
            }`}
          >
            Script status: {status.label}
          </span>
          <button type="button" className={secondaryBtn} onClick={saveCurrentVersion}>
            Save current as version
          </button>
          <button type="button" className={primaryBtn} onClick={approveCurrentScript} disabled={status.tone === "approved" || status.tone === "empty"}>
            Approve current script
          </button>
        </div>
      </div>

      {note && (
        <p role="status" className="rounded-xl border border-[#308CF0]/35 bg-[#308CF0]/10 px-3 py-2 text-[12px] text-[#cfe4ff]">
          {note}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-[#f0a64a]/40 bg-[#f0a64a]/10 px-3 py-2 text-[12px] text-[#f6cf9a]">
          {error}
        </p>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.15fr_1fr]">
        <div className="space-y-4">
          <div className="rounded-xl border border-[#1c3049] bg-[#0c1729] p-3">
            <h3 className="text-[11px] font-semibold tracking-wider text-[#6f88a8] uppercase">Script inputs</h3>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <Field label="Video topic" className="sm:col-span-2">
                <textarea aria-label="AI video topic" className={`${inputClass} min-h-[56px] leading-5`} rows={2} maxLength={600} value={brief.topic} placeholder="What is the video about?" onChange={(event) => patchBrief({ topic: event.target.value })} />
              </Field>
              <Field label="Target audience">
                <input aria-label="AI target audience" className={inputClass} maxLength={120} value={brief.audience} placeholder="e.g. new freelancers" onChange={(event) => patchBrief({ audience: event.target.value })} />
              </Field>
              <Field label="Video objective">
                <input aria-label="AI video objective" className={inputClass} maxLength={200} value={brief.objective} placeholder="What should viewers do or learn?" onChange={(event) => patchBrief({ objective: event.target.value })} />
              </Field>
              <Field label="Desired duration (seconds)">
                <input aria-label="Desired duration" type="number" min={10} max={600} step={5} className={inputClass} value={brief.durationSec} onChange={(event) => patchBrief({ durationSec: Math.min(600, Math.max(10, Number(event.target.value) || 60)) })} />
              </Field>
              <Field label="Tone">
                <input aria-label="AI tone" className={inputClass} maxLength={200} value={brief.tone} placeholder="e.g. Clear and friendly" list="clipwright-storyboard-tones" onChange={(event) => patchBrief({ tone: event.target.value })} />
                <datalist id="clipwright-storyboard-tones">
                  {VOICE_TONES.filter(Boolean).map((tone) => (
                    <option key={tone} value={tone} />
                  ))}
                </datalist>
              </Field>
              <Field label="Platform">
                <input aria-label="AI platform" className={inputClass} maxLength={60} value={brief.platform} placeholder="YouTube, Instagram, LinkedIn…" onChange={(event) => patchBrief({ platform: event.target.value })} />
              </Field>
              <Field label="Call to action">
                <input aria-label="Call to action" className={inputClass} maxLength={160} value={brief.cta} placeholder="e.g. Try the free template today" onChange={(event) => patchBrief({ cta: event.target.value })} />
              </Field>
              <Field label="Key information (one point per line)" className="sm:col-span-2">
                <textarea aria-label="Key information" className={`${inputClass} min-h-[70px] leading-5`} rows={3} maxLength={1200} value={brief.keyInfo} placeholder={"First key point\nSecond key point\nThird key point"} onChange={(event) => patchBrief({ keyInfo: event.target.value })} />
              </Field>
            </div>
          </div>

          <div className="rounded-xl border border-[#1c3049] bg-[#0c1729] p-3">
            <h3 className="text-[11px] font-semibold tracking-wider text-[#6f88a8] uppercase">AI actions</h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SCRIPT_ACTIONS.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  className={action.id === "generate" ? primaryBtn : secondaryBtn}
                  aria-label={`Run AI action: ${action.label}`}
                  title={action.hint}
                  disabled={busy !== ""}
                  onClick={() => runAction(action.id)}
                >
                  {busy === action.id ? "Working…" : action.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-[#6f88a8]">Durations use about 2.5 spoken words per second. Visual directions and notes never enter the Prompter script.</p>
          </div>

          <div className="rounded-xl border border-[#1c3049] bg-[#0c1729] p-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-semibold tracking-wider text-[#6f88a8] uppercase">Current script</h3>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[#6f88a8]">
                  {countWords(currentText)} words · about {formatClock(estimateSeconds(currentText))}
                </span>
                <CopyButton label="Copy" title="Copy full script" text={currentText} className={secondaryBtn} />
              </div>
            </div>
            <textarea aria-label="Current script" readOnly className={`${inputClass} mt-2 min-h-[120px] leading-6`} rows={6} value={currentText} placeholder="No script yet. Use an AI action or import a script." />
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-[#1c3049] bg-[#0c1729] p-3" aria-label="Proposal">
            <h3 className="text-[11px] font-semibold tracking-wider text-[#6f88a8] uppercase">Proposal</h3>
            {!proposal ? (
              <p className="mt-2 text-[12px] leading-5 text-[#93a9c5]">
                {busy ? "Writing a proposal…" : "No proposal is open. Pick an AI action to stage a change. You can compare it, accept it, save it as a draft, or discard it."}
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-[#eaf2ff]">{proposal.label}</p>
                  <span className="rounded-full border border-[#1e3552] bg-[#101d31] px-2 py-0.5 text-[10px] text-[#93a9c5]">{proposal.summary}</span>
                </div>
                {proposal.kind === "script" ? (
                  <pre className="max-h-56 overflow-auto rounded-lg border border-[#1c3049] bg-[#08111f] p-2.5 font-sans text-[12px] leading-5 whitespace-pre-wrap text-[#c3d4ea]">{proposal.text}</pre>
                ) : (
                  <div className="max-h-56 space-y-2 overflow-auto rounded-lg border border-[#1c3049] bg-[#08111f] p-2.5">
                    {proposal.scenes.map((scene, index) => (
                      <div key={`${scene.id}-${index}`} className="flex items-start gap-2 text-[12px]">
                        <span className="mt-0.5 w-6 shrink-0 text-center text-[10px] font-bold text-[#5aa9ff]">{index + 1}</span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[#eaf2ff]">{scene.title || "Untitled scene"}</p>
                          <p className="text-[11px] leading-4 text-[#93a9c5]">{scene.narration || scene.visual || "No narration"}</p>
                        </div>
                        <span className="ml-auto shrink-0 text-[10px] text-[#6f88a8]">{scene.seconds}s</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  <ConfirmButton label="Accept proposal" confirmLabel="Replace current scenes?" ariaLabel="Accept proposal" className={primaryBtn} onConfirm={acceptProposal} disabled={busy !== ""} />
                  <button type="button" className={secondaryBtn} onClick={saveProposalAsDraft}>
                    Save as draft version
                  </button>
                  <button type="button" className={secondaryBtn} aria-pressed={showCompare} onClick={() => setShowCompare((value) => !value)}>
                    {showCompare ? "Hide comparison" : "Compare with current"}
                  </button>
                  <button type="button" className={ghostBtn} onClick={() => { setProposal(null); setShowCompare(false); setError(""); setNote("Proposal discarded. Your scenes did not change."); }}>
                    Discard
                  </button>
                </div>
                {showCompare && (
                  <div className="space-y-1.5" aria-label="Proposal comparison">
                    <p className="text-[11px] text-[#6f88a8]">Current script on the left, proposal on the right. Changed paragraphs are marked.</p>
                    <div className="max-h-60 space-y-1.5 overflow-auto">
                      {compareRows.map((row, index) => (
                        <div key={index} className={`grid gap-1 rounded-lg border px-2 py-1.5 text-[11px] leading-4 sm:grid-cols-2 ${row.kind === "same" ? "border-[#1c3049] bg-[#0c1729]" : row.kind === "added" ? "border-[#22b88a]/35 bg-[#22b88a]/5" : row.kind === "removed" ? "border-[#ff7a90]/35 bg-[#ff7a90]/5" : "border-[#f0a64a]/35 bg-[#f0a64a]/5"}`}>
                          <p className={row.kind === "same" ? "text-[#93a9c5]" : row.before ? "text-[#e6b0bb] line-through decoration-[#ff7a90]/50" : "text-[#6f88a8] italic"}>{row.before || "—"}</p>
                          <p className={row.kind === "same" ? "text-[#93a9c5]" : row.after ? "text-[#bfe9da]" : "text-[#6f88a8] italic"}>{row.after || "—"}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#1c3049] bg-[#0c1729] p-3" aria-label="Script version history">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-semibold tracking-wider text-[#6f88a8] uppercase">Version history</h3>
              <span className="text-[11px] text-[#6f88a8]">{project.scriptVersions.length} / 30</span>
            </div>
            {approved && approved.text.trim() !== currentText.trim() && (
              <p className="mt-2 rounded-lg border border-[#f0a64a]/35 bg-[#f0a64a]/10 px-2.5 py-1.5 text-[11px] text-[#f6cf9a]">
                Approved version: “{approved.label}”. The scenes changed after approval. Accept or restore a version, or approve the current script again.
              </p>
            )}
            {project.scriptVersions.length === 0 ? (
              <p className="mt-2 text-[12px] leading-5 text-[#93a9c5]">
                No saved versions yet. Save the current script, approve it, or accept an AI proposal to start the history.
              </p>
            ) : (
              <ul className="mt-2 max-h-[420px] space-y-2 overflow-auto pr-1">
                {project.scriptVersions.map((version: ScriptVersion) => {
                  const isApproved = version.id === project.approvedVersionId;
                  const originLabel = version.origin === "ai" ? "AI" : version.origin === "approval" ? "Approval" : version.origin === "restore" ? "Restore" : "Manual";
                  return (
                    <li key={version.id} className={`rounded-lg border px-2.5 py-2 ${isApproved ? "border-[#22b88a]/40 bg-[#22b88a]/5" : "border-[#1c3049] bg-[#101d31]"}`}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-[12px] font-semibold text-[#eaf2ff]">{version.label}</p>
                        <span className="rounded-full border border-[#1e3552] bg-[#0c1729] px-1.5 py-0.5 text-[10px] text-[#93a9c5]">{originLabel}</span>
                        {isApproved && <span className="rounded-full border border-[#22b88a]/40 bg-[#22b88a]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#22b88a]">Approved</span>}
                        <span className="ml-auto text-[10px] text-[#6f88a8]">
                          {countWords(version.text)} words · {version.scenes.length} scenes
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-[#93a9c5]">{version.text || "No text"}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <button type="button" className={smallBtn} aria-label={`Compare version ${version.label}`} aria-pressed={compareVersionId === version.id} onClick={() => setCompareVersionId(compareVersionId === version.id ? "" : version.id)}>
                          Compare
                        </button>
                        <button type="button" className={smallBtn} aria-label={`Approve version ${version.label}`} onClick={() => approveVersion(version.id)} disabled={isApproved}>
                          {isApproved ? "Approved" : "Approve"}
                        </button>
                        <ConfirmButton label="Restore" confirmLabel="Restore this version?" ariaLabel={`Restore version ${version.label}`} className={smallBtn} onConfirm={() => restoreVersion(version.id)} />
                        <ConfirmButton label="Delete" confirmLabel="Confirm delete" ariaLabel={`Delete version ${version.label}`} className={smallBtn} onConfirm={() => deleteVersion(version.id)} />
                      </div>
                      {compareVersionId === version.id && (
                        <div className="mt-2 space-y-1" aria-label={`Comparison with ${version.label}`}>
                          <p className="text-[10px] text-[#6f88a8]">Current script (left) against this version (right).</p>
                          {versionRows.length === 0 ? (
                            <p className="text-[11px] text-[#6f88a8]">Both scripts are empty.</p>
                          ) : (
                            versionRows.map((row, index) => (
                              <div key={index} className={`grid gap-1 rounded border px-1.5 py-1 text-[11px] leading-4 sm:grid-cols-2 ${row.kind === "same" ? "border-[#1c3049] bg-[#0c1729]" : "border-[#f0a64a]/35 bg-[#f0a64a]/5"}`}>
                                <p className={row.kind === "same" ? "text-[#93a9c5]" : "text-[#e6b0bb]"}>{row.before || "—"}</p>
                                <p className={row.kind === "same" ? "text-[#93a9c5]" : "text-[#bfe9da]"}>{row.after || "—"}</p>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Prompter handoff dialog                                             */
/* ------------------------------------------------------------------ */

export function PrompterHandoffDialog({
  project,
  selectedIds,
  onClose,
  onSend,
}: {
  project: Project;
  selectedIds: readonly string[];
  onClose: () => void;
  onSend: (handoff: PrompterHandoff) => void;
}) {
  const approved = approvedVersionOf(project);
  const [scope, setScope] = useState<"all" | "selected" | "approved">("all");
  const [format, setFormat] = useState<PrompterFormat>("narration");
  const [includePauses, setIncludePauses] = useState(false);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const selectedVisible = project.scenes.filter((scene) => !scene.hidden && selectedIds.includes(scene.id));
  const result = buildPrompterHandoff(project, { scope, sceneIds: selectedIds, format, includePauses });
  const handoff = result.ok ? result.handoff ?? null : null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/65 p-3 sm:p-6" role="presentation">
      <section role="dialog" aria-modal="true" aria-label="Send to Prompter" className={`${panelClass} my-auto w-full max-w-2xl p-4 sm:p-5`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[#eaf2ff]">Send to Prompter</h2>
            <p className="mt-0.5 text-[12px] text-[#93a9c5]">Choose what the Prompter reads. The handoff keeps links to this project and its scenes.</p>
          </div>
          <button type="button" className={ghostBtn} onClick={onClose} aria-label="Close handoff dialog">
            <X className="h-4 w-4" aria-hidden="true" /> Close
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <fieldset>
            <legend className="text-[11px] font-semibold tracking-wider text-[#6f88a8] uppercase">Scenes</legend>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <button type="button" className={scope === "all" ? primaryBtn : secondaryBtn} aria-pressed={scope === "all"} onClick={() => setScope("all")}>
                Entire narration script
              </button>
              <button type="button" className={scope === "selected" ? primaryBtn : secondaryBtn} aria-pressed={scope === "selected"} disabled={selectedVisible.length === 0} title={selectedVisible.length === 0 ? "Select scenes on the storyboard first." : `${selectedVisible.length} selected`} onClick={() => setScope("selected")}>
                Selected scenes ({selectedVisible.length})
              </button>
              <button type="button" className={scope === "approved" ? primaryBtn : secondaryBtn} aria-pressed={scope === "approved"} disabled={!approved} title={approved ? `Approved: ${approved.label}` : "Approve a script version first."} onClick={() => setScope("approved")}>
                Latest approved version
              </button>
            </div>
            {scope === "approved" && approved && (
              <p className="mt-1.5 text-[11px] text-[#8fc4ff]">
                Uses version “{approved.label}” ({approved.scenes.length} scenes).{approved.text.trim() !== narrationText(project.scenes).trim() ? " The scenes on screen have newer edits; they are not used." : ""}
              </p>
            )}
            {scope === "selected" && selectedVisible.length > 0 && (
              <p className="mt-1.5 text-[11px] text-[#8fc4ff]">Selected: {selectedVisible.map((scene) => scene.title || "Untitled scene").join(", ")}</p>
            )}
          </fieldset>

          <fieldset>
            <legend className="text-[11px] font-semibold tracking-wider text-[#6f88a8] uppercase">Script format</legend>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {(
                [
                  { id: "narration", label: "Narration only" },
                  { id: "headings", label: "Narration with headings" },
                  { id: "stage", label: "Narration with stage directions" },
                ] as { id: PrompterFormat; label: string }[]
              ).map((entry) => (
                <button key={entry.id} type="button" className={format === entry.id ? primaryBtn : secondaryBtn} aria-pressed={format === entry.id} onClick={() => setFormat(entry.id)}>
                  {entry.label}
                </button>
              ))}
            </div>
            <label className="mt-2 flex items-center gap-2 text-[12px] text-[#c3d4ea]">
              <input type="checkbox" aria-label="Include pause markers" checked={includePauses} onChange={(event) => setIncludePauses(event.target.checked)} className="h-4 w-4 accent-[#308CF0]" />
              Include optional pause markers (uses the scene pause values when set)
            </label>
            <p className="mt-1.5 text-[11px] text-[#6f88a8]">Visual directions, scene notes, audio notes, and production notes stay out of the speaking script unless you pick stage directions.</p>
          </fieldset>

          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold tracking-wider text-[#6f88a8] uppercase">Preview</p>
              {handoff && <span className="text-[11px] text-[#93a9c5]">{countWords(handoff.text)} words · about {formatClock(estimateSeconds(handoff.text))} · {handoff.sceneCount} scenes</span>}
            </div>
            <pre aria-label="Prompter handoff preview" className="mt-1.5 max-h-56 min-h-[90px] overflow-auto rounded-xl border border-[#1c3049] bg-[#08111f] p-3 font-sans text-[12px] leading-5 whitespace-pre-wrap text-[#c3d4ea]">
              {handoff?.text || "No narration to send."}
            </pre>
            {!result.ok && (
              <p role="alert" className="mt-2 rounded-lg border border-[#f0a64a]/40 bg-[#f0a64a]/10 px-2.5 py-1.5 text-[12px] text-[#f6cf9a]">
                {result.reason}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#16283f] pt-3">
            <button type="button" className={secondaryBtn} onClick={onClose}>
              Cancel
            </button>
            <button type="button" className={primaryBtn} disabled={!handoff} onClick={() => handoff && onSend(handoff)}>
              Send to Prompter
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

/** Small shared status pill for the storyboard dashboard. */
export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "warn" | "info" }) {
  const styles =
    tone === "good"
      ? "border-[#22b88a]/40 bg-[#22b88a]/10 text-[#22b88a]"
      : tone === "warn"
        ? "border-[#f0a64a]/40 bg-[#f0a64a]/10 text-[#f0a64a]"
        : tone === "info"
          ? "border-[#308CF0]/40 bg-[#308CF0]/10 text-[#8fc4ff]"
          : "border-[#1e3552] bg-[#0c1729] text-[#93a9c5]";
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${styles}`}>{children}</span>;
}

