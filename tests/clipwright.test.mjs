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
  DEFAULT_FRAME,
  MAX_BORDER_WIDTH,
  TRACK_COLOR_CHOICES,
  TRACK_KINDS,
  TRACK_KIND_LABELS,
  MAX_TRACKS,
  allowedTrackKinds,
  clearTrackClips,
  clipsOnTrack,
  duplicateTrack,
  renameMarker,
  toggleTrackGroupWithAbove,
  MAX_HOLD_SECONDS,
  MAX_SPEED,
  MIN_SPEED,
  TIMELINE_PROPERTIES,
  applySpeedRampPreset,
  clearSpeedRamp,
  frameBlendAlpha,
  hasSpeedRamp,
  setTimelineClipHold,
  setTimelineClipPlayback,
  speedRampFactor,
  MAX_CHROMA_TOLERANCE,
  MAX_CORNER_RADIUS,
  MAX_CORNER_SHIFT,
  MAX_CROP_EDGE,
  MAX_FRAME_SIZE,
  MAX_PERSPECTIVE,
  MAX_SHADOW_BLUR,
  MIN_FRAME_SIZE,
  motionBlurPixels,
  pinQuad,
  setTimelineClipFrame,
  sourceCropRect,
  MAX_MARKERS,
  MAX_NEST_DEPTH,
  MAX_REPEAT,
  MAX_TRACK_NOTE,
  MAX_TEXT_OUTLINE,
  MIN_CHROMA_TOLERANCE,
  CLIP_GROUP_PREFIX,
  LINK_GROUP_PREFIX,
  areClipsGrouped,
  clipCycleLength,
  clipSourceTimeAt,
  clipsInGroup,
  groupTimelineClips,
  linkTimelineClips,
  nestTimelineClips,
  reverseTimelineClipOrder,
  setTimelineClipDuration,
  setTimelineClipRepeat,
  setTimelineClipReverse,
  ungroupTimelineClips,
  unlinkTimelineClips,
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
  TRANSITION_GROUPS,
  TRANSITION_DIRECTIONS,
  TRANSITION_EASES,
  applyTransitionToAllCuts,
  isTransitionKind,
  nextAdjacentClip,
  removeTimelineClipTransition,
  rippleTrimTimelineClip,
  rollTimelineEdit,
  slideTimelineClip,
  slipTimelineClip,
  transitionCategory,
  transitionEasedProgress,
  transitionFrameIn,
  transitionFrameOut,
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
  duplicateKeyframe,
  keyframeBaseValue,
  keyframedColor,
  motionPathPoints,
  neighborKeyframe,
  pasteKeyframe,
  updateKeyframe,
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

  // A cut keeps keyframes, fades and the transition on the half where they started or ended.
  let cut = createTimeline();
  cut = addTimelineClip(cut, { kind: "video", sourceId: "clip-c", name: "C.mp4", duration: 10, inSec: 0, outSec: 10 });
  const cutId = cut.clips[0].id;
  cut = setTimelineClipTransition(cut, cutId, { type: "crossfade", sec: 1 });
  cut = setTimelineClipFade(cut, cutId, { inSec: 0.4, outSec: 0.6 });
  cut = addKeyframe(cut, cutId, { property: "opacity", atSec: 0, value: 0 });
  cut = addKeyframe(cut, cutId, { property: "opacity", atSec: 4, value: 1 });
  cut = addKeyframe(cut, cutId, { property: "opacity", atSec: 8, value: 0.2 });
  cut = splitTimelineClip(cut, cutId, 5);
  assert.equal(cut.clips.length, 2);
  const leftCut = cut.clips.find((clip) => clip.id === cutId);
  const rightCut = cut.clips.find((clip) => clip.id !== cutId);
  assert.equal(leftCut.outSec, 5);
  assert.equal(rightCut.inSec, 5);
  assert.equal(leftCut.fadeInSec, 0.4);
  assert.equal(leftCut.fadeOutSec, 0);
  assert.equal(rightCut.fadeInSec, 0);
  assert.equal(rightCut.fadeOutSec, 0.6);
  assert.equal(leftCut.transition, "crossfade");
  assert.equal(rightCut.transition, "");
  assert.equal(keyframedValue(leftCut, "opacity", 1, 5), 0.8);
  assert.equal(keyframedValue(rightCut, "opacity", 1, 0), 0.8);
  assert.equal(keyframedValue(rightCut, "opacity", 1, 3), 0.2);
  assert.deepEqual(
    rightCut.keyframes.filter((frame) => frame.property === "opacity").map((frame) => frame.atSec),
    [0, 3]
  );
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

test("reverse, loop and exact length change the clip length and the frame source time", () => {
  assert.equal(MAX_REPEAT, 20);
  const timeline = addTimelineClip(createTimeline(), { kind: "video", sourceId: "v", name: "V.mp4", duration: 6, id: "v" });
  const base = timeline.clips[0];
  assert.equal(base.reverse, false);
  assert.equal(base.repeat, 1);
  assert.equal(base.groupId, "");
  assert.equal(base.nest, null);
  assert.equal(clipCycleLength(base), 6);
  assert.equal(timelineClipLength(base), 6);

  // Reverse plays from the out point back to the in point and carries no sound layer.
  const reversed = setTimelineClipReverse(timeline, "v", true);
  assert.equal(reversed.clips[0].reverse, true);
  assert.equal(clipSourceTimeAt(reversed.clips[0], 0), 6);
  assert.equal(clipSourceTimeAt(reversed.clips[0], 2), 4);
  assert.equal(layersAt(reversed, 1).visuals[0].sourceTime, 5);
  assert.equal(layersAt(reversed, 1).audio.length, 0);
  assert.equal(layersAt(timeline, 1).audio.length, 1);
  assert.equal(setTimelineClipReverse(timeline, "v", false), timeline);

  // Loop repeats the span and starts each pass at the in point.
  const looped = setTimelineClipRepeat(timeline, "v", 3);
  assert.equal(looped.clips[0].repeat, 3);
  assert.equal(timelineClipLength(looped.clips[0]), 18);
  assert.equal(timelineDuration(looped), 18);
  assert.equal(clipSourceTimeAt(looped.clips[0], 7), 1);
  assert.equal(clipSourceTimeAt(looped.clips[0], 13), 1);
  assert.equal(layersAt(looped, 7).visuals[0].sourceTime, 1);
  assert.ok(Math.abs(layersAt(looped, 7).visuals[0].progress - 1 / 6) < 0.001);
  const reversedLoop = setTimelineClipReverse(looped, "v", true);
  assert.equal(clipSourceTimeAt(reversedLoop.clips[0], 7), 5);
  assert.equal(setTimelineClipRepeat(looped, "v", 0).clips[0].repeat, 1);
  assert.equal(setTimelineClipRepeat(looped, "v", 99).clips[0].repeat, MAX_REPEAT);
  assert.equal(splitTimelineClip(looped, "v", 7), looped);
  assert.equal(splitTimelineClip(reversed, "v", 2), reversed);
  assert.equal(timelineClipLength(trimTimelineClip(looped, "v", { outSec: 3 }, 6).clips[0]), 9);

  // Exact length: media clips stop at the source end, text clips take any length.
  const short = setTimelineClipDuration(timeline, "v", 3, 6);
  assert.equal(short.clips[0].outSec, 3);
  assert.equal(timelineClipLength(short.clips[0]), 3);
  const tooLong = setTimelineClipDuration(timeline, "v", 20, 6);
  assert.equal(timelineClipLength(tooLong.clips[0]), 6);
  const loopLength = setTimelineClipDuration(looped, "v", 9, 6);
  assert.equal(loopLength.clips[0].repeat, 3);
  assert.equal(loopLength.clips[0].outSec, 3);
  assert.equal(timelineClipLength(loopLength.clips[0]), 9);
  const fastSet = setTimelineClipSpeed(timeline, "v", 2);
  const fastSized = setTimelineClipDuration(fastSet, "v", 2, 6);
  assert.equal(fastSized.clips[0].outSec, 4);
  assert.equal(timelineClipLength(fastSized.clips[0]), 2);
  const text = setTimelineClipDuration(addTimelineClip(createTimeline(), { kind: "text", text: "Title", id: "t" }), "t", 12);
  assert.equal(timelineClipLength(text.clips[0]), 12);
  assert.equal(setTimelineClipDuration(timeline, "v", 0, 6), timeline);

  // Saved values come back; bad values fall back to safe defaults.
  const saved = sanitizeTimeline({
    tracks: timeline.tracks,
    clips: [{ ...base, reverse: true, repeat: 4, groupId: "grp-x" }, { ...base, id: "b", repeat: 500, reverse: "yes" }],
  });
  assert.equal(saved.clips[0].reverse, true);
  assert.equal(saved.clips[0].repeat, 4);
  assert.equal(saved.clips[0].groupId, "grp-x");
  assert.equal(saved.clips[1].repeat, MAX_REPEAT);
  assert.equal(saved.clips[1].reverse, true);
});

test("clips link, group and unlink, a detached sound stays linked, and one track can reverse its order", () => {
  let timeline = createTimeline();
  timeline = addTimelineClip(timeline, { kind: "video", sourceId: "v", name: "V.mp4", duration: 6, id: "v" });
  timeline = addTimelineClip(timeline, { kind: "audio", sourceId: "a", name: "A.wav", duration: 6, id: "a", startSec: 0 });
  const linked = linkTimelineClips(timeline, ["v", "a"]);
  assert.ok(linked.clips.every((clip) => clip.groupId.startsWith(LINK_GROUP_PREFIX)));
  assert.equal(areClipsGrouped(linked.clips, LINK_GROUP_PREFIX), true);
  assert.equal(areClipsGrouped(linked.clips, CLIP_GROUP_PREFIX), false);
  assert.deepEqual(clipsInGroup(linked, linked.clips[0]).map((clip) => clip.id).sort(), ["a", "v"]);
  assert.equal(linkTimelineClips(timeline, ["v"]), timeline);
  const grouped = groupTimelineClips(linked, ["v", "a"]);
  assert.ok(grouped.clips.every((clip) => clip.groupId.startsWith(CLIP_GROUP_PREFIX)));
  assert.equal(areClipsGrouped(grouped.clips, CLIP_GROUP_PREFIX), true);
  const ungrouped = ungroupTimelineClips(grouped, ["v", "a"]);
  assert.ok(ungrouped.clips.every((clip) => clip.groupId === ""));
  const unlinked = unlinkTimelineClips(linkTimelineClips(ungrouped, ["v", "a"]), ["v", "a"]);
  assert.ok(unlinked.clips.every((clip) => clip.groupId === ""));
  assert.equal(unlinkTimelineClips(unlinked, ["v"]), unlinked);
  assert.equal(areClipsGrouped(unlinked.clips), false);
  assert.equal(clipsInGroup(timeline, timeline.clips[0]).length, 1);

  // Detach audio links the new sound clip to its picture.
  const detached = detachAudioFromClip(timeline, "v");
  const picture = detached.clips.find((clip) => clip.id === "v");
  const sound = detached.clips.find((clip) => clip.kind === "audio" && clip.name.includes("(audio)"));
  assert.ok(sound && picture.groupId.startsWith(LINK_GROUP_PREFIX) && picture.groupId === sound.groupId);
  assert.equal(clipsInGroup(detached, picture).length, 2);

  // Reverse order swaps clips on one unlocked track and keeps their start slots.
  let order = createTimeline();
  order = addTimelineClip(order, { kind: "image", sourceId: "i1", name: "One", duration: 2, startSec: 0, id: "one" });
  order = addTimelineClip(order, { kind: "image", sourceId: "i2", name: "Two", duration: 3, startSec: 2, id: "two" });
  order = addTimelineClip(order, { kind: "image", sourceId: "i3", name: "Three", duration: 2, startSec: 5, id: "three" });
  const reversedOrder = reverseTimelineClipOrder(order, ["one", "two", "three"]);
  assert.deepEqual(
    reversedOrder.clips.map((clip) => `${clip.id}@${clip.startSec}`),
    ["one@5", "two@2", "three@0"]
  );
  assert.equal(reverseTimelineClipOrder(order, ["one"]), order);
  const withText = addTimelineClip(order, { kind: "text", text: "Title", id: "t", startSec: 0 });
  assert.equal(reverseTimelineClipOrder(withText, ["one", "t"]), withText);
  assert.equal(reverseTimelineClipOrder(reversedOrder, ["one", "two", "three"]).clips.find((c) => c.id === "one").startSec, 0);
});

test("nesting clips turns them into one sequence clip that renders and exports like the clips inside", () => {
  let timeline = createTimeline();
  timeline = addTimelineClip(timeline, { kind: "image", sourceId: "red", name: "Red.png", duration: 4, startSec: 0, id: "red" });
  timeline = addTimelineClip(timeline, { kind: "image", sourceId: "green", name: "Green.png", duration: 4, startSec: 4, id: "green" });
  timeline = addTimelineClip(timeline, { kind: "text", text: "Hello", id: "title", startSec: 1 });
  assert.equal(nestTimelineClips(timeline, ["red"]), timeline);
  const nested = nestTimelineClips(timeline, ["red", "green", "title"], "Scene 1");
  assert.equal(nested.clips.length, 1);
  const nestClip = nested.clips[0];
  assert.equal(nestClip.kind, "nest");
  assert.equal(nestClip.name, "Scene 1");
  assert.equal(nestClip.startSec, 0);
  assert.equal(nestClip.outSec, 8);
  assert.equal(timelineDuration(nested), 8);
  assert.ok(nestClip.nest && nestClip.nest.clips.length === 3);
  assert.deepEqual(
    nestClip.nest.clips.map((clip) => `${clip.id}@${clip.startSec}`),
    ["red@0", "title@1", "green@4"]
  );
  assert.equal(nestClip.nest.clips.every((clip) => clip.groupId === ""), true);
  assert.equal(nestClip.nest.tracks.some((track) => track.kind === "video"), true);
  assert.equal(nestClip.nest.tracks.some((track) => track.kind === "text"), true);
  assert.equal(layersAt(nested, 5).visuals.map((layer) => layer.clip.id).join(","), "green");
  const atTwo = layersAt(nested, 2).visuals.map((layer) => layer.clip.id);
  assert.ok(atTwo.includes("red") && atTwo.includes("title"));

  // The nest clip's own frame carries the picture inside it.
  const scaled = setTimelineClipTransform(nested, nestClip.id, { x: 0.2, scale: 0.5, opacity: 0.8 });
  const inner = layersAt(scaled, 2).visuals.find((layer) => layer.clip.id === "red");
  assert.ok(inner);
  assert.ok(Math.abs(inner.x - 0.2) < 0.001);
  assert.ok(Math.abs(inner.scale - 0.5) < 0.001);
  assert.ok(Math.abs(inner.opacity - 0.8) < 0.001);
  assert.equal(setTimelineClipDuration(nested, nestClip.id, 3), nested);
  assert.equal(splitTimelineClip(nested, nestClip.id, 2), nested);

  // Nested sequences save and load, and bad or too deep nests are dropped.
  const saved = sanitizeTimeline(JSON.parse(JSON.stringify(nested)));
  assert.equal(saved.clips.length, 1);
  assert.equal(saved.clips[0].kind, "nest");
  assert.equal(saved.clips[0].nest.clips.length, 3);
  const broken = sanitizeTimeline({ tracks: nested.tracks, clips: [{ ...nestClip, nest: { tracks: [], clips: [] } }] });
  assert.equal(broken.clips.length, 0);
  const deepInner = { version: 2, tracks: nestClip.nest.tracks, clips: [{ ...nestClip, id: "inner" }], markers: [] };
  const deepMid = { version: 2, tracks: nestClip.nest.tracks, clips: [{ ...nestClip, id: "mid", nest: deepInner }], markers: [] };
  const tooDeep = sanitizeTimeline({ tracks: nested.tracks, clips: [{ ...nestClip, id: "outer", nest: deepMid }] });
  assert.equal(MAX_NEST_DEPTH, 2);
  assert.equal(tooDeep.clips.length, 0);
});

