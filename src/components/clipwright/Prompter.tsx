"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import {
  Camera,
  Download,
  FastForward,
  History,
  Maximize2,
  Mic,
  Minimize2,
  Monitor,
  MonitorPlay,
  Pause,
  Play,
  RotateCcw,
  Rewind,
  Square,
} from "lucide-react";
import {
  MAX_CLIPS,
  PROMPTER_RECORDING_MODES,
  addLocalClip,
  fitScenesToDuration,
  formatClock,
  isLoopbackInputLabel,
  makeId,
  totalSeconds,
  type Project,
  type PrompterDoc,
  type PrompterRecording,
  type PrompterRecordingMode,
  type PrompterVersion,
} from "@/lib/clipwright";
import {
  audioInputName,
  listAudioInputs,
  microphoneInUse,
  openMicrophone,
  readSavedAudioInput,
  saveAudioInput,
  type AudioInputOption,
} from "@/lib/clipwright-audio";
import {
  deleteRecordingMedia,
  deleteVoiceMedia,
  loadRecordingMediaById,
  loadVoiceMedia,
  saveClipMedia,
  saveRecordingMedia,
  saveVoiceMedia,
} from "@/lib/clipwright-media";
import { addTimelineClip, timelineDuration } from "@/lib/clipwright-timeline";
import { visibleScenes } from "@/lib/clipwright-storyboard";
import {
  DEFAULT_DISPLAY,
  DEFAULT_SHORTCUTS,
  PROMPTER_SHORTCUTS,
  SPEECH_LANGUAGES,
  addPrompterRecording,
  addPrompterVersion,
  currentPrompterDoc,
  ensureExtension,
  findSpeechMatch,
  keyLabel,
  makePrompterProposal,
  makePrompterVersion,
  nextTakeNumber,
  normalizeEventKey,
  parsePrompterScript,
  prompterFontStack,
  prompterModeLabel,
  prompterRecordingFileName,
  prompterRecordingName,
  prompterTextFromScenes,
  recordingExtensionFor,
  sanitizeDisplay,
  sanitizePresets,
  sanitizeShortcutMap,
  sentenceForWord,
  storyboardHasNewerScript,
  tokenizeWords,
  type PrompterDisplay,
  type PrompterPreset,
  type PrompterProposal,
  type PrompterShortcutId,
  type PrompterShortcutMap,
} from "@/lib/clipwright-prompter";
import {
  ConfirmButton,
  dangerBtn,
  downloadBlob,
  ghostBtn,
  inputClass,
  panelClass,
  primaryBtn,
  safeFileName,
  secondaryBtn,
} from "./ui";
import {
  AiAssistPanel,
  PrompterSettingsPanel,
  PrompterVersionsPanel,
  RecordingsLibrary,
  ScriptEditorPanel,
} from "./PrompterPanels";

/* ------------------------------------------------------------------ */
/* Storage keys and small helpers                                      */
/* ------------------------------------------------------------------ */

const KEYS = {
  display: "clipwright-prompter-display-v1",
  presets: "clipwright-prompter-presets-v1",
  shortcuts: "clipwright-prompter-shortcuts-v1",
  consent: "clipwright-prompter-ai-consent-v1",
  speed: "clipwright-prompter-speed-v1",
  reading: "clipwright-prompter-reading-v1",
  speechLang: "clipwright-prompter-speech-lang-v1",
  camera: "clipwright-prompter-camera-v1",
};

function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* Storage may be blocked. Settings then last for this visit only. */
  }
}

function withAlpha(hex: string, alpha: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? `${hex}${alpha}` : hex;
}

const VIDEO_MIMES = [
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm",
  "video/mp4",
];

const AUDIO_MIMES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];

const SPEED_PRESETS: { label: string; value: number }[] = [
  { label: "Slow", value: 20 },
  { label: "Normal", value: 36 },
  { label: "Fast", value: 54 },
  { label: "Rapid", value: 80 },
];

function pickVideoMime(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  return VIDEO_MIMES.find((type) => MediaRecorder.isTypeSupported(type)) ?? null;
}

function pickAudioMime(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  return AUDIO_MIMES.find((type) => MediaRecorder.isTypeSupported(type)) ?? null;
}

function errorNameOf(error: unknown): string {
  if (error && typeof error === "object" && "name" in error) return String((error as { name?: unknown }).name ?? "");
  return "";
}

function cameraErrorText(error: unknown): string {
  const name = errorNameOf(error);
  if (name === "NotFoundError" || name === "DevicesNotFoundError") return "The camera was not found. Connect a camera, then try again.";
  if (name === "NotReadableError") return "The camera is busy or cannot be read. Close other apps that use it, then try again.";
  if (name === "NotAllowedError" || name === "SecurityError") return "Camera access was blocked. Allow the camera for this site in the browser (the icon at the left of the address bar), then try again.";
  return "The camera could not start. Check the camera permission, then try again.";
}

function micErrorText(error: unknown): string {
  const name = errorNameOf(error);
  if (name === "NotFoundError" || name === "DevicesNotFoundError") return "No microphone was found. Connect a microphone, then try again.";
  if (name === "NotReadableError") return "The microphone is busy or cannot be read. Close other apps that use it, then try again.";
  if (name === "NotAllowedError" || name === "SecurityError") return "Microphone access was blocked. Allow the microphone for this site in the browser, then try again.";
  return "The microphone could not start. Check the microphone permission, then try again.";
}

function screenErrorText(error: unknown): string {
  const name = errorNameOf(error);
  if (name === "NotFoundError") return "No screen, window or tab was found to share. Start again and pick a screen, window or tab.";
  if (name === "NotReadableError") return "The browser could not capture the screen. Close other screen-sharing apps, then try again.";
  if (name === "NotAllowedError" || name === "AbortError" || name === "SecurityError") {
    return "Screen sharing was canceled or blocked. Start again and pick a screen, window or tab to share. If no picker opened, check that this browser allows screen sharing.";
  }
  return "Screen sharing could not start. Check the browser screen-sharing permission, then try again.";
}

function playQuietly(video: HTMLVideoElement): Promise<void> {
  return video
    .play()
    .catch(() => undefined)
    .then(() => undefined);
}

function drawMixedFrame(ctx: CanvasRenderingContext2D, width: number, height: number, screenVideo: HTMLVideoElement, cameraVideo: HTMLVideoElement) {
  ctx.fillStyle = "#070e1c";
  ctx.fillRect(0, 0, width, height);
  if (screenVideo.readyState >= 2 && screenVideo.videoWidth > 0 && screenVideo.videoHeight > 0) {
    const scale = Math.min(width / screenVideo.videoWidth, height / screenVideo.videoHeight);
    const drawW = screenVideo.videoWidth * scale;
    const drawH = screenVideo.videoHeight * scale;
    ctx.drawImage(screenVideo, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
  }
  if (cameraVideo.readyState >= 2 && cameraVideo.videoWidth > 0 && cameraVideo.videoHeight > 0) {
    const pipW = Math.round(width * 0.26);
    const pipH = Math.max(1, Math.round(pipW * (cameraVideo.videoHeight / cameraVideo.videoWidth)));
    const margin = Math.round(width * 0.025);
    const x = width - pipW - margin;
    const y = height - pipH - margin;
    ctx.fillStyle = "rgba(5, 11, 22, 0.92)";
    ctx.fillRect(x - 4, y - 4, pipW + 8, pipH + 8);
    ctx.drawImage(cameraVideo, x, y, pipW, pipH);
  }
}

/** Makes a small thumbnail from a finished video take. Returns "" when no frame can be read. */
function makeThumbFromBlob(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    if (typeof document === "undefined" || !blob.type.startsWith("video/")) {
      resolve("");
      return;
    }
    let done = false;
    const url = URL.createObjectURL(blob);
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    const finish = (value: string) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      try {
        video.pause();
        video.removeAttribute("src");
        video.load();
      } catch {
        /* The video node is temporary. */
      }
      URL.revokeObjectURL(url);
      resolve(value);
    };
    const timer = window.setTimeout(() => finish(""), 3000);
    video.onloadeddata = () => {
      try {
        if (video.readyState >= 2) video.currentTime = Math.min(0.15, Number.isFinite(video.duration) ? video.duration / 2 : 0.1);
      } catch {
        finish("");
      }
    };
    video.onseeked = () => {
      try {
        if (video.videoWidth <= 0 || video.videoHeight <= 0) {
          finish("");
          return;
        }
        const canvas = document.createElement("canvas");
        canvas.width = 160;
        canvas.height = 90;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          finish("");
          return;
        }
        ctx.fillStyle = "#050b15";
        ctx.fillRect(0, 0, 160, 90);
        const scale = Math.min(160 / video.videoWidth, 90 / video.videoHeight);
        const dw = video.videoWidth * scale;
        const dh = video.videoHeight * scale;
        ctx.drawImage(video, (160 - dw) / 2, (90 - dh) / 2, dw, dh);
        finish(canvas.toDataURL("image/jpeg", 0.6));
      } catch {
        finish("");
      }
    };
    video.onerror = () => finish("");
    video.src = url;
  });
}

function probeAudioDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = document.createElement("audio");
    let settled = false;
    const finish = (value: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      audio.removeAttribute("src");
      resolve(Number.isFinite(value) && value > 0 ? Math.round(value * 10) / 10 : 0);
    };
    const read = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) finish(audio.duration);
    };
    const timer = window.setTimeout(() => finish(0), 4000);
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        finish(audio.duration);
        return;
      }
      audio.ondurationchange = read;
      audio.ontimeupdate = read;
      try {
        audio.currentTime = 1e7;
      } catch {
        /* The timer above still ends the read. */
      }
    };
    audio.onerror = () => finish(0);
    audio.src = url;
  });
}

async function listVideoInputs(): Promise<{ deviceId: string; label: string }[]> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) return [];
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const cams = devices.filter((device) => device.kind === "videoinput" && Boolean(device.deviceId));
    return cams.map((device, index) => ({ deviceId: device.deviceId, label: device.label || `Camera ${index + 1}` }));
  } catch {
    return [];
  }
}

async function openCamera(deviceId: string): Promise<MediaStream> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) throw new Error("No camera support");
  const base: MediaTrackConstraints = { width: { ideal: 1280 }, height: { ideal: 720 } };
  const tries: MediaTrackConstraints[] = deviceId ? [{ ...base, deviceId: { exact: deviceId } }, base] : [base];
  let lastError: unknown = null;
  for (const video of tries) {
    try {
      return await navigator.mediaDevices.getUserMedia({ video, audio: false });
    } catch (error) {
      lastError = error;
      const name = errorNameOf(error);
      if (name === "NotAllowedError" || name === "SecurityError" || name === "NotReadableError" || name === "AbortError" || name === "NotFoundError") throw error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("The camera could not start.");
}

function readSavedCameraInput(): string {
  return readStored(KEYS.camera) ?? "";
}

/* ------------------------------------------------------------------ */
/* Speech recognition types                                            */
/* ------------------------------------------------------------------ */

type SpeechAlternative = { transcript: string };
type SpeechResult = { isFinal: boolean; length: number; 0: SpeechAlternative };
type SpeechResultEvent = { resultIndex: number; results: { length: number; [index: number]: SpeechResult } };
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

function getSpeechCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const found = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return found.SpeechRecognition ?? found.webkitSpeechRecognition ?? null;
}

interface CaptureContext {
  mime: string;
  mode: PrompterRecordingMode;
  screenStream: MediaStream | null;
  cameraStream: MediaStream | null;
  cameraOwned: boolean;
  micStream: MediaStream | null;
  recordStream: MediaStream | null;
  canvas: HTMLCanvasElement | null;
  helperVideos: HTMLVideoElement[];
  drawTimer: number | null;
  screenEnd: { track: MediaStreamTrack; handler: () => void } | null;
  systemAudioAsked: boolean;
  systemShared: boolean;
  mixNote: string;
}

function emptyCapture(): CaptureContext {
  return {
    mime: "video/webm",
    mode: "camera",
    screenStream: null,
    cameraStream: null,
    cameraOwned: false,
    micStream: null,
    recordStream: null,
    canvas: null,
    helperVideos: [],
    drawTimer: null,
    screenEnd: null,
    systemAudioAsked: false,
    systemShared: false,
    mixNote: "",
  };
}

/* ------------------------------------------------------------------ */
/* Audio level meter                                                   */
/* ------------------------------------------------------------------ */

