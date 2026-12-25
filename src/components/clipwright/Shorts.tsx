"use client";

import { useMemo, useRef, useState } from "react";
import { Plus, Search, Upload, Wand2 } from "lucide-react";
import {
  CLIP_TARGETS,
  clipsToText,
  findClips,
  findClipsFromSentences,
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
  onCreateShort,
}: {
  project: Project;
  brand?: BrandKit;
  onCreateShort: (text: string, name: string) => void;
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