test("frame settings set fit, alignment, size, anchor, flips, border and picture look with limits", () => {
  const base = addTimelineClip(createTimeline(), { kind: "video", sourceId: "v", name: "V.mp4", duration: 6, id: "v" });
  const id = base.clips[0].id;
  const first = base.clips[0].frame;
  assert.equal(first.fit, "");
  assert.equal(first.alignX, "center");
  assert.equal(first.alignY, "middle");
  assert.equal(first.width, 1);
  assert.equal(first.height, 1);
  assert.equal(first.anchorX, 0.5);
  assert.equal(first.anchorY, 0.5);
  assert.equal(first.flipY, false);
  assert.equal(first.aspect, "");
  assert.equal(first.perspective, 0);
  assert.equal(first.borderWidth, 0);
  assert.equal(first.cornerRadius, 0);
  assert.equal(first.shadow, false);
  assert.equal(first.reflection, 0);
  assert.equal(first.motionBlur, 0);
  assert.deepEqual(first.corners, DEFAULT_FRAME.corners);

  let next = setTimelineClipFrame(base, id, {
    fit: "fit",
    alignX: "right",
    alignY: "top",
    width: 2.5,
    height: 0.5,
    anchorX: 1,
    anchorY: 0,
    flipY: true,
    aspect: "1:1",
  });
  const placed = next.clips[0].frame;
  assert.equal(placed.fit, "fit");
  assert.equal(placed.alignX, "right");
  assert.equal(placed.alignY, "top");
  assert.equal(placed.width, 2.5);
  assert.equal(placed.height, 0.5);
  assert.equal(placed.anchorX, 1);
  assert.equal(placed.anchorY, 0);
  assert.equal(placed.flipY, true);
  assert.equal(placed.aspect, "1:1");
  // The original clip keeps its own frame.
  assert.equal(base.clips[0].frame.fit, "");
  assert.equal(placed.corners.tlX, 0);

  // Out of range numbers fall back to the nearest allowed value.
  next = setTimelineClipFrame(next, id, {
    width: 99,
    height: 0,
    anchorX: 5,
    anchorY: -5,
    perspective: 500,
    borderWidth: 9,
    borderColor: "nope",
    cornerRadius: 9,
    shadow: true,
    shadowBlur: 9,
    shadowOffsetY: -9,
    shadowOpacity: 9,
    reflection: 9,
    motionBlur: -2,
    corners: { tlX: 3, tlY: -3 },
  });
  const clamped = next.clips[0].frame;
  assert.equal(clamped.width, MAX_FRAME_SIZE);
  assert.equal(clamped.height, MIN_FRAME_SIZE);
  assert.equal(clamped.anchorX, 1);
  assert.equal(clamped.anchorY, 0);
  assert.equal(clamped.perspective, MAX_PERSPECTIVE);
  assert.equal(clamped.borderWidth, MAX_BORDER_WIDTH);
  assert.equal(clamped.borderColor, "#ffffff");
  assert.equal(clamped.cornerRadius, MAX_CORNER_RADIUS);
  assert.equal(clamped.shadow, true);
  assert.equal(clamped.shadowBlur, MAX_SHADOW_BLUR);
  assert.equal(clamped.shadowOffsetY, -MAX_SHADOW_BLUR);
  assert.equal(clamped.shadowOpacity, 1);
  assert.equal(clamped.reflection, 1);
  assert.equal(clamped.motionBlur, 0);
  assert.equal(clamped.corners.tlX, MAX_CORNER_SHIFT);
  assert.equal(clamped.corners.tlY, -MAX_CORNER_SHIFT);
  // A corner patch keeps the other corner values.
  assert.equal(clamped.corners.brX, 0);
  assert.equal(clamped.corners.blY, 0);

  // Unknown fit, alignment and aspect names fall back to the defaults.
  const bad = setTimelineClipFrame(base, id, {
    fit: "bogus",
    alignX: "bogus",
    alignY: "bogus",
    aspect: "7:3",
    borderColor: "#ff6b8b",
  }).clips[0].frame;
  assert.equal(bad.fit, "");
  assert.equal(bad.alignX, "center");
  assert.equal(bad.alignY, "middle");
  assert.equal(bad.aspect, "");
  assert.equal(bad.borderColor, "#ff6b8b");
  assert.equal(setTimelineClipFrame(next, id, {}), next);

  // Text and other clips without a picture ignore frame changes.
  const text = addTimelineClip(createTimeline(), { kind: "text", text: "Hi", name: "Hi" });
  assert.equal(setTimelineClipFrame(text, text.clips[0].id, { fit: "fit" }), text);
  const audio = addTimelineClip(createTimeline(), { kind: "audio", sourceId: "a", name: "A.wav", duration: 4 });
  assert.equal(setTimelineClipFrame(audio, audio.clips[0].id, { reflection: 0.5 }), audio);

  // A save and load round trip keeps the frame, and junk values are clamped.
  const saved = sanitizeTimeline(JSON.parse(JSON.stringify(next)));
  assert.equal(saved.clips[0].frame.fit, "fit");
  assert.equal(saved.clips[0].frame.alignX, "right");
  assert.equal(saved.clips[0].frame.reflection, 1);
  assert.equal(saved.clips[0].frame.shadow, true);
  const junk = sanitizeTimeline({
    tracks: base.tracks,
    clips: [{ ...base.clips[0], frame: { fit: "stretch", width: 99, aspect: "1:1", corners: { tlX: 9 } } }],
  });
  assert.equal(junk.clips[0].frame.fit, "stretch");
  assert.equal(junk.clips[0].frame.width, MAX_FRAME_SIZE);
  assert.equal(junk.clips[0].frame.aspect, "1:1");
  assert.equal(junk.clips[0].frame.corners.tlX, MAX_CORNER_SHIFT);
  assert.equal(junk.clips[0].frame.corners.blY, 0);

  // Copy and split keep the frame settings.
  const copy = duplicateTimelineClip(next, id);
  assert.equal(copy.clips.length, 2);
  assert.deepEqual(copy.clips[1].frame, next.clips[0].frame);
  const cut = splitTimelineClip(next, id, 2);
  assert.equal(cut.clips.length, 2);
  assert.deepEqual(cut.clips[0].frame, next.clips[0].frame);
  assert.deepEqual(cut.clips[1].frame, next.clips[0].frame);
});

test("aspect crop, corner pin and motion blur helpers give the right picture area", () => {
  const crop0 = { left: 0, right: 0, top: 0, bottom: 0 };
  assert.deepEqual(sourceCropRect(crop0, "", 1600, 900), { x: 0, y: 0, w: 1, h: 1 });

  // A square crop of a wide picture keeps the middle and cuts the sides.
  const square = sourceCropRect(crop0, "1:1", 1600, 900);
  assert.ok(Math.abs(square.w - 0.5625) < 1e-6);
  assert.ok(Math.abs(square.x - 0.21875) < 1e-6);
  assert.ok(Math.abs(square.h - 1) < 1e-6);
  assert.ok(Math.abs(square.y) < 1e-6);

  // Free crop edges cut first, then a wide crop of a square picture cuts top and bottom.
  const wide = sourceCropRect({ left: 0.1, right: 0.1, top: 0, bottom: 0 }, "16:9", 1000, 1000);
  assert.ok(Math.abs(wide.x - 0.1) < 1e-6 && Math.abs(wide.w - 0.8) < 1e-6);
  assert.ok(Math.abs(wide.h - 0.45) < 1e-6 && Math.abs(wide.y - 0.275) < 1e-6);

  const rect = { x: -100, y: -50, w: 200, h: 100 };
  assert.deepEqual(pinQuad(rect, 0, DEFAULT_FRAME.corners), [
    { x: -100, y: -50 },
    { x: 100, y: -50 },
    { x: 100, y: 50 },
    { x: -100, y: 50 },
  ]);
  // Positive perspective narrows the top edge; negative perspective narrows the bottom edge.
  const top = pinQuad(rect, 100, DEFAULT_FRAME.corners);
  assert.ok(Math.abs(top[0].x - -50) < 1e-6 && Math.abs(top[1].x - 50) < 1e-6);
  assert.ok(Math.abs(top[3].x - -100) < 1e-6 && Math.abs(top[2].x - 100) < 1e-6);
  const bottom = pinQuad(rect, -100, DEFAULT_FRAME.corners);
  assert.ok(Math.abs(bottom[0].x - -100) < 1e-6 && Math.abs(bottom[1].x - 100) < 1e-6);
  assert.ok(Math.abs(bottom[3].x - -50) < 1e-6 && Math.abs(bottom[2].x - 50) < 1e-6);
  // Corner moves shift one corner at a time.
  const pinned = pinQuad(rect, 0, { ...DEFAULT_FRAME.corners, tlX: 0.25, tlY: -0.2, brX: -0.1 });
  assert.ok(Math.abs(pinned[0].x - -50) < 1e-6 && Math.abs(pinned[0].y - -70) < 1e-6);
  assert.ok(Math.abs(pinned[2].x - 80) < 1e-6 && Math.abs(pinned[2].y - 50) < 1e-6);
  assert.ok(Math.abs(pinned[1].x - 100) < 1e-6);

  assert.equal(motionBlurPixels(0, 2), 0);
  assert.equal(motionBlurPixels(1, 1), 8);
  assert.equal(motionBlurPixels(1, 4), 16);
  assert.equal(motionBlurPixels(0.5, 0.25), 2);

  // The new frame settings do not change the move, scale, rotation and opacity values.
  const base = addTimelineClip(createTimeline(), { kind: "video", sourceId: "v", name: "V.mp4", duration: 6, id: "v" });
  const moved = setTimelineClipFrame(
    setTimelineClipTransform(base, "v", { x: 0.3, y: -0.1, scale: 0.8, rotation: 10, opacity: 0.6 }),
    "v",
    { fit: "stretch", width: 1.5, height: 0.75, anchorX: 0, anchorY: 1 }
  );
  const layer = layersAt(moved, 1).visuals[0];
  assert.ok(Math.abs(layer.x - 0.3) < 1e-6 && Math.abs(layer.y - -0.1) < 1e-6);
  assert.ok(Math.abs(layer.scale - 0.8) < 1e-6 && Math.abs(layer.rotation - 10) < 1e-6);
  assert.ok(Math.abs(layer.opacity - 0.6) < 1e-6);
});

test("speed presets, hold frame and duration adjustment work together", () => {
  const base = addTimelineClip(createTimeline(), { kind: "video", sourceId: "v", name: "V.mp4", duration: 8, id: "v" });
  const id = "v";
  assert.equal(base.clips[0].keepPitch, true);
  assert.equal(base.clips[0].holdSec, 0);
  assert.equal(base.clips[0].interpolation, "");
  assert.equal(timelineClipLength(base.clips[0]), 8);

  // Half, quarter and double speed change the clip length.
  const half = setTimelineClipSpeed(base, id, 0.5);
  assert.equal(half.clips[0].speed, 0.5);
  assert.equal(timelineClipLength(half.clips[0]), 16);
  assert.equal(timelineClipEnd(half.clips[0]), 16);
  assert.equal(clipSourceTimeAt(half.clips[0], 4), 2);
  assert.equal(timelineClipLength(setTimelineClipSpeed(base, id, 0.25).clips[0]), 32);
  const double = setTimelineClipSpeed(base, id, 2);
  assert.equal(timelineClipLength(double.clips[0]), 4);
  assert.equal(clipSourceTimeAt(double.clips[0], 1), 2);
  assert.equal(setTimelineClipSpeed(base, id, 99).clips[0].speed, MAX_SPEED);
  assert.equal(setTimelineClipSpeed(base, id, 0.01).clips[0].speed, MIN_SPEED);

  // A hold frame keeps the last picture frame on screen and makes the clip longer.
  const held = setTimelineClipHold(base, id, 2);
  assert.equal(held.clips[0].holdSec, 2);
  assert.equal(timelineClipLength(held.clips[0]), 10);
  assert.equal(timelineClipEnd(held.clips[0]), 10);
  assert.equal(clipSourceTimeAt(held.clips[0], 7), 7);
  assert.equal(clipSourceTimeAt(held.clips[0], 8), 8);
  assert.equal(clipSourceTimeAt(held.clips[0], 9.5), 8);
  const atHold = layersAt(held, 9);
  const holdVisual = atHold.visuals.find((layer) => layer.clip.id === id);
  assert.ok(holdVisual && holdVisual.sourceTime === 8 && holdVisual.rate === 0);
  assert.equal(atHold.audio.some((layer) => layer.clip.id === id), false);
  const beforeHold = layersAt(held, 7);
  assert.ok(beforeHold.visuals.some((layer) => layer.clip.id === id));
  assert.ok(beforeHold.audio.some((layer) => layer.clip.id === id));
  const heldFast = setTimelineClipSpeed(held, id, 2);
  assert.equal(timelineClipLength(heldFast.clips[0]), 6);
  assert.equal(clipSourceTimeAt(heldFast.clips[0], 5), 8);
  assert.equal(setTimelineClipHold(base, id, 99).clips[0].holdSec, MAX_HOLD_SECONDS);
  const audio = addTimelineClip(createTimeline(), { kind: "audio", sourceId: "a", name: "A.wav", duration: 4 });
  assert.equal(setTimelineClipHold(audio, audio.clips[0].id, 2), audio);

  // The length box counts the hold, so 10 s means 8 s of picture plus the 2 s hold.
  const dur10 = setTimelineClipDuration(held, id, 10, 8);
  assert.equal(dur10.clips[0].outSec, 8);
  const dur5 = setTimelineClipDuration(held, id, 5, 8);
  assert.equal(dur5.clips[0].outSec, 3);
  assert.equal(timelineClipLength(dur5.clips[0]), 5);

  // A split before the hold leaves the hold on the right clip; a split inside the hold is refused.
  const splitOk = splitTimelineClip(held, id, 4);
  assert.equal(splitOk.clips.length, 2);
  assert.equal(splitOk.clips[0].holdSec, 0);
  assert.equal(splitOk.clips[1].holdSec, 2);
  assert.equal(timelineClipLength(splitOk.clips[1]), 6);
  assert.equal(splitTimelineClip(held, id, 9), held);

  // Pitch, hold and interpolation settings save and load with limits.
  const saved = sanitizeTimeline(
    JSON.parse(JSON.stringify(setTimelineClipPlayback(held, id, { interpolation: "flow", keepPitch: false })))
  );
  assert.equal(saved.clips[0].holdSec, 2);
  assert.equal(saved.clips[0].interpolation, "flow");
  assert.equal(saved.clips[0].keepPitch, false);
  const junk = sanitizeTimeline({
    tracks: base.tracks,
    clips: [{ ...base.clips[0], holdSec: 99, interpolation: "wobble", keepPitch: undefined }],
  });
  assert.equal(junk.clips[0].holdSec, MAX_HOLD_SECONDS);
  assert.equal(junk.clips[0].interpolation, "");
  assert.equal(junk.clips[0].keepPitch, true);
  const audioJunk = sanitizeTimeline({
    tracks: base.tracks,
    clips: [{ ...audio.clips[0], holdSec: 3, interpolation: "flow" }],
  });
  assert.equal(audioJunk.clips[0].holdSec, 0);
  assert.equal(audioJunk.clips[0].interpolation, "");
});