function LevelMeter({ level }: { level: number }) {
  const bars = 14;
  const lit = Math.round(Math.min(1, Math.max(0, level)) * bars);
  return (
    <span className="inline-flex items-end gap-0.5" role="meter" aria-label="Microphone level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)} title="Microphone level">
      {Array.from({ length: bars }, (_, index) => (
        <span
          key={index}
          className="w-1 rounded-sm"
          style={{
            height: `${6 + index * 0.9}px`,
            backgroundColor: index < lit ? (index > bars - 3 ? "#ff8b7a" : index > bars - 6 ? "#f0a64a" : "#22b88a") : "#1c3049",
          }}
        />
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Prompter                                                            */
/* ------------------------------------------------------------------ */

export default function Prompter({
  project,
  onUpdate,
  onGoStoryboard,
  onGoCuts,
  onGoEditor,
}: {
  project: Project;
  onUpdate: (updater: (project: Project) => Project) => void;
  onGoStoryboard: () => void;
  onGoCuts?: () => void;
  onGoEditor?: () => void;
}) {
  const projectRef = useRef(project);
  projectRef.current = project;
  const mountedRef = useRef(true);

  /* ---------------- Script and derived data ---------------- */
  const doc = useMemo(() => currentPrompterDoc(project), [project]);
  const parsed = useMemo(() => parsePrompterScript(doc.text, doc.sceneIds), [doc.text, doc.sceneIds]);
  const visible = useMemo(() => visibleScenes(project.scenes), [project.scenes]);
  const newerStoryboard = useMemo(() => storyboardHasNewerScript(project), [project]);

  const textRef = useRef(doc.text);
  textRef.current = doc.text;
  const parsedRef = useRef(parsed);
  parsedRef.current = parsed;
  const docRef = useRef(doc);
  docRef.current = doc;

  const [tab, setTab] = useState<"script" | "ai" | "versions" | "settings">("script");
  const [notice, setNotice] = useState("");
  const [noticeAction, setNoticeAction] = useState<"cuts" | "editor" | "">("");

  function say(message: string, action: "cuts" | "editor" | "" = "") {
    setNotice(message);
    setNoticeAction(action);
  }

  /* ---------------- Appearance, presets, shortcuts ---------------- */
  const [display, setDisplay] = useState<PrompterDisplay>({ ...DEFAULT_DISPLAY });
  const [presets, setPresets] = useState<PrompterPreset[]>([]);
  const [shortcuts, setShortcuts] = useState<PrompterShortcutMap>({ ...DEFAULT_SHORTCUTS });
  const [consent, setConsent] = useState(false);
  const [armedShortcut, setArmedShortcut] = useState<PrompterShortcutId | "">("");
  const [speed, setSpeed] = useState(36);
  const [readingMode, setReadingMode] = useState<"continuous" | "scene">("continuous");
  const [countdownBeforeRead, setCountdownBeforeRead] = useState(0);
  const [manualMode, setManualMode] = useState(false);

  const displayRef = useRef(display);
  displayRef.current = display;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const manualModeRef = useRef(manualMode);
  manualModeRef.current = manualMode;
  const readingModeRef = useRef(readingMode);
  readingModeRef.current = readingMode;
  const shortcutsRef = useRef(shortcuts);
  shortcutsRef.current = shortcuts;
  const armedShortcutRef = useRef(armedShortcut);
  armedShortcutRef.current = armedShortcut;
  const countdownBeforeReadRef = useRef(countdownBeforeRead);
  countdownBeforeReadRef.current = countdownBeforeRead;

  useEffect(() => {
    const storedDisplay = readStored(KEYS.display);
    if (storedDisplay) {
      try {
        setDisplay(sanitizeDisplay(JSON.parse(storedDisplay)));
      } catch {
        /* Keep the default look. */
      }
    }
    const storedPresets = readStored(KEYS.presets);
    if (storedPresets) {
      try {
        setPresets(sanitizePresets(JSON.parse(storedPresets)));
      } catch {
        /* No saved presets. */
      }
    }
    const storedShortcuts = readStored(KEYS.shortcuts);
    if (storedShortcuts) {
      try {
        setShortcuts(sanitizeShortcutMap(JSON.parse(storedShortcuts)));
      } catch {
        /* Keep the default keys. */
      }
    }
    const storedConsent = readStored(KEYS.consent);
    if (storedConsent === "1") setConsent(true);
    const storedSpeed = Number(readStored(KEYS.speed));
    if (Number.isFinite(storedSpeed) && storedSpeed >= 10 && storedSpeed <= 110) setSpeed(Math.round(storedSpeed / 2) * 2);
    const storedReading = readStored(KEYS.reading);
    if (storedReading === "scene") setReadingMode("scene");
  }, []);

  useEffect(() => {
    writeStored(KEYS.display, JSON.stringify(display));
  }, [display]);
  useEffect(() => {
    writeStored(KEYS.presets, JSON.stringify(presets));
  }, [presets]);
  useEffect(() => {
    writeStored(KEYS.shortcuts, JSON.stringify(shortcuts));
  }, [shortcuts]);
  useEffect(() => {
    writeStored(KEYS.consent, consent ? "1" : "0");
  }, [consent]);
  useEffect(() => {
    writeStored(KEYS.speed, String(speed));
  }, [speed]);
  useEffect(() => {
    writeStored(KEYS.reading, readingMode);
  }, [readingMode]);

  function updateDisplay(patch: Partial<PrompterDisplay>) {
    setDisplay((current) => sanitizeDisplay({ ...current, ...patch }));
  }

  /* ---------------- Undo / redo and script writing ---------------- */
  const historyRef = useRef<{ past: string[]; future: string[] }>({ past: [], future: [] });
  const lastPushRef = useRef(0);
  const [histCounts, setHistCounts] = useState({ undo: 0, redo: 0 });

  function syncHist() {
    setHistCounts({ undo: historyRef.current.past.length, redo: historyRef.current.future.length });
  }

  function pushHistory(currentText: string, force: boolean) {
    const now = Date.now();
    const hist = historyRef.current;
    if (!force && now - lastPushRef.current < 700 && hist.past.length > 0) {
      lastPushRef.current = now;
      return;
    }
    hist.past.push(currentText);
    if (hist.past.length > 60) hist.past.shift();
    hist.future = [];
    lastPushRef.current = now;
  }

  function applyText(next: string) {
    onUpdate((current) => {
      const base = currentPrompterDoc(current);
      const nextDoc: PrompterDoc = { ...base, text: next.slice(0, 40000), updatedAt: Date.now() };
      return { ...current, prompterScript: nextDoc, updatedAt: Date.now() };
    });
  }

  function handleTextChange(next: string) {
    pushHistory(textRef.current, false);
    applyText(next);
    syncHist();
  }

  function replaceTextExternal(next: string, baseDoc?: Partial<PrompterDoc>, forceDoc = false) {
    pushHistory(textRef.current, true);
    onUpdate((current) => {
      const baseCurrent = currentPrompterDoc(current);
      const nextDoc: PrompterDoc = {
        ...baseCurrent,
        ...(baseDoc ?? {}),
        text: next.slice(0, 40000),
        updatedAt: Date.now(),
      };
      return { ...current, ...(forceDoc && baseDoc ? { prompterHandoff: null } : {}), prompterScript: nextDoc, updatedAt: Date.now() };
    });
    syncHist();
    resetEngine();
  }

  function undo() {
    const hist = historyRef.current;
    if (hist.past.length === 0) return;
    const previous = hist.past.pop() as string;
    hist.future.push(textRef.current);
    lastPushRef.current = 0;
    applyText(previous);
    syncHist();
  }

  function redo() {
    const hist = historyRef.current;
    if (hist.future.length === 0) return;
    const next = hist.future.pop() as string;
    hist.past.push(textRef.current);
    lastPushRef.current = 0;
    applyText(next);
    syncHist();
  }

  /* ---------------- Versions ---------------- */
  function saveVersion(label: string, origin: string, text: string = textRef.current) {
    if (!text.trim()) return false;
    const version = makePrompterVersion(text, { label, origin });
    onUpdate((current) => ({
      ...current,
      prompterVersions: addPrompterVersion(current.prompterVersions, version),
      updatedAt: Date.now(),
    }));
    return true;
  }

  function handleSaveVersion() {
    if (!textRef.current.trim()) {
      say("There is no script text to save yet.");
      return;
    }
    const stamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    saveVersion(`Saved ${stamp}`, doc.origin === "handoff" ? "handoff" : doc.origin === "storyboard" ? "storyboard" : "manual");
    say("Saved the current script as a version.");
  }

  function restoreVersion(version: PrompterVersion) {
    if (textRef.current.trim() && textRef.current !== version.text) {
      saveVersion("Before restore", "manual");
    }
    const nextDoc: PrompterDoc = {
      ...currentPrompterDoc(project),
      text: version.text,
      origin: version.origin === "storyboard" || version.origin === "handoff" ? version.origin : "custom",
      updatedAt: Date.now(),
    };
    onUpdate((current) => ({ ...current, prompterScript: nextDoc, updatedAt: Date.now() }));
    historyRef.current.past.push(textRef.current);
    historyRef.current.future = [];
    syncHist();
    resetEngine();
    say(`Restored "${version.label}". The earlier text was saved as a version first.`);
  }

  function deleteVersion(version: PrompterVersion) {
    onUpdate((current) => ({
      ...current,
      prompterVersions: current.prompterVersions.filter((item) => item.id !== version.id),
      updatedAt: Date.now(),
    }));
    say(`Deleted version "${version.label}".`);
  }

  /* ---------------- Import, new script ---------------- */
  function importFromStoryboard() {
    const text = prompterTextFromScenes(project.scenes);
    if (!text.trim()) {
      say("The Storyboard has no narration or dialogue to import yet.");
      return;
    }
    if (textRef.current.trim()) saveVersion("Before Storyboard import", "manual");
    const sourceDoc: PrompterDoc = {
      text,
      origin: "storyboard",
      sourceProjectId: project.id,
      sourceVersionId: project.approvedVersionId || "",
      sceneIds: visible.map((scene) => scene.id),
      updatedAt: Date.now(),
    };
    replaceTextExternal(text, sourceDoc, true);
    setProposal(null);
    say(`Imported ${visible.length} ${visible.length === 1 ? "scene" : "scenes"} from the Storyboard. Visual directions, notes and audio notes are not read aloud.`);
  }

  useEffect(() => {
    if (tab === "ai") setTab("ai");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function importFile(file: File | null | undefined) {
    if (!file) return;
    if (file.size > 400000) {
      say("That file is larger than 400 KB. Shorten the file and try again.");
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => say("The file could not be read.");
    reader.onload = () => {
      const raw = String(reader.result ?? "").replace(/\r\n?/g, "\n").trim();
      if (!raw) {
        say(`"${file.name}" has no text.`);
        return;
      }
      if (textRef.current.trim()) saveVersion("Before file import", "manual");
      replaceTextExternal(raw.slice(0, 40000), { origin: "custom", sourceProjectId: project.id, sourceVersionId: "", sceneIds: [] });
      setProposal(null);
      say(`Imported "${file.name}".`);
    };
    reader.readAsText(file);
  }

  function startNewScript() {
    if (textRef.current.trim()) saveVersion("Before new script", "manual");
    replaceTextExternal("", { origin: "custom", sourceProjectId: project.id, sourceVersionId: "", sceneIds: [] });
    setProposal(null);
    say("Started a new empty script. The earlier text is saved as a version.");
    setTab("script");
  }

  function useFullStoryboardScript() {
    if (textRef.current.trim()) saveVersion("Before full storyboard script", "manual");
    onUpdate((current) => ({
      ...current,
      prompterHandoff: null,
      prompterScript: current.prompterScript && current.prompterScript.origin === "handoff" ? null : current.prompterScript,
      updatedAt: Date.now(),
    }));
    historyRef.current.past.push(textRef.current);
    historyRef.current.future = [];
    syncHist();
    resetEngine();
    say("The Prompter now reads the full Storyboard script.");
  }

  /* ---------------- AI assistance ---------------- */
  const [proposal, setProposal] = useState<PrompterProposal | null>(null);
  const [aiBusy, setAiBusy] = useState("");

  function runAiAction(action: string) {
    if (!consent) {
      say("Turn on the AI assistance consent checkbox first. Nothing is sent anywhere.");
      return;
    }
    setAiBusy(action);
    window.setTimeout(() => {
      if (!mountedRef.current) return;
      const target = Math.max(15, Math.round(Number(projectRef.current.scriptBrief?.durationSec) || 60));
      const next = makePrompterProposal(action, textRef.current, target);
      setAiBusy("");
      if (!next) {
        say("There is no script text for the assistant to work on.");
        return;
      }
      setProposal(next);
      say(`${next.label}: proposal ready. Your script did not change yet.`);
    }, 60);
  }

  function acceptProposal() {
    if (!proposal || proposal.kind !== "text") return;
    saveVersion(`Before AI: ${proposal.label}`, "manual");
    historyRef.current.past.push(textRef.current);
    historyRef.current.future = [];
    syncHist();
    const next = proposal.text;
    setProposal(null);
    replaceTextExternal(next, { origin: "custom" });
    say("Applied the AI proposal. The earlier text is saved as a version.");
  }

  function saveProposalAsVersion() {
    if (!proposal) return;
    saveVersion(`AI: ${proposal.label}`, "ai", proposal.text);
    say("Saved the proposal as a version. The current script did not change.");
  }

  /* ---------------- Teleprompter engine ---------------- */
  const boxRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const sentenceElsRef = useRef<Map<string, HTMLElement>>(new Map());
  const lastPctRef = useRef(0);
  const readingPosRef = useRef(display.readingPosition);
  readingPosRef.current = display.readingPosition;

  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [progress, setProgress] = useState(0);
  const [activeSentenceId, setActiveSentenceId] = useState("");
  const [activeBlockId, setActiveBlockId] = useState("");
  const [sceneIndex, setSceneIndex] = useState(0);
  const [countdownLeft, setCountdownLeft] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const runningRef = useRef(running);
  runningRef.current = running;
  const sceneIndexRef = useRef(sceneIndex);
  sceneIndexRef.current = sceneIndex;

  const sceneIdx = Math.max(0, Math.min(parsed.sceneCount - 1, sceneIndex));
  const visibleBlocks = readingMode === "scene" ? parsed.blocks.filter((block) => block.sceneIndex === sceneIdx) : parsed.blocks;

  function updateReadingPosition() {
    const box = boxRef.current;
    if (!box) return;
    const maxTop = Math.max(1, box.scrollHeight - box.clientHeight);
    const pct = Math.round(Math.min(1, Math.max(0, box.scrollTop / maxTop)) * 100);
    if (pct !== lastPctRef.current) {
      lastPctRef.current = pct;
      setProgress(pct);
    }
    const boxRect = box.getBoundingClientRect();
    const line = boxRect.top + box.clientHeight * (readingPosRef.current / 100);
    let foundSentence = "";
    let foundBlock = "";
    let nextSentence = "";
    let nextBlock = "";
    for (const [id, el] of sentenceElsRef.current) {
      const rect = el.getBoundingClientRect();
      if (rect.height === 0) continue;
      if (rect.top <= line && rect.bottom > line - 2) {
        foundSentence = id;
        foundBlock = el.getAttribute("data-block-id") ?? "";
        break;
      }
      // Between blocks (for example on a heading or pause), keep the next line ready.
      if (!nextSentence && rect.bottom > line - 2) {
        nextSentence = id;
        nextBlock = el.getAttribute("data-block-id") ?? "";
      }
    }
    const chosenSentence = foundSentence || nextSentence;
    const chosenBlock = foundSentence ? foundBlock : nextBlock;
    if (chosenSentence) {
      setActiveSentenceId((prev) => (prev === chosenSentence ? prev : chosenSentence));
      setActiveBlockId((prev) => (prev === chosenBlock ? prev : chosenBlock));
    }
  }

  function resetEngine() {
    const box = boxRef.current;
    if (box) box.scrollTop = 0;
    setRunning(false);
    setElapsed(0);
    setCountdownLeft(0);
    lastPctRef.current = -1;
    setProgress(0);
    setActiveSentenceId("");
    setActiveBlockId("");
    speechCursorRef.current = 0;
    setSpeechSentenceId("");
    setSpeechBlockId("");
  }

  function scrollToSentence(sentenceId: string) {
    const box = boxRef.current;
    const el = sentenceElsRef.current.get(sentenceId);
    if (!box || !el) return;
    const maxTop = Math.max(0, box.scrollHeight - box.clientHeight);
    const target = Math.max(0, Math.min(maxTop, el.offsetTop - box.clientHeight * (readingPosRef.current / 100) + el.offsetHeight / 2));
    box.scrollTop = target;
    updateReadingPosition();
  }

  function manualScrollBy(delta: number) {
    const box = boxRef.current;
    if (!box) return;
    pauseSpeechFollow();
    box.scrollTop = Math.max(0, Math.min(Math.max(0, box.scrollHeight - box.clientHeight), box.scrollTop + delta));
    updateReadingPosition();
  }

  function beginScroll() {
    if (!parsedRef.current.blocks.length) {
      say("There is no script text to scroll. Write or paste a script first.");
      return;
    }
    if (manualMode) {
      say("Auto scrolling is off. Turn it on or use the manual controls.");
      return;
    }
    pauseSpeechFollow();
    const box = boxRef.current;
    if (box && box.scrollTop + box.clientHeight >= box.scrollHeight - 2) {
      box.scrollTop = 0;
      setElapsed(0);
      setActiveSentenceId("");
      setActiveBlockId("");
    }
    if (countdownBeforeRead > 0) {
      setCountdownLeft(countdownBeforeRead);
      return;
    }
    setRunning(true);
  }

  function toggleScroll() {
    if (running) {
      setRunning(false);
    } else {
      beginScroll();
    }
  }

  function stopReading() {
    setRunning(false);
    setCountdownLeft(0);
  }

  function resetPrompter() {
    pauseSpeechFollow();
    resetEngine();
    const box = boxRef.current;
    if (box) box.scrollTop = 0;
  }

  function goToScene(target: number) {
    const count = parsedRef.current.sceneCount;
    const next = Math.max(0, Math.min(count - 1, target));
    setRunning(false);
    setCountdownLeft(0);
    pauseSpeechFollow();
    setSceneIndex(next);
    sceneIndexRef.current = next;
    const box = boxRef.current;
    if (readingModeRef.current === "scene") {
      if (box) box.scrollTop = 0;
      setElapsed(0);
      lastPctRef.current = -1;
      setProgress(0);
    } else if (box) {
      const blockEl = box.querySelector(`[data-scene-index="${next}"]`) as HTMLElement | null;
      if (blockEl) {
        box.scrollTop = Math.max(0, blockEl.offsetTop - box.clientHeight * (readingPosRef.current / 100) + 4);
      }
    }
    setSpeechSentenceId("");
    setSpeechBlockId("");
    setActiveSentenceId("");
    setActiveBlockId("");
    const firstBlock = parsedRef.current.blocks.find((block) => block.sceneIndex === next);
    const firstSentence = firstBlock?.sentences[0];
    if (firstSentence) speechCursorRef.current = firstSentence.wordStart;
    window.setTimeout(updateReadingPosition, 0);
  }

  // Countdown before automatic scrolling.
  useEffect(() => {
    if (countdownLeft <= 0) return;
    const timer = window.setTimeout(() => {
      if (countdownLeft <= 1) {
        setCountdownLeft(0);
        setRunning(true);
      } else {
        setCountdownLeft(countdownLeft - 1);
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [countdownLeft]);

  // Smooth auto-scroll loop. Speed and window size are read live, so changes never jump.
  useEffect(() => {
    if (!running || manualMode) return;
    let frame = 0;
    let last = performance.now();
    let position = boxRef.current?.scrollTop ?? 0;
    let applied = position;
    const tick = (now: number) => {
      const delta = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      const box = boxRef.current;
      if (!box) return;
      if (Math.abs(box.scrollTop - applied) > 1.5) position = box.scrollTop;
      const maxTop = Math.max(0, box.scrollHeight - box.clientHeight);
      position = Math.min(maxTop, position + speedRef.current * delta);
      box.scrollTop = position;
      applied = box.scrollTop;
      setElapsed((value) => value + delta);
      updateReadingPosition();
      if (position >= maxTop - 0.5) {
        setRunning(false);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, manualMode]);

  /* ---------------- Full screen ---------------- */
  function enterFullscreen() {
    setFullscreen(true);
    const node = wrapperRef.current;
    if (node?.requestFullscreen) {
      try {
        void node.requestFullscreen().catch(() => undefined);
      } catch {
        /* The overlay still gives a distraction-free view. */
      }
    }
    window.setTimeout(() => stageRef.current?.focus(), 40);
  }

  function exitFullscreen() {
    setFullscreen(false);
    if (typeof document !== "undefined" && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    }
    window.setTimeout(() => stageRef.current?.focus(), 40);
  }

  useEffect(() => {
    const onChange = () => {
      if (typeof document !== "undefined" && !document.fullscreenElement) {
        setFullscreen((prev) => (prev && !document.fullscreenElement ? false : prev));
      }
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  /* ---------------- Voice-paced scrolling ---------------- */
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const speechOnRef = useRef(false);
  const speechWantsRunRef = useRef(false);
  const speechPausedRef = useRef(false);
  const speechCursorRef = useRef(0);
  const speechFinalRef = useRef("");
  const speechLastMatchRef = useRef(0);
  const speechLostRef = useRef(false);
  const speechLangRef = useRef("en-US");

  const [speechOn, setSpeechOn] = useState(false);
  const [speechPaused, setSpeechPaused] = useState(false);
  const [speechStatus, setSpeechStatus] = useState<"off" | "listening" | "following" | "lost" | "error">("off");
  const [speechError, setSpeechError] = useState("");
  const [speechSentenceId, setSpeechSentenceId] = useState("");
  const [speechBlockId, setSpeechBlockId] = useState("");
  const [speechLang, setSpeechLangState] = useState("en-US");
  const [speechSupported, setSpeechSupported] = useState(false);
  speechLangRef.current = speechLang;

  useEffect(() => {
    setSpeechSupported(Boolean(getSpeechCtor()));
    const storedLang = readStored(KEYS.speechLang);
    if (storedLang && SPEECH_LANGUAGES.some((lang) => lang.id === storedLang)) {
      setSpeechLangState(storedLang);
      speechLangRef.current = storedLang;
    }
  }, []);

  function pauseSpeechFollow() {
    if (!speechOnRef.current || speechPausedRef.current) return;
    speechPausedRef.current = true;
    setSpeechPaused(true);
    setSpeechStatus("listening");
  }

  function handleSpeechResult(event: SpeechResultEvent) {
    let interim = "";
    let finalAdd = "";
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const piece = result?.[0]?.transcript ?? "";
      if (result?.isFinal) finalAdd += ` ${piece}`;
      else interim += ` ${piece}`;
    }
    if (finalAdd.trim()) {
      speechFinalRef.current = `${speechFinalRef.current} ${finalAdd}`.trim().split(/\s+/).slice(-30).join(" ");
    }
    const heardText = `${speechFinalRef.current} ${interim}`.trim().split(/\s+/).slice(-14).join(" ");
    const words = tokenizeWords(heardText);
    if (words.length === 0) return;
    const script = parsedRef.current;
    const match = findSpeechMatch(script.spokenWords, words, speechCursorRef.current, speechLostRef.current ? 45 : 25);
    if (match) {
      speechCursorRef.current = match.cursor;
      speechLastMatchRef.current = performance.now();
      speechLostRef.current = false;
      const sentenceId = sentenceForWord(script, match.cursor);
      setSpeechSentenceId(sentenceId);
      const block = script.blocks.find((item) => item.sentences.some((sentence) => sentence.id === sentenceId));
      setSpeechBlockId(block?.id ?? "");
      if (!speechPausedRef.current) {
        setSpeechStatus("following");
        scrollToSentence(sentenceId);
      } else {
        setSpeechStatus("listening");
      }
    } else if (performance.now() - speechLastMatchRef.current > 8000 && !speechLostRef.current) {
      speechLostRef.current = true;
      setSpeechStatus("lost");
    }
  }

  function createRecognition() {
    const Ctor = getSpeechCtor();
    if (!Ctor || !speechWantsRunRef.current) return;
    try {
      speechRecRef.current?.abort();
    } catch {
      /* The old listener may already be closed. */
    }
    const rec = new Ctor();
    rec.lang = speechLangRef.current;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (event) => handleSpeechResult(event);
    rec.onerror = (event) => {
      const code = String(event?.error ?? "");
      if (code === "not-allowed" || code === "service-not-allowed") {
        speechWantsRunRef.current = false;
        speechOnRef.current = false;
        setSpeechOn(false);
        setSpeechStatus("error");
        setSpeechError("Speech recognition permission was blocked, or the browser speech service is off. Allow the microphone and try again, or scroll manually.");
      } else if (code === "audio-capture") {
        speechWantsRunRef.current = false;
        speechOnRef.current = false;
        setSpeechOn(false);
        setSpeechStatus("error");
        setSpeechError("No microphone was found for speech tracking. Connect one, then try again, or scroll manually.");
      } else if (code === "language-not-supported") {
        setSpeechStatus("error");
        setSpeechError("This browser does not support the picked language. Pick another language or scroll manually.");
      } else if (code === "network") {
        speechLostRef.current = true;
        setSpeechStatus("lost");
        setSpeechError("Speech recognition lost its connection. It will try again. You can also scroll manually.");
      }
    };
    rec.onend = () => {
      if (speechWantsRunRef.current && speechOnRef.current) {
        window.setTimeout(() => {
          if (mountedRef.current && speechWantsRunRef.current && speechOnRef.current) createRecognition();
        }, 350);
      }
    };
    speechRecRef.current = rec;
    try {
      rec.start();
      speechLastMatchRef.current = performance.now();
      speechLostRef.current = false;
      setSpeechError("");
      setSpeechStatus(speechPausedRef.current ? "listening" : "following");
    } catch {
      window.setTimeout(() => {
        if (mountedRef.current && speechWantsRunRef.current && speechOnRef.current) createRecognition();
      }, 600);
    }
  }

  function startVoiceTracking() {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setSpeechError("This browser has no speech recognition. Use Chrome or Edge, or scroll manually.");
      return;
    }
    if (speechOnRef.current) return;
    speechWantsRunRef.current = true;
    speechOnRef.current = true;
    speechPausedRef.current = false;
    speechFinalRef.current = "";
    speechLostRef.current = false;
    speechCursorRef.current = 0;
    setSpeechPaused(false);
    setSpeechError("");
    setSpeechOn(true);
    setRunning(false);
    createRecognition();
  }

  function stopVoiceTracking() {
    speechWantsRunRef.current = false;
    speechOnRef.current = false;
    try {
      speechRecRef.current?.abort();
    } catch {
      /* The listener may already be closed. */
    }
    speechRecRef.current = null;
    setSpeechOn(false);
    setSpeechStatus("off");
    setSpeechError("");
    setSpeechSentenceId("");
    setSpeechBlockId("");
    speechLostRef.current = false;
  }

  function restartVoiceTracking() {
    if (!speechOnRef.current) {
      startVoiceTracking();
      return;
    }
    speechWantsRunRef.current = true;
    speechFinalRef.current = "";
    speechLostRef.current = false;
    speechLastMatchRef.current = performance.now();
    try {
      speechRecRef.current?.abort();
    } catch {
      /* The listener may already be closed. */
    }
    window.setTimeout(() => {
      if (mountedRef.current && speechOnRef.current && speechWantsRunRef.current) createRecognition();
    }, 180);
    setSpeechError("");
    setSpeechStatus(speechPausedRef.current ? "listening" : "following");
  }

  function toggleSpeechPause() {
    const next = !speechPausedRef.current;
    speechPausedRef.current = next;
    setSpeechPaused(next);
    speechLastMatchRef.current = performance.now();
    setSpeechStatus(next ? "listening" : "following");
  }

  function changeSpeechLang(lang: string) {
    setSpeechLangState(lang);
    speechLangRef.current = lang;
    writeStored(KEYS.speechLang, lang);
    if (speechOnRef.current) restartVoiceTracking();
  }

  /* ---------------- Recording studio state ---------------- */
  const [mode, setMode] = useState<PrompterRecordingMode>("voiceover");
  const modeRef = useRef<PrompterRecordingMode>(mode);
  modeRef.current = mode;

  const [camInputs, setCamInputs] = useState<{ deviceId: string; label: string }[]>([]);
  const [camInputId, setCamInputId] = useState("");
  const camInputIdRef = useRef(camInputId);
  camInputIdRef.current = camInputId;
  const [micInputs, setMicInputs] = useState<AudioInputOption[]>([]);
  const [micInputId, setMicInputId] = useState("");
  const micInputIdRef = useRef(micInputId);
  micInputIdRef.current = micInputId;
  const [micInUse, setMicInUse] = useState("");
  const [withMic, setWithMic] = useState(true);
  const withMicRef = useRef(withMic);
  withMicRef.current = withMic;
  const [withSystemAudio, setWithSystemAudio] = useState(true);
  const withSystemAudioRef = useRef(withSystemAudio);
  withSystemAudioRef.current = withSystemAudio;
  const [recCountdown, setRecCountdown] = useState(3);
  const recCountdownRef = useRef(recCountdown);
  recCountdownRef.current = recCountdown;

  const [previewOn, setPreviewOn] = useState(false);
  const previewOnRef = useRef(previewOn);
  previewOnRef.current = previewOn;
  const [previewError, setPreviewError] = useState("");
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const previewStreamRef = useRef<MediaStream | null>(null);
  const previewMicRef = useRef<MediaStream | null>(null);

  const [micMeter, setMicMeter] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const meterSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [recState, setRecState] = useState<"idle" | "starting" | "countdown" | "recording" | "paused">("idle");
  const recStateRef = useRef(recState);
  recStateRef.current = recState;
  const [recCount, setRecCount] = useState(0);
  const [recElapsed, setRecElapsed] = useState(0);
  const [recError, setRecError] = useState("");
  const [recNote, setRecNote] = useState("");
  const [savingTake, setSavingTake] = useState(false);
  const [lastResult, setLastResult] = useState<{ id: string; url: string; mime: string; duration: number; size: number; name: string; mode: PrompterRecordingMode } | null>(null);
  const lastResultRef = useRef(lastResult);
  lastResultRef.current = lastResult;
  const lastResultUrlRef = useRef<string | null>(null);

  const captureRef = useRef<CaptureContext | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recStartRef = useRef(0);
  const recAccumRef = useRef(0);
  const recCountdownTimerRef = useRef<number | null>(null);

  /* ---------------- Legacy voiceover recording ---------------- */
  const [recording, setRecording] = useState(false);
  const recordingRef = useRef(false);
  recordingRef.current = recording;
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);
  const voiceUrlRef = useRef<string | null>(null);
  const [voiceBlob, setVoiceBlob] = useState<Blob | null>(null);
  const [voiceDuration, setVoiceDuration] = useState(0);
  const [voiceNote, setVoiceNote] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceStartedRef = useRef(0);
  const voiceRecordingIdRef = useRef("");

  /* ---------------- Library playback ---------------- */
  const [playback, setPlayback] = useState<{ id: string; url: string } | null>(null);
  const playbackRef = useRef(playback);
  playbackRef.current = playback;
  const [playbackError, setPlaybackError] = useState("");
  const [busyId, setBusyId] = useState("");

  /* ---------------- Device helpers ---------------- */
  async function refreshDevices() {
    const cams = await listVideoInputs();
    if (mountedRef.current) setCamInputs(cams);
    const mics = await listAudioInputs();
    if (mountedRef.current) setMicInputs(mics);
  }

  function ensureAudioCtx(): AudioContext | null {
    if (audioCtxRef.current) return audioCtxRef.current;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      const ctx = new Ctor();
      audioCtxRef.current = ctx;
      return ctx;
    } catch {
      return null;
    }
  }

  function attachMeter(tracks: MediaStreamTrack[]) {
    const ctx = ensureAudioCtx();
    if (!ctx || tracks.length === 0) return;
    try {
      if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
      meterSourceRef.current?.disconnect();
      const source = ctx.createMediaStreamSource(new MediaStream(tracks));
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      meterSourceRef.current = source;
      analyserRef.current = analyser;
      setMicMeter(true);
    } catch {
      analyserRef.current = null;
      meterSourceRef.current = null;
    }
  }

  function detachMeter() {
    try {
      meterSourceRef.current?.disconnect();
    } catch {
      /* The meter may already be closed. */
    }
    meterSourceRef.current = null;
    analyserRef.current = null;
    setMicMeter(false);
    setMicLevel(0);
  }

  useEffect(() => {
    if (!micMeter) return;
    let frame = 0;
    const tick = () => {
      const analyser = analyserRef.current;
      if (analyser) {
        const data = new Uint8Array(analyser.fftSize);
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          const value = (data[i] - 128) / 128;
          sum += value * value;
        }
        setMicLevel(Math.min(1, Math.sqrt(sum / data.length) * 3.2));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [micMeter]);

  async function mixAudioTracks(micTracks: MediaStreamTrack[], systemTracks: MediaStreamTrack[]): Promise<MediaStreamTrack | null> {
    try {
      const ctx = ensureAudioCtx();
      if (!ctx) return null;
      if (ctx.state !== "running") await ctx.resume().catch(() => undefined);
      if (ctx.state !== "running") return null;
      const dest = ctx.createMediaStreamDestination();
      const micSource = ctx.createMediaStreamSource(new MediaStream(micTracks));
      const micGain = ctx.createGain();
      micGain.gain.value = 1;
      micSource.connect(micGain);
      micGain.connect(dest);
      const systemSource = ctx.createMediaStreamSource(new MediaStream(systemTracks));
      const systemGain = ctx.createGain();
      systemGain.gain.value = 0.85;
      systemSource.connect(systemGain);
      systemGain.connect(dest);
      return dest.stream.getAudioTracks()[0] ?? null;
    } catch {
      return null;
    }
  }

  /* ---------------- Camera preview ---------------- */
  function stopPreviewMicOnly() {
    for (const track of previewMicRef.current?.getTracks() ?? []) {
      try {
        track.stop();
      } catch {
        /* The track may already be stopped. */
      }
    }
    previewMicRef.current = null;
  }

  function stopCameraPreview() {
    for (const track of previewStreamRef.current?.getTracks() ?? []) {
      try {
        track.stop();
      } catch {
        /* The track may already be stopped. */
      }
    }
    previewStreamRef.current = null;
    stopPreviewMicOnly();
    if (previewVideoRef.current) previewVideoRef.current.srcObject = null;
    setPreviewOn(false);
    if (recStateRef.current === "idle") detachMeter();
  }

  async function restartPreviewMic() {
    if (!previewOnRef.current) return;
    if (modeRef.current !== "camera" && modeRef.current !== "camera-screen") return;
    try {
      stopPreviewMicOnly();
      const mic = await openMicrophone(micInputIdRef.current);
      if (!mountedRef.current || !previewOnRef.current) {
        for (const track of mic.getTracks()) track.stop();
        return;
      }
      previewMicRef.current = mic;
      attachMeter(mic.getAudioTracks());
      const inputs = await listAudioInputs();
      if (mountedRef.current) {
        setMicInputs(inputs);
        setMicInUse(microphoneInUse(mic, inputs));
      }
    } catch {
      /* The preview still works without a level meter. */
    }
  }

  async function startCameraPreview() {
    setPreviewError("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setPreviewError("This browser cannot use a camera. Try a newer Chrome, Edge or Firefox.");
      return;
    }
    try {
      const stream = await openCamera(camInputIdRef.current);
      if (!mountedRef.current) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      for (const track of previewStreamRef.current?.getTracks() ?? []) {
        try {
          track.stop();
        } catch {
          /* The track may already be stopped. */
        }
      }
      previewStreamRef.current = stream;
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = stream;
        void playQuietly(previewVideoRef.current);
      }
      setPreviewOn(true);
      void refreshDevices();
      try {
        stopPreviewMicOnly();
        const mic = await openMicrophone(micInputIdRef.current);
        if (!mountedRef.current || !previewOnRef.current) {
          for (const track of mic.getTracks()) track.stop();
          return;
        }
        previewMicRef.current = mic;
        attachMeter(mic.getAudioTracks());
        const inputs = await listAudioInputs();
        if (mountedRef.current) {
          setMicInputs(inputs);
          setMicInUse(microphoneInUse(mic, inputs));
        }
      } catch {
        /* The preview still works without a level meter. */
      }
    } catch (error) {
      setPreviewError(cameraErrorText(error));
    }
  }

  /* ---------------- Studio mode switching ---------------- */
  function setStudioMode(next: PrompterRecordingMode) {
    if (recStateRef.current !== "idle" || recordingRef.current) {
      setRecError("Stop the current recording before you change the mode.");
      return;
    }
    stopPlayback();
    setMode(next);
    modeRef.current = next;
    setRecError("");
    setRecNote("");
    setPreviewError("");
    if (next !== "camera" && next !== "camera-screen") stopCameraPreview();
  }

  /* ---------------- Capture (camera, screen, both) ---------------- */
  function clearLastResult() {
    if (lastResultUrlRef.current) URL.revokeObjectURL(lastResultUrlRef.current);
    lastResultUrlRef.current = null;
    setLastResult(null);
  }

  function sceneContextNow() {
    const list = visibleScenes(projectRef.current.scenes);
    const idx = readingModeRef.current === "scene" ? sceneIndexRef.current : list.length === 1 ? 0 : -1;
    const scene = idx >= 0 && idx < list.length ? list[idx] : undefined;
    return { sceneId: scene?.id ?? "", sceneNumber: scene ? idx + 1 : 0, sceneTitle: scene?.title ?? "" };
  }

  function clearRecCountdownTimer() {
    if (recCountdownTimerRef.current !== null) {
      window.clearTimeout(recCountdownTimerRef.current);
      recCountdownTimerRef.current = null;
    }
  }

  function releaseCapture() {
    const cap = captureRef.current;
    captureRef.current = null;
    if (!cap) return;
    if (cap.drawTimer !== null) window.clearInterval(cap.drawTimer);
    if (cap.screenEnd) {
      try {
        cap.screenEnd.track.removeEventListener("ended", cap.screenEnd.handler);
      } catch {
        /* The track may already be gone. */
      }
    }
    for (const video of cap.helperVideos) {
      try {
        video.pause();
        video.srcObject = null;
      } catch {
        /* Helper videos are temporary nodes. */
      }
    }
    for (const track of cap.screenStream?.getTracks() ?? []) {
      try {
        track.stop();
      } catch {
        /* The track may already be stopped. */
      }
    }
    if (cap.cameraOwned) {
      for (const track of cap.cameraStream?.getTracks() ?? []) {
        try {
          track.stop();
        } catch {
          /* The track may already be stopped. */
        }
      }
    }
    for (const track of cap.micStream?.getTracks() ?? []) {
      try {
        track.stop();
      } catch {
        /* The track may already be stopped. */
      }
    }
    for (const track of cap.recordStream?.getTracks() ?? []) {
      try {
        track.stop();
      } catch {
        /* The track may already be stopped. */
      }
    }
  }

  function abortCapture(message: string) {
    clearRecCountdownTimer();
    recorderRef.current = null;
    chunksRef.current = [];
    releaseCapture();
    detachMeter();
    setRecCount(0);
    setRecState("idle");
    recStateRef.current = "idle";
    setRecElapsed(0);
    setRunning(false);
    if (mountedRef.current) {
      setSavingTake(false);
      if (message) setRecError(message);
    }
  }

  async function requestScreen(): Promise<MediaStream> {
    const ask = (audio: boolean) => navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30 } }, audio });
    try {
      return await ask(withSystemAudioRef.current);
    } catch (first) {
      const name = errorNameOf(first);
      if (name === "TypeError" || name === "NotSupportedError" || name === "OverconstrainedError") {
        return await ask(false);
      }
      throw first;
    }
  }

  function cancelRecordCountdown() {
    clearRecCountdownTimer();
    abortCapture("Recording canceled before it started.");
    setRecNote("Recording canceled.");
  }

  async function startCapture() {
    if (recStateRef.current !== "idle") return;
    const modeNow = modeRef.current;
    if (modeNow === "practice" || modeNow === "voiceover") return;
    setRecError("");
    setRecNote("");
    setSavingTake(false);
    clearLastResult();
    if (typeof navigator === "undefined" || !navigator.mediaDevices || typeof MediaRecorder === "undefined") {
      setRecError("This browser cannot record video. Try a newer Chrome, Edge or Firefox.");
      return;
    }
    const needsScreen = modeNow === "screen" || modeNow === "camera-screen";
    if (needsScreen && typeof navigator.mediaDevices.getDisplayMedia !== "function") {
      setRecError("This browser cannot record the screen. Try a newer Chrome, Edge or Firefox.");
      return;
    }
    const mime = pickVideoMime();
    if (!mime) {
      setRecError("This browser has no video format it can record.");
      return;
    }
    setRecState("starting");
    recStateRef.current = "starting";
    if (withMicRef.current) {
      const ctx = ensureAudioCtx();
      if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => undefined);
    }
    const acquired: MediaStream[] = [];
    const cap = emptyCapture();
    cap.mime = mime;
    cap.mode = modeNow;
    cap.systemAudioAsked = needsScreen && withSystemAudioRef.current;
    try {
      if (needsScreen) {
        try {
          cap.screenStream = await requestScreen();
        } catch (error) {
          throw new Error(screenErrorText(error));
        }
        acquired.push(cap.screenStream);
      }
      if (modeNow === "camera" || modeNow === "camera-screen") {
        const livePreview = previewStreamRef.current?.getVideoTracks().find((track) => track.readyState === "live");
        if (livePreview && previewStreamRef.current) {
          cap.cameraStream = previewStreamRef.current;
          cap.cameraOwned = false;
        } else {
          try {
            cap.cameraStream = await openCamera(camInputIdRef.current);
          } catch (error) {
            throw new Error(cameraErrorText(error));
          }
          cap.cameraOwned = true;
          acquired.push(cap.cameraStream);
        }
      }
      if (withMicRef.current) {
        stopPreviewMicOnly();
        try {
          cap.micStream = await openMicrophone(micInputIdRef.current);
        } catch (error) {
          throw new Error(micErrorText(error));
        }
        acquired.push(cap.micStream);
        const inputs = await listAudioInputs();
        if (mountedRef.current) {
          setMicInputs(inputs);
          setMicInUse(microphoneInUse(cap.micStream, inputs));
        }
      }
      if (!mountedRef.current) throw new Error("");
      captureRef.current = cap;
      if (cap.micStream && cap.micStream.getAudioTracks().length > 0) attachMeter(cap.micStream.getAudioTracks());
      else detachMeter();
      void refreshDevices();
      if (recCountdownRef.current > 0) {
        setRecState("countdown");
        recStateRef.current = "countdown";
        startRecordCountdown(recCountdownRef.current);
        return;
      }
      await beginRecorder();
    } catch (problem) {
      for (const stream of acquired) {
        for (const track of stream.getTracks()) {
          try {
            track.stop();
          } catch {
            /* The track may already be stopped. */
          }
        }
      }
      captureRef.current = null;
      detachMeter();
      setRecState("idle");
      recStateRef.current = "idle";
      setRecCount(0);
      if (mountedRef.current) {
        const message = problem instanceof Error ? problem.message : "";
        setRecError(message || "The recorder could not start. Check the camera, screen and microphone permissions, then try again.");
      }
    }
  }

  function startRecordCountdown(from: number) {
    setRecCount(from);
    clearRecCountdownTimer();
    let left = from;
    const tick = () => {
      if (!mountedRef.current) return;
      left -= 1;
      if (left <= 0) {
        recCountdownTimerRef.current = null;
        setRecCount(0);
        if (captureRef.current && recStateRef.current === "countdown") {
          void beginRecorder().catch(() => undefined);
        }
      } else {
        setRecCount(left);
        recCountdownTimerRef.current = window.setTimeout(tick, 1000);
      }
    };
    recCountdownTimerRef.current = window.setTimeout(tick, 1000);
  }

  async function beginRecorder() {
    const cap = captureRef.current;
    if (!cap) return;
    try {
      let recordStream: MediaStream;
      if (cap.mode === "camera-screen" && cap.screenStream && cap.cameraStream) {
        if (typeof HTMLCanvasElement.prototype.captureStream !== "function") {
          throw new Error("This browser cannot mix the screen and camera into one video. Use Screen or Camera mode instead.");
        }
        const canvas = document.createElement("canvas");
        canvas.width = 1280;
        canvas.height = 720;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("The browser could not make a drawing surface for the combined recording.");
        const screenVideo = document.createElement("video");
        screenVideo.muted = true;
        screenVideo.playsInline = true;
        screenVideo.srcObject = cap.screenStream;
        const cameraVideo = document.createElement("video");
        cameraVideo.muted = true;
        cameraVideo.playsInline = true;
        cameraVideo.srcObject = cap.cameraStream;
        cap.helperVideos = [screenVideo, cameraVideo];
        await Promise.all([playQuietly(screenVideo), playQuietly(cameraVideo)]);
        if (!mountedRef.current || captureRef.current !== cap) return;
        const draw = () => drawMixedFrame(ctx, canvas.width, canvas.height, screenVideo, cameraVideo);
        draw();
        cap.drawTimer = window.setInterval(draw, 33);
        cap.canvas = canvas;
        recordStream = canvas.captureStream(30);
      } else if (cap.mode === "screen" && cap.screenStream) {
        recordStream = new MediaStream(cap.screenStream.getVideoTracks());
      } else if (cap.mode === "camera" && cap.cameraStream) {
        recordStream = new MediaStream(cap.cameraStream.getVideoTracks());
      } else {
        throw new Error("No picture track was found for this recording.");
      }
      const micTracks = cap.micStream?.getAudioTracks() ?? [];
      const systemTracks = cap.screenStream?.getAudioTracks() ?? [];
      cap.systemShared = systemTracks.length > 0;
      if (micTracks.length > 0 && systemTracks.length > 0) {
        const mixed = await mixAudioTracks(micTracks, systemTracks);
        if (mixed) {
          recordStream.addTrack(mixed);
        } else {
          recordStream.addTrack(micTracks[0]);
          cap.mixNote = "The browser did not mix the computer audio, so the recording has the microphone only.";
        }
      } else if (micTracks.length > 0) {
        recordStream.addTrack(micTracks[0]);
      } else if (systemTracks.length > 0) {
        recordStream.addTrack(systemTracks[0]);
      }
      cap.recordStream = recordStream;
      if (cap.screenStream) {
        const videoTrack = cap.screenStream.getVideoTracks()[0];
        if (videoTrack) {
          const handler = () => stopCapture();
          videoTrack.addEventListener("ended", handler);
          cap.screenEnd = { track: videoTrack, handler };
        }
      }
      const recorder = new MediaRecorder(recordStream, { mimeType: cap.mime });
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        void finishCapture();
      };
      recorder.start(250);
      recStartRef.current = performance.now();
      recAccumRef.current = 0;
      setRecElapsed(0);
      setRecState("recording");
      recStateRef.current = "recording";
      const box = boxRef.current;
      if (textRef.current && !manualModeRef.current) {
        if (box && box.scrollTop + box.clientHeight >= box.scrollHeight - 2) {
          box.scrollTop = 0;
          setElapsed(0);
        }
        pauseSpeechFollow();
        setRunning(true);
      }
      setRecNote("");
    } catch (error) {
      abortCapture(error instanceof Error && error.message ? error.message : "The recorder could not start. Check the permissions, then try again.");
    }
  }

  function pauseCapture() {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== "recording") return;
    try {
      recorder.pause();
      recAccumRef.current += performance.now() - recStartRef.current;
      setRecElapsed(recAccumRef.current / 1000);
      setRecState("paused");
      recStateRef.current = "paused";
      setRunning(false);
    } catch {
      setRecError("The recording could not pause in this browser. You can stop it instead.");
    }
  }

  function resumeCapture() {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== "paused") return;
    try {
      recorder.resume();
      recStartRef.current = performance.now();
      setRecState("recording");
      recStateRef.current = "recording";
      if (textRef.current && !manualModeRef.current) {
        pauseSpeechFollow();
        setRunning(true);
      }
    } catch {
      setRecError("The recording could not resume in this browser.");
    }
  }

  function stopCapture() {
    if (recStateRef.current === "countdown") {
      cancelRecordCountdown();
      return;
    }
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      if (recStateRef.current === "recording") {
        recAccumRef.current += performance.now() - recStartRef.current;
      }
      try {
        recorder.stop();
      } catch {
        /* The recorder may already be stopping. */
      }
    } else if (recStateRef.current !== "idle") {
      abortCapture("");
    }
  }

  async function finishCapture() {
    const cap = captureRef.current;
    const capturedMime = cap?.mime ?? "video/webm";
    const capturedMode: PrompterRecordingMode = cap?.mode ?? "camera";
    const mixNote = cap?.mixNote ?? "";
    const systemAsked = cap?.systemAudioAsked ?? false;
    const systemShared = cap?.systemShared ?? false;
    const ms = recAccumRef.current;
    recorderRef.current = null;
    const chunks = chunksRef.current;
    chunksRef.current = [];
    releaseCapture();
    detachMeter();
    if (!mountedRef.current) return;
    setRecState("idle");
    recStateRef.current = "idle";
    setRecElapsed(0);
    setRecCount(0);
    setRunning(false);
    if (mountedRef.current && previewOnRef.current && (capturedMode === "camera" || capturedMode === "camera-screen")) {
      void restartPreviewMic();
    }
    if (chunks.length === 0) {
      setRecError("The recording was empty. Try again.");
      return;
    }
    const type = capturedMime.split(";")[0] || chunks[0].type || "video/webm";
    const blob = new Blob(chunks, { type });
    if (blob.size === 0) {
      setRecError("The browser made an empty recording. Try again.");
      return;
    }
    setSavingTake(true);
    const duration = Math.round(Math.max(0.1, ms / 1000) * 10) / 10;
    const thumb = await makeThumbFromBlob(blob);
    if (!mountedRef.current) return;
    const ctxScene = sceneContextNow();
    const projectNow = projectRef.current;
    const take = nextTakeNumber(projectNow.prompterRecordings, ctxScene.sceneId, capturedMode);
    const id = makeId("rec");
    const extension = recordingExtensionFor(type);
    const base: PrompterRecording = {
      id,
      name: prompterRecordingName(capturedMode, take, ctxScene.sceneTitle),
      mode: capturedMode,
      projectId: projectNow.id,
      projectName: projectNow.name,
      sceneId: ctxScene.sceneId,
      sceneNumber: ctxScene.sceneNumber,
      sceneTitle: ctxScene.sceneTitle,
      duration,
      createdAt: Date.now(),
      mime: type,
      extension,
      size: blob.size,
      take,
      saved: false,
      sentToCuts: false,
      sentToEditor: false,
      thumb,
    };
    const stored = await saveRecordingMedia(projectNow.id, id, blob);
    if (!mountedRef.current) return;
    onUpdate((current) => ({
      ...current,
      prompterRecordings: addPrompterRecording(current.prompterRecordings, base),
      updatedAt: Date.now(),
    }));
    clearLastResult();
    const url = URL.createObjectURL(blob);
    lastResultUrlRef.current = url;
    setLastResult({ id, url, mime: type, duration, size: blob.size, name: base.name, mode: capturedMode });
    setSavingTake(false);
    const missingSystem = systemAsked && !systemShared && !mixNote;
    setRecNote(
      `Recorded ${formatClock(Math.round(duration))} of ${prompterModeLabel(capturedMode).toLowerCase()}. Review the take below, then save it or send it on.${
        missingSystem ? " The browser did not share computer audio, so the recording has no computer sound." : ""
      }${mixNote ? ` ${mixNote}` : ""}${stored ? " It is stored in this browser as a draft until you save it." : " This browser could not keep the file after a reload, so download it now."}`
    );
  }

  /* ---------------- Legacy voiceover functions ---------------- */
  function replaceVoiceUrl(url: string | null) {
    if (voiceUrlRef.current) URL.revokeObjectURL(voiceUrlRef.current);
    voiceUrlRef.current = url;
    setVoiceUrl(url);
  }

  async function startVoiceRecording() {
    if (recordingRef.current) return;
    setVoiceError("");
    setVoiceNote("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setVoiceError("This browser cannot record audio.");
      return;
    }
    setMicInUse("");
    let stream: MediaStream;
    try {
      stream = await openMicrophone(micInputIdRef.current);
    } catch (micError) {
      if (mountedRef.current) setVoiceError(micErrorText(micError));
      return;
    }
    if (!mountedRef.current) {
      for (const track of stream.getTracks()) track.stop();
      return;
    }
    try {
      const mime = pickAudioMime();
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      voiceStreamRef.current = stream;
      voiceRecorderRef.current = recorder;
      voiceChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) voiceChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        void finishVoiceRecording();
      };
      recorder.start();
      voiceStartedRef.current = performance.now();
      recordingRef.current = true;
      setRecording(true);
      attachMeter(stream.getAudioTracks());
      const inputs = await listAudioInputs();
      if (mountedRef.current) {
        setMicInputs(inputs);
        setMicInUse(microphoneInUse(stream, inputs));
      }
      const box = boxRef.current;
      if (box && box.scrollTop + box.clientHeight >= box.scrollHeight - 2) {
        box.scrollTop = 0;
        setElapsed(0);
      }
      if (textRef.current && !manualModeRef.current) setRunning(true);
    } catch {
      for (const track of stream.getTracks()) track.stop();
      voiceStreamRef.current = null;
      voiceRecorderRef.current = null;
      if (mountedRef.current) setVoiceError("This browser could not start the recorder.");
    }
  }

  async function finishVoiceRecording() {
    const startedAt = voiceStartedRef.current || performance.now();
    const elapsedSeconds = Math.max(0.1, (performance.now() - startedAt) / 1000);
    for (const track of voiceStreamRef.current?.getTracks() ?? []) {
      try {
        track.stop();
      } catch {
        /* The track may already be stopped. */
      }
    }
    voiceStreamRef.current = null;
    voiceRecorderRef.current = null;
    recordingRef.current = false;
    const chunks = voiceChunksRef.current;
    voiceChunksRef.current = [];
    detachMeter();
    if (!mountedRef.current) return;
    setRecording(false);
    if (chunks.length === 0) {
      setVoiceError("The recording was empty.");
      return;
    }
    const rawType = chunks[0].type || "audio/webm";
    const blobType = rawType.split(";")[0] || "audio/webm";
    const blob = new Blob(chunks, { type: rawType });
    replaceVoiceUrl(URL.createObjectURL(blob));
    setVoiceBlob(blob);
    const seconds = Math.round(elapsedSeconds * 10) / 10;
    setVoiceDuration(seconds);
    const saved = await saveVoiceMedia(projectRef.current.id, blob);
    if (!mountedRef.current) return;
    const clock = formatClock(Math.round(seconds));
    setVoiceNote(
      saved
        ? `Recorded ${clock}. Saved in this browser.`
        : `Recorded ${clock}. This browser could not keep the file after a reload.`
    );
    // Also keep the take in the recordings library, with project and scene links.
    const ctxScene = sceneContextNow();
    const projectNow = projectRef.current;
    const take = nextTakeNumber(projectNow.prompterRecordings, ctxScene.sceneId, "voiceover");
    const id = makeId("rec");
    const extension = recordingExtensionFor(blobType);
    const entry: PrompterRecording = {
      id,
      name: prompterRecordingName("voiceover", take, ctxScene.sceneTitle),
      mode: "voiceover",
      projectId: projectNow.id,
      projectName: projectNow.name,
      sceneId: ctxScene.sceneId,
      sceneNumber: ctxScene.sceneNumber,
      sceneTitle: ctxScene.sceneTitle,
      duration: seconds,
      createdAt: Date.now(),
      mime: blobType,
      extension,
      size: blob.size,
      take,
      saved: saved,
      sentToCuts: false,
      sentToEditor: false,
      thumb: "",
    };
    const storedRec = await saveRecordingMedia(projectNow.id, id, blob);
    if (!mountedRef.current) return;
    voiceRecordingIdRef.current = id;
    if (storedRec) entry.saved = true;
    onUpdate((current) => ({
      ...current,
      prompterRecordings: addPrompterRecording(current.prompterRecordings, entry),
      updatedAt: Date.now(),
    }));
  }

  function stopVoiceRecording() {
    setRunning(false);
    const recorder = voiceRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        /* The recorder may already be stopping. */
      }
    } else {
      recordingRef.current = false;
      setRecording(false);
    }
  }

  async function deleteVoiceRecording() {
    const linkedId = voiceRecordingIdRef.current;
    voiceRecordingIdRef.current = "";
    replaceVoiceUrl(null);
    setVoiceBlob(null);
    setVoiceDuration(0);
    setVoiceNote("");
    setVoiceError("");
    if (linkedId) {
      if (playbackRef.current?.id === linkedId) stopPlayback();
      await deleteRecordingMedia(project.id, linkedId);
      onUpdate((current) => ({
        ...current,
        prompterRecordings: current.prompterRecordings.filter((item) => item.id !== linkedId),
        updatedAt: Date.now(),
      }));
    }
    await deleteVoiceMedia(project.id);
  }

  function downloadVoice() {
    if (!voiceBlob) return;
    const extension = voiceBlob.type.includes("mp4") ? "m4a" : "webm";
    downloadBlob(`${safeFileName(project.name)}-voice.${extension}`, voiceBlob);
  }

  function fitToRecording() {
    if (!(voiceDuration > 0)) return;
    const next = fitScenesToDuration(project.scenes, voiceDuration);
    onUpdate((current) => ({ ...current, scenes: next }));
    setVoiceNote(`Scene times now total ${formatClock(totalSeconds(next))}.`);
    setVoiceError("");
  }

  /* ---------------- Recording timers ---------------- */
  useEffect(() => {
    if (recState !== "recording") return;
    const id = window.setInterval(() => {
      const now = recAccumRef.current + (performance.now() - recStartRef.current);
      setRecElapsed(now / 1000);
    }, 200);
    return () => window.clearInterval(id);
  }, [recState]);

  /* ---------------- Library actions ---------------- */
  function stopPlayback() {
    if (playbackRef.current?.url) URL.revokeObjectURL(playbackRef.current.url);
    setPlayback(null);
  }

  function stopPlaybackIf(id: string) {
    if (playbackRef.current?.id === id) stopPlayback();
  }

  function patchRecording(id: string, patch: Partial<PrompterRecording>) {
    onUpdate((current) => ({
      ...current,
      prompterRecordings: current.prompterRecordings.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      updatedAt: Date.now(),
    }));
  }

  async function togglePlayback(rec: PrompterRecording) {
    setPlaybackError("");
    if (playbackRef.current?.id === rec.id) {
      stopPlayback();
      return;
    }
    stopPlayback();
    const blob = await loadRecordingMediaById(project.id, rec.id);
    if (!mountedRef.current) return;
    if (!blob) {
      setPlaybackError(`"${rec.name}" has no file in this browser's storage. Also check the audio player in the Voice recording section for the latest voiceover.`);
      return;
    }
    setPlayback({ id: rec.id, url: URL.createObjectURL(blob) });
  }

  function renameRecording(id: string, name: string) {
    patchRecording(id, { name: name.slice(0, 120) });
  }

  function saveRecordingMeta(rec: PrompterRecording) {
    if (rec.saved) return;
    patchRecording(rec.id, { saved: true });
    say(`Saved "${rec.name}" in this browser.`);
  }

  function saveLastResult() {
    const result = lastResultRef.current;
    if (!result) return;
    patchRecording(result.id, { saved: true });
    say(`Saved "${result.name}" in this browser.`);
  }

  async function downloadRecording(rec: PrompterRecording) {
    if (busyId) return;
    setPlaybackError("");
    setBusyId(rec.id);
    const blob = await loadRecordingMediaById(project.id, rec.id);
    if (!mountedRef.current) return;
    setBusyId("");
    if (!blob) {
      say(`"${rec.name}" has no file in this browser's storage to download.`);
      return;
    }
    downloadBlob(prompterRecordingFileName(project.name, rec), blob);
    say(`Downloaded "${ensureExtension(rec.name, rec.extension)}".`);
  }

  async function deleteRecordingTake(rec: PrompterRecording) {
    if (busyId) return;
    setBusyId(rec.id);
    stopPlaybackIf(rec.id);
    await deleteRecordingMedia(project.id, rec.id);
    if (voiceRecordingIdRef.current === rec.id) voiceRecordingIdRef.current = "";
    onUpdate((current) => ({
      ...current,
      prompterRecordings: current.prompterRecordings.filter((item) => item.id !== rec.id),
      updatedAt: Date.now(),
    }));
    if (lastResultRef.current?.id === rec.id) {
      clearLastResult();
      setRecNote("");
    }
    setBusyId("");
    say(`Deleted "${rec.name}".`);
  }

  function retakeRecording(rec: PrompterRecording) {
    if (recStateRef.current !== "idle" || recordingRef.current) {
      say("Stop the current recording first, then start the retake.");
      return;
    }
    stopPlayback();
    const nextMode: PrompterRecordingMode = rec.mode === "voiceover" ? "voiceover" : rec.mode === "practice" ? "camera" : rec.mode;
    if (nextMode === rec.mode && modeRef.current !== nextMode) setStudioMode(nextMode);
    const list = visibleScenes(project.scenes);
    const idx = rec.sceneId ? list.findIndex((scene) => scene.id === rec.sceneId) : -1;
    if (idx >= 0) {
      setReadingMode("scene");
      readingModeRef.current = "scene";
      setSceneIndex(idx);
      sceneIndexRef.current = idx;
    }
    resetPrompter();
    setNotice("");
    setNoticeAction("");
    say(
      `Ready to retake "${rec.sceneTitle || rec.name}". ${nextMode === "voiceover" ? "Use Record voice in the Voice recording section." : `Use Start recording in the Recording studio (${prompterModeLabel(nextMode)} mode).`}`
    );
  }

  function markSent(id: string, patch: Partial<PrompterRecording>) {
    patchRecording(id, patch);
  }

  async function sendToCuts(rec: PrompterRecording) {
    if (busyId) return;
    setPlaybackError("");
    setBusyId(rec.id);
    const blob = await loadRecordingMediaById(project.id, rec.id);
    if (!mountedRef.current) return;
    if (!blob) {
      setBusyId("");
      say(`"${rec.name}" has no file in this browser's storage to send.`);
      return;
    }
    const audio = rec.mode === "voiceover" || rec.mime.startsWith("audio/");
    const projectNow = projectRef.current;
    if (audio) {
      if (projectNow.media.length >= MAX_CLIPS) {
        setBusyId("");
        say(`This project already has ${MAX_CLIPS} media items. Remove one in the Editor first.`);
        return;
      }
      const newId = makeId("clip");
      onUpdate((current) => ({
        ...current,
        media: addLocalClip(current.media, { name: `${rec.name} (audio)`.slice(0, 80), caption: "", duration: Math.max(0.1, rec.duration), size: rec.size, type: rec.mime }, newId),
        prompterRecordings: current.prompterRecordings.map((item) => (item.id === rec.id ? { ...item, sentToCuts: true } : item)),
        updatedAt: Date.now(),
      }));
      const stored = await saveClipMedia(projectNow.id, newId, blob);
      if (!mountedRef.current) return;
      setBusyId("");
      say(
        `"${rec.name}" is an audio take, so it was added to the project media library. Cuts edits video clips; the Editor can place this audio on the timeline.${stored ? "" : " The file is kept for this session only."}`,
        "cuts"
      );
      return;
    }
    if (projectNow.clips.length >= MAX_CLIPS) {
      setBusyId("");
      say(`This project already has ${MAX_CLIPS} clips. Remove one in Cuts first.`);
      return;
    }
    const newId = makeId("clip");
    onUpdate((current) => ({
      ...current,
      clips: addLocalClip(current.clips, { name: rec.name.slice(0, 80), caption: "", duration: Math.max(0.1, rec.duration), size: rec.size, type: rec.mime }, newId),
      prompterRecordings: current.prompterRecordings.map((item) => (item.id === rec.id ? { ...item, sentToCuts: true } : item)),
      updatedAt: Date.now(),
    }));
    const stored = await saveClipMedia(projectNow.id, newId, blob);
    if (!mountedRef.current) return;
    setBusyId("");
    say(`Sent "${rec.name}" to Cuts as a new video clip. Open Cuts to trim or render it.${stored ? "" : " The file is kept for this session only."}`, "cuts");
  }

  async function sendToEditor(rec: PrompterRecording) {
    if (busyId) return;
    setPlaybackError("");
    setBusyId(rec.id);
    const blob = await loadRecordingMediaById(project.id, rec.id);
    if (!mountedRef.current) return;
    if (!blob) {
      setBusyId("");
      say(`"${rec.name}" has no file in this browser's storage to send.`);
      return;
    }
    const audio = rec.mode === "voiceover" || rec.mime.startsWith("audio/");
    const projectNow = projectRef.current;
    if (audio && projectNow.media.length >= MAX_CLIPS) {
      setBusyId("");
      say(`This project already has ${MAX_CLIPS} media items. Remove one in the Editor first.`);
      return;
    }
    if (!audio && projectNow.clips.length >= MAX_CLIPS) {
      setBusyId("");
      say(`This project already has ${MAX_CLIPS} clips. Remove one in Cuts first.`);
      return;
    }
    const newId = makeId("clip");
    const itemName = rec.name.slice(0, 80);
    onUpdate((current) => {
      const startSec = timelineDuration(current.timeline);
      const duration = Math.max(0.1, rec.duration);
      if (audio) {
        if (current.media.length >= MAX_CLIPS) return current;
        const timeline = addTimelineClip(current.timeline, { kind: "audio", sourceId: newId, name: itemName, duration, startSec });
        return {
          ...current,
          media: addLocalClip(current.media, { name: itemName, caption: "", duration, size: rec.size, type: rec.mime }, newId),
          timeline,
          prompterRecordings: current.prompterRecordings.map((item) => (item.id === rec.id ? { ...item, sentToEditor: true } : item)),
          updatedAt: Date.now(),
        };
      }
      if (current.clips.length >= MAX_CLIPS) return current;
      const timeline = addTimelineClip(current.timeline, { kind: "video", sourceId: newId, name: itemName, duration, startSec });
      return {
        ...current,
        clips: addLocalClip(current.clips, { name: itemName, caption: "", duration, size: rec.size, type: rec.mime }, newId),
        timeline,
        prompterRecordings: current.prompterRecordings.map((item) => (item.id === rec.id ? { ...item, sentToEditor: true } : item)),
        updatedAt: Date.now(),
      };
    });
    const stored = await saveClipMedia(projectNow.id, newId, blob);
    if (!mountedRef.current) return;
    setBusyId("");
    say(`Sent "${rec.name}" to the Editor as ${audio ? "an audio clip" : "a video clip"} at the end of the timeline.${stored ? "" : " The file is kept for this session only."}`, "editor");
  }

  /* ---------------- Shortcuts handling ---------------- */
  const stateActionRef = useRef<(action: string) => void>(() => undefined);

  function handleKeyEvent(event: { key: string; preventDefault: () => void; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean }) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = normalizeEventKey(event.key);
    if (key === "escape" && fullscreen) {
      event.preventDefault();
      exitFullscreen();
      return;
    }
    const map = shortcutsRef.current;
    const matched = PROMPTER_SHORTCUTS.find((item) => map[item.id] === key);
    if (!matched) return;
    event.preventDefault();
    stateActionRef.current(matched.id);
  }

  function stageKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement | null;
    const tag = target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
    handleKeyEvent(event);
    event.stopPropagation();
  }

  const handleKeyAction = (action: string) => {
    if (action === "playPause") toggleScroll();
    else if (action === "speedUp") setSpeed((value) => Math.min(110, value + 6));
    else if (action === "speedDown") setSpeed((value) => Math.max(10, value - 6));
    else if (action === "back") manualScrollBy(-(boxRef.current?.clientHeight ?? 300) * 0.25);
    else if (action === "forward") manualScrollBy((boxRef.current?.clientHeight ?? 300) * 0.25);
    else if (action === "restart") resetPrompter();
    else if (action === "prevScene") goToScene(Math.max(0, sceneIndexRef.current - 1));
    else if (action === "nextScene") goToScene(Math.min(parsedRef.current.sceneCount - 1, sceneIndexRef.current + 1));
    else if (action === "fullscreen") {
      if (fullscreen) exitFullscreen();
      else enterFullscreen();
    } else if (action === "mirror") updateDisplay({ mirror: !displayRef.current.mirror });
    else if (action === "record") shortcutRecord();
    else if (action === "stop") stopReading();
  };
  stateActionRef.current = handleKeyAction;

  function shortcutRecord() {
    const modeNow = modeRef.current;
    if (modeNow === "practice") {
      say("Practice mode does not record. Pick a recording mode to record a take.");
      return;
    }
    if (modeNow === "voiceover") {
      if (recordingRef.current) stopVoiceRecording();
      else void startVoiceRecording();
      return;
    }
    if (recStateRef.current === "idle") void startCapture();
    else if (recStateRef.current === "recording" || recStateRef.current === "paused" || recStateRef.current === "countdown") stopCapture();
  }

  useEffect(() => {
    if (!armedShortcut) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Escape") {
        setArmedShortcut("");
        return;
      }
      const key = normalizeEventKey(event.key);
      if (["shift", "control", "alt", "meta", "capslock", "tab"].includes(key)) return;
      const item = PROMPTER_SHORTCUTS.find((entry) => entry.id === armedShortcut);
      setShortcuts((prev) => ({ ...prev, [armedShortcut]: key }));
      setArmedShortcut("");
      say(`Shortcut for "${item?.label ?? "action"}" is now ${keyLabel(key)}.`);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [armedShortcut]);

  // In full screen, keys work even when focus is not on the stage.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (armedShortcutRef.current) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON" || target?.isContentEditable) return;
      handleKeyEvent(event);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullscreen]);

  /* ---------------- Mount and unmount ---------------- */
  useEffect(() => {
    mountedRef.current = true;
    setMicInputId(readSavedAudioInput());
    setCamInputId(readSavedCameraInput());
    void refreshDevices();
    const devices = navigator.mediaDevices;
    let onChange: (() => void) | null = null;
    if (devices && typeof devices.addEventListener === "function") {
      onChange = () => void refreshDevices();
      devices.addEventListener("devicechange", onChange);
    }
    return () => {
      if (devices && onChange) devices.removeEventListener("devicechange", onChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearRecCountdownTimer();
      const recorder = recorderRef.current;
      if (recorder) {
        recorder.onstop = null;
        if (recorder.state !== "inactive") {
          try {
            recorder.stop();
          } catch {
            /* The recorder may already be stopped. */
          }
        }
      }
      recorderRef.current = null;
      releaseCapture();
      const voiceRec = voiceRecorderRef.current;
      if (voiceRec) {
        voiceRec.onstop = null;
        if (voiceRec.state !== "inactive") {
          try {
            voiceRec.stop();
          } catch {
            /* The recorder may already be stopped. */
          }
        }
      }
      voiceRecorderRef.current = null;
      for (const track of voiceStreamRef.current?.getTracks() ?? []) track.stop();
      voiceStreamRef.current = null;
      for (const track of previewStreamRef.current?.getTracks() ?? []) track.stop();
      previewStreamRef.current = null;
      for (const track of previewMicRef.current?.getTracks() ?? []) track.stop();
      previewMicRef.current = null;
      speechWantsRunRef.current = false;
      speechOnRef.current = false;
      try {
        speechRecRef.current?.abort();
      } catch {
        /* The listener may already be closed. */
      }
      speechRecRef.current = null;
      if (voiceUrlRef.current) URL.revokeObjectURL(voiceUrlRef.current);
      voiceUrlRef.current = null;
      if (playbackRef.current?.url) URL.revokeObjectURL(playbackRef.current.url);
      if (lastResultUrlRef.current) URL.revokeObjectURL(lastResultUrlRef.current) ;
      lastResultUrlRef.current = null;
      try {
        analyserRef.current = null;
        meterSourceRef.current = null;
        void audioCtxRef.current?.close();
      } catch {
        /* Audio cleanup is best effort. */
      }
      audioCtxRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Leaving camera modes stops the camera preview.
  useEffect(() => {
    if (mode !== "camera" && mode !== "camera-screen") stopCameraPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Changing the camera device while the preview runs restarts the preview.
  useEffect(() => {
    if (!previewOnRef.current) return;
    if (modeRef.current !== "camera" && modeRef.current !== "camera-screen") return;
    if (recStateRef.current !== "idle") return;
    void startCameraPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camInputId]);

  // Load the saved voiceover for this project.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const blob = await loadVoiceMedia(project.id);
      if (cancelled || !blob) return;
      const url = URL.createObjectURL(blob);
      if (voiceUrlRef.current) URL.revokeObjectURL(voiceUrlRef.current);
      voiceUrlRef.current = url;
      setVoiceUrl(url);
      setVoiceBlob(blob);
      const seconds = await probeAudioDuration(url);
      if (!cancelled && seconds > 0) setVoiceDuration(seconds);
    })();
    return () => {
      cancelled = true;
    };
  }, [project.id]);

  /* ---------------- Derived display values ---------------- */
  const activeSceneTitle = useMemo(() => {
    const block = parsed.blocks.find((item) => item.sceneIndex === sceneIdx && item.kind === "heading");
    if (block?.text) return block.text;
    return visible[sceneIdx]?.title ?? "";
  }, [parsed.blocks, sceneIdx, visible]);
  const effectiveSentenceId = speechOn ? speechSentenceId : activeSentenceId;
  const effectiveBlockId = speechOn ? speechBlockId : activeBlockId;
  const words = parsed.wordCount;
  const readingTime = parsed.readingSeconds;
  const stageStatus = recording
    ? "Recording voiceover…"
    : recState === "recording"
      ? "Recording now."
      : recState === "paused"
        ? "Recording is paused."
        : recState === "countdown"
          ? `Recording starts in ${recCount}…`
          : recState === "starting"
            ? "Starting the recorder…"
            : running
              ? "Scrolling now."
              : countdownLeft > 0
                ? `Scrolling starts in ${countdownLeft}…`
                : "Ready when you are.";
  const pickedMicIndex = micInputs.findIndex((input) => input.deviceId === micInputId);
  const pickedMicLabel = pickedMicIndex >= 0 ? audioInputName(micInputs[pickedMicIndex], pickedMicIndex) : "";
  const loopbackLabel = [micInUse, pickedMicLabel].find((label) => isLoopbackInputLabel(label)) ?? "";
  const micLoopbackWarning = loopbackLabel
    ? `"${loopbackLabel}" looks like a system-audio input, not a microphone. Pick your microphone in Microphone device so the recording has your voice.`
    : "";

  const canUseCameraApi = typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== "undefined";
  const canUseScreenApi = typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getDisplayMedia) && typeof MediaRecorder !== "undefined";
  const isCameraMode = mode === "camera" || mode === "camera-screen";
  const needsScreen = mode === "screen" || mode === "camera-screen";
  const capabilityError = !canUseCameraApi
    ? "This browser cannot record video. Try a newer Chrome, Edge or Firefox."
    : needsScreen && !canUseScreenApi
      ? "This browser cannot record the screen. Try a newer Chrome, Edge or Firefox."
      : "";
  const recActive = recState !== "idle";
  const resultRecording = lastResult ? project.prompterRecordings.find((item) => item.id === lastResult.id) : undefined;

  const contentStyle: CSSProperties = {
    fontSize: `${display.fontSize}px`,
    lineHeight: display.lineHeight,
    fontFamily: prompterFontStack(display.fontFamily),
    color: display.fontColor,
    maxWidth: `${display.maxWidth}px`,
    margin: "0 auto",
    paddingLeft: 24,
    paddingRight: 24,
    paddingTop: `${display.textTop}vh`,
    paddingBottom: "55vh",
    fontWeight: 600,
    letterSpacing: "-0.01em",
    textAlign: display.align,
    transform: display.mirror ? "scaleX(-1)" : undefined,
    transformOrigin: "center",
  };

  const modeIcons: Record<PrompterRecordingMode, typeof Camera> = {
    camera: Camera,
    screen: Monitor,
    "camera-screen": MonitorPlay,
    voiceover: Mic,
    practice: Play,
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#eaf2ff]">Prompter</h1>
          <p className="mt-0.5 text-[12px] text-[#8fa7c7]">Read your script, record camera, screen or voice, and send takes to Cuts or the Editor.</p>
        </div>
        <span className="rounded-full border border-[#1e3552] bg-[#0c1729] px-2.5 py-1 text-[11px] text-[#93a9c5]">
          {doc.origin === "handoff" ? "Storyboard handoff" : doc.origin === "storyboard" ? "Storyboard script" : "Prompter script"} · {parsed.sceneCount} {parsed.sceneCount === 1 ? "scene" : "scenes"}
        </span>
      </div>

      {notice && (
        <div className={`${panelClass} flex flex-wrap items-center justify-between gap-2 border-[#308CF0]/40 px-3 py-2 text-[12px] text-[#cfe4ff]`} role="status">
          <span>{notice}</span>
          <span className="flex flex-wrap gap-1.5">
            {noticeAction === "cuts" && onGoCuts && (
              <button type="button" className={secondaryBtn} onClick={onGoCuts}>
                Open Cuts
              </button>
            )}
            {noticeAction === "editor" && onGoEditor && (
              <button type="button" className={secondaryBtn} onClick={onGoEditor}>
                Open Editor
              </button>
            )}
            <button type="button" className={ghostBtn} onClick={() => { setNotice(""); setNoticeAction(""); }} aria-label="Dismiss notice">
              Dismiss
            </button>
          </span>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        {/* ---------------- Left column: script workspace ---------------- */}
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#1c3049] bg-[#0c1729] p-1.5" role="tablist" aria-label="Prompter workspace tabs">
            {([
              { id: "script", label: "Script" },
              { id: "ai", label: "AI assist" },
              { id: "versions", label: "Versions" },
              { id: "settings", label: "Settings" },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                aria-label={`Prompter tab: ${item.label}`}
                className={`flex-1 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff] ${tab === item.id ? "bg-[#16304f] text-[#eaf2ff]" : "text-[#93a9c5] hover:bg-[#112541] hover:text-[#d5e3f7]"}`}
                onClick={() => setTab(item.id)}
              >
                {item.label}
                {item.id === "versions" && project.prompterVersions.length > 0 ? ` (${project.prompterVersions.length})` : ""}
              </button>
            ))}
          </div>

          {doc.origin === "handoff" && project.prompterHandoff && (
            <div className={`${panelClass} border-[#308CF0]/40 p-3 text-[12px] text-[#cfe4ff]`} role="status" aria-label="Prompter handoff source">
              <p>
                Script from the Storyboard handoff · {project.prompterHandoff.sceneCount} {project.prompterHandoff.sceneCount === 1 ? "scene" : "scenes"} ·{" "}
                {project.prompterHandoff.format === "narration" ? "Narration only" : project.prompterHandoff.format === "headings" ? "Narration with headings" : "Narration with stage directions"}
                {project.prompterHandoff.includePauses ? " · pause markers" : ""}
                {project.prompterHandoff.sourceVersionId ? " · approved script version" : ""}
                {project.prompterHandoff.text.trim() !== prompterTextFromScenes(project.scenes).trim() ? ". The Storyboard has newer edits that are not in this handoff." : ""}
              </p>
              <button type="button" className={`${secondaryBtn} mt-2`} onClick={useFullStoryboardScript} title="Remove the handoff and read the full storyboard script again. The current text is saved as a version first.">
                Use full storyboard script
              </button>
            </div>
          )}

          {tab === "script" && (
            <ScriptEditorPanel
              text={doc.text}
              parsed={parsed}
              sourceLabel={doc.origin === "handoff" ? "Storyboard handoff" : doc.origin === "storyboard" ? (project.prompterScript ? "Storyboard import" : "Storyboard (live)") : "Prompter editor"}
              sourceDetail={`${doc.sceneIds.length} linked ${doc.sceneIds.length === 1 ? "scene" : "scenes"} · project ${doc.sourceProjectId === project.id ? project.name || "this project" : doc.sourceProjectId || "this project"}${doc.sourceVersionId ? " · approved version" : ""}`}
              newerStoryboard={newerStoryboard}
              canUndo={histCounts.undo > 0}
              canRedo={histCounts.redo > 0}
              onChange={handleTextChange}
              onUndo={undo}
              onRedo={redo}
              onImportStoryboard={importFromStoryboard}
              onImportFile={importFile}
              onNewScript={startNewScript}
              onSaveVersion={handleSaveVersion}
              onNotice={(message) => say(message)}
            />
          )}

          {tab === "ai" && (
            <AiAssistPanel
              text={doc.text}
              consent={consent}
              onConsent={(value) => {
                setConsent(value);
                say(value ? "AI assistance is on for this device. Nothing is sent to an external AI service." : "AI assistance consent is off.");
              }}
              proposal={proposal}
              busy={aiBusy}
              onRun={runAiAction}
              onAccept={acceptProposal}
              onSaveAsVersion={saveProposalAsVersion}
              onDiscard={() => {
                setProposal(null);
                say("Discarded the proposal. Your script did not change.");
              }}
            />
          )}

          {tab === "versions" && (
            <PrompterVersionsPanel versions={project.prompterVersions} currentText={doc.text} onRestore={restoreVersion} onDelete={deleteVersion} />
          )}

          {tab === "settings" && (
            <PrompterSettingsPanel
              display={display}
              onDisplay={updateDisplay}
              presets={presets}
              onSavePreset={(name) => {
                const clean = name.replace(/\s+/g, " ").trim().slice(0, 40);
                if (!clean) {
                  say("Type a preset name first.");
                  return;
                }
                const existing = presets.find((preset) => preset.name.toLowerCase() === clean.toLowerCase());
                if (existing) {
                  setPresets((list) => list.map((preset) => (preset.id === existing.id ? { ...preset, display: { ...display } } : preset)));
                  say(`Updated the preset "${existing.name}".`);
                  return;
                }
                if (presets.length >= 20) {
                  say("You can keep up to 20 presets. Delete one first.");
                  return;
                }
                setPresets((list) => [...list, { id: makeId("preset"), name: clean, display: { ...display } }]);
                say(`Saved the display preset "${clean}".`);
              }}
              onApplyPreset={(id) => {
                const preset = presets.find((item) => item.id === id);
                if (!preset) return;
                setDisplay(sanitizeDisplay(preset.display));
                say(`Applied the preset "${preset.name}".`);
              }}
              onDeletePreset={(id) => {
                const preset = presets.find((item) => item.id === id);
                setPresets((list) => list.filter((item) => item.id !== id));
                if (preset) say(`Deleted the preset "${preset.name}".`);
              }}
              shortcuts={shortcuts}
              armedShortcut={armedShortcut}
              onArmShortcut={(id) => setArmedShortcut(id)}
              onResetShortcuts={() => {
                setShortcuts({ ...DEFAULT_SHORTCUTS });
                setArmedShortcut("");
                say("Keyboard shortcuts are back to their default keys.");
              }}
              readingMode={readingMode}
              onReadingMode={(next) => {
                setReadingMode(next);
                setRunning(false);
                setSceneIndex((value) => Math.min(value, Math.max(0, parsedRef.current.sceneCount - 1)));
                if (boxRef.current) boxRef.current.scrollTop = 0;
                setProgress(0);
                say(next === "scene" ? "Scene by scene reading: use Previous scene and Next scene." : "Continuous reading: the whole script scrolls.");
              }}
              countdownBeforeRead={countdownBeforeRead}
              onCountdownBeforeRead={setCountdownBeforeRead}
            />
          )}
        </div>

        {/* ---------------- Right column: prompter and studio ---------------- */}
        <div className="min-w-0 space-y-4">
          <section className={`${panelClass} p-4`} aria-label="Prompter controls">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className={primaryBtn} onClick={toggleScroll} disabled={recording} aria-label={running ? "Pause scrolling" : "Start scrolling"}>
                  {running ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                  {running ? "Pause" : countdownLeft > 0 ? `Starting in ${countdownLeft}` : "Start"}
                </button>
                <button type="button" className={secondaryBtn} onClick={stopReading} aria-label="Stop prompter">
                  <Square className="h-3.5 w-3.5" aria-hidden="true" /> Stop
                </button>
                <button type="button" className={secondaryBtn} onClick={resetPrompter} aria-label="Reset prompter">
                  <RotateCcw className="h-4 w-4" aria-hidden="true" /> Reset
                </button>
                <button type="button" className={secondaryBtn} onClick={() => manualScrollBy(-(boxRef.current?.clientHeight ?? 300) * 0.25)} aria-label="Rewind prompter">
                  <Rewind className="h-4 w-4" aria-hidden="true" /> Rewind
                </button>
                <button type="button" className={secondaryBtn} onClick={() => manualScrollBy((boxRef.current?.clientHeight ?? 300) * 0.25)} aria-label="Fast forward prompter">
                  <FastForward className="h-4 w-4" aria-hidden="true" /> Forward
                </button>
                {!fullscreen ? (
                  <button type="button" className={secondaryBtn} onClick={enterFullscreen} aria-label="Full screen prompter">
                    <Maximize2 className="h-4 w-4" aria-hidden="true" /> Full screen
                  </button>
                ) : (
                  <button type="button" className={secondaryBtn} onClick={exitFullscreen} aria-label="Exit full screen">
                    <Minimize2 className="h-4 w-4" aria-hidden="true" /> Exit full screen
                  </button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">Text size · {display.fontSize}px</span>
                  <input aria-label="Text size" type="range" min={24} max={140} step={2} value={display.fontSize} onChange={(event) => updateDisplay({ fontSize: Number(event.target.value) })} className="w-full accent-[#5aa9ff]" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">Scroll speed · {speed}</span>
                  <input aria-label="Scroll speed" type="range" min={10} max={110} step={2} value={speed} onChange={(event) => setSpeed(Number(event.target.value))} className="w-full accent-[#5aa9ff]" />
                </label>
                <div className="block">
                  <span className="mb-1 block text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">Speed presets</span>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Speed presets">
                    {SPEED_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        className={speed === preset.value ? primaryBtn : secondaryBtn}
                        aria-label={`Speed preset: ${preset.label}`}
                        aria-pressed={speed === preset.value}
                        onClick={() => setSpeed(preset.value)}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <label className="flex items-center gap-2 text-[13px] text-[#c5d8f0]">
                  <input type="checkbox" checked={display.mirror} onChange={(event) => updateDisplay({ mirror: event.target.checked })} className="h-4 w-4 accent-[#5aa9ff]" />
                  Mirror text
                </label>
                <label className="flex items-center gap-2 text-[13px] text-[#c5d8f0]">
                  <input type="checkbox" checked={!manualMode} onChange={(event) => { setManualMode(!event.target.checked); if (!event.target.checked) { setRunning(false); setCountdownLeft(0); } }} className="h-4 w-4 accent-[#5aa9ff]" />
                  Auto scrolling
                </label>
                <label className="flex items-center gap-2 text-[12px] text-[#c5d8f0]">
                  <span>Reading mode</span>
                  <select aria-label="Reading mode" className={`${inputClass} w-auto py-1`} value={readingMode} onChange={(event) => { const next = event.target.value === "scene" ? "scene" : "continuous"; setReadingMode(next); setRunning(false); if (boxRef.current) boxRef.current.scrollTop = 0; }}>
                    <option value="continuous">Continuous</option>
                    <option value="scene">Scene by scene</option>
                  </select>
                </label>
                {(readingMode === "scene" || parsed.sceneCount > 1) && (
                  <div className="flex items-center gap-1.5">
                    <button type="button" className={secondaryBtn} onClick={() => goToScene(sceneIdx - 1)} disabled={sceneIdx <= 0} aria-label="Previous scene">
                      Prev scene
                    </button>
                    <span className="text-[11px] text-[#93a9c5]" aria-label="Current scene">
                      Scene {sceneIdx + 1} of {parsed.sceneCount}
                      {activeSceneTitle ? ` · ${activeSceneTitle}` : ""}
                    </span>
                    <button type="button" className={secondaryBtn} onClick={() => goToScene(sceneIdx + 1)} disabled={sceneIdx >= parsed.sceneCount - 1} aria-label="Next scene">
                      Next scene
                    </button>
                  </div>
                )}
                <div className="ml-auto text-right text-[12px] text-[#8fa7c7]">
                  <p className="font-semibold text-[#d5e3f7] tabular-nums">{formatClock(elapsed)} elapsed</p>
                  <p>
                    {words} words · about {formatClock(readingTime)} to read
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 flex items-center justify-between text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">
                    <span>Manual scroll position</span>
                    <span className="tabular-nums text-[#93a9c5]">{progress}%</span>
                  </span>
                  <input
                    aria-label="Manual scroll position"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={progress}
                    onChange={(event) => {
                      const box = boxRef.current;
                      if (!box) return;
                      pauseSpeechFollow();
                      setRunning(false);
                      setCountdownLeft(0);
                      const value = Number(event.target.value);
                      lastPctRef.current = value;
                      setProgress(value);
                      box.scrollTop = (Math.max(0, box.scrollHeight - box.clientHeight) * value) / 100;
                      updateReadingPosition();
                    }}
                    className="w-full accent-[#5aa9ff]"
                  />
                </label>
                <div>
                  <span className="mb-1 flex items-center justify-between text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">
                    <span>Reading progress</span>
                    <span className="tabular-nums text-[#93a9c5]">{progress}%</span>
                  </span>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#12243d]" role="progressbar" aria-label="Reading progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
                    <div className="h-full rounded-full bg-[#5aa9ff] transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Teleprompter stage with distraction-free full screen */}
          <div ref={wrapperRef} className={fullscreen ? "fixed inset-0 z-50 flex flex-col bg-[#040913] p-3 sm:p-5" : ""}>
            {fullscreen && (
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <button type="button" className={secondaryBtn} onClick={exitFullscreen} aria-label="Exit full screen">
                  <Minimize2 className="h-4 w-4" aria-hidden="true" /> Exit full screen (Esc)
                </button>
                <button type="button" className={primaryBtn} onClick={toggleScroll} disabled={recording} aria-label="Full screen: start or pause scrolling">
                  {running ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                  {running ? "Pause" : "Start"}
                </button>
                <button type="button" className={secondaryBtn} onClick={resetPrompter} aria-label="Full screen: restart scrolling">
                  <RotateCcw className="h-4 w-4" aria-hidden="true" /> Restart
                </button>
                <label className="flex items-center gap-2 text-[13px] text-[#c5d8f0]">
                  <input type="checkbox" checked={display.mirror} onChange={(event) => updateDisplay({ mirror: event.target.checked })} className="h-4 w-4 accent-[#5aa9ff]" />
                  Mirror in full screen
                </label>
                <span className="ml-auto text-[12px] text-[#93a9c5] tabular-nums">
                  {speed} speed · {display.fontSize}px · {progress}%
                </span>
              </div>
            )}
            <div
              ref={stageRef}
              tabIndex={0}
              onKeyDown={stageKeyDown}
              aria-label="Prompter screen"
              className={`relative rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-[#5aa9ff] ${fullscreen ? "flex min-h-0 flex-1 flex-col" : ""}`}
            >
              <div
                ref={boxRef}
                role="region"
                aria-label="Scrolling script"
                onScroll={updateReadingPosition}
                className={`relative scroll-auto overflow-y-auto rounded-3xl border border-[#1c3049] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${fullscreen ? "min-h-0 flex-1" : "h-[58vh] max-h-[680px] min-h-[380px]"}`}
                style={{ backgroundColor: display.background }}
              >
                {display.guide && (
                  <div aria-hidden="true" className="pointer-events-none sticky z-10 mx-4 h-px" style={{ top: `${display.readingPosition}%`, backgroundColor: withAlpha(display.highlightColor, "99") }} />
                )}
                <div style={contentStyle} data-prompter-content="">
                  {visibleBlocks.length === 0 ? (
                    <p style={{ fontSize: "0.42em", fontWeight: 500, color: "#8fa7c7" }}>
                      This script is empty. Write or paste text in the script editor, or import your Storyboard script.
                    </p>
                  ) : (
                    visibleBlocks.map((block) => {
                      if (block.kind === "scene-break") {
                        return (
                          <div key={block.id} data-scene-index={block.sceneIndex} aria-hidden="true" style={{ marginBottom: `${display.paragraphSpacing}em`, color: withAlpha(display.highlightColor, "aa"), fontSize: "0.5em", letterSpacing: "0.4em" }}>
                            · · ·
                          </div>
                        );
                      }
                      if (block.kind === "heading") {
                        return (
                          <div key={block.id} data-scene-index={block.sceneIndex} style={{ marginBottom: `${display.paragraphSpacing}em`, opacity: 0.92, fontWeight: 800, fontSize: block.level === 1 ? "1.05em" : "0.82em", lineHeight: 1.2 }}>
                            {block.text}
                          </div>
                        );
                      }
                      if (block.kind === "speaker") {
                        return (
                          <div key={block.id} data-scene-index={block.sceneIndex} style={{ marginBottom: `${display.paragraphSpacing * 0.4}em`, fontSize: "0.5em", fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: display.highlightColor }}>
                            {block.text}
                          </div>
                        );
                      }
                      if (block.kind === "pause") {
                        return (
                          <div key={block.id} data-scene-index={block.sceneIndex} style={{ marginBottom: `${display.paragraphSpacing}em`, fontSize: "0.4em", fontWeight: 600, opacity: 0.75, color: display.highlightColor }}>
                            Pause {block.seconds}s
                          </div>
                        );
                      }
                      if (block.kind === "pronunciation") {
                        return (
                          <div key={block.id} data-scene-index={block.sceneIndex} style={{ marginBottom: `${display.paragraphSpacing}em`, fontSize: "0.4em", fontWeight: 600, opacity: 0.8 }}>
                            Say: {block.text}
                          </div>
                        );
                      }
                      const isActiveBlock = effectiveBlockId === block.id;
                      return (
                        <div
                          key={block.id}
                          data-scene-index={block.sceneIndex}
                          style={{
                            marginBottom: `${display.paragraphSpacing}em`,
                            textAlign: display.align,
                            padding: "0.08em 0.3em",
                            borderRadius: "0.28em",
                            backgroundColor: isActiveBlock ? withAlpha(display.highlightColor, "16") : undefined,
                            boxShadow: isActiveBlock ? `inset 3px 0 0 ${withAlpha(display.highlightColor, "66")}` : undefined,
                          }}
                        >
                          {block.notes.map((note, index) => (
                            <span key={`note-${index}`} style={{ display: "inline-block", fontSize: "0.36em", fontWeight: 600, padding: "0.1em 0.5em", marginRight: "0.4em", borderRadius: "999px", border: `1px solid ${withAlpha(display.highlightColor, "55")}`, color: display.highlightColor, verticalAlign: "middle" }}>
                              Say: {note}
                            </span>
                          ))}
                          {block.sentences.length === 0 && block.notes.length > 0 ? null : (
                            block.sentences.map((sentence) => {
                              const isActiveSentence = effectiveSentenceId === sentence.id;
                              return (
                                <span
                                  key={sentence.id}
                                  data-sentence-id={sentence.id}
                                  data-block-id={block.id}
                                  ref={(el) => {
                                    if (el) sentenceElsRef.current.set(sentence.id, el);
                                    else sentenceElsRef.current.delete(sentence.id);
                                  }}
                                  style={{
                                    backgroundColor: isActiveSentence ? withAlpha(display.highlightColor, "38") : undefined,
                                    borderRadius: "0.12em",
                                    boxShadow: isActiveSentence ? `inset 0 -0.07em 0 ${display.highlightColor}` : undefined,
                                    WebkitBoxDecorationBreak: "clone",
                                    boxDecorationBreak: "clone",
                                  }}
                                >
                                  {sentence.text}{" "}
                                </span>
                              );
                            })
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
              <p className="mt-2 shrink-0 text-center text-[12px] text-[#6f88a8]">
                Click the screen, then use your shortcuts (Space to start or pause, R to record, F for full screen). Space, arrows and the other keys are configurable in Settings. {stageStatus}
              </p>
            </div>
          </div>

          {/* ---------------- Recording studio ---------------- */}
          <section className={`${panelClass} space-y-3 p-3 sm:p-4`} aria-label="Recording studio">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-[#eaf2ff]">Recording studio</h2>
                <p className="mt-0.5 text-[11px] leading-4 text-[#8fa7c7]">Pick a mode. Real camera, microphone and screen capture only. This browser asks for permission the first time.</p>
              </div>
              <span className="rounded-full border border-[#1e3552] bg-[#0c1729] px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[#93a9c5] uppercase">{prompterModeLabel(mode)} mode</span>
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Recording mode">
              {PROMPTER_RECORDING_MODES.map((item) => {
                const ModeIcon = modeIcons[item.id];
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={active ? primaryBtn : secondaryBtn}
                    aria-label={`Recording mode: ${item.label}`}
                    aria-pressed={active}
                    disabled={recActive || recording}
                    title={item.hint}
                    onClick={() => setStudioMode(item.id)}
                  >
                    <ModeIcon className="h-4 w-4" aria-hidden="true" /> {item.label}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] leading-4 text-[#8fa7c7]">{PROMPTER_RECORDING_MODES.find((item) => item.id === mode)?.hint}</p>

            {mode === "practice" && (
              <div className="rounded-xl border border-[#1c3049] bg-[#0c1729] p-3">
                <p className="text-[12px] leading-5 text-[#c3d4ea]">Practice mode does not use the camera or microphone and saves no recording. The script scrolls while you read.</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button type="button" className={running ? secondaryBtn : primaryBtn} aria-label={running ? "Pause practice" : "Start practice"} onClick={toggleScroll}>
                    {running ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                    {running ? "Pause practice" : "Start practice"}
                  </button>
                  <span className="text-[11px] text-[#6f88a8]">The usual Start scrolling, shortcuts and voice tracking also work in practice.</span>
                </div>
              </div>
            )}

            {mode === "voiceover" && (
              <p className="rounded-xl border border-[#1c3049] bg-[#0c1729] p-3 text-[12px] leading-5 text-[#c3d4ea]">
                Voiceover records only your voice while the script scrolls. Use the Voice recording section below. Your take joins the recordings library and the project voice track for the Editor.
              </p>
            )}

            {(mode === "camera" || mode === "screen" || mode === "camera-screen") && (
              <div className="space-y-3 rounded-xl border border-[#1c3049] bg-[#0c1729] p-3">
                {(capabilityError || !canUseCameraApi) && (
                  <p role="alert" className="rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-[12px] text-[#ffb9b0]">
                    {capabilityError || "This browser cannot record video. Try a newer Chrome, Edge or Firefox."}
                  </p>
                )}
                {mode === "camera-screen" && capabilityError === "" && typeof HTMLCanvasElement !== "undefined" && typeof HTMLCanvasElement.prototype.captureStream !== "function" && (
                  <p role="alert" className="rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-[12px] text-[#ffb9b0]">
                    This browser cannot combine the screen and camera into one file. Use Screen or Camera mode instead.
                  </p>
                )}

                {isCameraMode && (
                  <div className="grid gap-3 sm:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
                    <div className="relative aspect-video overflow-hidden rounded-xl border border-[#1e3552] bg-[#050b15]">
                      <video ref={previewVideoRef} muted playsInline autoPlay aria-label="Camera preview" className={`h-full w-full object-cover ${previewOn ? "" : "hidden"}`} />
                      {!previewOn && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center text-[11px] text-[#6f88a8]">
                          <Camera className="h-5 w-5 text-[#5aa9ff]" aria-hidden="true" />
                          <span>Camera preview is off</span>
                        </div>
                      )}
                      {recActive && (
                        <span className="absolute top-2 left-2 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-[#ffb9b0]">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#ff6b6b] motion-reduce:animate-none" aria-hidden="true" />
                          {recState === "recording" ? "REC" : recState === "paused" ? "PAUSED" : recState === "countdown" ? `IN ${recCount}` : "STARTING"}
                        </span>
                      )}
                    </div>
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-1.5">
                        {!previewOn ? (
                          <button type="button" className={secondaryBtn} onClick={() => void startCameraPreview()} disabled={!canUseCameraApi || recActive} aria-label="Start camera preview">
                            <Camera className="h-4 w-4" aria-hidden="true" /> Start camera preview
                          </button>
                        ) : (
                          <button type="button" className={secondaryBtn} onClick={stopCameraPreview} disabled={recActive} aria-label="Stop camera preview">
                            Stop camera preview
                          </button>
                        )}
                        {previewOn && (
                          <span className="inline-flex items-center gap-2 self-center text-[11px] text-[#93a9c5]">
                            Mic level <LevelMeter level={micLevel} />
                          </span>
                        )}
                      </div>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">Camera device</span>
                        <select
                          aria-label="Camera device"
                          className={inputClass}
                          value={camInputId}
                          disabled={recActive && recState !== "starting"}
                          onChange={(event) => {
                            setCamInputId(event.target.value);
                            writeStored(KEYS.camera, event.target.value);
                          }}
                        >
                          <option value="">System default camera</option>
                          {camInputs.map((input, index) => (
                            <option key={input.deviceId} value={input.deviceId}>
                              {input.label || `Camera ${index + 1}`}
                            </option>
                          ))}
                        </select>
                      </label>
                      {previewError && (
                        <p role="alert" className="rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-[12px] text-[#ffb9b0]">
                          {previewError}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {needsScreen && (
                  <p className="rounded-lg border border-[#223650] bg-[#0a1526] px-3 py-2 text-[12px] leading-5 text-[#9db4d2]">
                    {mode === "screen"
                      ? "Screen mode records a screen, window or tab. When you click Start recording, the browser opens a picker. Pick what to share, then the countdown starts."
                      : "Camera + screen mode records the shared screen with your camera in the bottom right corner. When you click Start recording, the browser opens a picker for the screen."}
                  </p>
                )}

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">Recording microphone</span>
                    <select
                      aria-label="Recording microphone"
                      className={inputClass}
                      value={micInputId}
                      disabled={recActive}
                      onChange={(event) => {
                        setMicInputId(event.target.value);
                        micInputIdRef.current = event.target.value;
                        saveAudioInput(event.target.value);
                      }}
                    >
                      <option value="">System default microphone</option>
                      {micInputs.map((input, index) => (
                        <option key={input.deviceId} value={input.deviceId}>
                          {audioInputName(input, index)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">Recording countdown</span>
                    <select aria-label="Recording countdown" className={inputClass} value={recCountdown} disabled={recActive} onChange={(event) => setRecCountdown(Number(event.target.value))}>
                      <option value={0}>Off</option>
                      <option value={3}>3 seconds</option>
                      <option value={5}>5 seconds</option>
                    </select>
                  </label>
                  <div className="flex flex-col justify-end gap-1.5 pb-1 text-[12px] text-[#c3d4ea]">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={withMic} disabled={recActive} onChange={(event) => setWithMic(event.target.checked)} className="h-4 w-4 accent-[#308CF0]" /> Use microphone while recording
                    </label>
                    {needsScreen && (
                      <label className="flex items-center gap-2">
                        <input type="checkbox" checked={withSystemAudio} disabled={recActive} onChange={(event) => setWithSystemAudio(event.target.checked)} className="h-4 w-4 accent-[#308CF0]" /> Record computer audio
                      </label>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {recState === "idle" && (
                    <button type="button" className={primaryBtn} onClick={() => void startCapture()} disabled={Boolean(capabilityError)} aria-label="Start recording">
                      <Play className="h-4 w-4" aria-hidden="true" /> Start recording
                    </button>
                  )}
                  {recState === "starting" && (
                    <span role="status" className="text-[12px] font-semibold text-[#93a9c5]">
                      Starting the recorder…
                    </span>
                  )}
                  {recState === "countdown" && (
                    <>
                      <button type="button" className={dangerBtn} onClick={cancelRecordCountdown} aria-label="Cancel recording">
                        <Square className="h-3.5 w-3.5" aria-hidden="true" /> Cancel recording
                      </button>
                      <span role="status" className="text-[12px] font-semibold text-[#f6cf9a]">
                        Recording starts in {recCount}…
                      </span>
                    </>
                  )}
                  {recState === "recording" && (
                    <>
                      <button type="button" className={secondaryBtn} onClick={pauseCapture} aria-label="Pause recording">
                        <Pause className="h-4 w-4" aria-hidden="true" /> Pause recording
                      </button>
                      <button type="button" className={dangerBtn} onClick={stopCapture} aria-label="Stop recording">
                        <Square className="h-3.5 w-3.5" aria-hidden="true" /> Stop recording
                      </button>
                    </>
                  )}
                  {recState === "paused" && (
                    <>
                      <button type="button" className={primaryBtn} onClick={resumeCapture} aria-label="Resume recording">
                        <Play className="h-4 w-4" aria-hidden="true" /> Resume recording
                      </button>
                      <button type="button" className={dangerBtn} onClick={stopCapture} aria-label="Stop recording">
                        <Square className="h-3.5 w-3.5" aria-hidden="true" /> Stop recording
                      </button>
                    </>
                  )}
                  {recActive && (
                    <span className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#d5e3f7] tabular-nums" role="timer" aria-label="Recording timer">
                      {formatClock(Math.floor(recElapsed))}
                    </span>
                  )}
                  {recState === "recording" && (
                    <span className="inline-flex items-center gap-2 text-[11px] text-[#93a9c5]">
                      Mic level <LevelMeter level={micLevel} />
                    </span>
                  )}
                  {savingTake && (
                    <span role="status" className="text-[12px] text-[#93a9c5]">
                      Saving the take…
                    </span>
                  )}
                </div>
                {micInUse && recActive && <p className="text-[11px] text-[#9db4d2]">Microphone in use: {micInUse}</p>}
                {micLoopbackWarning && <p className="text-[12px] leading-5 text-[#ffb9b0]">{micLoopbackWarning}</p>}
                {recError && (
                  <p role="alert" className="rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-[12px] text-[#ffb9b0]">
                    {recError}
                  </p>
                )}
                {recNote && (
                  <p role="status" className="rounded-lg border border-[#234b80] bg-[#0d2240] px-3 py-2 text-[12px] text-[#a9d1ff]">
                    {recNote}
                  </p>
                )}

                {lastResult && (
                  <div className="space-y-2 rounded-xl border border-[#223650] bg-[#0a1526] p-3" aria-label="Recording result">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[12px] font-semibold text-[#eaf2ff]">Latest take · {lastResult.name}</p>
                      <span className="text-[11px] text-[#93a9c5] tabular-nums">
                        {formatClock(Math.round(lastResult.duration))} · {(lastResult.size / (1024 * 1024)).toFixed(1)} MB · {lastResult.mime.includes("mp4") ? "MP4" : "WebM"}
                      </span>
                    </div>
                    <video controls autoPlay playsInline src={lastResult.url} aria-label="Recording result player" className="max-h-72 w-full rounded-lg bg-black" />
                    <div className="flex flex-wrap gap-1.5">
                      {resultRecording && !resultRecording.saved && (
                        <button type="button" className={primaryBtn} onClick={saveLastResult} aria-label="Save last take">
                          Save recording
                        </button>
                      )}
                      <button
                        type="button"
                        className={secondaryBtn}
                        aria-label="Download last take"
                        onClick={() => {
                          const rec = projectRef.current.prompterRecordings.find((item) => item.id === lastResult.id);
                          if (rec) void downloadRecording(rec);
                          else say("The take is still saving. Try again in a moment.");
                        }}
                      >
                        <Download className="h-4 w-4" aria-hidden="true" /> Download
                      </button>
                      <ConfirmButton
                        label="Delete take"
                        confirmLabel="Confirm delete"
                        ariaLabel="Delete last take"
                        className={secondaryBtn}
                        onConfirm={() => {
                          const rec = projectRef.current.prompterRecordings.find((item) => item.id === lastResult.id);
                          if (rec) void deleteRecordingTake(rec);
                          else clearLastResult();
                        }}
                      />
                      <button
                        type="button"
                        className={ghostBtn}
                        aria-label="Record another take"
                        onClick={() => {
                          clearLastResult();
                          setRecNote("");
                          setRecError("");
                        }}
                      >
                        Record another take
                      </button>
                    </div>
                    {resultRecording && !resultRecording.saved && <p className="text-[11px] text-[#6f88a8]">This take is a draft in the recordings library. Save it, or send it to Cuts or the Editor.</p>}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* ---------------- Legacy voiceover section (default mode) ---------------- */}
          {mode === "voiceover" && (
            <section className={`${panelClass} space-y-2 p-3 sm:p-4`} aria-label="Voice recording">
              <div className="flex flex-wrap items-center gap-2">
                {!recording ? (
                  <button type="button" className={secondaryBtn} onClick={() => void startVoiceRecording()} aria-label="Record voice">
                    <Mic className="h-4 w-4" aria-hidden="true" /> Record voice
                  </button>
                ) : (
                  <button type="button" className={dangerBtn} onClick={stopVoiceRecording} aria-label="Stop recording">
                    <Square className="h-3.5 w-3.5" aria-hidden="true" /> Stop recording
                  </button>
                )}
                <label className="block w-full sm:w-60">
                  <span className="mb-1 block text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">Microphone device</span>
                  <select
                    aria-label="Microphone device"
                    value={micInputId}
                    disabled={recording}
                    onChange={(event) => {
                      setMicInputId(event.target.value);
                      micInputIdRef.current = event.target.value;
                      saveAudioInput(event.target.value);
                    }}
                    className={inputClass}
                  >
                    <option value="">System default microphone</option>
                    {micInputs.map((input, index) => (
                      <option key={input.deviceId} value={input.deviceId}>
                        {audioInputName(input, index)}
                      </option>
                    ))}
                  </select>
                </label>
                {recording && (
                  <>
                    <span role="status" className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#ffb9b0]">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#ff6b6b] motion-reduce:animate-none" aria-hidden="true" />
                      Recording…
                    </span>
                    <LevelMeter level={micLevel} />
                  </>
                )}
                {voiceUrl && (
                  <>
                    <audio controls src={voiceUrl} aria-label="Voice recording player" className="h-9 max-w-full" />
                    <span className="text-[12px] font-semibold text-[#d5e3f7] tabular-nums">{formatClock(Math.round(voiceDuration))} recorded</span>
                    <button type="button" className={secondaryBtn} onClick={downloadVoice} disabled={!voiceBlob} aria-label="Download voice recording">
                      <Download className="h-4 w-4" aria-hidden="true" /> Download
                    </button>
                    <ConfirmButton label="Delete recording" confirmLabel="Confirm delete" ariaLabel="Delete voice recording" className={secondaryBtn} onConfirm={() => void deleteVoiceRecording()} />
                  </>
                )}
                {voiceDuration > 0 && project.scenes.length > 0 && (
                  <button type="button" className={secondaryBtn} onClick={fitToRecording} aria-label="Fit scenes to recording length">
                    Fit scenes to recording
                  </button>
                )}
              </div>
              {recording && micInUse && <p className="text-[12px] leading-5 text-[#9db4d2]">Recording from: {micInUse}</p>}
              {micLoopbackWarning && <p className="text-[12px] leading-5 text-[#ffb9b0]">{micLoopbackWarning}</p>}
              <p className="text-[12px] leading-5 text-[#8fa7c7]">Record your voice while the script scrolls. The recording stays in this browser. Use its length to set the scene times.</p>
              {voiceError && (
                <p role="alert" className="rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-[12px] text-[#ffb9b0]">
                  {voiceError}
                </p>
              )}
              {voiceNote && (
                <p role="status" className="rounded-lg border border-[#234b80] bg-[#0d2240] px-3 py-2 text-[12px] text-[#a9d1ff]">
                  {voiceNote}
                </p>
              )}
            </section>
          )}

          {/* ---------------- Voice-paced scrolling ---------------- */}
          <section className={`${panelClass} space-y-2 p-3 sm:p-4`} aria-label="Voice-paced scrolling">
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-[#eaf2ff]">Voice-paced scrolling</h2>
              <p className="mt-0.5 text-[11px] leading-4 text-[#8fa7c7]">
                Optional speech tracking moves the script as you speak. It compares what it hears with the script, allows small word differences, and waits through pauses. Manual scrolling works at all times.
              </p>
            </div>
            {!speechSupported ? (
              <p className="rounded-lg border border-[#223650] bg-[#0a1526] px-3 py-2 text-[12px] leading-5 text-[#9db4d2]" role="status">
                This browser has no speech recognition. Use Chrome or Edge for voice tracking, or keep scrolling manually.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className={speechOn ? dangerBtn : secondaryBtn} onClick={() => (speechOn ? stopVoiceTracking() : startVoiceTracking())} aria-label={speechOn ? "Stop voice tracking" : "Start voice tracking"} disabled={!parsed.wordCount}>
                    {speechOn ? <Square className="h-3.5 w-3.5" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
                    {speechOn ? "Stop voice tracking" : "Start voice tracking"}
                  </button>
                  <button type="button" className={secondaryBtn} onClick={restartVoiceTracking} disabled={!speechOn} aria-label="Restart voice listening">
                    <RotateCcw className="h-4 w-4" aria-hidden="true" /> Restart listening
                  </button>
                  <button type="button" className={secondaryBtn} onClick={toggleSpeechPause} disabled={!speechOn} aria-label={speechPaused ? "Resume speech tracking" : "Pause speech tracking"}>
                    {speechPaused ? "Resume following" : "Pause following (manual override)"}
                  </button>
                  <label className="flex items-center gap-2 text-[12px] text-[#c5d8f0]">
                    <span>Language</span>
                    <select aria-label="Speech language" className={`${inputClass} w-auto py-1`} value={speechLang} onChange={(event) => changeSpeechLang(event.target.value)}>
                      {SPEECH_LANGUAGES.map((lang) => (
                        <option key={lang.id} value={lang.id}>
                          {lang.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <p className="text-[11px] leading-4 text-[#6f88a8]">
                  Voice tracking uses this browser&apos;s speech service, so microphone audio can go to that service while tracking is on. It never sends your script or recordings to an AI service.
                </p>
                <p role="status" className="text-[12px] leading-5 text-[#a9d1ff]">
                  {speechStatus === "off" && "Voice tracking is off. Manual controls are active."}
                  {speechStatus === "following" && "Listening and following your voice. Say the script words to move it."}
                  {speechStatus === "listening" && "Listening. Following is paused, so you have manual control. Use Resume following to continue."}
                  {speechStatus === "lost" && "Lost the place in the script. Keep reading, or press Restart listening, or scroll manually. The search window is now wider."}
                  {speechStatus === "error" && "Voice tracking stopped."}
                  {speechOn && speechSentenceId && ` Following sentence: ${parsed.blocks.flatMap((block) => block.sentences).find((sentence) => sentence.id === speechSentenceId)?.text ?? ""}`}
                </p>
                {speechError && (
                  <p role="alert" className="rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-[12px] text-[#ffb9b0]">
                    {speechError}
                  </p>
                )}
              </>
            )}
          </section>

          {/* ---------------- Recordings library ---------------- */}
          <RecordingsLibrary
            project={project}
            playback={playback}
            playbackError={playbackError}
            busyId={busyId}
            onPlay={(rec) => void togglePlayback(rec)}
            onRename={renameRecording}
            onSave={(id) => {
              const rec = projectRef.current.prompterRecordings.find((item) => item.id === id);
              if (rec) saveRecordingMeta(rec);
            }}
            onDelete={(rec) => void deleteRecordingTake(rec)}
            onDownload={(rec) => void downloadRecording(rec)}
            onRetake={retakeRecording}
            onSendCuts={(rec) => void sendToCuts(rec)}
            onSendEditor={(rec) => void sendToEditor(rec)}
          />
        </div>
      </div>
    </div>
  );
}
