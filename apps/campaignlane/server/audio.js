// Audiobook generation through the local Voicebox API (Qwen3-TTS).
//
// Voicebox runs separately (FastAPI on 127.0.0.1:17493) and its CORS policy only
// allows its own dev origins, so the browser never talks to it directly: this
// module proxies the calls, keeps one job per passage, writes each passage as its
// own WAV under data/audio and joins them into a chapter file. The project index
// lives in data/audio.json.
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { DATA_DIR } from "./store.js";
import { createZip } from "./zip.js";
import { getBook, readBookFile } from "./books.js";
import { chapterFileName } from "./book-prompts.js";
import { wavToMp3 } from "./mp3.js";
import { appKey } from "./app-keys.js";

export const AUDIO_DIR = path.join(DATA_DIR, "audio");
const INDEX_FILE = path.join(DATA_DIR, "audio.json");
const VOICEBOX_URL = (process.env.VOICEBOX_URL || "http://127.0.0.1:17493").replace(/\/+$/, "");
// ElevenLabs is the hosted option: no local model, and the key stays on the
// server. PCM is requested so the result can use the same WAV join and export
// path as Voicebox.
const ELEVENLABS_URL = (process.env.ELEVENLABS_URL || "https://api.elevenlabs.io/v1").replace(/\/+$/, "");
const ELEVENLABS_MODEL = process.env.ELEVENLABS_MODEL || "eleven_multilingual_v2";
const ELEVENLABS_RATE = 24000;
const ELEVENLABS_CACHE_MS = 10 * 60 * 1000;

const MAX_CHAPTERS = 40;
const MAX_CHAPTER_CHARS = 48000;
// Narration is synthesized one small passage at a time: Voicebox reads short,
// single-thought requests noticeably better than a whole chapter in one job.
const SPLIT_MODES = new Set(["paragraph", "sentence", "line"]);
const MIN_SEGMENT_CHARS = 12;
const MAX_SEGMENT_CHARS = 700;
const SEGMENT_GAP_MS = 320;
// [[pause:800]] inside a line becomes real silence: the text either side is
// narrated separately and the pieces are spliced with a gap, so Voicebox never
// tries to read the marker aloud.
const PAUSE_TAG = /\[\[\s*pause\s*:?\s*(\d+)\s*(?:ms)?\s*\]\]/gi;
const DEFAULT_PAUSE_MS = 600;
const MAX_PAUSE_MS = 5000;
const MAX_SCRIPT_CHARS = 4000;
const POLL_MS = 1000;
const SEGMENT_WAIT_MS = 6 * 60 * 1000;

let store = { projects: [] };
// Clip renders are serialized so two regenerations never fight over one job slot.
let pipeline = Promise.resolve();

const fail = (status, message) => Object.assign(new Error(message), { status });
const now = () => new Date().toISOString();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const slug = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "chapter";

async function persist() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(INDEX_FILE, JSON.stringify(store, null, 2), "utf8");
}

const enqueue = (task) => {
  const next = pipeline.then(task, task);
  pipeline = next.catch(() => {});
  return next;
};

export async function initAudio() {
  await fs.mkdir(AUDIO_DIR, { recursive: true });
  try {
    const raw = JSON.parse(await fs.readFile(INDEX_FILE, "utf8"));
    store = { projects: Array.isArray(raw.projects) ? raw.projects : [] };
  } catch {
    store = { projects: [] };
  }
  // A project left mid-run by a crash should not look like it is still working.
  for (const project of store.projects) {
    if (project.status !== "generating") continue;
    project.status = "partial";
    for (const chapter of project.chapters || []) {
      if (chapter.status === "generating" || chapter.status === "queued") {
        chapter.status = chapter.url ? "partial" : "error";
        chapter.error = chapter.error || "Interrupted by an app restart.";
      }
      for (const clip of chapter.clips || []) {
        if (clip.status === "generating" || clip.status === "queued") {
          clip.status = "error";
          clip.error = clip.error || "Interrupted by an app restart.";
        }
      }
    }
  }
}

/* ---------------------------------------------------------------- voicebox */

async function vb(pathname, { timeout = 20000, ...options } = {}) {
  const res = await fetch(`${VOICEBOX_URL}${pathname}`, { ...options, signal: AbortSignal.timeout(timeout) });
  if (!res.ok) {
    let detail = "";
    try {
      const body = await res.json();
      detail = body.detail || body.error || "";
    } catch {
      // Non-JSON error body; the status code is enough.
    }
    throw new Error(`Voicebox ${res.status}${detail ? `: ${detail}` : ""}`);
  }
  return res;
}

/* --------------------------------------------------------------- elevenlabs */

const elevenKey = () => String(process.env.ELEVENLABS_API_KEY || "").trim();

// The signed-in user's saved key comes from TryTools through the app token.
// When there is no token, or the exchange fails, the server key is the fallback.
async function elevenKeyFor(token) {
  return (await appKey("elevenlabs", token)) || elevenKey();
}

let elevenCache = { key: "", at: 0, voices: [], error: "" };