test("speed ramp keyframes and presets shape pace and keep the clip length", () => {
  const base = addTimelineClip(createTimeline(), { kind: "video", sourceId: "v", name: "V.mp4", duration: 8, id: "v" });
  const id = "v";
  assert.equal(hasSpeedRamp(base.clips[0]), false);

  // Slow to fast: starts slower than the steady speed and ends faster, in the same 8 s.
  const ramped = applySpeedRampPreset(base, id, "slow-fast");
  const clip = ramped.clips[0];
  assert.equal(hasSpeedRamp(clip), true);
  const frames = keyframesFor(clip, "speed");
  assert.equal(frames.length, 2);
  assert.deepEqual(frames.map((frame) => [frame.atSec, frame.value]), [[0, 0.5], [8, 2]]);
  assert.equal(timelineClipLength(clip), 8);
  assert.equal(timelineDuration(ramped), 8);
  assert.ok(Math.abs(sourceOffsetAt(clip, 8) - 8) < 0.01);
  assert.ok(sourceOffsetAt(clip, 1) < 1);
  // The late part uses more source per second than the early part.
  assert.ok(sourceOffsetAt(clip, 7) - sourceOffsetAt(clip, 4) > 3);
  assert.ok(sourceOffsetAt(clip, 2) < sourceOffsetAt(clip, 4));
  const early = layersAt(ramped, 0.5).visuals.find((layer) => layer.clip.id === id);
  const late = layersAt(ramped, 7.5).visuals.find((layer) => layer.clip.id === id);
  assert.ok(early && late);
  assert.ok(early.rate < 1 && late.rate > 1 && late.rate > early.rate * 2);
  assert.ok(speedRampFactor(clip, 0, 8) < 1);
  assert.ok(speedRampFactor(clip, 8, 8) > 1);
  assert.equal(speedRampFactor(base.clips[0], 4), 1);

  // Fast to slow is the other way around.
  const down = applySpeedRampPreset(base, id, "fast-slow");
  assert.ok(sourceOffsetAt(down.clips[0], 1) > 1);
  assert.ok(sourceOffsetAt(down.clips[0], 7) - sourceOffsetAt(down.clips[0], 4) < 3);
  assert.ok(Math.abs(sourceOffsetAt(down.clips[0], 8) - 8) < 0.01);

  // A preset replaces earlier speed keyframes and keeps other keyframes.
  let mixed = addKeyframe(base, id, { property: "opacity", atSec: 1, value: 0.5 });
  mixed = applySpeedRampPreset(mixed, id, "slow-fast-slow");
  assert.equal(keyframesFor(mixed.clips[0], "speed").length, 3);
  assert.equal(keyframesFor(mixed.clips[0], "opacity").length, 1);
  mixed = applySpeedRampPreset(mixed, id, "fast-slow-fast");
  assert.deepEqual(
    keyframesFor(mixed.clips[0], "speed").map((frame) => frame.value),
    [2, 0.5, 2]
  );
  assert.equal(keyframesFor(mixed.clips[0], "opacity").length, 1);

  // Manual speed keyframes use the same clamp and a slow clip keeps its longer length.
  const slow = setTimelineClipSpeed(base, id, 0.5);
  let manual = addKeyframe(slow, id, { property: "speed", atSec: 0, value: 0.5 });
  manual = addKeyframe(manual, id, { property: "speed", atSec: 16, value: 4 });
  assert.equal(timelineClipLength(manual.clips[0]), 16);
  assert.ok(sourceOffsetAt(manual.clips[0], 3) < 1);
  assert.ok(sourceOffsetAt(manual.clips[0], 13) > 5);
  assert.ok(Math.abs(sourceOffsetAt(manual.clips[0], 16) - 8) < 0.01);
  const clamped = addKeyframe(base, id, { property: "speed", atSec: 0, value: 99 });
  assert.equal(keyframesFor(clamped.clips[0], "speed")[0].value, MAX_SPEED);
  const slowClamp = addKeyframe(base, id, { property: "speed", atSec: 0, value: 0 });
  assert.equal(keyframesFor(slowClamp.clips[0], "speed")[0].value, MIN_SPEED);

  // A ramp and a speed curve work together and keep the clip length.
  const combo = setTimelineClipSpeedCurve(ramped, id, "montage");
  assert.equal(timelineClipLength(combo.clips[0]), 8);
  assert.ok(Math.abs(sourceOffsetAt(combo.clips[0], 8) - 8) < 0.01);
  assert.equal(hasSpeedRamp(combo.clips[0]), true);

  // Clear removes speed keyframes only. Text clips and bad preset names do nothing.
  const cleared = clearSpeedRamp(applySpeedRampPreset(mixed, id, "slow-fast"), id);
  assert.equal(hasSpeedRamp(cleared.clips[0]), false);
  assert.equal(keyframesFor(cleared.clips[0], "opacity").length, 1);
  assert.equal(clearSpeedRamp(base, id), base);
  const text = addTimelineClip(createTimeline(), { kind: "text", text: "Hi", name: "Hi" });
  assert.equal(applySpeedRampPreset(text, text.clips[0].id, "slow-fast"), text);
  assert.equal(applySpeedRampPreset(base, id, "bogus"), base);

  // Speed keyframes save and load, and speed is a keyframe property.
  const saved = sanitizeTimeline(JSON.parse(JSON.stringify(ramped)));
  assert.equal(keyframesFor(saved.clips[0], "speed").length, 2);
  assert.equal(TIMELINE_PROPERTIES.includes("speed"), true);
  assert.equal(keyframedValue(clip, "speed", 1, 8), 2);
});

test("frame blending and playback settings stay in range", () => {
  assert.equal(frameBlendAlpha("", 0.5), 0);
  assert.equal(frameBlendAlpha("blend", 1), 0);
  assert.equal(frameBlendAlpha("blend", 2), 0);
  assert.equal(frameBlendAlpha("blend", 0.5), 0.23);
  assert.equal(frameBlendAlpha("flow", 0.5), 0.33);
  assert.equal(frameBlendAlpha("blend", 0), 0.45);
  assert.ok(frameBlendAlpha("flow", 0.25) > frameBlendAlpha("blend", 0.25));

  const base = addTimelineClip(createTimeline(), { kind: "video", sourceId: "v", name: "V.mp4", duration: 6, id: "v" });
  const id = "v";
  assert.equal(setTimelineClipPlayback(base, id, { keepPitch: false }).clips[0].keepPitch, false);
  let next = setTimelineClipPlayback(base, id, { keepPitch: false, holdSec: 12, interpolation: "flow" });
  assert.equal(next.clips[0].holdSec, MAX_HOLD_SECONDS);
  assert.equal(next.clips[0].interpolation, "flow");
  assert.equal(next.clips[0].keepPitch, false);
  assert.equal(setTimelineClipPlayback(next, id, { interpolation: "nope" }).clips[0].interpolation, "");
  assert.equal(setTimelineClipPlayback(next, id, { holdSec: -5 }).clips[0].holdSec, 0);

  // Sound clips take the pitch setting but no hold or interpolation. Text clips ignore all three.
  const audio = addTimelineClip(createTimeline(), { kind: "audio", sourceId: "a", name: "A.wav", duration: 4 });
  const audioNext = setTimelineClipPlayback(audio, audio.clips[0].id, {
    keepPitch: false,
    holdSec: 2,
    interpolation: "flow",
  });
  assert.equal(audioNext.clips[0].keepPitch, false);
  assert.equal(audioNext.clips[0].holdSec, 0);
  assert.equal(audioNext.clips[0].interpolation, "");
  const text = addTimelineClip(createTimeline(), { kind: "text", text: "Hi", name: "Hi" });
  assert.equal(setTimelineClipPlayback(text, text.clips[0].id, { keepPitch: false }), text);

  // Copy keeps the settings; a split leaves the hold on the right clip.
  const held = setTimelineClipPlayback(base, id, { keepPitch: false, interpolation: "blend", holdSec: 1.5 });
  const copy = duplicateTimelineClip(held, id);
  assert.equal(copy.clips[1].keepPitch, false);
  assert.equal(copy.clips[1].interpolation, "blend");
  assert.equal(copy.clips[1].holdSec, 1.5);
  const cut = splitTimelineClip(held, id, 2);
  assert.equal(cut.clips[0].holdSec, 0);
  assert.equal(cut.clips[1].holdSec, 1.5);
  assert.equal(cut.clips[1].interpolation, "blend");
  assert.equal(cut.clips[1].keepPitch, false);
});

test("track kinds cover the full editor track list and sit in order", () => {
  assert.deepEqual(
    TRACK_KINDS.map((kind) => TRACK_KIND_LABELS[kind]),
    ["Video", "Overlay", "Image", "Text", "Captions", "Audio", "Effects", "Adjustment"]
  );
  let timeline = createTimeline();
  for (const kind of ["image", "captions", "effects", "adjustment"]) timeline = addTrack(timeline, kind);
  assert.deepEqual(
    timeline.tracks.map((track) => track.kind),
    ["text", "captions", "effects", "adjustment", "video", "image", "audio"]
  );
  assert.deepEqual(
    timeline.tracks.filter((track) => ["image", "captions", "effects", "adjustment"].includes(track.kind)).map((track) => track.name),
    ["Captions 1", "Effects 1", "Adjustment 1", "Image 1"]
  );
  // Each track type accepts the right clips.
  assert.deepEqual(allowedTrackKinds("text"), ["text", "captions"]);
  assert.deepEqual(allowedTrackKinds("audio"), ["audio"]);
  assert.ok(allowedTrackKinds("image").includes("image") && allowedTrackKinds("image")[0] === "video");
  assert.ok(allowedTrackKinds("shape").includes("effects") && allowedTrackKinds("shape").includes("adjustment"));
  assert.ok(allowedTrackKinds("video").includes("effects") && allowedTrackKinds("video")[0] === "video");
  const captions = timeline.tracks.find((track) => track.kind === "captions");
  const imageTrack = timeline.tracks.find((track) => track.kind === "image");
  const effects = timeline.tracks.find((track) => track.kind === "effects");
  // A caption clip goes on a captions track, an image on an image track, a shape on an effects track.
  let withClips = addTimelineClip(timeline, { kind: "text", text: "Hello", name: "Caption", trackId: captions.id, startSec: 0 });
  withClips = addTimelineClip(withClips, { kind: "image", sourceId: "img", name: "Photo", duration: 4, trackId: imageTrack.id, startSec: 0 });
  withClips = addTimelineClip(withClips, { kind: "shape", name: "Glow", trackId: effects.id, startSec: 0 });
  assert.equal(withClips.clips.find((clip) => clip.name === "Caption").trackId, captions.id);
  assert.equal(withClips.clips.find((clip) => clip.name === "Photo").trackId, imageTrack.id);
  assert.equal(withClips.clips.find((clip) => clip.name === "Glow").trackId, effects.id);
  // Video and image clips still land on the video track by default.
  const plain = addTimelineClip(createTimeline(), { kind: "image", sourceId: "img", name: "Photo", duration: 4 });
  assert.equal(plain.clips[0].trackId, "track-video-1");
  // Track settings start at normal levels and save or clean up on load.
  const track = plain.tracks[1];
  assert.equal(track.solo, false);
  assert.equal(track.collapsed, false);
  assert.equal(track.volume, 1);
  assert.equal(track.opacity, 1);
  assert.equal(track.color, "");
  assert.equal(track.group, "");
  assert.ok(TRACK_COLOR_CHOICES.length >= 6 && TRACK_COLOR_CHOICES[0].value === "");
  const cleaned = sanitizeTimeline({
    tracks: [
      { ...track, id: "track-video-1", kind: "image", volume: 99, opacity: -3, color: "red", group: "g1", solo: true, collapsed: 1 },
      { ...track, id: "bad", kind: "hologram" },
    ],
    clips: [],
    markers: [],
  });
  const kept = cleaned.tracks.find((entry) => entry.id === "track-video-1");
  assert.ok(kept && kept.kind === "image");
  assert.equal(cleaned.tracks.some((entry) => entry.id === "bad"), false);
  assert.equal(kept.volume, 2);
  assert.equal(kept.opacity, 0);
  assert.equal(kept.color, "");
  assert.equal(kept.group, "g1");
  assert.equal(kept.solo, true);
  assert.equal(kept.collapsed, true);
  const junk = sanitizeTimeline({
    tracks: [
      { ...track, id: "track-video-1", kind: "video", volume: "loud", opacity: "dark", color: "#ff7a90", solo: false, collapsed: false },
    ],
    clips: [],
    markers: [],
  });
  const keptJunk = junk.tracks.find((entry) => entry.id === "track-video-1");
  assert.ok(keptJunk);
  assert.equal(keptJunk.volume, 1);
  assert.equal(keptJunk.opacity, 1);
  assert.equal(keptJunk.color, "#ff7a90");
});

test("track controls change levels, solo, colour, grouping and copies", () => {
  let timeline = createTimeline();
  timeline = addTimelineClip(timeline, { kind: "video", sourceId: "v", name: "V.mp4", duration: 4, id: "v", startSec: 0 });
  timeline = addTimelineClip(timeline, { kind: "audio", sourceId: "a", name: "A.wav", duration: 4, id: "a", startSec: 0 });
  const videoTrack = timeline.tracks.find((track) => track.kind === "video");
  const audioTrack = timeline.tracks.find((track) => track.kind === "audio");
  assert.equal(layersAt(timeline, 1).visuals.length, 1);
  assert.equal(layersAt(timeline, 1).audio.length, 2);

  // Solo: only the solo track is seen and heard.
  const soloVideo = updateTrack(timeline, videoTrack.id, { solo: true });
  const soloVideoPlan = layersAt(soloVideo, 1);
  assert.equal(soloVideoPlan.visuals.length, 1);
  assert.ok(soloVideoPlan.audio.every((layer) => layer.track.id === videoTrack.id));
  const soloAudio = updateTrack(timeline, audioTrack.id, { solo: true });
  const soloAudioPlan = layersAt(soloAudio, 1);
  assert.equal(soloAudioPlan.visuals.length, 0);
  assert.ok(soloAudioPlan.audio.length === 1 && soloAudioPlan.audio[0].track.id === audioTrack.id);

  // Track volume and opacity scale the sound and picture of the track.
  const half = updateTrack(updateTrack(timeline, audioTrack.id, { volume: 0.5 }), videoTrack.id, { opacity: 0.5, volume: 0.5 });
  const halfAudio = layersAt(half, 1).audio.find((layer) => layer.track.id === audioTrack.id);
  assert.ok(halfAudio && Math.abs(halfAudio.volume - 0.5) < 1e-6);
  const videoSound = layersAt(half, 1).audio.find((layer) => layer.track.id === videoTrack.id);
  assert.ok(videoSound && Math.abs(videoSound.volume - 0.5) < 1e-6);
  const halfVisual = layersAt(half, 1).visuals[0];
  assert.ok(Math.abs(halfVisual.opacity - 0.5) < 1e-6);
  assert.equal(layersAt(updateTrack(timeline, audioTrack.id, { muted: true }), 1).audio.some((layer) => layer.track.id === audioTrack.id), false);

  // Level limits, colour values and collapse.
  assert.equal(updateTrack(timeline, audioTrack.id, { volume: 99 }).tracks.find((t) => t.id === audioTrack.id).volume, 2);
  assert.equal(updateTrack(timeline, audioTrack.id, { volume: -4 }).tracks.find((t) => t.id === audioTrack.id).volume, 0);
  assert.equal(updateTrack(timeline, videoTrack.id, { opacity: 4 }).tracks.find((t) => t.id === videoTrack.id).opacity, 1);
  assert.equal(updateTrack(timeline, videoTrack.id, { color: "nope" }).tracks.find((t) => t.id === videoTrack.id).color, "");
  const styled = updateTrack(timeline, videoTrack.id, { color: "#ff7a90", collapsed: true });
  const saved = sanitizeTimeline(JSON.parse(JSON.stringify(styled)));
  assert.equal(saved.tracks.find((t) => t.id === videoTrack.id).color, "#ff7a90");
  assert.equal(saved.tracks.find((t) => t.id === videoTrack.id).collapsed, true);
  assert.equal(layersAt(saved, 1).visuals.length, 1);

  // Group with the track above, then ungroup.
  const grouped = toggleTrackGroupWithAbove(timeline, audioTrack.id);
  const groupA = grouped.tracks.find((t) => t.id === audioTrack.id).group;
  assert.ok(groupA !== "" && groupA === grouped.tracks.find((t) => t.id === videoTrack.id).group);
  assert.equal(grouped.tracks.find((t) => t.kind === "text").group, "");
  const ungrouped = toggleTrackGroupWithAbove(grouped, audioTrack.id);
  assert.equal(ungrouped.tracks.find((t) => t.id === audioTrack.id).group, "");
  assert.equal(ungrouped.tracks.find((t) => t.id === videoTrack.id).group, "");
  assert.equal(toggleTrackGroupWithAbove(timeline, timeline.tracks[0].id), timeline);

  // Duplicate copies the track and its clips, but not the lock or solo state.
  const soloLocked = updateTrack(timeline, videoTrack.id, { solo: true, locked: true });
  const copied = duplicateTrack(soloLocked, videoTrack.id);
  assert.equal(copied.tracks.length, timeline.tracks.length + 1);
  const copyIndex = copied.tracks.findIndex((track) => track.id === videoTrack.id) + 1;
  const copyTrack = copied.tracks[copyIndex];
  assert.equal(copyTrack.name, "Video 1 copy");
  assert.equal(copyTrack.kind, "video");
  assert.equal(copyTrack.locked, false);
  assert.equal(copyTrack.solo, false);
  const copyClip = copied.clips.find((clip) => clip.trackId === copyTrack.id);
  assert.ok(copyClip && copyClip.id !== "v" && copyClip.name === "V.mp4" && copyClip.outSec === 4 && copyClip.startSec === 0);
  assert.equal(copied.clips.filter((clip) => clip.id === "v" || clip.id === "a").length, 2);
  assert.equal(clipsOnTrack(copied, copyTrack.id).length, 1);
  assert.equal(duplicateTrack(timeline, "missing"), timeline);
  let full = timeline;
  while (full.tracks.length < MAX_TRACKS) full = addTrack(full, "overlay");
  assert.equal(duplicateTrack(full, videoTrack.id), full);

  // Clear clips removes every clip on the track, unless the track is locked.
  const cleared = clearTrackClips(timeline, videoTrack.id);
  assert.equal(cleared.clips.some((clip) => clip.trackId === videoTrack.id), false);
  assert.ok(cleared.clips.some((clip) => clip.id === "a"));
  assert.equal(clearTrackClips(soloLocked, videoTrack.id), soloLocked);
  assert.equal(clearTrackClips(timeline, audioTrack.id).clips.some((clip) => clip.id === "a"), false);
});

