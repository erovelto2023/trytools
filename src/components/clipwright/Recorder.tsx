"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Download, Film, Mic, Monitor, MonitorPlay, Volume2 } from "lucide-react";
import {
  MAX_CLIPS,
  RECORDING_LABELS,
  RECORDING_SOURCES,
  addLocalClip,
  formatClock,
  isLoopbackInputLabel,
  makeId,
  narrationText,
  recordingClipName,
  recordingSoundLabel,
  type Project,
  type RecordingSource,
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
import { loadVoiceMedia, saveClipMedia } from "@/lib/clipwright-media";
import { ConfirmButton, dangerBtn, ghostBtn, inputClass, panelClass, primaryBtn, safeFileName, secondaryBtn } from "./ui";

type Status = "idle" | "starting" | "recording";

type RecordingResult = {
  blob: Blob;
  url: string;
  duration: number;
  size: number;
  type: string;
  source: RecordingSource;
  sound: string;
  saved: boolean;
  name: string;
};

const SOURCE_ICONS: Record<RecordingSource, typeof Camera> = {
  camera: Camera,
  screen: Monitor,
  both: MonitorPlay,
};

const VIDEO_MIMES = [
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm",
  "video/mp4",
];

/** Thrown for problems the user can fix, with a message written for them. */
class RecorderProblem extends Error {}

function errorNameOf(error: unknown): string {
  if (error && typeof error === "object" && "name" in error) return String((error as { name?: unknown }).name ?? "");
  return "";
}

function pickMime(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  return VIDEO_MIMES.find((type) => MediaRecorder.isTypeSupported(type)) ?? null;
}

function formatBytes(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "—";
  if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(value / 1024))} KB`;
}

function playQuietly(video: HTMLVideoElement): Promise<void> {
  return video
    .play()
    .catch(() => undefined)
    .then(() => undefined);
}

/** Draws the screen and the camera corner on one 16:9 frame for the combined recording. */
function drawMixedFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  screenVideo: HTMLVideoElement,
  cameraVideo: HTMLVideoElement
) {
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

export default function Recorder({
  project,
  onUpdate,
  onGoCuts,
  onGoPrompter,
}: {
  project: Project;
  onUpdate: (updater: (project: Project) => Project) => void;
  onGoCuts: () => void;
  onGoPrompter?: () => void;
}) {
  const [source, setSource] = useState<RecordingSource>("camera");
  const [withMic, setWithMic] = useState(true);
  const [withSystemAudio, setWithSystemAudio] = useState(true);
  const [status, setStatus] = useState<Status>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [result, setResult] = useState<RecordingResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [micMeter, setMicMeter] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [micQuiet, setMicQuiet] = useState(false);
  const [micInputs, setMicInputs] = useState<AudioInputOption[]>([]);
  const [micInputId, setMicInputId] = useState("");
  const [micInUse, setMicInUse] = useState("");
  /* Script and voice from the Prompter, ready to read while you record. */
  const [prompterText, setPrompterText] = useState(() => narrationText(project.scenes));
  const [prompterSize, setPrompterSize] = useState(18);
  const [prompterVoice, setPrompterVoice] = useState<{ url: string; size: number } | null>(null);
  const [frameInfo, setFrameInfo] = useState({
    inFrame: false,
    screenBlocked: false,
    micBlocked: false,
    cameraBlocked: false,
    href: "",
  });

  const statusRef = useRef<Status>("idle");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamsRef = useRef<MediaStream[]>([]);
  const previewStreamRef = useRef<MediaStream | null>(null);
  const helperVideosRef = useRef<HTMLVideoElement[]>([]);
  const screenEndRef = useRef<{ track: MediaStreamTrack; handler: () => void } | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const mimeRef = useRef("");
  const sourceRef = useRef<RecordingSource>("camera");
  const drawTimerRef = useRef<number | null>(null);
  const recordCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const mixNoteRef = useRef("");
  const soundRef = useRef(recordingSoundLabel(false, false));
  const systemAskedRef = useRef(false);
  const systemSharedRef = useRef(false);
  const resultUrlRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const busy = status !== "idle";
  const selectedHint = RECORDING_SOURCES.find((item) => item.id === source)?.hint ?? "";

  function updateStatus(next: Status) {
    statusRef.current = next;
    setStatus(next);
  }

  /** Stops helper videos, the drawing timer and every open camera, screen and mic track. */
  function releaseStreams() {
    if (drawTimerRef.current !== null) {
      window.clearInterval(drawTimerRef.current);
      drawTimerRef.current = null;
    }
    if (screenEndRef.current) {
      screenEndRef.current.track.removeEventListener("ended", screenEndRef.current.handler);
      screenEndRef.current = null;
    }
    for (const video of helperVideosRef.current) {
      try {
        video.pause();
        video.srcObject = null;
      } catch {
        /* The element is already gone. */
      }
    }
    helperVideosRef.current = [];
    analyserRef.current = null;
    micSourceRef.current = null;
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    for (const stream of streamsRef.current) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          /* The track may already be stopped. */
        }
      }
    }
    streamsRef.current = [];
    previewStreamRef.current = null;
    recordCanvasRef.current = null;
  }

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
            /* The recorder may already be stopped. */
          }
        }
      }
      recorderRef.current = null;
      releaseStreams();
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    };
    // The clean-up runs once, on unmount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* The voice recording that the Prompter saved for this project. */
  useEffect(() => {
    let alive = true;
    let url = "";
    void loadVoiceMedia(project.id)
      .then((blob) => {
        if (!alive || !blob) return;
        url = URL.createObjectURL(blob);
        setPrompterVoice({ url, size: blob.size });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [project.id]);

  useEffect(() => {
    if (status !== "recording") return;
    const tick = () => setElapsed(Math.max(0, (performance.now() - startedAtRef.current) / 1000));
    tick();
    const timer = window.setInterval(tick, 200);
    return () => window.clearInterval(timer);
  }, [status]);

  /* Shows how loud the microphone is, so a muted or silent mic is easy to spot. */
  useEffect(() => {
    if (status !== "recording" || !micMeter) return;
    const analyser = analyserRef.current;
    if (!analyser) return;
    const data = new Uint8Array(analyser.fftSize);
    let heardSomething = false;
    let quietFor = 0;
    const tick = () => {
      analyser.getByteTimeDomainData(data);
      let peak = 0;
      for (let i = 0; i < data.length; i += 1) {
        const value = Math.abs(data[i] - 128) / 128;
        if (value > peak) peak = value;
      }
      setMicLevel(Math.min(1, peak * 2.5));
      if (peak >= 0.01) {
        heardSomething = true;
        quietFor = 0;
      } else {
        quietFor += 150;
      }
      setMicQuiet(!heardSomething && quietFor >= 2000);
    };
    tick();
    const timer = window.setInterval(tick, 150);
    return () => window.clearInterval(timer);
  }, [status, micMeter]);

  /* Some preview panels put the studio in a frame. Frames can block screen sharing and the mic. */
  useEffect(() => {
    let inFrame = false;
    try {
      inFrame = window.self !== window.top;
    } catch {
      inFrame = true;
    }
    const doc = document as Document & {
      permissionsPolicy?: { allowsFeature?: (name: string) => boolean };
      featurePolicy?: { allowsFeature?: (name: string) => boolean };
    };
    const policy = doc.permissionsPolicy ?? doc.featurePolicy;
    const allows = (name: string) => {
      if (!inFrame || !policy || typeof policy.allowsFeature !== "function") return true;
      try {
        return policy.allowsFeature(name);
      } catch {
        return true;
      }
    };
    setFrameInfo({
      inFrame,
      screenBlocked: inFrame && !allows("display-capture"),
      micBlocked: inFrame && !allows("microphone"),
      cameraBlocked: inFrame && !allows("camera"),
      href: window.location.href,
    });
  }, []);

  useEffect(() => {
    if (status !== "recording") return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status]);

  /** Reloads the microphone list. Labels show up after the browser allows the microphone. */
  async function refreshMicInputs(): Promise<AudioInputOption[]> {
    const inputs = await listAudioInputs();
    if (mountedRef.current) setMicInputs(inputs);
    return inputs;
  }

  useEffect(() => {
    setMicInputId(readSavedAudioInput());
    void refreshMicInputs();
    const devices = navigator.mediaDevices;
    if (!devices || typeof devices.addEventListener !== "function") return;
    const onChange = () => void refreshMicInputs();
    devices.addEventListener("devicechange", onChange);
    return () => devices.removeEventListener("devicechange", onChange);
    // The list is loaded once on mount; recording reloads it after the microphone is allowed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (status !== "recording") return;
    if (source === "both") {
      let frame = 0;
      const copy = () => {
        const target = previewCanvasRef.current;
        const record = recordCanvasRef.current;
        if (target && record) {
          const ctx = target.getContext("2d");
          if (ctx) ctx.drawImage(record, 0, 0, target.width, target.height);
        }
        frame = requestAnimationFrame(copy);
      };
      frame = requestAnimationFrame(copy);
      return () => cancelAnimationFrame(frame);
    }
    const video = previewVideoRef.current;
    const stream = previewStreamRef.current;
    if (video && stream) {
      video.srcObject = stream;
      void video.play().catch(() => undefined);
    }
    return () => {
      if (video) video.srcObject = null;
    };
  }, [status, source]);

  /** Creates the audio context during the click, so the browser lets it run after the pickers close. */
  function getAudioContext(): AudioContext | null {
    if (audioCtxRef.current) return audioCtxRef.current;
    const AudioCtor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      const ctx = new AudioCtor();
      audioCtxRef.current = ctx;
      return ctx;
    } catch {
      return null;
    }
  }

  /** Feeds the microphone into a meter. The analyser does not send sound to the speakers. */
  function attachMicMeter(tracks: MediaStreamTrack[]) {
    const ctx = audioCtxRef.current;
    if (!ctx || tracks.length === 0) return;
    try {
      const source = ctx.createMediaStreamSource(new MediaStream(tracks));
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      micSourceRef.current = source;
      analyserRef.current = analyser;
      setMicMeter(true);
    } catch {
      analyserRef.current = null;
      micSourceRef.current = null;
    }
  }

  /** Mixes the microphone and the computer audio into one track. Returns null when mixing is not possible. */
  async function mixAudioTracks(
    micTracks: MediaStreamTrack[],
    systemTracks: MediaStreamTrack[]
  ): Promise<MediaStreamTrack | null> {
    try {
      const ctx = getAudioContext();
      if (!ctx) return null;
      if (ctx.state !== "running") await ctx.resume().catch(() => undefined);
      // A paused audio context records silence. Use the microphone alone instead.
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

  function stopRecording() {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        /* The recorder may already be stopping. */
      }
    }
  }

  async function finishRecording() {
    const startedAt = startedAtRef.current || performance.now();
    const elapsedSeconds = Math.max(0.1, (performance.now() - startedAt) / 1000);
    const recordedSource = sourceRef.current;
    const mime = mimeRef.current;
    recorderRef.current = null;
    releaseStreams();
    const chunks = chunksRef.current;
    chunksRef.current = [];
    if (!mountedRef.current) return;
    updateStatus("idle");
    if (chunks.length === 0) {
      setError("The recording was empty. Try again.");
      return;
    }
    const type = mime ? mime.split(";")[0] : chunks[0].type || "video/webm";
    const blob = new Blob(chunks, { type });
    if (blob.size === 0) {
      setError("The browser made an empty video. Try again.");
      return;
    }
    const duration = Math.max(0.1, Math.round(elapsedSeconds * 10) / 10);
    const url = URL.createObjectURL(blob);
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    resultUrlRef.current = url;
    setResult({
      blob,
      url,
      duration,
      size: blob.size,
      type,
      source: recordedSource,
      sound: soundRef.current,
      saved: false,
      name: "",
    });
    const missingSystem = systemAskedRef.current && !systemSharedRef.current && !mixNoteRef.current;
    setNote(
      `Recorded ${formatClock(Math.round(duration))} of ${RECORDING_LABELS[recordedSource].toLowerCase()} video. Check the player, then save it to Cuts.${
        missingSystem ? " The browser did not share computer audio, so the recording has no computer sound." : ""
      }${mixNoteRef.current ? ` ${mixNoteRef.current}` : ""}`
    );
  }

  async function startRecording() {
    if (statusRef.current !== "idle") return;
    setError("");
    setNote("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices || typeof MediaRecorder === "undefined") {
      setError("This browser cannot record video. Try a newer Chrome, Edge or Firefox.");
      return;
    }
    if (source !== "camera" && typeof navigator.mediaDevices.getDisplayMedia !== "function") {
      setError("This browser cannot record the screen. Try a newer Chrome, Edge or Firefox.");
      return;
    }
    if (project.clips.length >= MAX_CLIPS) {
      setError(`This project already has ${MAX_CLIPS} clips. Remove one in Cuts first.`);
      return;
    }
    const mime = pickMime();
    if (!mime) {
      setError("This browser has no video format it can record.");
      return;
    }
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    resultUrlRef.current = null;
    setResult(null);
    sourceRef.current = source;
    mimeRef.current = mime;
    systemSharedRef.current = false;
    mixNoteRef.current = "";
    soundRef.current = recordingSoundLabel(false, false);
    startedAtRef.current = performance.now();
    setElapsed(0);
    setMicMeter(false);
    setMicLevel(0);
    setMicQuiet(false);
    setMicInUse("");
    updateStatus("starting");

    // Make the audio context now, while the click still counts as a user action.
    if (withMic) {
      const ctx = getAudioContext();
      if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => undefined);
    }

    let wantedSystemAudio = withSystemAudio;
    const requestScreen = async (): Promise<MediaStream> => {
      try {
        return await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: { ideal: 30 } },
          audio: wantedSystemAudio,
        });
      } catch (first) {
        const name = errorNameOf(first);
        // Some browsers reject the audio request or the frame-rate hint. Try a plain screen request.
        if (name === "TypeError" || name === "NotSupportedError" || name === "OverconstrainedError") {
          wantedSystemAudio = false;
          return await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        }
        throw first;
      }
    };

    const acquired: MediaStream[] = [];
    let screenStream: MediaStream | null = null;
    let cameraStream: MediaStream | null = null;
    let micStream: MediaStream | null = null;
    try {
      if (source === "screen" || source === "both") {
        try {
          screenStream = await requestScreen();
        } catch (screenError) {
          const name = errorNameOf(screenError);
          if (name === "NotFoundError") {
            throw new RecorderProblem("No screen, window or tab was found to share. Start again and pick a screen, window or tab.");
          }
          if (name === "NotReadableError") {
            throw new RecorderProblem("The browser could not capture the screen. Close other screen-sharing apps, then try again.");
          }
          if (frameInfo.screenBlocked) {
            throw new RecorderProblem(
              "This preview frame blocks screen sharing. Open Clipwright in its own browser tab, then start again and pick a screen, window or tab."
            );
          }
          if (frameInfo.inFrame) {
            throw new RecorderProblem(
              "Screen sharing was canceled or blocked. This page is in a preview frame, and frames often block screen sharing. Open Clipwright in its own tab, then start again and pick a screen, window or tab."
            );
          }
          throw new RecorderProblem(
            "Screen sharing was canceled or blocked. Start again and pick a screen, window or tab to share. If no picker opened, check that this browser and its site settings allow screen sharing."
          );
        }
        acquired.push(screenStream);
      }
      systemAskedRef.current = source !== "camera" && wantedSystemAudio;
      if (source === "camera" || source === "both") {
        try {
          cameraStream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          });
        } catch (cameraError) {
          const name = errorNameOf(cameraError);
          if (frameInfo.cameraBlocked) {
            throw new RecorderProblem("This preview frame blocks the camera. Open Clipwright in its own browser tab, then try again.");
          }
          if (name === "NotFoundError" || name === "NotReadableError") {
            throw new RecorderProblem("The camera was not found or is busy. Close other apps that use the camera, then try again.");
          }
          throw new RecorderProblem(
            "Camera access was blocked. Allow the camera for this site in the browser (the icon at the left of the address bar), then try again."
          );
        }
        acquired.push(cameraStream);
      }
      if (withMic) {
        try {
          micStream = await openMicrophone(micInputId);
        } catch (micError) {
          const name = errorNameOf(micError);
          if (frameInfo.micBlocked) {
            throw new RecorderProblem(
              "This preview frame blocks the microphone. Open Clipwright in its own browser tab to use your microphone, or turn off Use microphone."
            );
          }
          if (name === "NotFoundError" || name === "DevicesNotFoundError") {
            throw new RecorderProblem("No microphone was found. Connect a microphone, or turn off Use microphone, then try again.");
          }
          if (name === "NotReadableError") {
            throw new RecorderProblem("The microphone is busy or cannot be read. Close other apps that use it, or turn off Use microphone, then try again.");
          }
          throw new RecorderProblem(
            "Microphone access was blocked. Allow the microphone for this site in the browser (the icon at the left of the address bar), or turn off Use microphone, then try again."
          );
        }
        acquired.push(micStream);
        const inputs = await refreshMicInputs();
        if (mountedRef.current) setMicInUse(microphoneInUse(micStream, inputs));
      }
      if (!mountedRef.current) throw new RecorderProblem("");

      let recordStream: MediaStream;
      if (source === "both" && screenStream && cameraStream) {
        const canvas = document.createElement("canvas");
        canvas.width = 1280;
        canvas.height = 720;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new RecorderProblem("The browser could not make a drawing surface.");
        const screenVideo = document.createElement("video");
        screenVideo.muted = true;
        screenVideo.playsInline = true;
        screenVideo.srcObject = screenStream;
        const cameraVideo = document.createElement("video");
        cameraVideo.muted = true;
        cameraVideo.playsInline = true;
        cameraVideo.srcObject = cameraStream;
        helperVideosRef.current = [screenVideo, cameraVideo];
        await Promise.all([playQuietly(screenVideo), playQuietly(cameraVideo)]);
        if (!mountedRef.current) throw new RecorderProblem("");
        const draw = () => drawMixedFrame(ctx, canvas.width, canvas.height, screenVideo, cameraVideo);
        draw();
        drawTimerRef.current = window.setInterval(draw, 33);
        recordCanvasRef.current = canvas;
        recordStream = canvas.captureStream(30);
        streamsRef.current.push(recordStream);
      } else if (source === "screen" && screenStream) {
        recordStream = new MediaStream(screenStream.getVideoTracks());
        streamsRef.current.push(recordStream);
      } else if (source === "camera" && cameraStream) {
        recordStream = new MediaStream(cameraStream.getVideoTracks());
        streamsRef.current.push(recordStream);
      } else {
        throw new RecorderProblem("No picture track was found for this recording.");
      }
      const micTracks = micStream?.getAudioTracks() ?? [];
      const systemTracks = screenStream?.getAudioTracks() ?? [];
      systemSharedRef.current = systemTracks.length > 0;
      if (micTracks.length > 0) attachMicMeter(micTracks);
      let sound = recordingSoundLabel(micTracks.length > 0, systemTracks.length > 0);
      if (micTracks.length > 0 && systemTracks.length > 0) {
        const mixed = await mixAudioTracks(micTracks, systemTracks);
        if (mixed) {
          recordStream.addTrack(mixed);
        } else {
          // Mixing failed, so keep the microphone. The recording still has your voice.
          recordStream.addTrack(micTracks[0]);
          sound = recordingSoundLabel(true, false);
          mixNoteRef.current =
            "The browser did not mix the computer audio, so the recording has the microphone only.";
        }
      } else if (micTracks.length > 0) {
        recordStream.addTrack(micTracks[0]);
      } else if (systemTracks.length > 0) {
        recordStream.addTrack(systemTracks[0]);
      }
      soundRef.current = sound;
      if (!mountedRef.current) throw new RecorderProblem("");

      previewStreamRef.current = source === "screen" ? screenStream : cameraStream;
      streamsRef.current.push(...acquired);

      if (screenStream) {
        const videoTrack = screenStream.getVideoTracks()[0];
        if (videoTrack) {
          // The browser's own "Stop sharing" button ends the track. Stop the recording with it.
          const handler = () => stopRecording();
          videoTrack.addEventListener("ended", handler);
          screenEndRef.current = { track: videoTrack, handler };
        }
      }

      const recorder = new MediaRecorder(recordStream, { mimeType: mime });
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        void finishRecording();
      };
      recorder.start(250);
      startedAtRef.current = performance.now();
      updateStatus("recording");
    } catch (problem) {
      releaseStreams();
      for (const stream of acquired) {
        for (const track of stream.getTracks()) {
          try {
            track.stop();
          } catch {
            /* The track may already be stopped. */
          }
        }
      }
      recorderRef.current = null;
      if (!mountedRef.current) return;
      updateStatus("idle");
      setError(
        problem instanceof RecorderProblem
          ? problem.message
          : "The recorder could not start. Check the camera, screen and microphone permissions, then try again."
      );
    }
  }

  async function saveToCuts() {
    if (!result || result.saved || saving || !mountedRef.current) return;
    if (project.clips.length >= MAX_CLIPS) {
      setError(`This project already has ${MAX_CLIPS} clips. Remove one in Cuts first.`);
      return;
    }
    setError("");
    setSaving(true);
    const id = makeId("clip");
    const name = recordingClipName(project.clips, result.source);
    const duration = Math.max(0.1, result.duration);
    const size = result.blob.size;
    const type = result.type || "video/webm";
    onUpdate((current) => {
      if (current.clips.length >= MAX_CLIPS) return current;
      return {
        ...current,
        clips: addLocalClip(current.clips, { name, caption: "", duration, size, type }, id),
      };
    });
    const stored = await saveClipMedia(project.id, id, result.blob);
    if (!mountedRef.current) return;
    setSaving(false);
    setResult((prev) => (prev && prev.url === result.url ? { ...prev, saved: true, name } : prev));
    setNote(
      stored
        ? `Saved "${name}" to Cuts for this project. Open Cuts to trim or render it.`
        : `Added "${name}" to Cuts for this session. This browser could not keep the file after a reload.`
    );
  }

  function discardResult() {
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    resultUrlRef.current = null;
    setResult(null);
    setNote("");
    setError("");
  }

  const extension = result?.type.includes("mp4") ? "mp4" : "webm";
  const downloadName = result
    ? `${safeFileName(project.name)}-${safeFileName(result.source)}-recording.${extension}`
    : "";

  const StageIcon = SOURCE_ICONS[source];
  const pickedMicIndex = micInputs.findIndex((input) => input.deviceId === micInputId);
  const pickedMicLabel = pickedMicIndex >= 0 ? audioInputName(micInputs[pickedMicIndex], pickedMicIndex) : "";
  const loopbackLabel = [micInUse, pickedMicLabel].find((label) => isLoopbackInputLabel(label)) ?? "";
  const micWarning = loopbackLabel
    ? `"${loopbackLabel}" looks like a system-audio input, not a microphone. Pick your microphone in Microphone device so the recording has your voice.`
    : "";

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-[#eaf2ff]">Record your camera, your screen, or both</h2>
        <p className="mt-1 max-w-3xl text-[12px] leading-5 text-[#8fa7c7]">
          Pick the picture and sound sources on the left. Start the recording, then watch the stage. The recording stays
          on this device and goes into Cuts for this project.
        </p>
      </div>

      {frameInfo.inFrame && (
        <p className="rounded-lg border border-[#4a4468] bg-[#1c1f3d] px-3 py-2 text-[12px] leading-5 text-[#f0d9a8]">
          This page is open inside a preview frame. Browsers often block screen sharing, the microphone and the camera
          inside frames.{" "}
          <a
            href={frameInfo.href || "/clipwright"}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline underline-offset-2 hover:text-[#fff3d6]"
          >
            Open Clipwright in its own tab
          </a>{" "}
          to record.
        </p>
      )}

      <section aria-label="Prompter script and voice" className={`${panelClass} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[#eaf2ff]">Read your script while you record</h2>
            <p className="mt-0.5 max-w-2xl text-[12px] leading-5 text-[#8fa7c7]">
              This is the script from your Storyboard, with the voice recording from the Prompter. Keep this page beside
              the camera or on a second screen, and read it during the recording.
            </p>
          </div>
          {onGoPrompter && (
            <button type="button" className={secondaryBtn} onClick={onGoPrompter} aria-label="Open Prompter">
              <MonitorPlay className="h-4 w-4" aria-hidden="true" /> Open Prompter
            </button>
          )}
        </div>

        <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="recorder-prompter-script"
                className="text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase"
              >
                Prompter script
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  className={`${secondaryBtn} !px-2 !py-1`}
                  aria-label="Smaller script text"
                  onClick={() => setPrompterSize((value) => Math.max(14, value - 2))}
                >
                  A-
                </button>
                <button
                  type="button"
                  className={`${secondaryBtn} !px-2 !py-1`}
                  aria-label="Larger script text"
                  onClick={() => setPrompterSize((value) => Math.min(36, value + 2))}
                >
                  A+
                </button>
                <button
                  type="button"
                  className={`${ghostBtn} !px-2 !py-1`}
                  onClick={() => setPrompterText(narrationText(project.scenes))}
                >
                  Use storyboard script
                </button>
              </div>
            </div>
            <textarea
              id="recorder-prompter-script"
              aria-label="Prompter script"
              className={`${inputClass} mt-1.5 min-h-[150px] leading-7`}
              style={{ fontSize: `${prompterSize}px` }}
              value={prompterText}
              onChange={(event) => setPrompterText(event.target.value)}
              placeholder="No script yet. Write scenes in the Storyboard, or type the lines you want to read here."
            />
            <p className="mt-1.5 text-[12px] leading-5 text-[#6f88a8]">
              {prompterText.trim()
                ? "Edit these lines freely. Changes here stay on this page until you open the Prompter."
                : "The Storyboard has no scenes yet. Write the script there, or paste it above."}
            </p>
          </div>

          <div className="min-w-0 rounded-xl border border-[#1b2f4a] bg-[#0a1626] p-3">
            <h3 className="text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">
              Prompter voice recording
            </h3>
            {prompterVoice ? (
              <>
                <audio
                  controls
                  src={prompterVoice.url}
                  aria-label="Prompter voice player"
                  className="mt-2 h-9 max-w-full"
                />
                <p className="mt-2 text-[12px] leading-5 text-[#9db4d2]">
                  {formatBytes(prompterVoice.size)} saved with this project. Play it to hear the pace you read at in the
                  Prompter.
                </p>
                <p className="mt-1 text-[12px] leading-5 text-[#6f88a8]">
                  Use headphones when you play it during a recording. The microphone can pick up the sound from your
                  speakers.
                </p>
              </>
            ) : (
              <p className="mt-2 text-[12px] leading-5 text-[#9db4d2]">
                No voice recording yet. Record your voice in the Prompter, then play it here to keep the same pace and
                tone.
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)] lg:items-start">
        <section aria-label="Recorder source" className={`${panelClass} min-w-0 p-4`}>
          <h3 className="text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">Sources</h3>
          <div role="group" aria-label="What to record" className="mt-2 space-y-1.5">
            {RECORDING_SOURCES.map((item) => {
              const Icon = SOURCE_ICONS[item.id];
              const on = source === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={on}
                  disabled={busy}
                  onClick={() => setSource(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff] disabled:cursor-not-allowed disabled:opacity-40 ${
                    on
                      ? "border-[#5aa9ff] bg-[#142d4d] text-[#f2f7ff]"
                      : "border-[#223650] bg-[#112541] text-[#d5e3f7] hover:border-[#35557f] hover:bg-[#17304e]"
                  }`}
                >
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                      on ? "bg-[#5aa9ff] text-[#061326]" : "bg-[#0c1729] text-[#9db4d2]"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  <span
                    aria-hidden="true"
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      on ? "bg-[#5aa9ff]" : "border border-[#35557f]"
                    }`}
                  />
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[12px] leading-5 text-[#9db4d2]">{selectedHint}</p>
          <p className="mt-1 text-[12px] leading-5 text-[#6f88a8]">
            Camera and screen records a 16:9 picture at 1280 × 720. The screen fills the frame and the camera sits in the
            bottom-right corner. Camera and screen alone keep the size of their own streams.
          </p>

          <h3 className="mt-4 text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">Sound</h3>
          <div className="mt-2 space-y-1.5">
            <div
              className={`rounded-xl border border-[#223650] bg-[#102036] px-3 py-2.5 transition motion-reduce:transition-none ${
                busy ? "opacity-60" : "hover:border-[#35557f]"
              }`}
            >
              <label className={`flex items-start gap-3 ${busy ? "" : "cursor-pointer"}`}>
                <input
                  type="checkbox"
                  aria-label="Use microphone"
                  checked={withMic}
                  disabled={busy}
                  onChange={(event) => setWithMic(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#5aa9ff]"
                />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-[13px] font-medium text-[#e6effc]">
                    <Mic className="h-3.5 w-3.5 text-[#8fa7c7]" aria-hidden="true" /> Use microphone
                  </span>
                  <span className="mt-0.5 block text-[12px] leading-5 text-[#8fa7c7]">
                    Record your voice from the microphone.
                  </span>
                </span>
              </label>

              {withMic && (
                <div className="mt-2.5">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">
                      Microphone device
                    </span>
                    <select
                      aria-label="Microphone device"
                      value={micInputId}
                      disabled={busy}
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
                  {status === "recording" && micInUse && (
                    <p className="mt-1 text-[12px] leading-5 text-[#9db4d2]">Recording from: {micInUse}</p>
                  )}
                  {micWarning && (
                    <p className="mt-1 text-[12px] leading-5 text-[#ffb9b0]">{micWarning}</p>
                  )}
                </div>
              )}
            </div>

            {source !== "camera" && (
              <label
                className={`flex items-start gap-3 rounded-xl border border-[#223650] bg-[#102036] px-3 py-2.5 transition motion-reduce:transition-none ${
                  busy ? "opacity-60" : "cursor-pointer hover:border-[#35557f]"
                }`}
              >
                <input
                  type="checkbox"
                  aria-label="Include computer audio"
                  checked={withSystemAudio}
                  disabled={busy}
                  onChange={(event) => setWithSystemAudio(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#5aa9ff]"
                />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-[13px] font-medium text-[#e6effc]">
                    <Volume2 className="h-3.5 w-3.5 text-[#8fa7c7]" aria-hidden="true" /> Include computer audio
                  </span>
                  <span className="mt-0.5 block text-[12px] leading-5 text-[#8fa7c7]">
                    Mix the sound of the shared tab or screen with your microphone.
                  </span>
                </span>
              </label>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {status !== "recording" ? (
              <button
                type="button"
                className={primaryBtn}
                disabled={busy}
                onClick={() => void startRecording()}
                aria-label="Start recording"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />{" "}
                {status === "starting" ? "Starting…" : "Start recording"}
              </button>
            ) : (
              <button type="button" className={dangerBtn} onClick={stopRecording} aria-label="Stop recording">
                <span className="block h-3 w-3 rounded-[2px] bg-current" aria-hidden="true" /> Stop recording
              </button>
            )}

            {status === "recording" && (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#ffb9b0] tabular-nums"
              >
                <span
                  className="h-2 w-2 animate-pulse rounded-full bg-[#ff6b6b] motion-reduce:animate-none"
                  aria-hidden="true"
                />
                Recording… {formatClock(Math.round(elapsed))}
              </span>
            )}
          </div>

          <p className="mt-2 text-[12px] leading-5 text-[#6f88a8]">
            For the screen, pick a tab, window or screen in the browser dialog. To end a recording, press Stop recording
            here, or press Stop sharing in the browser bar. Keep this tab open while it records. Turn on Include
            computer audio to mix the sound of the tab or screen with your microphone. The browser dialog asks which
            audio to share. Some browsers offer tab audio only, or no screen audio.
          </p>

          {error && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-[12px] text-[#ffb9b0]"
            >
              {error}
            </p>
          )}
          {note && (
            <p
              role="status"
              className="mt-3 rounded-lg border border-[#234b80] bg-[#0d2240] px-3 py-2 text-[12px] text-[#a9d1ff]"
            >
              {note}
            </p>
          )}
        </section>

        <div className="min-w-0 space-y-4">
          {status === "recording" && (
            <section aria-label="Live preview" className={`${panelClass} min-w-0 overflow-hidden`}>
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 pb-2">
                <h2 className="text-sm font-semibold text-[#eaf2ff]">Live preview</h2>
                <span className="text-[12px] text-[#8fa7c7]">{RECORDING_LABELS[source]} · recording</span>
              </div>
              <div className="px-4 pb-4">
                {micMeter && (
                  <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <p className="text-[12px] text-[#9db4d2]">
                      Microphone level{micInUse ? ` · ${micInUse}` : ""}
                    </p>
                    <div aria-hidden="true" className="h-1.5 w-40 overflow-hidden rounded-full bg-[#152a47]">
                      <div
                        className="h-full rounded-full bg-[#5aa9ff]"
                        style={{ width: `${Math.round(micLevel * 100)}%` }}
                      />
                    </div>
                    {micQuiet && (
                      <p className="basis-full text-[12px] leading-5 text-[#ffb9b0]">
                        No microphone sound yet. Check that the microphone is not muted and that the right microphone is
                        picked in your system and browser settings.
                      </p>
                    )}
                  </div>
                )}
                {source === "both" ? (
                  <canvas
                    ref={previewCanvasRef}
                    width={1280}
                    height={720}
                    aria-label="Live combined preview"
                    className="aspect-video w-full rounded-xl bg-black"
                  />
                ) : (
                  <video
                    ref={previewVideoRef}
                    muted
                    playsInline
                    autoPlay
                    aria-label={source === "screen" ? "Live screen preview" : "Live camera preview"}
                    className="max-h-[420px] w-full rounded-xl bg-black"
                  />
                )}
              </div>
            </section>
          )}

          {result && (
            <section aria-label="Recorded video" className={`${panelClass} min-w-0 p-4 sm:p-5`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[#eaf2ff]">Your recording</h2>
                  <p className="mt-0.5 text-[12px] text-[#8fa7c7]">
                    {RECORDING_LABELS[result.source]} · {result.sound} · {formatClock(Math.round(result.duration))} ·{" "}
                    {formatBytes(result.size)} · {result.saved ? result.name : "not in Cuts yet"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a href={result.url} download={downloadName} aria-label="Download recording" className={secondaryBtn}>
                    <Download className="h-4 w-4" aria-hidden="true" /> Download
                  </a>
                  {!result.saved ? (
                    <button
                      type="button"
                      className={primaryBtn}
                      disabled={saving}
                      onClick={() => void saveToCuts()}
                      aria-label="Save to Cuts"
                    >
                      <Film className="h-4 w-4" aria-hidden="true" /> {saving ? "Saving…" : "Save to Cuts"}
                    </button>
                  ) : (
                    <button type="button" className={primaryBtn} onClick={onGoCuts} aria-label="Open Cuts">
                      <Film className="h-4 w-4" aria-hidden="true" /> Open Cuts
                    </button>
                  )}
                  {result.saved ? (
                    <button type="button" className={secondaryBtn} onClick={discardResult}>
                      Clear player
                    </button>
                  ) : (
                    <ConfirmButton
                      label="Discard"
                      confirmLabel="Confirm discard"
                      ariaLabel="Discard recording"
                      className={secondaryBtn}
                      onConfirm={discardResult}
                    />
                  )}
                </div>
              </div>
              <video
                controls
                src={result.url}
                aria-label="Recording player"
                className="mt-3 max-h-[420px] w-full rounded-xl bg-black"
              />
              <p className="mt-2 text-[12px] leading-5 text-[#6f88a8]">
                &ldquo;Save to Cuts&rdquo; adds this recording to the cut list of {project.name}. There you can trim it,
                add caption text, or render it with your other clips. Nothing is uploaded.
              </p>
            </section>
          )}

          {status !== "recording" && !result && (
            <section aria-label="Stage" className={`${panelClass} min-w-0 overflow-hidden`}>
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 pb-2">
                <h2 className="text-sm font-semibold text-[#eaf2ff]">Preview stage</h2>
                <span className="text-[12px] text-[#8fa7c7]">{RECORDING_LABELS[source]}</span>
              </div>
              <div className="px-4 pb-4">
                <div className="grid aspect-video w-full place-items-center rounded-xl border border-dashed border-[#223650] bg-[#070e1c]">
                  <div className="max-w-sm px-4 text-center">
                    <StageIcon className="mx-auto h-8 w-8 text-[#35557f]" aria-hidden="true" />
                    <p className="mt-2 text-sm font-medium text-[#c5d8f0]">
                      {RECORDING_LABELS[source]} preview appears here while you record.
                    </p>
                    <p className="mt-1 text-[12px] leading-5 text-[#6f88a8]">
                      Press Start recording in the source list. The finished video plays here too, ready to save or
                      download.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
