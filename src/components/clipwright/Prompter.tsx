"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Download, Maximize2, Mic, Pause, Play, RotateCcw, Square } from "lucide-react";
import {
  countWords,
  estimateSeconds,
  fitScenesToDuration,
  formatClock,
  isLoopbackInputLabel,
  narrationText,
  totalSeconds,
  type Project,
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
import { deleteVoiceMedia, loadVoiceMedia, saveVoiceMedia } from "@/lib/clipwright-media";
import {
  ConfirmButton,
  dangerBtn,
  downloadBlob,
  inputClass,
  panelClass,
  primaryBtn,
  safeFileName,
  secondaryBtn,
} from "./ui";

/** Some WebM recordings carry no length in the header. A far seek makes the browser find the end. */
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
        // The timer above still ends the read.
      }
    };
    audio.onerror = () => finish(0);
    audio.src = url;
  });
}

export default function Prompter({
  project,
  onGoStoryboard,
  onUpdate,
}: {
  project: Project;
  onGoStoryboard: () => void;
  onUpdate: (updater: (project: Project) => Project) => void;
}) {
  const text = narrationText(project.scenes);
  const words = countWords(text);
  const readingTime = estimateSeconds(text);

  const [fontSize, setFontSize] = useState(50);
  const [speed, setSpeed] = useState(36);
  const [mirror, setMirror] = useState(false);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [recording, setRecording] = useState(false);
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);
  const [voiceBlob, setVoiceBlob] = useState<Blob | null>(null);
  const [voiceDuration, setVoiceDuration] = useState(0);
  const [voiceNote, setVoiceNote] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const [micInputs, setMicInputs] = useState<AudioInputOption[]>([]);
  const [micInputId, setMicInputId] = useState("");
  const [micInUse, setMicInUse] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const speedRef = useRef(speed);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const voiceUrlRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const recorder = recorderRef.current;
      if (recorder) {
        recorder.onstop = null;
        if (recorder.state !== "inactive") {
          try {
            recorder.stop();
          } catch {
            // The recorder may already be stopped.
          }
        }
      }
      recorderRef.current = null;
      for (const track of streamRef.current?.getTracks() ?? []) track.stop();
      streamRef.current = null;
      if (voiceUrlRef.current) URL.revokeObjectURL(voiceUrlRef.current);
      voiceUrlRef.current = null;
    };
  }, []);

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

  useEffect(() => {
    setMicInputId(readSavedAudioInput());
    const reload = async () => {
      const inputs = await listAudioInputs();
      if (mountedRef.current) setMicInputs(inputs);
    };
    void reload();
    const devices = navigator.mediaDevices;
    if (!devices || typeof devices.addEventListener !== "function") return;
    const onChange = () => void reload();
    devices.addEventListener("devicechange", onChange);
    return () => devices.removeEventListener("devicechange", onChange);
  }, []);

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let last = performance.now();
    const startBox = boxRef.current;
    if (!startBox) return;
    // Keep the position as a decimal. Some browsers round scrollTop to whole pixels,
    // so adding a small fraction straight to scrollTop can round to zero and never move.
    let position = startBox.scrollTop;
    let applied = startBox.scrollTop;
    const tick = (now: number) => {
      const delta = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      const box = boxRef.current;
      if (!box) return;
      // A wheel, key or touch scroll moves the box away from our last value. Follow it.
      if (Math.abs(box.scrollTop - applied) > 1.5) position = box.scrollTop;
      const maxTop = Math.max(0, box.scrollHeight - box.clientHeight);
      position = Math.min(maxTop, position + speedRef.current * delta);
      box.scrollTop = position;
      applied = box.scrollTop;
      setElapsed((value) => value + delta);
      if (position >= maxTop - 0.5) {
        setRunning(false);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running]);

  function replaceVoiceUrl(url: string | null) {
    if (voiceUrlRef.current) URL.revokeObjectURL(voiceUrlRef.current);
    voiceUrlRef.current = url;
    setVoiceUrl(url);
  }

  async function startRecording() {
    if (recording) return;
    setVoiceError("");
    setVoiceNote("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setVoiceError("This browser cannot record audio.");
      return;
    }
    setMicInUse("");
    let stream: MediaStream;
    try {
      stream = await openMicrophone(micInputId);
    } catch (micError) {
      const name =
        micError && typeof micError === "object" && "name" in micError
          ? String((micError as { name?: unknown }).name ?? "")
          : "";
      if (mountedRef.current) {
        setVoiceError(
          name === "NotFoundError" || name === "DevicesNotFoundError"
            ? "No microphone was found. Connect a microphone, then try again."
            : "Microphone access was blocked. Allow the microphone in this browser, then try again."
        );
      }
      return;
    }
    if (!mountedRef.current) {
      for (const track of stream.getTracks()) track.stop();
      return;
    }
    try {
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((type) =>
        MediaRecorder.isTypeSupported(type)
      );
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      streamRef.current = stream;
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        void finishRecording();
      };
      recorder.start();
      startedAtRef.current = performance.now();
      setRecording(true);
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
      if (text) setRunning(true);
    } catch {
      for (const track of stream.getTracks()) track.stop();
      streamRef.current = null;
      recorderRef.current = null;
      if (mountedRef.current) setVoiceError("This browser could not start the recorder.");
    }
  }

  async function finishRecording() {
    const startedAt = startedAtRef.current || performance.now();
    const elapsedSeconds = Math.max(0.1, (performance.now() - startedAt) / 1000);
    for (const track of streamRef.current?.getTracks() ?? []) track.stop();
    streamRef.current = null;
    recorderRef.current = null;
    const chunks = chunksRef.current;
    chunksRef.current = [];
    if (!mountedRef.current) return;
    setRecording(false);
    if (chunks.length === 0) {
      setVoiceError("The recording was empty.");
      return;
    }
    const blob = new Blob(chunks, { type: chunks[0].type || "audio/webm" });
    replaceVoiceUrl(URL.createObjectURL(blob));
    setVoiceBlob(blob);
    const seconds = Math.round(elapsedSeconds * 10) / 10;
    setVoiceDuration(seconds);
    const saved = await saveVoiceMedia(project.id, blob);
    if (!mountedRef.current) return;
    const clock = formatClock(Math.round(seconds));
    setVoiceNote(
      saved
        ? `Recorded ${clock}. Saved in this browser.`
        : `Recorded ${clock}. This browser could not keep the file after a reload.`
    );
  }

  function stopRecording() {
    setRunning(false);
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        // The recorder may already be stopping.
      }
    } else {
      setRecording(false);
    }
  }

  async function deleteRecording() {
    replaceVoiceUrl(null);
    setVoiceBlob(null);
    setVoiceDuration(0);
    setVoiceNote("");
    setVoiceError("");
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

  function toggle() {
    if (!text) return;
    const box = boxRef.current;
    if (!running) {
      if (box && box.scrollTop + box.clientHeight >= box.scrollHeight - 2) {
        box.scrollTop = 0;
        setElapsed(0);
      }
      setRunning(true);
    } else {
      setRunning(false);
    }
  }

  function reset() {
    if (boxRef.current) boxRef.current.scrollTop = 0;
    setElapsed(0);
    setRunning(false);
  }

  async function enterFullscreen() {
    try {
      await stageRef.current?.requestFullscreen?.();
    } catch {
      /* Full screen is optional and may be blocked by the browser. */
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const tag = (event.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON") return;
    if (event.key === " ") {
      event.preventDefault();
      toggle();
    } else if (event.key.toLowerCase() === "r") {
      event.preventDefault();
      reset();
    }
  }

  const pickedMicIndex = micInputs.findIndex((input) => input.deviceId === micInputId);
  const pickedMicLabel = pickedMicIndex >= 0 ? audioInputName(micInputs[pickedMicIndex], pickedMicIndex) : "";
  const loopbackLabel = [micInUse, pickedMicLabel].find((label) => isLoopbackInputLabel(label)) ?? "";
  const micWarning = loopbackLabel
    ? `"${loopbackLabel}" looks like a system-audio input, not a microphone. Pick your microphone in Microphone device so the recording has your voice.`
    : "";

  if (!text) {
    return (
      <div className={`${panelClass} p-6 text-center`}>
        <h2 className="text-lg font-semibold text-[#eaf2ff]">This project has no narration yet.</h2>
        <p className="mt-1 text-sm text-[#8fa7c7]">Add scenes and narration in the Storyboard, then come back to read them on camera.</p>
        <button type="button" className={`${primaryBtn} mt-4`} onClick={onGoStoryboard}>
          Open storyboard
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className={`${panelClass} p-4`} aria-label="Prompter controls">
        <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={primaryBtn}
              onClick={toggle}
              disabled={recording}
              aria-label={running ? "Pause scrolling" : "Start scrolling"}
            >
              {running ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
              {running ? "Pause" : "Start"}
            </button>
            <button type="button" className={secondaryBtn} onClick={reset} aria-label="Reset prompter">
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Reset
            </button>
            <button type="button" className={secondaryBtn} onClick={() => void enterFullscreen()} aria-label="Full screen prompter">
              <Maximize2 className="h-4 w-4" aria-hidden="true" /> Full screen
            </button>
          </div>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">
              Text size · {fontSize}px
            </span>
            <input
              aria-label="Text size"
              type="range"
              min={28}
              max={96}
              step={2}
              value={fontSize}
              onChange={(event) => setFontSize(Number(event.target.value))}
              className="w-40 accent-[#5aa9ff]"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">
              Scroll speed · {speed}
            </span>
            <input
              aria-label="Scroll speed"
              type="range"
              min={10}
              max={110}
              step={2}
              value={speed}
              onChange={(event) => setSpeed(Number(event.target.value))}
              className="w-40 accent-[#5aa9ff]"
            />
          </label>
          <label className="flex items-center gap-2 pb-2 text-[13px] text-[#c5d8f0]">
            <input
              type="checkbox"
              checked={mirror}
              onChange={(event) => setMirror(event.target.checked)}
              className="h-4 w-4 accent-[#5aa9ff]"
            />
            Mirror text
          </label>
          <div className="ml-auto pb-1 text-right text-[12px] text-[#8fa7c7]">
            <p className="font-semibold text-[#d5e3f7] tabular-nums">{formatClock(elapsed)} elapsed</p>
            <p>
              {words} words · about {formatClock(readingTime)} to read
            </p>
          </div>
        </div>
      </section>

      <section className={`${panelClass} p-4`} aria-label="Voice recording">
        <div className="flex flex-wrap items-center gap-2">
          {!recording ? (
            <button type="button" className={secondaryBtn} onClick={() => void startRecording()} aria-label="Record voice">
              <Mic className="h-4 w-4" aria-hidden="true" /> Record voice
            </button>
          ) : (
            <button type="button" className={dangerBtn} onClick={stopRecording} aria-label="Stop recording">
              <Square className="h-3.5 w-3.5" aria-hidden="true" /> Stop recording
            </button>
          )}
          <label className="block w-full sm:w-60">
            <span className="mb-1 block text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">
              Microphone device
            </span>
            <select
              aria-label="Microphone device"
              value={micInputId}
              disabled={recording}
              onChange={(event) => {
                setMicInputId(event.target.value);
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
            <span role="status" className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#ffb9b0]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#ff6b6b] motion-reduce:animate-none" aria-hidden="true" />
              Recording…
            </span>
          )}
          {voiceUrl && (
            <>
              <audio controls src={voiceUrl} aria-label="Voice recording player" className="h-9 max-w-full" />
              <span className="text-[12px] font-semibold text-[#d5e3f7] tabular-nums">
                {formatClock(Math.round(voiceDuration))} recorded
              </span>
              <button
                type="button"
                className={secondaryBtn}
                onClick={downloadVoice}
                disabled={!voiceBlob}
                aria-label="Download voice recording"
              >
                <Download className="h-4 w-4" aria-hidden="true" /> Download
              </button>
              <ConfirmButton
                label="Delete recording"
                confirmLabel="Confirm delete"
                ariaLabel="Delete voice recording"
                className={secondaryBtn}
                onConfirm={() => void deleteRecording()}
              />
            </>
          )}
          {voiceDuration > 0 && project.scenes.length > 0 && (
            <button
              type="button"
              className={secondaryBtn}
              onClick={fitToRecording}
              aria-label="Fit scenes to recording length"
            >
              Fit scenes to recording
            </button>
          )}
        </div>
        {recording && micInUse && (
          <p className="mt-2 text-[12px] leading-5 text-[#9db4d2]">Recording from: {micInUse}</p>
        )}
        {micWarning && <p className="mt-2 text-[12px] leading-5 text-[#ffb9b0]">{micWarning}</p>}
        <p className="mt-2 text-[12px] leading-5 text-[#8fa7c7]">
          Record your voice while the script scrolls. The recording stays in this browser. Use its length to set the
          scene times.
        </p>
        {voiceError && (
          <p role="alert" className="mt-2 rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-[12px] text-[#ffb9b0]">
            {voiceError}
          </p>
        )}
        {voiceNote && (
          <p role="status" className="mt-2 rounded-lg border border-[#234b80] bg-[#0d2240] px-3 py-2 text-[12px] text-[#a9d1ff]">
            {voiceNote}
          </p>
        )}
      </section>

      <div
        ref={stageRef}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        aria-label="Prompter screen"
        className="relative rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-[#5aa9ff]"
      >
        <div
          ref={boxRef}
          role="region"
          aria-label="Scrolling script"
          className="relative h-[58vh] max-h-[680px] min-h-[380px] scroll-auto overflow-y-auto rounded-3xl border border-[#1c3049] bg-[#050b15] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none sticky top-[34%] z-10 mx-4 h-px bg-[#5aa9ff]/60"
          />
          <div
            className="mx-auto max-w-3xl px-6 pt-[19vh] pb-[55vh] text-center font-semibold tracking-tight whitespace-pre-wrap text-[#f2f7ff]"
            style={{
              fontSize: `${fontSize}px`,
              lineHeight: 1.5,
              transform: mirror ? "scaleX(-1)" : undefined,
            }}
          >
            {text}
          </div>
        </div>
        <p className="mt-2 text-center text-[12px] text-[#6f88a8]">
          Click the screen, then press Space to start or pause and R to reset. {running ? "Scrolling now." : "Ready when you are."}
        </p>
      </div>
    </div>
  );
}