test("markers can be renamed and keep their time", () => {
  let timeline = addMarker(createTimeline(), 2, "Intro");
  timeline = addMarker(timeline, 5);
  const first = timeline.markers.find((marker) => marker.label === "Intro");
  const second = timeline.markers.find((marker) => marker.label === "Marker 2");
  const renamed = renameMarker(timeline, first.id, "  Opening   shot ");
  assert.equal(renamed.markers.find((marker) => marker.id === first.id).label, "Opening shot");
  assert.equal(renamed.markers.find((marker) => marker.id === first.id).atSec, 2);
  assert.equal(renameMarker(timeline, first.id, "   "), timeline);
  assert.equal(renameMarker(timeline, first.id, "Intro"), timeline);
  assert.equal(renameMarker(timeline, "missing", "Nope"), timeline);
  assert.equal(renameMarker(timeline, second.id, "x".repeat(90)).markers.find((marker) => marker.id === second.id).label.length, 60);
  const saved = sanitizeTimeline(JSON.parse(JSON.stringify(renamed)));
  assert.equal(saved.markers.find((marker) => marker.id === first.id).label, "Opening shot");
});

test("transition library covers three categories and keeps transition settings", () => {
  assert.deepEqual(
    TRANSITION_GROUPS.map((group) => group.label),
    ["Basic", "Movement", "Creative"]
  );
  const ids = TRANSITION_GROUPS.flatMap((group) => group.items.map((entry) => entry.id));
  assert.equal(ids.length, 28);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(
    TRANSITION_GROUPS.every((group) =>
      group.items.every((entry) => isTransitionKind(entry.id) && transitionLabel(entry.id) === entry.label)
    )
  );
  // The old short list and its labels still match old projects.
  assert.deepEqual(CLIP_TRANSITIONS.map((entry) => entry.id), ["", "crossfade", "dip", "slide"]);
  assert.equal(transitionLabel("dip"), "Dip to black");
  assert.equal(transitionLabel("wipe"), "");
  assert.equal(transitionCategory("glitch"), "creative");
  assert.equal(transitionCategory("push"), "movement");
  assert.equal(transitionCategory("dip"), "basic");
  assert.equal(transitionCategory("wipe"), null);
  assert.ok(TRANSITION_DIRECTIONS.some((entry) => entry.id === "left") && TRANSITION_EASES.some((entry) => entry.id === "easeOut"));

  let timeline = createTimeline();
  timeline = addTimelineClip(timeline, { kind: "image", sourceId: "a", name: "A.png", duration: 5, id: "a", startSec: 0 });
  timeline = addTimelineClip(timeline, { kind: "image", sourceId: "b", name: "B.png", duration: 5, id: "b", startSec: 5 });
  timeline = setTimelineClipTransition(timeline, "b", {
    type: "glitch",
    sec: 1.2,
    direction: "right",
    intensity: 0.6,
    start: 0.2,
    end: 0.8,
    speed: 2,
    ease: "easeOut",
  });
  const b = timeline.clips.find((clip) => clip.id === "b");
  assert.equal(b.transition, "glitch");
  assert.equal(b.transitionSec, 1.2);
  assert.equal(b.transitionDirection, "right");
  assert.equal(b.transitionIntensity, 0.6);
  assert.equal(b.transitionStart, 0.2);
  assert.equal(b.transitionEnd, 0.8);
  assert.equal(b.transitionSpeed, 2);
  assert.equal(b.transitionEase, "easeOut");

  // Out-of-range settings clamp, and bad values keep the old setting.
  const clamped = setTimelineClipTransition(timeline, "b", {
    sec: 99,
    intensity: 5,
    start: 0.9,
    end: 0.1,
    speed: 0.01,
    ease: "nope",
    direction: "sideways",
  });
  const cb = clamped.clips.find((clip) => clip.id === "b");
  assert.equal(cb.transitionSec, MAX_TRANSITION_SECONDS);
  assert.equal(cb.transitionIntensity, 1);
  assert.equal(cb.transitionSpeed, 0.25);
  assert.equal(cb.transitionEase, "easeOut");
  assert.equal(cb.transitionDirection, "right");
  assert.ok(cb.transitionEnd >= cb.transitionStart);
  assert.equal(setTimelineClipTransition(timeline, "b", { type: "not-a-transition" }).clips.find((clip) => clip.id === "b").transition, "");

  // Saved copies keep every transition setting.
  const saved = sanitizeTimeline(JSON.parse(JSON.stringify(timeline)));
  const savedB = saved.clips.find((clip) => clip.id === "b");
  assert.equal(savedB.transition, "glitch");
  assert.equal(savedB.transitionDirection, "right");
  assert.equal(savedB.transitionEase, "easeOut");
  assert.equal(savedB.transitionSpeed, 2);

  // Remove clears the transition.
  assert.equal(removeTimelineClipTransition(timeline, "b").clips.find((clip) => clip.id === "b").transition, "");
  assert.equal(removeTimelineClipTransition(timeline, "a"), timeline);

  // Apply to all cuts copies the settings to every clip that touches the one before it.
  let cuts = addTimelineClip(timeline, { kind: "image", sourceId: "c", name: "C.png", duration: 5, id: "c", startSec: 10 });
  cuts = setTimelineClipTransition(cuts, "c", { type: "blur", sec: 0.5, ease: "linear", intensity: 0.4 });
  const all = applyTransitionToAllCuts(cuts, "b");
  const allC = all.clips.find((clip) => clip.id === "c");
  assert.equal(allC.transition, "glitch");
  assert.equal(allC.transitionSec, 1.2);
  assert.equal(allC.transitionDirection, "right");
  assert.equal(allC.transitionIntensity, 0.6);
  assert.equal(allC.transitionStart, 0.2);
  assert.equal(allC.transitionEnd, 0.8);
  assert.equal(allC.transitionSpeed, 2);
  assert.equal(allC.transitionEase, "easeOut");
  assert.equal(all.clips.find((clip) => clip.id === "a").transition, "");
  assert.equal(applyTransitionToAllCuts(all, "b"), all);
});

test("transition frames shape every kind and follow the settings", () => {
  for (const group of TRANSITION_GROUPS) {
    for (const entry of group.items) {
      for (const p of [0, 0.25, 0.5, 0.75, 1]) {
        const frame = transitionFrameIn(entry.id, p);
        assert.ok(
          [frame.opacity, frame.volume, frame.scale].every((value) => Number.isFinite(value)),
          `${entry.id} in at ${p}`
        );
        assert.ok(
          frame.opacity >= 0 && frame.opacity <= 1.0001 && frame.volume >= 0 && frame.volume <= 1.0001,
          `${entry.id} in range at ${p}`
        );
        const out = transitionFrameOut(entry.id, p);
        assert.ok(
          out.opacity >= 0 && out.opacity <= 1.0001 && out.volume >= 0 && out.volume <= 1.0001,
          `${entry.id} out range at ${p}`
        );
      }
    }
  }
  // The old blend numbers stay the same.
  assert.deepEqual(transitionBlendAt("crossfade", 0.5), { opacity: 0.5, volume: 0.5, xOffset: 0 });
  assert.deepEqual(transitionOutAt("slide", 0.5), { opacity: 1, volume: 1, xOffset: 0 });
  // Slide kinds enter from their side and land on zero.
  assert.ok(transitionFrameIn("slide-left", 0.25).x > 0);
  assert.ok(transitionFrameIn("slide-right", 0.25).x < 0);
  assert.ok(transitionFrameIn("slide-up", 0.25).y > 0);
  assert.ok(transitionFrameIn("slide-down", 0.25).y < 0);
  assert.equal(transitionFrameIn("slide-left", 1).x, 0);
  // Push moves the old clip the other way.
  assert.ok(transitionFrameIn("push", 0.25).x > 0);
  assert.ok(transitionFrameOut("push", 0.5).x < 0);
  // Direction overrides the kind side and intensity scales the move.
  assert.ok(transitionFrameIn("slide-left", 0.25, { direction: "right" }).x < 0);
  const fullSlide = transitionFrameIn("slide-left", 0.25).x;
  assert.ok(Math.abs(transitionFrameIn("slide-left", 0.25, { intensity: 0.5 }).x - fullSlide * 0.5) < 1e-6);
  assert.equal(transitionFrameIn("slide-left", 0.25, { intensity: 0 }).x, 0);
  // Start position, end position, speed and easing shape the move.
  assert.equal(transitionEasedProgress(0.5, { start: 1, end: 1 }), 1);
  assert.equal(transitionEasedProgress(0, { start: 0.5, end: 1 }), 0.5);
  assert.ok(transitionEasedProgress(0.5, { speed: 4 }) > transitionEasedProgress(0.5, { speed: 0.5 }));
  assert.equal(transitionEasedProgress(0.5, { ease: "linear" }), 0.5);
  // Movement and creative kinds report their effect strength.
  assert.ok(transitionFrameIn("zoom-in", 0.25).scale < 1 && transitionFrameOut("zoom-in", 0.25).scale > 1);
  assert.ok(transitionFrameIn("zoom-out", 0.25).scale > 1 && transitionFrameOut("zoom-out", 0.25).scale < 1);
  assert.notEqual(transitionFrameIn("spin", 0.25).rotation, 0);
  assert.notEqual(transitionFrameIn("rotate", 0.25).rotation, 0);
  assert.ok(transitionFrameIn("fade-in", 0.5).opacity > 0 && transitionFrameIn("fade-in", 0.5).opacity < 1);
  assert.ok(transitionFrameOut("fade-out", 0.25).opacity < 1);
  assert.equal(transitionFrameIn("fade-out", 0.5).opacity, 0);
  assert.ok(transitionFrameIn("blur", 0.25).fx.blur > 0);
  assert.ok(transitionFrameIn("pixelate", 0.25).fx.pixelate > 0 && transitionFrameIn("mosaic", 0.25).fx.pixelate > 0);
  assert.ok(transitionFrameIn("glitch", 0.25).fx.glitch > 0);
  assert.ok(transitionFrameIn("flash", 0.25).fx.flash > 0);
  assert.ok(transitionFrameIn("light-leak", 0.25).fx.light > 0);
  assert.ok(transitionFrameIn("rgb-split", 0.25).fx.rgbSplit > 0);
  assert.ok(transitionFrameIn("warp", 0.25).fx.warp > 0 && transitionFrameIn("distortion", 0.25).fx.warp > 0);
  assert.ok(transitionFrameIn("shatter", 0.25).fx.shatter > 0);
  assert.ok(transitionFrameIn("film-burn", 0.25).fx.burn > 0);
  assert.ok(transitionFrameIn("dip-white", 0.5).fx.whiteout > 0.9);
  assert.equal(transitionFrameIn("cut", 0.1).opacity, 1);
  assert.equal(transitionFrameOut("cut", 0.1).opacity, 0);
});

test("timeline layers play the new transitions and their picture effects", () => {
  let timeline = createTimeline();
  timeline = addTimelineClip(timeline, { kind: "image", sourceId: "a", name: "A.png", duration: 5, id: "a", startSec: 0 });
  timeline = addTimelineClip(timeline, { kind: "image", sourceId: "b", name: "B.png", duration: 5, id: "b", startSec: 5 });

  // Slide up: the incoming clip starts below its place and lands on zero.
  let next = setTimelineClipTransition(timeline, "b", { type: "slide-up", sec: 1 });
  const slideIn = layersAt(next, 5.25).visuals.find((layer) => layer.clip.id === "b");
  assert.ok(slideIn && slideIn.y > 0.2);
  assert.equal(layersAt(next, 6.2).visuals.find((layer) => layer.clip.id === "b").y, 0);

  // Dip to white shows a white overlay at the middle.
  next = setTimelineClipTransition(timeline, "b", { type: "dip-white", sec: 1 });
  assert.ok(
    layersAt(next, 5.5).visuals.some((layer) => layer.transitionFx && layer.transitionFx.whiteout > 0.9)
  );

  // Zoom in scales the incoming clip up and the outgoing clip grows.
  next = setTimelineClipTransition(timeline, "b", { type: "zoom-in", sec: 1 });
  assert.ok(layersAt(next, 5.25).visuals.find((layer) => layer.clip.id === "b").scale < 1);
  assert.ok(layersAt(next, 5.25).visuals.find((layer) => layer.clip.id === "a").scale > 1);

  // Blur and glitch add their picture effects.
  next = setTimelineClipTransition(timeline, "b", { type: "blur", sec: 1 });
  assert.ok(layersAt(next, 5.25).visuals.find((layer) => layer.clip.id === "b").transitionFx.blur > 0);
  next = setTimelineClipTransition(timeline, "b", { type: "glitch", sec: 1 });
  assert.ok(layersAt(next, 5.25).visuals.some((layer) => layer.transitionFx && layer.transitionFx.glitch > 0));

  // Intensity zero turns the effect off but keeps the picture.
  next = setTimelineClipTransition(timeline, "b", { type: "zoom-in", sec: 1, intensity: 0 });
  assert.equal(layersAt(next, 5.25).visuals.find((layer) => layer.clip.id === "b").scale, 1);

  // Fade out hides the incoming clip until the transition ends.
  next = setTimelineClipTransition(timeline, "b", { type: "fade-out", sec: 1 });
  const fadeIn = layersAt(next, 5.5).visuals.find((layer) => layer.clip.id === "b");
  assert.ok(fadeIn && fadeIn.opacity === 0);
  assert.equal(layersAt(next, 6.1).visuals.find((layer) => layer.clip.id === "b").opacity, 1);

  // Settings survive a save and reload.
  const saved = sanitizeTimeline(JSON.parse(JSON.stringify(next)));
  assert.equal(saved.clips.find((clip) => clip.id === "b").transition, "fade-out");
});

