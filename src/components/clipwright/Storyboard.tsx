"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Layers,
  List,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Rows3,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  ASPECTS,
  MAX_CLIPS,
  MAX_SCENES,
  SCENE_KINDS,
  VIDEO_TEMPLATES,
  addLocalClip,
  aspectRatioCss,
  buildDraft,
  countWords,
  duplicateScene,
  formatClock,
  makeId,
  mediaKindFromType,
  narrationText,
  parseScriptToScenes,
  removeScene,
  sceneKindLabel,
  sceneKindTint,
  shotListText,
  srtFromScenes,
  templateById,
  totalSeconds,
  type AspectId,
  type BrandKit,
  type ClipItem,
  type Project,
  type PrompterHandoff,
  type Scene,
  type SceneKind,
  type VideoTemplate,
} from "@/lib/clipwright";
import {
  buildEditorTransfer,
  groupScenes,
  headingOptions,
  insertSceneAt,
  mergeSceneWithNext,
  moveSceneTo,
  patchStoryboardScene,
  pasteSceneAt,
  sceneTimes,
  scriptStatusOf,
  splitSceneAt,
  storyboardExportJson,
  ungroupScenes,
  visibleScenes,
  type SceneTimeInfo,
} from "@/lib/clipwright-storyboard";
import { saveClipMedia } from "@/lib/clipwright-media";
import { transitionLabel } from "@/lib/clipwright-timeline";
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
import {
  Pill,
  PrompterHandoffDialog,
  SceneCard,
  SceneEditor,
  ScriptwriterPanel,
  type EditorTab,
  type SceneView,
} from "./StoryboardPanels";

const VIEW_STORAGE_KEY = "clipwright-storyboard-view-v1";

type SceneFilter = "all" | "incomplete" | "complete" | "locked" | "hidden" | "with-media";

const FILTER_OPTIONS: { id: SceneFilter; label: string }[] = [
  { id: "all", label: "All scenes" },
  { id: "incomplete", label: "In progress" },
  { id: "complete", label: "Complete" },
  { id: "locked", label: "Locked" },
  { id: "hidden", label: "Hidden" },
  { id: "with-media", label: "With media" },
];

function cleanText(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .slice(0, max);
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function probeVideoDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    let settled = false;
    const finish = (value: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      video.removeAttribute("src");
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(value) && value > 0 ? value : 0);
    };
    const timer = window.setTimeout(() => finish(0), 5000);
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        finish(video.duration);
        return;
      }
      video.ondurationchange = () => {
        if (Number.isFinite(video.duration) && video.duration > 0) finish(video.duration);
      };
      try {
        video.currentTime = 1e7;
      } catch {
        // The timer still ends the read.
      }
    };
    video.onerror = () => finish(0);
    video.src = url;
  });
}

function defaultVisual(scene: Scene, index: number): { visual: string; shotType: string; cameraAngle: string } {
  const firstSentence = scene.narration.trim().split(/(?<=[.!?])\s+/)[0] ?? "";
  const subject = scene.subject || scene.title || `scene ${index + 1}`;
  const place = scene.location ? ` in ${scene.location}` : "";
  const visual = scene.visual.trim() || `${subject}${place}: ${firstSentence ? firstSentence.slice(0, 140) : scene.onScreen || "show the idea clearly"}.`;
  const shotType =
    scene.shotType ||
    (scene.kind === "hook" ? "Close-up" : scene.kind === "demo" ? "Screen recording" : scene.kind === "cta" ? "Medium shot" : scene.kind === "context" ? "Wide shot" : "Medium shot");
  return { visual, shotType, cameraAngle: scene.cameraAngle || "Eye level" };
}

