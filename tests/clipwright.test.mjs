/**
 * Checks for Clipwright Studio: templates, storyboard scenes, script parsing,
 * SRT, the short-clip finder, local clip plans and backup files.
 * Runs from the TypeScript source with `npm run test:clipwright`.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  ASPECTS,
  BLANK_TEMPLATE_ID,
  CLIP_TARGETS,
  DEFAULT_BRAND,
  MAX_CLIPS,
  MAX_PROJECTS,
  MAX_SCENES,
  PROJECTS_KEY,
  SCENE_KINDS,
  PREV_PROJECTS_KEY,
  RECORDING_SOURCES,
  SHORT_PLATFORMS,
  TEMPLATES_KEY,
  VIDEO_TEMPLATES,
  addLocalClip,
  addScene,
  allTemplates,
  backupText,
  buildDraft,
  buildShortProject,
  captionChunks,
  captionCues,
  captionsSrtFromClips,
  clipCaptionSrt,
  clipLength,
  clipsToText,
  countWords,
  customTemplatesText,
  createProject,
  cutsToCsv,
  cutsToText,
  duplicateScene,
  editScene,
  estimateSeconds,
  fillTokens,
  findClips,
  findClipsFromSentences,
  fitScenesToDuration,
  formatClock,
  formatTimecode,
  formatTimestamp,
  isLoopbackInputLabel,
  isShortPlatform,
  makeId,
  microphoneLabel,
  moveClip,
  moveScene,
  narrationText,
  isRecordingSource,
  parseBackup,
  parseBrand,
  parseCustomTemplates,
  parseProjectFile,
  parseProjects,
  parseScriptToScenes,
  parseSubtitles,
  recordingClipName,
  recordingSoundLabel,
  projectFileText,
  removeLocalClip,
  removeScene,
  sampleProject,
  sanitizeBrand,
  sanitizeClip,
  sanitizeProject,
  sceneKindLabel,
  sentencesFromScenes,
  sentencesFromSubtitles,
  sequenceSeconds,
  setClipCaption,
  setCustomTemplates,
  shotListText,
  splitSentences,
  srtFromScenes,
  templateById,
  templateFromScenes,
  templateSeconds,
  timedSentences,
  totalSeconds,
  transcriptFromSentences,
  trimCandidate,
  trimLocalClip,
  updateScene,
  formatMediaBytes,
  mediaKindFromType,
  STORAGE_RESERVE_BYTES,
  storagePercent,
  storageWarning,
  VOICE_MEDIA_ID,
} from "../src/lib/clipwright.ts";
import {
  MAX_CHROMA_TOLERANCE,
  MAX_CROP_EDGE,
  MAX_MARKERS,
  MAX_TRACK_NOTE,
  MAX_TEXT_OUTLINE,
  MIN_CHROMA_TOLERANCE,
  addKeyframe,
  addMarker,
  addMarkers,
  addTimelineClip,
  closeTimelineGaps,
  cutTimelineRanges,
  removeMarker,
  removeTimelineClips,
  rippleRemoveTimelineClips,
  setTimelineClipChroma,
  setTimelineClipCrop,
  setTimelineClipMask,
  setTimelineClipMirror,
  setTimelineClipSpeedCurve,
  setTimelineClipTextStyle,
  sourceOffsetAt,
  speedCurveFactor,
  speedCurveTotal,
  addTimelineTemplate,
  addTrack,
  applyKeyframePreset,
  audioFadeAt,
  bindTimelineToMedia,
  CLIP_LOOKS,
  CLIP_TRANSITIONS,
  createTimeline,
  detachAudioFromClip,
  DUCK_REDUCTION,
  duplicateTimelineClip,
  easeMix,
  pasteTimelineClip,
  effectAt,
  isVoiceClip,
  keyframedValue,
  keyframesFor,
  layersAt,
  MAX_AUDIO_FADE_SECONDS,
  MAX_TRANSITION_SECONDS,
  moveTimelineClip,
  moveTrack,
  previousAdjacentClip,
  removeKeyframe,
  removeTimelineClip,
  removeTrack,
  replaceTimelineClipSource,
  sanitizeTimeline,
  setKeyframeEase,
  setTimelineClipAudioTools,
  setTimelineClipEffect,
  setTimelineClipFade,
  setTimelineClipFx,
  setTimelineClipGrade,
  setTimelineClipLook,
  setTimelineClipShape,
  setTimelineClipSpeed,
  setTimelineClipTransform,
  setTimelineClipTransition,
  setTimelineClipVolume,
  snapCandidates,
  snapTime,
  splitTimelineClip,
  timelineClipEnd,
  timelineClipLength,
  timelineDuration,
  TIMELINE_TEMPLATES,
  transitionBlendAt,
  transitionLabel,
  transitionOutAt,
  trimTimelineClip,
  updateTrack,
} from "../src/lib/clipwright-timeline.ts";
import {
  activeLevel,
  detectBeats,
  encodeWav,
  findPauses,
  monoMix,
  normaliseGain,
  reverseChannels,
  waveformPeaks,
} from "../src/lib/clipwright-analysis.ts";
import {
  CAPTION_STYLE,
  addCaptionClips,
  cuesForClip,
  parseTranscriptResponse,
  splitLongSegments,
  transcriptClips,
  transcriptText,
} from "../src/lib/clipwright-captions.ts";
import {
  EXPORT_BITRATES,
  EXPORT_FORMATS,
  EXPORT_FRAME_RATES,
  EXPORT_MIME_CANDIDATES,
  MP4_MIME_CANDIDATES,
  WEBM_MIME_CANDIDATES,
  estimateExportBytes,
  exportBitrateById,
  exportFormatSupport,
  exportFrameRate,
  exportQualityById,
} from "../src/lib/clipwright-export.ts";

test("the studio ships eight original templates with valid beats", () => {
  assert.equal(VIDEO_TEMPLATES.length, 8);
  assert.equal(new Set(VIDEO_TEMPLATES.map((template) => template.id)).size, 8);
  for (const template of VIDEO_TEMPLATES) {
    assert.ok(template.name.length > 0);
    assert.ok(template.tagline.length > 0);
    assert.ok(template.beats.length >= 4 && template.beats.length <= 6, template.id);
    assert.ok(ASPECTS.some((aspect) => aspect.id === template.aspect));
    for (const beat of template.beats) {
      assert.ok(SCENE_KINDS.some((kind) => kind.id === beat.kind), `${template.id} beat kind`);
      assert.ok(beat.seconds >= 1);
      assert.ok(beat.narration.length > 0);
      assert.ok(beat.visual.length > 0);
    }
    const sum = template.beats.reduce((total, beat) => total + beat.seconds, 0);
    assert.equal(templateSeconds(template.id), sum);
  }
  assert.equal(templateSeconds("nope"), 0);
  assert.equal(templateById("demo")?.aspect, "16:9");
  assert.equal(SCENE_KINDS.length, 6);
  assert.equal(sceneKindLabel("cta"), "Call to action");
});

test("template tokens take your words and keep friendly defaults", () => {
  assert.equal(
    fillTokens("{brand} helps {audience} with {offer} for {topic}.", {
      brand: "Northstar",
      audience: "busy teams",
      offer: "fast reports",
      topic: "weekly updates",
    }),
    "Northstar helps busy teams with fast reports for weekly updates."
  );
  assert.equal(fillTokens("{brand}: {offer}"), "our team: a simpler way to get it done");
  assert.equal(fillTokens("plain text"), "plain text");
});

test("a template draft fills the beat list and gives each scene a unique id", () => {
  const draft = buildDraft(
    "demo",
    { brand: "Northstar", offer: "reports in one click", audience: "team leads", topic: "your weekly report" },
    "p1-d"
  );
  const template = templateById("demo");
  assert.equal(draft.length, template.beats.length);
  assert.deepEqual(
    draft.map((scene) => scene.id),
    template.beats.map((_, index) => `p1-d-s${index + 1}`)
  );
  assert.equal(draft[0].kind, "hook");
  assert.match(draft[0].narration, /your weekly report/);
  assert.match(draft[2].narration, /Northstar/);
  assert.match(draft[3].narration, /reports in one click/);
  assert.equal(draft[1].kind, "context");
  assert.deepEqual(buildDraft("unknown", {}), []);
});

test("createProject cleans fields and builds scenes from the template", () => {
  const project = createProject(
    {
      name: "  Spring launch  ",
      templateId: "launch",
      brief: "  a calmer inbox  ",
      audience: "founders",
      tone: "warm",
    },
    { id: "proj-1", now: 1700000000000, brand: { ...DEFAULT_BRAND, name: "Acme", offer: "fewer tabs" } }
  );
  assert.equal(project.id, "proj-1");
  assert.equal(project.name, "Spring launch");
  assert.equal(project.templateId, "launch");
  assert.equal(project.aspect, "9:16");
  assert.equal(project.createdAt, 1700000000000);
  assert.equal(project.updatedAt, 1700000000000);
  assert.equal(project.scenes.length, templateById("launch").beats.length);
  assert.match(project.scenes[0].narration, /Acme/);
  assert.match(project.scenes[1].narration, /a calmer inbox/);
  assert.match(project.scenes[2].narration, /fewer tabs/);
  assert.deepEqual(project.clips, []);

  const blank = createProject({ name: "Empty", templateId: BLANK_TEMPLATE_ID, aspect: "1:1" });
  assert.equal(blank.templateId, BLANK_TEMPLATE_ID);
  assert.equal(blank.aspect, "1:1");
  assert.deepEqual(blank.scenes, []);

  const fallback = createProject({ name: "No template", templateId: "bogus" });
  assert.equal(fallback.templateId, BLANK_TEMPLATE_ID);
  assert.equal(fallback.aspect, "9:16");
});

test("the starter project is ready for the studio workspaces", () => {
  const sample = sampleProject(1700000000000);
  assert.equal(sample.id, "proj-sample");
  assert.equal(sample.templateId, "demo");
  assert.equal(sample.aspect, "16:9");
  assert.ok(sample.scenes.length >= 4);
  assert.match(narrationText(sample.scenes), /Northstar/);
});

test("saved projects survive clean-up and bad entries are dropped", () => {
  assert.deepEqual(parseProjects(null), []);
  assert.deepEqual(parseProjects("not json"), []);
  assert.deepEqual(parseProjects("{}"), []);

  const raw = JSON.stringify([
    { name: "", scenes: [] },
    {
      id: "p1",
      name: "Valid project",
      aspect: "4:5",
      templateId: "listicle",
      scenes: [
        null,
        { id: "s1", kind: "hook", title: "Open", narration: "Hello there", seconds: 9999 },
        { title: "No id", kind: "mystery", seconds: "oops" },
      ],
      clips: [
        "bad",
        { id: "c1", name: "cut.mp4", duration: 8, inSec: 2, outSec: 6, size: 2048, type: "video/mp4" },
        { id: "c2", name: "short.mp4", duration: 4, inSec: 3.99, outSec: 4 },
      ],
    },
    ...Array.from({ length: 90 }, (_, index) => ({ name: `Extra ${index}` })),
  ]);
  const projects = parseProjects(raw);
  assert.equal(projects.length, MAX_PROJECTS);
  assert.equal(projects[0].id, "p1");
  assert.equal(projects[0].aspect, "4:5");
  assert.equal(projects[0].scenes.length, 2);
  assert.equal(projects[0].scenes[0].seconds, 300);
  assert.equal(projects[0].scenes[1].id, "p1-s2");
  assert.equal(projects[0].scenes[1].kind, "point");
  assert.equal(projects[0].clips.length, 2);
  assert.equal(projects[0].clips[0].inSec, 2);
  assert.equal(projects[0].clips[0].outSec, 6);
  assert.ok(projects[0].clips[1].outSec - projects[0].clips[1].inSec >= 0.1);

  const manyScenes = JSON.parse(
    JSON.stringify([
      {
        name: "Lots of scenes",
        scenes: Array.from({ length: 60 }, (_, index) => ({ title: `S${index}`, narration: "Line", seconds: 3 })),
      },
    ])
  );
  assert.equal(parseProjects(JSON.stringify(manyScenes))[0].scenes.length, MAX_SCENES);
});

test("scene edits clamp values and keep order", () => {
  const base = [];
  const first = addScene(base, { id: "s1", kind: "hook", title: "Open", narration: "Hello", seconds: 4 });
  assert.equal(first.length, 1);
  assert.equal(first[0].kind, "hook");

  const second = addScene(first, { id: "s2", kind: "point", title: "Point", seconds: 6 });
  const updated = updateScene(second, "s2", { seconds: 0, title: "  New   title  ", narration: "Line one\n\n\n\nLine two" });
  assert.equal(updated[1].seconds, 1);
  assert.equal(updated[1].title, "New title");
  assert.equal(updated[1].narration, "Line one\n\nLine two");
  assert.equal(updateScene(updated, "missing", { title: "Nope" })[1].title, "New title");

  const moved = moveScene(second, 0, 1);
  assert.deepEqual(
    moved.map((scene) => scene.id),
    ["s2", "s1"]
  );
  assert.deepEqual(
    moveScene(second, 0, -1).map((scene) => scene.id),
    ["s1", "s2"]
  );
  assert.deepEqual(
    moveScene(second, 1, 1).map((scene) => scene.id),
    ["s1", "s2"]
  );

  const duped = duplicateScene(second, "s1", "s1-copy");
  assert.deepEqual(
    duped.map((scene) => scene.id),
    ["s1", "s1-copy", "s2"]
  );
  assert.equal(duped[1].title, "Open");
  assert.deepEqual(
    removeScene(duped, "s1-copy").map((scene) => scene.id),
    ["s1", "s2"]
  );

  let capped = [];
  for (let index = 0; index < MAX_SCENES + 3; index += 1) capped = addScene(capped, { id: `x${index}` });
  assert.equal(capped.length, MAX_SCENES);
});

test("clocks, word counts and estimates are steady", () => {
  assert.equal(formatClock(0), "0:00");
  assert.equal(formatClock(65), "1:05");
  assert.equal(formatClock(3661), "1:01:01");
  assert.equal(formatTimecode(65.4), "1:05.4");
  assert.equal(formatTimecode(5), "0:05.0");
  assert.equal(formatTimestamp(75), "1:15");
  assert.equal(formatTimestamp(3725), "1:02:05");
  assert.equal(countWords("  three   small words "), 3);
  assert.equal(countWords(""), 0);
  assert.equal(estimateSeconds("", 150), 0);
  assert.equal(estimateSeconds(Array.from({ length: 150 }, () => "word").join(" "), 150), 60);
  assert.equal(estimateSeconds("short line", 150), 2);

  const scenes = [
    { id: "a", kind: "hook", title: "One", narration: "Hello there", onScreen: "Hi", visual: "Face", seconds: 4 },
    { id: "b", kind: "cta", title: "Two", narration: "Try it", onScreen: "", visual: "", seconds: 5 },
  ];
  assert.equal(totalSeconds(scenes), 9);
  assert.equal(narrationText(scenes), "Hello there\n\nTry it");
  assert.equal(narrationText([{ ...scenes[1], narration: "" }]), "");
  const sheet = shotListText(scenes);
  assert.match(sheet, /01 · HOOK · 0:00–0:04 · 4s · One/);
  assert.match(sheet, /Narration: Hello there/);
  assert.match(sheet, /On screen: Hi/);
  assert.match(sheet, /Visual: Face/);
  assert.match(sheet, /02 · CALL TO ACTION · 0:04–0:09 · 5s · Two/);
  assert.equal(shotListText([]), "");
});

test("SRT output uses scene timing and skips empty lines", () => {
  const srt = srtFromScenes([
    { id: "a", kind: "hook", title: "One", narration: "Hello", onScreen: "", visual: "", seconds: 4 },
    { id: "b", kind: "point", title: "Silent", narration: "", onScreen: "", visual: "", seconds: 3 },
    { id: "c", kind: "cta", title: "Three", narration: "World", onScreen: "", visual: "", seconds: 5 },
  ]);
  assert.equal(
    srt,
    "1\n00:00:00,000 --> 00:00:04,000\nHello\n\n2\n00:00:07,000 --> 00:00:12,000\nWorld"
  );
  assert.equal(srtFromScenes([]), "");
});

test("a pasted script becomes scenes by paragraph or by sentence pairs", () => {
  assert.deepEqual(parseScriptToScenes("   "), []);
  const paragraphs = parseScriptToScenes("First line here.\n\nSecond idea follows.\nIt has one more line.\n\nLast call to action.", { idPrefix: "p" });
  assert.equal(paragraphs.length, 3);
  assert.deepEqual(
    paragraphs.map((scene) => scene.kind),
    ["hook", "point", "cta"]
  );
  assert.equal(paragraphs[0].id, "p-s1");
  assert.equal(paragraphs[1].narration, "Second idea follows. It has one more line.");
  assert.ok(paragraphs.every((scene) => scene.seconds >= 2));
  assert.ok(paragraphs[0].title.length > 0);

  const sentences = parseScriptToScenes("One. Two. Three. Four. Five.", { idPrefix: "q" });
  assert.equal(sentences.length, 3);
  assert.equal(sentences[0].narration, "One. Two.");
  assert.equal(sentences[2].narration, "Five.");
  assert.equal(sentences[2].kind, "cta");

  assert.deepEqual(splitSentences("Hi there. How are you? Great!\nNew line."), [
    "Hi there.",
    "How are you?",
    "Great!",
    "New line.",
  ]);
});

test("timed sentences read 0:00 markers and estimate the rest by words", () => {
  const timed = timedSentences("0:12 Opening line here.\nSecond line follows.");
  assert.equal(timed.length, 2);
  assert.equal(timed[0].startSec, 12);
  assert.ok(timed[0].endSec > 12);
  assert.ok(Math.abs(timed[1].startSec - timed[0].endSec) < 0.01);
  assert.deepEqual(timedSentences(""), []);
});

test("the short-clip finder picks non-overlapping windows near the target", () => {
  const script = [
    "0:00 How do busy teams waste a whole afternoon on a weekly report?",
    "0:06 They copy numbers from five tabs into one slide.",
    "0:12 Then they rewrite the same update for three people.",
    "0:19 The fix is one simple template that fills itself.",
    "0:25 You open it, pick the week, and share the link.",
    "0:31 That is it. Try the template at the link below.",
  ].join("\n");
  assert.deepEqual(findClips("", 30), []);
  for (const target of CLIP_TARGETS) {
    const clips = findClips(script, target, { limit: 4 });
    assert.ok(clips.length >= 1, `target ${target}`);
    assert.ok(clips.length <= 4);
    for (let i = 0; i < clips.length; i += 1) {
      const clip = clips[i];
      assert.equal(clip.id, `clip-${i + 1}`);
      assert.ok(clip.seconds > 0);
      assert.ok(clip.seconds <= target * 1.35 + 0.5, `target ${target} got ${clip.seconds}`);
      assert.ok(clip.text.length > 0);
      assert.ok(clip.reasons.length >= 1);
      if (i > 0) assert.ok(clip.startIndex > clips[i - 1].endIndex, "clips must not overlap");
    }
  }
  const thirty = findClips(script, 30, { limit: 4 });
  assert.equal(thirty[0].startSec, 0);
  assert.match(thirty[0].hook, /weekly report\?$/);
  assert.ok(thirty[0].reasons.includes("Opens with a question"));
  assert.ok(thirty[0].reasons.includes("Ends with a call to action"));
  assert.ok(thirty[0].score >= 60);

  const noTimes = findClips("Stop doing this one thing. It wastes an hour every day. Try the simple fix at the link.", 15);
  assert.ok(noTimes.length >= 1);
  assert.ok(noTimes[0].reasons.some((reason) => reason.startsWith("Strong opening word")));

  const plan = clipsToText(thirty);
  assert.match(plan, /Clip 1 · 0:00–0:29 \(29s\)/);
  assert.match(plan, /Hook: How do busy teams/);
  assert.match(plan, /Text: /);
  assert.equal(clipsToText([]), "");
});

test("local clips are added, trimmed, moved and exported", () => {
  const base = addLocalClip([], { name: "intro.mp4", duration: 10, size: 2048, type: "video/mp4" }, "c1");
  assert.equal(base.length, 1);
  assert.equal(base[0].inSec, 0);
  assert.equal(base[0].outSec, 10);
  const withTwo = addLocalClip(base, { name: "talk, final.mp4", duration: 20.5, size: 1048576, type: "video/mp4" }, "c2");
  assert.equal(withTwo.length, 2);
  assert.equal(addLocalClip(withTwo, { name: "broken.mp4", duration: 0 }, "c3").length, 2);

  const trimmed = trimLocalClip(withTwo, "c1", { inSec: 2.5, outSec: 7.25 });
  assert.equal(trimmed[0].inSec, 2.5);
  assert.equal(trimmed[0].outSec, 7.25);
  assert.equal(clipLength(trimmed[0]), 4.75);

  const crossed = trimLocalClip(trimmed, "c1", { inSec: 9.5 });
  assert.ok(Math.round((crossed[0].outSec - crossed[0].inSec) * 100) >= 10, "in point cannot pass the out point");
  const low = trimLocalClip(crossed, "c1", { outSec: 0 });
  assert.ok(Math.round((low[0].outSec - low[0].inSec) * 100) >= 10, "out point cannot pass the in point");

  assert.equal(sequenceSeconds(withTwo), 30.5);
  const moved = moveClip(withTwo, 0, 1);
  assert.deepEqual(
    moved.map((clip) => clip.id),
    ["c2", "c1"]
  );
  assert.deepEqual(
    moveClip(withTwo, 1, 1).map((clip) => clip.id),
    ["c1", "c2"]
  );
  assert.deepEqual(
    removeLocalClip(withTwo, "c1").map((clip) => clip.id),
    ["c2"]
  );

  const csv = cutsToCsv(withTwo);
  assert.equal(
    csv,
    "Order,File,In,Out,Length\n1,intro.mp4,0:00.0,0:10.0,0:10.0\n2,\"talk, final.mp4\",0:00.0,0:20.5,0:20.5"
  );
  const text = cutsToText(withTwo);
  assert.match(text, /Cut list · 2 clips · total 0:30\.5/);
  assert.match(text, /1\. intro\.mp4 {2}0:00\.0–0:10\.0 {2}\(0:10\.0\)/);
  assert.equal(cutsToText([]), "");

  const bad = sanitizeClip({ name: "", duration: 5 }, 0);
  assert.equal(bad, null);
  let full = [];
  for (let index = 0; index < MAX_CLIPS + 2; index += 1) full = addLocalClip(full, { name: `clip-${index}.mp4`, duration: 3 }, `id-${index}`);
  assert.equal(full.length, MAX_CLIPS);
});

test("brand details and backups round-trip", () => {
  assert.deepEqual(parseBrand(null), DEFAULT_BRAND);
  assert.deepEqual(parseBrand("bad"), DEFAULT_BRAND);
  const brand = sanitizeBrand({ name: "  Northstar ", offer: " Fast reports ", audience: " Teams ", tone: " Warm ", accent: "#ABCDEF" });
  assert.equal(brand.name, "Northstar");
  assert.equal(brand.offer, "Fast reports");
  assert.equal(brand.accent, "#abcdef");
  assert.equal(sanitizeBrand({ accent: "red" }).accent, DEFAULT_BRAND.accent);

  const project = sampleProject(1700000000000);
  const json = backupText([project], brand);
  const parsed = parseBackup(json);
  assert.ok(parsed);
  assert.equal(parsed.projects.length, 1);
  assert.equal(parsed.projects[0].name, project.name);
  assert.equal(parsed.brand.name, "Northstar");
  assert.equal(parsed.brand.accent, "#abcdef");

  assert.equal(parseBackup(""), null);
  assert.equal(parseBackup("not json"), null);
  assert.equal(parseBackup(JSON.stringify({ app: "other", projects: [] })), null);
  assert.equal(parseBackup(JSON.stringify({ app: "clipwright-studio", projects: "no" })), null);
  const empty = parseBackup(JSON.stringify({ app: "clipwright-studio", version: 1, projects: [] }));
  assert.deepEqual(empty, { projects: [], brand: null });
});

test("keys and ids follow the project naming pattern", () => {
  assert.equal(PROJECTS_KEY, "clipwright-projects-v1");
  assert.match(makeId("proj"), /^proj-[a-z0-9]+-[a-z0-9]+$/);
  assert.notEqual(makeId("proj"), makeId("proj"));
});

test("subtitle files give cues and sentences with real times", () => {
  const srt = [
    "1",
    "00:00:01,500 --> 00:00:04,000",
    "<i>How do busy teams</i> waste an afternoon?",
    "",
    "2",
    "00:00:04,000 --> 00:00:08,000",
    "They copy numbers. Then they send it.",
  ].join("\n");
  const cues = parseSubtitles(srt);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].startSec, 1.5);
  assert.equal(cues[0].endSec, 4);
  assert.equal(cues[0].text, "How do busy teams waste an afternoon?");
  const sentences = sentencesFromSubtitles(cues);
  assert.equal(sentences.length, 3);
  assert.equal(sentences[0].startSec, 1.5);
  assert.equal(sentences[0].endSec, 4);
  assert.equal(sentences[1].startSec, 4);
  assert.equal(sentences[2].endSec, 8);
  assert.ok(sentences[2].startSec > sentences[1].startSec);
  assert.equal(
    transcriptFromSentences(sentences),
    "How do busy teams waste an afternoon?\nThey copy numbers.\nThen they send it."
  );

  const vtt =
    "WEBVTT\n\nNOTE a comment\n\n00:00:02.000 --> 00:00:05.500 align:start\nUse &amp; share\n\n01:02:03.000 --> 01:02:05.000\nOne hour in";
  const vttCues = parseSubtitles(vtt);
  assert.equal(vttCues.length, 2);
  assert.equal(vttCues[0].text, "Use & share");
  assert.equal(vttCues[0].endSec, 5.5);
  assert.equal(vttCues[1].startSec, 3723);
  assert.equal(parseSubtitles("not a subtitle").length, 0);
  assert.equal(parseSubtitles("1\n00:00:05,000 --> 00:00:04,000\nBackwards").length, 0);
  assert.deepEqual(sentencesFromSubtitles([]), []);
});

test("scene sentences use real scene times and the finder works on them", () => {
  const scenes = [
    { id: "a", kind: "hook", title: "One", narration: "First line here. Second line here.", onScreen: "", visual: "", seconds: 10 },
    { id: "b", kind: "cta", title: "Two", narration: "", onScreen: "", visual: "", seconds: 5 },
    { id: "c", kind: "cta", title: "Three", narration: "Try the simple fix at the link.", onScreen: "", visual: "", seconds: 10 },
  ];
  const sentences = sentencesFromScenes(scenes);
  assert.equal(sentences.length, 3);
  assert.equal(sentences[0].startSec, 0);
  assert.ok(sentences[1].endSec <= 10);
  assert.equal(sentences[2].startSec, 15);
  assert.equal(sentences[2].endSec, 25);
  const found = findClipsFromSentences(sentences, 30, { limit: 2 });
  assert.ok(found.length >= 1);
  assert.equal(found[0].startSec, 0);
  assert.equal(found[0].endSec, 25);
  assert.deepEqual(findClipsFromSentences([], 30), []);
});

test("a suggested clip can be trimmed to another start or end line", () => {
  const lines = [
    "0:00 How do teams waste an afternoon?",
    "0:05 They copy numbers from five tabs.",
    "0:10 The fix is one simple template.",
    "0:15 You open it and share the link.",
  ].join("\n");
  const sentences = timedSentences(lines);
  const found = findClips(lines, 30, { limit: 1 })[0];
  const trimmed = trimCandidate(found, sentences, 1, 2, 30);
  assert.equal(trimmed.id, found.id);
  assert.equal(trimmed.startIndex, 1);
  assert.equal(trimmed.endIndex, 2);
  assert.equal(trimmed.hook, "They copy numbers from five tabs.");
  assert.ok(trimmed.seconds < found.seconds);
  assert.ok(!trimmed.reasons.includes("Opens with a question"));
  const swapped = trimCandidate(found, sentences, 3, 1, 30);
  assert.ok(swapped.startIndex <= swapped.endIndex);
  assert.equal(trimCandidate(found, [], 1, 2), found);
});

test("captions split into short chunks and export as SRT", () => {
  assert.deepEqual(captionChunks("One two three four five"), ["One two three four", "five"]);
  assert.deepEqual(captionChunks(""), []);
  const cues = captionCues("One two three four five six seven eight", 2, 4);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].startSec, 2);
  assert.ok(Math.abs(cues[1].endSec - 4) < 0.001);
  const clipA = { id: "c1", name: "a.mp4", caption: "Try it today with us", duration: 6, inSec: 1, outSec: 3, size: 10, type: "video/mp4" };
  const clipB = { id: "c2", name: "b.mp4", caption: "", duration: 4, inSec: 0, outSec: 2, size: 10, type: "video/mp4" };
  const single = clipCaptionSrt(clipA);
  assert.ok(single.startsWith("1\n00:00:00,000 --> 00:00:01,000\nTry it today with"));
  assert.ok(single.includes("2\n00:00:01,000 --> 00:00:02,000\nus"));
  const joined = captionsSrtFromClips([clipA, clipB]);
  assert.ok(joined.includes("00:00:00,000 --> 00:00:01,000"));
  assert.ok(!joined.includes("Clip"));
  assert.equal(captionsSrtFromClips([clipB]), "");
  assert.equal(clipCaptionSrt({ caption: "", inSec: 0, outSec: 5 }), "");
  const typed = setClipCaption([clipA], "c1", "Hello ");
  assert.equal(typed[0].caption, "Hello ");
  const saved = sanitizeClip({ ...clipA, caption: "  Try it today with us  " }, 0);
  assert.equal(saved.caption, "Try it today with us");
  assert.equal(sanitizeClip({ ...clipA, caption: undefined }, 0).caption, "");
});

test("scene times can be fitted to a voice recording", () => {
  const make = (id, seconds) => ({ id, kind: "point", title: id, narration: "Line", onScreen: "", visual: "", seconds });
  const scenes = [make("a", 4), make("b", 6), make("c", 10)];
  const fitted = fitScenesToDuration(scenes, 40);
  assert.equal(fitted.reduce((sum, item) => sum + item.seconds, 0), 40);
  assert.ok(fitted.every((item) => item.seconds >= 1));
  assert.ok(fitted[2].seconds > fitted[0].seconds);
  assert.equal(fitScenesToDuration(scenes, 0).map((item) => item.seconds).join(), "4,6,10");
  assert.equal(fitScenesToDuration(scenes, Number.NaN).map((item) => item.seconds).join(), "4,6,10");
  assert.deepEqual(fitScenesToDuration(scenes, 2).map((item) => item.seconds), [1, 1, 1]);
  assert.deepEqual(fitScenesToDuration([], 30), []);
  assert.equal(scenes[0].seconds, 4);
});

test("a storyboard can be saved as a user template and used again", () => {
  setCustomTemplates([]);
  const scenes = [
    { id: "s1", kind: "hook", title: "Open", narration: "Hi {topic}", onScreen: "Hi", visual: "Face", seconds: 4 },
    { id: "s2", kind: "cta", title: "Close", narration: "Try {brand}", onScreen: "", visual: "", seconds: 6 },
  ];
  assert.equal(templateFromScenes([], { name: "Empty" }), null);
  assert.equal(templateFromScenes(scenes, { name: "   " }), null);
  const template = templateFromScenes(scenes, { name: "  My format  ", aspect: "4:5", id: "custom-1" });
  assert.equal(template.name, "My format");
  assert.equal(template.aspect, "4:5");
  assert.equal(template.beats.length, 2);
  assert.equal(template.beats[0].kind, "hook");
  assert.equal(template.beats[1].seconds, 6);

  const parsed = parseCustomTemplates(
    JSON.stringify([
      template,
      { name: "" },
      { name: "Broken", beats: [] },
      { name: "Clash", id: "demo", beats: [{ kind: "x", seconds: 9999, narration: "N" }] },
    ])
  );
  assert.equal(parsed.length, 2);
  assert.ok(parsed[1].id.startsWith("custom-2-"));
  assert.equal(parsed[1].beats[0].seconds, 300);
  assert.equal(parseCustomTemplates("nope").length, 0);
  assert.equal(parseCustomTemplates(null).length, 0);

  setCustomTemplates(parsed);
  assert.equal(allTemplates().length, VIDEO_TEMPLATES.length + 2);
  assert.equal(templateById("custom-1")?.name, "My format");
  assert.equal(templateById("demo")?.name, "Product demo");
  const draft = buildDraft("custom-1", { topic: "a calmer inbox", brand: "Acme" }, "x");
  assert.equal(draft.length, 2);
  assert.equal(draft[0].narration, "Hi a calmer inbox");
  assert.equal(draft[1].narration, "Try Acme");
  assert.equal(parseCustomTemplates(customTemplatesText(parsed)).length, 2);
  setCustomTemplates([]);
  assert.equal(templateById("custom-1"), null);
  assert.equal(allTemplates().length, VIDEO_TEMPLATES.length);
});

test("one project can be exported and imported without a full backup", () => {
  const project = sampleProject(1700000000000);
  const json = projectFileText(project);
  const parsed = parseProjectFile(json);
  assert.ok(parsed);
  assert.equal(parsed.name, project.name);
  assert.equal(parsed.scenes.length, project.scenes.length);
  assert.equal(JSON.parse(json).kind, "project");
  assert.equal(parseProjectFile(backupText([project], DEFAULT_BRAND)), null);
  assert.equal(parseProjectFile(JSON.stringify({ app: "clipwright-studio", project: { name: "" } })), null);
  assert.equal(parseProjectFile("bad"), null);
  assert.equal(PREV_PROJECTS_KEY, "clipwright-projects-prev-v1");
  assert.equal(TEMPLATES_KEY, "clipwright-templates-v1");
});

test("live typing keeps trailing spaces until the next word", () => {
  const base = [{ id: "s1", kind: "point", title: "Start", narration: "Hello", onScreen: "Hi", visual: "Shot", seconds: 5 }];
  const typed = editScene(base, "s1", { narration: "Hello ", title: "Start ", onScreen: "Hi ", visual: "Shot\n", seconds: 0 });
  assert.equal(typed[0].narration, "Hello ");
  assert.equal(typed[0].title, "Start ");
  assert.equal(typed[0].onScreen, "Hi ");
  assert.equal(typed[0].visual, "Shot\n");
  assert.equal(typed[0].seconds, 1);
  assert.equal(updateScene(base, "s1", { narration: "Hello " })[0].narration, "Hello");
  assert.equal(editScene(base, "missing", { title: "Nope" })[0].title, "Start");
});

test("captions, subtitles and scenes keep other languages and scripts intact", () => {
  const spanish = "Cómo crear informes semanales en un solo clic";
  assert.deepEqual(captionChunks(spanish, 4), ["Cómo crear informes semanales", "en un solo clic"]);
  const srt = clipCaptionSrt({ caption: spanish, inSec: 0, outSec: 4 });
  assert.ok(srt.includes("Cómo crear informes semanales"));
  assert.ok(srt.includes("en un solo clic"));
  assert.equal(srt.split("-->").length - 1, 2);
  const japanese = "週次レポートをワンクリックで作る方法";
  assert.equal(captionChunks(japanese).join(""), japanese);
  const scenes = [{ id: "s", kind: "hook", title: "タイトル", narration: japanese, onScreen: spanish, visual: "", seconds: 3 }];
  assert.ok(srtFromScenes(scenes).includes(japanese));
  const cleaned = sanitizeClip({ id: "c", name: "clip.mp4", caption: `  ${spanish}  `, duration: 5, inSec: 0, outSec: 5 }, 0);
  assert.equal(cleaned.caption, spanish);
  const cues = parseSubtitles(`1\n00:00:00,000 --> 00:00:03,000\n${spanish}`);
  assert.equal(cues[0].text, spanish);
  assert.equal(sentencesFromSubtitles(cues)[0].text, spanish);
  const project = sanitizeProject({ id: "p", name: "Informe semanal 日本語", scenes: [{ id: "s1", kind: "hook", narration: spanish, seconds: 4 }] }, 0);
  assert.equal(project.name, "Informe semanal 日本語");
  assert.equal(project.scenes[0].narration, spanish);
});

test("recordings from camera, screen or both get numbered clip names for Cuts", () => {
  assert.deepEqual(RECORDING_SOURCES.map((item) => item.id), ["camera", "screen", "both"]);
  assert.equal(isRecordingSource("camera"), true);
  assert.equal(isRecordingSource("screen"), true);
  assert.equal(isRecordingSource("both"), true);
  assert.equal(isRecordingSource("webcam"), false);
  assert.equal(isRecordingSource(null), false);

  let clips = [];
  assert.equal(recordingClipName(clips, "camera"), "Camera recording 1");
  assert.equal(recordingClipName(clips, "screen"), "Screen recording 1");
  assert.equal(recordingClipName(clips, "both"), "Camera and screen recording 1");

  clips = addLocalClip(clips, { name: "Camera recording 1", duration: 4.2, size: 4096, type: "video/webm" }, "c1");
  clips = addLocalClip(clips, { name: "Camera and screen recording 1", duration: 3, size: 2048, type: "video/webm" }, "c2");
  assert.equal(recordingClipName(clips, "camera"), "Camera recording 2");
  assert.equal(recordingClipName(clips, "screen"), "Screen recording 1");
  assert.equal(recordingClipName(clips, "both"), "Camera and screen recording 2");

  const saved = addLocalClip(clips, { name: recordingClipName(clips, "screen"), duration: 1.7, size: 1024, type: "video/webm" }, "c3");
  assert.equal(saved.length, 3);
  const added = saved[2];
  assert.equal(added.name, "Screen recording 1");
  assert.equal(added.caption, "");
  assert.equal(added.duration, 1.7);
  assert.equal(added.inSec, 0);
  assert.equal(added.outSec, 1.7);
  assert.equal(added.size, 1024);
  assert.equal(added.type, "video/webm");
  assert.equal(recordingClipName(saved, "screen"), "Screen recording 2");

  assert.equal(recordingSoundLabel(true, true), "Microphone + computer audio");
  assert.equal(recordingSoundLabel(true, false), "Microphone");
  assert.equal(recordingSoundLabel(false, true), "Computer audio");
  assert.equal(recordingSoundLabel(false, false), "No sound");

  assert.equal(isLoopbackInputLabel("Stereo Mix (Realtek(R) Audio)"), true);
  assert.equal(isLoopbackInputLabel("What U Hear (Sound Blaster)"), true);
  assert.equal(isLoopbackInputLabel("Microphone (2- Logi USB Headset)"), false);
  assert.equal(isLoopbackInputLabel(""), false);
  assert.equal(microphoneLabel("  Microphone   (USB) ", 0), "Microphone (USB)");
  assert.equal(microphoneLabel("", 2), "Microphone 3");
});

test("new projects carry an empty timeline with one text, video and audio track", () => {
  const project = createProject({ name: "Timeline project" });
  assert.equal(project.timeline.version, 2);
  assert.deepEqual(
    project.timeline.tracks.map((track) => track.kind),
    ["text", "video", "audio"]
  );
  assert.equal(project.timeline.clips.length, 0);
  assert.equal(createTimeline().tracks.length, 3);
  assert.equal(timelineDuration(project.timeline), 0);
});

test("timeline clips add in order, trim, move, split, duplicate and keep source continuity", () => {
  let timeline = createTimeline();
  const videoTrack = timeline.tracks.find((track) => track.kind === "video").id;
  timeline = addTimelineClip(timeline, { kind: "video", sourceId: "clip-a", name: "A.mp4", duration: 10 });
  timeline = addTimelineClip(timeline, { kind: "video", sourceId: "clip-b", name: "B.mp4", duration: 8 });
  assert.equal(timeline.clips.length, 2);
  assert.equal(timeline.clips[0].trackId, videoTrack);
  assert.equal(timeline.clips[0].startSec, 0);
  assert.equal(timeline.clips[1].startSec, 10);
  assert.equal(timelineDuration(timeline), 18);

  const firstId = timeline.clips[0].id;
  timeline = trimTimelineClip(timeline, firstId, { inSec: 2, outSec: 6 }, 10);
  assert.equal(timeline.clips[0].inSec, 2);
  assert.equal(timeline.clips[0].outSec, 6);
  timeline = trimTimelineClip(timeline, firstId, { outSec: 50 }, 10);
  assert.equal(timeline.clips[0].outSec, 10);
  timeline = trimTimelineClip(timeline, firstId, { inSec: 9.97, outSec: 10 }, 10);
  assert.ok(Math.round((timeline.clips[0].outSec - timeline.clips[0].inSec) * 100) >= 10);
  timeline = moveTimelineClip(timeline, firstId, { startSec: 3 });
  assert.equal(timeline.clips[0].startSec, 3);

  let tl = createTimeline();
  tl = addTimelineClip(tl, { kind: "video", sourceId: "clip-s", name: "S.mp4", duration: 10, inSec: 0, outSec: 10, startSec: 2 });
  tl = setTimelineClipSpeed(tl, tl.clips[0].id, 2);
  assert.equal(tl.clips[0].speed, 2);
  assert.equal(timelineClipLength(tl.clips[0]), 5);
  const splitId = tl.clips[0].id;
  tl = splitTimelineClip(tl, splitId, 4);
  assert.equal(tl.clips.length, 2);
  const left = tl.clips.find((clip) => clip.id === splitId);
  const right = tl.clips.find((clip) => clip.id !== splitId);
  assert.equal(left.outSec, 4);
  assert.equal(right.inSec, 4);
  assert.equal(right.startSec, 4);
  assert.equal(right.outSec, 10);
  assert.equal(right.speed, 2);
  assert.equal(timelineClipEnd(right), 7);
  assert.equal(splitTimelineClip(tl, splitId, 2.01), tl);
  assert.equal(splitTimelineClip(tl, splitId, 6.95), tl);
});

test("timeline edits clamp values, keep locked tracks still and copy or remove clips", () => {
  let timeline = createTimeline();
  timeline = addTimelineClip(timeline, { kind: "video", sourceId: "c1", name: "One.mp4", duration: 6 });
  const id = timeline.clips[0].id;
  timeline = setTimelineClipTransform(timeline, id, { x: 9, y: -9, scale: 0, rotation: 999, opacity: 5 });
  assert.equal(timeline.clips[0].transform.x, 2);
  assert.equal(timeline.clips[0].transform.y, -2);
  assert.equal(timeline.clips[0].transform.scale, 0.05);
  assert.equal(timeline.clips[0].transform.rotation, 360);
  assert.equal(timeline.clips[0].transform.opacity, 1);
  timeline = setTimelineClipVolume(timeline, id, 9);
  assert.equal(timeline.clips[0].volume, 2);
  timeline = setTimelineClipSpeed(timeline, id, 99);
  assert.equal(timeline.clips[0].speed, 4);
  timeline = setTimelineClipSpeed(timeline, id, 0.01);
  assert.equal(timeline.clips[0].speed, 0.25);

  const trackId = timeline.clips[0].trackId;
  timeline = updateTrack(timeline, trackId, { locked: true });
  assert.equal(moveTimelineClip(timeline, id, { startSec: 3 }), timeline);
  assert.equal(trimTimelineClip(timeline, id, { inSec: 1 }), timeline);
  assert.equal(splitTimelineClip(timeline, id, 1), timeline);
  assert.equal(duplicateTimelineClip(timeline, id), timeline);
  timeline = updateTrack(timeline, trackId, { locked: false, name: "Main video" });
  assert.equal(timeline.tracks.find((track) => track.id === trackId).name, "Main video");
  timeline = duplicateTimelineClip(timeline, id);
  assert.equal(timeline.clips.length, 2);
  assert.equal(timeline.clips[1].startSec, timelineClipEnd(timeline.clips[0]));
  const copyId = timeline.clips[1].id;
  timeline = removeTimelineClip(timeline, copyId);
  assert.equal(timeline.clips.length, 1);
});

test("tracks add in order and removing a track removes its clips", () => {
  let timeline = createTimeline();
  timeline = addTrack(timeline, "overlay");
  assert.deepEqual(
    timeline.tracks.map((track) => track.kind),
    ["text", "overlay", "video", "audio"]
  );
  const overlay = timeline.tracks.find((track) => track.kind === "overlay");
  assert.equal(overlay.name, "Overlay 1");
  timeline = addTimelineClip(timeline, { kind: "video", sourceId: "ov", name: "Overlay.mp4", duration: 4, trackId: overlay.id });
  const textTrackId = timeline.tracks.find((track) => track.kind === "text").id;
  timeline = addTimelineClip(timeline, { kind: "text", text: "Hello there", trackId: textTrackId, startSec: 1 });
  const textClip = timeline.clips.find((clip) => clip.kind === "text");
  assert.equal(textClip.text, "Hello there");
  assert.equal(timelineClipLength(textClip), 3);
  const videoTrackId = timeline.tracks.find((track) => track.kind === "video").id;
  timeline = addTimelineClip(timeline, { kind: "video", sourceId: "base", name: "Base.mp4", duration: 5, trackId: videoTrackId, startSec: 0 });
  timeline = removeTrack(timeline, overlay.id);
  assert.equal(timeline.clips.some((clip) => clip.trackId === overlay.id), false);
  timeline = removeTrack(timeline, videoTrackId);
  assert.ok(timeline.tracks.some((track) => track.kind === "video"));
  assert.equal(timeline.clips.some((clip) => clip.sourceId === "base"), false);
});

test("tracks move up and down and clips move between tracks that accept them", () => {
  let timeline = createTimeline();
  timeline = addTrack(timeline, "overlay");
  assert.deepEqual(
    timeline.tracks.map((track) => track.kind),
    ["text", "overlay", "video", "audio"]
  );
  const videoId = timeline.tracks.find((track) => track.kind === "video").id;
  const overlayId = timeline.tracks.find((track) => track.kind === "overlay").id;
  const textId = timeline.tracks.find((track) => track.kind === "text").id;
  const audioId = timeline.tracks.find((track) => track.kind === "audio").id;
  timeline = addTimelineClip(timeline, {
    kind: "image",
    sourceId: "img",
    name: "Logo.png",
    duration: 5,
    startSec: 1,
    trackId: videoId,
    id: "img-1",
  });
  timeline = moveTrack(timeline, audioId, -1);
  assert.deepEqual(
    timeline.tracks.map((track) => track.kind),
    ["text", "overlay", "audio", "video"]
  );
  timeline = moveTrack(timeline, audioId, 1);
  assert.deepEqual(
    timeline.tracks.map((track) => track.kind),
    ["text", "overlay", "video", "audio"]
  );
  assert.equal(moveTrack(timeline, textId, -1), timeline);
  assert.equal(moveTrack(timeline, audioId, 1), timeline);
  timeline = moveTimelineClip(timeline, "img-1", { trackId: overlayId });
  let clip = timeline.clips.find((item) => item.id === "img-1");
  assert.equal(clip.trackId, overlayId);
  assert.equal(clip.startSec, 1);
  assert.equal(moveTimelineClip(timeline, "img-1", { trackId: audioId }), timeline);
  timeline = moveTimelineClip(timeline, "img-1", { trackId: textId });
  assert.equal(timeline.clips.find((item) => item.id === "img-1").trackId, overlayId);
  timeline = {
    ...timeline,
    tracks: timeline.tracks.map((track) => (track.id === videoId ? { ...track, locked: true } : track)),
  };
  assert.equal(moveTimelineClip(timeline, "img-1", { trackId: videoId }), timeline);
});

test("tracks can be renamed and keep a short note", () => {
  let timeline = createTimeline();
  const videoId = timeline.tracks.find((track) => track.kind === "video").id;
  timeline = updateTrack(timeline, videoId, { name: "  Main   camera  ", note: "  Opening shot\r\nSecond line  " });
  const track = timeline.tracks.find((item) => item.id === videoId);
  assert.equal(track.name, "Main camera");
  assert.equal(track.note, "Opening shot\nSecond line");
  timeline = updateTrack(timeline, videoId, { name: "   " });
  assert.equal(timeline.tracks.find((item) => item.id === videoId).name, "Video");
  timeline = updateTrack(timeline, videoId, { name: "Main camera" });
  const saved = sanitizeTimeline(JSON.parse(JSON.stringify(timeline)));
  assert.equal(saved.tracks.find((item) => item.id === videoId).name, "Main camera");
  assert.equal(saved.tracks.find((item) => item.id === videoId).note, "Opening shot\nSecond line");
  const old = sanitizeTimeline({ version: 2, tracks: [{ id: "v", kind: "video", name: "Camera A" }], clips: [] });
  assert.equal(old.tracks[0].name, "Camera A");
  assert.equal(old.tracks[0].note, "");
  const long = updateTrack(timeline, videoId, { note: "x".repeat(500) });
  assert.equal(long.tracks.find((item) => item.id === videoId).note.length, MAX_TRACK_NOTE);
  const cleared = updateTrack(long, videoId, { note: "   " });
  assert.equal(cleared.tracks.find((item) => item.id === videoId).note, "");
});

test("a copied clip pastes at a new time with fresh ids", () => {
  let timeline = createTimeline();
  const videoId = timeline.tracks.find((track) => track.kind === "video").id;
  timeline = addTimelineClip(timeline, {
    kind: "video",
    sourceId: "cam",
    name: "Camera A.mp4",
    duration: 8,
    startSec: 0.5,
    trackId: videoId,
  });
  const source = timeline.clips[0];
  timeline = setTimelineClipVolume(timeline, source.id, 0.5);
  timeline = setTimelineClipFade(timeline, source.id, { inSec: 0.4 });
  timeline = addKeyframe(timeline, source.id, { property: "opacity", atSec: 0.5, value: 0.5 });
  timeline = addKeyframe(timeline, source.id, { property: "opacity", atSec: 1, value: 1 });
  // Copy takes the clip as it is now, with the edits above.
  const edited = timeline.clips.find((clip) => clip.id === source.id);
  const before = timeline.clips.length;
  timeline = pasteTimelineClip(timeline, edited, 12.5);
  assert.equal(timeline.clips.length, before + 1);
  const pasted = timeline.clips[timeline.clips.length - 1];
  assert.notEqual(pasted.id, edited.id);
  assert.equal(pasted.startSec, 12.5);
  assert.equal(pasted.trackId, videoId);
  assert.equal(pasted.sourceId, "cam");
  assert.equal(pasted.name, "Camera A.mp4");
  assert.equal(pasted.inSec, edited.inSec);
  assert.equal(pasted.outSec, edited.outSec);
  assert.equal(pasted.volume, 0.5);
  assert.equal(pasted.fadeInSec, 0.4);
  assert.equal(pasted.keyframes.length, 2);
  assert.ok(pasted.keyframes.every((frame, index) => frame.id !== edited.keyframes[index].id));
  assert.notEqual(pasted.transform, edited.transform);
  // When the original track is locked the copy goes to the next unlocked track that accepts it.
  timeline = addTrack(timeline, "overlay");
  timeline = updateTrack(timeline, videoId, { locked: true });
  timeline = pasteTimelineClip(timeline, edited, -3);
  const moved = timeline.clips[timeline.clips.length - 1];
  const overlayId = timeline.tracks.find((track) => track.kind === "overlay").id;
  assert.equal(moved.trackId, overlayId);
  assert.equal(moved.startSec, 0);
  // When every track that accepts the clip is locked, nothing is pasted.
  timeline = updateTrack(timeline, overlayId, { locked: true });
  const locked = timeline;
  assert.equal(pasteTimelineClip(locked, edited, 2), locked);
});

test("track order sets the picture order in the preview plan", () => {
  let timeline = createTimeline();
  const videoId = timeline.tracks.find((track) => track.kind === "video").id;
  const textId = timeline.tracks.find((track) => track.kind === "text").id;
  timeline = addTimelineClip(timeline, {
    kind: "video",
    sourceId: "bg",
    name: "BG.mp4",
    duration: 5,
    startSec: 0,
    trackId: videoId,
    id: "bg",
  });
  timeline = addTimelineClip(timeline, { kind: "text", text: "Title", startSec: 0, trackId: textId, id: "title" });
  // Text sits above video by default, so it is drawn last, in front.
  assert.deepEqual(
    layersAt(timeline, 1).visuals.map((layer) => layer.clip.id),
    ["bg", "title"]
  );
  // Moving the video track up brings it in front of the text.
  timeline = moveTrack(timeline, videoId, -1);
  assert.deepEqual(
    timeline.tracks.map((track) => track.kind),
    ["video", "text", "audio"]
  );
  assert.deepEqual(
    layersAt(timeline, 1).visuals.map((layer) => layer.clip.id),
    ["title", "bg"]
  );
  // Moving the text track up puts the text back in front.
  timeline = moveTrack(timeline, textId, -1);
  assert.deepEqual(
    layersAt(timeline, 1).visuals.map((layer) => layer.clip.id),
    ["bg", "title"]
  );
  // A new overlay track starts in front of video but behind text.
  const withOverlay = addTrack(createTimeline(), "overlay");
  assert.deepEqual(
    withOverlay.tracks.map((track) => track.kind),
    ["text", "overlay", "video", "audio"]
  );
  // Older timelines move once into the stacking they had before track order set the picture order.
  const old = sanitizeTimeline({
    version: 1,
    tracks: [
      { id: "v", kind: "video" },
      { id: "o", kind: "overlay" },
      { id: "t", kind: "text" },
      { id: "a", kind: "audio" },
    ],
    clips: [],
  });
  assert.deepEqual(
    old.tracks.map((track) => track.id),
    ["t", "o", "v", "a"]
  );
  const custom = sanitizeTimeline({
    version: 2,
    tracks: [
      { id: "v", kind: "video" },
      { id: "t", kind: "text" },
      { id: "a", kind: "audio" },
    ],
    clips: [],
  });
  assert.deepEqual(
    custom.tracks.map((track) => track.id),
    ["v", "t", "a"]
  );
});

test("snapping, keyframes, effects and the frame plan match the timeline", () => {
  let timeline = createTimeline();
  timeline = addTimelineClip(timeline, { kind: "video", sourceId: "a", name: "A.mp4", duration: 10, startSec: 0, id: "clip-a" });
  timeline = addTimelineClip(timeline, { kind: "video", sourceId: "b", name: "B.mp4", duration: 5, startSec: 12 });
  const withOverlay = addTrack(timeline, "overlay");
  const overlayId = withOverlay.tracks.find((track) => track.kind === "overlay").id;
  timeline = addTimelineClip(withOverlay, { kind: "image", sourceId: "img", name: "Logo.png", duration: 5, startSec: 1, trackId: overlayId });
  const textTrackId = timeline.tracks.find((track) => track.kind === "text").id;
  timeline = addTimelineClip(timeline, { kind: "text", text: "Styled title", startSec: 2, trackId: textTrackId });
  const audioTrackId = timeline.tracks.find((track) => track.kind === "audio").id;
  timeline = addTimelineClip(timeline, { kind: "audio", sourceId: "music", name: "Music.mp3", duration: 20, startSec: 0, trackId: audioTrackId });
  const textId = timeline.clips.find((clip) => clip.kind === "text").id;

  timeline = addKeyframe(timeline, textId, { property: "opacity", atSec: 0, value: 0 });
  timeline = addKeyframe(timeline, textId, { property: "opacity", atSec: 1, value: 1 });
  const keyed = timeline.clips.find((clip) => clip.id === textId);
  assert.equal(keyframedValue(keyed, "opacity", 1, 0), 0);
  assert.equal(keyframedValue(keyed, "opacity", 1, 0.5), 0.5);
  assert.equal(keyframedValue(keyed, "opacity", 1, 2), 1);
  assert.equal(keyframesFor(keyed, "opacity").length, 2);
  timeline = addKeyframe(timeline, textId, { property: "opacity", atSec: 1, value: 0.4 });
  assert.equal(keyframesFor(timeline.clips.find((clip) => clip.id === textId), "opacity").length, 2);
  const firstKey = keyframesFor(timeline.clips.find((clip) => clip.id === textId), "opacity")[0].id;
  timeline = removeKeyframe(timeline, textId, firstKey);
  assert.equal(keyframesFor(timeline.clips.find((clip) => clip.id === textId), "opacity").length, 1);

  timeline = replaceTimelineClipSource(timeline, "clip-a", { sourceId: "a2", name: "A2.mp4", duration: 4 });
  const replaced = timeline.clips.find((clip) => clip.id === "clip-a");
  assert.equal(replaced.sourceId, "a2");
  assert.equal(replaced.outSec, 4);
  assert.equal(replaced.startSec, 0);

  assert.equal(snapTime(12.05, snapCandidates(timeline, "clip-a")), 12);
  assert.equal(snapTime(12.5, [12, 17], 0.15), 12.5);
  assert.equal(snapCandidates(timeline, "", [3.5]).includes(3.5), true);
  assert.equal(snapCandidates(timeline, "clip-a").includes(4), false);

  const plan = layersAt(timeline, 2.5);
  assert.deepEqual(
    plan.visuals.map((layer) => layer.clip.kind),
    ["video", "image", "text"]
  );
  assert.equal(plan.visuals[0].clip.sourceId, "a2");
  assert.equal(plan.visuals[0].sourceTime, 2.5);
  assert.equal(plan.visuals[0].progress, 0.625);
  const textLayer = plan.visuals.find((layer) => layer.clip.kind === "text");
  assert.equal(textLayer.opacity, 0.4);
  assert.equal(plan.audio.length, 2);
  const musicLayer = plan.audio.find((layer) => layer.clip.sourceId === "music");
  assert.ok(musicLayer);
  assert.equal(musicLayer.volume, 1);
  assert.equal(plan.audio.some((layer) => layer.clip.sourceId === "a2"), true);
  assert.deepEqual(
    layersAt(timeline, 5.5).visuals.map((layer) => layer.clip.kind),
    ["image"]
  );
  assert.equal(layersAt(timeline, 2.5).visuals.every((layer) => layer.layer >= 0), true);

  const hidden = updateTrack(timeline, overlayId, { hidden: true });
  assert.equal(layersAt(hidden, 2.5).visuals.some((layer) => layer.clip.kind === "image"), false);
  const muted = updateTrack(timeline, audioTrackId, { muted: true });
  assert.equal(layersAt(muted, 2.5).audio.some((layer) => layer.clip.sourceId === "music"), false);
  assert.equal(layersAt(muted, 2.5).audio.length, 1);
});

test("old projects get a timeline from their cut list and bad timeline data is cleaned", () => {
  const raw = {
    name: "Old project",
    clips: [
      { name: "One.mp4", duration: 8, inSec: 1, outSec: 5, size: 100, type: "video/mp4" },
      { name: "Two.mp4", duration: 4, inSec: 0, outSec: 4, size: 50, type: "video/mp4" },
      { name: "Music.mp3", duration: 30, inSec: 0, outSec: 30, size: 40, type: "audio/mpeg" },
    ],
  };
  const project = sanitizeProject(raw);
  const videoClips = project.timeline.clips.filter((clip) => clip.kind === "video");
  assert.equal(videoClips.length, 2);
  assert.equal(videoClips[0].sourceId, project.clips[0].id);
  assert.equal(videoClips[0].startSec, 0);
  assert.equal(videoClips[0].inSec, 1);
  assert.equal(videoClips[0].outSec, 5);
  assert.equal(videoClips[1].startSec, 4);
  assert.equal(videoClips[1].outSec, 4);
  const audioClip = project.timeline.clips.find((clip) => clip.kind === "audio");
  assert.equal(audioClip.sourceId, project.clips[2].id);
  const textTrackId = project.timeline.tracks.find((track) => track.kind === "text").id;
  const saved = {
    ...project,
    timeline: {
      ...project.timeline,
      clips: [
        ...project.timeline.clips,
        { id: "ghost", trackId: videoClips[0].trackId, kind: "video", sourceId: "missing", name: "Ghost", startSec: 0, inSec: 0, outSec: 3 },
        { id: "title", trackId: textTrackId, kind: "text", text: "Hi", startSec: 0, inSec: 0, outSec: 2 },
      ],
    },
  };
  const kept = sanitizeProject(saved);
  assert.equal(kept.timeline.clips.some((clip) => clip.id === "ghost"), false);
  assert.equal(kept.timeline.clips.some((clip) => clip.id === "title"), true);
  const round = parseProjects(JSON.stringify([kept]));
  assert.equal(round[0].timeline.clips.length, kept.timeline.clips.length);

  const messy = sanitizeTimeline({
    tracks: [{ id: "t1", kind: "text" }, { id: "t2", kind: "audio" }],
    clips: [
      { kind: "video", sourceId: "v", name: "V.mp4", inSec: 4, outSec: 2, startSec: -3, speed: 99, trackId: "t1" },
      { kind: "weird" },
      null,
    ],
  });
  assert.equal(messy.tracks.some((track) => track.kind === "video"), true);
  assert.equal(messy.clips.length, 1);
  assert.notEqual(messy.clips[0].trackId, "t1");
  assert.ok(Math.round((messy.clips[0].outSec - messy.clips[0].inSec) * 100) >= 10);
  assert.ok(messy.clips[0].speed <= 4);
  assert.equal(messy.clips[0].startSec, 0);

  const long = addTimelineClip(createTimeline(), { kind: "video", sourceId: "v", name: "V.mp4", duration: 10 });
  const bound = bindTimelineToMedia(long, [{ id: "v", duration: 4 }]);
  assert.equal(bound.clips[0].outSec, 4);
  assert.equal(bindTimelineToMedia(long, []).clips.length, 0);
});

test("media library helpers name kinds, sizes and storage warnings", () => {
  assert.equal(mediaKindFromType("video/mp4", "a.mp4"), "video");
  assert.equal(mediaKindFromType("audio/webm", "voice.webm"), "audio");
  assert.equal(mediaKindFromType("image/png", "logo.png"), "image");
  assert.equal(mediaKindFromType("", "song.MP3"), "audio");
  assert.equal(mediaKindFromType("", "photo.jpeg"), "image");
  assert.equal(mediaKindFromType("application/pdf", "doc.pdf"), "other");
  assert.equal(formatMediaBytes(0), "—");
  assert.equal(formatMediaBytes(700), "1 KB");
  assert.equal(formatMediaBytes(2 * 1024 * 1024), "2.0 MB");
  assert.equal(formatMediaBytes(1024 ** 3), "1.0 GB");
  assert.equal(storagePercent(50, 100), 50);
  assert.equal(storagePercent(200, 100), 100);
  assert.equal(storagePercent(10, 0), 0);
  assert.equal(storageWarning(100, 100 + STORAGE_RESERVE_BYTES * 2), "");
  assert.ok(storageWarning(100, 100 + 10 * 1024 * 1024).includes("storage left"));
  assert.ok(storageWarning(100, 100).includes("full"));
});

test("clip effects fade, slide and zoom in layersAt and ignore unknown names", () => {
  assert.deepEqual(effectAt("", 0, 5), { opacity: 1, volume: 1, xOffset: 0, scale: 1 });
  assert.deepEqual(effectAt("sparkle", 0, 5), { opacity: 1, volume: 1, xOffset: 0, scale: 1 });
  assert.equal(effectAt("fade", 0, 4).opacity, 0);
  assert.equal(effectAt("fade", 0, 4).volume, 0);
  assert.equal(effectAt("fade", 2, 4).opacity, 1);
  assert.equal(effectAt("fade", 2, 4).volume, 1);
  assert.ok(effectAt("fade", 3.95, 4).opacity < 0.2);
  assert.ok(effectAt("slide", 0, 4).xOffset > 0.6);
  assert.equal(effectAt("slide", 2, 4).xOffset, 0);
  assert.ok(effectAt("zoom", 0, 4).scale > 1.15);
  assert.equal(effectAt("zoom", 2, 4).scale, 1);

  let timeline = createTimeline();
  timeline = addTimelineClip(timeline, { kind: "video", sourceId: "v", name: "V.mp4", duration: 6 });
  const clipId = timeline.clips[0].id;
  timeline = setTimelineClipEffect(timeline, clipId, "fade");
  assert.ok(layersAt(timeline, 0).visuals[0].opacity < 0.01);
  assert.equal(layersAt(timeline, 0).audio.length, 0);
  assert.equal(layersAt(timeline, 3).visuals[0].opacity, 1);
  assert.equal(layersAt(timeline, 3).audio[0].volume, 1);
  timeline = setTimelineClipEffect(timeline, clipId, "slide");
  assert.ok(layersAt(timeline, 0).visuals[0].x > 0.5);
  assert.equal(layersAt(timeline, 3).visuals[0].x, 0);
});

test("clip-to-clip transitions blend the incoming clip with the clip before it", () => {
  assert.deepEqual(CLIP_TRANSITIONS.map((entry) => entry.id), ["", "crossfade", "dip", "slide"]);
  assert.equal(transitionLabel("dip"), "Dip to black");
  assert.equal(transitionLabel("wipe"), "");
  assert.deepEqual(transitionBlendAt("crossfade", 0.5), { opacity: 0.5, volume: 0.5, xOffset: 0 });
  assert.deepEqual(transitionOutAt("crossfade", 0.5), { opacity: 1, volume: 0.5, xOffset: 0 });
  assert.equal(transitionBlendAt("dip", 0.25).opacity, 0);
  assert.equal(transitionOutAt("dip", 0.25).opacity, 0.5);
  assert.equal(transitionBlendAt("dip", 0.75).opacity, 0.5);
  assert.equal(transitionOutAt("dip", 0.75).opacity, 0);
  assert.ok(transitionBlendAt("slide", 0.5).xOffset > 0);
  assert.equal(transitionBlendAt("slide", 1).xOffset, 0);
  assert.deepEqual(transitionOutAt("slide", 0.5), { opacity: 1, volume: 1, xOffset: 0 });

  // Two touching clips on the video track: video A (0 to 4) then video B (4 to 8).
  let timeline = createTimeline();
  const videoTrack = timeline.tracks.find((track) => track.kind === "video");
  timeline = addTimelineClip(timeline, {
    kind: "video",
    sourceId: "a",
    name: "A.mp4",
    duration: 4,
    startSec: 0,
    trackId: videoTrack.id,
    id: "a",
  });
  timeline = addTimelineClip(timeline, {
    kind: "video",
    sourceId: "b",
    name: "B.mp4",
    duration: 4,
    startSec: 4,
    trackId: videoTrack.id,
    id: "b",
  });
  assert.equal(timeline.clips[0].transition, "");
  assert.equal(timeline.clips[0].fadeInSec, 0);
  assert.equal(previousAdjacentClip(timeline, timeline.clips[1]).id, "a");
  assert.equal(previousAdjacentClip(timeline, timeline.clips[0]), null);

  // Crossfade over 1 second: B fades in over the whole picture of A, and the sound swaps over.
  const cross = setTimelineClipTransition(timeline, "b", { type: "crossfade", sec: 1 });
  assert.equal(cross.clips[1].transition, "crossfade");
  assert.equal(cross.clips[1].transitionSec, 1);
  let plan = layersAt(cross, 4.5);
  let a = plan.visuals.find((layer) => layer.clip.id === "a");
  let b = plan.visuals.find((layer) => layer.clip.id === "b");
  assert.equal(plan.visuals.length, 2);
  assert.equal(a.opacity, 1);
  assert.equal(b.opacity, 0.5);
  assert.equal(a.progress, 1);
  assert.equal(a.sourceTime, 4.5);
  assert.equal(b.sourceTime, 0.5);
  assert.equal(plan.audio.length, 2);
  assert.equal(plan.audio.find((layer) => layer.clip.id === "a").volume, 0.5);
  assert.equal(plan.audio.find((layer) => layer.clip.id === "b").volume, 0.5);
  assert.deepEqual(layersAt(cross, 5.5).visuals.map((layer) => layer.clip.id), ["b"]);
  assert.deepEqual(layersAt(cross, 3.5).visuals.map((layer) => layer.clip.id), ["a"]);

  // Dip to black: the first half fades A to black, the second half fades B in.
  const dip = setTimelineClipTransition(timeline, "b", { type: "dip", sec: 1 });
  plan = layersAt(dip, 4.25);
  assert.equal(plan.visuals.find((layer) => layer.clip.id === "a").opacity, 0.5);
  assert.equal(plan.visuals.find((layer) => layer.clip.id === "b").opacity, 0);
  assert.equal(plan.audio.length, 1);
  assert.equal(plan.audio[0].clip.id, "a");
  plan = layersAt(dip, 4.5);
  assert.equal(plan.visuals.find((layer) => layer.clip.id === "a").opacity, 0);
  assert.equal(plan.visuals.find((layer) => layer.clip.id === "b").opacity, 0);
  assert.equal(plan.audio.length, 0);
  plan = layersAt(dip, 4.75);
  assert.equal(plan.visuals.find((layer) => layer.clip.id === "a").opacity, 0);
  assert.equal(plan.visuals.find((layer) => layer.clip.id === "b").opacity, 0.5);
  assert.equal(plan.audio.length, 1);
  assert.equal(plan.audio[0].clip.id, "b");
  assert.equal(plan.audio[0].volume, 0.5);

  // Slide: A stays whole underneath while B comes in from the right edge.
  const slide = setTimelineClipTransition(timeline, "b", { type: "slide", sec: 1 });
  plan = layersAt(slide, 4.5);
  a = plan.visuals.find((layer) => layer.clip.id === "a");
  b = plan.visuals.find((layer) => layer.clip.id === "b");
  assert.equal(a.opacity, 1);
  assert.equal(b.opacity, 1);
  assert.equal(b.x, 0.125);
  assert.equal(plan.audio.find((layer) => layer.clip.id === "a").volume, 1);
  assert.equal(plan.audio.find((layer) => layer.clip.id === "b").volume, 1);
  assert.deepEqual(layersAt(slide, 5).visuals.map((layer) => layer.clip.id), ["b"]);
  assert.equal(layersAt(slide, 5).visuals[0].x, 0);

  // A transition with no clip before it only changes how the clip enters.
  const alone = setTimelineClipTransition(timeline, "a", { type: "crossfade", sec: 1 });
  plan = layersAt(alone, 0.5);
  assert.equal(plan.visuals.length, 1);
  assert.equal(plan.visuals[0].opacity, 0.5);
  assert.equal(layersAt(alone, 1.5).visuals[0].opacity, 1);

  // A gap between the clips breaks the blend. A transition shorter than its clip is cut to the clip length.
  const gapped = setTimelineClipTransition(moveTimelineClip(timeline, "b", { startSec: 5 }), "b", { type: "crossfade", sec: 1 });
  assert.equal(previousAdjacentClip(gapped, gapped.clips[1]), null);
  assert.deepEqual(layersAt(gapped, 3.5).visuals.map((layer) => layer.clip.id), ["a"]);
  assert.deepEqual(layersAt(gapped, 4.5).visuals.map((layer) => layer.clip.id), []);
  assert.equal(layersAt(gapped, 5.5).visuals.find((layer) => layer.clip.id === "b").opacity, 0.5);
  const long = setTimelineClipTransition(timeline, "b", { type: "crossfade", sec: 99 });
  assert.equal(long.clips[1].transitionSec, MAX_TRANSITION_SECONDS);
  const shortB = setTimelineClipTransition(
    addTimelineClip(timeline, { kind: "video", sourceId: "c", name: "C.mp4", duration: 0.4, startSec: 8, trackId: videoTrack.id, id: "c" }),
    "c",
    { type: "crossfade", sec: 2 }
  );
  // B ends at 8 and C runs 8 to 8.4: the blend can last no longer than C.
  assert.deepEqual(layersAt(shortB, 8.35).visuals.map((layer) => layer.clip.id), ["b", "c"]);
  assert.deepEqual(layersAt(shortB, 8.45).visuals.map((layer) => layer.clip.id), []);

  // Audio and text clips do not take a transition. Unknown names are dropped.
  const withAudio = addTimelineClip(timeline, { kind: "audio", sourceId: "music", name: "M.mp3", duration: 10, startSec: 0 });
  const audioId = withAudio.clips.find((clip) => clip.kind === "audio").id;
  const audioTransition = setTimelineClipTransition(withAudio, audioId, { type: "crossfade", sec: 1 });
  assert.equal(audioTransition.clips.find((clip) => clip.id === audioId).transition, "");
  const unknown = setTimelineClipTransition(timeline, "b", { type: "wipe" });
  assert.equal(unknown.clips[1].transition, "");
});

test("audio fades lower the volume at the clip edges and are saved with the project", () => {
  assert.equal(audioFadeAt(0, 0, 2, 4), 1);
  assert.equal(audioFadeAt(1, 0, 0.5, 4), 0.5);
  assert.equal(audioFadeAt(1, 0, 2, 4), 1);
  assert.equal(audioFadeAt(0, 2, 3, 4), 0.5);
  assert.equal(audioFadeAt(0, 2, 3.5, 4), 0.15625);
  assert.equal(audioFadeAt(1, 1, 0, 4), 0);
  assert.equal(audioFadeAt(1, 1, 4, 4), 0);
  assert.ok(audioFadeAt(10, 0, 2, 4) < 1);

  let timeline = createTimeline();
  const audioTrack = timeline.tracks.find((track) => track.kind === "audio");
  timeline = addTimelineClip(timeline, {
    kind: "audio",
    sourceId: "music",
    name: "M.mp3",
    duration: 4,
    startSec: 0,
    trackId: audioTrack.id,
    id: "m",
  });
  timeline = addTimelineClip(timeline, { kind: "text", text: "Title", startSec: 0 });
  const textId = timeline.clips.find((clip) => clip.kind === "text").id;
  let faded = setTimelineClipFade(timeline, "m", { inSec: 1, outSec: 2 });
  assert.equal(faded.clips.find((clip) => clip.id === "m").fadeInSec, 1);
  assert.equal(faded.clips.find((clip) => clip.id === "m").fadeOutSec, 2);
  assert.equal(layersAt(faded, 0).audio.length, 0);
  assert.equal(layersAt(faded, 0.5).audio[0].volume, 0.5);
  assert.equal(layersAt(faded, 2).audio[0].volume, 1);
  assert.equal(layersAt(faded, 3.5).audio[0].volume, 0.15625);
  faded = setTimelineClipFade(faded, "m", { inSec: -5, outSec: 99 });
  const clamped = faded.clips.find((clip) => clip.id === "m");
  assert.equal(clamped.fadeInSec, 0);
  assert.equal(clamped.fadeOutSec, MAX_AUDIO_FADE_SECONDS);
  assert.equal(faded.clips.find((clip) => clip.kind === "text").fadeInSec, 0);
  const textFade = setTimelineClipFade(faded, textId, { inSec: 1 });
  assert.equal(textFade.clips.find((clip) => clip.id === textId).fadeInSec, 0);

  // Bad saved values are cleaned, and old data without the new fields loads with defaults.
  const saved = sanitizeTimeline({
    tracks: timeline.tracks,
    clips: [
      { ...timeline.clips[0], transition: "wipe", transitionSec: 99, fadeInSec: -3, fadeOutSec: 1.234 },
      { ...timeline.clips[1], transition: "crossfade", transitionSec: 0.5 },
    ],
  });
  const savedAudio = saved.clips.find((clip) => clip.id === "m");
  assert.equal(savedAudio.transition, "");
  assert.equal(savedAudio.transitionSec, MAX_TRANSITION_SECONDS);
  assert.equal(savedAudio.fadeInSec, 0);
  assert.equal(savedAudio.fadeOutSec, 1.23);
  assert.equal(saved.clips.find((clip) => clip.id === textId).transition, "");
  const savedVideo = sanitizeTimeline({
    tracks: timeline.tracks,
    clips: [{ ...timeline.clips[0], kind: "video", sourceId: "v", name: "V.mp4", transition: "slide", transitionSec: 1.5 }],
  });
  assert.equal(savedVideo.clips[0].transition, "slide");
  assert.equal(savedVideo.clips[0].transitionSec, 1.5);
  const old = sanitizeTimeline({
    tracks: timeline.tracks,
    clips: [
      { ...timeline.clips[0], transition: undefined, transitionSec: undefined, fadeInSec: undefined, fadeOutSec: undefined },
    ],
  });
  assert.equal(old.clips[0].transition, "");
  assert.equal(old.clips[0].transitionSec, 0.8);
  assert.equal(old.clips[0].fadeInSec, 0);
  assert.equal(old.clips[0].fadeOutSec, 0);
});

test("looks, picture effects, shapes and audio tools save and clean", () => {
  assert.ok(CLIP_LOOKS.some((look) => look.id === "mono" && look.grade.saturation === 0));
  let timeline = createTimeline();
  timeline = addTimelineClip(timeline, { kind: "video", sourceId: "v", name: "V.mp4", duration: 6, id: "v" });
  const initial = timeline.clips[0];
  assert.equal(initial.look, "");
  assert.deepEqual(initial.grade, { brightness: 100, contrast: 100, saturation: 100, temperature: 0, vignette: 0 });
  assert.equal(initial.fx, "");
  assert.equal(initial.fxAmount, 0.6);
  assert.deepEqual(initial.audio, { low: 0, mid: 0, high: 0, compress: false, denoise: false, duck: false });

  timeline = setTimelineClipLook(timeline, "v", "mono");
  assert.equal(timeline.clips[0].look, "mono");
  assert.equal(timeline.clips[0].grade.saturation, 0);
  timeline = setTimelineClipGrade(timeline, "v", { brightness: 120, vignette: 200, temperature: -150 });
  assert.equal(timeline.clips[0].grade.brightness, 120);
  assert.equal(timeline.clips[0].grade.vignette, 100);
  assert.equal(timeline.clips[0].grade.temperature, -100);
  assert.equal(timeline.clips[0].look, "custom");
  timeline = setTimelineClipLook(timeline, "v", "vivid");
  assert.equal(timeline.clips[0].look, "vivid");
  assert.equal(timeline.clips[0].grade.saturation, 140);
  timeline = setTimelineClipLook(timeline, "v", "nope");
  assert.equal(timeline.clips[0].look, "vivid");
  timeline = setTimelineClipFx(timeline, "v", { fx: "vhs", amount: 2 });
  assert.equal(timeline.clips[0].fx, "vhs");
  assert.equal(timeline.clips[0].fxAmount, 1);
  timeline = setTimelineClipFx(timeline, "v", { fx: "sparkle" });
  assert.equal(timeline.clips[0].fx, "");
  timeline = setTimelineClipAudioTools(timeline, "v", { low: 20, mid: -30, high: 4, compress: true, denoise: true, duck: true });
  assert.equal(timeline.clips[0].audio.low, 12);
  assert.equal(timeline.clips[0].audio.mid, -12);
  assert.equal(timeline.clips[0].audio.high, 4);
  assert.equal(timeline.clips[0].audio.compress, true);
  assert.equal(timeline.clips[0].audio.denoise, true);
  assert.equal(timeline.clips[0].audio.duck, true);

  // Shapes go on an overlay track and draw above the video.
  timeline = addTrack(timeline, "overlay");
  const overlayId = timeline.tracks.find((track) => track.kind === "overlay").id;
  let shaped = addTimelineClip(timeline, { kind: "shape", name: "Box shape", duration: 5, startSec: 1, trackId: overlayId, id: "s" });
  let shapeClip = shaped.clips.find((clip) => clip.id === "s");
  assert.equal(shapeClip.sourceId, "");
  assert.equal(shapeClip.shape, "box");
  assert.equal(shapeClip.shapeColor, "#5aa9ff");
  shaped = setTimelineClipShape(shaped, "s", { shape: "circle", color: "#ffd166" });
  shapeClip = shaped.clips.find((clip) => clip.id === "s");
  assert.equal(shapeClip.shape, "circle");
  assert.equal(shapeClip.shapeColor, "#ffd166");
  assert.equal(shapeClip.name, "Circle shape");
  assert.deepEqual(layersAt(shaped, 2).visuals.map((layer) => layer.clip.kind), ["video", "shape"]);
  assert.equal(setTimelineClipLook(shaped, "s", "mono").clips.find((clip) => clip.id === "s").look, "");

  // Saved shapes and media stay; bad or missing values fall back to safe defaults.
  const saved = sanitizeTimeline({
    tracks: shaped.tracks,
    clips: [
      shaped.clips.find((clip) => clip.id === "s"),
      {
        ...shaped.clips.find((clip) => clip.id === "v"),
        look: "vivid",
        grade: "bad",
        fx: "bogus",
        fxAmount: 9,
        audio: { low: 99, mid: "x", high: -99, compress: 1, duck: 2 },
        shape: "blob",
        shapeColor: "red",
      },
    ],
  });
  const savedShape = saved.clips.find((clip) => clip.kind === "shape");
  assert.equal(savedShape.shape, "circle");
  const savedVideo = saved.clips.find((clip) => clip.id === "v");
  assert.equal(savedVideo.look, "vivid");
  assert.equal(savedVideo.grade.brightness, 100);
  assert.equal(savedVideo.fx, "");
  assert.equal(savedVideo.fxAmount, 1);
  assert.equal(savedVideo.audio.low, 12);
  assert.equal(savedVideo.audio.mid, 0);
  assert.equal(savedVideo.audio.compress, true);
  assert.equal(savedVideo.audio.denoise, false);
  assert.equal(savedVideo.shape, "box");
  assert.equal(savedVideo.shapeColor, "#5aa9ff");
  const old = sanitizeTimeline({
    tracks: createTimeline().tracks,
    clips: [{ id: "x", kind: "video", sourceId: "v", name: "V.mp4", startSec: 0, inSec: 0, outSec: 4 }],
  });
  assert.equal(old.clips[0].grade.contrast, 100);
  assert.equal(old.clips[0].fx, "");
  assert.equal(old.clips[0].audio.duck, false);
  assert.equal(old.clips[0].look, "");
});

test("keyframes take an ease, presets add them, and ducking lowers music under voice", () => {
  assert.equal(easeMix("linear", 0.5), 0.5);
  assert.equal(easeMix("easeIn", 0.5), 0.25);
  assert.equal(easeMix("easeOut", 0.5), 0.75);
  assert.equal(easeMix("easeInOut", 0.5), 0.5);
  assert.ok(easeMix("easeInOut", 0.25) < 0.25);

  let timeline = createTimeline();
  timeline = addTimelineClip(timeline, { kind: "text", text: "Title", startSec: 0, id: "t" });
  timeline = addKeyframe(timeline, "t", { property: "opacity", atSec: 0, value: 0, ease: "easeIn" });
  timeline = addKeyframe(timeline, "t", { property: "opacity", atSec: 1, value: 1, ease: "easeIn" });
  let clip = timeline.clips.find((item) => item.id === "t");
  assert.equal(clip.keyframes[1].ease, "easeIn");
  assert.equal(keyframedValue(clip, "opacity", 1, 0.5), 0.25);
  timeline = setKeyframeEase(timeline, "t", clip.keyframes[1].id, "easeOut");
  assert.equal(keyframedValue(timeline.clips[0], "opacity", 1, 0.5), 0.75);
  assert.equal(setKeyframeEase(timeline, "t", clip.keyframes[1].id, "bouncy"), timeline);
  assert.equal(setKeyframeEase(timeline, "t", "missing", "easeIn"), timeline);

  let preset = applyKeyframePreset(timeline, "t", "fade-in");
  let keys = keyframesFor(preset.clips[0], "opacity");
  assert.equal(keys.length, 2);
  assert.equal(keys[0].atSec, 0);
  assert.equal(keys[0].value, 0);
  assert.equal(keys[1].atSec, 0.6);
  assert.equal(keys[1].value, 1);
  assert.equal(keys[1].ease, "easeOut");
  assert.equal(keyframedValue(preset.clips[0], "opacity", 1, 0.3), 0.75);
  preset = applyKeyframePreset(preset, "t", "slide-in");
  assert.equal(keyframesFor(preset.clips[0], "x").length, 2);
  assert.equal(keyframesFor(preset.clips[0], "x")[0].value, 0.6);
  assert.equal(keyframesFor(preset.clips[0], "opacity").length, 2);
  preset = applyKeyframePreset(preset, "t", "fade-out");
  keys = keyframesFor(preset.clips[0], "opacity");
  assert.equal(keys[0].atSec, 2.4);
  assert.equal(keys[1].atSec, 3);
  assert.equal(keys[1].value, 0);
  preset = applyKeyframePreset(preset, "t", "zoom-in");
  assert.equal(keyframesFor(preset.clips[0], "scale")[1].value, 1.18);
  assert.equal(applyKeyframePreset(preset, "t", "sound-out"), preset);
  assert.equal(applyKeyframePreset(preset, "missing", "fade-in"), preset);
  assert.equal(applyKeyframePreset(preset, "t", "spin"), preset);

  // Ducking lowers a music clip while a voice clip plays.
  let audio = createTimeline();
  const audioTrack = audio.tracks.find((track) => track.kind === "audio");
  audio = addTimelineClip(audio, {
    kind: "audio",
    sourceId: "music",
    name: "Music.mp3",
    duration: 10,
    startSec: 0,
    trackId: audioTrack.id,
    id: "m",
  });
  audio = addTimelineClip(audio, {
    kind: "audio",
    sourceId: "voice",
    name: "Voice recording (Prompter)",
    duration: 2,
    startSec: 3,
    trackId: audioTrack.id,
    id: "v",
  });
  assert.equal(isVoiceClip(audio.clips.find((item) => item.id === "v")), true);
  assert.equal(isVoiceClip(audio.clips.find((item) => item.id === "m")), false);
  assert.equal(layersAt(audio, 3.5).audio.find((layer) => layer.clip.id === "m").volume, 1);
  audio = setTimelineClipAudioTools(audio, "m", { duck: true });
  assert.equal(layersAt(audio, 1).audio.find((layer) => layer.clip.id === "m").volume, 1);
  assert.ok(Math.abs(layersAt(audio, 3.5).audio.find((layer) => layer.clip.id === "m").volume - (1 - DUCK_REDUCTION)) < 1e-9);
  assert.equal(layersAt(audio, 3.5).audio.find((layer) => layer.clip.id === "v").volume, 1);
  assert.equal(layersAt(audio, 6).audio.find((layer) => layer.clip.id === "m").volume, 1);
  // An Editor voiceover take counts as voice too, and a muted voice track does not duck.
  const voiced = addTimelineClip(audio, {
    kind: "audio",
    sourceId: "clip-1",
    name: "Voiceover 1",
    duration: 2,
    startSec: 6.5,
    trackId: audioTrack.id,
    id: "vo",
  });
  assert.ok(Math.abs(layersAt(voiced, 7).audio.find((layer) => layer.clip.id === "m").volume - (1 - DUCK_REDUCTION)) < 1e-9);
  const mutedVoice = updateTrack(voiced, audioTrack.id, { muted: true });
  assert.equal(layersAt(mutedVoice, 7).audio.length, 0);
  // Music on a second track still ducks under the voice, and a muted voice track stops the duck.
  const otherTrack = addTrack(voiced, "audio");
  const secondAudio = otherTrack.tracks.find((track) => track.kind === "audio" && track.id !== audioTrack.id);
  const musicMoved = moveTimelineClip(otherTrack, "m", { trackId: secondAudio.id });
  assert.ok(Math.abs(layersAt(musicMoved, 7).audio.find((layer) => layer.clip.id === "m").volume - (1 - DUCK_REDUCTION)) < 1e-9);
  assert.equal(layersAt(musicMoved, 7).audio.find((layer) => layer.clip.id === "vo").volume, 1);
  const voiceTrackMuted = updateTrack(musicMoved, audioTrack.id, { muted: true });
  assert.equal(layersAt(voiceTrackMuted, 7).audio.find((layer) => layer.clip.id === "m").volume, 1);
  assert.equal(layersAt(voiceTrackMuted, 7).audio.some((layer) => layer.clip.id === "vo"), false);

  // Sound fade out preset on a video clip adds a volume keyframe pair.
  const videoKeyed = applyKeyframePreset(
    addTimelineClip(createTimeline(), { kind: "video", sourceId: "v", name: "V.mp4", duration: 4, id: "v" }),
    "v",
    "sound-out"
  );
  const volumeKeys = keyframesFor(videoKeyed.clips[0], "volume");
  assert.equal(volumeKeys.length, 2);
  assert.equal(volumeKeys[0].atSec, 3);
  assert.equal(volumeKeys[1].value, 0);
});

test("timeline templates add styled text and shape clips at a timeline time", () => {
  assert.ok(TIMELINE_TEMPLATES.length >= 4);
  assert.ok(TIMELINE_TEMPLATES.some((entry) => entry.id === "reels-hook"));
  assert.ok(TIMELINE_TEMPLATES.some((entry) => entry.id === "youtube-intro"));
  const timeline = createTimeline();
  const next = addTimelineTemplate(timeline, "reels-hook", 2);
  assert.ok(next.clips.length >= 3);
  const hook = next.clips.find((clip) => clip.name === "Hook title");
  assert.equal(hook.kind, "text");
  assert.equal(hook.text, "Stop scrolling");
  assert.equal(hook.startSec, 2);
  assert.equal(hook.effect, "slide");
  assert.equal(hook.textStyle.size, 11);
  assert.equal(hook.textStyle.background, false);
  const caption = next.clips.find((clip) => clip.name === "Caption");
  assert.equal(caption.startSec, 4);
  assert.equal(timelineClipLength(caption), 3);
  const bar = next.clips.find((clip) => clip.kind === "shape");
  assert.equal(bar.name, "Bar shape");
  assert.equal(bar.shape, "bar");
  assert.equal(bar.shapeColor, "#5aa9ff");
  assert.equal(bar.startSec, 3.6);
  assert.equal(bar.transform.y, 0.08);
  const overlay = next.tracks.find((track) => track.kind === "overlay");
  assert.ok(overlay);
  assert.equal(bar.trackId, overlay.id);
  assert.equal(layersAt(next, 2.5).visuals.some((layer) => layer.clip.kind === "text"), true);
  assert.equal(addTimelineTemplate(timeline, "missing"), timeline);
  const outro = addTimelineTemplate(createTimeline(), "youtube-outro", 0);
  assert.equal(outro.clips.some((clip) => clip.name === "Pill shape" && clip.shape === "pill"), true);
});

test("detaching audio moves the sound to an audio clip and mutes the video", () => {
  let timeline = createTimeline();
  timeline = addTimelineClip(timeline, { kind: "video", sourceId: "v", name: "V.mp4", duration: 6, startSec: 1 });
  const videoId = timeline.clips[0].id;
  timeline = setTimelineClipVolume(timeline, videoId, 0.8);
  const next = detachAudioFromClip(timeline, videoId);
  assert.equal(next.clips.length, 2);
  const video = next.clips.find((clip) => clip.id === videoId);
  const audioClip = next.clips.find((clip) => clip.kind === "audio");
  const audioTrack = next.tracks.find((track) => track.kind === "audio");
  assert.equal(video.volume, 0);
  assert.equal(audioClip.trackId, audioTrack.id);
  assert.equal(audioClip.sourceId, "v");
  assert.equal(audioClip.volume, 0.8);
  assert.equal(audioClip.startSec, 1);
  assert.equal(audioClip.outSec, 6);
  const plan = layersAt(next, 2);
  assert.equal(plan.visuals[0].clip.id, videoId);
  assert.equal(plan.audio.length, 1);
  assert.equal(plan.audio[0].clip.id, audioClip.id);
  assert.equal(detachAudioFromClip(next, audioClip.id), next);
  const lockedTimeline = updateTrack(timeline, audioTrack.id, { locked: true });
  assert.equal(detachAudioFromClip(lockedTimeline, videoId), lockedTimeline);
});

test("projects keep audio and image media, and voice clips stay bound to the prompter recording", () => {
  const base = createProject({ name: "Editor test", aspect: "16:9" });
  assert.deepEqual(base.media, []);
  const media = [
    { id: "song", name: "song.mp3", caption: "", duration: 20, inSec: 0, outSec: 20, size: 1000, type: "audio/mpeg" },
    { id: "pic", name: "pic.png", caption: "", duration: 5, inSec: 0, outSec: 5, size: 500, type: "image/png" },
    { id: "hidden-video", name: "v.mp4", caption: "", duration: 5, inSec: 0, outSec: 5, size: 500, type: "video/mp4" },
  ];
  const audioTrack = base.timeline.tracks.find((track) => track.kind === "audio");
  const videoTrack = base.timeline.tracks.find((track) => track.kind === "video");
  let timeline = addTimelineClip(base.timeline, {
    kind: "audio",
    sourceId: "song",
    name: "song.mp3",
    duration: 20,
    trackId: audioTrack.id,
  });
  timeline = addTimelineClip(timeline, {
    kind: "audio",
    sourceId: VOICE_MEDIA_ID,
    name: "Voice",
    duration: 40,
    trackId: audioTrack.id,
  });
  timeline = addTimelineClip(timeline, {
    kind: "image",
    sourceId: "pic",
    name: "pic.png",
    duration: 5,
    trackId: videoTrack.id,
  });
  const ghost = { ...timeline.clips[0], id: "ghost", sourceId: "missing" };
  const saved = { ...base, media, timeline: { ...timeline, clips: [...timeline.clips, ghost] } };
  const parsed = sanitizeProject(JSON.parse(JSON.stringify(saved)));
  assert.equal(parsed.media.length, 2);
  assert.equal(parsed.media.some((item) => item.id === "hidden-video"), false);
  const ids = parsed.timeline.clips.map((clip) => clip.sourceId);
  assert.ok(ids.includes("song"));
  assert.ok(ids.includes(VOICE_MEDIA_ID));
  assert.ok(ids.includes("pic"));
  assert.equal(ids.includes("missing"), false);
  assert.equal(parsed.timeline.clips.find((clip) => clip.sourceId === VOICE_MEDIA_ID).outSec, 40);
  const old = sanitizeProject({ name: "Old", clips: [] });
  assert.deepEqual(old.media, []);
});

test("speed curves keep the clip length and bend source time", () => {
  assert.equal(speedCurveFactor("", 0.5), 1);
  assert.ok(speedCurveTotal("montage") > 0);
  assert.ok(speedCurveFactor("montage", 0.5) > 1);
  assert.ok(speedCurveFactor("hero", 0.5) < 1);
  assert.ok(speedCurveFactor("bullet", 0.2) < speedCurveFactor("bullet", 0.8));

  const base = addTimelineClip(createTimeline(), { kind: "video", sourceId: "v", name: "V.mp4", duration: 10 });
  const id = base.clips[0].id;
  assert.equal(base.clips[0].speedCurve, "");
  const montage = setTimelineClipSpeedCurve(base, id, "montage");
  const clip = montage.clips[0];
  assert.equal(clip.speedCurve, "montage");
  assert.equal(timelineClipLength(clip), 10);
  assert.equal(timelineDuration(montage), 10);
  assert.equal(sourceOffsetAt(clip, 0), 0);
  assert.ok(Math.abs(sourceOffsetAt(clip, 10) - 10) < 0.01);
  assert.ok(sourceOffsetAt(clip, 5) > 5);
  const early = layersAt(montage, 0.1).visuals.find((layer) => layer.clip.id === id);
  const middle = layersAt(montage, 5).visuals.find((layer) => layer.clip.id === id);
  assert.ok(early && middle);
  assert.ok(early.rate < 1);
  assert.ok(early.sourceTime < 0.1);
  assert.ok(middle.rate > 1);
  assert.ok(sourceOffsetAt(clip, 2) < 2);
  assert.equal(setTimelineClipSpeedCurve(base, id, "nope").clips[0].speedCurve, "");

  const text = addTimelineClip(createTimeline(), { kind: "text", text: "Hi", name: "Hi" });
  assert.equal(setTimelineClipSpeedCurve(text, text.clips[0].id, "hero"), text);
  const audio = addTimelineClip(createTimeline(), { kind: "audio", sourceId: "a", name: "A.wav", duration: 4 });
  assert.equal(setTimelineClipSpeedCurve(audio, audio.clips[0].id, "hero").clips[0].speedCurve, "hero");
});

test("crop, mirror, chroma and mask stay in range", () => {
  const base = addTimelineClip(createTimeline(), { kind: "video", sourceId: "v", name: "V.mp4", duration: 6 });
  const id = base.clips[0].id;
  let next = setTimelineClipCrop(base, id, { left: 2, right: 0.6, top: -1 });
  assert.equal(next.clips[0].crop.left, MAX_CROP_EDGE);
  assert.equal(next.clips[0].crop.right, MAX_CROP_EDGE);
  assert.equal(next.clips[0].crop.top, 0);
  next = setTimelineClipCrop(next, id, { left: 0.4, right: 0.9 });
  assert.ok(next.clips[0].crop.left + next.clips[0].crop.right <= 0.9001);
  assert.equal(setTimelineClipCrop(base, id, { left: 0 }), base);

  const mirrored = setTimelineClipMirror(base, id, true);
  assert.equal(mirrored.clips[0].mirror, true);
  assert.equal(setTimelineClipMirror(mirrored, id, true), mirrored);

  let keyed = setTimelineClipChroma(base, id, { on: true, color: "#zzz", tolerance: 5 });
  assert.equal(keyed.clips[0].chroma.on, true);
  assert.equal(keyed.clips[0].chroma.color, "#00b140");
  assert.equal(keyed.clips[0].chroma.tolerance, MAX_CHROMA_TOLERANCE);
  keyed = setTimelineClipChroma(keyed, id, { color: "#0047ab", tolerance: 0 });
  assert.equal(keyed.clips[0].chroma.color, "#0047ab");
  assert.equal(keyed.clips[0].chroma.tolerance, MIN_CHROMA_TOLERANCE);

  assert.equal(setTimelineClipMask(base, id, "circle").clips[0].mask, "circle");
  assert.equal(setTimelineClipMask(base, id, "bad").clips[0].mask, "");
  assert.equal(setTimelineClipMirror(base, id, true).clips[0].mask, "");

  const image = addTimelineClip(createTimeline(), { kind: "image", sourceId: "i", name: "I.png", duration: 3 });
  assert.equal(setTimelineClipChroma(image, image.clips[0].id, { on: true }).clips[0].chroma.on, true);
  assert.equal(setTimelineClipMask(image, image.clips[0].id, "rounded").clips[0].mask, "rounded");

  const text = addTimelineClip(createTimeline(), { kind: "text", text: "Hi", name: "Hi" });
  assert.equal(setTimelineClipMirror(text, text.clips[0].id, true), text);
  assert.equal(setTimelineClipChroma(text, text.clips[0].id, { on: true }), text);
  assert.equal(setTimelineClipMask(text, text.clips[0].id, "circle"), text);
  assert.equal(setTimelineClipCrop(text, text.clips[0].id, { left: 0.2 }), text);

  const junk = {
    ...base,
    clips: [
      {
        ...base.clips[0],
        mirror: true,
        mask: "circle",
        crop: { left: 9, right: -2, top: "x", bottom: 0.1 },
        chroma: { on: 1, color: "bad", tolerance: 42 },
        speedCurve: "wobble",
      },
    ],
  };
  const clean = sanitizeTimeline(junk).clips[0];
  assert.equal(clean.mirror, true);
  assert.equal(clean.mask, "circle");
  assert.equal(clean.crop.left, MAX_CROP_EDGE);
  assert.equal(clean.crop.right, 0);
  assert.equal(clean.crop.top, 0);
  assert.equal(clean.crop.bottom, 0.1);
  assert.equal(clean.chroma.on, true);
  assert.equal(clean.chroma.tolerance, MAX_CHROMA_TOLERANCE);
  assert.equal(clean.speedCurve, "");
});

test("text style keeps font, outline, shadow and animation", () => {
  const base = addTimelineClip(createTimeline(), { kind: "text", text: "Title", name: "Title" });
  const id = base.clips[0].id;
  assert.equal(base.clips[0].textStyle.font, "sans");
  assert.equal(base.clips[0].textStyle.outline, 0);
  assert.equal(base.clips[0].textStyle.shadow, false);
  assert.equal(base.clips[0].textStyle.animation, "");

  let next = setTimelineClipTextStyle(base, id, {
    font: "serif",
    outline: 0.5,
    outlineColor: "#ffd166",
    shadow: true,
    animation: "typewriter",
  });
  const style = next.clips[0].textStyle;
  assert.equal(style.font, "serif");
  assert.equal(style.outline, MAX_TEXT_OUTLINE);
  assert.equal(style.outlineColor, "#ffd166");
  assert.equal(style.shadow, true);
  assert.equal(style.animation, "typewriter");

  next = setTimelineClipTextStyle(next, id, { font: "comic", animation: "spin", outline: -2, outlineColor: "nope" });
  assert.equal(next.clips[0].textStyle.font, "serif");
  assert.equal(next.clips[0].textStyle.animation, "typewriter");
  assert.equal(next.clips[0].textStyle.outline, 0);
  assert.equal(next.clips[0].textStyle.outlineColor, "#ffd166");

  const video = addTimelineClip(createTimeline(), { kind: "video", sourceId: "v", name: "V.mp4", duration: 4 });
  assert.equal(setTimelineClipTextStyle(video, video.clips[0].id, { shadow: true }), video);
});

test("markers can be added, snapped to and removed", () => {
  let timeline = createTimeline();
  assert.deepEqual(timeline.markers, []);
  const added = addMarker(timeline, 3.456);
  assert.equal(added.markers.length, 1);
  assert.equal(added.markers[0].atSec, 3.46);
  assert.equal(added.markers[0].label, "Marker 1");
  timeline = addMarkers(added, [6, 9.999, -4, Number.NaN], "Beat");
  assert.deepEqual(
    timeline.markers.map((marker) => marker.label),
    ["Marker 1", "Beat 1", "Beat 2"]
  );
  const candidates = snapCandidates(timeline);
  assert.ok(candidates.includes(6));
  assert.equal(snapTime(5.94, candidates, 0.1), 6);
  assert.equal(snapTime(5.5, candidates, 0.1), 5.5);

  const removed = removeMarker(timeline, timeline.markers[1].id);
  assert.equal(removed.markers.length, 2);
  assert.equal(removed.markers.some((marker) => marker.label === "Beat 1"), false);
  assert.equal(removeMarker(removed, "missing"), removed);

  let full = createTimeline();
  for (let i = 0; i < MAX_MARKERS + 10; i += 1) full = addMarker(full, i * 0.5);
  assert.equal(full.markers.length, MAX_MARKERS);
  const dirty = sanitizeTimeline({
    ...timeline,
    markers: [
      { id: "a", atSec: 2, label: "OK" },
      { id: "b", atSec: "bad" },
      { id: "a", atSec: 5, label: "Two" },
      null,
      ...Array.from({ length: MAX_MARKERS + 5 }, (_, i) => ({ id: `m${i}`, atSec: i, label: "M" })),
    ],
  });
  assert.equal(dirty.markers.length, MAX_MARKERS);
  assert.ok(dirty.markers.some((marker) => marker.label === "OK"));
  assert.equal(new Set(dirty.markers.map((marker) => marker.id)).size, dirty.markers.length);
});

test("bulk clip edits: delete, ripple delete, close gaps and cut ranges", () => {
  const audioTrack = createTimeline().tracks.find((track) => track.kind === "audio");
  const build = () => {
    let timeline = createTimeline();
    timeline = addTimelineClip(timeline, { kind: "video", sourceId: "v", name: "A", duration: 4, startSec: 0, id: "a" });
    timeline = addTimelineClip(timeline, { kind: "video", sourceId: "v", name: "B", duration: 4, startSec: 6, id: "b" });
    timeline = addTimelineClip(timeline, { kind: "video", sourceId: "v", name: "C", duration: 4, startSec: 12, id: "c" });
    timeline = addTimelineClip(timeline, {
      kind: "audio",
      sourceId: "s",
      name: "Song",
      duration: 20,
      startSec: 0,
      trackId: audioTrack.id,
      id: "song",
    });
    return timeline;
  };

  const base = build();
  const plain = removeTimelineClips(base, ["b", "missing"]);
  assert.equal(plain.clips.some((clip) => clip.id === "b"), false);
  assert.equal(plain.clips.find((clip) => clip.id === "c").startSec, 12);
  assert.equal(removeTimelineClips(base, ["missing"]), base);

  const rippled = rippleRemoveTimelineClips(base, ["a"]);
  assert.equal(rippled.clips.some((clip) => clip.id === "a"), false);
  assert.equal(rippled.clips.find((clip) => clip.id === "b").startSec, 2);
  assert.equal(rippled.clips.find((clip) => clip.id === "c").startSec, 8);
  assert.equal(rippled.clips.find((clip) => clip.id === "song").startSec, 0);

  const closed = closeTimelineGaps(base);
  assert.equal(closed.clips.find((clip) => clip.id === "b").startSec, 4);
  assert.equal(closed.clips.find((clip) => clip.id === "c").startSec, 8);
  assert.equal(closeTimelineGaps(closed), closed);
  const videoTrackId = base.tracks.find((track) => track.kind === "video").id;
  const locked = updateTrack(base, videoTrackId, { locked: true });
  assert.equal(closeTimelineGaps(locked), locked);
  assert.equal(rippleRemoveTimelineClips(locked, ["b"]), locked);

  const cut = cutTimelineRanges(base, [{ startSec: 3, endSec: 5 }]);
  const videoClips = cut.clips
    .filter((clip) => clip.kind === "video")
    .sort((a, b) => a.startSec - b.startSec);
  assert.equal(videoClips.length, 3);
  assert.equal(videoClips[0].startSec, 0);
  assert.equal(timelineClipEnd(videoClips[0]), 3);
  assert.equal(videoClips[1].startSec, 4);
  assert.equal(timelineClipEnd(videoClips[1]), 8);
  assert.equal(videoClips[2].startSec, 10);
  assert.equal(timelineClipEnd(videoClips[2]), 14);
  const songPieces = cut.clips.filter((clip) => clip.sourceId === "s");
  assert.equal(songPieces.length, 2);
  assert.equal(Math.max(...songPieces.map((clip) => timelineClipEnd(clip))), 18);
  assert.equal(cutTimelineRanges(base, []), base);
  assert.equal(cutTimelineRanges(base, [{ startSec: 4, endSec: 4.01 }]), base);
  const lockedCut = cutTimelineRanges(locked, [{ startSec: 3, endSec: 5 }]);
  assert.equal(lockedCut.clips.find((clip) => clip.id === "b").startSec, 6);
  const lockedSong = lockedCut.clips.filter((clip) => clip.sourceId === "s");
  assert.equal(lockedSong.length, 2);
  assert.equal(Math.max(...lockedSong.map((clip) => timelineClipEnd(clip))), 18);
});

test("captions: parse, split, map to a clip and add to a track", () => {
  const parsed = parseTranscriptResponse({
    segments: [
      { start: 0, end: 2, text: "  Hello   there " },
      { start: 2, end: 2, text: "bad" },
      { start: 2.5, end: 1, text: "backwards" },
      { start: 3, end: 4, text: "   " },
    ],
  });
  assert.deepEqual(parsed, [{ start: 0, end: 2, text: "Hello there" }]);
  assert.deepEqual(parseTranscriptResponse({ words: [{ word: " Hi", start: 0.2, end: 0.4 }] }), [
    { start: 0.2, end: 0.4, text: "Hi" },
  ]);
  assert.deepEqual(parseTranscriptResponse({ text: " Plain words " }), [{ start: 0, end: 0, text: "Plain words" }]);
  assert.deepEqual(parseTranscriptResponse(null), []);

  const longText = Array.from({ length: 24 }, (_, i) => `word${i}`).join(" ");
  const pieces = splitLongSegments([{ start: 1, end: 11, text: longText }]);
  assert.ok(pieces.length >= 3);
  assert.ok(pieces.every((piece) => piece.text.length <= 42));
  assert.equal(pieces[0].start, 1);
  assert.equal(pieces[pieces.length - 1].end, 11);
  for (let i = 1; i < pieces.length; i += 1) assert.equal(pieces[i].start, pieces[i - 1].end);
  assert.equal(pieces.map((piece) => piece.text).join(" "), longText);
  assert.deepEqual(splitLongSegments([{ start: 0, end: 2, text: "Short line" }]), [
    { start: 0, end: 2, text: "Short line" },
  ]);

  const cues = cuesForClip(
    [
      { start: 0, end: 1, text: "Before" },
      { start: 0.5, end: 1.5, text: "Cut at the start" },
      { start: 4, end: 6, text: "Outside" },
    ],
    { startSec: 5, inSec: 1, outSec: 3, speed: 2 }
  );
  assert.deepEqual(cues, [{ startSec: 5, endSec: 5.25, text: "Cut at the start" }]);

  const empty = createTimeline();
  const none = addCaptionClips(empty, []);
  assert.equal(none.timeline, empty);
  assert.equal(none.added, 0);

  const built = addCaptionClips(empty, [
    { startSec: 0, endSec: 2, text: "First caption" },
    { startSec: 2.5, endSec: 4, text: "Second caption" },
    { startSec: 1, endSec: 3, text: "Clashes with the first" },
  ]);
  assert.equal(built.added, 3);
  const captionTrack = built.timeline.tracks.find((track) => /caption/i.test(track.name));
  assert.ok(captionTrack);
  assert.equal(captionTrack.kind, "text");
  const clips = transcriptClips(built.timeline);
  assert.equal(clips.length, 3);
  assert.deepEqual(clips.map((clip) => clip.text), ["First caption", "Clashes with the first", "Second caption"]);
  assert.equal(clips[1].startSec, 2);
  assert.equal(clips[1].endSec, 3);
  assert.equal(clips[2].startSec, 3);
  assert.equal(clips[2].endSec, 4);
  assert.equal(transcriptText(built.timeline), "First caption\nClashes with the first\nSecond caption");
  const firstClip = built.timeline.clips.find((clip) => clip.text === "First caption");
  assert.equal(firstClip.kind, "text");
  assert.equal(firstClip.textStyle.size, CAPTION_STYLE.size);
  assert.equal(firstClip.textStyle.background, true);
  assert.equal(firstClip.textStyle.weight, CAPTION_STYLE.weight);
});

test("sound analysis: peaks, gain, pauses, beats, reverse and WAV", () => {
  const rate = 8000;
  const sample = (seconds, length, fn) => {
    const out = new Float32Array(Math.round(seconds * rate));
    for (let i = 0; i < out.length; i += 1) out[i] = fn(i / rate);
    return out;
  };
  const tone = (amp) => (t) => Math.sin(2 * Math.PI * 220 * t) * amp;
  const toneThenGap = sample(3, 1, (t) => (t < 1 || t >= 2 ? tone(0.5)(t) : 0));
  assert.deepEqual(waveformPeaks(toneThenGap, 3), [1, 0, 1]);
  assert.equal(waveformPeaks(new Float32Array(0), 3).length, 3);
  assert.deepEqual(waveformPeaks(new Float32Array(10), 2), [0, 0]);

  const left = new Float32Array([0.4, 0.2, 0.6]);
  const right = new Float32Array([0.6, 0.6, 0.6]);
  const mix = monoMix([left, right]);
  assert.ok(Math.abs(mix[0] - 0.5) < 0.001);
  assert.ok(Math.abs(activeLevel(sample(1, 1, tone(0.2)), rate) - 0.1414) < 0.01);
  const quiet = normaliseGain(sample(2, 1, tone(0.1)), rate);
  assert.ok(quiet > 1.6 && quiet < 1.95);
  assert.equal(normaliseGain(sample(2, 1, tone(0.95)), rate), 0.25);
  assert.equal(normaliseGain(new Float32Array(800), rate), 1);

  const pauses = findPauses(toneThenGap, rate);
  assert.equal(pauses.length, 1);
  assert.ok(Math.abs(pauses[0].startSec - 1.15) < 0.05);
  assert.ok(Math.abs(pauses[0].endSec - 1.85) < 0.05);
  assert.equal(findPauses(toneThenGap, rate, { minPauseSec: 1.5 }).length, 0);
  assert.equal(findPauses(sample(1, 1, tone(0.4)), rate).length, 0);
  assert.equal(findPauses(new Float32Array(800), rate).length, 0);

  const beatsSignal = sample(2.2, 1, (t) => {
    const phase = t % 0.5;
    return phase < 0.08 ? Math.sin(2 * Math.PI * 440 * t) * 0.8 : 0;
  });
  const beats = detectBeats(beatsSignal, rate);
  assert.ok(beats.length >= 3 && beats.length <= 6);
  for (const beat of beats) {
    const nearest = Math.round(beat / 0.5) * 0.5;
    assert.ok(Math.abs(beat - nearest) <= 0.15, `beat ${beat} is not near a pulse`);
  }
  assert.deepEqual(detectBeats(new Float32Array(10), rate), []);

  const reversed = reverseChannels([left, right]);
  const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} is not ${expected}`);
  [0.6, 0.2, 0.4].forEach((value, index) => near(reversed[0][index], value));
  [0.6, 0.6, 0.6].forEach((value, index) => near(reversed[1][index], value));
  [0.4, 0.2, 0.6].forEach((value, index) => near(left[index], value));

  const wav = encodeWav([new Float32Array([0, 0.5, -0.5])], rate);
  assert.equal(wav.length, 44 + 6);
  const text = (from, to) => String.fromCharCode(...wav.slice(from, to));
  assert.equal(text(0, 4), "RIFF");
  assert.equal(text(8, 12), "WAVE");
  assert.equal(text(12, 16), "fmt ");
  assert.equal(text(36, 40), "data");
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  assert.equal(view.getUint16(22, true), 1);
  assert.equal(view.getUint32(24, true), rate);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(view.getUint32(40, true), 6);
  assert.equal(view.getInt16(44, true), 0);
  assert.equal(view.getInt16(46, true), 16384);
  assert.equal(view.getInt16(48, true), -16383);
  const stereo = encodeWav([new Float32Array([1, 1]), new Float32Array([-1, -1])], 44100);
  assert.equal(stereo.length, 44 + 8);
  const stereoView = new DataView(stereo.buffer, stereo.byteOffset, stereo.byteLength);
  assert.equal(stereoView.getUint16(22, true), 2);
  assert.equal(stereoView.getInt16(44, true), 32767);
  assert.equal(stereoView.getInt16(46, true), -32767);
});

test("export options: MP4 first, frame rates and bitrates", () => {
  assert.ok(EXPORT_MIME_CANDIDATES[0].startsWith("video/mp4"));
  assert.equal(EXPORT_MIME_CANDIDATES.length, MP4_MIME_CANDIDATES.length + WEBM_MIME_CANDIDATES.length);
  assert.ok(EXPORT_MIME_CANDIDATES.lastIndexOf("video/mp4") < EXPORT_MIME_CANDIDATES.indexOf("video/webm"));
  assert.ok(MP4_MIME_CANDIDATES.every((type) => type.startsWith("video/mp4")));
  assert.deepEqual(EXPORT_FORMATS.map((entry) => entry.id), ["auto", "mp4", "webm"]);
  assert.deepEqual([...EXPORT_FRAME_RATES], [24, 30, 60]);
  assert.equal(exportFrameRate(24), 24);
  assert.equal(exportFrameRate(60), 60);
  assert.equal(exportFrameRate(50), 30);
  assert.equal(exportFrameRate(Number.NaN), 30);
  assert.equal(exportBitrateById("high").multiplier, 1.5);
  assert.equal(exportBitrateById("max").multiplier, 2);
  assert.equal(exportBitrateById("unknown").id, "auto");
  assert.equal(EXPORT_BITRATES.length, 3);
  const quality = exportQualityById("standard");
  const normal = estimateExportBytes(10, quality, "auto");
  const high = estimateExportBytes(10, quality, "high");
  assert.ok(high > normal);
  assert.equal(estimateExportBytes(0, quality), 0);
  assert.deepEqual(exportFormatSupport(), { mp4: false, webm: false });
});

test("short builder: chosen pieces from clips make a new vertical project with a media copy map", () => {
  const source = createProject({ name: "Source", templateId: BLANK_TEMPLATE_ID, aspect: "16:9" });
  source.clips = [
    { id: "clip-a", name: "clip-a.mp4", caption: "hello", duration: 20, inSec: 2, outSec: 12, size: 100, type: "video/mp4" },
    { id: "clip-b", name: "clip-b.mp4", caption: "", duration: 8, inSec: 0, outSec: 8, size: 50, type: "video/mp4" },
  ];
  const built = buildShortProject(
    source,
    [
      { clipId: "clip-a", inSec: 3, outSec: 8 },
      { clipId: "clip-b", inSec: 1, outSec: 4.5 },
    ],
    { name: "My Short", platform: "tiktok", id: "proj-short", now: 1000, brand: DEFAULT_BRAND }
  );
  assert.ok(built);
  assert.equal(built.project.id, "proj-short");
  assert.equal(built.project.name, "My Short");
  assert.equal(built.project.aspect, "9:16");
  assert.equal(built.project.clips.length, 2);
  assert.equal(built.project.clips[0].inSec, 3);
  assert.equal(built.project.clips[0].outSec, 8);
  assert.equal(clipLength(built.project.clips[0]), 5);
  assert.equal(clipLength(built.project.clips[1]), 3.5);
  assert.notEqual(built.project.clips[0].id, "clip-a");
  assert.notEqual(built.project.clips[0].id, built.project.clips[1].id);
  assert.deepEqual(built.media, [
    { fromId: "clip-a", toId: built.project.clips[0].id },
    { fromId: "clip-b", toId: built.project.clips[1].id },
  ]);
  assert.equal(built.project.timeline.clips.length, 2);
  assert.equal(source.clips.length, 2);
  assert.equal(source.clips[0].outSec, 12);
});

test("short builder: platform aspects, clamped ranges and empty picks", () => {
  assert.deepEqual(
    SHORT_PLATFORMS.map((item) => item.id),
    ["youtube-shorts", "tiktok", "instagram-reels", "youtube"]
  );
  assert.equal(new Set(SHORT_PLATFORMS.map((item) => item.id)).size, 4);
  assert.ok(isShortPlatform("tiktok"));
  assert.equal(isShortPlatform("vimeo"), false);
  const source = createProject({ name: "Source", templateId: BLANK_TEMPLATE_ID, aspect: "16:9" });
  source.clips = [
    { id: "clip-a", name: "a.mp4", caption: "", duration: 10, inSec: 0, outSec: 10, size: 10, type: "video/mp4" },
  ];
  const wide = buildShortProject(source, [{ clipId: "clip-a", inSec: 0, outSec: 5 }], { platform: "youtube" });
  assert.ok(wide);
  assert.equal(wide.project.aspect, "16:9");
  assert.ok(wide.project.name.includes("YouTube"));
  const clamped = buildShortProject(source, [{ clipId: "clip-a", inSec: 8, outSec: 99 }], {
    platform: "youtube-shorts",
  });
  assert.ok(clamped);
  assert.equal(clamped.project.clips[0].outSec, 10);
  assert.equal(clipLength(clamped.project.clips[0]), 2);
  assert.equal(buildShortProject(source, [], {}), null);
  assert.equal(buildShortProject(source, [{ clipId: "missing", inSec: 0, outSec: 4 }], {}), null);
  const empty = createProject({ name: "Empty", templateId: BLANK_TEMPLATE_ID, aspect: "16:9" });
  assert.equal(buildShortProject(empty, [{ clipId: "clip-a", inSec: 0, outSec: 4 }], {}), null);
});