test("ripple trim, roll, slip and slide adjust neighbouring clips", () => {
  let timeline = createTimeline();
  timeline = addTimelineClip(timeline, { kind: "video", sourceId: "a", name: "A.mp4", duration: 10, outSec: 4, id: "a", startSec: 0 });
  timeline = addTimelineClip(timeline, { kind: "video", sourceId: "b", name: "B.mp4", duration: 10, inSec: 2, outSec: 6, id: "b", startSec: 4 });
  timeline = addTimelineClip(timeline, { kind: "video", sourceId: "c", name: "C.mp4", duration: 10, inSec: 2, outSec: 6, id: "c", startSec: 8 });
  assert.equal(nextAdjacentClip(timeline, timeline.clips.find((clip) => clip.id === "a")).id, "b");
  assert.equal(nextAdjacentClip(timeline, timeline.clips.find((clip) => clip.id === "c")), null);

  // Ripple trim the end of A to 3 s: B and C move left by 1 s.
  const trimmed = rippleTrimTimelineClip(timeline, "a", { outSec: 3 }, 10);
  assert.equal(trimmed.clips.find((clip) => clip.id === "a").outSec, 3);
  assert.equal(trimmed.clips.find((clip) => clip.id === "b").startSec, 3);
  assert.equal(trimmed.clips.find((clip) => clip.id === "c").startSec, 7);

  // Ripple trim the head of A: the clip stays at 0, gets shorter, and B/C follow.
  const head = rippleTrimTimelineClip(timeline, "a", { startSec: 1, inSec: 1 }, 10);
  const headA = head.clips.find((clip) => clip.id === "a");
  assert.equal(headA.startSec, 0);
  assert.equal(headA.inSec, 1);
  assert.equal(headA.outSec, 4);
  assert.equal(timelineClipLength(headA), 3);
  assert.equal(head.clips.find((clip) => clip.id === "b").startSec, 3);
  assert.equal(head.clips.find((clip) => clip.id === "c").startSec, 7);

  // Ripple trim skips locked tracks.
  const videoTrack = timeline.tracks.find((track) => track.kind === "video");
  const locked = updateTrack(timeline, videoTrack.id, { locked: true });
  assert.equal(rippleTrimTimelineClip(locked, "a", { outSec: 3 }, 10), locked);

  // Roll edit between A and B: the cut moves from 4 s to 3 s and keeps both outer ends.
  const rolled = rollTimelineEdit(timeline, "a", "b", 3, { leftDuration: 10, rightDuration: 10 });
  const rollA = rolled.clips.find((clip) => clip.id === "a");
  const rollB = rolled.clips.find((clip) => clip.id === "b");
  assert.equal(rollA.startSec, 0);
  assert.equal(rollA.outSec, 3);
  assert.equal(rollB.startSec, 3);
  assert.equal(rollB.inSec, 1);
  assert.equal(rollB.outSec, 6);
  assert.equal(timelineClipLength(rollA) + timelineClipLength(rollB), 8);
  const rolledRight = rollTimelineEdit(timeline, "a", "b", 5, { leftDuration: 10, rightDuration: 10 });
  assert.equal(rolledRight.clips.find((clip) => clip.id === "a").outSec, 5);
  assert.equal(rolledRight.clips.find((clip) => clip.id === "b").startSec, 5);
  assert.equal(rolledRight.clips.find((clip) => clip.id === "b").inSec, 3);
  assert.equal(rolledRight.clips.find((clip) => clip.id === "c").startSec, 8);
  assert.equal(rollTimelineEdit(timeline, "a", "c", 6, { leftDuration: 10, rightDuration: 10 }), timeline);

  // Slip keeps the clip in place while the footage moves inside it.
  const slipped = slipTimelineClip(timeline, "b", 1);
  const slipB = slipped.clips.find((clip) => clip.id === "b");
  assert.equal(slipB.startSec, 4);
  assert.equal(slipB.inSec, 3);
  assert.equal(slipB.outSec, 7);
  assert.equal(timelineClipLength(slipB), 4);
  assert.equal(slipTimelineClip(timeline, "b", -10).clips.find((clip) => clip.id === "b").inSec, 0);
  assert.equal(slipTimelineClip(timeline, "b", 99, 10).clips.find((clip) => clip.id === "b").outSec, 10);
  assert.equal(slipTimelineClip(locked, "b", 1), locked);

  // Slide moves B while A grows and C shrinks, then the other way round.
  const slidRight = slideTimelineClip(timeline, "b", 5, { prevDuration: 10 });
  assert.equal(slidRight.clips.find((clip) => clip.id === "a").outSec, 5);
  assert.equal(slidRight.clips.find((clip) => clip.id === "b").startSec, 5);
  assert.equal(slidRight.clips.find((clip) => clip.id === "b").outSec, 6);
  assert.equal(slidRight.clips.find((clip) => clip.id === "c").startSec, 9);
  assert.equal(slidRight.clips.find((clip) => clip.id === "c").inSec, 3);
  assert.equal(timelineClipEnd(slidRight.clips.find((clip) => clip.id === "c")), 12);
  const slidLeft = slideTimelineClip(timeline, "b", 3, { prevDuration: 10 });
  assert.equal(slidLeft.clips.find((clip) => clip.id === "a").outSec, 3);
  assert.equal(slidLeft.clips.find((clip) => clip.id === "b").startSec, 3);
  assert.equal(slidLeft.clips.find((clip) => clip.id === "c").startSec, 7);
  assert.equal(slidLeft.clips.find((clip) => clip.id === "c").inSec, 1);
  assert.equal(timelineClipLength(slidLeft.clips.find((clip) => clip.id === "c")), 5);
  // Slide stops before a clip would get shorter than the minimum length.
  assert.equal(slideTimelineClip(timeline, "b", -50, { prevDuration: 10 }).clips.find((clip) => clip.id === "b").startSec, 2);
  assert.equal(slideTimelineClip(timeline, "b", 50, { prevDuration: 10 }).clips.find((clip) => clip.id === "b").startSec, 7.9);
});

test("keyframes cover size, colour, blur, effects, crop, mask and text, and layers use them", () => {
  let timeline = createTimeline();
  timeline = addTimelineClip(timeline, { kind: "video", sourceId: "v", name: "V.mp4", duration: 6, startSec: 0, id: "clip-v" });
  const textTrackId = timeline.tracks.find((track) => track.kind === "text").id;
  timeline = addTimelineClip(timeline, { kind: "text", text: "Title", startSec: 1, id: "clip-t", trackId: textTrackId });
  const baseClip = timeline.clips.find((clip) => clip.id === "clip-v");
  assert.equal(baseClip.blur, 0);
  assert.equal(baseClip.maskX, 0);
  assert.equal(baseClip.maskScale, 1);
  assert.equal(keyframeBaseValue(baseClip, "width"), 1);
  assert.equal(keyframeBaseValue(baseClip, "brightness"), 100);
  assert.equal(keyframeBaseValue(baseClip, "cropLeft"), 0);
  assert.equal(keyframeBaseValue(timeline.clips.find((clip) => clip.id === "clip-t"), "textSize"), 7);

  const keys = [
    { property: "brightness", atSec: 0, value: 60 },
    { property: "brightness", atSec: 2, value: 140 },
    { property: "contrast", atSec: 0, value: 100 },
    { property: "contrast", atSec: 2, value: 150 },
    { property: "saturation", atSec: 0, value: 0 },
    { property: "saturation", atSec: 2, value: 200 },
    { property: "blur", atSec: 0, value: 0 },
    { property: "blur", atSec: 2, value: 1 },
    { property: "fxAmount", atSec: 0, value: 0 },
    { property: "fxAmount", atSec: 2, value: 1 },
    { property: "cropLeft", atSec: 0, value: 0 },
    { property: "cropLeft", atSec: 2, value: 0.4 },
    { property: "cropTop", atSec: 0, value: 0 },
    { property: "cropTop", atSec: 2, value: 0.2 },
    { property: "maskX", atSec: 0, value: 0 },
    { property: "maskX", atSec: 2, value: 1 },
    { property: "maskScale", atSec: 0, value: 1 },
    { property: "maskScale", atSec: 2, value: 2 },
    { property: "maskRotation", atSec: 0, value: 0 },
    { property: "maskRotation", atSec: 2, value: 90 },
    { property: "width", atSec: 0, value: 1 },
    { property: "width", atSec: 2, value: 2 },
    { property: "height", atSec: 0, value: 1 },
    { property: "height", atSec: 2, value: 0.5 },
    { property: "volume", atSec: 0, value: 0 },
    { property: "volume", atSec: 2, value: 1 },
  ];
  for (const key of keys) timeline = addKeyframe(timeline, "clip-v", key);
  timeline = addKeyframe(timeline, "clip-t", { property: "textSize", atSec: 0, value: 5 });
  timeline = addKeyframe(timeline, "clip-t", { property: "textSize", atSec: 2, value: 15 });
  timeline = addKeyframe(timeline, "clip-t", { property: "textColor", atSec: 0, value: 0, color: "#ff0000" });
  timeline = addKeyframe(timeline, "clip-t", { property: "textColor", atSec: 2, value: 0, color: "#0000ff" });

  const plan = layersAt(timeline, 1);
  const video = plan.visuals.find((layer) => layer.clip.id === "clip-v");
  assert.ok(video);
  assert.equal(video.grade.brightness, 100);
  assert.equal(video.grade.contrast, 125);
  assert.equal(video.grade.saturation, 100);
  assert.equal(video.blur, 0.5);
  assert.equal(video.fxAmount, 0.5);
  assert.equal(video.crop.left, 0.2);
  assert.equal(video.crop.top, 0.1);
  assert.equal(video.crop.right, 0);
  assert.equal(video.maskX, 0.5);
  assert.equal(video.maskScale, 1.5);
  assert.equal(video.maskRotation, 45);
  assert.equal(video.frameWidth, 1.5);
  assert.equal(video.frameHeight, 0.75);
  const audio = plan.audio.find((layer) => layer.clip.id === "clip-v");
  assert.ok(audio);
  assert.equal(audio.volume, 0.5);
  const text = layersAt(timeline, 2).visuals.find((layer) => layer.clip.id === "clip-t");
  assert.ok(text);
  assert.equal(text.textSize, 10);
  assert.equal(text.textColor, "#800080");
  const textClip = timeline.clips.find((clip) => clip.id === "clip-t");
  assert.equal(keyframedColor(textClip, "#ffffff", 0), "#ff0000");
  assert.equal(keyframedColor(textClip, "#ffffff", 2), "#0000ff");
  assert.equal(keyframedColor(baseClip, "#ffffff", 1), "#ffffff");

  // Without keyframes the layer keeps the base values.
  const plain = layersAt(timeline, 7);
  assert.equal(plain.visuals.length, 0);
  const later = layersAt({ ...timeline, clips: [timeline.clips[0], { ...timeline.clips[0], id: "plain", startSec: 7, keyframes: [] }] }, 8);
  const plainLayer = later.visuals.find((layer) => layer.clip.id === "plain");
  assert.ok(plainLayer);
  assert.equal(plainLayer.grade.brightness, 100);
  assert.equal(plainLayer.blur, 0);
  assert.equal(plainLayer.frameWidth, 1);

  // The new fields survive a save and load round trip.
  const restored = sanitizeTimeline(JSON.parse(JSON.stringify(timeline)));
  const restoredText = restored.clips.find((clip) => clip.id === "clip-t");
  const colorFrames = keyframesFor(restoredText, "textColor");
  assert.equal(colorFrames.length, 2);
  assert.equal(colorFrames[0].color, "#ff0000");
  assert.equal(keyframesFor(restored.clips.find((clip) => clip.id === "clip-v"), "maskX").length, 2);
});

test("keyframe copy, paste, move, duplicate, easing, curves, presets and motion paths work", () => {
  let timeline = createTimeline();
  timeline = addTimelineClip(timeline, { kind: "video", sourceId: "v", name: "V.mp4", duration: 10, startSec: 0, id: "clip-v" });
  timeline = addKeyframe(timeline, "clip-v", { property: "opacity", atSec: 0.5, value: 0 });
  timeline = addKeyframe(timeline, "clip-v", { property: "opacity", atSec: 1.5, value: 1 });
  const clip = () => timeline.clips.find((item) => item.id === "clip-v");
  const [first, second] = keyframesFor(clip(), "opacity");

  // Previous and next keyframe lookups.
  assert.equal(neighborKeyframe(clip(), "opacity", 0.2, 1).atSec, 0.5);
  assert.equal(neighborKeyframe(clip(), "opacity", 1.2, -1).atSec, 0.5);
  assert.equal(neighborKeyframe(clip(), "opacity", 1.2, 1).atSec, 1.5);
  assert.equal(neighborKeyframe(clip(), "opacity", 0.2, -1), null);
  assert.equal(neighborKeyframe(clip(), "opacity", 2, 1), null);
  // With no frames for the chosen property, a lookup uses any property.
  assert.equal(neighborKeyframe(clip(), "blur", 0.2, 1).atSec, 0.5);

  // Move a keyframe in time and value.
  timeline = updateKeyframe(timeline, "clip-v", first.id, { atSec: 0.75, value: 0.25 });
  assert.equal(keyframesFor(clip(), "opacity")[0].atSec, 0.75);
  assert.equal(keyframesFor(clip(), "opacity")[0].value, 0.25);
  // Moving onto another keyframe replaces it and keeps one frame at that time.
  timeline = updateKeyframe(timeline, "clip-v", first.id, { atSec: 1.5 });
  assert.equal(keyframesFor(clip(), "opacity").length, 1);
  assert.equal(keyframesFor(clip(), "opacity")[0].value, 0.25);
  timeline = addKeyframe(timeline, "clip-v", { property: "opacity", atSec: 0.5, value: 0 });
  const moved = keyframesFor(clip(), "opacity")[0];

  // Duplicate makes a new keyframe with a new id.
  const beforeDup = keyframesFor(clip(), "opacity").length;
  timeline = duplicateKeyframe(timeline, "clip-v", moved.id, 0.25);
  const opacityFrames = keyframesFor(clip(), "opacity");
  assert.equal(opacityFrames.length, beforeDup + 1);
  assert.equal(opacityFrames.filter((frame) => frame.atSec === 0.25).length, 1);
  assert.equal(opacityFrames.find((frame) => frame.atSec === 0.25).id !== moved.id, true);
  // Duplicate without a free time still moves away from the source time.
  timeline = addKeyframe(timeline, "clip-v", { property: "opacity", atSec: 10, value: 1 });
  const lastFrame = keyframesFor(clip(), "opacity").find((frame) => frame.atSec === 10);
  const dupAtEnd = duplicateKeyframe(timeline, "clip-v", lastFrame.id);
  assert.equal(keyframesFor(dupAtEnd.clips.find((item) => item.id === "clip-v"), "opacity").some((frame) => frame.atSec === 9.75), true);

  // Copy and paste puts a frame with the copied values and a new id at the new time.
  const copied = { property: "opacity", value: 0.3, ease: "easeIn" };
  timeline = pasteKeyframe(timeline, "clip-v", copied, 2);
  const pasted = keyframesFor(clip(), "opacity").find((frame) => frame.atSec === 2);
  assert.ok(pasted);
  assert.equal(pasted.value, 0.3);
  assert.equal(pasted.ease, "easeIn");
  assert.equal(pasted.id !== moved.id, true);
  assert.equal(pasteKeyframe(timeline, "clip-v", null, 3), timeline);

  // Custom Bezier curves shape the move and survive a save and load round trip.
  const curve = [0.42, 0, 0.58, 1];
  timeline = setKeyframeEase(timeline, "clip-v", pasted.id, "bezier", curve);
  const curved = keyframesFor(clip(), "opacity").find((frame) => frame.id === pasted.id);
  assert.equal(curved.ease, "bezier");
  assert.deepEqual(curved.bezier, curve);
  assert.equal(curved.id, pasted.id);
  assert.ok(Math.abs(easeMix("bezier", 0.5, [0.25, 0, 0.75, 1]) - 0.5) < 0.0001);
  assert.ok(easeMix("bezier", 0.25, curve) < 0.25);
  assert.ok(easeMix("bezier", 0.75, curve) > 0.75);
  const stored = sanitizeTimeline(JSON.parse(JSON.stringify(timeline)));
  const keptCurve = keyframesFor(stored.clips.find((item) => item.id === "clip-v"), "opacity").find((frame) => frame.id === pasted.id);
  assert.equal(keptCurve.ease, "bezier");
  assert.deepEqual(keptCurve.bezier, curve);
  // Switching back to a named ease drops the curve.
  const linearAgain = setKeyframeEase(timeline, "clip-v", pasted.id, "linear");
  const linearFrame = keyframesFor(linearAgain.clips.find((item) => item.id === "clip-v"), "opacity").find((frame) => frame.id === pasted.id);
  assert.equal(linearFrame.ease, "linear");
  assert.equal(linearFrame.bezier, undefined);
  assert.equal(setKeyframeEase(timeline, "clip-v", pasted.id, "nope"), timeline);

  // Subtle value clamping for the new properties.
  assert.equal(addKeyframe(timeline, "clip-v", { property: "cropLeft", atSec: 3, value: 5 }).clips.find((item) => item.id === "clip-v").keyframes.find((frame) => frame.property === "cropLeft").value, 0.45);
  assert.equal(addKeyframe(timeline, "clip-v", { property: "blur", atSec: 3, value: -2 }).clips.find((item) => item.id === "clip-v").keyframes.find((frame) => frame.property === "blur").value, 0);

  // New presets: spin in, blur in, colour pop, slide out, zoom out and pulse.
  const preset = (id) => applyKeyframePreset(timeline, "clip-v", id).clips.find((item) => item.id === "clip-v");
  assert.deepEqual(keyframesFor(preset("spin-in"), "rotation").map((frame) => [frame.atSec, frame.value]), [[0, -90], [0.8, 0]]);
  assert.deepEqual(keyframesFor(preset("blur-in"), "blur").map((frame) => [frame.atSec, frame.value]), [[0, 1], [0.7, 0]]);
  assert.deepEqual(keyframesFor(preset("color-pop"), "saturation").map((frame) => [frame.atSec, frame.value]), [[0, 40], [0.8, 100]]);
  assert.deepEqual(keyframesFor(preset("slide-out"), "x").map((frame) => [frame.atSec, frame.value]), [[9.3, 0], [10, -0.6]]);
  assert.deepEqual(keyframesFor(preset("zoom-out"), "scale").map((frame) => [frame.atSec, frame.value]), [[0, 1.18], [10, 1]]);
  assert.deepEqual(keyframesFor(preset("pulse"), "scale").map((frame) => [frame.atSec, frame.value]), [[0, 1], [5, 1.12], [10, 1]]);

  // Motion path samples the picture position over the clip.
  let pathTimeline = addKeyframe(timeline, "clip-v", { property: "x", atSec: 0, value: 0 });
  pathTimeline = addKeyframe(pathTimeline, "clip-v", { property: "x", atSec: 2, value: 1 });
  pathTimeline = addKeyframe(pathTimeline, "clip-v", { property: "y", atSec: 1, value: 0.5 });
  const pathClip = pathTimeline.clips.find((item) => item.id === "clip-v");
  const points = motionPathPoints(pathClip);
  assert.deepEqual(points.map((point) => point.atSec), [0, 1,2, 10]);
  assert.equal(points[0].x, 0);
  assert.equal(points[1].x, 0.5);
  assert.equal(points[2].x, 1);
  assert.equal(points[1].y, 0.5);
  assert.deepEqual(motionPathPoints({ ...pathClip, keyframes: [] }), []);
});
// ---------------------------------------------------------------------------
// Storyboard module: scene fields, organisation, scriptwriter, versions,
// Prompter handoff, and Editor transfer.
// ---------------------------------------------------------------------------