export default function Storyboard({
  project,
  brand,
  templates,
  onUpdate,
  onGoPrompter,
  onSaveTemplate,
  onGoEditor,
  onDuplicateProject,
  onDeleteProject,
}: {
  project: Project;
  brand: BrandKit;
  templates: readonly VideoTemplate[];
  onUpdate: (updater: (project: Project) => Project) => void;
  onGoPrompter: () => void;
  onSaveTemplate: (name: string) => { ok: boolean; message: string };
  onGoEditor?: () => void;
  onDuplicateProject?: () => void;
  onDeleteProject?: () => void;
}) {
  const defaultTemplate = templateById(project.templateId) ? project.templateId : templates[0]?.id ?? VIDEO_TEMPLATES[0].id;
  const [templateId, setTemplateId] = useState(defaultTemplate);
  const [topic, setTopic] = useState(project.brief);
  const [audience, setAudience] = useState(project.audience);
  const [scriptText, setScriptText] = useState("");
  const [preview, setPreview] = useState(false);
  const [previewStart, setPreviewStart] = useState(0);
  const [note, setNote] = useState("");
  const [templateName, setTemplateName] = useState("");

  const scenes = project.scenes;
  const runtime = totalSeconds(scenes);
  const words = countWords(narrationText(scenes));
  const template = templateById(project.templateId);
  const hasScenes = scenes.length > 0;
  const status = scriptStatusOf(project);

  const [tab, setTab] = useState<"storyboard" | "script">("storyboard");
  const [showDraft, setShowDraft] = useState(false);
  const [view, setView] = useState<SceneView>("grid");
  const [editingId, setEditingId] = useState<string | null>(scenes[0]?.id ?? null);
  const [editorTab, setEditorTab] = useState<EditorTab>("content");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SceneFilter>("all");
  const [copied, setCopied] = useState<Scene | null>(null);
  const [draggingId, setDraggingId] = useState("");
  const [dragOverId, setDragOverId] = useState("");
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [savedLabel, setSavedLabel] = useState("Saved automatically");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(VIEW_STORAGE_KEY);
      if (stored === "grid" || stored === "list" || stored === "timeline") setView(stored);
    } catch {
      // The view still works without local storage.
    }
  }, []);

  useEffect(() => {
    if (project.updatedAt > 0) {
      const time = new Date(project.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      setSavedLabel(`Autosaved · ${time}`);
    }
  }, [project.updatedAt]);

  // If the open scene disappears (rebuild, split into new scenes), open the first scene.
  useEffect(() => {
    if (editingId === null) return;
    if (scenes.some((scene) => scene.id === editingId)) return;
    setEditingId(scenes[0]?.id ?? null);
    setEditorTab("content");
  }, [editingId, scenes]);

  useEffect(() => {
    setSelectedIds((prev) => {
      const next = prev.filter((id) => scenes.some((scene) => scene.id === id));
      return next.length === prev.length ? prev : next;
    });
  }, [scenes]);

  function changeView(next: SceneView) {
    setView(next);
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      // The view still works without local storage.
    }
  }

  function patchScene(id: string, patch: Partial<Scene>, live: boolean = true) {
    onUpdate((current) => ({ ...current, scenes: patchStoryboardScene(current.scenes, id, patch, live) }));
  }

  function patchProject(patch: Partial<Project>) {
    onUpdate((current) => ({ ...current, ...patch }));
  }

  function openDraft(msg: string = "Draft and import tools are open. Pick a template or paste a script.") {
    setTab("storyboard");
    setShowDraft(true);
    setNote(msg);
    window.setTimeout(() => {
      const node = document.getElementById("storyboard-draft-panel");
      if (node && typeof node.scrollIntoView === "function") node.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
  }

  /* ----------------------------- Draft and import ----------------------------- */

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
      description: current.description || topic,
      scriptBrief: {
        ...current.scriptBrief,
        topic: current.scriptBrief.topic || topic,
        audience: audience || current.scriptBrief.audience,
      },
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

  function handleSaveTemplate() {
    if (!templateName.trim()) {
      setNote("Add a template name first.");
      return;
    }
    const result = onSaveTemplate(templateName);
    setNote(result.message);
    if (result.ok) setTemplateName("");
  }

  async function handleImportFile(file: File | null | undefined) {
    if (!file) return;
    try {
      const text = cleanText(await file.text(), 20000);
      if (!text.trim()) {
        setNote(`"${file.name}" has no text. Choose a .txt, .md, or .srt file.`);
        return;
      }
      setScriptText(text);
      setTab("storyboard");
      setShowDraft(true);
      setNote(`Loaded "${file.name}". Review the text below, then split it into scenes.`);
    } catch {
      setNote(`Could not read "${file.name}". Try a plain text file.`);
    }
  }

  /* ----------------------------- Scene operations ----------------------------- */

  function addSceneAt(index: number, options: Parameters<typeof insertSceneAt>[2] = {}) {
    const id = options.id ?? makeId("scene");
    if (scenes.length >= MAX_SCENES) {
      setNote(`This project has the maximum of ${MAX_SCENES} scenes.`);
      return;
    }
    const next = insertSceneAt(scenes, index, { ...options, id });
    if (next.length === scenes.length) return;
    onUpdate((current) => ({ ...current, scenes: insertSceneAt(current.scenes, index, { ...options, id }) }));
    setEditingId(id);
    setEditorTab("content");
    setTab("storyboard");
  }

  function handleAddScene() {
    addSceneAt(scenes.length, { seconds: 5 });
    setNote(`Added a scene at position ${Math.min(MAX_SCENES, scenes.length + 1)}.`);
  }

  function handleAddHeading(kind: "chapter" | "section") {
    const options = headingOptions(scenes, kind);
    if (scenes.length >= MAX_SCENES) {
      setNote(`This project has the maximum of ${MAX_SCENES} scenes.`);
      return;
    }
    // Put a new chapter or section heading after the open scene, or at the end.
    const openIndex = scenes.findIndex((scene) => scene.id === editingId);
    addSceneAt(openIndex >= 0 ? openIndex + 1 : scenes.length, { ...options, kind: "context" as SceneKind });
    setNote(kind === "chapter" ? "Added a chapter heading. Drag it or use the arrows to place it." : "Added a section heading. Drag it or use the arrows to place it.");
  }

  function handleDeleteScene(id: string) {
    const target = scenes.find((scene) => scene.id === id);
    onUpdate((current) => ({ ...current, scenes: removeScene(current.scenes, id) }));
    if (editingId === id) setEditingId(null);
    setSelectedIds((prev) => prev.filter((entry) => entry !== id));
    setNote(target ? `Deleted "${target.title || "Untitled scene"}". Use Undo in the top bar to bring it back.` : "Deleted the scene.");
  }

  function handleDuplicateScene(id: string) {
    const newId = makeId("scene");
    onUpdate((current) => ({ ...current, scenes: duplicateScene(current.scenes, id, newId) }));
    setNote("Duplicated the scene.");
  }

  function handleInsertAt(id: string, where: "before" | "after") {
    const index = scenes.findIndex((scene) => scene.id === id);
    if (index < 0) return;
    addSceneAt(where === "before" ? index : index + 1, { seconds: 5 });
    setNote(where === "before" ? "Inserted a new scene before this one." : "Inserted a new scene after this one.");
  }

  function handleGenerateVisualFor(id: string) {
    const index = scenes.findIndex((scene) => scene.id === id);
    if (index < 0) return;
    const scene = scenes[index];
    if (scene.locked) {
      setNote("This scene is locked. Unlock it to change its visual direction.");
      return;
    }
    if (scene.visual.trim() && scene.shotType) {
      setNote("This scene already has a visual direction. Edit it in the Visual direction tab.");
      return;
    }
    const next = defaultVisual(scene, index);
    patchScene(id, { visual: next.visual, shotType: next.shotType, cameraAngle: next.cameraAngle }, false);
    setNote("Added visual direction from the scene content.");
  }

  function handleEditorVisual(sceneId: string) {
    handleGenerateVisualFor(sceneId);
  }

  function handleSplit(sceneId: string) {
    const nextId = makeId("scene");
    onUpdate((current) => ({ ...current, scenes: splitSceneAt(current.scenes, sceneId, nextId) }));
    setNote("Split the scene into two. The second half is a new scene after it.");
  }

  function handleMerge(sceneId: string) {
    const index = scenes.findIndex((scene) => scene.id === sceneId);
    if (index < 0 || index >= scenes.length - 1) return;
    onUpdate((current) => ({ ...current, scenes: mergeSceneWithNext(current.scenes, sceneId) }));
    setNote("Merged this scene with the next one.");
  }

  function handleMove(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= scenes.length) return;
    onUpdate((current) => ({ ...current, scenes: moveSceneTo(current.scenes, index, target) }));
    setNote(`Moved the scene to position ${target + 1}.`);
  }

  function handleDragStart(event: DragEvent<HTMLElement>, scene: Scene) {
    setDraggingId(scene.id);
    event.dataTransfer.effectAllowed = "move";
    try {
      event.dataTransfer.setData("text/plain", scene.id);
    } catch {
      // Some browsers need no data for a simple reorder.
    }
  }

  function handleDropAt(event: DragEvent<HTMLElement>, targetIndex: number) {
    event.preventDefault();
    let sourceId = draggingId;
    try {
      sourceId = event.dataTransfer.getData("text/plain") || draggingId;
    } catch {
      // Fall back to the dragged card state.
    }
    setDraggingId("");
    setDragOverId("");
    const fromIndex = scenes.findIndex((scene) => scene.id === sourceId);
    if (fromIndex < 0 || fromIndex === targetIndex) return;
    if (scenes[fromIndex].locked) {
      setNote("This scene is locked. Unlock it to change its order.");
      return;
    }
    onUpdate((current) => ({ ...current, scenes: moveSceneTo(current.scenes, fromIndex, targetIndex) }));
    setNote(`Moved the scene to position ${targetIndex + 1}.`);
  }

  function toggleSelected(id: string, checked: boolean) {
    setSelectedIds((prev) => (checked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((entry) => entry !== id)));
  }

  const validSelected = useMemo(() => selectedIds.filter((id) => scenes.some((scene) => scene.id === id)), [selectedIds, scenes]);
  const selectedSet = useMemo(() => new Set(validSelected), [validSelected]);

  function handleCopyScene() {
    const source = scenes.find((scene) => selectedSet.has(scene.id)) ?? scenes.find((scene) => scene.id === editingId) ?? scenes[scenes.length - 1];
    if (!source) {
      setNote("There is no scene to copy yet.");
      return;
    }
    setCopied({ ...source });
    setNote(`Copied "${source.title || "Untitled scene"}". Use Paste scene to insert a copy.`);
  }

  function handlePasteScene() {
    if (!copied) {
      setNote("Copy a scene first.");
      return;
    }
    if (scenes.length >= MAX_SCENES) {
      setNote(`This project has the maximum of ${MAX_SCENES} scenes.`);
      return;
    }
    const newId = makeId("scene");
    const selectedIndexes = scenes.map((scene, index) => (selectedSet.has(scene.id) ? index : -1)).filter((index) => index >= 0);
    const editingIndex = scenes.findIndex((scene) => scene.id === editingId);
    const at = selectedIndexes.length > 0 ? Math.max(...selectedIndexes) + 1 : editingIndex >= 0 ? editingIndex + 1 : scenes.length;
    onUpdate((current) => ({ ...current, scenes: pasteSceneAt(current.scenes, at, copied, newId) }));
    setEditingId(newId);
    setNote(`Pasted the copied scene at position ${Math.min(scenes.length + 1, at + 1)}. It has a new scene id.`);
  }

  function handleGroup() {
    if (validSelected.length < 2) {
      setNote("Select two or more scenes to group them.");
      return;
    }
    const groupId = makeId("group");
    onUpdate((current) => ({ ...current, scenes: groupScenes(current.scenes, validSelected, groupId) }));
    setNote(`Grouped ${validSelected.length} scenes.`);
  }

  function handleUngroup() {
    if (validSelected.length === 0) {
      setNote("Select scenes to ungroup them.");
      return;
    }
    onUpdate((current) => ({ ...current, scenes: ungroupScenes(current.scenes, validSelected) }));
    setNote(`Ungrouped ${validSelected.length} ${validSelected.length === 1 ? "scene" : "scenes"}.`);
  }

  function handleMarkSelectedComplete() {
    if (validSelected.length === 0) {
      setNote("Select scenes to mark them complete.");
      return;
    }
    onUpdate((current) => ({
      ...current,
      scenes: current.scenes.map((scene) =>
        selectedSet.has(scene.id) && !scene.locked ? patchStoryboardScene([scene], scene.id, { completed: true }, false)[0] : scene
      ),
    }));
    setNote(`Marked ${validSelected.length} ${validSelected.length === 1 ? "scene" : "scenes"} complete.`);
  }

  /* ----------------------------- Media uploads ----------------------------- */

  async function handleUpload(sceneId: string, kind: "video" | "image", files: FileList | null): Promise<boolean> {
    const list = Array.from(files ?? []).slice(0, 4);
    if (list.length === 0) return false;
    const scene = scenes.find((entry) => entry.id === sceneId);
    if (!scene || scene.locked) return false;
    const created: ClipItem[] = [];
    let failed = 0;
    for (const file of list) {
      const detected = mediaKindFromType(file.type, file.name);
      if (detected !== kind) {
        failed += 1;
        continue;
      }
      if (kind === "video" && project.clips.length + created.length >= MAX_CLIPS) {
        failed += 1;
        continue;
      }
      if (kind === "image" && project.media.length + created.length >= MAX_CLIPS) {
        failed += 1;
        continue;
      }
      const duration = kind === "image" ? 5 : round2(await probeVideoDuration(file));
      if (!(duration > 0)) {
        failed += 1;
        continue;
      }
      const id = makeId(kind === "video" ? "clip" : "img");
      let saved = false;
      try {
        saved = await saveClipMedia(project.id, id, file);
      } catch {
        saved = false;
      }
      if (!saved) {
        failed += 1;
        continue;
      }
      created.push({
        id,
        name: file.name.slice(0, 140),
        caption: "",
        duration,
        inSec: 0,
        outSec: duration,
        size: file.size,
        type: file.type || (kind === "image" ? "image/png" : "video/webm"),
      });
    }
    if (created.length === 0) {
      setNote(
        failed > 0
          ? "Could not save that file. Use a different video or image file and check the browser storage."
          : "No files were added."
      );
      return false;
    }
    const first = created[0];
    onUpdate((current) => ({
      ...current,
      clips: kind === "video" ? created.reduce((list, item) => addLocalClip(list, item, item.id), current.clips) : current.clips,
      media: kind === "image" ? created.reduce((list, item) => addLocalClip(list, item, item.id), current.media) : current.media,
      scenes: patchStoryboardScene(current.scenes, sceneId, { mediaId: first.id, mediaName: first.name }, false),
    }));
    if (failed > 0) setNote(`Added ${created.length} ${created.length === 1 ? "file" : "files"} and assigned the first to this scene. ${failed} could not be read.`);
    return true;
  }

  /* ----------------------------- Handoffs ----------------------------- */

  function handleExportStoryboard() {
    downloadText(`${safeFileName(project.name)}.storyboard.json`, storyboardExportJson(project, brand.name), "application/json");
    setNote("Exported the storyboard as a JSON file. It holds every scene, version, and handoff.");
  }

  function handleSendPrompter(handoff: PrompterHandoff) {
    onUpdate((current) => ({ ...current, prompterHandoff: handoff }));
    setHandoffOpen(false);
    setNote(`Sent ${handoff.sceneCount} ${handoff.sceneCount === 1 ? "scene" : "scenes"} to the Prompter.`);
    onGoPrompter();
  }

  function handleSendEditor() {
    if (!onGoEditor) {
      setNote("The Editor is not available in this view.");
      return;
    }
    const visible = visibleScenes(scenes);
    if (visible.length === 0) {
      setNote("There are no visible scenes to send. Add a scene or show a hidden one first.");
      return;
    }
    const { timeline, transfer } = buildEditorTransfer(project);
    onUpdate((current) => ({ ...current, timeline, storyboardTransfer: transfer }));
    setNote(
      `Sent ${transfer.count} ${transfer.count === 1 ? "scene" : "scenes"} to the Editor as an editable timeline (${transfer.clipIds.length} ${
        transfer.clipIds.length === 1 ? "clip" : "clips"
      }). Other timeline work was kept. Send again to replace only the storyboard clips.`
    );
    onGoEditor();
  }

  function openPreview(index: number = 0) {
    setPreviewStart(index);
    setPreview(true);
  }

  /* ----------------------------- Filtering ----------------------------- */

  const indexedScenes = scenes.map((scene, index) => ({ scene, index }));
  const timeById = new Map<string, SceneTimeInfo>(sceneTimes(scenes).map((info) => [info.scene.id, info]));
  const needle = query.trim().toLowerCase();
  const filtered = indexedScenes.filter(({ scene }) => {
    if (filter === "incomplete" && scene.completed) return false;
    if (filter === "complete" && !scene.completed) return false;
    if (filter === "locked" && !scene.locked) return false;
    if (filter === "hidden" && !scene.hidden) return false;
    if (filter === "with-media" && !scene.mediaId) return false;
    if (!needle) return true;
    return [scene.title, scene.narration, scene.onScreen, scene.visual, scene.notes, scene.dialogue, scene.cta, scene.supportingText, scene.mediaName]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });
  const editingIndex = scenes.findIndex((scene) => scene.id === editingId);
  const editingScene = editingIndex >= 0 ? scenes[editingIndex] : null;
  const previewScenes = visibleScenes(scenes);
  const canDrag = filter === "all" && needle === "";
  const accent = brand.accent || "#308CF0";

  return (
    <div className="space-y-5">
      {/* ----------------------------- Dashboard ----------------------------- */}
      <section className={`${panelClass} p-4 sm:p-5`} aria-label="Storyboard dashboard">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-64">
            <p className="text-[11px] font-semibold tracking-wider text-[#6f88a8] uppercase">Storyboard</p>
            <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-[#eaf2ff]">Project storyboard</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={preview ? primaryBtn : secondaryBtn} onClick={() => (preview ? setPreview(false) : openPreview(0))} aria-label="Preview storyboard" title="Preview storyboard">
              <Play className="h-4 w-4" aria-hidden="true" /> Preview
            </button>
            <button type="button" className={secondaryBtn} onClick={onGoPrompter}>
              Open prompter <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <Field label="Project name">
            <input
              aria-label="Storyboard project name"
              className={`${inputClass} text-base font-semibold`}
              value={project.name}
              maxLength={80}
              onChange={(event) => {
                const name = event.target.value;
                patchProject({ name });
              }}
            />
          </Field>
          <Field label="Video title">
            <input aria-label="Video title" className={inputClass} maxLength={120} value={project.videoTitle} placeholder="Title shown on the video" onChange={(event) => patchProject({ videoTitle: event.target.value })} />
          </Field>
          <Field label="Video format">
            <select
              aria-label="Storyboard shape"
              className={inputClass}
              value={project.aspect}
              onChange={(event) => {
                const aspect = event.target.value as AspectId;
                patchProject({ aspect });
              }}
            >
              {ASPECTS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.id} · {item.short}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Project description" className="md:col-span-2 xl:col-span-3">
            <textarea aria-label="Project description" className={`${inputClass} min-h-[58px] leading-5`} rows={2} maxLength={600} value={project.description} placeholder="What is this video about?" onChange={(event) => patchProject({ description: event.target.value })} />
          </Field>
          <Field label="Target audience">
            <input aria-label="Target audience" className={inputClass} maxLength={120} value={project.audience} placeholder="e.g. busy team leads" onChange={(event) => patchProject({ audience: event.target.value, scriptBrief: { ...project.scriptBrief, audience: event.target.value } })} />
          </Field>
          <Field label="Video objective">
            <input aria-label="Video objective" className={inputClass} maxLength={200} value={project.objective} placeholder="What should viewers do or learn?" onChange={(event) => patchProject({ objective: event.target.value, scriptBrief: { ...project.scriptBrief, objective: event.target.value } })} />
          </Field>
          <Field label="Platform">
            <input aria-label="Video platform" className={inputClass} maxLength={60} value={project.platform} placeholder="YouTube, Instagram, LinkedIn…" onChange={(event) => patchProject({ platform: event.target.value, scriptBrief: { ...project.scriptBrief, platform: event.target.value } })} />
          </Field>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-6">
          <Stat label="Scenes" value={scenes.length} />
          <Stat label="Runtime" value={formatClock(runtime)} />
          <Stat label="Words" value={words} />
          <Stat label="Template" value={template ? template.name : "Blank"} />
          <Stat label="Script status" value={status.label} />
          <Stat label="Last saved" value={savedLabel} />
        </div>

        <div className="mt-4 flex flex-wrap gap-2" aria-label="Storyboard actions">
          <button type="button" className={primaryBtn} aria-label="Create scene" onClick={handleAddScene} disabled={scenes.length >= MAX_SCENES}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Create scene
          </button>
          <button type="button" className={secondaryBtn} aria-label="Generate storyboard" onClick={() => openDraft()}>
            <Layers className="h-4 w-4" aria-hidden="true" /> Generate storyboard
          </button>
          <button type="button" className={secondaryBtn} aria-label="Generate script" onClick={() => { setTab("script"); setNote("AI scriptwriter is open. Add inputs and run an action to stage a proposal."); }}>
            <Sparkles className="h-4 w-4" aria-hidden="true" /> Generate script
          </button>
          <button type="button" className={secondaryBtn} aria-label="Import script" onClick={() => { openDraft("Choose a script file, or paste the text in the box below."); fileInputRef.current?.click(); }}>
            <Upload className="h-4 w-4" aria-hidden="true" /> Import script
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.srt,text/plain,text/markdown"
            aria-label="Import script file"
            className="sr-only"
            tabIndex={-1}
            onChange={(event) => {
              const file = event.target.files?.[0];
              void handleImportFile(file);
              event.target.value = "";
            }}
          />
          <button type="button" className={secondaryBtn} aria-label="Export storyboard" onClick={handleExportStoryboard}>
            <Download className="h-4 w-4" aria-hidden="true" /> Export storyboard
          </button>
          <button type="button" className={secondaryBtn} aria-label="Send storyboard to Prompter" onClick={() => setHandoffOpen(true)} disabled={!hasScenes}>
            Send to Prompter
          </button>
          <button
            type="button"
            className={secondaryBtn}
            aria-label="Send to Editor"
            onClick={handleSendEditor}
            disabled={!onGoEditor}
            title={onGoEditor ? "Send the visible scenes to the Editor timeline." : "The Editor is not available in this view."}
          >
            Send to Editor
          </button>
          <span className="mx-1 hidden w-px self-stretch bg-[#1c3049] sm:block" aria-hidden="true" />
          <button type="button" className={ghostBtn} aria-label="Duplicate project" onClick={() => onDuplicateProject?.()} disabled={!onDuplicateProject} title={onDuplicateProject ? "Make a copy of this project in the home list." : "Open this project from the Studio to duplicate it."}>
            Duplicate project
          </button>
          <ConfirmButton
            label="Delete project"
            confirmLabel="Confirm delete project"
            ariaLabel="Delete project"
            className={ghostBtn}
            onConfirm={() => onDeleteProject?.()}
            disabled={!onDeleteProject}
            title={onDeleteProject ? "Delete this project and its saved data." : "Open this project from the Studio to delete it."}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <CopyButton label="Copy script" text={narrationText(visibleScenes(scenes))} title="Copy narration script" />
          <CopyButton label="Copy sheet" text={shotListText(visibleScenes(scenes))} title="Copy the full shot sheet" className={secondaryBtn} />
          <button
            type="button"
            className={secondaryBtn}
            disabled={!hasScenes}
            onClick={() => downloadText(`${safeFileName(project.name)}.srt`, srtFromScenes(visibleScenes(scenes)), "text/plain")}
          >
            <Download className="h-4 w-4" aria-hidden="true" /> Download SRT
          </button>
          <span className="ml-auto text-[11px] text-[#6f88a8]">All changes save automatically in this browser. Use Undo and Redo in the top bar.</span>
        </div>

        {note && (
          <p role="status" className="mt-3 rounded-lg border border-[#234b80] bg-[#0d2240] px-3 py-2 text-[12px] text-[#a9d1ff]">
            {note}
          </p>
        )}
      </section>

      {/* ----------------------------- Preview ----------------------------- */}
      {preview && previewScenes.length > 0 && (
        <StoryboardPreview
          scenes={previewScenes}
          startIndex={previewStart}
          aspect={project.aspect}
          accent={accent}
          brandName={brand.name}
          projectName={project.name}
          onClose={() => setPreview(false)}
        />
      )}
      {preview && previewScenes.length === 0 && (
        <p className={`${panelClass} p-4 text-sm text-[#8fa7c7]`}>Add a visible scene to preview the storyboard.</p>
      )}

      {/* ----------------------------- Workspace tabs ----------------------------- */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Storyboard workspace">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "storyboard"}
          aria-label="Scenes workspace"
          onClick={() => setTab("storyboard")}
          className={tab === "storyboard" ? primaryBtn : secondaryBtn}
        >
          Scenes ({scenes.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "script"}
          aria-label="AI scriptwriter workspace"
          onClick={() => setTab("script")}
          className={tab === "script" ? primaryBtn : secondaryBtn}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> AI scriptwriter & versions
        </button>
        <Pill tone={status.tone === "approved" ? "good" : status.tone === "changed" ? "warn" : "neutral"}>Script: {status.label}</Pill>
        {project.storyboardTransfer && (
          <Pill tone="info">
            Last sent to Editor: {project.storyboardTransfer.count} scenes
          </Pill>
        )}
        {project.prompterHandoff && <Pill tone="info">Prompter handoff ready</Pill>}
      </div>

      {tab === "script" && <ScriptwriterPanel project={project} onUpdate={onUpdate} />}

      {tab === "storyboard" && (
        <>
          {/* Draft and import tools (kept in the DOM so paste and template inputs keep their state) */}
          <section id="storyboard-draft-panel" className={`${showDraft ? "" : "hidden"} ${panelClass} p-4 sm:p-5`} aria-label="Draft or rebuild scenes">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-[#eaf2ff]">Draft or rebuild scenes</h2>
                <p className="mt-0.5 text-[13px] text-[#8fa7c7]">
                  Templates fill the lines with your brand details. Replace or edit any scene after the draft is made.
                </p>
              </div>
              <button type="button" className={ghostBtn} onClick={() => setShowDraft(false)} aria-label="Hide draft and import tools">
                Close
              </button>
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              <Field label="Template">
                <select aria-label="Draft template" className={inputClass} value={templateId} onChange={(event) => setTemplateId(event.target.value)}>
                  {templates.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Topic or angle">
                <input aria-label="Draft topic" className={inputClass} value={topic} maxLength={600} placeholder="e.g. a weekly report that writes itself" onChange={(event) => setTopic(event.target.value)} />
              </Field>
              <Field label="Audience">
                <input aria-label="Draft audience" className={inputClass} value={audience} maxLength={120} placeholder="e.g. busy team leads" onChange={(event) => setAudience(event.target.value)} />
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
              <p className="mt-0.5 text-[12px] text-[#8fa7c7]">Each paragraph becomes a scene. With no blank lines, every two sentences become one scene.</p>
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
                Keep this scene order and structure for new projects. Placeholder words like {"{topic}"} stay as placeholders.
              </p>
              <div className="mt-2 flex flex-wrap items-end gap-2">
                <Field label="Template name" className="min-w-[220px] flex-1">
                  <input aria-label="Template name" className={inputClass} value={templateName} maxLength={50} placeholder="e.g. Weekly demo in 5 beats" onChange={(event) => setTemplateName(event.target.value)} />
                </Field>
                <button type="button" className={secondaryBtn} disabled={!hasScenes} onClick={handleSaveTemplate}>
                  Save as template
                </button>
              </div>
            </div>
          </section>

          {/* Scene workspace toolbar */}
          <section aria-label="Scenes" className="space-y-3">
            <div className={`${panelClass} flex flex-wrap items-center gap-2 p-3`}>
              <h2 className="mr-1 text-base font-semibold tracking-tight text-[#eaf2ff]">
                Scenes <span className="font-normal text-[#6f88a8]">({scenes.length})</span>
              </h2>
              <button type="button" className={secondaryBtn} disabled={scenes.length >= MAX_SCENES} onClick={handleAddScene}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Add scene
              </button>
              <button type="button" className={secondaryBtn} onClick={() => handleAddHeading("chapter")} disabled={scenes.length >= MAX_SCENES} title="Add a chapter heading scene">
                Add chapter
              </button>
              <button type="button" className={secondaryBtn} onClick={() => handleAddHeading("section")} disabled={scenes.length >= MAX_SCENES} title="Add a section heading scene">
                Add section heading
              </button>
              <button type="button" className={showDraft ? primaryBtn : secondaryBtn} aria-pressed={showDraft} aria-label="Draft and import tools" onClick={() => (showDraft ? setShowDraft(false) : openDraft())}>
                Draft &amp; import
              </button>

              <div className="ml-auto flex flex-wrap items-center gap-1.5" role="group" aria-label="Storyboard view">
                {(
                  [
                    { id: "grid", label: "Grid", icon: Layers },
                    { id: "list", label: "List", icon: List },
                    { id: "timeline", label: "Timeline", icon: Rows3 },
                  ] as { id: SceneView; label: string; icon: typeof Layers }[]
                ).map((entry) => {
                  const Icon = entry.icon;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      className={view === entry.id ? primaryBtn : secondaryBtn}
                      aria-label={`${entry.label} view`}
                      aria-pressed={view === entry.id}
                      onClick={() => changeView(entry.id)}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {entry.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`${panelClass} flex flex-wrap items-center gap-2 p-3`}>
              <label className="relative min-w-[180px] flex-1">
                <span className="sr-only">Search scenes</span>
                <input type="search" aria-label="Search scenes" className={inputClass} value={query} placeholder="Search scenes: title, narration, visual, notes…" onChange={(event) => setQuery(event.target.value)} />
              </label>
              <label className="flex items-center gap-1.5 text-[11px] text-[#93a9c5]">
                <span className="sr-only">Filter scenes</span>
                <select aria-label="Filter scenes" className={`${inputClass} w-auto py-1.5 text-[12px]`} value={filter} onChange={(event) => setFilter(event.target.value as SceneFilter)}>
                  {FILTER_OPTIONS.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Scene organisation">
                <button type="button" className={secondaryBtn} onClick={handleCopyScene} disabled={!hasScenes} title="Copy the first selected scene (or the open scene)">
                  Copy scene
                </button>
                <button type="button" className={secondaryBtn} onClick={handlePasteScene} disabled={!copied || scenes.length >= MAX_SCENES} title={copied ? `Paste "${copied.title || "Untitled scene"}" after the last selected scene` : "Copy a scene first"}>
                  Paste scene
                </button>
                <button type="button" className={secondaryBtn} onClick={handleGroup} disabled={validSelected.length < 2} title="Group two or more selected scenes">
                  Group ({validSelected.length})
                </button>
                <button type="button" className={secondaryBtn} onClick={handleUngroup} disabled={validSelected.length === 0} title="Ungroup selected scenes">
                  Ungroup
                </button>
                <button type="button" className={secondaryBtn} onClick={handleMarkSelectedComplete} disabled={validSelected.length === 0} title="Mark selected scenes complete">
                  Mark complete
                </button>
                {validSelected.length > 0 && (
                  <button type="button" className={ghostBtn} onClick={() => setSelectedIds([])} aria-label="Clear scene selection">
                    Clear selection
                  </button>
                )}
              </div>
              {(needle !== "" || filter !== "all") && (
                <p className="w-full text-[11px] text-[#8fb3dd]">
                  Showing {filtered.length} of {scenes.length} scenes. Drag reorder is off while a search or filter is active.{" "}
                  <button
                    type="button"
                    className="underline hover:text-[#eaf2ff]"
                    onClick={() => {
                      setQuery("");
                      setFilter("all");
                    }}
                  >
                    Clear search and filter
                  </button>
                </p>
              )}
            </div>

            {!hasScenes && (
              <div className={`${panelClass} px-4 py-10 text-center`}>
                <h2 className="text-base font-semibold text-[#eaf2ff]">No scenes yet</h2>
                <p className="mx-auto mt-1 max-w-md text-[13px] text-[#8fa7c7]">
                  Use Add scene to start from a blank scene, build a draft from a template, or write a script with the AI scriptwriter. You can also paste a script in Import script.
                </p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <button type="button" className={primaryBtn} onClick={handleAddScene}>
                    <Plus className="h-4 w-4" aria-hidden="true" /> Create first scene
                  </button>
                  <button type="button" className={secondaryBtn} onClick={() => openDraft("Pick a template or paste a script to build your first scenes.")}>
                    Build from a template
                  </button>
                  <button type="button" className={secondaryBtn} onClick={() => setTab("script")}>
                    Open AI scriptwriter
                  </button>
                </div>
              </div>
            )}

            {hasScenes && editingScene && (
              <SceneEditor
                project={project}
                brand={brand}
                scenes={scenes}
                scene={editingScene}
                index={editingIndex}
                tab={editorTab}
                onTab={setEditorTab}
                onChange={(patch, live) => patchScene(editingScene.id, patch, live)}
                onClose={() => setEditingId(null)}
                onDuplicate={() => handleDuplicateScene(editingScene.id)}
                onSplit={() => handleSplit(editingScene.id)}
                onMerge={() => handleMerge(editingScene.id)}
                onDelete={() => handleDeleteScene(editingScene.id)}
                onPreview={() => openPreview(Math.max(0, previewScenes.findIndex((scene) => scene.id === editingScene.id)))}
                onGenerateVisual={() => handleEditorVisual(editingScene.id)}
                onUpload={handleUpload}
                onNotice={setNote}
              />
            )}

            {hasScenes && !editingScene && (
              <p className={`${panelClass} px-3 py-2 text-[12px] text-[#93a9c5]`}>No scene is open. Use Edit on any scene card to open the scene editor.</p>
            )}

            {hasScenes && filtered.length === 0 && (
              <div className={`${panelClass} px-4 py-8 text-center text-[13px] text-[#93a9c5]`}>
                No scenes match this search or filter.{" "}
                <button
                  type="button"
                  className="underline hover:text-[#eaf2ff]"
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                >
                  Show all scenes
                </button>
              </div>
            )}

            {hasScenes && filtered.length > 0 && (
              <div className={view === "grid" ? "grid gap-3 md:grid-cols-2 2xl:grid-cols-3" : view === "list" ? "flex flex-col gap-2.5" : "overflow-x-auto pb-2"}>
                {view === "timeline" && (
                  <p className="mb-2 text-[11px] text-[#6f88a8]">Timeline view: card width follows scene length. Total runtime {formatClock(runtime)}. Drag cards or use the arrows to change the order.</p>
                )}
                <div className={view === "timeline" ? "flex items-stretch gap-3" : view === "grid" ? "contents" : "flex flex-col gap-2.5"}>
                  {filtered.map(({ scene, index }) => {
                    const n = index + 1;
                    const time = timeById.get(scene.id);
                    return (
                      <SceneCard
                        key={scene.id}
                        scene={scene}
                        index={index}
                        total={scenes.length}
                        view={view}
                        selected={selectedSet.has(scene.id)}
                        editing={editingId === scene.id}
                        dragging={draggingId === scene.id}
                        dragOver={dragOverId === scene.id && draggingId !== scene.id}
                        draggable={canDrag && !scene.locked}
                        startSec={time?.startSec ?? 0}
                        endSec={time?.endSec ?? scene.seconds}
                        onSelect={toggleSelected}
                        onEdit={() => {
                          setEditingId(scene.id);
                          setEditorTab("content");
                          window.setTimeout(() => {
                            const node = document.getElementById("scene-editor-anchor");
                            if (node && typeof node.scrollIntoView === "function") node.scrollIntoView({ behavior: "smooth", block: "start" });
                          }, 0);
                        }}
                        onPreview={() => openPreview(Math.max(0, previewScenes.findIndex((entry) => entry.id === scene.id)))}
                        onDuplicate={() => handleDuplicateScene(scene.id)}
                        onDelete={() => handleDeleteScene(scene.id)}
                        onMove={(delta) => handleMove(index, delta)}
                        onInsert={(where) => handleInsertAt(scene.id, where)}
                        onGenerateVisual={() => handleGenerateVisualFor(scene.id)}
                        onToggleComplete={() => {
                          if (scene.locked) return;
                          patchScene(scene.id, { completed: !scene.completed }, false);
                          setNote(scene.completed ? `Marked scene ${n} as in progress.` : `Marked scene ${n} complete.`);
                        }}
                        onToggleLock={() => {
                          patchScene(scene.id, { locked: !scene.locked }, false);
                          setNote(scene.locked ? `Unlocked scene ${n}.` : `Locked scene ${n}. Locked scenes keep their content and position.`);
                        }}
                        onToggleHidden={() => {
                          patchScene(scene.id, { hidden: !scene.hidden }, false);
                          setNote(scene.hidden ? `Scene ${n} is visible again in preview and handoffs.` : `Hid scene ${n} from preview, Prompter, and Editor handoffs. Its content is kept.`);
                        }}
                        onChangeColor={(value) => patchScene(scene.id, { color: value }, false)}
                        onDragStart={(event) => handleDragStart(event, scene)}
                        onDragOver={(event) => {
                          if (!draggingId) return;
                          event.preventDefault();
                          event.dataTransfer.dropEffect = "move";
                          if (dragOverId !== scene.id) setDragOverId(scene.id);
                        }}
                        onDrop={(event) => handleDropAt(event, index)}
                        onDragEnd={() => {
                          setDraggingId("");
                          setDragOverId("");
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            <span id="scene-editor-anchor" aria-hidden="true" />
            {hasScenes && scenes.length >= MAX_SCENES && (
              <p className="text-[12px] text-[#8fa7c7]">This project has the maximum of {MAX_SCENES} scenes.</p>
            )}
          </section>
        </>
      )}

      {handoffOpen && (
        <PrompterHandoffDialog project={project} selectedIds={validSelected} onClose={() => setHandoffOpen(false)} onSend={handleSendPrompter} />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Storyboard preview                                                  */
/* ------------------------------------------------------------------ */

function StoryboardPreview({
  scenes,
  startIndex,
  aspect,
  accent,
  brandName,
  projectName,
  onClose,
}: {
  scenes: readonly Scene[];
  startIndex: number;
  aspect: AspectId;
  accent: string;
  brandName: string;
  projectName: string;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(Math.min(scenes.length - 1, Math.max(0, startIndex)));
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [guides, setGuides] = useState(false);
  const safeIndex = Math.min(index, scenes.length - 1);
  const scene = scenes[safeIndex];
  const length = Math.max(1, scene?.seconds ?? 1);
  const runtime = totalSeconds(scenes);
  const time = sceneTimes(scenes).find((entry) => entry.scene.id === scene?.id);
  const transitions = (scene?.transitionIn ? transitionLabel(scene.transitionIn) : "None") + " in · " + (scene?.transitionOut ? transitionLabel(scene.transitionOut) : "None") + " out";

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

  function jump(next: number) {
    setIndex(Math.min(scenes.length - 1, Math.max(0, next)));
    setElapsed(0);
    setPlaying(false);
  }

  const ratio = aspectRatioCss(aspect);
  const frameWidth = aspect === "16:9" ? "max-w-[560px]" : aspect === "1:1" ? "max-w-[400px]" : aspect === "4:5" ? "max-w-[330px]" : aspect === "21:9" ? "max-w-[640px]" : aspect === "4:3" ? "max-w-[480px]" : "max-w-[310px]";

  return (
    <section aria-label="Storyboard preview" className={`${panelClass} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-[#eaf2ff]">Storyboard preview</h2>
          <p className="text-[12px] text-[#8fa7c7]">
            Scene {safeIndex + 1} of {scenes.length} · {formatClock(elapsed)} / {formatClock(length)} · Total runtime {formatClock(runtime)}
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
          <button type="button" className={guides ? primaryBtn : secondaryBtn} aria-label="Show guides" aria-pressed={guides} onClick={() => setGuides((value) => !value)}>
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
          <div className={`relative mx-auto mt-4 w-full ${frameWidth} overflow-hidden rounded-2xl border border-[#223650] bg-[#08111f]`} style={{ aspectRatio: ratio }}>
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background: `radial-gradient(circle at 25% 15%, ${accent}38, transparent 55%), radial-gradient(circle at 85% 85%, #6cc7ff22, transparent 50%)`,
              }}
            />
            <div className="relative flex h-full flex-col justify-between gap-2 p-4">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold tracking-wider uppercase">
                <span className="inline-flex items-center rounded-full border border-[#223650] bg-[#08111f]/70 px-2 py-0.5" style={{ color: sceneKindTint(scene.kind) }}>
                  {sceneKindLabel(scene.kind)}
                </span>
                <span className="truncate text-[#9db4d2]">{scene.title || `Scene ${safeIndex + 1}`}</span>
              </div>
              <div className="text-center">
                {scene.onScreen ? (
                  <p className="text-[clamp(20px,4.5vw,32px)] leading-tight font-black text-white" style={{ textShadow: `0 2px 24px ${accent}66` }}>
                    {scene.onScreen}
                  </p>
                ) : (
                  <p className="text-base font-semibold text-[#6f88a8]">No on-screen text yet</p>
                )}
                <p className="mt-2 text-[11px] leading-4 text-[#93aed0]">{scene.visual || "Add a visual direction to this scene."}</p>
              </div>
              <p className="rounded-lg bg-black/55 px-3 py-2 text-center text-[12px] leading-5 text-[#eaf2ff]">{scene.narration || "No narration yet."}</p>
            </div>
            {guides && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
                <div className="absolute inset-0 grid grid-cols-3 grid-rows-3">
                  {Array.from({ length: 9 }, (_, cell) => (
                    <div key={cell} className="border border-white/15" />
                  ))}
                </div>
                <div className="absolute rounded-lg border-2 border-dashed border-[#5aa9ff]/80" style={{ inset: aspect === "16:9" ? "8% 6%" : "12% 7%" }} />
                <span className="absolute top-[13%] left-1/2 -translate-x-1/2 rounded bg-black/60 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[#5aa9ff] uppercase">Safe area</span>
              </div>
            )}
          </div>
          <div className="mx-auto mt-3 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-[#16263d]">
            <div className="h-full rounded-full transition-[width] duration-100" style={{ width: `${Math.min(100, (elapsed / length) * 100)}%`, backgroundColor: accent }} />
          </div>

          <div className="mt-4 grid gap-3 lg:grid-cols-[1.2fr_1fr]">
            <div className="rounded-xl border border-[#1c3049] bg-[#0c1729] p-3" aria-label="Preview scene details">
              <p className="text-[11px] font-semibold tracking-wider text-[#6f88a8] uppercase">Scene details</p>
              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
                <div>
                  <dt className="text-[10px] text-[#6f88a8] uppercase">Duration</dt>
                  <dd className="text-[#eaf2ff]">
                    {scene.seconds}s ({formatClock(time?.startSec ?? 0)} – {formatClock(time?.endSec ?? scene.seconds)})
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] text-[#6f88a8] uppercase">Type</dt>
                  <dd className="text-[#eaf2ff]">{sceneKindLabel(scene.kind)}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[10px] text-[#6f88a8] uppercase">Narration</dt>
                  <dd className="leading-5 text-[#c3d4ea]">{scene.narration || "No narration yet."}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[10px] text-[#6f88a8] uppercase">On-screen text</dt>
                  <dd className="text-[#c3d4ea]">{scene.onScreen || "None"}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[10px] text-[#6f88a8] uppercase">Transitions</dt>
                  <dd className="text-[#c3d4ea]">{transitions}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[10px] text-[#6f88a8] uppercase">Media</dt>
                  <dd className="text-[#c3d4ea]">{scene.mediaName || (scene.mediaId ? "Media assigned" : "No media assigned")}</dd>
                </div>
              </dl>
            </div>
            <div className="rounded-xl border border-[#1c3049] bg-[#0c1729] p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold tracking-wider text-[#6f88a8] uppercase">Thumbnails</p>
                <span className="text-[11px] text-[#93a9c5]">{scenes.length} scenes · {formatClock(runtime)}</span>
              </div>
              <div className="mt-2 grid max-h-64 grid-cols-3 gap-2 overflow-auto pr-1 sm:grid-cols-4 lg:grid-cols-3">
                {scenes.map((entry, i) => {
                  const tint = entry.color || sceneKindTint(entry.kind);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      aria-label={`Show scene ${i + 1}: ${entry.title || "Untitled scene"}`}
                      aria-current={i === safeIndex ? "true" : undefined}
                      onClick={() => jump(i)}
                      className={`overflow-hidden rounded-lg border text-left transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff] ${
                        i === safeIndex ? "border-[#5aa9ff] ring-2 ring-[#5aa9ff]/40" : "border-[#1c3049] hover:border-[#2c4b73]"
                      }`}
                    >
                      <div className="flex h-16 flex-col justify-between p-1.5" style={{ background: `radial-gradient(circle at 25% 20%, ${tint}55, transparent 65%), #08111f` }}>
                        <span className="text-[9px] font-bold text-[#eaf2ff]">#{i + 1}</span>
                        <span className="truncate text-[10px] font-semibold text-[#eaf2ff]">{entry.onScreen || entry.title || `Scene ${i + 1}`}</span>
                      </div>
                      <div className="flex items-center justify-between gap-1 bg-[#101d31] px-1.5 py-1 text-[9px] text-[#93a9c5]">
                        <span className="truncate">{sceneKindLabel(entry.kind)}</span>
                        <span className="shrink-0">{entry.seconds}s</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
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
    "4:3": [1440, 1080],
    "21:9": [2520, 1080],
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