// The voice list changes rarely, so it is cached for ten minutes. A missing
// key is not an error: the local Voicebox voices still work.
async function elevenVoices(key) {
  const useKey = key || elevenKey();
  if (!useKey) return { voices: [], error: "" };
  if (elevenCache.key === useKey && Date.now() - elevenCache.at < ELEVENLABS_CACHE_MS) return elevenCache;

  try {
    const res = await fetch(`${ELEVENLABS_URL}/voices`, {
      headers: { "xi-api-key": useKey, accept: "application/json" },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`ElevenLabs returned ${res.status} for the voice list.`);
    const body = await res.json();
    const voices = (body.voices || []).map((voice) => ({
      id: voice.voice_id,
      name: voice.name || "ElevenLabs voice",
      language: String(voice.labels?.language || "en").slice(0, 2).toLowerCase(),
      voiceType: "elevenlabs",
      engine: "elevenlabs",
      generationCount: 0,
    }));
    elevenCache = { key: useKey, at: Date.now(), voices, error: "" };
  } catch (err) {
    elevenCache = { key: useKey, at: Date.now(), voices: [], error: err.message };
  }
  return elevenCache;
}

// Raw 16-bit mono PCM becomes a normal WAV file, so joinWavs, wavDuration and
// wavToMp3 work without a second code path.
function pcmToWav(pcm, rate = ELEVENLABS_RATE) {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

async function elevenSegment(voice, text, key) {
  const useKey = key || elevenKey();
  if (!useKey) throw new Error("No ElevenLabs key. Add one on your TryTools dashboard.");

  const res = await fetch(
    `${ELEVENLABS_URL}/text-to-speech/${encodeURIComponent(voice.profileId)}?output_format=pcm_${ELEVENLABS_RATE}`,
    {
      method: "POST",
      headers: { "xi-api-key": useKey, "content-type": "application/json", accept: "audio/pcm" },
      body: JSON.stringify({
        text,
        model_id: ELEVENLABS_MODEL,
        voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0, use_speaker_boost: true },
      }),
      signal: AbortSignal.timeout(120000),
    }
  );

  if (!res.ok) {
    let detail = "";
    try {
      const body = await res.json();
      detail = body.detail?.message || body.detail || "";
    } catch {
      // A non-JSON error body is fine; the status code says enough.
    }
    throw new Error(`ElevenLabs ${res.status}${detail ? `: ${detail}` : ""}`);
  }

  const pcm = Buffer.from(await res.arrayBuffer());
  if (!pcm.length) throw new Error("ElevenLabs returned an empty audio file.");
  return { buffer: pcmToWav(pcm), duration: pcm.length / (ELEVENLABS_RATE * 2) };
}

/* --------------------------------------------------------------- project io */

const chapterStem = (chapter) => `${String(Number(chapter.index) + 1).padStart(2, "0")}-${slug(chapter.title)}`;
const clipFileName = (clip) => `clip-${String(Number(clip.index) + 1).padStart(3, "0")}.wav`;
const clipBaseName = (chapter, clip) => `${chapterStem(chapter)}-${String(Number(clip.index) + 1).padStart(3, "0")}`;
const clipMediaUrl = (project, chapter, clip) =>
  `/media/audio/${project.id}/${chapterStem(chapter)}/${clipFileName(clip)}`;
const clipExportUrl = (project, chapter, clip, format) =>
  `/api/audio/projects/${project.id}/chapters/${chapter.index}/clips/${clip.index}/audio/${format}`;
const chapterMediaUrl = (project, chapter) => (chapter.file ? `/media/audio/${project.id}/${chapter.file}` : null);

const clipStats = (chapter) => {
  const clips = chapter.clips || [];
  if (!clips.length) return { done: chapter.segmentsDone || 0, total: chapter.segmentCount || 0 };
  return { done: clips.filter((clip) => clip.status === "done").length, total: clips.length };
};

const progressOf = (chapters = []) => ({
  done: chapters.filter((chapter) => chapter.status === "done").length,
  total: chapters.length,
  segmentsDone: chapters.reduce((total, chapter) => total + clipStats(chapter).done, 0),
  segmentsTotal: chapters.reduce((total, chapter) => total + clipStats(chapter).total, 0),
});

const buildClips = (count) =>
  Array.from({ length: count }, (_, index) => ({
    index,
    status: "queued",
    error: "",
    file: null,
    bytes: 0,
    duration: 0,
    rev: 0,
    profileId: null,
    profileName: "",
    text: null,
    afterPauseMs: 0,
    startedAt: null,
  }));

// The words a clip actually narrates: the script edited in the studio if there
// is one, otherwise the passage the chapter splits into.
const clipScript = (project, chapter, clip) => {
  const edited = typeof clip.text === "string" ? clip.text.trim() : "";
  if (edited) return edited;
  return splitNarration(chapter.text, project.splitMode)[clip.index] || "";
};

const publicClip = (project, chapter, clip, text) => ({
  index: clip.index,
  text: text || "",
  status: clip.status,
  error: clip.error || "",
  duration: clip.duration || 0,
  bytes: clip.bytes || 0,
  rev: clip.rev || 0,
  hasAudio: Boolean(clip.file),
  // The previous take stays playable while a new one renders.
  url: clip.file ? `${clipMediaUrl(project, chapter, clip)}?v=${clip.rev || 0}` : null,
  mp3Url: clip.status === "done" && clip.file ? clipExportUrl(project, chapter, clip, "mp3") : null,
  // Line voice → chapter voice → the audiobook's main voice.
  profileId: clip.profileId || chapter.profileId || project.profileId,
  profileName: clip.profileName || chapter.profileName || project.profileName,
  afterPauseMs: Number(clip.afterPauseMs) || 0,
  startedAt: clip.startedAt || null,
});

const publicProject = (project, { withClips = false, withText = false } = {}) => ({
  id: project.id,
  title: project.title,
  bookId: project.bookId || null,
  profileId: project.profileId,
  profileName: project.profileName,
  language: project.language,
  engine: project.engine,
  modelSize: project.modelSize,
  instruct: project.instruct || "",
  splitMode: project.splitMode || "paragraph",
  status: project.status,
  createdAt: project.createdAt,
  updatedAt: project.updatedAt,
  progress: progressOf(project.chapters || []),
  totalChars: project.totalChars,
  chapters: (project.chapters || []).map((chapter) => {
    const { text, clips, ...rest } = chapter;
    const stats = clipStats(chapter);
    return {
      ...rest,
      url: chapter.file ? `${chapterMediaUrl(project, chapter)}?v=${chapter.rev || 0}` : null,
      chars: (text || "").length,
      segmentCount: stats.total,
      segmentsDone: stats.done,
      // Draft editing happens in the audiobook form, which needs the raw text.
      ...(withText ? { text: text || "" } : {}),
      ...(withClips
        ? {
            clips: (clips || []).map((clip) => publicClip(project, chapter, clip, clipScript(project, chapter, clip))),
          }
        : {}),
    };
  }),
});

export async function audioLibrary(token = "") {
  const projects = store.projects.map((project) => publicProject(project));
  const key = await elevenKeyFor(token);
  const eleven = await elevenVoices(key);

  let voicebox = {
    reachable: false,
    error: "",
    version: "",
    backend: "",
    gpu: "",
    modelLoaded: false,
    profiles: [],
    models: [],
  };

  try {
    const [health, profiles, models] = await Promise.all([
      vb("/health").then((res) => res.json()),
      vb("/profiles").then((res) => res.json()),
      vb("/models/status")
        .then((res) => res.json())
        .catch(() => ({ models: [] })),
    ]);
    voicebox = {
      reachable: true,
      error: "",
      version: health.version || "",
      backend: health.backend_type || "",
      gpu: health.gpu_type || "",
      modelLoaded: Boolean(health.model_loaded),
      profiles: (profiles || []).map((profile) => ({
        id: profile.id,
        name: profile.name,
        language: profile.language || "en",
        voiceType: profile.voice_type || "cloned",
        engine: profile.default_engine || profile.preset_engine || "qwen",
        generationCount: profile.generation_count || 0,
      })),
      models: (models.models || [])
        .filter((model) => model.downloaded)
        .map((model) => ({ name: model.display_name, loaded: Boolean(model.loaded) })),
    };
  } catch (err) {
    voicebox.error = err.message;
  }

  return {
    url: VOICEBOX_URL,
    reachable: voicebox.reachable,
    error: voicebox.error,
    version: voicebox.version,
    backend: voicebox.backend,
    gpu: voicebox.gpu,
    modelLoaded: voicebox.modelLoaded,
    // One list for the form: local Voicebox profiles and hosted ElevenLabs
    // voices, each carrying the engine that renders it.
    profiles: [...voicebox.profiles, ...eleven.voices],
    models: voicebox.models,
    elevenlabs: {
      configured: Boolean(key),
      voices: eleven.voices.length,
      error: eleven.error,
    },
    projects,
  };
}

const narrationText = (markdown) =>
  String(markdown || "")
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/[*_`~]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/* --------------------------------------------------------------- splitting */

const squeeze = (text) => String(text || "").replace(/\s+/g, " ").trim();

function sentencesOf(paragraph) {
  return (paragraph.match(/[^.!?…]+(?:[.!?…]+["'”’)\]]*|$)/g) || [paragraph]).map(squeeze).filter(Boolean);
}

// No passage goes to Voicebox above the size cap, even if a paragraph or a
// sentence has no punctuation to split on.
function cutToSize(text, max) {
  if (text.length <= max) return [text];
  const out = [];
  let current = "";
  for (let word of text.split(" ")) {
    while (word.length > max) {
      if (current) {
        out.push(current);
        current = "";
      }
      out.push(word.slice(0, max));
      word = word.slice(max);
    }
    if (!current) current = word;
    else if (current.length + word.length + 1 <= max) current += ` ${word}`;
    else {
      out.push(current);
      current = word;
    }
  }
  if (current) out.push(current);
  return out;
}

function packSentences(sentences, max) {
  const packed = [];
  let current = "";
  for (const sentence of sentences) {
    if (!current) current = sentence;
    else if (current.length + sentence.length + 1 <= max) current += ` ${sentence}`;
    else {
      packed.push(current);
      current = sentence;
    }
  }
  if (current) packed.push(current);
  return packed;
}

// Turns a chapter into the small passages that are sent to Voicebox one by one.
// "paragraph" keeps blank-line paragraph breaks (long paragraphs are split on
// sentences), "sentence" narrates one sentence at a time and "line" follows the
// author's hard line breaks.
export function splitNarration(text, mode = "paragraph") {
  const source = String(text || "").replace(/\r\n?/g, "\n");
  let units;
  if (mode === "line") {
    units = source.split(/\n+/).map(squeeze).filter(Boolean);
  } else if (mode === "sentence") {
    units = source.split(/\n\s*\n+/).flatMap((paragraph) => sentencesOf(squeeze(paragraph)));
  } else {
    units = source
      .split(/\n\s*\n+/)
      .map(squeeze)
      .filter(Boolean)
      .flatMap((paragraph) =>
        paragraph.length > MAX_SEGMENT_CHARS ? packSentences(sentencesOf(paragraph), MAX_SEGMENT_CHARS) : [paragraph]
      );
  }

  // A two-word passage makes for a poor inference call, so fold scraps into a
  // neighbouring passage instead of sending them alone.
  const segments = [];
  for (const unit of units.flatMap((text) => cutToSize(text, MAX_SEGMENT_CHARS))) {
    if (segments.length && unit.length < MIN_SEGMENT_CHARS) segments[segments.length - 1] += ` ${unit}`;
    else segments.push(unit);
  }
  if (segments.length > 1 && segments[0].length < MIN_SEGMENT_CHARS) {
    segments[1] = `${segments.shift()} ${segments[0]}`;
  }
  return segments.filter(Boolean);
}

// Splits a line on its [[pause:800]] markers. `parts` is what goes to Voicebox
// and `gaps[i]` is the silence in milliseconds after `parts[i]`, so the two
// arrays stay one shorter/taller than each other.
export function pauseScript(text) {
  const source = String(text || "");
  const parts = [];
  const gaps = [];
  let pending = 0;
  let cursor = 0;
  let match;
  PAUSE_TAG.lastIndex = 0;

  const push = (raw) => {
    const piece = squeeze(raw);
    if (!piece) return false;
    if (parts.length) gaps.push(pending);
    parts.push(piece);
    pending = 0;
    return true;
  };

  while ((match = PAUSE_TAG.exec(source))) {
    const ms = Math.max(0, Math.min(MAX_PAUSE_MS, Number(match[1]) || DEFAULT_PAUSE_MS));
    if (push(source.slice(cursor, match.index))) pending = ms;
    else if (gaps.length) gaps[gaps.length - 1] += ms;
    else pending += ms;
    cursor = match.index + match[0].length;
  }
  push(source.slice(cursor));
  return { parts, gaps };
}

export const stripPauseTags = (text) => String(text || "").replace(PAUSE_TAG, " ").replace(/\s+/g, " ").trim();

/* --------------------------------------------------------------------- wav */

function wavParts(buffer) {
  if (buffer.length < 44 || buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("Voicebox returned audio that is not a WAV file.");
  }
  let fmt = null;
  let data = null;
  let offset = 12;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const start = offset + 8;
    const end = Math.min(start + size, buffer.length);
    if (id === "fmt " && !fmt) fmt = buffer.subarray(start, end);
    else if (id === "data" && !data) data = buffer.subarray(start, end);
    offset = start + size + (size % 2);
  }
  if (!fmt || !data) throw new Error("Voicebox returned a WAV file without audio data.");
  return { fmt, data };
}

// Duration straight from the file, so a joined clip counts its pauses too.
function wavDuration(buffer) {
  const { fmt, data } = wavParts(buffer);
  const sampleRate = fmt.readUInt32LE(4) || 1;
  const blockAlign = fmt.readUInt16LE(12) || 1;
  return data.length / blockAlign / sampleRate;
}

// Stitches the per-passage WAVs back into one chapter file, with a short pause
// between passages. Nothing is re-encoded: the PCM data is concatenated as-is.
export function joinWavs(buffers, gapMs = SEGMENT_GAP_MS) {
  if (buffers.length === 1) return buffers[0];
  const parts = buffers.map(wavParts);
  const fmt = parts[0].fmt;
  for (const part of parts) {
    if (!part.fmt.equals(fmt)) {
      throw new Error("Voicebox returned passages in different audio formats, so they could not be joined.");
    }
  }
  const sampleRate = fmt.readUInt32LE(4);
  const blockAlign = fmt.readUInt16LE(12);
  // A gap is either one value for every boundary or one value per boundary,
  // which is how each clip's own "pause after" reaches the joined file.
  const gaps = Array.isArray(gapMs) ? gapMs : null;
  const chunks = [];
  parts.forEach((part, index) => {
    if (index) {
      const ms = gaps ? Number(gaps[index - 1]) || 0 : gapMs;
      if (ms > 0) chunks.push(Buffer.alloc(Math.round((sampleRate * ms) / 1000) * blockAlign));
    }
    chunks.push(part.data);
  });
  const data = Buffer.concat(chunks);
  const header = Buffer.alloc(12 + 8 + fmt.length + 8);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(header.length - 8 + data.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(fmt.length, 16);
  fmt.copy(header, 20);
  const dataHeader = 20 + fmt.length;
  header.write("data", dataHeader, "ascii");
  header.writeUInt32LE(data.length, dataHeader + 4);
  return Buffer.concat([header, data]);
}

export async function bookChapters(bookId) {
  const book = getBook(bookId);
  if (!book) throw fail(404, "Book not found.");
  const plan = Array.isArray(book.plan?.chapters) ? book.plan.chapters : [];
  const chapters = [];
  for (const chapter of plan) {
    const number = Number(chapter.number) || chapters.length + 1;
    try {
      const raw = await readBookFile(bookId, chapterFileName(number));
      const text = narrationText(raw);
      if (!text) continue;
      chapters.push({
        number,
        title: String(chapter.title || `Chapter ${number}`),
        text,
        words: text.split(/\s+/).filter(Boolean).length,
      });
    } catch {
      // Chapter not written yet — skip it rather than failing the whole book.
    }
  }
  return { id: book.id, title: book.title, author: book.author || "", chapters };
}

/* --------------------------------------------------------------- generation */

// The chapters a project stores: the form's title, the text and how many
// passages that text splits into.
function buildChapters(input, splitMode, status) {
  return (Array.isArray(input) ? input : [])
    .map((chapter, index) => {
      const text = String(chapter?.text || "").trim();
      return {
        index,
        title: String(chapter?.title || `Chapter ${index + 1}`).trim().slice(0, 160) || `Chapter ${index + 1}`,
        text,
        // A chapter may be given its own speaker; empty means it follows the
        // audiobook's main voice.
        profileId: String(chapter?.profileId || "").trim() || null,
        profileName: String(chapter?.profileName || "").slice(0, 120),
        segmentCount: splitNarration(text, splitMode).length,
        segmentsDone: 0,
        status,
      };
    })
    .filter((chapter) => chapter.text);
}

function checkChapters(chapters) {
  if (!chapters.length) throw fail(400, "Add some text to narrate.");
  if (chapters.length > MAX_CHAPTERS) throw fail(400, `Keep audiobooks to ${MAX_CHAPTERS} chapters or fewer.`);
  const tooLong = chapters.find((chapter) => chapter.text.length > MAX_CHAPTER_CHARS);
  if (tooLong) throw fail(400, `"${tooLong.title}" is longer than ${MAX_CHAPTER_CHARS.toLocaleString()} characters.`);
}

// A draft is saved before anything is narrated: the chapters and settings live
// in data/audio.json, so they survive a reload or a trip to the studio, and
// rendering only starts later when the user presses Generate.
export async function createAudiobook(body = {}, token = "") {
  const draft = body.draft === true;
  const profileId = String(body.profileId || "").trim();
  // A draft can be written with Voicebox closed, so the voice may be chosen later.
  if (!profileId && !draft) throw fail(400, "Choose a voice profile.");
  const title = String(body.title || "").trim().slice(0, 160) || "Untitled audiobook";

  const splitMode = SPLIT_MODES.has(String(body.splitMode || "")) ? String(body.splitMode) : "paragraph";
  const chapters = buildChapters(body.chapters, splitMode, draft ? "draft" : "queued");
  checkChapters(chapters);

  const engine = String(body.engine || "qwen");
  const key = engine === "elevenlabs" ? await elevenKeyFor(token) : "";
  if (!draft && engine === "elevenlabs" && !key) {
    throw fail(400, "Add an ElevenLabs key on your TryTools dashboard before generating.");
  }
  const project = {
    id: randomUUID(),
    title,
    bookId: body.bookId ? String(body.bookId) : null,
    profileId,
    profileName: String(body.profileName || "").slice(0, 120),
    language: String(body.language || "en"),
    engine,
    modelSize: ["qwen", "qwen_custom_voice"].includes(engine) ? String(body.modelSize || "1.7B") : null,
    instruct: String(body.instruct || "").slice(0, 500),
    splitMode,
    status: draft ? "draft" : "generating",
    createdAt: now(),
    updatedAt: now(),
    progress: progressOf(chapters),
    totalChars: chapters.reduce((total, chapter) => total + chapter.text.length, 0),
    chapters,
  };

  store.projects.unshift(project);
  await persist();
  if (!draft) {
    runProject(project, key).catch(async (err) => {
      project.status = "failed";
      project.error = err.message;
      project.updatedAt = now();
      await persist();
    });
  }
  return publicProject(project, { withClips: true, withText: true });
}

// Rewrites a saved draft — chapters added, text edited, voice changed. Only
// drafts are editable: once rendering starts the chapter belongs to the studio's
// per-line takes.
export async function updateAudiobook(projectId, body = {}) {
  const project = store.projects.find((item) => item.id === projectId);
  if (!project) throw fail(404, "Audiobook not found.");
  if (project.status !== "draft") {
    throw fail(409, "This audiobook has already been rendered. Start a new draft to change its chapters.");
  }

  const splitMode = SPLIT_MODES.has(String(body.splitMode || ""))
    ? String(body.splitMode)
    : project.splitMode || "paragraph";
  const chapters = buildChapters(body.chapters, splitMode, "draft");
  checkChapters(chapters);

  const engine = String(body.engine || project.engine || "qwen");
  project.title = String(body.title || "").trim().slice(0, 160) || project.title;
  if (body.bookId !== undefined) project.bookId = body.bookId ? String(body.bookId) : null;
  project.profileId = String(body.profileId || "").trim();
  project.profileName = String(body.profileName || "").slice(0, 120);
  project.language = String(body.language || project.language || "en");
  project.engine = engine;
  project.modelSize = ["qwen", "qwen_custom_voice"].includes(engine) ? String(body.modelSize || "1.7B") : null;
  project.instruct = String(body.instruct || "").slice(0, 500);
  project.splitMode = splitMode;
  project.chapters = chapters;
  project.totalChars = chapters.reduce((total, chapter) => total + chapter.text.length, 0);
  project.progress = progressOf(chapters);
  project.updatedAt = now();
  await persist();
  return publicProject(project, { withClips: true, withText: true });
}

// Turns a saved draft into a render job.
export async function startAudiobook(projectId, token = "") {
  const project = store.projects.find((item) => item.id === projectId);
  if (!project) throw fail(404, "Audiobook not found.");
  if (project.status === "generating" || projectBusy(project)) throw fail(409, "This audiobook is already rendering.");
  if (project.status !== "draft") {
    throw fail(409, "This audiobook has already been rendered. Re-render clips in the studio instead.");
  }
  if (!project.profileId) throw fail(400, "Choose a voice profile before generating.");
  if (!(project.chapters || []).some((chapter) => chapter.text)) throw fail(400, "Add some text to narrate.");

  const key = project.engine === "elevenlabs" ? await elevenKeyFor(token) : "";
  if (project.engine === "elevenlabs" && !key) {
    throw fail(400, "Add an ElevenLabs key on your TryTools dashboard before generating.");
  }

  for (const chapter of project.chapters) {
    chapter.status = "queued";
    chapter.segmentsDone = 0;
    chapter.error = "";
    chapter.clips = buildClips(splitNarration(chapter.text, project.splitMode).length);
  }
  project.status = "generating";
  project.error = "";
  project.progress = progressOf(project.chapters);
  project.updatedAt = now();
  await persist();

  runProject(project, key).catch(async (err) => {
    project.status = "failed";
    project.error = err.message;
    project.updatedAt = now();
    await persist();
  });
  return publicProject(project, { withClips: true, withText: true });
}

// Who narrates a passage: the line's own speaker if it was chosen in the studio,
// otherwise the chapter's speaker, otherwise the audiobook's main voice.
const voiceOf = (project, chapter, clip) => ({
  profileId: clip.profileId || chapter.profileId || project.profileId,
  profileName: clip.profileName || chapter.profileName || project.profileName,
  language: project.language,
  engine: project.engine,
  modelSize: project.modelSize,
  instruct: project.instruct,
});

// One Voicebox job for one small passage. Retried once so a single hiccup does
// not throw away the passages already rendered for the chapter.
async function synthesizeSegment(voice, text, key, cancelled = () => false) {
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (cancelled()) break;
    try {
      return await requestSegment(voice, text, key);
    } catch (err) {
      lastError = err;
      await sleep(1500);
    }
  }
  throw lastError || new Error("Voicebox could not narrate this passage.");
}

async function requestSegment(voice, text, key) {
  if (voice.engine === "elevenlabs") return elevenSegment(voice, text, key);

  const payload = {
    profile_id: voice.profileId,
    text,
    language: voice.language,
    normalize: true,
    max_chunk_chars: Math.max(200, Math.min(MAX_SEGMENT_CHARS, text.length)),
    crossfade_ms: 80,
  };
  if (voice.engine) payload.engine = voice.engine;
  if (voice.modelSize) payload.model_size = voice.modelSize;
  if (voice.instruct) payload.instruct = voice.instruct;

  const created = await vb("/generate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    timeout: 60000,
  }).then((res) => res.json());

  const generationId = created.id;

  // GET /history/{id} does not return the status field (it defaults to
  // "completed" in Voicebox's response model), so poll the list endpoint,
  // which carries the real status and duration.
  let final = null;
  const started = Date.now();
  while (Date.now() - started < SEGMENT_WAIT_MS) {
    await sleep(POLL_MS);
    const history = await vb("/history?limit=50").then((res) => res.json());
    const generation = (history.items || []).find((item) => item.id === generationId);
    if (!generation) continue;
    if (generation.status === "completed" || generation.status === "failed") {
      final = generation;
      break;
    }
  }
  if (!final) throw new Error("Voicebox did not finish this passage in time.");
  if (final.status !== "completed") throw new Error(final.error || "Voicebox failed to generate this passage.");

  const audioRes = await vb(`/audio/${generationId}`, { timeout: 120000 });
  const buffer = Buffer.from(await audioRes.arrayBuffer());
  if (!buffer.length) throw new Error("Voicebox returned an empty audio file.");
  return { buffer, duration: Number(final.duration) || 0 };
}

// Renders one clip and writes it to its own WAV file, leaving the chapter file
// alone so the caller can decide when to re-assemble it. Pause markers are
// rendered as silence, so a line with [[pause:900]] is two Voicebox jobs.
async function renderClipInto(project, chapter, clip, text, key = "") {
  try {
    const voice = voiceOf(project, chapter, clip);
    const { parts, gaps } = pauseScript(text);
    const pieces = [];
    for (const part of parts.length ? parts : [text]) {
      if (project.deleted) return false;
      pieces.push(await synthesizeSegment(voice, part, key, () => project.deleted));
    }
    if (project.deleted) return false;
    const buffer = pieces.length === 1 ? pieces[0].buffer : joinWavs(pieces.map((piece) => piece.buffer), gaps);

    const dir = path.join(AUDIO_DIR, project.id, chapterStem(chapter));
    const file = clipFileName(clip);
    await writeAtomic(path.join(dir, file), buffer);

    clip.file = file;
    clip.bytes = buffer.length;
    clip.duration = Number(wavDuration(buffer).toFixed(2));
    clip.profileId = voice.profileId;
    clip.profileName = voice.profileName || project.profileName;
    clip.rev = Date.now();
    clip.status = "done";
    clip.error = "";
    clip.startedAt = null;
  } catch (err) {
    clip.status = "error";
    clip.error = err.message;
    clip.startedAt = null;
  }
  project.progress = progressOf(project.chapters);
  project.updatedAt = now();
  await persist();
  return clip.status === "done";
}

// A take is rewritten in place, so write beside it and rename: a player that is
// streaming the old file never sees a half-written one.
async function writeAtomic(target, buffer) {
  await fs.mkdir(path.dirname(target), { recursive: true });
  const temp = `${target}.${randomUUID().slice(0, 8)}.part`;
  await fs.writeFile(temp, buffer);
  await fs.rename(temp, target);
}

// Rebuilds the chapter WAV (and its duration) from the clip files that exist,
// using each clip's own pause after it as the silence before the next one.
async function assembleChapter(project, chapter) {
  const clips = chapter.clips || [];
  const done = clips.filter((clip) => clip.status === "done" && clip.file);
  chapter.rev = Date.now();

  if (!done.length) {
    chapter.file = null;
    chapter.bytes = 0;
    chapter.duration = 0;
    chapter.status = clips.some((clip) => clip.status === "error") ? "error" : "queued";
    return;
  }

  const buffers = [];
  for (const clip of done) {
    buffers.push(await fs.readFile(path.join(AUDIO_DIR, project.id, chapterStem(chapter), clip.file)));
  }
  const gaps = done.map((clip) => (Number(clip.afterPauseMs) > 0 ? Number(clip.afterPauseMs) : SEGMENT_GAP_MS));
  const buffer = joinWavs(buffers, gaps);
  const file = `${chapterStem(chapter)}.wav`;
  await writeAtomic(path.join(AUDIO_DIR, project.id, file), buffer);

  chapter.file = file;
  chapter.bytes = buffer.length;
  chapter.duration = Number(wavDuration(buffer).toFixed(2));
  chapter.status = done.length === clips.length ? "done" : "partial";
  chapter.error = done.length === clips.length ? "" : `${clips.length - done.length} passage(s) still missing.`;
}

const settleProject = (project) => {
  const done = progressOf(project.chapters).done;
  project.status = done === project.chapters.length ? "done" : done ? "partial" : "failed";
};

// An edit (deleting a take, changing a gap) is not a failure: the project is
// only ever finished or partly finished afterwards.
const settleEdited = (project) => {
  const stats = progressOf(project.chapters);
  project.status = stats.done === stats.total && stats.total ? "done" : "partial";
};

const projectBusy = (project) =>
  project.status === "generating" ||
  (project.chapters || []).some(
    (chapter) => chapter.status === "generating" || (chapter.clips || []).some((clip) => clip.status === "generating")
  );

async function runProject(project, key = "") {
  for (const chapter of project.chapters) {
    if (project.deleted) return;
    const segments = splitNarration(chapter.text, project.splitMode);
    if (!chapter.clips || chapter.clips.length !== segments.length) chapter.clips = buildClips(segments.length);

    chapter.status = "generating";
    chapter.error = "";
    chapter.segmentCount = segments.length;
    project.updatedAt = now();
    await persist();

    for (const clip of chapter.clips) {
      if (project.deleted) return;
      const text = segments[clip.index] || "";
      if (!text) {
        clip.status = "error";
        clip.error = "Empty passage.";
        continue;
      }
      clip.status = "generating";
      clip.error = "";
      clip.startedAt = now();
      await persist();
      await renderClipInto(project, chapter, clip, text, key);
    }

    if (project.deleted) return;
    await assembleChapter(project, chapter);
    project.progress = progressOf(project.chapters);
    project.updatedAt = now();
    await persist();
  }

  if (project.deleted) return;
  settleProject(project);
  project.updatedAt = now();
  await persist();
}

/* ------------------------------------------------------------------- studio */

export function getAudiobook(projectId) {
  const project = store.projects.find((item) => item.id === projectId);
  if (!project) throw fail(404, "Audiobook not found.");
  return publicProject(project, { withClips: true, withText: true });
}

// Re-renders a single clip, optionally with a different voice, then re-assembles
// the chapter WAV so the whole chapter reflects the new take.
export async function regenerateClip(projectId, chapterIndex, clipIndex, body = {}, token = "") {
  const project = store.projects.find((item) => item.id === projectId);
  if (!project) throw fail(404, "Audiobook not found.");
  if (project.status === "generating") throw fail(409, "Wait for the first pass to finish before re-rendering clips.");

  const chapter = (project.chapters || [])[Number(chapterIndex)];
  if (!chapter) throw fail(404, "Chapter not found.");
  // Chapters rendered before per-clip files existed only have one joined WAV;
  // rebuilding that chapter from a single clip would lose the rest of it.
  if (!Array.isArray(chapter.clips) || !chapter.clips.length) {
    throw fail(
      409,
      chapter.file
        ? "This chapter was rendered as a single file. Start a new audiobook to edit clips individually."
        : "This chapter has not been rendered yet."
    );
  }
  const segments = splitNarration(chapter.text, project.splitMode);
  if (chapter.clips.length !== segments.length) chapter.clips = buildClips(segments.length);

  const clip = chapter.clips[Number(clipIndex)];
  if (!clip) throw fail(404, "Clip not found.");
  if (clip.status === "generating") throw fail(409, "That clip is already rendering.");

  // Rewriting the line in the studio stores the new script on the clip; text
  // that matches the chapter's own passage is not duplicated.
  if (typeof body.text === "string") {
    const derived = segments[clip.index] || "";
    const next = String(body.text).trim().slice(0, MAX_SCRIPT_CHARS);
    clip.text = next && next !== derived ? next : null;
  }
  const text = clipScript(project, chapter, clip);
  if (!stripPauseTags(text)) throw fail(400, "That clip has no text to narrate.");
  const key = project.engine === "elevenlabs" ? await elevenKeyFor(token) : "";

  const profileId = String(body.profileId || clip.profileId || chapter.profileId || project.profileId);
  const known = [
    { id: project.profileId, name: project.profileName },
    { id: chapter.profileId, name: chapter.profileName },
    { id: clip.profileId, name: clip.profileName },
  ];
  const profileName = String(
    body.profileName || known.find((voice) => voice.id && voice.id === profileId)?.name || ""
  ).slice(0, 120);
  clip.profileId = profileId;
  clip.profileName = profileName;
  clip.status = "generating";
  clip.error = "";
  clip.startedAt = now();
  project.updatedAt = now();
  await persist();

  enqueue(async () => {
    if (project.deleted) return;
    const ok = await renderClipInto(project, chapter, clip, text, key);
    if (!ok || project.deleted) return;
    await assembleChapter(project, chapter);
    project.progress = progressOf(project.chapters);
    settleEdited(project);
    project.updatedAt = now();
    await persist();
  }).catch(async (err) => {
    clip.status = "error";
    clip.error = err.message;
    await persist();
  });

  return publicProject(project, { withClips: true });
}

// Drops one take: its WAV goes, the line stays in the studio as "No take" and
// the chapter is re-joined from the takes that are left.
export async function deleteClip(projectId, chapterIndex, clipIndex) {
  const project = store.projects.find((item) => item.id === projectId);
  if (!project) throw fail(404, "Audiobook not found.");
  if (projectBusy(project)) throw fail(409, "Wait for the render in progress to finish first.");

  const chapter = (project.chapters || [])[Number(chapterIndex)];
  if (!chapter) throw fail(404, "Chapter not found.");
  if (!Array.isArray(chapter.clips) || !chapter.clips.length) {
    throw fail(409, "This chapter has no per-clip takes to delete.");
  }
  const clip = chapter.clips[Number(clipIndex)];
  if (!clip) throw fail(404, "Clip not found.");
  if (!clip.file) throw fail(400, "That clip has no take to delete.");

  await fs.rm(path.join(AUDIO_DIR, project.id, chapterStem(chapter), clip.file), { force: true }).catch(() => {});
  clip.file = null;
  clip.bytes = 0;
  clip.duration = 0;
  clip.status = "empty";
  clip.error = "";
  clip.rev = Date.now();
  clip.startedAt = null;

  await assembleChapter(project, chapter);
  project.progress = progressOf(project.chapters);
  settleEdited(project);
  project.updatedAt = now();
  await persist();
  return publicProject(project, { withClips: true });
}

// The silence after a clip, used when the chapter is joined. Changing it does
// not re-render anything.
export async function setClipPause(projectId, chapterIndex, clipIndex, body = {}) {
  const project = store.projects.find((item) => item.id === projectId);
  if (!project) throw fail(404, "Audiobook not found.");
  if (projectBusy(project)) throw fail(409, "Wait for the render in progress to finish first.");

  const chapter = (project.chapters || [])[Number(chapterIndex)];
  if (!chapter) throw fail(404, "Chapter not found.");
  const clip = (chapter.clips || [])[Number(clipIndex)];
  if (!clip) throw fail(404, "Clip not found.");

  const ms = Math.round(Number(body.afterPauseMs) || 0);
  clip.afterPauseMs = Math.max(0, Math.min(MAX_PAUSE_MS, ms));
  await assembleChapter(project, chapter);
  project.progress = progressOf(project.chapters);
  settleEdited(project);
  project.updatedAt = now();
  await persist();
  return publicProject(project, { withClips: true });
}

export async function clipAudio(projectId, chapterIndex, clipIndex, format = "wav") {
  const project = store.projects.find((item) => item.id === projectId);
  if (!project) throw fail(404, "Audiobook not found.");
  const chapter = (project.chapters || [])[Number(chapterIndex)];
  if (!chapter) throw fail(404, "Chapter not found.");
  const clip = (chapter.clips || [])[Number(clipIndex)];
  if (!clip || !clip.file || clip.status !== "done") throw fail(404, "That clip has not been rendered yet.");

  const wav = await fs
    .readFile(path.join(AUDIO_DIR, project.id, chapterStem(chapter), clip.file))
    .catch(() => {
      throw fail(404, "The clip file is missing from disk.");
    });
  const base = clipBaseName(chapter, clip);
  if (format === "wav") return { buffer: wav, contentType: "audio/wav", filename: `${base}.wav` };
  if (format === "mp3") return { buffer: wavToMp3(wav), contentType: "audio/mpeg", filename: `${base}.mp3` };
  throw fail(400, "Unsupported audio format. Use wav or mp3.");
}

export async function deleteAudiobook(projectId) {
  const index = store.projects.findIndex((item) => item.id === projectId);
  if (index === -1) throw fail(404, "Audiobook not found.");
  const [project] = store.projects.splice(index, 1);
  project.deleted = true;
  await persist();
  await fs.rm(path.join(AUDIO_DIR, project.id), { recursive: true, force: true });
  return true;
}

export async function audiobookZip(projectId) {
  const project = store.projects.find((item) => item.id === projectId);
  if (!project) throw fail(404, "Audiobook not found.");
  const dir = path.join(AUDIO_DIR, project.id);
  const folder = slug(project.title);
  const entries = [];
  const manifest = [];

  for (const chapter of project.chapters || []) {
    if (chapter.file) {
      try {
        entries.push({ name: `${folder}/${chapter.file}`, data: await fs.readFile(path.join(dir, chapter.file)) });
      } catch {
        // A deleted file should not fail the rest of the bundle.
      }
    }
    for (const clip of chapter.clips || []) {
      if (clip.status !== "done" || !clip.file) continue;
      try {
        entries.push({
          name: `${folder}/${chapterStem(chapter)}/${clip.file}`,
          data: await fs.readFile(path.join(dir, chapterStem(chapter), clip.file)),
        });
      } catch {
        // Same as above: keep the bundle going.
      }
    }
    manifest.push({
      title: chapter.title,
      file: chapter.file || null,
      duration: chapter.duration || 0,
      status: chapter.status,
      voice: chapter.profileName || project.profileName,
      clips: (chapter.clips || []).map((clip) => ({
        file: clip.file ? `${chapterStem(chapter)}/${clip.file}` : null,
        text: clipScript(project, chapter, clip),
        voice: clip.profileName || chapter.profileName || project.profileName,
        duration: clip.duration || 0,
        afterPauseMs: Number(clip.afterPauseMs) || 0,
        status: clip.status,
      })),
    });
  }

  entries.push({
    name: `${folder}/audiobook.json`,
    data: JSON.stringify(
      {
        title: project.title,
        voice: project.profileName,
        language: project.language,
        engine: project.engine,
        modelSize: project.modelSize,
        splitMode: project.splitMode,
        createdAt: project.createdAt,
        chapters: manifest,
      },
      null,
      2
    ),
  });
  return { zip: createZip(entries), name: folder };
}