import {
  addScriptVersion,
  approvedVersionOf,
  buildEditorTransfer,
  buildPrompterHandoff,
  compareScripts,
  generateScript,
  groupScenes,
  headingOptions,
  insertSceneAt,
  makeProposal,
  makeScriptVersion,
  mergeSceneWithNext,
  moveSceneTo,
  patchStoryboardScene,
  pasteSceneAt,
  prompterScriptText,
  sceneTimes,
  scriptBriefFor,
  scriptStatusOf,
  splitSceneAt,
  storyboardExportJson,
  transformScript,
  ungroupScenes,
  visibleScenes,
} from "../src/lib/clipwright-storyboard.ts";

import {
  DEFAULT_DISPLAY,
  DEFAULT_SHORTCUTS,
  PROMPTER_AI_ACTIONS,
  addPrompterRecording,
  addPrompterVersion,
  currentPrompterDoc,
  deliveryFeedback,
  derivedPrompterDoc,
  ensureExtension,
  findSpeechMatch,
  insertMarkup,
  isApproxWord,
  keyLabel,
  makePrompterProposal,
  makePrompterVersion,
  nextTakeNumber,
  normalizeEventKey,
  parsePrompterScript,
  prompterRecordingFileName,
  prompterRecordingName,
  prompterTextFromScenes,
  recordingExtensionFor,
  replaceScriptText,
  sanitizeDisplay,
  sanitizePresets,
  sanitizeShortcutMap,
  sentenceForWord,
  storyboardHasNewerScript,
  syllableHint,
} from "../src/lib/clipwright-prompter.ts";

const ANY_TRANSITION = TRANSITION_GROUPS.flatMap((group) => group.items)[0].id;

function baseProject() {
  return createProject({ name: "Demo", brief: "Time blocking", audience: "Busy leads", tone: "Clear and friendly" });
}

test("storyboard scene extras survive sanitize and locked scenes resist changes", () => {
  const p = baseProject();
  assert.equal(p.videoTitle, "Demo");
  assert.equal(p.description, "Time blocking");
  assert.deepEqual(p.scriptVersions, []);
  assert.equal(p.prompterHandoff, null);
  assert.equal(p.storyboardTransfer, null);
  const scenes = addScene(p.scenes, {
    id: "s1",
    kind: "hook",
    title: "Hook",
    narration: "First line.",
    onScreen: "Hi",
    visual: "Wide shot of a desk",
    seconds: 6,
    dialogue: "Hey there",
    supportingText: "Sub",
    cta: "Start today",
    notes: "secret note",
    shotType: "Close-up",
    cameraAngle: "Low angle",
    cameraMovement: "Dolly in",
    subject: "Presenter",
    location: "Office",
    lighting: "Soft daylight",
    mood: "Friendly",
    composition: "Rule of thirds",
    background: "Bookshelf",
    mediaId: "m1",
    mediaName: "clip.mp4",
    voiceId: "a1",
    musicId: "a2",
    sfx: "Whoosh",
    voiceTone: "Calm and steady",
    musicMood: "Upbeat",
    audioNote: "Loud intro",
    narrationDuration: 4.5,
    transitionIn: ANY_TRANSITION,
    transitionOut: ANY_TRANSITION,
    pauseBefore: 1.5,
    pauseAfter: 0.5,
    designFont: "serif",
    textColor: "#ffcc00",
    accentColor: "#112233",
    textPlacement: "top",
    animation: "pop",
    graphicStyle: "Bold lower third",
    useBranding: false,
    color: "#22B88A",
    groupId: "g1",
    locked: true,
    completed: true,
    heading: "chapter",
  });
  const saved = sanitizeProject(JSON.parse(JSON.stringify({ ...p, scenes })));
  assert.ok(saved);
  const scene = saved.scenes[0];
  assert.equal(scene.dialogue, "Hey there");
  assert.equal(scene.shotType, "Close-up");
  assert.equal(scene.cameraMovement, "Dolly in");
  assert.equal(scene.mediaId, "m1");
  assert.equal(scene.mediaName, "clip.mp4");
  assert.equal(scene.voiceTone, "Calm and steady");
  assert.equal(scene.narrationDuration, 4.5);
  assert.equal(scene.transitionOut, ANY_TRANSITION);
  assert.equal(scene.pauseBefore, 1.5);
  assert.equal(scene.designFont, "serif");
  assert.equal(scene.textColor, "#ffcc00");
  assert.equal(scene.textPlacement, "top");
  assert.equal(scene.animation, "pop");
  assert.equal(scene.useBranding, false);
  assert.equal(scene.color, "#22B88A");
  assert.equal(scene.completed, true);
  assert.equal(scene.heading, "chapter");
  assert.equal(scene.locked, true);
  // Locked scenes keep their content.
  const blocked = patchStoryboardScene(saved.scenes, "s1", { title: "Hacked", narration: "Changed" }, false);
  assert.equal(blocked[0].title, "Hook");
  assert.equal(blocked[0].narration, "First line.");
  // Lock can be turned off, then edits work. Live typing keeps a trailing space.
  const unlocked = patchStoryboardScene(blocked, "s1", { locked: false }, false);
  assert.equal(unlocked[0].locked, false);
  const typing = patchStoryboardScene(unlocked, "s1", { narration: "Hello " }, true);
  assert.equal(typing[0].narration, "Hello ");
  const trimmed = patchStoryboardScene(unlocked, "s1", { narration: "  Hello world.  " }, false);
  assert.equal(trimmed[0].narration, "Hello world.");
  // Unknown values fall back safely.
  const bad = patchStoryboardScene(unlocked, "s1", { designFont: "comic", textColor: "red", kind: "nonsense" }, false);
  assert.equal(bad[0].designFont, "sans");
  assert.equal(bad[0].textColor, "#ffffff");
  assert.equal(bad[0].kind, "hook");
});

test("storyboard scene organisation keeps ids stable and supports large projects", () => {
  let scenes = [];
  for (let i = 0; i < 30; i += 1) {
    scenes = insertSceneAt(scenes, scenes.length, {
      id: `sc-${i}`,
      title: `Scene ${i + 1}`,
      narration: `Line one for ${i + 1}. Line two for ${i + 1}. Line three. Line four.`,
      seconds: 10,
    });
  }
  assert.equal(scenes.length, 30);
  assert.deepEqual(
    scenes.slice(0, 3).map((scene) => scene.id),
    ["sc-0", "sc-1", "sc-2"]
  );
  // Move to index 5 keeps every id and the order of the rest.
  const moved = moveSceneTo(scenes, 0, 5);
  assert.equal(moved[5].id, "sc-0");
  assert.equal(moved.length, 30);
  assert.deepEqual(
    moved.map((scene) => scene.id).sort(),
    scenes.map((scene) => scene.id).sort()
  );
  assert.deepEqual(
    moved.slice(0, 5).map((scene) => scene.id),
    ["sc-1", "sc-2", "sc-3", "sc-4", "sc-5"]
  );
  // A move beyond the end lands on the last position.
  const last = moveSceneTo(scenes, 2, 999);
  assert.equal(last[29].id, "sc-2");
  assert.equal(last.length, 30);
  assert.equal(last[2].id, "sc-3");

  // Split one scene into two. The first half keeps the id, the rest keep theirs.
  const split = splitSceneAt(scenes, "sc-3", "sc-new");
  assert.equal(split.length, 31);
  const at = split.findIndex((scene) => scene.id === "sc-3");
  assert.equal(split[at + 1].id, "sc-new");
  assert.equal(split[at].narration, "Line one for 4. Line two for 4.");
  assert.equal(split[at + 1].narration, "Line three. Line four.");
  assert.equal(split[at].seconds, 5);
  assert.equal(split[at + 1].seconds, 5);
  assert.equal(split[at + 2].id, "sc-4");
  // Locked scenes cannot be split.
  const lockedScenes = patchStoryboardScene(scenes, "sc-2", { locked: true }, false);
  assert.equal(splitSceneAt(lockedScenes, "sc-2", "sc-x").length, 30);

  // Merge joins two scenes and removes the second.
  const merged = mergeSceneWithNext(scenes, "sc-1");
  assert.equal(merged.length, 29);
  assert.equal(merged[1].id, "sc-1");
  assert.equal(merged[1].seconds, 20);
  assert.ok(merged[1].narration.includes("Line one for 2."));
  assert.ok(merged[1].narration.includes("Line one for 3."));
  assert.equal(merged[2].id, "sc-3");

  // Paste gives a copy a new id and clears lock/hidden/group.
  const copySource = { ...scenes[1], locked: true, hidden: true, groupId: "g" };
  const pasted = pasteSceneAt(scenes, 2, copySource, "sc-paste");
  assert.equal(pasted[2].id, "sc-paste");
  assert.equal(pasted[2].locked, false);
  assert.equal(pasted[2].hidden, false);
  assert.equal(pasted[2].groupId, "");
  assert.equal(pasted[2].narration, copySource.narration);
  assert.equal(pasted[2].title, copySource.title);

  // Group, ungroup, hide, and headings.
  const grouped = groupScenes(scenes, ["sc-1", "sc-3", "sc-5"], "grp-1");
  assert.equal(grouped.find((scene) => scene.id === "sc-1").groupId, "grp-1");
  assert.equal(grouped.find((scene) => scene.id === "sc-2").groupId, "");
  const ungrouped = ungroupScenes(grouped, ["sc-1", "sc-3"]);
  assert.equal(ungrouped.find((scene) => scene.id === "sc-1").groupId, "");
  assert.equal(ungrouped.find((scene) => scene.id === "sc-5").groupId, "grp-1");
  const hidden = patchStoryboardScene(scenes, "sc-4", { hidden: true }, false);
  assert.equal(visibleScenes(hidden).length, 29);
  assert.equal(visibleScenes(hidden).some((scene) => scene.id === "sc-4"), false);
  const chapter = headingOptions(scenes, "chapter");
  assert.equal(chapter.title, "Chapter 1");
  assert.equal(chapter.heading, "chapter");
  const secondChapter = headingOptions([...scenes, { ...scenes[0], id: "ch", heading: "chapter" }], "chapter");
  assert.equal(secondChapter.title, "Chapter 2");
  const section = headingOptions(scenes, "section");
  assert.equal(section.title, "Section heading 1");

  // Start and end times follow scene order and seconds.
  const timed = sceneTimes(scenes);
  assert.equal(timed[0].startSec, 0);
  assert.equal(timed[0].endSec, 10);
  assert.equal(timed[1].startSec, 10);
  assert.equal(timed[29].endSec, 300);
});
test("local scriptwriter stages proposals without touching project content", () => {
  let p = baseProject();
  p = {
    ...p,
    scriptBrief: {
      topic: "Time blocking",
      audience: "busy team leads",
      objective: "plan the week",
      durationSec: 60,
      tone: "Clear and friendly",
      platform: "YouTube",
      keyInfo: "Plan on Friday\nBatch small tasks\nProtect deep work",
      cta: "Start today",
    },
    objective: "plan the week",
    platform: "YouTube",
  };
  const brief = scriptBriefFor(p);
  assert.equal(brief.topic, "Time blocking");
  const script = generateScript(brief);
  assert.ok(script.includes("Time blocking"));
  assert.ok(script.includes("Start today") || script.includes("start today"));
  assert.ok(script.includes("Plan on Friday"));
  assert.ok(script.includes("busy team leads"));
  assert.equal(generateScript(brief), script);
  const alternative = generateScript(brief, "alternative");
  assert.notEqual(alternative, script);
  const shortBrief = { ...brief, durationSec: 20 };
  assert.ok(generateScript(shortBrief).split(/\s+/).length < script.split(/\s+/).length);

  assert.notEqual(transformScript(script, "rewrite", brief), script);
  assert.ok(transformScript(script, "expand", brief).split(/\s+/).length > script.split(/\s+/).length);
  assert.ok(transformScript(script, "shorten", brief).split(/\s+/).length <= script.split(/\s+/).length);
  assert.ok(transformScript(script, "tone", brief).includes("Hey, let's keep this simple."));
  assert.notEqual(transformScript(script, "hook", brief).split(/\n\n/)[0], script.split(/\n\n/)[0]);
  assert.ok(transformScript(script, "conclusion", brief).includes("Start today"));
  assert.notEqual(transformScript(script, "alternative", brief), script);
  // Empty text falls back to a fresh draft.
  assert.equal(transformScript("", "rewrite", brief), script);

  const rows = compareScripts("One.\n\nTwo.", "One.\n\nTwo changed.\n\nThree.");
  assert.deepEqual(rows.map((row) => row.kind), ["same", "changed", "added"]);

  // Proposals are pure: the project is unchanged until the UI accepts them.
  const scenes = addScene(p.scenes, { id: "a", title: "Hook", narration: "Time blocking saves an hour each day.", seconds: 5 });
  p = { ...p, scenes };
  const split = makeProposal("split", p, "First paragraph line one.\n\nSecond paragraph line two.");
  assert.equal(split.kind, "scenes");
  assert.equal(split.scenes.length, 2);
  assert.notEqual(split.scenes[0].id, "a");
  const withEmpty = { ...p, scenes: addScene(p.scenes, { id: "b", title: "Demo", seconds: 5 }) };
  const narration = makeProposal("narration", withEmpty, "");
  assert.equal(narration.kind, "scenes");
  assert.equal(narration.scenes[0].narration, "Time blocking saves an hour each day.");
  assert.ok(narration.scenes[1].narration.length > 0);
  assert.equal(withEmpty.scenes[1].narration, "");
  const visuals = makeProposal("visuals", withEmpty, "");
  assert.equal(visuals.kind, "scenes");
  assert.ok(visuals.scenes[0].visual.length > 0);
  assert.ok(visuals.scenes[0].shotType.length > 0);
  const durations = makeProposal("durations", withEmpty, "");
  assert.equal(durations.kind, "scenes");
  const rewrite = makeProposal("rewrite", withEmpty, "");
  assert.equal(rewrite.kind, "script");
  assert.notEqual(rewrite.text, "Time blocking saves an hour each day.");
  assert.equal(withEmpty.scenes[0].narration, "Time blocking saves an hour each day.");
  // Nothing to rewrite on an empty project.
  const empty = baseProject();
  assert.equal(makeProposal("rewrite", empty, ""), null);
  assert.equal(makeProposal("unknown-action", withEmpty, ""), null);
  // A second narration proposal has nothing left to fill.
  assert.equal(makeProposal("narration", { ...withEmpty, scenes: narration.scenes }, ""), null);
});

