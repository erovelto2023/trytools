/**
 * Browser helpers for the microphone in Clipwright Studio: the list of audio
 * inputs, the saved choice and one request path for the Recorder and Prompter.
 */
import { microphoneLabel } from "@/lib/clipwright";

export type AudioInputOption = { deviceId: string; label: string };

const AUDIO_INPUT_KEY = "clipwright-audio-input-v1";

/** The microphone device id the user picked last time. Empty means the system default. */
export function readSavedAudioInput(): string {
  try {
    return window.localStorage.getItem(AUDIO_INPUT_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveAudioInput(deviceId: string): void {
  try {
    if (deviceId) window.localStorage.setItem(AUDIO_INPUT_KEY, deviceId);
    else window.localStorage.removeItem(AUDIO_INPUT_KEY);
  } catch {
    /* Storage may be blocked. The choice then lasts for this visit only. */
  }
}

/** Lists the microphones this browser can use. Labels appear after the microphone is allowed. */
export async function listAudioInputs(): Promise<AudioInputOption[]> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) return [];
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((device) => device.kind === "audioinput" && Boolean(device.deviceId))
      .map((device) => ({ deviceId: device.deviceId, label: device.label }));
  } catch {
    return [];
  }
}

export function audioInputName(input: AudioInputOption, index: number): string {
  return microphoneLabel(input.label, index);
}

function errorName(error: unknown): string {
  if (error && typeof error === "object" && "name" in error) return String((error as { name?: unknown }).name ?? "");
  return "";
}

/**
 * Opens the chosen microphone. If the saved device is gone or cannot meet the
 * voice settings, it falls back to the next simpler request, then to the system
 * default microphone. Permission errors are passed back to the caller.
 */
export async function openMicrophone(deviceId: string): Promise<MediaStream> {
  const tries: MediaTrackConstraints[] = [];
  if (deviceId) tries.push({ deviceId: { exact: deviceId }, echoCancellation: true, noiseSuppression: true });
  tries.push({ echoCancellation: true, noiseSuppression: true });
  tries.push({});
  let lastError: unknown = null;
  for (const audio of tries) {
    try {
      return await navigator.mediaDevices.getUserMedia({ audio });
    } catch (error) {
      lastError = error;
      const name = errorName(error);
      if (name === "NotAllowedError" || name === "SecurityError" || name === "NotReadableError" || name === "AbortError") {
        throw error;
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error("The microphone could not start.");
}

/** Describes the microphone that a live stream really uses, from its settings and label. */
export function microphoneInUse(stream: MediaStream | null, inputs: readonly AudioInputOption[]): string {
  const track = stream?.getAudioTracks()[0];
  if (!track) return "";
  let actualId = "";
  try {
    actualId = track.getSettings?.().deviceId ?? "";
  } catch {
    actualId = "";
  }
  if (actualId) {
    const found = inputs.find((input) => input.deviceId === actualId);
    if (found) return microphoneLabel(found.label, inputs.indexOf(found));
  }
  const raw = track.label || "";
  if (raw) return microphoneLabel(raw, 0);
  const fallback = inputs.find((input) => input.deviceId === "default");
  return fallback ? microphoneLabel(fallback.label, inputs.indexOf(fallback)) : "System default microphone";
}
