"use client";

import { useMemo, useRef, useState } from "react";
import { Camera, Film, Layers, Plus, Search, Upload, Wand2 } from "lucide-react";
import {
  CLIP_TARGETS,
  SHORT_PLATFORMS,
  clipsToText,
  findClips,
  findClipsFromSentences,
  formatClock,
  formatTimestamp,
  narrationText,
  parseSubtitles,
  sentencesFromScenes,
  sentencesFromSubtitles,
  timedSentences,
  transcriptFromSentences,
  trimCandidate,
  type BrandKit,
  type ClipCandidate,
  type Project,
  type ScriptSentence,
  type ShortClipPick,
  type ShortPlatformId,
} from "@/lib/clipwright";
import { CopyButton, Field, chipClass, inputClass, panelClass, primaryBtn, secondaryBtn } from "./ui";

type TimingSource = "scenes" | "subtitles" | "words";

const TIMING_LABEL: Record<TimingSource, string> = {
  scenes: "real project scene times",
  subtitles: "exact subtitle file times",
  words: "word count or 0:00 markers",
};

export default function Shorts({
  project,
  brand,
  onCreateShort,
  onCreateClipShort,
  onGoRecorder,
  onGoCuts,
  onGoEditor,
}: {
  project: Project;
  brand?: BrandKit;
  onCreateShort: (text: string, name: string) => void;
  onCreateClipShort?: (
    picks: ShortClipPick[],
    options: { name: string; platform: ShortPlatformId }
  ) => void | Promise<void>;
  onGoRecorder?: () => void;
  onGoCuts?: () => void;
  onGoEditor?: () => void;
}) {
  const projectScript = useMemo(() => narrationText(project.scenes), [project.scenes]);
  const projectSentences = useMemo(() => sentencesFromScenes(project.scenes), [project.scenes]);
  const [text, setText] = useState(projectScript);
  const [target, setTarget] = useState(30);
  const [candidates, setCandidates] = useState<ClipCandidate[]>([]);
  const [resultSentences, setResultSentences] = useState<ScriptSentence[]>([]);
  const [sentences, setSentences] = useState<ScriptSentence[] | null>(() => sentencesFromScenes(project.scenes));
  const [timings, setTimings] = useState<TimingSource>("scenes");
  const [searched, setSearched] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  /* Short builder: chosen pieces of the project's clips. */
  const [picks, setPicks] = useState<Record<string, { on: boolean; inSec: number; outSec: number }>>({});
  const [platform, setPlatform] = useState<ShortPlatformId>("youtube-shorts");
  const [shortName, setShortName] = useState(`${project.name} short`.slice(0, 80));
  const [buildingShort, setBuildingShort] = useState(false);
  const accent = brand?.accent || "#5aa9ff";
  const platformInfo = SHORT_PLATFORMS.find((item) => item.id === platform) ?? SHORT_PLATFORMS[0];
  const platformLimit = platform === "youtube" ? 0 : platform === "instagram-reels" ? 90 : 60;
  const clipRows = project.clips.map((clip) => {
    const saved = picks[clip.id];
    const inSec = saved ? saved.inSec : 0;
    const outSec = saved ? saved.outSec : clip.duration;
    return { clip, on: saved?.on ?? false, inSec, outSec, length: Math.max(0, outSec - inSec) };
  });
  const chosenRows = clipRows.filter((row) => row.on && row.length >= 0.1);
  const shortLength = chosenRows.reduce((sum, row) => sum + row.length, 0);
  const overLimit = platformLimit > 0 && shortLength > platformLimit;

  function togglePick(clip: Project["clips"][number]) {
    setPicks((current) => {
      const saved = current[clip.id];
      const on = !(saved?.on ?? false);
      return { ...current, [clip.id]: saved ? { ...saved, on } : { on, inSec: 0, outSec: clip.duration } };
    });
  }

  function setPickRange(clip: Project["clips"][number], side: "inSec" | "outSec", value: number) {
    if (!Number.isFinite(value)) return;
    setPicks((current) => {
      const saved = current[clip.id] ?? { on: true, inSec: 0, outSec: clip.duration };
      const clean = Math.round(Math.max(0, value) * 10) / 10;
      if (side === "inSec") {
        const inSec = Math.round(Math.min(clean, Math.max(0, saved.outSec - 0.1)) * 10) / 10;
        return { ...current, [clip.id]: { ...saved, on: true, inSec } };
      }
      const outSec = Math.round(Math.min(clip.duration, Math.max(clean, saved.inSec + 0.1)) * 10) / 10;
      return { ...current, [clip.id]: { ...saved, on: true, outSec } };
    });
  }

  async function buildShort() {
    if (!onCreateClipShort || buildingShort || chosenRows.length === 0) return;
    setBuildingShort(true);
    try {
      await onCreateClipShort(
        chosenRows.map((row) => ({ clipId: row.clip.id, inSec: row.inSec, outSec: row.outSec })),
        { name: shortName.trim() || `${project.name} short`, platform }
      );
    } finally {
      setBuildingShort(false);
    }
  }

  const words = text.trim() ? text.trim().split(/\s+/).filter(Boolean).length : 0;

  function clearResults() {
    setCandidates([]);
    setResultSentences([]);
    setSearched(false);
  }

  function findNow() {
    const base = sentences && sentences.length > 0 ? sentences : null;
    const found = base ? findClipsFromSentences(base, target, { limit: 4 }) : findClips(text, target, { limit: 4 });
    setCandidates(found);
    setResultSentences(base ?? timedSentences(text));
    setSearched(true);
    setError("");
  }

  function handleTextChange(value: string) {
    setText(value);
    setSentences(null);
    setTimings("words");
    setNote("");
    setError("");
    clearResults();
  }

  function useProjectScript() {
    setText(projectScript);
    setSentences(projectSentences);
    setTimings("scenes");
    setNote("");
    setError("");
    clearResults();
  }

  async function handleImport(file: File | null | undefined) {
    if (!file) return;
    setNote("");
    setError("");
    try {
      const raw = await file.text();
      const looksTimed = /-->/.test(raw) || /\.(srt|vtt)$/i.test(file.name);
      if (looksTimed) {
        const cues = parseSubtitles(raw);
        const list = sentencesFromSubtitles(cues);
        if (list.length === 0) {
          setError("No timed lines were found in that file.");
          return;
        }
        setText(transcriptFromSentences(list));
        setSentences(list);
        setTimings("subtitles");
        clearResults();
        setNote(`Imported ${cues.length} subtitle lines with exact times.`);
      } else {
        setText(raw.slice(0, 100000).trim());
        setSentences(null);
        setTimings("words");
        clearResults();
        setNote(`Imported text from ${file.name}.`);
      }
    } catch {
      setError("The file could not be read.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function changeTrim(candidate: ClipCandidate, side: "start" | "end", value: number) {
    let start = candidate.startIndex;
    let end = candidate.endIndex;
    if (side === "start") {
      start = value;
      if (start > end) end = start;
    } else {
      end = value;
      if (end < start) start = end;
    }
    const next = trimCandidate(candidate, resultSentences, start, end, target);
    setCandidates((current) => current.map((item) => (item.id === candidate.id ? { ...next, id: candidate.id } : item)));
  }

  return (
    <div className="space-y-5">
      <section className={`${panelClass} p-4 sm:p-5`} aria-label="Short builder">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[#eaf2ff]">Build a short from your clips</h2>
            <p className="mt-0.5 max-w-2xl text-[13px] leading-5 text-[#8fa7c7]">
              Pick the clips to use and the part of each one to keep. The pieces go back to back on a new project for
              the platform you choose. Then edit it and export it in the Editor.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onGoRecorder && (
              <button type="button" className={secondaryBtn} onClick={onGoRecorder}>
                <Camera className="h-4 w-4" aria-hidden="true" /> Open Recorder
              </button>
            )}
            {onGoCuts && (
              <button type="button" className={secondaryBtn} onClick={onGoCuts}>
                <Film className="h-4 w-4" aria-hidden="true" /> Open Cuts
              </button>
            )}
          </div>
        </div>

        {project.clips.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-[#223650] px-4 py-6 text-center text-sm leading-6 text-[#8fa7c7]">
            This project has no clips yet. Record one in the Recorder or add one in Cuts, then come back here to build a
            short.
            {(onGoRecorder || onGoCuts) && (
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {onGoRecorder && (
                  <button type="button" className={primaryBtn} onClick={onGoRecorder}>
                    <Camera className="h-4 w-4" aria-hidden="true" /> Open Recorder
                  </button>
                )}
                {onGoCuts && (
                  <button type="button" className={secondaryBtn} onClick={onGoCuts}>
                    <Film className="h-4 w-4" aria-hidden="true" /> Open Cuts
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            <ul className="mt-4 space-y-2">
              {clipRows.map((row, index) => (
                <li key={row.clip.id} className="rounded-xl border border-[#1b2f4a] bg-[#0a1626] p-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={row.on}
                        onChange={() => togglePick(row.clip)}
                        aria-label={`Include clip ${index + 1}: ${row.clip.name}`}
                        className="h-4 w-4 shrink-0 accent-[#5aa9ff]"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-[#eaf2ff]">{row.clip.name}</span>
                        <span className="block text-[12px] text-[#8fa7c7] tabular-nums">
                          {formatClock(row.clip.duration)} total{row.clip.caption ? ` · ${row.clip.caption}` : ""}
                        </span>
                      </span>
                    </label>
                    <div className="flex flex-wrap items-end gap-2">
                      <Field label="From (s)">
                        <input
                          type="number"
                          min={0}
                          max={Math.max(0, Math.round((row.outSec - 0.1) * 10) / 10)}
                          step={0.1}
                          value={row.inSec}
                          onChange={(event) => setPickRange(row.clip, "inSec", Number(event.target.value))}
                          aria-label={`Start second for clip ${index + 1}`}
                          className={`${inputClass} w-24 py-1.5 text-[12px]`}
                        />
                      </Field>
                      <Field label="To (s)">
                        <input
                          type="number"
                          min={0.1}
                          max={row.clip.duration}
                          step={0.1}
                          value={row.outSec}
                          onChange={(event) => setPickRange(row.clip, "outSec", Number(event.target.value))}
                          aria-label={`End second for clip ${index + 1}`}
                          className={`${inputClass} w-24 py-1.5 text-[12px]`}
                        />
                      </Field>
                      <span className="pb-2 text-[12px] font-semibold text-[#9fc9ff] tabular-nums">
                        {formatClock(row.length)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-4 grid gap-4 md:grid-cols-[220px_minmax(0,1fr)]">
              <Field label="Short platform">
                <select
                  aria-label="Short platform"
                  className={inputClass}
                  value={platform}
                  onChange={(event) => setPlatform(event.target.value as ShortPlatformId)}
                >
                  {SHORT_PLATFORMS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label} · {item.aspect}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Short title">
                <input
                  aria-label="Short title"
                  className={inputClass}
                  value={shortName}
                  maxLength={80}
                  onChange={(event) => setShortName(event.target.value)}
                />
              </Field>
            </div>

            <div
              className="mt-3 rounded-xl border bg-[#081221] p-3"
              style={{ borderColor: accent }}
              aria-label="Short preview"
            >
              <p className="text-[12px] font-semibold text-[#eaf2ff]">
                {platformInfo.label} · {platformInfo.aspect} · {formatClock(shortLength)} ·{" "}
                {chosenRows.length} {chosenRows.length === 1 ? "clip" : "clips"}
              </p>
              <p className="mt-0.5 text-[12px] text-[#8fa7c7]">{platformInfo.hint}</p>
              {chosenRows.length > 0 && (
                <div aria-hidden="true" className="mt-2 flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-[#0c1729]">
                  {chosenRows.map((row) => (
                    <span
                      key={row.clip.id}
                      style={{
                        width: `${Math.max(2, (row.length / Math.max(0.1, shortLength)) * 100)}%`,
                        background: accent,
                      }}
                      className="block h-full rounded-full"
                    />
                  ))}
                </div>
              )}
            </div>

            {overLimit && (
              <p
                role="status"
                className="mt-3 rounded-lg border border-[#4a4468] bg-[#1c1f3d] px-3 py-2 text-[12px] leading-5 text-[#f0d9a8]"
              >
                This short runs {formatClock(shortLength)}. {platformInfo.label} works best up to {platformLimit} seconds.
                Trim some pieces or pick fewer clips.
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                className={primaryBtn}
                onClick={() => void buildShort()}
                disabled={!onCreateClipShort || buildingShort || chosenRows.length === 0}
                aria-label="Create short project"
              >
                <Layers className="h-4 w-4" aria-hidden="true" />{" "}
                {buildingShort ? "Building…" : "Create short project"}
              </button>
              {onGoEditor && (
                <button type="button" className={secondaryBtn} onClick={onGoEditor}>
                  <Layers className="h-4 w-4" aria-hidden="true" /> Open Editor
                </button>
              )}
              <p className="text-[12px] text-[#6f88a8]">
                {chosenRows.length === 0
                  ? "Pick at least one clip to build a short."
                  : `${chosenRows.length} ${chosenRows.length === 1 ? "clip" : "clips"} · ${formatClock(shortLength)} · ${platformInfo.label}`}
              </p>
            </div>
          </>
        )}
      </section>

      <section className={`${panelClass} p-4 sm:p-5`} aria-label="Clip finder">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[#eaf2ff]">Find short clips in a long script</h2>
            <p className="mt-0.5 max-w-2xl text-[13px] leading-5 text-[#8fa7c7]">
              The finder looks for windows that fit your target length. It ranks each one by its opening line, its
              ending, and how close it lands to the target. Times come from subtitle files you import, from real
              project scene times, from markers like 0:00 at the start of a line, or from word count.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={secondaryBtn} onClick={useProjectScript} disabled={!projectScript}>
              Use project script
            </button>
            <button type="button" className={secondaryBtn} onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4" aria-hidden="true" /> Import file
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".srt,.vtt,.txt,.md,text/plain,text/vtt,application/x-subrip"
              className="sr-only"
              aria-label="Choose a transcript or subtitle file"
              onChange={(event) => void handleImport(event.target.files?.[0])}
            />
          </div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_220px]">
          <Field label="Script or transcript">
            <textarea
              aria-label="Script or transcript"
              className={`${inputClass} min-h-[180px] leading-6`}
              rows={8}
              value={text}
              placeholder="Paste a podcast transcript, webinar script, or import an SRT or VTT file…"
              onChange={(event) => handleTextChange(event.target.value)}
            />
          </Field>
          <div className="space-y-3">
            <Field label="Target clip length">
              <select
                aria-label="Target clip length"
                className={inputClass}
                value={target}
                onChange={(event) => setTarget(Number(event.target.value))}
              >
                {CLIP_TARGETS.map((seconds) => (
                  <option key={seconds} value={seconds}>
                    About {seconds} seconds
                  </option>
                ))}
              </select>
            </Field>
            <button type="button" className={`${primaryBtn} w-full`} onClick={findNow}>
              <Search className="h-4 w-4" aria-hidden="true" /> Find clips
            </button>
            <p className="text-[12px] leading-5 text-[#6f88a8]">
              {words ? `${words} words in the text.` : "Add some text first."}
            </p>
            <p className="text-[12px] leading-5 text-[#6f88a8]">Times from: {TIMING_LABEL[timings]}.</p>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-3 rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-[13px] text-[#ffb9b0]">
            {error}
          </p>
        )}
        {note && (
          <p role="status" className="mt-3 rounded-lg border border-[#1f3f6a] bg-[#0a1b33] px-3 py-2 text-[12px] text-[#9fc9ff]">
            {note}
          </p>
        )}
      </section>

      {searched && (
        <section aria-label="Clip suggestions" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold tracking-tight text-[#eaf2ff]">
              Suggested short clips <span className="font-normal text-[#6f88a8]">({candidates.length})</span>
            </h2>
            <CopyButton label="Copy all clips" text={clipsToText(candidates)} title="Copy all clip plans" />
          </div>

          {candidates.length === 0 && (
            <p className="rounded-xl border border-dashed border-[#223650] px-4 py-8 text-center text-sm text-[#8fa7c7]">
              No stand-alone clips matched. Add more text, or pick a shorter target length.
            </p>
          )}

          {candidates.map((candidate, index) => {
            const lines = resultSentences.slice(candidate.startIndex, candidate.endIndex + 1);
            const lineOptions = lines.map((sentence, offset) => ({
              abs: candidate.startIndex + offset,
              sentence,
            }));
            return (
              <article key={candidate.id} aria-label={`Clip ${index + 1}`} className={`${panelClass} p-4`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#5aa9ff] px-2.5 py-0.5 text-[11px] font-bold text-[#061326]">Clip {index + 1}</span>
                  <span className="text-[12px] font-semibold text-[#d5e3f7] tabular-nums">
                    {formatTimestamp(candidate.startSec)} – {formatTimestamp(candidate.endSec)} · {Math.round(candidate.seconds)}s
                  </span>
                  {candidate.reasons.map((reason) => (
                    <span key={reason} className={chipClass}>
                      {reason}
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-[15px] leading-6 font-semibold text-[#eff6ff]">{candidate.hook}</p>
                <p className="mt-1.5 text-[13px] leading-6 text-[#a0bbd9]">{candidate.text}</p>

                <ol
                  aria-label={`Transcript lines for clip ${index + 1}`}
                  className="mt-3 space-y-1.5 rounded-xl border border-[#16263d] bg-[#091423] p-3"
                >
                  {lines.map((sentence, offset) => {
                    const first = offset === 0;
                    const last = offset === lines.length - 1;
                    return (
                      <li
                        key={candidate.startIndex + offset}
                        className={`flex gap-2 text-[12px] leading-5 ${first || last ? "text-[#eaf2ff]" : "text-[#8aa4c6]"}`}
                      >
                        <span className="shrink-0 font-semibold text-[#5aa9ff] tabular-nums">{formatTimestamp(sentence.startSec)}</span>
                        <span className="min-w-0 flex-1">
                          {sentence.text}
                          {first && <span className={`${chipClass} ml-1.5 align-middle`}>Start</span>}
                          {last && <span className={`${chipClass} ml-1.5 align-middle`}>End</span>}
                        </span>
                      </li>
                    );
                  })}
                </ol>

                <div className="mt-3 flex flex-wrap items-end gap-3">
                  <Field label="Start line">
                    <select
                      aria-label={`Start line for clip ${index + 1}`}
                      className={`${inputClass} w-auto py-1.5 text-[12px]`}
                      value={candidate.startIndex}
                      onChange={(event) => changeTrim(candidate, "start", Number(event.target.value))}
                    >
                      {lineOptions.map((item) => (
                        <option key={item.abs} value={item.abs}>
                          #{item.abs + 1} · {formatTimestamp(item.sentence.startSec)}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="End line">
                    <select
                      aria-label={`End line for clip ${index + 1}`}
                      className={`${inputClass} w-auto py-1.5 text-[12px]`}
                      value={candidate.endIndex}
                      onChange={(event) => changeTrim(candidate, "end", Number(event.target.value))}
                    >
                      {lineOptions.map((item) => (
                        <option key={item.abs} value={item.abs}>
                          #{item.abs + 1} · {formatTimestamp(item.sentence.startSec)}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <p className="pb-2 text-[12px] text-[#6f88a8]">Trim the window to the lines you want.</p>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <CopyButton label="Copy clip" text={candidate.text} title={`Copy clip ${index + 1}`} />
                  <button
                    type="button"
                    className={secondaryBtn}
                    onClick={() => onCreateShort(candidate.text, `Short · ${candidate.hook}`)}
                  >
                    <Wand2 className="h-4 w-4" aria-hidden="true" /> Make short project <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