test("script versions track drafts, approvals, changes, and limits", () => {
  let p = baseProject();
  p = { ...p, scenes: addScene(p.scenes, { id: "s1", narration: "Draft one.", seconds: 5 }) };
  assert.equal(scriptStatusOf({ ...p, scenes: [] }).label, "No script");
  assert.equal(scriptStatusOf(p).label, "Draft");

  const draft = makeScriptVersion(p.scenes, { label: "First draft", origin: "manual" });
  assert.equal(draft.approved, false);
  assert.equal(draft.text, "Draft one.");
  let added = addScriptVersion(p, draft);
  p = { ...p, scriptVersions: added.versions, approvedVersionId: added.approvedVersionId };
  assert.equal(scriptStatusOf(p).label, "Draft");

  const approval = makeScriptVersion(p.scenes, { label: "Approved one", origin: "approval", approved: true });
  added = addScriptVersion(p, approval);
  p = { ...p, scriptVersions: added.versions, approvedVersionId: added.approvedVersionId };
  assert.equal(scriptStatusOf(p).label, "Approved");
  assert.equal(approvedVersionOf(p).id, approval.id);
  assert.equal(p.scriptVersions.filter((version) => version.approved).length, 1);

  // New edits after approval show as changed until the user accepts or approves again.
  p = { ...p, scenes: patchStoryboardScene(p.scenes, "s1", { narration: "Edited after approval." }, false) };
  assert.equal(scriptStatusOf(p).label, "Changed after approval");
  const extra = makeScriptVersion(p.scenes, { label: "AI draft", origin: "ai", approved: false });
  added = addScriptVersion(p, extra);
  p = { ...p, scriptVersions: added.versions, approvedVersionId: added.approvedVersionId };
  assert.equal(scriptStatusOf(p).label, "Changed after approval");
  assert.equal(p.approvedVersionId, approval.id);

  // A second approval replaces the approved flag and keeps the history.
  const second = makeScriptVersion(p.scenes, { label: "Approved two", origin: "approval", approved: true });
  added = addScriptVersion(p, second);
  p = { ...p, scriptVersions: added.versions, approvedVersionId: added.approvedVersionId };
  assert.equal(scriptStatusOf(p).label, "Approved");
  assert.equal(p.approvedVersionId, second.id);
  assert.equal(p.scriptVersions.filter((version) => version.approved).length, 1);
  assert.equal(p.scriptVersions.length, 4);

  // Handoff fields survive a save and load round trip.
  p = { ...p, prompterHandoff: { text: "Draft one.", sceneIds: ["s1"], format: "headings", includePauses: true, sourceVersionId: second.id, createdAt: 1234, sceneCount: 1 } };
  const saved = sanitizeProject(JSON.parse(JSON.stringify(p)));
  assert.equal(saved.scriptVersions.length, 4);
  assert.equal(saved.approvedVersionId, second.id);
  assert.equal(saved.prompterHandoff.text, "Draft one.");
  assert.equal(saved.prompterHandoff.format, "headings");
  assert.equal(saved.prompterHandoff.includePauses, true);
  assert.equal(saved.prompterHandoff.sourceVersionId, second.id);
  assert.equal(saved.scriptVersions.find((version) => version.id === second.id).scenes[0].narration, "Edited after approval.");
  // A stale approved id is cleared.
  const stale = sanitizeProject(JSON.parse(JSON.stringify({ ...p, approvedVersionId: "missing" })));
  assert.equal(stale.approvedVersionId, "");

  // Versions older than the cap are dropped. The approved id falls back to empty when its version is gone.
  for (let i = 0; i < 40; i += 1) {
    const more = makeScriptVersion(p.scenes, { label: `Extra ${i}`, origin: "manual" });
    added = addScriptVersion(p, more);
    p = { ...p, scriptVersions: added.versions, approvedVersionId: added.approvedVersionId };
  }
  assert.equal(p.scriptVersions.length, 30);
  const capped = sanitizeProject(JSON.parse(JSON.stringify(p)));
  assert.equal(capped.scriptVersions.length, 30);
  assert.ok(!capped.scriptVersions.some((version) => version.id === second.id));
  assert.equal(capped.approvedVersionId, "");
});

test("Prompter handoff keeps notes and visual directions out of the speaking script", () => {
  let p = baseProject();
  let scenes = addScene(p.scenes, { id: "s1", kind: "hook", title: "Opening", narration: "Hello world.", onScreen: "Say hi", visual: "Wide shot of a desk", seconds: 5 });
  scenes = addScene(scenes, { id: "s2", kind: "context", title: "Chapter One", heading: "chapter", narration: "Chapter intro.", visual: "Title over bokeh", seconds: 3 });
  scenes = addScene(scenes, { id: "s3", kind: "point", title: "Point", narration: "Second line.", dialogue: "Spoken dialogue.", visual: "Close-up", seconds: 6 });
  scenes = addScene(scenes, { id: "s4", kind: "point", title: "Hidden", narration: "Hidden line.", hidden: true, seconds: 4 });
  scenes = patchStoryboardScene(scenes, "s1", { notes: "secret note", audioNote: "loud intro", pauseBefore: 2, pauseAfter: 1, visual: "Wide shot of a desk" }, false);
  scenes = patchStoryboardScene(scenes, "s3", { notes: "another note", sfx: "Whoosh" }, false);
  p = { ...p, scenes };
  const visible = visibleScenes(scenes);
  assert.equal(visible.length, 3);

  const narration = prompterScriptText(visible, { format: "narration", includePauses: false });
  assert.equal(narration, "Hello world.\n\nChapter intro.\n\nSecond line.");
  assert.ok(!narration.includes("Wide shot"));
  assert.ok(!narration.includes("secret note"));
  assert.ok(!narration.includes("loud intro"));
  assert.ok(!narration.includes("Spoken dialogue"));
  assert.ok(!narration.includes("Hidden line"));
  assert.ok(!narration.includes("Whoosh"));

  const headings = prompterScriptText(visible, { format: "headings", includePauses: false });
  assert.ok(headings.includes("# Chapter One"));
  assert.ok(headings.includes("## Opening"));
  assert.ok(headings.includes("Hello world."));
  assert.ok(!headings.includes("Wide shot"));

  const stage = prompterScriptText(visible, { format: "stage", includePauses: false });
  assert.ok(stage.includes("[Stage direction:"));
  assert.ok(stage.includes("Wide shot of a desk"));
  assert.ok(!stage.includes("secret note"));
  assert.ok(!stage.includes("Spoken dialogue"));

  const pauses = prompterScriptText(visible, { format: "narration", includePauses: true });
  assert.ok(pauses.startsWith("[pause 2s]\nHello world.\n[pause 1s]"));
  assert.equal(prompterScriptText(visible, { format: "narration", includePauses: false }).includes("[pause"), false);

  // Handoff scopes.
  const none = buildPrompterHandoff(p, { scope: "approved", format: "narration", includePauses: false });
  assert.equal(none.ok, false);
  assert.ok(none.reason.length > 0);

  const all = buildPrompterHandoff(p, { scope: "all", format: "narration", includePauses: false });
  assert.equal(all.ok, true);
  assert.equal(all.handoff.sceneCount, 3);
  assert.deepEqual(all.handoff.sceneIds, ["s1", "s2", "s3"]);
  assert.equal(all.handoff.text, "Hello world.\n\nChapter intro.\n\nSecond line.");
  assert.equal(all.handoff.includePauses, false);
  assert.equal(all.handoff.sourceVersionId, "");

  const selected = buildPrompterHandoff(p, { scope: "selected", sceneIds: ["s3", "s4"], format: "narration", includePauses: false });
  assert.equal(selected.ok, true);
  assert.equal(selected.handoff.text, "Second line.");
  assert.deepEqual(selected.handoff.sceneIds, ["s3"]);
  const noSelection = buildPrompterHandoff(p, { scope: "selected", sceneIds: ["s4"], format: "narration", includePauses: false });
  assert.equal(noSelection.ok, false);

  // Approved scope uses the approved version, even when the scenes changed later.
  const approvedSource = scenes.map((scene) => (scene.id === "s1" ? { ...scene, narration: "Approved hello." } : scene));
  const version = makeScriptVersion(approvedSource, { label: "Approved cut", origin: "approval", approved: true });
  const added = addScriptVersion(p, version);
  p = { ...p, scenes: patchStoryboardScene(p.scenes, "s1", { narration: "Newer hello." }, false), scriptVersions: added.versions, approvedVersionId: added.approvedVersionId };
  const approvedHandoff = buildPrompterHandoff(p, { scope: "approved", format: "narration", includePauses: false });
  assert.equal(approvedHandoff.ok, true);
  assert.ok(approvedHandoff.handoff.text.includes("Approved hello."));
  assert.ok(!approvedHandoff.handoff.text.includes("Newer hello."));
  assert.equal(approvedHandoff.handoff.sourceVersionId, version.id);
  assert.equal(approvedHandoff.handoff.sceneCount, 3);

  // Empty narration gives a clear error, not an empty handoff.
  const silent = baseProject();
  const silentWithScene = { ...silent, scenes: addScene(silent.scenes, { id: "e1", narration: "", seconds: 5 }) };
  const empty = buildPrompterHandoff(silentWithScene, { scope: "all", format: "narration", includePauses: false });
  assert.equal(empty.ok, false);
  assert.ok(empty.reason.includes("no narration"));
});
test("Editor transfer builds an editable timeline and keeps other editing work on re-send", () => {
  let p = baseProject();
  p = {
    ...p,
    clips: addLocalClip(p.clips, { name: "B-roll.mp4", duration: 8, type: "video/mp4" }, "vid1"),
    media: addLocalClip(p.media, { name: "Logo.png", duration: 5, type: "image/png" }, "img1"),
  };
  let scenes = addScene(p.scenes, { id: "s1", kind: "hook", title: "Hook", narration: "Hello.", onScreen: "Big title", visual: "Close-up", audioNote: "Music up", seconds: 5, mediaId: "vid1", mediaName: "B-roll.mp4", transitionOut: ANY_TRANSITION });
  scenes = addScene(scenes, { id: "s2", kind: "point", title: "Hidden one", narration: "Hidden.", seconds: 4, hidden: true });
  scenes = addScene(scenes, { id: "s3", kind: "point", title: "Second", narration: "Next line.", seconds: 7, mediaId: "img1", mediaName: "Logo.png", transitionIn: ANY_TRANSITION });
  p = { ...p, scenes };

  // Existing editing work that the storyboard did not create.
  p = { ...p, timeline: addTimelineClip(p.timeline, { kind: "text", text: "Existing work", startSec: 60, name: "Existing work" }) };
  const existingId = p.timeline.clips[0].id;

  const first = buildEditorTransfer(p);
  assert.equal(first.transfer.count, 2);
  assert.deepEqual(first.transfer.sceneIds, ["s1", "s3"]);
  assert.equal(first.transfer.scenes[0].startSec, 0);
  assert.equal(first.transfer.scenes[0].endSec, 5);
  assert.equal(first.transfer.scenes[1].startSec, 5);
  assert.equal(first.transfer.scenes[1].endSec, 12);
  assert.equal(first.transfer.scenes[0].narration, "Hello.");
  assert.equal(first.transfer.scenes[0].visual, "Close-up");
  assert.equal(first.transfer.scenes[0].audioNote, "Music up");
  assert.equal(first.transfer.scenes[0].transitionOut, ANY_TRANSITION);
  assert.equal(first.transfer.scenes[1].mediaName, "Logo.png");
  assert.ok(first.transfer.clipIds.length >= 4);

  // The old clip stays. New clips cover both visible scenes in order.
  assert.ok(first.timeline.clips.some((clip) => clip.id === existingId));
  const textClips = first.timeline.clips.filter((clip) => clip.kind === "text" && first.transfer.clipIds.includes(clip.id)).sort((a, b) => a.startSec - b.startSec);
  assert.equal(textClips.length, 2);
  assert.equal(textClips[0].text, "Big title");
  assert.equal(textClips[0].startSec, 0);
  assert.equal(clipLength(textClips[0]), 5);
  assert.equal(textClips[1].text, "Second");
  assert.equal(textClips[1].startSec, 5);
  assert.equal(clipLength(textClips[1]), 7);
  const videoClips = first.timeline.clips.filter((clip) => clip.kind === "video" && first.transfer.clipIds.includes(clip.id));
  assert.equal(videoClips.length, 1);
  assert.equal(videoClips[0].sourceId, "vid1");
  assert.equal(videoClips[0].startSec, 0);
  const imageClips = first.timeline.clips.filter((clip) => clip.kind === "image" && first.transfer.clipIds.includes(clip.id));
  assert.equal(imageClips.length, 1);
  assert.equal(imageClips[0].sourceId, "img1");
  assert.equal(imageClips[0].startSec, 5);
  // No clip was made for the hidden scene.
  assert.ok(!first.timeline.clips.some((clip) => clip.text === "Hidden one" || clip.name === "Hidden one"));

  // Save the transfer, then send again after edits. Only storyboard clips are replaced.
  p = { ...p, timeline: first.timeline, storyboardTransfer: first.transfer };
  const userClip = addTimelineClip(p.timeline, { kind: "audio", sourceId: "music", name: "My song.mp3", duration: 10, startSec: 30 });
  const userId = userClip.clips[userClip.clips.length - 1].id;
  p = { ...p, timeline: userClip, scenes: patchStoryboardScene(p.scenes, "s1", { title: "Hook v2", onScreen: "Bigger title", mediaId: "", mediaName: "" }, false) };

  const second = buildEditorTransfer(p);
  assert.equal(second.transfer.count, 2);
  assert.ok(!second.timeline.clips.some((clip) => first.transfer.clipIds.includes(clip.id)));
  assert.ok(second.timeline.clips.some((clip) => clip.id === existingId));
  assert.ok(second.timeline.clips.some((clip) => clip.id === userId));
  assert.ok(second.timeline.clips.some((clip) => clip.text === "Bigger title" && second.transfer.clipIds.includes(clip.id)));
  assert.equal(second.timeline.clips.filter((clip) => clip.kind === "video" && clip.sourceId === "vid1").length, 0);
  assert.equal(new Set(second.transfer.clipIds).size, second.transfer.clipIds.length);
  assert.equal(second.timeline.clips.filter((clip) => second.transfer.clipIds.includes(clip.id)).length, second.transfer.clipIds.length);

  // Sanitized transfer data survives save and load.
  const saved = sanitizeProject(JSON.parse(JSON.stringify({ ...p, timeline: second.timeline, storyboardTransfer: second.transfer })));
  assert.equal(saved.storyboardTransfer.count, 2);
  assert.deepEqual(saved.storyboardTransfer.clipIds, second.transfer.clipIds);
  assert.equal(saved.storyboardTransfer.scenes[0].onScreen, "Bigger title");
  assert.equal(saved.storyboardTransfer.scenes[0].title, "Hook v2");

  // Export file holds the project, scenes, and handoff data.
  const parsed = JSON.parse(storyboardExportJson({ ...p, prompterHandoff: { text: "Hello.", sceneIds: ["s1"], format: "narration", includePauses: false, sourceVersionId: "", createdAt: 1, sceneCount: 1 } }, "Brand"));
  assert.equal(parsed.format, "clipwright-storyboard");
  assert.equal(parsed.version, 1);
  assert.equal(parsed.project.name, "Demo");
  assert.equal(parsed.scenes.length, 3);
  assert.equal(parsed.prompterHandoff.text, "Hello.");
  assert.equal(parsed.runtimeSeconds, 16);
});
/* ------------------------------------------------------------------ */
/* Prompter module                                                     */
/* ------------------------------------------------------------------ */

function prompterTestScene(overrides = {}) {
  return {
    id: "scene-1",
    kind: "voiceover",
    title: "",
    narration: "",
    onScreen: "",
    visual: "",
    seconds: 5,
    dialogue: "",
    supportingText: "",
    cta: "",
    notes: "",
    audioNote: "",
    pauseBefore: 0,
    pauseAfter: 0,
    hidden: false,
    ...overrides,
  };
}

test("prompter project fields start empty and follow the storyboard", () => {
  const project = baseProject();
  assert.equal(project.prompterScript, null);
  assert.deepEqual(project.prompterVersions, []);
  assert.deepEqual(project.prompterRecordings, []);
  const doc = currentPrompterDoc(project);
  assert.equal(doc.origin, "storyboard");
  assert.equal(doc.sourceProjectId, project.id);
  assert.equal(storyboardHasNewerScript(project), false);
});

test("prompter script markup parses blocks, sentences and spoken words", () => {
  const text = "# Title\n## Scene 1 · Intro\n[pause 2s]\nHello there. This works.\n[speaker: Host]\nHost: Read this [say: Clipwright = clip-right] now.\n---\n## Scene 2\nGoodbye.";
  const parsed = parsePrompterScript(text, ["scene-a", "scene-b"]);
  assert.equal(parsed.sceneCount, 2);
  const headings = parsed.blocks.filter((block) => block.kind === "heading");
  assert.equal(headings.length, 3);
  assert.equal(headings[1].text, "Scene 1 · Intro");
  assert.equal(headings[1].sceneId, "scene-a");
  const pause = parsed.blocks.find((block) => block.kind === "pause");
  assert.equal(pause.seconds, 2);
  const speakers = parsed.blocks.filter((block) => block.kind === "speaker");
  assert.equal(speakers.length, 2);
  assert.equal(speakers[0].text, "Host");
  const paragraphs = parsed.blocks.filter((block) => block.kind === "paragraph");
  assert.equal(paragraphs.length, 3);
  assert.equal(paragraphs[0].sentences.length, 2);
  assert.deepEqual(paragraphs[0].sentences[0].words, ["hello", "there"]);
  assert.equal(paragraphs[0].sentences[1].wordStart, 2);
  assert.equal(parsed.wordCount, 8);
  assert.ok(paragraphs[1].notes.some((note) => note.includes("Clipwright")));
  assert.ok(!paragraphs[1].text.includes("[say:"));
  assert.equal(parsed.blocks.find((block) => block.sceneIndex === 1 && block.kind === "heading").sceneId, "scene-b");
  const plain = parsePrompterScript("First paragraph line here.\nSecond paragraph has more detail.\nThird paragraph call to action.");
  assert.equal(plain.wordCount, 14);
  assert.equal(plain.readingSeconds, 6);
  assert.equal(parsePrompterScript("").wordCount, 0);
});

test("storyboard import keeps scene ids and never reads visual notes or hidden scenes", () => {
  const scenes = [
    prompterTestScene({
      id: "scene-a",
      title: "Opening",
      narration: "Welcome to the show.",
      dialogue: "Host: Hello there.",
      visual: "Close-up on hands",
      notes: "Shoot at noon",
      audioNote: "Upbeat music",
      onScreen: "Subscribe",
      cta: "Like and subscribe",
      pauseBefore: 0,
      pauseAfter: 1,
    }),
    prompterTestScene({ id: "scene-b", title: "Secret", narration: "Hidden words here.", hidden: true }),
    prompterTestScene({ id: "scene-c", title: "Demo", narration: "Show the steps.", pauseBefore: 1.5, pauseAfter: 0 }),
  ];
  const imported = prompterTextFromScenes(scenes);
  assert.ok(imported.includes("## Scene 1 · Opening"));
  assert.ok(imported.includes("Welcome to the show."));
  assert.ok(imported.includes("[speaker: Host]"));
  assert.ok(imported.includes("Hello there."));
  assert.ok(imported.includes("---"));
  assert.ok(imported.includes("## Scene 2 · Demo"));
  assert.ok(imported.includes("[pause 1s]"));
  assert.ok(imported.includes("[pause 1.5s]"));
  assert.ok(!imported.includes("Secret") && !imported.includes("Hidden words"));
  for (const forbidden of ["Close-up", "Shoot at noon", "Upbeat music", "Subscribe", "Like and subscribe"]) {
    assert.ok(!imported.includes(forbidden), forbidden);
  }
  const withoutExtras = prompterTextFromScenes(scenes, { includeTitles: false, includePauses: false, includeSpeakers: false });
  assert.ok(!withoutExtras.includes("## Scene"));
  assert.ok(!withoutExtras.includes("[pause"));
  assert.ok(!withoutExtras.includes("[speaker:"));
  assert.ok(withoutExtras.includes("Host: Hello there."));
  const project = baseProject();
  const doc = derivedPrompterDoc({ ...project, scenes });
  assert.equal(doc.origin, "storyboard");
  assert.deepEqual(doc.sceneIds, ["scene-a", "scene-c"]);
  assert.equal(doc.text, imported);
});

test("prompter edits never overwrite the storyboard script silently", () => {
  const project = baseProject();
  const scenes = [prompterTestScene({ id: "scene-a", title: "Opening", narration: "Welcome to the show." })];
  const custom = {
    ...project,
    scenes,
    prompterScript: { text: "My own words.", origin: "storyboard", sourceProjectId: project.id, sourceVersionId: "", sceneIds: ["scene-a"], updatedAt: 1 },
  };
  assert.equal(currentPrompterDoc(custom).text, "My own words.");
  assert.equal(storyboardHasNewerScript(custom), true);
  const own = { ...custom, prompterScript: { ...custom.prompterScript, origin: "custom" } };
  assert.equal(storyboardHasNewerScript(own), false);
  const handoff = {
    ...project,
    scenes,
    prompterHandoff: { text: "Handoff text.", sceneIds: ["scene-a"], sceneCount: 1, format: "narration", includePauses: true, sourceVersionId: "v1", createdAt: 100 },
  };
  const handoffDoc = currentPrompterDoc(handoff);
  assert.equal(handoffDoc.origin, "handoff");
  assert.equal(handoffDoc.text, "Handoff text.");
  assert.equal(handoffDoc.sourceVersionId, "v1");
});

test("find and replace and markup insert work on the script text", () => {
  const replaced = replaceScriptText("Hello world, hello team.", "hello", "Hi", { all: true });
  assert.equal(replaced.count, 2);
  assert.equal(replaced.text, "Hi world, Hi team.");
  const sensitive = replaceScriptText("Hello hello", "hello", "Hi", { matchCase: true, all: false });
  assert.equal(sensitive.count, 1);
  assert.equal(sensitive.text, "Hello Hi");
  const whole = replaceScriptText("cat catalog", "cat", "dog", { wholeWord: true, all: true });
  assert.equal(whole.text, "dog catalog");
  assert.equal(replaceScriptText("abc", "", "x").count, 0);
  const inserted = insertMarkup("Hello world", 5, 5, "\n[pause 2s]\n");
  assert.ok(inserted.text.includes("[pause 2s]"));
  const wrapped = insertMarkup("Hello world", 6, 11, "[say: ", "]", "word = hint");
  assert.equal(wrapped.text, "Hello [say: world]");
  assert.equal(wrapped.selectionEnd - wrapped.selectionStart, 5);
});

test("local script proposals never change the source and cover every action", () => {
  const source = "However, we utilize approximately five tools. Second sentence adds more detail here. Um, we are ready to demonstrate this.";
  for (const action of PROMPTER_AI_ACTIONS) {
    const proposal = makePrompterProposal(action.id, source, 60);
    assert.ok(proposal, action.id);
    assert.equal(proposal.action, action.id);
    assert.equal(typeof proposal.summary, "string");
    assert.ok(proposal.summary.length > 0);
    if (action.id === "feedback") {
      assert.equal(proposal.kind, "feedback");
      assert.ok(proposal.notes.length >= 2);
      assert.equal(proposal.text, source);
    } else if (proposal.kind === "feedback") {
      // "Improve script" reports that the clean text needs no change.
      assert.equal(action.id, "improve");
      assert.equal(proposal.text, source);
      assert.ok(proposal.notes.length >= 1);
    } else {
      assert.equal(proposal.kind, "text", action.id);
      assert.notEqual(proposal.text, source, action.id);
    }
  }
  assert.equal(source, "However, we utilize approximately five tools. Second sentence adds more detail here. Um, we are ready to demonstrate this.");
  assert.equal(makePrompterProposal("rewrite", "   "), null);
  assert.equal(makePrompterProposal("not-an-action", source), null);
  assert.equal(makePrompterProposal("simplify", "We utilize approximately five tools.").text, "We use about five tools.");
  assert.ok(makePrompterProposal("conversational", "It is important to note that we cannot wait.").text.includes("Remember, we can't wait."));
  const shortened = makePrompterProposal("shorten", "One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty.");
  assert.ok(parsePrompterScript(shortened.text).wordCount < 20);
  assert.ok(makePrompterProposal("expand", "First line.").text.includes("In practice"));
  assert.ok(makePrompterProposal("pauses", "First line.").text.includes("[pause 2s]"));
  const spoken = makePrompterProposal("pronunciation", "The pronunciation matters.");
  assert.ok(spoken.text.includes("[say: pronunciation"));
  assert.ok(spoken.notes.some((note) => note.startsWith("pronunciation:")));
  assert.ok(syllableHint("pronunciation").includes("-"));
  assert.ok(makePrompterProposal("improve", "The the  report .").text.includes("The report"));
  const noChange = makePrompterProposal("improve", "Clean text.");
  assert.equal(noChange.kind, "feedback");
  assert.equal(noChange.summary, "No change needed");
});

test("delivery feedback scores pace, sentence length and filler words", () => {
  const long = deliveryFeedback(
    "Um, this is a very long sentence that keeps going and going with many extra words that add little value to the listener who waits for the end of it all.",
    60
  );
  assert.ok(long.score < 100);
  assert.ok(long.notes.length > 0);
  const joined = long.notes.join(" ");
  assert.ok(joined.includes("longer than 24 words"));
  assert.ok(joined.includes("filler"));
  assert.ok(long.stats.fillers >= 2);
  const empty = deliveryFeedback("", 60);
  assert.equal(empty.score, 0);
  assert.equal(empty.notes.length, 1);
  const good = deliveryFeedback("Short line here. Another clear line. What do you think?\n[pause 2s]", 15);
  assert.ok(good.score > 60);
  assert.ok(good.notes.some((note) => note.includes("Pause markers")));
});

test("prompter versions keep newest first and stop at twenty", () => {
  let versions = [];
  for (let i = 0; i < 25; i += 1) {
    versions = addPrompterVersion(versions, makePrompterVersion(`Text ${i}`, { label: `Version ${i}`, origin: "manual", createdAt: i + 1 }));
  }
  assert.equal(versions.length, 20);
  assert.equal(versions[0].label, "Version 24");
  assert.equal(versions[19].label, "Version 5");
  assert.equal(versions[0].text, "Text 24");
});

test("speech matching follows exact and approximate words and recovers within a wider window", () => {
  const words = ["welcome", "to", "the", "simple", "weekly", "report", "that", "fills", "itself"];
  assert.equal(isApproxWord("report", "reports"), true);
  assert.equal(isApproxWord("report", "repord"), true);
  assert.equal(isApproxWord("report", "banana"), false);
  assert.equal(isApproxWord("to", "do"), false);
  assert.deepEqual(findSpeechMatch(words, ["to", "the", "simple"], 0, 25), { cursor: 4, matched: 3, score: 1 });
  const fuzzy = findSpeechMatch(words, ["simpl", "weekly", "report"], 0, 25);
  assert.ok(fuzzy && fuzzy.cursor === 6 && fuzzy.matched === 3);
  assert.equal(findSpeechMatch(words, ["banana", "orange", "pear"], 0, 25), null);
  assert.equal(findSpeechMatch(words, ["itself"], 0, 25).cursor, 9);
  assert.equal(findSpeechMatch(words, ["itself"], 2, 3), null);
  assert.equal(findSpeechMatch([], ["word"], 0), null);
  const parsed = parsePrompterScript("First sentence here. Second one follows.");
  assert.equal(sentenceForWord(parsed, 2), parsed.blocks[0].sentences[0].id);
  assert.equal(sentenceForWord(parsed, 3), parsed.blocks[0].sentences[0].id);
  assert.equal(sentenceForWord(parsed, 4), parsed.blocks[0].sentences[1].id);
  assert.equal(sentenceForWord(parsed, 0), parsed.blocks[0].sentences[0].id);
});

test("display settings and presets are clamped and cleaned", () => {
  const display = sanitizeDisplay({ fontSize: 10, lineHeight: 9, readingPosition: 99, textTop: -5, align: "justify", mirror: "yes", fontColor: "red", background: "#112233" });
  assert.equal(display.fontSize, 24);
  assert.equal(display.lineHeight, 2.4);
  assert.equal(display.readingPosition, 60);
  assert.equal(display.textTop, 5);
  assert.equal(display.align, "center");
  assert.equal(display.mirror, false);
  assert.equal(display.fontColor, DEFAULT_DISPLAY.fontColor);
  assert.equal(display.background, "#112233");
  assert.equal(sanitizeDisplay({ fontSize: 70, mirror: true }).fontSize, 70);
  assert.equal(sanitizeDisplay({ mirror: true }).mirror, true);
  assert.deepEqual(sanitizeDisplay(null), DEFAULT_DISPLAY);
  const presets = sanitizePresets([
    { id: "p1", name: "Big mirror", display: { ...DEFAULT_DISPLAY, fontSize: 999, mirror: true } },
    { id: "p2", name: "   ", display: DEFAULT_DISPLAY },
    "junk",
  ]);
  assert.equal(presets.length, 1);
  assert.equal(presets[0].display.fontSize, 140);
  assert.equal(presets[0].display.mirror, true);
  assert.deepEqual(sanitizePresets("bad"), []);
});

test("keyboard shortcuts are configurable and merge with defaults", () => {
  const custom = sanitizeShortcutMap({ playPause: "P", mirror: "x", bogus: "q", record: 7 });
  assert.equal(custom.playPause, "p");
  assert.equal(custom.mirror, "x");
  assert.equal(custom.record, DEFAULT_SHORTCUTS.record);
  assert.equal(custom.fullscreen, "f");
  assert.equal(custom.restart, "home");
  assert.equal(normalizeEventKey(" "), "space");
  assert.equal(normalizeEventKey("ArrowUp"), "arrowup");
  assert.equal(keyLabel("space"), "Space");
  assert.equal(keyLabel("p"), "P");
  assert.equal(sanitizeShortcutMap(null).playPause, "space");
});

test("recording helpers name takes, count takes per scene and mode, and cap the library", () => {
  const recs = [
    { take: 1, mode: "camera", sceneId: "scene-a" },
    { take: 3, mode: "camera", sceneId: "scene-a" },
    { take: 2, mode: "voiceover", sceneId: "scene-a" },
    { take: 5, mode: "camera", sceneId: "scene-b" },
  ];
  assert.equal(nextTakeNumber(recs, "scene-a", "camera"), 4);
  assert.equal(nextTakeNumber(recs, "scene-a", "voiceover"), 3);
  assert.equal(nextTakeNumber(recs, "", "camera"), 1);
  assert.equal(nextTakeNumber([], "scene-a", "screen"), 1);
  assert.equal(prompterRecordingName("camera", 2, "Opening"), "Opening · Camera take 2");
  assert.equal(prompterRecordingName("voiceover", 1), "Voiceover 1");
  assert.equal(prompterRecordingName("camera-screen", 4), "Screen + camera take 4");
  assert.equal(recordingExtensionFor("video/webm;codecs=vp9,opus"), "webm");
  assert.equal(recordingExtensionFor("video/mp4"), "mp4");
  assert.equal(recordingExtensionFor("audio/mp4"), "m4a");
  assert.equal(recordingExtensionFor("audio/webm"), "webm");
  assert.equal(ensureExtension("Take 1", "webm"), "Take 1.webm");
  assert.equal(ensureExtension("Take 1.webm", "webm"), "Take 1.webm");
  assert.equal(prompterRecordingFileName("My Project!", { name: "Take 1", extension: "webm" }), "My-Project-Take-1.webm");
  let list = [];
  for (let i = 0; i < 105; i += 1) list = addPrompterRecording(list, { id: `r${i}` });
  assert.equal(list.length, 100);
  assert.equal(list[0].id, "r104");
});

test("prompter script, versions and recordings survive sanitize with caps", () => {
  const base = baseProject();
  const raw = {
    ...base,
    prompterScript: { text: "Hello there.", origin: "custom", sourceProjectId: "proj-x", sourceVersionId: "v1", sceneIds: ["scene-a"], updatedAt: 123 },
    prompterVersions: Array.from({ length: 25 }, (_, i) => ({ id: `v${i}`, label: `Version ${i}`, origin: "manual", createdAt: i + 1, text: `Text ${i}` })),
    prompterRecordings: Array.from({ length: 105 }, (_, i) => ({
      id: `rec-${i}`,
      name: `Take ${i}`,
      mode: i === 0 ? "weird" : "camera",
      projectId: base.id,
      projectName: base.name,
      sceneId: "scene-a",
      sceneNumber: 1,
      sceneTitle: "Opening",
      duration: 4.26,
      createdAt: 1000 + i,
      mime: "video/webm",
      extension: "webm",
      size: 2048,
      take: 1,
      saved: i === 1,
      sentToCuts: false,
      sentToEditor: i === 2,
      thumb: i === 0 ? "javascript:alert(1)" : "",
    })),
  };
  const clean = sanitizeProject(JSON.parse(JSON.stringify(raw)));
  assert.ok(clean);
  assert.equal(clean.prompterScript.origin, "custom");
  assert.equal(clean.prompterScript.text, "Hello there.");
  assert.equal(clean.prompterScript.sourceProjectId, "proj-x");
  assert.deepEqual(clean.prompterScript.sceneIds, ["scene-a"]);
  assert.equal(clean.prompterVersions.length, 20);
  assert.equal(clean.prompterVersions[0].id, "v0");
  assert.ok(!clean.prompterVersions.some((version) => version.id === "v24"));
  assert.equal(clean.prompterRecordings.length, 100);
  assert.equal(clean.prompterRecordings[0].mode, "camera");
  assert.equal(clean.prompterRecordings[0].thumb, "");
  assert.equal(clean.prompterRecordings[0].duration, 4.3);
  assert.equal(clean.prompterRecordings[1].saved, true);
  assert.equal(clean.prompterRecordings[2].sentToEditor, true);
  const emptyScript = sanitizeProject({ ...base, prompterScript: { text: "   ", origin: "custom" } });
  assert.equal(emptyScript.prompterScript, null);
});
